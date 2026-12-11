// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Managed S3 backends, bucket scopes and S3 migration.

use crate::externalsvc::{
    ManagedS3Backend, ManagedS3Error, MigrationSource, ServiceConfig, ServiceType,
};
use crate::services::*;
use std::collections::HashMap;
use webcasa_entities::{external_services, project_services};
use tracing::info;

impl ExternalServiceManager {
    /// The managed-S3 engine handle for a service, or `None` when the service
    /// is not managed S3 storage (or is a legacy MinIO service, which has no
    /// per-environment credentials to manage).
    fn managed_s3_backend(
        &self,
        _name: &str,
        _service_type: ServiceType,
        _parameters: &serde_json::Value,
    ) -> Result<Option<Box<dyn ManagedS3Backend>>, ExternalServiceError> {
        Ok(None)
    }

    /// Managed S3 is disabled in Web.Casa v0.1; bucket scope checks are a no-op.
    pub(super) async fn ensure_s3_scope_unambiguous(
        &self,
        _service_id: i32,
        _service_type: &str,
        _parameters: &HashMap<String, serde_json::Value>,
        _project_id: i32,
        _project_scope: &str,
        _environment_scope: &str,
    ) -> Result<(), ExternalServiceError> {
        Ok(())
    }

    /// Managed S3 is disabled in Web.Casa v0.1; credential revocation is a no-op.
    pub(super) async fn revoke_managed_s3_credentials(
        &self,
        _service: &external_services::Model,
        _link: &project_services::Model,
    ) -> Result<(), ExternalServiceError> {
        Ok(())
    }

    fn managed_s3_error(service_id: i32, error: ManagedS3Error) -> ExternalServiceError {
        match error {
            ManagedS3Error::UnsupportedBackend { .. }
            | ManagedS3Error::BackendNotAString { .. }
            | ManagedS3Error::DeprecatedBackend
            | ManagedS3Error::BucketsNotAList { .. }
            | ManagedS3Error::InvalidBucketName { .. }
            | ManagedS3Error::TooManyBuckets { .. }
            | ManagedS3Error::InvalidConfig { .. }
            | ManagedS3Error::Unsupported { .. } => {
                ExternalServiceError::ParameterValidationFailed {
                    service_id,
                    reason: error.to_string(),
                }
            }
            ManagedS3Error::Admin { .. }
            | ManagedS3Error::NotReady { .. }
            | ManagedS3Error::Docker { .. }
            | ManagedS3Error::Mirror { .. } => ExternalServiceError::InternalError {
                reason: format!(
                    "Managed S3 operation failed for service {}: {}",
                    service_id, error
                ),
            },
        }
    }

    /// Copy every bucket of `source_service_id` into `target_service_id` with
    /// plain S3 semantics, so data can move between backends (RustFS ↔
    /// Garage). Existing objects in the target are left in place; the source
    /// is never modified.
    pub async fn migrate_s3_service(
        &self,
        target_service_id: i32,
        source_service_id: i32,
    ) -> Result<S3MigrationReport, ExternalServiceError> {
        if target_service_id == source_service_id {
            return Err(ExternalServiceError::ParameterValidationFailed {
                service_id: target_service_id,
                reason: "cannot migrate a service into itself".to_string(),
            });
        }
        let target = self.get_service(target_service_id).await?;
        let source = self.get_service(source_service_id).await?;
        for service in [&target, &source] {
            if service.node_id.is_some() {
                return Err(ExternalServiceError::ParameterValidationFailed {
                    service_id: service.id,
                    reason: format!(
                        "service {} ('{}') is hosted on a remote node; S3 migration runs on the control plane against local services only",
                        service.id, service.name
                    ),
                });
            }
        }

        let target_config = self.get_service_config(target.id).await?;
        let source_config = self.get_service_config(source.id).await?;
        let backend_of = |service: &external_services::Model,
                          config: &ServiceConfig|
         -> Result<Box<dyn ManagedS3Backend>, ExternalServiceError> {
            self.managed_s3_backend(&service.name, config.service_type, &config.parameters)?
                .ok_or_else(|| ExternalServiceError::ParameterValidationFailed {
                    service_id: service.id,
                    reason: format!(
                        "service {} ('{}') is not a managed S3 service with a migratable backend (legacy MinIO services cannot be migrated)",
                        service.id, service.name
                    ),
                })
        };
        let target_backend = backend_of(&target, &target_config)?;
        let source_backend = backend_of(&source, &source_config)?;

        let (admin_access_key, admin_secret_key) = source_backend
            .admin_credentials(&source_config)
            .map_err(|e| Self::managed_s3_error(source.id, e))?;
        let migration_source = MigrationSource {
            service: source_backend.service_name(),
            backend: source_backend.kind(),
            endpoint: source_backend
                .endpoint(&source_config)
                .map_err(|e| Self::managed_s3_error(source.id, e))?,
            admin_access_key,
            admin_secret_key,
        };

        info!(
            source_service_id = source.id,
            target_service_id = target.id,
            source_backend = %source_backend.kind().as_str(),
            target_backend = %target_backend.kind().as_str(),
            "Migrating S3 data between managed services"
        );
        let report = target_backend
            .migrate_from(&target_config, &migration_source)
            .await
            .map_err(|e| Self::managed_s3_error(target.id, e))?;

        Ok(S3MigrationReport {
            source_service_id: source.id,
            target_service_id: target.id,
            source_backend: source_backend.kind().as_str().to_string(),
            target_backend: target_backend.kind().as_str().to_string(),
            buckets: report.buckets,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::test_support::*;
    use chrono::Utc;
    use std::collections::HashMap;
    use std::sync::Arc;
    use webcasa_entities::{project_services, projects};

    fn s3_link(project_id: i32, mode: &str) -> project_services::Model {
        let now = Utc::now();
        project_services::Model {
            id: project_id,
            project_id,
            service_id: 41,
            database_provisioning_mode: mode.to_string(),
            custom_database_name: None,
            env_aliases: serde_json::json!({}),
            created_at: now,
            updated_at: now,
        }
    }

    fn scope_project(id: i32, slug: &str) -> projects::Model {
        let mut project = environment_preview_project(id);
        project.slug = slug.to_string();
        project
    }

    fn scope_environment(
        id: i32,
        project_id: i32,
        slug: &str,
    ) -> webcasa_entities::environments::Model {
        environment_model(id, project_id, slug)
    }

    /// Project `acme` + environment `web-prod` is already linked; the manager
    /// is asked about project `acme-web` + `prod`.
    fn manager_with_ambiguous_scope_holder() -> ExternalServiceManager {
        mock_service_manager_with_db(Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres)
                .append_query_results([vec![s3_link(7, "project_environment")]])
                .append_query_results([vec![scope_project(7, "acme")]])
                .append_query_results([vec![scope_environment(70, 7, "web-prod")]])
                .into_connection(),
        ))
    }

    #[tokio::test]
    async fn a_second_project_with_the_same_bucket_scope_is_refused() {
        let manager = manager_with_ambiguous_scope_holder();

        let error = manager
            .ensure_s3_scope_unambiguous(41, "s3", &HashMap::new(), 8, "acme-web", "prod")
            .await
            .expect_err("two different pairs must not share one bucket scope");

        match error {
            ExternalServiceError::InvalidDatabaseProvisioning {
                service_id: 41,
                project_id: 8,
                reason,
            } => {
                assert!(reason.contains("acme-web-prod"), "{reason}");
                assert!(reason.contains("project 'acme'"), "{reason}");
            }
            other => panic!("unexpected error: {other}"),
        }
    }

    /// Declared buckets `uploads` and `media-uploads` make the project-wide
    /// scopes `shop-prod` and `shop-prod-media` both name
    /// `shop-prod-media-uploads`, though the scope slugs differ.
    #[tokio::test]
    async fn scopes_with_different_slugs_but_one_physical_bucket_are_refused() {
        let manager = mock_service_manager_with_db(Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres)
                .append_query_results([vec![s3_link(7, "project")]])
                .append_query_results([vec![scope_project(7, "shop-prod-media")]])
                .append_query_results([vec![scope_environment(70, 7, "production")]])
                .into_connection(),
        ));
        let parameters = HashMap::from([(
            "buckets".to_string(),
            serde_json::json!(["uploads", "media-uploads"]),
        )]);

        let error = manager
            .ensure_s3_scope_unambiguous(41, "s3", &parameters, 8, "shop-prod", "")
            .await
            .expect_err("the second project would share a physical bucket");

        match error {
            ExternalServiceError::InvalidDatabaseProvisioning { reason, .. } => {
                assert!(reason.contains("shop-prod-media-uploads"), "{reason}");
            }
            other => panic!("unexpected error: {other}"),
        }
    }

    #[tokio::test]
    async fn scopes_whose_physical_buckets_differ_may_coexist() {
        let manager = mock_service_manager_with_db(Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres)
                .append_query_results([vec![s3_link(7, "project")]])
                .append_query_results([vec![scope_project(7, "shop-prod-media")]])
                .append_query_results([vec![scope_environment(70, 7, "production")]])
                .into_connection(),
        ));
        let parameters = HashMap::from([("buckets".to_string(), serde_json::json!(["uploads"]))]);

        manager
            .ensure_s3_scope_unambiguous(41, "s3", &parameters, 8, "shop-prod", "")
            .await
            .expect("shop-prod-uploads and shop-prod-media-uploads are different buckets");
    }

    #[tokio::test]
    async fn the_same_scope_pair_held_by_another_project_is_deliberate_sharing() {
        let manager = mock_service_manager_with_db(Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres)
                .append_query_results([vec![s3_link(7, "project_environment")]])
                .append_query_results([vec![scope_project(7, "acme")]])
                .append_query_results([vec![scope_environment(70, 7, "prod")]])
                .into_connection(),
        ));

        manager
            .ensure_s3_scope_unambiguous(41, "s3", &HashMap::new(), 8, "acme", "prod")
            .await
            .expect("an identical pair is not ambiguous");
    }

    #[tokio::test]
    async fn the_scope_guard_ignores_non_s3_services() {
        let manager = mock_service_manager(vec![]);

        manager
            .ensure_s3_scope_unambiguous(41, "postgres", &HashMap::new(), 8, "acme-web", "prod")
            .await
            .expect("only managed S3 scopes are checked");
    }

    #[tokio::test]
    async fn other_projects_scopes_are_empty_when_nothing_else_is_linked() {
        let manager = mock_service_manager_with_db(Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres)
                .append_query_results([Vec::<project_services::Model>::new()])
                .into_connection(),
        ));

        let scopes = manager
            .other_projects_s3_scopes(41, 8)
            .await
            .expect("scopes");

        assert!(scopes.is_empty());
    }

    #[tokio::test]
    async fn the_other_holder_of_an_ambiguous_scope_is_reported() {
        let manager = manager_with_ambiguous_scope_holder();

        let scopes = manager
            .other_projects_s3_scopes(41, 8)
            .await
            .expect("scopes");

        let holders = scopes.get("acme-web-prod").expect("slug is held");
        assert_eq!(
            holders.iter().collect::<Vec<_>>(),
            vec![&("acme".to_string(), "web-prod".to_string())]
        );
    }

    #[test]
    fn managed_s3_errors_map_to_typed_service_errors() {
        use crate::externalsvc::ManagedS3Error;
        let validation = ExternalServiceManager::managed_s3_error(
            7,
            ManagedS3Error::InvalidBucketName {
                bucket: "Bad_Name".to_string(),
                reason: "uppercase".to_string(),
            },
        );
        assert!(matches!(
            validation,
            ExternalServiceError::ParameterValidationFailed { service_id: 7, .. }
        ));

        let internal = ExternalServiceManager::managed_s3_error(
            7,
            ManagedS3Error::Admin {
                backend: "garage",
                service: "files".to_string(),
                operation: "apply layout".to_string(),
                reason: "connection refused".to_string(),
            },
        );
        match internal {
            ExternalServiceError::InternalError { reason } => {
                assert!(
                    reason.contains("service 7") && reason.contains("apply layout"),
                    "{reason}"
                );
            }
            other => panic!("expected an internal error, got {other:?}"),
        }
    }

    #[test]
    fn migrating_a_service_into_itself_is_rejected_before_any_lookup() {
        let manager = mock_service_manager(vec![]);
        let runtime = tokio::runtime::Builder::new_current_thread()
            .build()
            .expect("runtime");
        let err = runtime
            .block_on(manager.migrate_s3_service(5, 5))
            .unwrap_err();
        assert!(matches!(
            err,
            ExternalServiceError::ParameterValidationFailed { service_id: 5, .. }
        ));
    }
}
