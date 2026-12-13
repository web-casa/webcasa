// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Project deletion and the delivery-binding guard that precedes it.

use super::*;
use sea_orm::PaginatorTrait;

/// Maximum number of preview names returned per category before truncating.
const DELETION_PREVIEW_ITEM_LIMIT: usize = 50;

/// Point-in-time impact summary returned before a destructive project delete.
///
/// The actual `DELETE /projects/{id}` endpoint re-validates all blocking
/// conditions inside its own transaction; callers must treat this as an
/// advisory snapshot.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProjectDeletionPreview {
    pub project_id: i32,
    pub project_name: String,
    pub project_slug: String,
    pub environment_count: u64,
    pub active_container_count: u64,
    pub custom_domain_count: u64,
    pub linked_service_count: u64,
    pub linked_service_names: Vec<String>,
    pub linked_services_redacted: bool,
    pub linked_services_truncated: bool,
    pub target_ssh_server_count: u64,
    pub target_ssh_server_names: Vec<String>,
    pub target_ssh_servers_redacted: bool,
    pub delivery_binding_count: u64,
    pub delivery_binding_hostnames: Vec<String>,
    pub delivery_bindings_truncated: bool,
    pub can_delete: bool,
    pub blocking_reasons: Vec<String>,
}

impl ProjectService {
    /// Compute a read-only point-in-time deletion impact summary for `project_id`.
    ///
    /// Cross-resource names (`linked_service_names`, `target_ssh_server_names`)
    /// are populated only when the caller holds the corresponding read
    /// permission; otherwise only counts and `*_redacted = true` are returned.
    pub async fn preview_project_deletion(
        &self,
        project_id: i32,
        can_read_external_services: bool,
        can_read_system: bool,
    ) -> Result<ProjectDeletionPreview, ProjectError> {
        let project = projects::Entity::find_by_id(project_id)
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| ProjectError::NotFound(format!("project {} not found", project_id)))?;

        // Environments + optional per-environment target_ssh_server_id
        let env_rows: Vec<(i32, Option<webcasa_entities::deployment_config::DeploymentConfig>)> =
            environments::Entity::find()
                .filter(environments::Column::ProjectId.eq(project_id))
                .filter(environments::Column::DeletedAt.is_null())
                .select_only()
                .column(environments::Column::Id)
                .column(environments::Column::DeploymentConfig)
                .into_tuple()
                .all(self.db.as_ref())
                .await?;
        let environment_count = env_rows.len() as u64;

        // Active (non-deleted) containers belonging to this project's deployments
        let active_container_count = webcasa_entities::deployment_containers::Entity::find()
            .inner_join(deployments::Entity)
            .filter(deployments::Column::ProjectId.eq(project_id))
            .filter(webcasa_entities::deployment_containers::Column::DeletedAt.is_null())
            .count(self.db.as_ref())
            .await?;

        // Custom domains attached to this project
        let custom_domain_count = webcasa_entities::project_custom_domains::Entity::find()
            .filter(webcasa_entities::project_custom_domains::Column::ProjectId.eq(project_id))
            .count(self.db.as_ref())
            .await?;

        // Linked managed databases / external services (these are unlinked, not deleted)
        let linked_service_ids: Vec<i32> = project_services::Entity::find()
            .filter(project_services::Column::ProjectId.eq(project_id))
            .select_only()
            .column(project_services::Column::ServiceId)
            .into_tuple()
            .all(self.db.as_ref())
            .await?;
        let linked_service_count = linked_service_ids.len() as u64;
        let (linked_service_names, linked_services_redacted, linked_services_truncated) =
            if linked_service_count == 0 {
                (Vec::new(), false, false)
            } else if !can_read_external_services {
                (Vec::new(), true, false)
            } else {
                let mut names: Vec<String> = external_services::Entity::find()
                    .filter(external_services::Column::Id.is_in(linked_service_ids))
                    .select_only()
                    .column(external_services::Column::Name)
                    .order_by_asc(external_services::Column::Name)
                    .limit((DELETION_PREVIEW_ITEM_LIMIT + 1) as u64)
                    .into_tuple()
                    .all(self.db.as_ref())
                    .await?;
                let truncated = names.len() > DELETION_PREVIEW_ITEM_LIMIT;
                if truncated {
                    names.truncate(DELETION_PREVIEW_ITEM_LIMIT);
                }
                (names, false, truncated)
            };

        // Target SSH servers configured on the project or any active environment
        let mut ssh_ids: Vec<i32> = Vec::new();
        if let Some(id) = project
            .deployment_config
            .as_ref()
            .and_then(|cfg| cfg.configured_target_ssh_server_id())
        {
            ssh_ids.push(id);
        }
        for (_, env_cfg) in &env_rows {
            if let Some(id) = env_cfg
                .as_ref()
                .and_then(|cfg| cfg.configured_target_ssh_server_id())
            {
                if !ssh_ids.contains(&id) {
                    ssh_ids.push(id);
                }
            }
        }
        let target_ssh_server_count = ssh_ids.len() as u64;
        let (target_ssh_server_names, target_ssh_servers_redacted) =
            if target_ssh_server_count == 0 {
                (Vec::new(), false)
            } else if !can_read_system {
                (Vec::new(), true)
            } else {
                let names: Vec<String> = webcasa_entities::ssh_servers::Entity::find()
                    .filter(webcasa_entities::ssh_servers::Column::Id.is_in(ssh_ids))
                    .select_only()
                    .column(webcasa_entities::ssh_servers::Column::Name)
                    .order_by_asc(webcasa_entities::ssh_servers::Column::Name)
                    .limit(DELETION_PREVIEW_ITEM_LIMIT as u64)
                    .into_tuple()
                    .all(self.db.as_ref())
                    .await?;
                (names, false)
            };

        // CDN delivery bindings — the exact hard blocker enforced by `refuse_delivery_bindings`
        let delivery_binding_count = domain_delivery_bindings::Entity::find()
            .filter(domain_delivery_bindings::Column::ProjectId.eq(project_id))
            .count(self.db.as_ref())
            .await?;
        let (delivery_binding_hostnames, delivery_bindings_truncated) =
            if delivery_binding_count == 0 {
                (Vec::new(), false)
            } else {
                let mut hostnames: Vec<String> = domain_delivery_bindings::Entity::find()
                    .filter(domain_delivery_bindings::Column::ProjectId.eq(project_id))
                    .select_only()
                    .column(domain_delivery_bindings::Column::Hostname)
                    .order_by_asc(domain_delivery_bindings::Column::Hostname)
                    .limit((DELETION_PREVIEW_ITEM_LIMIT + 1) as u64)
                    .into_tuple()
                    .all(self.db.as_ref())
                    .await?;
                let truncated = hostnames.len() > DELETION_PREVIEW_ITEM_LIMIT;
                if truncated {
                    hostnames.truncate(DELETION_PREVIEW_ITEM_LIMIT);
                }
                (hostnames, truncated)
            };

        let mut blocking_reasons = Vec::new();
        if delivery_binding_count > 0 {
            blocking_reasons.push(format!(
                "Project still has {} active CDN delivery binding(s); remove them before deleting.",
                delivery_binding_count
            ));
        }
        let can_delete = blocking_reasons.is_empty();

        Ok(ProjectDeletionPreview {
            project_id: project.id,
            project_name: project.name,
            project_slug: project.slug,
            environment_count,
            active_container_count,
            custom_domain_count,
            linked_service_count,
            linked_service_names,
            linked_services_redacted,
            linked_services_truncated,
            target_ssh_server_count,
            target_ssh_server_names,
            target_ssh_servers_redacted,
            delivery_binding_count,
            delivery_binding_hostnames,
            delivery_bindings_truncated,
            can_delete,
            blocking_reasons,
        })
    }

    /// Fail with [`ProjectError::DeliveryBindingsExist`] when the project
    /// still has CDN delivery bindings, naming the affected hostnames.
    pub async fn ensure_no_delivery_bindings(&self, project_id: i32) -> Result<(), ProjectError> {
        Self::refuse_delivery_bindings(self.db.as_ref(), project_id).await
    }

    /// [`Self::ensure_no_delivery_bindings`] on `connection`, so a caller
    /// holding the project row lock counts bindings inside its transaction.
    async fn refuse_delivery_bindings<C: ConnectionTrait>(
        connection: &C,
        project_id: i32,
    ) -> Result<(), ProjectError> {
        let bindings: Vec<(i32, String)> = domain_delivery_bindings::Entity::find()
            .filter(domain_delivery_bindings::Column::ProjectId.eq(project_id))
            .select_only()
            .column(domain_delivery_bindings::Column::Id)
            .column(domain_delivery_bindings::Column::Hostname)
            .order_by_asc(domain_delivery_bindings::Column::Hostname)
            .into_tuple()
            .all(connection)
            .await?;
        if bindings.is_empty() {
            return Ok(());
        }
        let (binding_ids, hostnames): (Vec<i32>, Vec<String>) = bindings.into_iter().unzip();
        Err(ProjectError::DeliveryBindingsExist {
            project_id,
            binding_count: hostnames.len(),
            hostnames,
            binding_ids,
        })
    }

    /// No-op on embedded Turso/SQLite: TimescaleDB hypertable chunk-cascade
    /// foreign keys do not exist in the embedded control plane.
    pub async fn ensure_telemetry_detached(&self, _project_id: i32) -> Result<(), ProjectError> {
        Ok(())
    }

    /// Persist deletion intent before cancelling workflows or touching Docker.
    /// Deployment workers reject projects with this fence, closing the window
    /// where a new container could appear after the cleanup snapshot.
    ///
    /// The project row is locked `FOR UPDATE`, delivery bindings are counted
    /// and the fence is written in one transaction. A domain delivery
    /// reservation share-locks the same row and refuses a fenced project, so
    /// either it commits first and its binding is seen here, or it waits for
    /// this fence and refuses. A binding can therefore never appear behind the
    /// fence, where it would block the final delete while its cleanup refuses
    /// the deleted project. Retrying an already-fenced project is a no-op.
    ///
    /// Refused first while the telemetry tables are still in the delete
    /// cascade ([`Self::ensure_telemetry_detached`]), so nothing is fenced or
    /// torn down for a delete that cannot finish.
    pub async fn begin_project_deletion(&self, project_id: i32) -> Result<(), ProjectError> {
        self.ensure_telemetry_detached(project_id).await?;
        let txn = self.db.begin().await?;
        let outcome = Self::fence_locked_project(&txn, project_id).await;
        // End the transaction before returning, refusal included, so the row
        // lock is released when the caller sees the result rather than when
        // the pool gets round to rolling back a dropped transaction.
        match outcome {
            Ok(fenced) => {
                txn.commit().await?;
                if fenced {
                    info!(project_id, "Marked project for deletion");
                }
                Ok(())
            }
            Err(error) => {
                if let Err(rollback_error) = txn.rollback().await {
                    error!(
                        "Failed to roll back the deletion fence of project {} after it failed with '{}': {}",
                        project_id, error, rollback_error
                    );
                }
                Err(error)
            }
        }
    }

    /// The checks and the fence of [`Self::begin_project_deletion`], on
    /// `txn`. Returns whether this call wrote the fence: `false` when the
    /// project was already fenced.
    async fn fence_locked_project(
        txn: &DatabaseTransaction,
        project_id: i32,
    ) -> Result<bool, ProjectError> {
        let project = projects::Entity::find_by_id(project_id)
            .lock_exclusive()
            .one(txn)
            .await?
            .ok_or_else(|| ProjectError::NotFound(format!("project {} not found", project_id)))?;
        // Refuse before fencing or touching containers: a delivery binding
        // owns DNS records and CDN hostnames that only the delivery service
        // can clean up, and its foreign key would block the final delete.
        Self::refuse_delivery_bindings(txn, project_id).await?;
        if project.is_deleted {
            return Ok(false);
        }

        // Atomically verify deletion protection lock inside the same write
        // transaction as setting `is_deleted = true`, serializing with
        // `set_deletion_lock` and eliminating TOCTOU races.
        match txn
            .query_one_raw(sea_orm::Statement::from_sql_and_values(
                sea_orm::DbBackend::Sqlite,
                "SELECT 1 FROM resource_deletion_locks WHERE resource_type = 'project' AND resource_id = ?1",
                [project_id.into()],
            ))
            .await
        {
            Ok(Some(_)) => {
                return Err(ProjectError::Other(format!(
                    "Project {project_id} ('{}') is protected by a deletion lock; disable deletion protection before deleting.",
                    project.name
                )));
            }
            Ok(None) => {}
            Err(err) => {
                let msg = err.to_string().to_ascii_lowercase();
                if !(msg.contains("no such table") && msg.contains("resource_deletion_locks")) {
                    return Err(ProjectError::DatabaseError {
                        reason: format!(
                            "Failed to verify deletion protection lock for project {project_id}: {err}"
                        ),
                    });
                }
            }
        }

        let mut active: projects::ActiveModel = project.into();
        active.is_deleted = Set(true);
        active.deleted_at = Set(Some(chrono::Utc::now()));
        active.updated_at = Set(chrono::Utc::now());
        active.update(txn).await?;
        Ok(true)
    }

    /// Fail-closed deletion protection lock check. Must be called BEFORE any
    /// destructive teardown (fencing, cancelling deployments, removing containers).
    pub async fn ensure_not_deletion_locked(
        &self,
        project_id: i32,
        project_name: &str,
    ) -> Result<(), ProjectError> {
        match self
            .db
            .query_one_raw(sea_orm::Statement::from_sql_and_values(
                sea_orm::DbBackend::Sqlite,
                "SELECT 1 FROM resource_deletion_locks WHERE resource_type = 'project' AND resource_id = ?1",
                [project_id.into()],
            ))
            .await
        {
            Ok(Some(_)) => Err(ProjectError::Other(format!(
                "Project {project_id} ('{project_name}') is protected by a deletion lock; disable deletion protection before deleting."
            ))),
            Ok(None) => Ok(()),
            Err(err) => {
                let msg = err.to_string().to_ascii_lowercase();
                if msg.contains("no such table") && msg.contains("resource_deletion_locks") {
                    Ok(())
                } else {
                    Err(ProjectError::DatabaseError {
                        reason: format!(
                            "Failed to verify deletion protection lock for project {project_id}: {err}"
                        ),
                    })
                }
            }
        }
    }

    pub async fn delete_project(
        &self,
        project_id: i32,
        project_name: &str,
    ) -> Result<(), ProjectError> {
        self.ensure_not_deletion_locked(project_id, project_name)
            .await?;

        self.ensure_no_delivery_bindings(project_id).await?;
        self.ensure_telemetry_detached(project_id).await?;

        // Fetch environments before deletion to emit cleanup jobs.
        // We only need id, name, and project_id — use select_only to avoid loading full models.
        let environments_to_delete: Vec<(i32, String, i32)> =
            webcasa_entities::environments::Entity::find()
                .filter(webcasa_entities::environments::Column::ProjectId.eq(project_id))
                .select_only()
                .column(webcasa_entities::environments::Column::Id)
                .column(webcasa_entities::environments::Column::Name)
                .column(webcasa_entities::environments::Column::ProjectId)
                .into_tuple()
                .all(self.db.as_ref())
                .await
                .map_err(|e| ProjectError::Other(e.to_string()))?;

        // Emit EnvironmentDeleted jobs before deletion so subscribers can clean up
        for (env_id, env_name, env_project_id) in &environments_to_delete {
            let env_deleted_job = Job::EnvironmentDeleted(webcasa_core::EnvironmentDeletedJob {
                environment_id: *env_id,
                environment_name: env_name.clone(),
                project_id: *env_project_id,
            });

            if let Err(e) = self.queue_service.send(env_deleted_job).await {
                warn!(
                    "Failed to emit EnvironmentDeleted job for environment {}: {}",
                    env_id, e
                );
            }
        }

        self.delete_project_rows(project_id, project_name).await?;

        // Emit ProjectDeleted job for async cleanup (e.g. status monitors)
        let project_deleted_job = Job::ProjectDeleted(ProjectDeletedJob {
            project_id,
            project_name: project_name.to_string(),
        });

        if let Err(e) = self.queue_service.send(project_deleted_job).await {
            warn!(
                "Failed to emit ProjectDeleted job for project {}: {}",
                project_id, e
            );
        }

        info!(
            "Project {} and all related data deleted successfully",
            project_id
        );

        Ok(())
    }

    /// Delete the project row in one transaction, retried when it meets a
    /// deadlock or a serialization failure.
    ///
    /// Control-plane data (deployments, environments, domains, crons,
    /// env_vars, services, etc.) goes with the row through ON DELETE CASCADE,
    /// which locks those rows in cascade order. Work still finishing on the
    /// project (a deployment completing, a request being logged) can hold one
    /// of them while it waits for the project row, and PostgreSQL then aborts
    /// one side with a deadlock. The aborted attempt rolls back entirely, so
    /// it is retried as a whole; once the attempts are spent the caller gets
    /// [`ProjectError::DeleteContended`] naming the project, with nothing
    /// removed.
    ///
    /// The high-volume telemetry tables hold no foreign key to the project,
    /// so they are not part of this statement: their rows are purged in the
    /// background, from the purge row committed in the same transaction, so
    /// the project can't disappear without one.
    async fn delete_project_rows(
        &self,
        project_id: i32,
        project_name: &str,
    ) -> Result<(), ProjectError> {
        let retry = webcasa_core::retry::RetryConfig::new(DELETE_ATTEMPTS)
            .with_base_delay(std::time::Duration::from_millis(200))
            .with_max_delay(std::time::Duration::from_secs(2));
        let mut attempts = 0;
        retry
            .retry_if(
                || {
                    attempts += 1;
                    async move {
                        let txn = self.db.begin().await?;
                        let deleted = webcasa_entities::projects::Entity::delete_by_id(project_id)
                            .exec(&txn)
                            .await?;
                        if deleted.rows_affected > 0 {
                            super::data_purge::ProjectDataPurger::enqueue(
                                &txn,
                                project_id,
                                project_name,
                            )
                            .await?;
                        }
                        txn.commit().await
                    }
                },
                is_transaction_conflict,
            )
            .await
            .map_err(|source| {
                if is_transaction_conflict(&source) {
                    ProjectError::DeleteContended {
                        project_id,
                        attempts,
                        source,
                    }
                } else {
                    ProjectError::from(source)
                }
            })
    }
}

/// Attempts at the final row delete before giving up with
/// [`ProjectError::DeleteContended`].
const DELETE_ATTEMPTS: u32 = 4;

/// Whether the database aborted the transaction because it conflicted with a
/// concurrent one (SQLite busy/locked, deadlock `40P01`, serialization failure
/// `40001`): the whole transaction rolled back and can be run again.
fn is_transaction_conflict(error: &sea_orm::DbErr) -> bool {
    match error {
        sea_orm::DbErr::Exec(inner) | sea_orm::DbErr::Query(inner) => {
            let msg = inner.to_string().to_ascii_lowercase();
            msg.contains("database is locked")
                || msg.contains("database table is locked")
                || msg.contains("sqlite_busy")
                || msg.contains("deadlock")
                || msg.contains("40p01")
                || msg.contains("40001")
                || msg.contains("serialization")
        }
        _ => false,
    }
}
