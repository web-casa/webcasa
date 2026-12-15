// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Database Branching + TTL automatic expiration service (DBaaS Phase 2).
//!
//! Enables Neon / Wharf style instant isolated database branches for PostgreSQL
//! and MariaDB without requiring ZFS/Btrfs on the host:
//! - Clones via streaming `pg_dump` / `mariadb-dump` directly into a newly
//!   provisioned, credential-isolated branch container (supports `full` and
//!   `schema_only` modes).
//! - Enforces a concurrency cap (`MAX_CONCURRENT_CLONES = 2`) and 5-minute hard
//!   deadline so small 1 vCPU / 2 GB hosts are never saturated.
//! - Supports optional TTL expiration with a lightweight 60-second background
//!   reaper that cleanly tears down expired branches via
//!   `ExternalServiceManager::delete_service`.

use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use bollard::container::LogOutput;
use bollard::exec::{CreateExecOptions, StartExecOptions, StartExecResults};
use bollard::Docker;
use chrono::{DateTime, Duration as ChronoDuration, Utc};
use futures::StreamExt;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, QueryOrder, Set,
};
use sha2::{Digest, Sha256};
use thiserror::Error;
use tokio::io::AsyncWriteExt;
use tokio::sync::Semaphore;
use tokio::time::{interval, timeout};
use tokio_util::sync::CancellationToken;
use tracing::{error, info, warn};
use webcasa_core::DockerHandle;
use webcasa_entities::{external_service_branches, external_services};
use webcasa_providers_core::externalsvc::naming::{
    mariadb_container_name, postgres_container_name,
};

use crate::services::{
    CreateExternalServiceRequest, ExternalServiceError, ExternalServiceManager,
};

/// Maximum simultaneous dump/restore branch clone operations on this node.
pub const MAX_CONCURRENT_CLONES: usize = 2;
/// Hard timeout for a single branch dump/restore pass.
pub const CLONE_TIMEOUT: Duration = Duration::from_secs(300);
/// Allowed TTL range in minutes (15 minutes to 30 days).
pub const MIN_TTL_MINUTES: i64 = 15;
pub const MAX_TTL_MINUTES: i64 = 30 * 24 * 60;
/// Background TTL reaper cadence.
const REAPER_INTERVAL: Duration = Duration::from_secs(60);
/// Maximum branch name length.
const MAX_BRANCH_NAME_LEN: usize = 32;

/// Cloning fidelity for a new database branch.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CloneMode {
    Full,
    SchemaOnly,
}

impl CloneMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Full => "full",
            Self::SchemaOnly => "schema_only",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, BranchError> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "full" | "" => Ok(Self::Full),
            "schema_only" | "schema-only" => Ok(Self::SchemaOnly),
            other => Err(BranchError::Validation {
                reason: format!(
                    "Invalid clone_mode '{other}'; expected 'full' or 'schema_only'"
                ),
            }),
        }
    }
}

/// Typed errors for database branching operations.
#[derive(Debug, Error)]
pub enum BranchError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("Service {service_id} is not a database branch")]
    NotABranch { service_id: i32 },
    #[error("Database branching is not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Invalid branch request: {reason}")]
    Validation { reason: String },
    #[error("Branch conflict for service {service_id}: {reason}")]
    Conflict { service_id: i32, reason: String },
    #[error("Too many concurrent branch clones are running (limit {limit}); retry shortly")]
    ConcurrencyLimit { limit: usize },
    #[error("Branch clone for service {service_id} timed out after {secs}s")]
    CloneTimeout { service_id: i32, secs: u64 },
    #[error("Branch clone for service {service_id} failed: {reason}")]
    CloneFailed { service_id: i32, reason: String },
    #[error("Failed managing branch service {service_id}: {source}")]
    ServiceManager {
        service_id: i32,
        #[source]
        source: ExternalServiceError,
    },
    #[error("Database error during branch operation for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
}

/// Request to create a new branch from a parent database service.
#[derive(Debug, Clone)]
pub struct CreateBranchInput {
    pub parent_service_id: i32,
    pub branch_name: String,
    pub clone_mode: CloneMode,
    /// Optional TTL in minutes (`None` = permanent branch).
    pub ttl_minutes: Option<i64>,
    pub created_by_user_id: i32,
}

/// Summary of a single database branch joined with its service status.
#[derive(Debug, Clone)]
pub struct BranchSummary {
    pub service_id: i32,
    pub service_name: String,
    pub service_type: String,
    pub service_status: String,
    pub parent_service_id: Option<i32>,
    pub parent_service_name: Option<String>,
    pub branch_name: String,
    pub clone_mode: String,
    pub status: String,
    pub expires_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

/// Full branch lineage view for a service (both its parent link if it is a
/// branch and any child branches created from it).
#[derive(Debug, Clone)]
pub struct BranchOverview {
    pub service_id: i32,
    pub service_type: String,
    pub supported: bool,
    pub unsupported_reason: Option<String>,
    pub current_branch: Option<BranchSummary>,
    pub child_branches: Vec<BranchSummary>,
}

/// Service owning database branching, streaming clone, and TTL reaping.
pub struct DatabaseBranchService {
    db: Arc<DatabaseConnection>,
    service_manager: Arc<ExternalServiceManager>,
    docker_handle: Arc<DockerHandle>,
    local_workloads_enabled: bool,
    clone_permits: Arc<Semaphore>,
}

impl DatabaseBranchService {
    pub fn new(
        db: Arc<DatabaseConnection>,
        service_manager: Arc<ExternalServiceManager>,
        docker_handle: Arc<DockerHandle>,
        local_workloads_enabled: bool,
    ) -> Self {
        Self {
            db,
            service_manager,
            docker_handle,
            local_workloads_enabled,
            clone_permits: Arc::new(Semaphore::new(MAX_CONCURRENT_CLONES)),
        }
    }

    /// Check whether `service` is eligible to serve as a branch parent.
    pub fn check_parent_eligibility(
        &self,
        service: &external_services::Model,
    ) -> Result<(), BranchError> {
        if !self.local_workloads_enabled {
            return Err(BranchError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Local workloads are disabled on this node.".to_string(),
            });
        }
        if service.node_id.is_some() {
            return Err(BranchError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Database branching currently supports control-plane local services only."
                    .to_string(),
            });
        }
        if service.topology != "standalone" {
            return Err(BranchError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Database branching currently supports standalone services only."
                    .to_string(),
            });
        }
        if service.container_name.is_some() {
            return Err(BranchError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Database branching is not supported for externally imported containers."
                    .to_string(),
            });
        }
        if !matches!(service.service_type.as_str(), "postgres" | "mariadb") {
            return Err(BranchError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: format!(
                    "Database branching supports PostgreSQL and MariaDB (got '{}').",
                    service.service_type
                ),
            });
        }
        Ok(())
    }

    /// Return branch overview (parent link + child branches) for `service_id`.
    pub async fn get_overview(&self, service_id: i32) -> Result<BranchOverview, BranchError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?
            .ok_or(BranchError::ServiceNotFound { service_id })?;

        let (supported, unsupported_reason) = match self.check_parent_eligibility(&service) {
            Ok(()) => (true, None),
            Err(BranchError::Unsupported { reason, .. }) => (false, Some(reason)),
            Err(other) => return Err(other),
        };

        // Check if this service itself is a branch.
        let self_branch_row = external_service_branches::Entity::find()
            .filter(external_service_branches::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?;

        let current_branch = if let Some(row) = self_branch_row {
            let parent_name = if let Some(pid) = row.parent_service_id {
                external_services::Entity::find_by_id(pid)
                    .one(self.db.as_ref())
                    .await
                    .map_err(|source| BranchError::Database { service_id, source })?
                    .map(|p| p.name)
            } else {
                None
            };
            Some(BranchSummary {
                service_id: service.id,
                service_name: service.name.clone(),
                service_type: service.service_type.clone(),
                service_status: service.status.clone(),
                parent_service_id: row.parent_service_id,
                parent_service_name: parent_name,
                branch_name: row.branch_name,
                clone_mode: row.clone_mode,
                status: row.status,
                expires_at: row.expires_at,
                created_at: row.created_at,
            })
        } else {
            None
        };

        // Load all child branches in two batched queries (no N+1).
        let child_rows = external_service_branches::Entity::find()
            .filter(external_service_branches::Column::ParentServiceId.eq(service_id))
            .order_by_desc(external_service_branches::Column::CreatedAt)
            .all(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?;

        let child_ids: Vec<i32> = child_rows.iter().map(|r| r.service_id).collect();
        let child_services: HashMap<i32, external_services::Model> = if child_ids.is_empty() {
            HashMap::new()
        } else {
            external_services::Entity::find()
                .filter(external_services::Column::Id.is_in(child_ids))
                .all(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database { service_id, source })?
                .into_iter()
                .map(|m| (m.id, m))
                .collect()
        };

        let child_branches = child_rows
            .into_iter()
            .filter_map(|row| {
                let svc = child_services.get(&row.service_id)?;
                Some(BranchSummary {
                    service_id: svc.id,
                    service_name: svc.name.clone(),
                    service_type: svc.service_type.clone(),
                    service_status: svc.status.clone(),
                    parent_service_id: row.parent_service_id,
                    parent_service_name: Some(service.name.clone()),
                    branch_name: row.branch_name,
                    clone_mode: row.clone_mode,
                    status: row.status,
                    expires_at: row.expires_at,
                    created_at: row.created_at,
                })
            })
            .collect();

        Ok(BranchOverview {
            service_id: service.id,
            service_type: service.service_type,
            supported,
            unsupported_reason,
            current_branch,
            child_branches,
        })
    }

    /// Create an isolated database branch from `input.parent_service_id`,
    /// stream-clone its schema/data, and record optional TTL expiration.
    pub async fn create_branch(
        &self,
        input: CreateBranchInput,
    ) -> Result<BranchSummary, BranchError> {
        let branch_name = validate_branch_name(&input.branch_name)?;
        let expires_at = compute_expires_at(Utc::now(), input.ttl_minutes)?;

        let parent = external_services::Entity::find_by_id(input.parent_service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: input.parent_service_id,
                source,
            })?
            .ok_or(BranchError::ServiceNotFound {
                service_id: input.parent_service_id,
            })?;

        self.check_parent_eligibility(&parent)?;
        if parent.status != "running" {
            return Err(BranchError::Validation {
                reason: format!(
                    "Start parent service '{}' before creating a branch.",
                    parent.name
                ),
            });
        }

        let _permit = self
            .clone_permits
            .clone()
            .try_acquire_owned()
            .map_err(|_| BranchError::ConcurrencyLimit {
                limit: MAX_CONCURRENT_CLONES,
            })?;

        let docker = self
            .docker_handle
            .cloned()
            .ok_or_else(|| BranchError::CloneFailed {
                service_id: parent.id,
                reason: "Docker runtime is unavailable on this node.".to_string(),
            })?;

        let parent_params = self
            .service_manager
            .get_service_parameters(parent.id)
            .await
            .map_err(|source| BranchError::ServiceManager {
                service_id: parent.id,
                source,
            })?;

        let child_service_name = derive_branch_service_name(&parent.name, &branch_name);
        let child_params = build_child_service_parameters(&parent.service_type, &parent_params);

        let service_type_enum = match parent.service_type.as_str() {
            "postgres" => crate::externalsvc::ServiceType::Postgres,
            "mariadb" => crate::externalsvc::ServiceType::Mariadb,
            other => {
                return Err(BranchError::Unsupported {
                    service_id: parent.id,
                    name: parent.name,
                    reason: format!("Unsupported branch engine '{other}'."),
                });
            }
        };

        let create_req = CreateExternalServiceRequest {
            name: child_service_name.clone(),
            service_type: service_type_enum,
            version: parent.version.clone(),
            parameters: child_params,
            node_id: None,
            topology: "standalone".to_string(),
            members: Vec::new(),
        };

        let created = self
            .service_manager
            .create_service_for_user(create_req, input.created_by_user_id)
            .await
            .map_err(|source| BranchError::ServiceManager {
                service_id: parent.id,
                source,
            })?;

        let child_id = created.id;

        // Persist `creating` metadata immediately BEFORE streaming clone so an
        // unexpected restart/cancellation still tracks the child service.
        let creating_row = external_service_branches::ActiveModel {
            service_id: Set(child_id),
            parent_service_id: Set(Some(parent.id)),
            branch_name: Set(branch_name.clone()),
            clone_mode: Set(input.clone_mode.as_str().to_string()),
            status: Set("creating".to_string()),
            expires_at: Set(expires_at),
            created_by_user_id: Set(Some(input.created_by_user_id)),
            ..Default::default()
        };
        let inserted = match creating_row.insert(self.db.as_ref()).await {
            Ok(m) => m,
            Err(source) => {
                let _ = self.service_manager.delete_service(child_id).await;
                return Err(BranchError::Database {
                    service_id: child_id,
                    source,
                });
            }
        };

        let parent_container = match parent.service_type.as_str() {
            "postgres" => postgres_container_name(&parent.name),
            "mariadb" => mariadb_container_name(&parent.name),
            _ => unreachable!(),
        };
        let child_container = match parent.service_type.as_str() {
            "postgres" => postgres_container_name(&created.name),
            "mariadb" => mariadb_container_name(&created.name),
            _ => unreachable!(),
        };

        let clone_res = timeout(
            CLONE_TIMEOUT,
            stream_clone_database(
                &docker,
                &parent.service_type,
                &parent_container,
                &child_container,
                input.clone_mode,
            ),
        )
        .await;

        match clone_res {
            Ok(Ok(())) => {}
            Ok(Err(reason)) => {
                warn!(
                    parent_service_id = parent.id,
                    child_service_id = child_id,
                    %reason,
                    "Database branch clone failed; rolling back child service"
                );
                if let Err(del_err) = self.service_manager.delete_service(child_id).await {
                    error!(child_service_id = child_id, error = %del_err, "Rollback delete failed after branch clone error");
                }
                return Err(BranchError::CloneFailed {
                    service_id: parent.id,
                    reason,
                });
            }
            Err(_) => {
                warn!(
                    parent_service_id = parent.id,
                    child_service_id = child_id,
                    "Database branch clone timed out; rolling back child service"
                );
                let _ = self.service_manager.delete_service(child_id).await;
                return Err(BranchError::CloneTimeout {
                    service_id: parent.id,
                    secs: CLONE_TIMEOUT.as_secs(),
                });
            }
        }

        let mut ready_active: external_service_branches::ActiveModel = inserted.into();
        ready_active.status = Set("ready".to_string());
        let finalized = ready_active
            .update(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: child_id,
                source,
            })?;

        info!(
            parent_service_id = parent.id,
            child_service_id = child_id,
            branch_name = %branch_name,
            clone_mode = input.clone_mode.as_str(),
            expires_at = ?expires_at,
            "Created isolated database branch"
        );

        Ok(BranchSummary {
            service_id: child_id,
            service_name: created.name,
            service_type: parent.service_type,
            service_status: created.status,
            parent_service_id: Some(parent.id),
            parent_service_name: Some(parent.name),
            branch_name,
            clone_mode: input.clone_mode.as_str().to_string(),
            status: finalized.status,
            expires_at: finalized.expires_at,
            created_at: finalized.created_at,
        })
    }

    /// Extend a branch's TTL by `add_minutes` (from `max(now, current_expires_at)`).
    pub async fn extend_ttl(
        &self,
        service_id: i32,
        add_minutes: i64,
    ) -> Result<BranchSummary, BranchError> {
        if !(MIN_TTL_MINUTES..=MAX_TTL_MINUTES).contains(&add_minutes) {
            return Err(BranchError::Validation {
                reason: format!(
                    "ttl_minutes must be between {MIN_TTL_MINUTES} and {MAX_TTL_MINUTES} (got {add_minutes})"
                ),
            });
        }

        for attempt in 0..3 {
            let row = external_service_branches::Entity::find()
                .filter(external_service_branches::Column::ServiceId.eq(service_id))
                .filter(external_service_branches::Column::Status.eq("ready"))
                .one(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database { service_id, source })?
                .ok_or(BranchError::NotABranch { service_id })?;

            let Some(current_expires) = row.expires_at else {
                return Err(BranchError::Validation {
                    reason: "Branch is permanent (no TTL set); cannot extend TTL on a permanent branch."
                        .to_string(),
                });
            };

            let now = Utc::now();
            let base = current_expires.max(now);
            let new_expires = (base + ChronoDuration::minutes(add_minutes))
                .min(now + ChronoDuration::minutes(MAX_TTL_MINUTES));

            // Optimistic concurrency guard on `status = 'ready'` AND exact previous `expires_at`
            // prevents both lost updates under concurrent `extend_ttl` and races with reaper/`promote_branch`.
            let update_res = external_service_branches::Entity::update_many()
                .col_expr(
                    external_service_branches::Column::ExpiresAt,
                    sea_orm::sea_query::Expr::value(Some(new_expires)),
                )
                .col_expr(
                    external_service_branches::Column::UpdatedAt,
                    sea_orm::sea_query::Expr::value(now),
                )
                .filter(external_service_branches::Column::Id.eq(row.id))
                .filter(external_service_branches::Column::Status.eq("ready"))
                .filter(external_service_branches::Column::ExpiresAt.eq(Some(current_expires)))
                .exec(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database { service_id, source })?;
            if update_res.rows_affected == 0 {
                if attempt < 2 {
                    continue;
                }
                return Err(BranchError::Conflict {
                    service_id,
                    reason: "Branch TTL changed concurrently; please retry.".to_string(),
                });
            }

            let updated = external_service_branches::Entity::find_by_id(row.id)
                .one(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database { service_id, source })?
                .ok_or(BranchError::NotABranch { service_id })?;

            return self.summary_for_row(updated).await;
        }
        Err(BranchError::Conflict {
            service_id,
            reason: "Branch TTL changed concurrently; please retry.".to_string(),
        })
    }

    /// Promote a temporary branch to a permanent database (`expires_at = None`).
    pub async fn promote_branch(&self, service_id: i32) -> Result<BranchSummary, BranchError> {
        let row = external_service_branches::Entity::find()
            .filter(external_service_branches::Column::ServiceId.eq(service_id))
            .filter(external_service_branches::Column::Status.eq("ready"))
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?
            .ok_or(BranchError::NotABranch { service_id })?;

        let now = Utc::now();
        let update_res = external_service_branches::Entity::update_many()
            .col_expr(
                external_service_branches::Column::ExpiresAt,
                sea_orm::sea_query::Expr::value(Option::<DateTime<Utc>>::None),
            )
            .col_expr(
                external_service_branches::Column::UpdatedAt,
                sea_orm::sea_query::Expr::value(now),
            )
            .filter(external_service_branches::Column::Id.eq(row.id))
            .filter(external_service_branches::Column::Status.eq("ready"))
            .exec(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?;
        if update_res.rows_affected == 0 {
            return Err(BranchError::NotABranch { service_id });
        }

        let updated = external_service_branches::Entity::find_by_id(row.id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database { service_id, source })?
            .ok_or(BranchError::NotABranch { service_id })?;

        info!(service_id, "Promoted temporary database branch to permanent");
        self.summary_for_row(updated).await
    }

    /// Register a child service created by `RestoreService` (`NewService` mode)
    /// as a tracked TTL branch under `parent_service_id` (`clone_mode = "backup_restore"`).
    /// Both parent and child services must exist, share the same supported
    /// engine type (`postgres` / `mariadb`), and the child must not already be
    /// registered as a branch.
    pub async fn register_restored_branch(
        &self,
        parent_service_id: i32,
        child_service_id: i32,
        branch_name: &str,
        ttl_minutes: Option<i64>,
        created_by_user_id: Option<i32>,
    ) -> Result<BranchSummary, BranchError> {
        if parent_service_id == child_service_id {
            return Err(BranchError::Validation {
                reason: "Child branch service ID cannot equal parent service ID.".to_string(),
            });
        }
        let clean_name = validate_branch_name(branch_name)?;
        let expires_at = match ttl_minutes {
            Some(mins) => {
                if !(MIN_TTL_MINUTES..=MAX_TTL_MINUTES).contains(&mins) {
                    return Err(BranchError::Validation {
                        reason: format!(
                            "TTL must be between {MIN_TTL_MINUTES} and {MAX_TTL_MINUTES} minutes."
                        ),
                    });
                }
                Some(Utc::now() + ChronoDuration::minutes(mins))
            }
            None => None,
        };

        let parent = external_services::Entity::find_by_id(parent_service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: parent_service_id,
                source,
            })?
            .ok_or(BranchError::ServiceNotFound {
                service_id: parent_service_id,
            })?;
        let child = external_services::Entity::find_by_id(child_service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: child_service_id,
                source,
            })?
            .ok_or(BranchError::ServiceNotFound {
                service_id: child_service_id,
            })?;

        self.check_parent_eligibility(&parent)?;
        self.check_parent_eligibility(&child)?;
        if parent.service_type != child.service_type {
            return Err(BranchError::Unsupported {
                service_id: parent_service_id,
                name: parent.name,
                reason: format!(
                    "Parent ('{}') and restored child ('{}') must share the same database engine.",
                    parent.service_type, child.service_type
                ),
            });
        }

        // Pre-check uniqueness constraints so callers get 409 Conflict instead of 500.
        if external_service_branches::Entity::find()
            .filter(external_service_branches::Column::ServiceId.eq(child_service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: child_service_id,
                source,
            })?
            .is_some()
        {
            return Err(BranchError::Conflict {
                service_id: child_service_id,
                reason: format!("Service {child_service_id} is already registered as a branch."),
            });
        }

        if external_service_branches::Entity::find()
            .filter(external_service_branches::Column::ParentServiceId.eq(parent_service_id))
            .filter(external_service_branches::Column::BranchName.eq(&clean_name))
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: parent_service_id,
                source,
            })?
            .is_some()
        {
            return Err(BranchError::Conflict {
                service_id: parent_service_id,
                reason: format!(
                    "Branch name '{clean_name}' already exists under parent service {parent_service_id}."
                ),
            });
        }

        // Cycle check: ensure `child_service_id` is not an ancestor of `parent_service_id`.
        let mut cursor = Some(parent_service_id);
        for _ in 0..32 {
            let Some(curr_id) = cursor else {
                break;
            };
            let ancestor = external_service_branches::Entity::find()
                .filter(external_service_branches::Column::ServiceId.eq(curr_id))
                .one(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database {
                    service_id: curr_id,
                    source,
                })?;
            let Some(anc_row) = ancestor else {
                break;
            };
            if anc_row.parent_service_id == Some(child_service_id) {
                return Err(BranchError::Validation {
                    reason: format!(
                        "Cannot register service {child_service_id} under {parent_service_id}: would create a parent-child cycle."
                    ),
                });
            }
            cursor = anc_row.parent_service_id;
        }

        let now = Utc::now();
        let active = external_service_branches::ActiveModel {
            service_id: Set(child_service_id),
            parent_service_id: Set(Some(parent_service_id)),
            branch_name: Set(clean_name),
            clone_mode: Set("backup_restore".to_string()),
            status: Set("ready".to_string()),
            expires_at: Set(expires_at),
            created_by_user_id: Set(created_by_user_id),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let inserted = active
            .insert(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: child_service_id,
                source,
            })?;

        info!(
            parent_service_id,
            child_service_id,
            branch_name = %inserted.branch_name,
            "Registered S3-restored service as tracked database branch"
        );
        self.summary_for_row(inserted).await
    }

    async fn summary_for_row(
        &self,
        row: external_service_branches::Model,
    ) -> Result<BranchSummary, BranchError> {
        let svc = external_services::Entity::find_by_id(row.service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| BranchError::Database {
                service_id: row.service_id,
                source,
            })?
            .ok_or(BranchError::ServiceNotFound {
                service_id: row.service_id,
            })?;
        let parent_name = if let Some(pid) = row.parent_service_id {
            external_services::Entity::find_by_id(pid)
                .one(self.db.as_ref())
                .await
                .map_err(|source| BranchError::Database {
                    service_id: row.service_id,
                    source,
                })?
                .map(|p| p.name)
        } else {
            None
        };

        Ok(BranchSummary {
            service_id: svc.id,
            service_name: svc.name,
            service_type: svc.service_type,
            service_status: svc.status,
            parent_service_id: row.parent_service_id,
            parent_service_name: parent_name,
            branch_name: row.branch_name,
            clone_mode: row.clone_mode,
            status: row.status,
            expires_at: row.expires_at,
            created_at: row.created_at,
        })
    }

    /// Reconcile stale interrupted `creating` / `reaping` branch rows whose
    /// lease exceeded 15 minutes (well past `CLONE_TIMEOUT = 5m`) so crash or
    /// task cancellation never leaves rows permanently stuck.
    async fn reconcile_interrupted_branches(&self, now: DateTime<Utc>) {
        let stale_cutoff = now - ChronoDuration::minutes(15);

        // 1. Stale `reaping` rows: if the underlying service is already gone,
        //    delete the branch row; otherwise revert to `ready` so the reaper retries.
        if let Ok(stale_reaping) = external_service_branches::Entity::find()
            .filter(external_service_branches::Column::Status.eq("reaping"))
            .filter(external_service_branches::Column::UpdatedAt.lte(stale_cutoff))
            .all(self.db.as_ref())
            .await
        {
            for row in stale_reaping {
                let svc_exists = external_services::Entity::find_by_id(row.service_id)
                    .one(self.db.as_ref())
                    .await
                    .ok()
                    .flatten()
                    .is_some();
                if !svc_exists {
                    let _ = external_service_branches::Entity::delete_by_id(row.id)
                        .exec(self.db.as_ref())
                        .await;
                    info!(
                        service_id = row.service_id,
                        branch_name = %row.branch_name,
                        "Cleaned up stale reaping branch row whose service was already deleted"
                    );
                } else {
                    let _ = external_service_branches::Entity::update_many()
                        .col_expr(
                            external_service_branches::Column::Status,
                            sea_orm::sea_query::Expr::value("ready"),
                        )
                        .col_expr(
                            external_service_branches::Column::UpdatedAt,
                            sea_orm::sea_query::Expr::value(now),
                        )
                        .filter(external_service_branches::Column::Id.eq(row.id))
                        .filter(external_service_branches::Column::Status.eq("reaping"))
                        .exec(self.db.as_ref())
                        .await;
                    warn!(
                        service_id = row.service_id,
                        branch_name = %row.branch_name,
                        "Reverted stale reaping branch row back to ready for retry"
                    );
                }
            }
        }

        // 2. Stale `creating` rows: mark `failed` instead of blindly deleting an
        //    uncertain service so operators can inspect or remove it explicitly.
        if let Ok(res) = external_service_branches::Entity::update_many()
            .col_expr(
                external_service_branches::Column::Status,
                sea_orm::sea_query::Expr::value("failed"),
            )
            .col_expr(
                external_service_branches::Column::UpdatedAt,
                sea_orm::sea_query::Expr::value(now),
            )
            .filter(external_service_branches::Column::Status.eq("creating"))
            .filter(external_service_branches::Column::UpdatedAt.lte(stale_cutoff))
            .exec(self.db.as_ref())
            .await
        {
            if res.rows_affected > 0 {
                warn!(
                    count = res.rows_affected,
                    "Marked stale interrupted creating database branch rows as failed"
                );
            }
        }
    }

    /// Reap all expired branches (`status = 'ready' AND expires_at <= now()`)
    /// using an atomic conditional claim (`status = 'reaping'`) so concurrent
    /// extend/promote calls can never lose data.
    pub async fn reap_expired_branches(&self) -> usize {
        let now = Utc::now();
        self.reconcile_interrupted_branches(now).await;
        let expired = match external_service_branches::Entity::find()
            .filter(external_service_branches::Column::Status.eq("ready"))
            .filter(external_service_branches::Column::ExpiresAt.is_not_null())
            .filter(external_service_branches::Column::ExpiresAt.lte(now))
            .all(self.db.as_ref())
            .await
        {
            Ok(rows) => rows,
            Err(e) => {
                warn!(error = %e, "Failed querying expired database branches");
                return 0;
            }
        };

        let mut reaped = 0usize;
        for row in expired {
            // Atomically claim the row only if it is STILL ready and expired.
            let claim = external_service_branches::Entity::update_many()
                .col_expr(
                    external_service_branches::Column::Status,
                    sea_orm::sea_query::Expr::value("reaping"),
                )
                .col_expr(
                    external_service_branches::Column::UpdatedAt,
                    sea_orm::sea_query::Expr::value(now),
                )
                .filter(external_service_branches::Column::Id.eq(row.id))
                .filter(external_service_branches::Column::Status.eq("ready"))
                .filter(external_service_branches::Column::ExpiresAt.is_not_null())
                .filter(external_service_branches::Column::ExpiresAt.lte(now))
                .exec(self.db.as_ref())
                .await;

            match claim {
                Ok(res) if res.rows_affected == 1 => {}
                _ => continue, // Extended, promoted, or claimed concurrently.
            }

            info!(
                service_id = row.service_id,
                parent_service_id = ?row.parent_service_id,
                branch_name = %row.branch_name,
                expires_at = ?row.expires_at,
                "Reaping expired database branch"
            );
            match self.service_manager.delete_service(row.service_id).await {
                Ok(()) => reaped += 1,
                Err(ExternalServiceError::ServiceNotFound { .. }) => {
                    let _ = external_service_branches::Entity::delete_by_id(row.id)
                        .exec(self.db.as_ref())
                        .await;
                    reaped += 1;
                }
                Err(e) => {
                    // Revert claim to `ready` so linked/protected services can retry or be promoted.
                    let _ = external_service_branches::Entity::update_many()
                        .col_expr(
                            external_service_branches::Column::Status,
                            sea_orm::sea_query::Expr::value("ready"),
                        )
                        .filter(external_service_branches::Column::Id.eq(row.id))
                        .exec(self.db.as_ref())
                        .await;
                    error!(
                        service_id = row.service_id,
                        error = %e,
                        "Failed deleting expired database branch; reverted claim for retry"
                    );
                }
            }
        }
        reaped
    }

    /// Spawn the lightweight background TTL reaper loop.
    pub fn spawn_ttl_reaper(self: Arc<Self>, cancel: CancellationToken) {
        if !self.local_workloads_enabled {
            return;
        }
        tokio::spawn(async move {
            let mut ticker = interval(REAPER_INTERVAL);
            loop {
                tokio::select! {
                    _ = cancel.cancelled() => break,
                    _ = ticker.tick() => {
                        let count = self.reap_expired_branches().await;
                        if count > 0 {
                            info!(reaped = count, "Expired database branch reaper sweep completed");
                        }
                    }
                }
            }
        });
    }
}

/// Validate a branch slug: 1..=32 chars, lowercase ASCII alphanumeric + `-`,
/// cannot start or end with `-`.
pub fn validate_branch_name(raw: &str) -> Result<String, BranchError> {
    let trimmed = raw.trim().to_ascii_lowercase();
    if trimmed.is_empty() || trimmed.len() > MAX_BRANCH_NAME_LEN {
        return Err(BranchError::Validation {
            reason: format!(
                "branch_name must be 1..={MAX_BRANCH_NAME_LEN} characters (got len={})",
                trimmed.len()
            ),
        });
    }
    if trimmed.starts_with('-')
        || trimmed.ends_with('-')
        || !trimmed
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    {
        return Err(BranchError::Validation {
            reason: "branch_name must contain only lowercase letters, digits, and hyphens, and cannot start or end with a hyphen.".to_string(),
        });
    }
    Ok(trimmed)
}

/// Compute `expires_at` from optional `ttl_minutes`, enforcing safe bounds.
pub fn compute_expires_at(
    now: DateTime<Utc>,
    ttl_minutes: Option<i64>,
) -> Result<Option<DateTime<Utc>>, BranchError> {
    let Some(mins) = ttl_minutes else {
        return Ok(None);
    };
    if !(MIN_TTL_MINUTES..=MAX_TTL_MINUTES).contains(&mins) {
        return Err(BranchError::Validation {
            reason: format!(
                "ttl_minutes must be between {MIN_TTL_MINUTES} and {MAX_TTL_MINUTES} (got {mins})"
            ),
        });
    }
    Ok(Some(now + ChronoDuration::minutes(mins)))
}

/// Derive a collision-resistant, DNS/Docker-safe service name for a branch
/// (preserves branch_name and appends a 4-hex digest suffix when parent is long).
pub fn derive_branch_service_name(parent_name: &str, branch_name: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(parent_name.as_bytes());
    hasher.update(b"/");
    hasher.update(branch_name.as_bytes());
    let suffix = hex::encode(&hasher.finalize()[..2]);
    let max_parent = 60usize.saturating_sub(branch_name.len() + 9); // "-br-" + "-" + 4hex
    let parent_part: String = parent_name
        .chars()
        .take(max_parent.max(8))
        .collect::<String>()
        .trim_end_matches('-')
        .to_string();
    format!("{parent_part}-br-{branch_name}-{suffix}")
}

/// Copy non-secret structural parameters (image, database, username) from the
/// parent service while omitting port and passwords so the branch gets a fresh
/// loopback port and fresh CSPRNG credentials.
fn build_child_service_parameters(
    service_type: &str,
    parent_params: &HashMap<String, serde_json::Value>,
) -> HashMap<String, serde_json::Value> {
    let mut child = HashMap::new();
    for key in ["docker_image", "database", "username"] {
        if let Some(val) = parent_params.get(key) {
            child.insert(key.to_string(), val.clone());
        }
    }
    if service_type == "mariadb" {
        if let Some(val) = parent_params.get("size_profile") {
            child.insert("size_profile".to_string(), val.clone());
        }
    }
    child
}

/// Stream a logical SQL dump from `src_container` directly into `dst_container`
/// via Docker exec without writing dump files to host disk.
async fn stream_clone_database(
    docker: &Docker,
    service_type: &str,
    src_container: &str,
    dst_container: &str,
    mode: CloneMode,
) -> Result<(), String> {
    let (dump_cmd, restore_cmd) = match (service_type, mode) {
        ("postgres", CloneMode::Full) => (
            "pg_dump -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\" --no-owner --no-privileges --clean --if-exists",
            "psql -v ON_ERROR_STOP=1 -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\"",
        ),
        ("postgres", CloneMode::SchemaOnly) => (
            "pg_dump -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\" --schema-only --no-owner --no-privileges --clean --if-exists",
            "psql -v ON_ERROR_STOP=1 -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\"",
        ),
        ("mariadb", CloneMode::Full) => (
            "if command -v mariadb-dump >/dev/null 2>&1; then d=mariadb-dump; else d=mysqldump; fi; $d --single-transaction --quick -uroot -p\"$MARIADB_ROOT_PASSWORD\" \"$MARIADB_DATABASE\"",
            "if command -v mariadb >/dev/null 2>&1; then c=mariadb; else c=mysql; fi; $c -uroot -p\"$MARIADB_ROOT_PASSWORD\" \"$MARIADB_DATABASE\"",
        ),
        ("mariadb", CloneMode::SchemaOnly) => (
            "if command -v mariadb-dump >/dev/null 2>&1; then d=mariadb-dump; else d=mysqldump; fi; $d --no-data --single-transaction -uroot -p\"$MARIADB_ROOT_PASSWORD\" \"$MARIADB_DATABASE\"",
            "if command -v mariadb >/dev/null 2>&1; then c=mariadb; else c=mysql; fi; $c -uroot -p\"$MARIADB_ROOT_PASSWORD\" \"$MARIADB_DATABASE\"",
        ),
        _ => return Err(format!("Unsupported engine '{service_type}' for branch clone")),
    };

    let timeout_secs = CLONE_TIMEOUT.as_secs();
    let bounded_dump_cmd = format!(
        "if command -v timeout >/dev/null 2>&1; then timeout -k 10 {timeout_secs} sh -c '{}'; else {dump_cmd}; fi",
        dump_cmd.replace('\'', "'\\''")
    );
    let bounded_restore_cmd = format!(
        "if command -v timeout >/dev/null 2>&1; then timeout -k 10 {timeout_secs} sh -c '{}'; else {restore_cmd}; fi",
        restore_cmd.replace('\'', "'\\''")
    );

    let dump_exec = docker
        .create_exec(
            src_container,
            CreateExecOptions {
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                cmd: Some(vec!["sh", "-c", bounded_dump_cmd.as_str()]),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| format!("failed creating dump exec on '{src_container}': {e}"))?;

    let restore_exec = docker
        .create_exec(
            dst_container,
            CreateExecOptions {
                attach_stdin: Some(true),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                cmd: Some(vec!["sh", "-c", bounded_restore_cmd.as_str()]),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| format!("failed creating restore exec on '{dst_container}': {e}"))?;

    let StartExecResults::Attached {
        output: mut dump_out,
        ..
    } = docker
        .start_exec(&dump_exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| format!("failed starting dump exec on '{src_container}': {e}"))?
    else {
        return Err("dump exec did not attach stdout".to_string());
    };

    let StartExecResults::Attached {
        output: mut restore_out,
        input: mut restore_in,
    } = docker
        .start_exec(&restore_exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| format!("failed starting restore exec on '{dst_container}': {e}"))?
    else {
        return Err("restore exec did not attach stdin".to_string());
    };

    // Drain restore stdout/stderr concurrently so the child container never deadlocks on a full pipe.
    let restore_drain = tokio::spawn(async move {
        let mut stderr_tail = String::new();
        while let Some(item) = restore_out.next().await {
            if let Ok(LogOutput::StdErr { message }) = item {
                if stderr_tail.len() < 1024 {
                    stderr_tail.push_str(&String::from_utf8_lossy(&message));
                }
            }
        }
        stderr_tail
    });

    let mut dump_stderr = String::new();
    while let Some(chunk) = dump_out.next().await {
        match chunk {
            Ok(LogOutput::StdOut { message }) => {
                restore_in
                    .write_all(&message)
                    .await
                    .map_err(|e| format!("failed writing dump stream to branch container: {e}"))?;
            }
            Ok(LogOutput::StdErr { message }) => {
                if dump_stderr.len() < 1024 {
                    dump_stderr.push_str(&String::from_utf8_lossy(&message));
                }
            }
            Ok(_) => {}
            Err(e) => return Err(format!("error reading dump stream: {e}")),
        }
    }
    let _ = restore_in.shutdown().await;
    drop(restore_in);

    let restore_stderr = restore_drain.await.unwrap_or_default();

    let dump_status = docker
        .inspect_exec(&dump_exec.id)
        .await
        .map_err(|e| format!("failed inspecting dump exec exit code: {e}"))?;
    if dump_status.exit_code.unwrap_or(-1) != 0 {
        return Err(format!(
            "source dump exited with {:?}: {}",
            dump_status.exit_code,
            dump_stderr.trim()
        ));
    }

    let restore_status = docker
        .inspect_exec(&restore_exec.id)
        .await
        .map_err(|e| format!("failed inspecting restore exec exit code: {e}"))?;
    if restore_status.exit_code.unwrap_or(-1) != 0 {
        return Err(format!(
            "branch restore exited with {:?}: {}",
            restore_status.exit_code,
            restore_stderr.trim()
        ));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn branch_name_validation_enforces_slug_rules() {
        assert_eq!(validate_branch_name("pr-42").unwrap(), "pr-42");
        assert_eq!(validate_branch_name(" Staging1 ").unwrap(), "staging1");
        assert!(validate_branch_name("").is_err());
        assert!(validate_branch_name("-bad").is_err());
        assert!(validate_branch_name("bad-").is_err());
        assert!(validate_branch_name("bad_name").is_err());
        assert!(validate_branch_name(&"a".repeat(33)).is_err());
    }

    #[test]
    fn ttl_bounds_enforced() {
        let now = Utc::now();
        assert!(compute_expires_at(now, None).unwrap().is_none());
        assert!(compute_expires_at(now, Some(60)).unwrap().is_some());
        assert!(compute_expires_at(now, Some(5)).is_err());
        assert!(compute_expires_at(now, Some(MAX_TTL_MINUTES + 1)).is_err());
    }

    #[test]
    fn clone_mode_parses_correctly() {
        assert_eq!(CloneMode::parse("full").unwrap(), CloneMode::Full);
        assert_eq!(CloneMode::parse("schema_only").unwrap(), CloneMode::SchemaOnly);
        assert!(CloneMode::parse("snapshot").is_err());
    }

    #[test]
    fn child_parameters_never_copy_parent_passwords_or_port() {
        let parent = HashMap::from([
            ("docker_image".to_string(), serde_json::json!("postgres:17")),
            ("database".to_string(), serde_json::json!("app")),
            ("username".to_string(), serde_json::json!("postgres")),
            ("password".to_string(), serde_json::json!("supersecret")),
            ("port".to_string(), serde_json::json!("5432")),
        ]);
        let child = build_child_service_parameters("postgres", &parent);
        assert_eq!(child.get("database"), Some(&serde_json::json!("app")));
        assert!(!child.contains_key("password"));
        assert!(!child.contains_key("port"));
    }

    #[tokio::test]
    async fn extend_ttl_rejects_permanent_branch() {
        use sea_orm::{DatabaseBackend, MockDatabase};
        use webcasa_core::EncryptionService;

        let now = Utc::now();
        let permanent_row = external_service_branches::Model {
            id: 1,
            service_id: 42,
            parent_service_id: Some(10),
            branch_name: "prod-restored".to_string(),
            clone_mode: "backup_restore".to_string(),
            status: "ready".to_string(),
            expires_at: None,
            created_by_user_id: Some(1),
            created_at: now,
            updated_at: now,
        };
        let db = Arc::new(
            MockDatabase::new(DatabaseBackend::Postgres)
                .append_query_results([[permanent_row]])
                .into_connection(),
        );
        let enc = Arc::new(EncryptionService::new("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef").unwrap());
        let docker_handle = Arc::new(DockerHandle::disabled("test", "test"));
        let docker = Arc::new(Docker::connect_with_local_defaults().unwrap());
        let dns_registry = Arc::new(webcasa_dns::DnsRegistry::new(db.clone()));
        let svc_manager = Arc::new(ExternalServiceManager::new(
            db.clone(),
            enc,
            docker,
            dns_registry,
        ));
        let branch_svc = DatabaseBranchService::new(db, svc_manager, docker_handle, true);

        let err = branch_svc.extend_ttl(42, 60).await.unwrap_err();
        assert!(matches!(err, BranchError::Validation { .. }));
    }
}
