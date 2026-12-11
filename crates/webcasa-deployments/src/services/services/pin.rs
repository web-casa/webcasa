// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Pinning stable deployments to protect their images from scheduled
//! control-plane garbage collection, subject to bounded per-project and
//! instance-wide quotas.

use super::*;

/// Maximum number of simultaneously pinned deployments per project.
pub const MAX_PINNED_PER_PROJECT: u64 = 5;

/// Maximum number of simultaneously pinned deployments across the instance.
pub const MAX_PINNED_PER_INSTANCE: u64 = 50;

/// Operator-facing honesty note describing what pinning guarantees.
pub const PIN_RETENTION_NOTE: &str = "Pinning protects this deployment's image from scheduled control-plane image cleanup. Independent worker nodes and remote SSH hosts still depend on their own local disk retention and registry availability.";

/// Outcome returned by [`DeploymentService::set_deployment_pinned`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DeploymentPinResult {
    pub deployment_id: i32,
    pub project_id: i32,
    pub pinned: bool,
    pub project_pinned_count: u64,
    pub project_pin_limit: u64,
    pub instance_pinned_count: u64,
    pub instance_pin_limit: u64,
    pub retention_note: String,
}

const PINNABLE_STATES: [&str; 3] = ["deployed", "completed", "stopped"];

impl DeploymentService {
    async fn count_pinned_in_txn(
        txn: &DatabaseTransaction,
        project_id: i32,
    ) -> Result<(u64, u64), DeploymentError> {
        let backend = txn.get_database_backend();
        let is_pg = matches!(backend, DatabaseBackend::Postgres);

        let project_sql = if is_pg {
            "SELECT COUNT(*) AS cnt FROM deployments d \
             INNER JOIN projects p ON p.id = d.project_id \
             WHERE d.project_id = $1 AND d.pinned = TRUE AND p.is_deleted = FALSE"
        } else {
            "SELECT COUNT(*) AS cnt FROM deployments d \
             INNER JOIN projects p ON p.id = d.project_id \
             WHERE d.project_id = ?1 AND d.pinned != 0 AND p.is_deleted = 0"
        };
        let project_count: i64 = txn
            .query_one_raw(Statement::from_sql_and_values(
                backend,
                project_sql,
                [project_id.into()],
            ))
            .await?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let instance_sql = if is_pg {
            "SELECT COUNT(*) AS cnt FROM deployments d \
             INNER JOIN projects p ON p.id = d.project_id \
             WHERE d.pinned = TRUE AND p.is_deleted = FALSE"
        } else {
            "SELECT COUNT(*) AS cnt FROM deployments d \
             INNER JOIN projects p ON p.id = d.project_id \
             WHERE d.pinned != 0 AND p.is_deleted = 0"
        };
        let instance_count: i64 = txn
            .query_one_raw(Statement::from_string(backend, instance_sql.to_string()))
            .await?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        Ok((project_count.max(0) as u64, instance_count.max(0) as u64))
    }

    /// Pin or unpin a deployment, enforcing per-project (`5`) and instance-wide
    /// (`50`) quotas atomically inside a transaction serialized with image GC.
    pub async fn set_deployment_pinned(
        &self,
        project_id: i32,
        deployment_id: i32,
        pinned: bool,
    ) -> Result<DeploymentPinResult, DeploymentError> {
        // Coordinate with concurrent pin requests and with `DockerCleanupService`'s
        // pre-removal re-check + remove critical section so a pinned deployment
        // cannot be deleted by an in-flight GC pass and quotas stay exact.
        let _pin_gc_guard = webcasa_core::deployment_pin_gc_mutex().lock().await;

        let txn = self.db.begin().await?;
        let backend = txn.get_database_backend();
        let is_pg = matches!(backend, DatabaseBackend::Postgres);

        if is_pg {
            // Serialize concurrent pin transactions and GC passes across all
            // control-plane instances connected to PostgreSQL.
            txn.execute_raw(Statement::from_sql_and_values(
                backend,
                "SELECT pg_advisory_xact_lock($1)",
                [webcasa_core::DEPLOYMENT_PIN_GC_LOCK_KEY.into()],
            ))
            .await?;
        }

        let project = projects::Entity::find_by_id(project_id)
            .filter(projects::Column::IsDeleted.eq(false))
            .one(&txn)
            .await?
            .ok_or_else(|| {
                DeploymentError::NotFound(format!("Project {project_id} not found"))
            })?;

        let deployment = deployments::Entity::find_by_id(deployment_id)
            .filter(deployments::Column::ProjectId.eq(project.id))
            .one(&txn)
            .await?
            .ok_or_else(|| {
                DeploymentError::NotFound(format!(
                    "Deployment {deployment_id} not found in project {project_id}"
                ))
            })?;

        if pinned {
            if !PINNABLE_STATES.contains(&deployment.state.as_str()) {
                return Err(DeploymentError::DeploymentStateConflict {
                    deployment_id,
                    operation: "pin",
                    state: deployment.state.clone(),
                    expected: "deployed, completed, or stopped",
                });
            }

            let has_reusable_artifact = deployment
                .image_name
                .as_deref()
                .is_some_and(|s| !s.trim().is_empty())
                || deployment
                    .static_dir_location
                    .as_deref()
                    .is_some_and(|s| !s.trim().is_empty());
            if !has_reusable_artifact {
                return Err(DeploymentError::InvalidDeploymentState(format!(
                    "Cannot pin deployment {deployment_id}: it has no recorded image or static artifact to retain"
                )));
            }

            if !deployment.pinned {
                let now = chrono::Utc::now();
                // Atomic conditional UPDATE so concurrent pin requests cannot
                // exceed either the per-project or instance-wide quota.
                let update_sql = if is_pg {
                    "UPDATE deployments \
                     SET pinned = TRUE, updated_at = $1 \
                     WHERE id = $2 AND project_id = $3 AND pinned = FALSE \
                       AND (SELECT COUNT(*) FROM deployments d \
                            INNER JOIN projects p ON p.id = d.project_id \
                            WHERE d.project_id = $3 AND d.pinned = TRUE AND p.is_deleted = FALSE) < $4 \
                       AND (SELECT COUNT(*) FROM deployments d \
                            INNER JOIN projects p ON p.id = d.project_id \
                            WHERE d.pinned = TRUE AND p.is_deleted = FALSE) < $5"
                } else {
                    "UPDATE deployments \
                     SET pinned = 1, updated_at = ?1 \
                     WHERE id = ?2 AND project_id = ?3 AND pinned = 0 \
                       AND (SELECT COUNT(*) FROM deployments d \
                            INNER JOIN projects p ON p.id = d.project_id \
                            WHERE d.project_id = ?3 AND d.pinned != 0 AND p.is_deleted = 0) < ?4 \
                       AND (SELECT COUNT(*) FROM deployments d \
                            INNER JOIN projects p ON p.id = d.project_id \
                            WHERE d.pinned != 0 AND p.is_deleted = 0) < ?5"
                };
                let res = txn
                    .execute_raw(Statement::from_sql_and_values(
                        backend,
                        update_sql,
                        [
                            now.into(),
                            deployment_id.into(),
                            project_id.into(),
                            (MAX_PINNED_PER_PROJECT as i64).into(),
                            (MAX_PINNED_PER_INSTANCE as i64).into(),
                        ],
                    ))
                    .await?;

                if res.rows_affected() == 0 {
                    let (project_count, instance_count) =
                        Self::count_pinned_in_txn(&txn, project_id).await?;
                    if project_count >= MAX_PINNED_PER_PROJECT {
                        return Err(DeploymentError::PinQuotaExceeded {
                            scope: "project",
                            limit: MAX_PINNED_PER_PROJECT,
                            current: project_count,
                        });
                    }
                    if instance_count >= MAX_PINNED_PER_INSTANCE {
                        return Err(DeploymentError::PinQuotaExceeded {
                            scope: "instance",
                            limit: MAX_PINNED_PER_INSTANCE,
                            current: instance_count,
                        });
                    }
                    // Otherwise a concurrent request pinned the same deployment;
                    // verify it is now pinned before returning idempotently.
                    let refreshed = deployments::Entity::find_by_id(deployment_id)
                        .filter(deployments::Column::ProjectId.eq(project_id))
                        .one(&txn)
                        .await?
                        .ok_or_else(|| {
                            DeploymentError::NotFound(format!(
                                "Deployment {deployment_id} not found in project {project_id}"
                            ))
                        })?;
                    if !refreshed.pinned {
                        return Err(DeploymentError::PinQuotaExceeded {
                            scope: "instance",
                            limit: MAX_PINNED_PER_INSTANCE,
                            current: instance_count,
                        });
                    }
                }
            }
        } else if deployment.pinned {
            let mut active: deployments::ActiveModel = deployment.into();
            active.pinned = Set(false);
            active.updated_at = Set(chrono::Utc::now());
            active.update(&txn).await?;
        }

        let (project_pinned_count, instance_pinned_count) =
            Self::count_pinned_in_txn(&txn, project_id).await?;
        txn.commit().await?;

        Ok(DeploymentPinResult {
            deployment_id,
            project_id,
            pinned,
            project_pinned_count,
            project_pin_limit: MAX_PINNED_PER_PROJECT,
            instance_pinned_count,
            instance_pin_limit: MAX_PINNED_PER_INSTANCE,
            retention_note: PIN_RETENTION_NOTE.to_string(),
        })
    }
}
