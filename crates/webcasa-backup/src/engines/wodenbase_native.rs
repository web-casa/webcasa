// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `WodenbaseNativeEngine`: online native `wodenbase-backup` backup of a
//! managed control-plane standalone WodenBase service into S3
//! (`*.wodenbase.bundle.gz`).

use std::sync::Arc;

use async_trait::async_trait;
use sea_orm::{ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter};
use serde_json::json;
use tracing::info;

use webcasa_providers::externalsvc::server_tls::ServerTlsMode;
use webcasa_providers::externalsvc::wodenbase::{
    wodenbase_backup_volume_name, wodenbase_data_volume_name, WodenbaseInputConfig,
    DEFAULT_WODENBASE_IMAGE,
};
use webcasa_providers::externalsvc::wodenbase_node as node_half;

use super::v2_common;
use crate::execution::engine_v2::{BackupContext, BackupEngine, BackupError, BackupOutcome};

pub(crate) const ENGINE_KEY: &str = "wodenbase_native";

pub struct WodenbaseNativeDeps {
    pub db: Arc<DatabaseConnection>,
    pub encryption_service: Arc<webcasa_core::EncryptionService>,
    /// Local Docker daemon for control-plane WodenBase services.
    pub docker: Option<bollard::Docker>,
}

pub struct WodenbaseNativeEngine {
    deps: Arc<WodenbaseNativeDeps>,
}

impl WodenbaseNativeEngine {
    pub fn new(deps: WodenbaseNativeDeps) -> Self {
        Self {
            deps: Arc::new(deps),
        }
    }
}

#[async_trait]
impl BackupEngine for WodenbaseNativeEngine {
    fn engine(&self) -> &'static str {
        ENGINE_KEY
    }

    async fn run(&self, ctx: &BackupContext) -> Result<BackupOutcome, BackupError> {
        let backup_id = ctx.backup_id;
        let deps = Arc::clone(&self.deps);

        let service_id = v2_common::require_i32_param(&ctx.params, "service_id")?;
        let s3_source_id = v2_common::require_i32_param(&ctx.params, "s3_source_id")?;

        let service = webcasa_entities::external_services::Entity::find_by_id(service_id)
            .one(deps.db.as_ref())
            .await
            .map_err(|e| BackupError::Failed {
                reason: format!("db error loading service {service_id}: {e}"),
            })?
            .ok_or_else(|| BackupError::PermanentFailure {
                reason: format!("service {service_id} not found"),
            })?;

        if service.topology == "cluster" {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') uses unsupported cluster topology",
                    service.name
                ),
            });
        }
        if service.node_id.is_some_and(|n| n != webcasa_core::CONTROL_PLANE_NODE_ID) {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') runs on a worker node; worker-node WodenBase backup is not supported",
                    service.name
                ),
            });
        }
        if service
            .container_name
            .as_deref()
            .is_some_and(|n| !n.trim().is_empty())
        {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') was imported from an existing container; native backups are supported only for Temps-managed standalone WodenBase services",
                    service.name
                ),
            });
        }

        let Some(docker) = deps.docker.as_ref() else {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') runs on this server, which has no Docker daemon",
                    service.name
                ),
            });
        };

        let (s3_source, s3_client) = v2_common::load_and_build_s3_client(
            deps.db.as_ref(),
            &deps.encryption_service,
            s3_source_id,
            "wodenbase-native-engine",
        )
        .await?;
        v2_common::assert_bucket_reachable(&s3_client, &s3_source.bucket_name).await?;

        let backup_uuid = v2_common::load_backup_uuid(deps.db.as_ref(), backup_id).await?;
        let s3_key = v2_common::build_external_service_s3_key(
            &s3_source.bucket_path,
            "wodenbase",
            &service.name,
            &backup_uuid,
            node_half::BUNDLE_FILE_SUFFIX,
        );

        let container_name = super::dispatch::service_container_name(&service);
        let encrypted_config = service.config.as_deref().ok_or_else(|| {
            BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') has no stored config",
                    service.name
                ),
            }
        })?;
        let config_json = deps
            .encryption_service
            .decrypt_string(encrypted_config)
            .map_err(|e| BackupError::PermanentFailure {
                reason: format!(
                    "failed to decrypt stored config for WodenBase service {service_id} ('{}'): {e}",
                    service.name
                ),
            })?;
        let input: WodenbaseInputConfig = serde_json::from_str(&config_json).map_err(|e| {
            BackupError::PermanentFailure {
                reason: format!("stored WodenBase config JSON is invalid: {e}"),
            }
        })?;
        if input
            .container_name
            .as_deref()
            .is_some_and(|n| !n.trim().is_empty())
        {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "WodenBase service {service_id} ('{}') was imported from an existing container; native backups are supported only for Temps-managed standalone WodenBase services",
                    service.name
                ),
            });
        }
        let root_password = input
            .root_password
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| BackupError::PermanentFailure {
                reason: "root_password is missing or empty in stored WodenBase config".to_string(),
            })?;
        let rest_encrypt_key = input
            .rest_encrypt_key
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| BackupError::PermanentFailure {
                reason: "rest_encrypt_key is missing or empty in stored WodenBase config"
                    .to_string(),
            })?;
        let image = if input.docker_image.trim().is_empty() {
            DEFAULT_WODENBASE_IMAGE
        } else {
            input.docker_image.as_str()
        };

        let tls_row = webcasa_entities::external_service_tls::Entity::find()
            .filter(webcasa_entities::external_service_tls::Column::ServiceId.eq(service.id))
            .one(deps.db.as_ref())
            .await
            .ok()
            .flatten();
        let tls_mode = match tls_row.as_ref().map(|r| r.mode.as_str()) {
            Some("required") => ServerTlsMode::Required,
            Some("available") => ServerTlsMode::Available,
            _ => ServerTlsMode::Off,
        };
        let live_tls_enabled = docker
            .inspect_container(
                &container_name,
                None::<bollard::query_parameters::InspectContainerOptions>,
            )
            .await
            .ok()
            .and_then(|info| info.config)
            .is_some_and(|cfg| {
                let env = cfg.env.unwrap_or_default();
                let mode_on = env.iter().any(|e| {
                    e.split_once('=').is_some_and(|(k, v)| {
                        k.eq_ignore_ascii_case("WB_SSL_MODE")
                            && (v.eq_ignore_ascii_case("on")
                                || v.eq_ignore_ascii_case("auto")
                                || v.eq_ignore_ascii_case("required"))
                    })
                });
                let has_cert = env.iter().any(|e| {
                    e.split_once('=')
                        .is_some_and(|(k, v)| k.eq_ignore_ascii_case("WB_SSL_CERT") && !v.is_empty())
                });
                let has_key = env.iter().any(|e| {
                    e.split_once('=')
                        .is_some_and(|(k, v)| k.eq_ignore_ascii_case("WB_SSL_KEY") && !v.is_empty())
                });
                mode_on && has_cert && has_key
            });
        let use_ssl = tls_mode.offers_tls() && live_tls_enabled;

        info!(
            backup_id,
            service_id,
            s3_key = %s3_key,
            use_ssl,
            "WodenbaseNativeEngine: starting native backup"
        );

        let artifact = node_half::dump_backup(
            docker,
            &node_half::WodenbaseDump {
                service_id,
                service_name: &service.name,
                container_name: &container_name,
                data_volume: &wodenbase_data_volume_name(&service.name),
                backup_volume: &wodenbase_backup_volume_name(&service.name),
                image,
                root_password,
                rest_encrypt_key,
                use_ssl,
                s3_client: s3_client.clone(),
                bucket: &s3_source.bucket_name,
                key: &s3_key,
            },
            &ctx.cancel,
        )
        .await
        .map_err(|e| match e {
            node_half::WodenbaseNodeError::Cancelled { .. } => BackupError::Cancelled,
            node_half::WodenbaseNodeError::Refused { .. } => BackupError::PermanentFailure {
                reason: e.to_string(),
            },
            other => BackupError::Failed {
                reason: other.to_string(),
            },
        })?;

        let file_size = i64::try_from(artifact.size_bytes).map_err(|_| BackupError::Failed {
            reason: format!(
                "wodenbase backup artifact for backup {backup_id} is larger than i64::MAX bytes"
            ),
        })?;
        if ctx.cancel.is_cancelled() {
            return Err(BackupError::Cancelled);
        }

        let tags = v2_common::BackupTags::load_for_backup(&ctx.db, ctx.backup_id).await;
        v2_common::apply_object_tags(&s3_client, &s3_source.bucket_name, &s3_key, &tags).await?;

        let metadata_key = v2_common::derive_metadata_key(&s3_key);
        v2_common::write_metadata_companion(
            &s3_client,
            &s3_source.bucket_name,
            &metadata_key,
            "wodenbase",
            &backup_uuid,
            &s3_key,
            file_size,
            s3_source_id,
            "gzip",
            Some(json!({
                "format": ENGINE_KEY,
                "repository_format": artifact.repository_format,
                "storage_fingerprint": artifact.storage_fingerprint,
                "base_id": artifact.base_id,
                "rest_master_key_fingerprint": artifact.rest_master_key_fingerprint,
                "sha256": artifact.sha256,
                "pitr": false,
                "service": { "id": service_id, "name": service.name },
            })),
        )
        .await?;

        info!(
            backup_id,
            key = %s3_key,
            size_bytes = file_size,
            base_id = %artifact.base_id,
            "WodenbaseNativeEngine: backup complete"
        );

        Ok(BackupOutcome {
            location: s3_key,
            size_bytes: Some(file_size),
            compression: "gzip".to_string(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn metadata_companion_has_no_internal_secret_names() {
        let extra = json!({
            "engine": "wodenbase",
            "format": ENGINE_KEY,
            "repository_format": "WB_BACKUP_REPOSITORY/4",
            "storage_fingerprint": "backup=2",
            "base_id": "base-123",
            "rest_master_key_fingerprint": "deadbeef",
            "sha256": "cafebabe",
        });
        assert!(v2_common::assert_no_internal_secrets(&extra).is_ok());
        assert_eq!(
            serde_json::to_value(extra).unwrap()["format"],
            "wodenbase_native"
        );
    }
}
