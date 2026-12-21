// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Persistent out-of-band human approval queue for guarded AI write operations.
//!
//! Security properties enforced here:
//! - Guarded AI writes NEVER execute directly and NEVER receive an MCP
//!   self-confirmable `proposal_token`.
//! - Execution payloads are AES-256-GCM encrypted at rest via
//!   [`EncryptionService`] and integrity-checked via SHA-256 before replay.
//! - Every terminal transition (`executed`, `failed`, `rejected`, `expired`,
//!   `unknown`) immediately clears `encrypted_payload = NULL`.
//! - Approval claims use an atomic conditional `UPDATE ... WHERE status='pending'
//!   AND expires_at > ?` and release the write lock before any external I/O.
//! - Startup recovery marks stale `approved`/`executing` rows as `unknown` and
//!   clears their payloads (never auto-replaying non-idempotent mutations).
//! - Approval endpoints enforce four layers: interactive human browser session
//!   (`auth.is_session() && auth.session_id().is_some()`), same-origin CSRF
//!   protection, real-time dual-principal permission intersection (preserving
//!   the requester key's immutable `ApiKeyScope`), and step-up MFA for
//!   destructive operations.

use std::sync::Arc;

use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Json},
    Extension,
};
use chrono::{Duration, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, DbBackend, EntityTrait, PaginatorTrait,
    QueryFilter, QueryOrder, QuerySelect, Set, Statement,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use thiserror::Error;
use tracing::{error, info, warn};
use utoipa::{OpenApi, ToSchema};
use uuid::Uuid;
use webcasa_ai_api_tools::{
    redaction::redact_api_result, ApiCallScope, ProjectSelectorScope, WriteApiToolsHandle,
    WriteApproval,
};
use webcasa_auth::{cap_api_key_grant, current_owner_role, verify_same_origin_csrf, RequireAuth};
use webcasa_authz::{ApiKeyScope, AuthContext, Permission, Role};
use webcasa_core::{
    error_builder::ErrorBuilder,
    problemdetails::Problem,
    AuditLogger, AuditOperation, EncryptionService, RequestMetadata,
    SensitiveAction, SensitiveActionAuthorizer, UtcDateTime,
};
use webcasa_database::DbConnection;
use webcasa_entities::{ai_action_approvals, api_keys, users};

/// Default TTL for a pending guarded AI write approval (15 minutes).
pub const APPROVAL_TTL_MINUTES: i64 = 15;

/// Console path where human operators review and approve pending AI actions.
pub const APPROVAL_CONSOLE_PATH: &str = "/settings/ai-approvals";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoredApprovalPayload {
    pub operation_id: String,
    pub method: String,
    pub path: String,
    pub params: Value,
    pub plugin_revision: Option<String>,
}

#[derive(Debug, Clone)]
pub struct EnqueueApprovalInput {
    pub action_kind: String,
    pub tool_name: String,
    pub project_id: Option<i32>,
    pub requested_by_user_id: i32,
    pub requested_by_key_id: Option<i32>,
    pub redacted_preview: Value,
    pub payload: StoredApprovalPayload,
    pub target_state_fingerprint: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct AiApprovalResponse {
    pub id: String,
    pub action_kind: String,
    pub tool_name: String,
    pub risk_tier: String,
    pub project_id: Option<i32>,
    pub requested_by_user_id: i32,
    pub requested_by_key_id: Option<i32>,
    pub redacted_preview: Value,
    pub payload_sha256: String,
    pub status: String,
    #[schema(value_type = String, format = "date-time")]
    pub expires_at: UtcDateTime,
    pub decided_by_user_id: Option<i32>,
    #[schema(value_type = Option<String>, format = "date-time")]
    pub decided_at: Option<UtcDateTime>,
    pub result_summary: Option<String>,
    #[schema(value_type = String, format = "date-time")]
    pub created_at: UtcDateTime,
    #[schema(value_type = String, format = "date-time")]
    pub updated_at: UtcDateTime,
}

impl From<ai_action_approvals::Model> for AiApprovalResponse {
    fn from(model: ai_action_approvals::Model) -> Self {
        let redacted_preview =
            serde_json::from_str(&model.redacted_preview_json).unwrap_or_else(|_| Value::Null);
        Self {
            id: model.id,
            action_kind: model.action_kind,
            tool_name: model.tool_name,
            risk_tier: model.risk_tier,
            project_id: model.project_id,
            requested_by_user_id: model.requested_by_user_id,
            requested_by_key_id: model.requested_by_key_id,
            redacted_preview,
            payload_sha256: model.payload_sha256,
            status: model.status,
            expires_at: model.expires_at,
            decided_by_user_id: model.decided_by_user_id,
            decided_at: model.decided_at,
            result_summary: model.result_summary,
            created_at: model.created_at,
            updated_at: model.updated_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct AiApprovalListResponse {
    pub approvals: Vec<AiApprovalResponse>,
    pub total: u64,
    pub pending_count: u64,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct ListAiApprovalsQuery {
    pub status: Option<String>,
    pub page: Option<u64>,
    pub page_size: Option<u64>,
}

#[derive(Debug, Clone, Default, Deserialize, ToSchema)]
pub struct AiApprovalDecisionRequest {
    pub reason: Option<String>,
}

#[derive(Debug, Error)]
pub enum AiApprovalError {
    #[error("AI approval '{id}' not found")]
    NotFound { id: String },

    #[error("AI approval '{id}' cannot be decided: {reason}")]
    Conflict { id: String, reason: String },

    #[error("AI approval '{id}' denied: {reason}")]
    Forbidden { id: String, reason: String },

    #[error("AI approval '{id}' requires step-up verification")]
    StepUpRequired { id: String, problem: Box<Problem> },

    #[error("Invalid pagination parameters: page={page}, page_size={page_size}")]
    InvalidPagination { page: u64, page_size: u64 },

    #[error("AI approval '{id}' payload integrity check failed: {reason}")]
    PayloadIntegrity { id: String, reason: String },

    #[error("AI approval execution unavailable: write API caller is not initialized")]
    ExecutorUnavailable,

    #[error("Database error while processing AI approval: {0}")]
    Database(#[from] sea_orm::DbErr),

    #[error("Encryption error while protecting AI approval '{approval_id}': {reason}")]
    Encryption { approval_id: String, reason: String },

    #[error("Serialization error while processing AI approval payload: {0}")]
    Serialization(#[from] serde_json::Error),
}

impl From<AiApprovalError> for Problem {
    fn from(err: AiApprovalError) -> Self {
        match err {
            AiApprovalError::NotFound { .. } => ErrorBuilder::new(StatusCode::NOT_FOUND)
                .type_("https://web.casa/probs/ai-approval-not-found")
                .title("AI Approval Not Found")
                .detail(err.to_string())
                .build(),
            AiApprovalError::Conflict { .. } => ErrorBuilder::new(StatusCode::CONFLICT)
                .type_("https://web.casa/probs/ai-approval-conflict")
                .title("AI Approval State Conflict")
                .detail(err.to_string())
                .build(),
            AiApprovalError::Forbidden { .. } => ErrorBuilder::new(StatusCode::FORBIDDEN)
                .type_("https://web.casa/probs/ai-approval-forbidden")
                .title("AI Approval Forbidden")
                .detail(err.to_string())
                .build(),
            AiApprovalError::StepUpRequired { problem, .. } => *problem,
            AiApprovalError::InvalidPagination { .. } => ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .type_("https://web.casa/probs/invalid-pagination")
                .title("Invalid Pagination")
                .detail(err.to_string())
                .build(),
            AiApprovalError::PayloadIntegrity { .. } => {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://web.casa/probs/ai-approval-integrity")
                    .title("AI Approval Integrity Failure")
                    .detail(err.to_string())
                    .build()
            }
            AiApprovalError::ExecutorUnavailable => {
                ErrorBuilder::new(StatusCode::SERVICE_UNAVAILABLE)
                    .type_("https://web.casa/probs/ai-approval-executor-unavailable")
                    .title("AI Approval Executor Unavailable")
                    .detail(err.to_string())
                    .build()
            }
            AiApprovalError::Database(_)
            | AiApprovalError::Encryption { .. }
            | AiApprovalError::Serialization(_) => {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://web.casa/probs/ai-approval-internal")
                    .title("AI Approval Internal Error")
                    .detail(err.to_string())
                    .build()
            }
        }
    }
}

#[derive(Debug, Serialize)]
struct AiApprovalAuditEvent {
    operation_type: String,
    user_id: Option<i32>,
    ip_address: Option<String>,
    user_agent: String,
    approval_id: String,
    tool_name: String,
    project_id: Option<i32>,
    status: String,
    detail: Option<String>,
}

impl AuditOperation for AiApprovalAuditEvent {
    fn operation_type(&self) -> String {
        self.operation_type.clone()
    }
    fn user_id(&self) -> Option<i32> {
        self.user_id
    }
    fn ip_address(&self) -> Option<String> {
        self.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.user_agent
    }
    fn serialize(&self) -> Result<String, webcasa_core::AuditError> {
        serde_json::to_string(self)
            .map_err(|e| webcasa_core::AuditError::serialize(&self.operation_type, e))
    }
}

pub struct AiApprovalService {
    db: Arc<DbConnection>,
    encryption: Arc<EncryptionService>,
    audit_service: Arc<dyn AuditLogger>,
    sensitive_action_authorizer: Arc<dyn SensitiveActionAuthorizer>,
    write_api_tools: Arc<WriteApiToolsHandle>,
}

impl AiApprovalService {
    pub fn new(
        db: Arc<DbConnection>,
        encryption: Arc<EncryptionService>,
        audit_service: Arc<dyn AuditLogger>,
        sensitive_action_authorizer: Arc<dyn SensitiveActionAuthorizer>,
        write_api_tools: Arc<WriteApiToolsHandle>,
    ) -> Self {
        Self {
            db,
            encryption,
            audit_service,
            sensitive_action_authorizer,
            write_api_tools,
        }
    }

    /// Startup crash recovery: mark any stale `approved` or `executing` rows
    /// as `unknown` and wipe their encrypted payloads. Non-idempotent writes
    /// are NEVER auto-replayed after a process restart.
    pub async fn recover_in_flight_on_startup(&self) -> Result<u64, AiApprovalError> {
        let now = Utc::now().to_rfc3339();
        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'unknown', \
                     encrypted_payload = NULL, \
                     result_summary = 'Interrupted during control plane restart; never auto-replayed', \
                     updated_at = ?1 \
                 WHERE status IN ('approved', 'executing')",
                [now.into()],
            ))
            .await?;
        let count = res.rows_affected();
        if count > 0 {
            warn!(
                recovered = count,
                "Marked interrupted AI action approvals as unknown and wiped encrypted payloads"
            );
        }
        Ok(count)
    }

    /// Sweep expired pending rows and reconcile stale in-flight (`approved` /
    /// `executing`) rows whose execution lease exceeded 10 minutes into
    /// `unknown`, wiping encrypted payloads in both cases.
    pub async fn expire_stale_pending(&self) -> Result<u64, AiApprovalError> {
        let now_dt = Utc::now();
        let now = now_dt.to_rfc3339();
        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'expired', \
                     encrypted_payload = NULL, \
                     updated_at = ?1 \
                 WHERE status = 'pending' AND expires_at <= ?1",
                [now.clone().into()],
            ))
            .await?;

        let stale_cutoff = (now_dt - chrono::Duration::minutes(10)).to_rfc3339();
        let stale = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'unknown', \
                     encrypted_payload = NULL, \
                     result_summary = 'Execution lease timed out; outcome unknown and never auto-replayed', \
                     updated_at = ?1 \
                 WHERE status IN ('approved', 'executing') AND updated_at <= ?2",
                [now.into(), stale_cutoff.into()],
            ))
            .await?;
        if stale.rows_affected() > 0 {
            warn!(
                reconciled = stale.rows_affected(),
                "Reconciled stale in-flight AI action approvals to unknown after lease timeout"
            );
        }
        Ok(res.rows_affected() + stale.rows_affected())
    }

    /// Persist a guarded AI write into `ai_action_approvals` for out-of-band
    /// human review.
    pub async fn enqueue_guarded_write(
        &self,
        input: EnqueueApprovalInput,
        metadata: &RequestMetadata,
    ) -> Result<AiApprovalResponse, AiApprovalError> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now();
        let expires_at = now + Duration::minutes(APPROVAL_TTL_MINUTES);

        let payload_json = serde_json::to_string(&input.payload)?;
        let payload_sha256 = sha256_hex(&payload_json);
        let encrypted_payload = self
            .encryption
            .encrypt_string(&payload_json)
            .map_err(|e| AiApprovalError::Encryption {
                approval_id: id.clone(),
                reason: e.to_string(),
            })?;
        let redacted_preview_json = serde_json::to_string(&input.redacted_preview)?;

        let model = ai_action_approvals::ActiveModel {
            id: Set(id.clone()),
            action_kind: Set(input.action_kind),
            tool_name: Set(input.tool_name.clone()),
            risk_tier: Set("guarded_write".to_string()),
            project_id: Set(input.project_id),
            requested_by_user_id: Set(input.requested_by_user_id),
            requested_by_key_id: Set(input.requested_by_key_id),
            redacted_preview_json: Set(redacted_preview_json),
            encrypted_payload: Set(Some(encrypted_payload)),
            payload_sha256: Set(payload_sha256),
            plugin_revision: Set(input.payload.plugin_revision),
            target_state_fingerprint: Set(input.target_state_fingerprint),
            status: Set("pending".to_string()),
            expires_at: Set(expires_at),
            decided_by_user_id: Set(None),
            decided_at: Set(None),
            result_summary: Set(None),
            created_at: Set(now),
            updated_at: Set(now),
        };

        let inserted = model.insert(self.db.as_ref()).await?;

        self.write_audit(
            "AI_APPROVAL_QUEUED",
            Some(input.requested_by_user_id),
            metadata,
            &id,
            &input.tool_name,
            input.project_id,
            "pending",
            None,
        )
        .await;

        Ok(AiApprovalResponse::from(inserted))
    }

    /// List approval records with optional status filter and pagination.
    /// Non-admin users only see approvals they requested.
    pub async fn list_approvals(
        &self,
        auth: &AuthContext,
        status_filter: Option<&str>,
        page: u64,
        page_size: u64,
    ) -> Result<AiApprovalListResponse, AiApprovalError> {
        if let Err(err) = self.expire_stale_pending().await {
            warn!(%err, "Failed to sweep expired AI approvals before listing");
        }

        let page = page.max(1);
        let page_size = page_size.clamp(1, 100);
        let offset = (page - 1)
            .checked_mul(page_size)
            .ok_or(AiApprovalError::InvalidPagination { page, page_size })?;
        let can_view_all =
            auth.is_admin() || auth.has_permission(&Permission::SystemAdmin);

        let mut query = ai_action_approvals::Entity::find();
        let mut count_query = ai_action_approvals::Entity::find();
        let mut pending_query = ai_action_approvals::Entity::find()
            .filter(ai_action_approvals::Column::Status.eq("pending"));

        if !can_view_all {
            let uid = auth.user_id();
            query = query.filter(ai_action_approvals::Column::RequestedByUserId.eq(uid));
            count_query =
                count_query.filter(ai_action_approvals::Column::RequestedByUserId.eq(uid));
            pending_query =
                pending_query.filter(ai_action_approvals::Column::RequestedByUserId.eq(uid));
        }

        if let Some(status) = status_filter.filter(|s| !s.is_empty() && *s != "all") {
            query = query.filter(ai_action_approvals::Column::Status.eq(status));
            count_query = count_query.filter(ai_action_approvals::Column::Status.eq(status));
        }

        let total = count_query.count(self.db.as_ref()).await?;
        let pending_count = pending_query.count(self.db.as_ref()).await?;
        let rows = query
            .order_by_desc(ai_action_approvals::Column::CreatedAt)
            .offset(offset)
            .limit(page_size)
            .all(self.db.as_ref())
            .await?;

        Ok(AiApprovalListResponse {
            approvals: rows.into_iter().map(AiApprovalResponse::from).collect(),
            total,
            pending_count,
        })
    }

    /// Re-verify the requester (user + API key if present) against live DB
    /// state and compute the real-time permission intersection between the
    /// requester and the human approver, preserving the requester's immutable
    /// `ApiKeyScope`.
    async fn resolve_dual_principal_auth(
        &self,
        approver: &AuthContext,
        row: &ai_action_approvals::Model,
    ) -> Result<AuthContext, AiApprovalError> {
        let requester_user = users::Entity::find_by_id(row.requested_by_user_id)
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| AiApprovalError::Forbidden {
                id: row.id.clone(),
                reason: format!(
                    "requester user {} no longer exists",
                    row.requested_by_user_id
                ),
            })?;
        if requester_user.deleted_at.is_some() {
            return Err(AiApprovalError::Forbidden {
                id: row.id.clone(),
                reason: format!("requester user {} is deleted", row.requested_by_user_id),
            });
        }

        let owner_role = current_owner_role(self.db.as_ref(), requester_user.id).await?;

        let (requester_auth, preserved_scope, key_name, key_id) =
            if let Some(key_id) = row.requested_by_key_id {
                let key = api_keys::Entity::find_by_id(key_id)
                    .one(self.db.as_ref())
                    .await?
                    .ok_or_else(|| AiApprovalError::Forbidden {
                        id: row.id.clone(),
                        reason: format!("requesting API key {key_id} was deleted"),
                    })?;
                if key.user_id != requester_user.id {
                    return Err(AiApprovalError::Forbidden {
                        id: row.id.clone(),
                        reason: format!("API key {key_id} owner mismatch"),
                    });
                }
                if !key.is_active {
                    return Err(AiApprovalError::Forbidden {
                        id: row.id.clone(),
                        reason: format!("requesting API key {key_id} has been deactivated"),
                    });
                }
                if let Some(exp) = key.expires_at {
                    if exp <= Utc::now() {
                        return Err(AiApprovalError::Forbidden {
                            id: row.id.clone(),
                            reason: format!("requesting API key {key_id} has expired"),
                        });
                    }
                }
                if key.updated_at > row.created_at {
                    return Err(AiApprovalError::Forbidden {
                        id: row.id.clone(),
                        reason: format!(
                            "requesting API key {key_id} was rotated or modified after this proposal was queued"
                        ),
                    });
                }
                let parsed_role = if key.role_type == "custom" {
                    None
                } else {
                    Role::from_str(&key.role_type)
                };
                let parsed_perms: Option<Vec<Permission>> = key.permissions.as_deref().map(|raw| {
                    serde_json::from_str::<Vec<String>>(raw)
                        .unwrap_or_default()
                        .into_iter()
                        .filter_map(|p| Permission::from_str(&p))
                        .collect()
                });
                let (capped_role, capped_perms) =
                    cap_api_key_grant(parsed_role, parsed_perms, &owner_role);
                let scope = ApiKeyScope::from_ids(key.project_id, key.environment_id)
                    .map_err(|e| AiApprovalError::Forbidden {
                        id: row.id.clone(),
                        reason: format!("invalid API key scope on key {key_id}: {e}"),
                    })?;
                let ctx = AuthContext::new_api_key(
                    requester_user.clone(),
                    capped_role,
                    capped_perms,
                    key.name.clone(),
                    key.id,
                )
                .with_api_key_scope(scope);
                (ctx, scope, key.name, key.id)
            } else {
                let ctx = AuthContext::new_session(requester_user.clone(), owner_role);
                (ctx, None, "session-requester".to_string(), 0)
            };

        let intersected_permissions: Vec<Permission> = Permission::all()
            .into_iter()
            .filter(|perm| requester_auth.has_permission(perm) && approver.has_permission(perm))
            .collect();

        if intersected_permissions.is_empty() {
            return Err(AiApprovalError::Forbidden {
                id: row.id.clone(),
                reason: "empty effective permission intersection between requester and approver"
                    .to_string(),
            });
        }

        // Preserve `Role::Admin` ONLY when BOTH the original requester AND the
        // human approver are instance admins, while still enforcing the
        // permission intersection and original API key resource scope.
        let effective_role =
            if requester_auth.is_instance_admin() && approver.is_instance_admin() {
                Some(Role::Admin)
            } else {
                None
            };

        let effective = AuthContext::new_api_key(
            requester_user,
            effective_role,
            Some(intersected_permissions),
            key_name,
            key_id,
        )
        .with_api_key_scope(preserved_scope);

        Ok(effective)
    }

    /// Approve a pending guarded AI write, claim it via atomic CAS, replay the
    /// verified payload through `WriteApiToolsHandle`, and wipe the encrypted
    /// payload on completion or failure.
    pub async fn approve_and_execute(
        &self,
        approver: &AuthContext,
        metadata: &RequestMetadata,
        id: &str,
    ) -> Result<AiApprovalResponse, AiApprovalError> {
        let row = ai_action_approvals::Entity::find_by_id(id.to_string())
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| AiApprovalError::NotFound { id: id.to_string() })?;

        let now = Utc::now();
        if row.status != "pending" {
            return Err(AiApprovalError::Conflict {
                id: id.to_string(),
                reason: format!("approval is already in status '{}'", row.status),
            });
        }
        if row.expires_at <= now {
            self.mark_terminal_from(
                id,
                &["pending"],
                "expired",
                Some("Approval expired before decision"),
            )
            .await?;
            return Err(AiApprovalError::Conflict {
                id: id.to_string(),
                reason: "approval has expired".to_string(),
            });
        }

        // Only the original requester or an admin/system_admin may approve.
        let can_decide = approver.user_id() == row.requested_by_user_id
            || approver.is_admin()
            || approver.has_permission(&Permission::SystemAdmin);
        if !can_decide {
            return Err(AiApprovalError::Forbidden {
                id: id.to_string(),
                reason: "only the requesting user or an administrator can approve this action"
                    .to_string(),
            });
        }

        // Compute real-time dual-principal permission intersection BEFORE claiming.
        // Do NOT mutate the approval row before owning the CAS claim: a concurrent
        // authorized approver may already have claimed and started execution.
        let effective_auth = self.resolve_dual_principal_auth(approver, &row).await?;

        // Decrypt and verify payload integrity before claiming.
        let encrypted =
            row.encrypted_payload
                .as_deref()
                .ok_or_else(|| AiApprovalError::PayloadIntegrity {
                    id: id.to_string(),
                    reason: "encrypted payload is missing".to_string(),
                })?;
        let plaintext = self
            .encryption
            .decrypt_string(encrypted)
            .map_err(|e| AiApprovalError::PayloadIntegrity {
                id: id.to_string(),
                reason: format!("decryption failed: {e}"),
            })?;
        let actual_sha = sha256_hex(&plaintext);
        if actual_sha != row.payload_sha256 {
            let _ = self
                .mark_terminal_from(
                    id,
                    &["pending"],
                    "failed",
                    Some("Payload integrity check failed"),
                )
                .await;
            return Err(AiApprovalError::PayloadIntegrity {
                id: id.to_string(),
                reason: "payload SHA-256 mismatch".to_string(),
            });
        }
        let payload: StoredApprovalPayload = serde_json::from_str(&plaintext)?;

        // All human-approved guarded writes require step-up verification when MFA is active.
        let action = SensitiveAction::DeleteEnvironment {
            project_id: row.project_id.unwrap_or(0),
            environment_id: 0,
        };
        if let Err(problem) = webcasa_auth::require_sensitive_action(
            self.sensitive_action_authorizer.as_ref(),
            approver,
            action,
        )
        .await
        {
            return Err(AiApprovalError::StepUpRequired {
                id: id.to_string(),
                problem: Box::new(problem),
            });
        }

        // Atomic CAS claim: pending -> approved. Captures a fresh timestamp AFTER
        // async authorization and step-up checks so an approval whose TTL elapsed
        // during those checks can never be claimed, and releases the DB lock
        // before any external I/O.
        let claim_now_str = Utc::now().to_rfc3339();
        let claim = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'approved', \
                     decided_by_user_id = ?1, \
                     decided_at = ?2, \
                     updated_at = ?2 \
                 WHERE id = ?3 AND status = 'pending' AND expires_at > ?2",
                [
                    approver.user_id().into(),
                    claim_now_str.into(),
                    id.to_string().into(),
                ],
            ))
            .await?;

        if claim.rows_affected() != 1 {
            return Err(AiApprovalError::Conflict {
                id: id.to_string(),
                reason: "approval was already claimed or expired concurrently".to_string(),
            });
        }

        // Transition approved -> executing with explicit CAS check.
        let exec_claim = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'executing', updated_at = ?1 \
                 WHERE id = ?2 AND status = 'approved'",
                [Utc::now().to_rfc3339().into(), id.to_string().into()],
            ))
            .await?;
        if exec_claim.rows_affected() != 1 {
            return Err(AiApprovalError::Conflict {
                id: id.to_string(),
                reason: "approval could not transition from approved to executing".to_string(),
            });
        }

        let caller = match self.write_api_tools.get() {
            Some(c) => c,
            None => {
                let _ = self
                    .mark_terminal_from(
                        id,
                        &["approved", "executing"],
                        "failed",
                        Some("Write API caller is not initialized"),
                    )
                    .await;
                return Err(AiApprovalError::ExecutorUnavailable);
            }
        };

        if let Some(api_scope) = effective_auth.api_key_scope() {
            if let Some(allowed_env_id) = api_scope.environment_id {
                let target_env_id = payload
                    .params
                    .get("environment_id")
                    .or_else(|| payload.params.get("env_id"))
                    .and_then(Value::as_i64)
                    .and_then(|v| i32::try_from(v).ok());
                if target_env_id != Some(allowed_env_id) {
                    let msg = format!(
                        "API key is confined to environment {allowed_env_id}; refusing replay for target environment {target_env_id:?}"
                    );
                    let _ = self
                        .mark_terminal_from(id, &["approved", "executing"], "failed", Some(&msg))
                        .await;
                    return Err(AiApprovalError::Forbidden {
                        id: id.to_string(),
                        reason: msg,
                    });
                }
            }
        }

        let project_scope = match effective_auth.api_key_scope() {
            Some(scope) => ProjectSelectorScope::Allowed(vec![scope.project_id]),
            None => ProjectSelectorScope::Unrestricted,
        };
        let call_scope = ApiCallScope {
            auth: effective_auth,
            project_scope,
            origin: Some(webcasa_core::ai_tool_call::AiToolOrigin {
                chat_id: None,
                agent_name: Some("ai-approval-replay".to_string()),
                ip_address: metadata.ip_address.clone(),
                user_agent: metadata.user_agent.clone(),
            }),
            secrets: None,
        };

        let exec_result = caller
            .execute_approved_write(
                &payload.operation_id,
                payload.params,
                &call_scope,
                payload.plugin_revision.as_deref(),
                WriteApproval::OwnerInApp,
            )
            .await;

        let (final_status, summary) = match exec_result {
            Ok(response) => {
                let redacted = redact_api_result(&payload.operation_id, &response.body);
                let mut text = format!("HTTP {} — {}", response.status, redacted);
                if text.len() > 2048 {
                    let mut end = 2048;
                    while !text.is_char_boundary(end) {
                        end -= 1;
                    }
                    text.truncate(end);
                    text.push_str("...[truncated]");
                }
                info!(
                    approval_id = %id,
                    operation_id = %payload.operation_id,
                    approver_id = approver.user_id(),
                    "Executed human-approved AI guarded write"
                );
                ("executed", text)
            }
            Err(err) => {
                let mut safe_msg = format!(
                    "Execution failed: {}",
                    webcasa_ai_api_tools::redaction::redact_text(&err.to_string())
                );
                if safe_msg.len() > 2048 {
                    let mut end = 2048;
                    while !safe_msg.is_char_boundary(end) {
                        end -= 1;
                    }
                    safe_msg.truncate(end);
                    safe_msg.push_str("...[truncated]");
                }
                warn!(
                    approval_id = %id,
                    operation_id = %payload.operation_id,
                    error = %safe_msg,
                    "Human-approved AI guarded write execution failed"
                );
                ("failed", safe_msg)
            }
        };

        self.mark_terminal_from(id, &["approved", "executing"], final_status, Some(&summary))
            .await?;

        self.write_audit(
            "AI_APPROVAL_APPROVED",
            Some(approver.user_id()),
            metadata,
            id,
            &row.tool_name,
            row.project_id,
            final_status,
            Some(summary),
        )
        .await;

        let updated = ai_action_approvals::Entity::find_by_id(id.to_string())
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| AiApprovalError::NotFound { id: id.to_string() })?;

        Ok(AiApprovalResponse::from(updated))
    }

    /// Reject a pending guarded AI write and immediately wipe its encrypted payload.
    pub async fn reject(
        &self,
        approver: &AuthContext,
        metadata: &RequestMetadata,
        id: &str,
        reason: Option<String>,
    ) -> Result<AiApprovalResponse, AiApprovalError> {
        let row = ai_action_approvals::Entity::find_by_id(id.to_string())
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| AiApprovalError::NotFound { id: id.to_string() })?;

        let can_decide = approver.user_id() == row.requested_by_user_id
            || approver.is_admin()
            || approver.has_permission(&Permission::SystemAdmin);
        if !can_decide {
            return Err(AiApprovalError::Forbidden {
                id: id.to_string(),
                reason: "only the requesting user or an administrator can reject this action"
                    .to_string(),
            });
        }

        let summary = reason
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .unwrap_or_else(|| "Rejected by human operator".to_string());
        let now_str = Utc::now().to_rfc3339();

        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "UPDATE ai_action_approvals \
                 SET status = 'rejected', \
                     encrypted_payload = NULL, \
                     decided_by_user_id = ?1, \
                     decided_at = ?2, \
                     result_summary = ?3, \
                     updated_at = ?2 \
                 WHERE id = ?4 AND status = 'pending'",
                [
                    approver.user_id().into(),
                    now_str.into(),
                    summary.clone().into(),
                    id.to_string().into(),
                ],
            ))
            .await?;

        if res.rows_affected() != 1 {
            return Err(AiApprovalError::Conflict {
                id: id.to_string(),
                reason: format!("approval is no longer pending (current: '{}')", row.status),
            });
        }

        self.write_audit(
            "AI_APPROVAL_REJECTED",
            Some(approver.user_id()),
            metadata,
            id,
            &row.tool_name,
            row.project_id,
            "rejected",
            Some(summary),
        )
        .await;

        let updated = ai_action_approvals::Entity::find_by_id(id.to_string())
            .one(self.db.as_ref())
            .await?
            .ok_or_else(|| AiApprovalError::NotFound { id: id.to_string() })?;

        Ok(AiApprovalResponse::from(updated))
    }

    /// Conditional CAS terminal transition that only updates rows currently in
    /// one of `expected_statuses`, preventing a losing concurrent request from
    /// overwriting an already-claimed or in-flight execution.
    async fn mark_terminal_from(
        &self,
        id: &str,
        expected_statuses: &[&str],
        status: &str,
        summary: Option<&str>,
    ) -> Result<u64, AiApprovalError> {
        let now_str = Utc::now().to_rfc3339();
        let placeholders: Vec<String> = (0..expected_statuses.len())
            .map(|i| format!("?{}", i + 5))
            .collect();
        let sql = format!(
            "UPDATE ai_action_approvals \
             SET status = ?1, \
                 encrypted_payload = NULL, \
                 result_summary = COALESCE(?2, result_summary), \
                 updated_at = ?3 \
             WHERE id = ?4 AND status IN ({})",
            placeholders.join(", ")
        );
        let mut values: Vec<sea_orm::Value> = vec![
            status.into(),
            summary.map(String::from).into(),
            now_str.into(),
            id.to_string().into(),
        ];
        for s in expected_statuses {
            values.push((*s).into());
        }
        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(DbBackend::Sqlite, sql, values))
            .await?;
        Ok(res.rows_affected())
    }

    #[allow(clippy::too_many_arguments)]
    async fn write_audit(
        &self,
        op: &str,
        user_id: Option<i32>,
        metadata: &RequestMetadata,
        approval_id: &str,
        tool_name: &str,
        project_id: Option<i32>,
        status: &str,
        detail: Option<String>,
    ) {
        let event = AiApprovalAuditEvent {
            operation_type: op.to_string(),
            user_id,
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
            approval_id: approval_id.to_string(),
            tool_name: tool_name.to_string(),
            project_id,
            status: status.to_string(),
            detail,
        };
        if let Err(err) = self.audit_service.create_audit_log(&event).await {
            error!(
                operation_type = op,
                approval_id,
                %err,
                "Failed to write AI approval audit log"
            );
        }
    }
}

fn sha256_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

/// Interactive human-consent check: requires a persisted browser session.
/// Rejects API keys, MCP tokens, CLI tokens, deployment tokens, and synthetic
/// non-persisted sessions.
fn require_interactive_browser_session(auth: &AuthContext) -> Result<(), Problem> {
    if !auth.is_session() || auth.session_id().is_none() {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/browser-session-required")
            .title("Interactive Browser Session Required")
            .detail(
                "Approving or rejecting guarded AI actions requires an interactive human browser \
                 session; API keys, MCP tokens, CLI tokens, and deployment tokens are forbidden.",
            )
            .build());
    }
    Ok(())
}

#[utoipa::path(
    get,
    path = "/ai/approvals",
    params(
        ("status" = Option<String>, Query, description = "Optional status filter (pending, executed, rejected, expired, failed, unknown)"),
        ("page" = Option<u64>, Query, description = "Page number (default: 1)"),
        ("page_size" = Option<u64>, Query, description = "Page size (default: 20, max: 100)")
    ),
    responses(
        (status = 200, description = "List of guarded AI action approvals", body = AiApprovalListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "AI Approvals",
    security(("bearer_auth" = []))
)]
pub async fn list_ai_approvals(
    RequireAuth(auth): RequireAuth,
    State(service): State<Arc<AiApprovalService>>,
    Query(query): Query<ListAiApprovalsQuery>,
) -> Result<impl IntoResponse, Problem> {
    if !auth.has_permission(&Permission::ProjectsRead)
        && !auth.has_permission(&Permission::AuditRead)
        && !auth.is_admin()
    {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/permission-denied")
            .title("Permission Denied")
            .detail("Listing AI approvals requires projects:read or audit:read permission.")
            .build());
    }
    let response = service
        .list_approvals(
            &auth,
            query.status.as_deref(),
            query.page.unwrap_or(1),
            query.page_size.unwrap_or(20),
        )
        .await
        .map_err(Problem::from)?;
    Ok(Json(response))
}

#[utoipa::path(
    post,
    path = "/ai/approvals/{id}/approve",
    params(
        ("id" = String, Path, description = "Approval UUID")
    ),
    responses(
        (status = 200, description = "Guarded AI action approved and executed", body = AiApprovalResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden (non-browser session, CSRF failure, or dual-principal permission denied)"),
        (status = 404, description = "Approval not found"),
        (status = 409, description = "Approval already decided or expired"),
        (status = 428, description = "Recent MFA verification required"),
        (status = 500, description = "Internal server error")
    ),
    tag = "AI Approvals",
    security(("bearer_auth" = []))
)]
pub async fn approve_ai_action(
    RequireAuth(auth): RequireAuth,
    State(service): State<Arc<AiApprovalService>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<impl IntoResponse, Problem> {
    require_interactive_browser_session(&auth)?;
    verify_same_origin_csrf(&headers)?;

    let response = service
        .approve_and_execute(&auth, &metadata, &id)
        .await
        .map_err(Problem::from)?;
    Ok(Json(response))
}

#[utoipa::path(
    post,
    path = "/ai/approvals/{id}/reject",
    params(
        ("id" = String, Path, description = "Approval UUID")
    ),
    request_body = Option<AiApprovalDecisionRequest>,
    responses(
        (status = 200, description = "Guarded AI action rejected", body = AiApprovalResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden (non-browser session or CSRF failure)"),
        (status = 404, description = "Approval not found"),
        (status = 409, description = "Approval already decided or expired"),
        (status = 500, description = "Internal server error")
    ),
    tag = "AI Approvals",
    security(("bearer_auth" = []))
)]
pub async fn reject_ai_action(
    RequireAuth(auth): RequireAuth,
    State(service): State<Arc<AiApprovalService>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: HeaderMap,
    Path(id): Path<String>,
    body: Option<Json<AiApprovalDecisionRequest>>,
) -> Result<impl IntoResponse, Problem> {
    require_interactive_browser_session(&auth)?;
    verify_same_origin_csrf(&headers)?;

    let reason = body.and_then(|Json(req)| req.reason);
    let response = service
        .reject(&auth, &metadata, &id, reason)
        .await
        .map_err(Problem::from)?;
    Ok(Json(response))
}

#[derive(OpenApi)]
#[openapi(
    paths(list_ai_approvals, approve_ai_action, reject_ai_action),
    components(schemas(
        AiApprovalResponse,
        AiApprovalListResponse,
        ListAiApprovalsQuery,
        AiApprovalDecisionRequest,
    )),
    tags((name = "AI Approvals", description = "Out-of-band human approval queue for guarded AI writes"))
)]
pub struct AiApprovalsApiDoc;

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;
    use tempfile::TempDir;
    use webcasa_core::{
        SensitiveActionAuthorizationError, SensitiveActionDecision, SensitiveActionPrincipal,
    };
    use webcasa_migrations::{Migrator, MigratorTrait};

    struct NoopAudit;

    #[async_trait]
    impl AuditLogger for NoopAudit {
        async fn create_audit_log(
            &self,
            _op: &dyn AuditOperation,
        ) -> webcasa_core::AuditResult<()> {
            Ok(())
        }
    }

    struct AllowAllSensitive;

    #[async_trait]
    impl SensitiveActionAuthorizer for AllowAllSensitive {
        async fn authorize(
            &self,
            _action: &SensitiveAction,
            _principal: &SensitiveActionPrincipal,
        ) -> Result<SensitiveActionDecision, SensitiveActionAuthorizationError> {
            Ok(SensitiveActionDecision::Allow)
        }
    }

    fn test_metadata() -> RequestMetadata {
        RequestMetadata {
            ip_address: "127.0.0.1".to_string(),
            user_agent: "approval-test".to_string(),
            headers: Default::default(),
            visitor_id_cookie: None,
            session_id_cookie: None,
            base_url: "http://localhost".to_string(),
            scheme: "http".to_string(),
            host: "localhost".to_string(),
            is_secure: false,
        }
    }

    async fn setup_turso_service() -> (TempDir, Arc<DbConnection>, Arc<AiApprovalService>) {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("connect turso"),
        );
        Migrator::up(db.as_ref(), None)
            .await
            .expect("migrations up");
        let encryption = Arc::new(
            EncryptionService::new(
                "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            )
            .expect("encryption service"),
        );
        let service = Arc::new(AiApprovalService::new(
            db.clone(),
            encryption,
            Arc::new(NoopAudit),
            Arc::new(AllowAllSensitive),
            Arc::new(WriteApiToolsHandle::new()),
        ));
        (dir, db, service)
    }

    fn test_user_model(id: i32) -> users::Model {
        let now = Utc::now();
        users::Model {
            id,
            name: format!("User {id}"),
            email: format!("user{id}@example.com"),
            password_hash: None,
            email_verified: true,
            email_verification_token: None,
            email_verification_expires: None,
            password_reset_token: None,
            password_reset_expires: None,
            must_change_password: false,
            deleted_at: None,
            mfa_secret: None,
            mfa_enabled: false,
            mfa_recovery_codes: None,
            oidc_subject: None,
            oidc_provider_id: None,
            created_at: now,
            updated_at: now,
        }
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn enqueue_reject_and_startup_recovery_wipe_encrypted_payload() {
        let (_dir, db, service) = setup_turso_service().await;
        let queued = service
            .enqueue_guarded_write(
                EnqueueApprovalInput {
                    action_kind: "mcp_virtual_cli".to_string(),
                    tool_name: "delete_service".to_string(),
                    project_id: Some(7),
                    requested_by_user_id: 42,
                    requested_by_key_id: Some(9),
                    redacted_preview: serde_json::json!({"operation": "delete_service"}),
                    payload: StoredApprovalPayload {
                        operation_id: "delete_service".to_string(),
                        method: "DELETE".to_string(),
                        path: "/api/external-services/3".to_string(),
                        params: serde_json::json!({"id": 3}),
                        plugin_revision: None,
                    },
                    target_state_fingerprint: None,
                },
                &test_metadata(),
            )
            .await
            .expect("enqueue succeeds");
        assert_eq!(queued.status, "pending");

        // Rejecting clears encrypted_payload immediately.
        let approver = AuthContext::new_persisted_session(test_user_model(42), Role::Admin, 100);
        let rejected = service
            .reject(&approver, &test_metadata(), &queued.id, Some("Not now".into()))
            .await
            .expect("reject succeeds");
        assert_eq!(rejected.status, "rejected");

        let stored = ai_action_approvals::Entity::find_by_id(queued.id.clone())
            .one(db.as_ref())
            .await
            .expect("query")
            .expect("row exists");
        assert!(
            stored.encrypted_payload.is_none(),
            "encrypted_payload must be wiped on rejection"
        );

        // Simulate a crash mid-execution on a second row and confirm startup recovery marks it unknown.
        let queued2 = service
            .enqueue_guarded_write(
                EnqueueApprovalInput {
                    action_kind: "mcp_virtual_cli".to_string(),
                    tool_name: "stop_service".to_string(),
                    project_id: Some(7),
                    requested_by_user_id: 42,
                    requested_by_key_id: None,
                    redacted_preview: serde_json::json!({"operation": "stop_service"}),
                    payload: StoredApprovalPayload {
                        operation_id: "stop_service".to_string(),
                        method: "POST".to_string(),
                        path: "/api/external-services/3/stop".to_string(),
                        params: serde_json::json!({"id": 3}),
                        plugin_revision: None,
                    },
                    target_state_fingerprint: None,
                },
                &test_metadata(),
            )
            .await
            .expect("enqueue 2 succeeds");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "UPDATE ai_action_approvals SET status = 'executing' WHERE id = ?1",
            [queued2.id.clone().into()],
        ))
        .await
        .expect("simulate executing");

        let recovered = service
            .recover_in_flight_on_startup()
            .await
            .expect("recovery succeeds");
        assert_eq!(recovered, 1);

        let stored2 = ai_action_approvals::Entity::find_by_id(queued2.id)
            .one(db.as_ref())
            .await
            .expect("query")
            .expect("row exists");
        assert_eq!(stored2.status, "unknown");
        assert!(
            stored2.encrypted_payload.is_none(),
            "encrypted_payload must be wiped during startup recovery"
        );
    }

    #[tokio::test]
    async fn approval_endpoints_reject_api_key_and_cross_site_csrf() {
        let (_dir, _db, service) = setup_turso_service().await;
        let api_key_auth = AuthContext::new_api_key(
            test_user_model(42),
            Some(Role::Admin),
            None,
            "mcp-key".to_string(),
            7,
        );
        let err = match approve_ai_action(
            RequireAuth(api_key_auth),
            State(service.clone()),
            Extension(test_metadata()),
            HeaderMap::new(),
            Path("missing-id".to_string()),
        )
        .await
        {
            Err(err) => err,
            Ok(_) => panic!("API key must never approve guarded AI actions"),
        };
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);

        let mut csrf_headers = HeaderMap::new();
        csrf_headers.insert(
            "sec-fetch-site",
            axum::http::HeaderValue::from_static("cross-site"),
        );
        let session_auth =
            AuthContext::new_persisted_session(test_user_model(42), Role::Admin, 100);
        let csrf_err = match approve_ai_action(
            RequireAuth(session_auth),
            State(service),
            Extension(test_metadata()),
            csrf_headers,
            Path("missing-id".to_string()),
        )
        .await
        {
            Err(err) => err,
            Ok(_) => panic!("cross-site CSRF request must be blocked"),
        };
        assert_eq!(csrf_err.status_code, StatusCode::FORBIDDEN);
    }
}
