// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `MysqlDumpEngine`: streaming logical (`mysqldump`) backup of a managed
//! control-plane MySQL (8.4 / 9.7 / 26.10) service.
//!
//! Remote worker-node MySQL backups fail closed until worker-agent protocol
//! support lands in a follow-up wave.

use std::sync::Arc;

use async_trait::async_trait;
use sea_orm::{ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter};
use serde_json::{json, Value};
use tracing::info;

use webcasa_providers::externalsvc::mysql_node as node_half;
use webcasa_providers::externalsvc::server_tls::ServerTlsMode;

use super::v2_common;
use crate::execution::engine_v2::{BackupContext, BackupEngine, BackupError, BackupOutcome};

pub(crate) const ENGINE_KEY: &str = "mysql_dump";

pub struct MysqlDumpDeps {
    pub db: Arc<DatabaseConnection>,
    pub encryption_service: Arc<webcasa_core::EncryptionService>,
    /// Local Docker daemon for control-plane MySQL services.
    pub docker: Option<bollard::Docker>,
}

pub struct MysqlDumpEngine {
    deps: Arc<MysqlDumpDeps>,
}

impl MysqlDumpEngine {
    pub fn new(deps: MysqlDumpDeps) -> Self {
        Self {
            deps: Arc::new(deps),
        }
    }
}

#[async_trait]
impl BackupEngine for MysqlDumpEngine {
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

        if service.node_id.is_some() {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "MySQL service {service_id} ('{}') runs on a worker node; worker-node MySQL backup is not yet implemented",
                    service.name
                ),
            });
        }

        let Some(docker) = deps.docker.as_ref() else {
            return Err(BackupError::PermanentFailure {
                reason: format!(
                    "MySQL service {service_id} ('{}') runs on this server, which has no Docker daemon to dump it in",
                    service.name
                ),
            });
        };

        let (s3_source, s3_client) = v2_common::load_and_build_s3_client(
            deps.db.as_ref(),
            &deps.encryption_service,
            s3_source_id,
            "mysql-dump-engine",
        )
        .await?;
        v2_common::assert_bucket_reachable(&s3_client, &s3_source.bucket_name).await?;

        let backup_uuid = v2_common::load_backup_uuid(deps.db.as_ref(), backup_id).await?;
        let s3_key = v2_common::build_external_service_s3_key(
            &s3_source.bucket_path,
            "mysql",
            &service.name,
            &backup_uuid,
            node_half::DUMP_FILE_SUFFIX,
        );

        let container_name = super::dispatch::service_container_name(&service);
        let encrypted_config = service.config.as_deref().ok_or_else(|| {
            BackupError::PermanentFailure {
                reason: format!("MySQL service {service_id} ('{}') has no stored config", service.name),
            }
        })?;
        let config_json = deps
            .encryption_service
            .decrypt_string(encrypted_config)
            .map_err(|e| BackupError::PermanentFailure {
                reason: format!(
                    "failed to decrypt stored config for MySQL service {service_id} ('{}'): {e}",
                    service.name
                ),
            })?;
        let root_password = root_password_from_config(&config_json).map_err(|reason| {
            BackupError::PermanentFailure {
                reason: format!(
                    "MySQL service {service_id} ('{}') cannot be dumped: {reason}",
                    service.name
                ),
            }
        })?;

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
                let cmd = cfg.cmd.unwrap_or_default();
                let has_cert = cmd
                    .iter()
                    .any(|t| t.trim().strip_prefix("--ssl-cert=").is_some_and(|v| !v.is_empty()));
                let has_key = cmd
                    .iter()
                    .any(|t| t.trim().strip_prefix("--ssl-key=").is_some_and(|v| !v.is_empty()));
                has_cert && has_key
            });
        let ssl_mode = node_half::effective_mysql_client_ssl_mode(tls_mode, live_tls_enabled);

        info!(
            backup_id,
            service_id,
            s3_key = %s3_key,
            ssl_mode,
            "MysqlDumpEngine: starting logical dump",
        );

        let file_size = node_half::dump_backup(
            docker,
            s3_client.clone(),
            &node_half::MysqlDump {
                service_id,
                service_name: service.name.clone(),
                container_name,
                root_password,
                bucket: s3_source.bucket_name.clone(),
                key: s3_key.clone(),
                ssl_mode,
            },
            &ctx.cancel,
        )
        .await
        .map_err(|e| match e {
            node_half::MysqlNodeError::Cancelled { .. } => BackupError::Cancelled,
            node_half::MysqlNodeError::Refused { .. } => BackupError::PermanentFailure {
                reason: e.to_string(),
            },
            other => BackupError::Failed {
                reason: other.to_string(),
            },
        })?;

        let file_size = i64::try_from(file_size).map_err(|_| BackupError::Failed {
            reason: format!(
                "mysqldump output for backup {backup_id} is larger than i64::MAX bytes"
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
            ENGINE_KEY,
            &backup_uuid,
            &s3_key,
            file_size,
            s3_source_id,
            "gzip",
            Some(json!({
                "backup_tool": "mysqldump",
                "pitr": false,
                "ssl_mode": ssl_mode,
                "service": { "id": service_id, "name": service.name },
            })),
        )
        .await?;

        info!(
            backup_id,
            key = %s3_key,
            size_bytes = file_size,
            "MysqlDumpEngine: backup complete",
        );

        Ok(BackupOutcome {
            location: s3_key,
            size_bytes: Some(file_size),
            compression: "gzip".to_string(),
        })
    }
}

fn root_password_from_config(config_json: &str) -> Result<String, String> {
    let params: Value = serde_json::from_str(config_json)
        .map_err(|e| format!("stored MySQL config JSON is invalid: {e}"))?;
    let password = params
        .get("root_password")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "root_password is missing or empty in stored MySQL config".to_string())?;
    Ok(password.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn root_password_parsed_from_config() {
        assert_eq!(
            root_password_from_config(r#"{"root_password":"s3cr3t"}"#),
            Ok("s3cr3t".to_string())
        );
        assert!(root_password_from_config("{}").is_err());
        assert!(root_password_from_config(r#"{"root_password":""}"#).is_err());
        assert!(root_password_from_config(r#"{"root_password":"   "}"#).is_err());
        assert!(root_password_from_config("not json").is_err());
    }
}
