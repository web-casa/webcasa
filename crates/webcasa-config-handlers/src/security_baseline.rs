// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Phase 3 Invisible Secure-by-Default:
//! - Layered security baseline evaluation (`GET /api/security/baseline`)
//! - Zero-downtime one-click hardening (`POST /api/security/baseline/{check_id}/fix`)
//! - Deletion protection locks for projects and managed databases
//!   (`GET /api/security/deletion-locks`,
//!    `PUT /api/security/deletion-locks/{resource_type}/{resource_id}`)

use std::sync::Arc;

use axum::{
    extract::{Extension, Path, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    routing::{get, post, put},
    Json, Router,
};
use chrono::Utc;
use sea_orm::{ConnectionTrait, DatabaseConnection, DbBackend, Statement};
use serde::{Deserialize, Serialize};
use tracing::error;
use utoipa::{OpenApi, ToSchema};
use webcasa_auth::{deny_deployment_token, permission_guard, verify_same_origin_csrf, RequireAuth};
use webcasa_config::{AppSettings, ConfigService};
use webcasa_core::{
    error_builder::ErrorBuilder, problemdetails::Problem, AuditLogger, AuditOperation,
    RequestMetadata,
};

#[derive(Clone)]
pub struct SecurityBaselineState {
    pub config_service: Arc<ConfigService>,
    pub db: Arc<DatabaseConnection>,
    pub audit_service: Arc<dyn AuditLogger>,
    pub project_access_checker: Option<Arc<dyn webcasa_core::ProjectAccessChecker>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct SecurityBaselineCheck {
    pub id: String,
    pub category: String,
    pub passed: bool,
    pub severity: String,
    pub auto_fixable: bool,
    pub zero_downtime: bool,
    pub setup_path: Option<String>,
    pub current_value: String,
    pub recommended_value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct SecurityBaselineResponse {
    pub score: u8,
    pub passed_count: usize,
    pub total_count: usize,
    pub checks: Vec<SecurityBaselineCheck>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct SecurityBaselineFixResponse {
    pub check_id: String,
    pub fixed: bool,
    pub restart_required: bool,
    pub baseline: SecurityBaselineResponse,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct DeletionLockEntry {
    pub resource_type: String,
    pub resource_id: i32,
    pub locked_by_user_id: i32,
    pub reason: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct DeletionLockListResponse {
    pub locks: Vec<DeletionLockEntry>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct SetDeletionLockRequest {
    pub locked: bool,
    pub reason: Option<String>,
}

#[derive(Debug, Serialize)]
struct SecurityBaselineAuditEvent {
    operation_type: String,
    user_id: Option<i32>,
    ip_address: Option<String>,
    user_agent: String,
    target: String,
    detail: String,
}

impl AuditOperation for SecurityBaselineAuditEvent {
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

/// Evaluate the layered security baseline purely from `AppSettings`.
pub fn evaluate_security_baseline(settings: &AppSettings) -> SecurityBaselineResponse {
    let headers_ok = settings.security_headers.enabled;
    let pqc_ok = matches!(
        settings.tls_pqc_policy,
        None | Some(webcasa_config::TlsPqcPolicy::PqcPreferred)
    );
    let identity_hidden = !settings.expose_platform_identity.unwrap_or(false);
    let rate_limit_ok = settings.rate_limiting.enabled;
    let mcp_write_enabled = settings.mcp_server.write_enabled.unwrap_or(false);
    let mcp_safe = !settings.mcp_server.enabled || !mcp_write_enabled;

    let checks = vec![
        SecurityBaselineCheck {
            id: "security_headers_enabled".to_string(),
            category: "transport".to_string(),
            passed: headers_ok,
            severity: "high".to_string(),
            auto_fixable: true,
            zero_downtime: true,
            setup_path: Some("/settings/security".to_string()),
            current_value: if headers_ok { "enabled" } else { "disabled" }.to_string(),
            recommended_value: "enabled".to_string(),
        },
        SecurityBaselineCheck {
            id: "tls_pqc_preferred".to_string(),
            category: "cryptography".to_string(),
            passed: pqc_ok,
            severity: "high".to_string(),
            auto_fixable: true,
            // Proxy TLS cipher/group preferences are applied when the listener starts.
            zero_downtime: false,
            setup_path: Some("/settings/pqc".to_string()),
            current_value: if pqc_ok {
                "pqc_preferred"
            } else {
                "classical_only"
            }
            .to_string(),
            recommended_value: "pqc_preferred".to_string(),
        },
        SecurityBaselineCheck {
            id: "platform_identity_hidden".to_string(),
            category: "surface".to_string(),
            passed: identity_hidden,
            severity: "medium".to_string(),
            auto_fixable: true,
            zero_downtime: true,
            setup_path: Some("/settings/security".to_string()),
            current_value: if identity_hidden { "hidden" } else { "exposed" }.to_string(),
            recommended_value: "hidden".to_string(),
        },
        SecurityBaselineCheck {
            id: "rate_limiting_enabled".to_string(),
            category: "abuse".to_string(),
            passed: rate_limit_ok,
            severity: "high".to_string(),
            auto_fixable: true,
            zero_downtime: true,
            setup_path: Some("/settings/rate-limiting".to_string()),
            current_value: if rate_limit_ok { "enabled" } else { "disabled" }.to_string(),
            recommended_value: "enabled".to_string(),
        },
        SecurityBaselineCheck {
            id: "mcp_write_guarded".to_string(),
            category: "ai_safety".to_string(),
            passed: mcp_safe,
            severity: "medium".to_string(),
            auto_fixable: false,
            zero_downtime: true,
            setup_path: Some("/settings/ai-approvals".to_string()),
            current_value: if !settings.mcp_server.enabled {
                "mcp_disabled"
            } else if mcp_write_enabled {
                "write_enabled_with_approval_queue"
            } else {
                "read_only"
            }
            .to_string(),
            recommended_value: "read_only_or_guarded".to_string(),
        },
    ];

    let total_count = checks.len();
    let passed_count = checks.iter().filter(|c| c.passed).count();
    let score = if total_count == 0 {
        100
    } else {
        ((passed_count * 100) / total_count) as u8
    };

    SecurityBaselineResponse {
        score,
        passed_count,
        total_count,
        checks,
    }
}

#[utoipa::path(
    get,
    path = "/security/baseline",
    responses(
        (status = 200, description = "Current security baseline posture", body = SecurityBaselineResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Settings",
    security(("bearer_auth" = []))
)]
pub async fn get_security_baseline(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SecurityBaselineState>>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsRead);

    let settings = state.config_service.get_settings().await.map_err(|e| {
        ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
            .type_("https://temps.sh/probs/settings-load-failed")
            .title("Failed to Load Settings")
            .detail(format!("Could not load settings for security baseline: {e}"))
            .build()
    })?;

    Ok(Json(evaluate_security_baseline(&settings)))
}

#[utoipa::path(
    post,
    path = "/security/baseline/{check_id}/fix",
    params(("check_id" = String, Path, description = "Auto-fixable baseline check identifier")),
    responses(
        (status = 200, description = "Zero-downtime baseline check hardened", body = SecurityBaselineFixResponse),
        (status = 400, description = "Check is unknown or not auto-fixable"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Settings",
    security(("bearer_auth" = []))
)]
pub async fn fix_security_baseline_check(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SecurityBaselineState>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: HeaderMap,
    Path(check_id): Path<String>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsWrite);
    verify_same_origin_csrf(&headers)?;

    let base_settings = state
        .config_service
        .get_settings_uncached()
        .await
        .map_err(|e| {
            ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                .type_("https://temps.sh/probs/settings-load-failed")
                .title("Failed to Load Settings")
                .detail(format!("Could not load settings for baseline fix: {e}"))
                .build()
        })?;

    let mut settings = base_settings.clone();
    let mut restart_required = false;

    match check_id.as_str() {
        "security_headers_enabled" => {
            settings.security_headers.enabled = true;
        }
        "tls_pqc_preferred" => {
            if !matches!(
                settings.tls_pqc_policy,
                None | Some(webcasa_config::TlsPqcPolicy::PqcPreferred)
            ) {
                restart_required = true;
            }
            settings.tls_pqc_policy = Some(webcasa_config::TlsPqcPolicy::PqcPreferred);
        }
        "platform_identity_hidden" => {
            settings.expose_platform_identity = Some(false);
        }
        "rate_limiting_enabled" => {
            settings.rate_limiting.enabled = true;
        }
        other => {
            return Err(ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .type_("https://temps.sh/probs/baseline-not-auto-fixable")
                .title("Check Not Auto-Fixable")
                .detail(format!(
                    "Security baseline check '{other}' is unknown or requires manual review."
                ))
                .build());
        }
    }

    fn settings_revision_fingerprint(s: &AppSettings) -> String {
        serde_json::to_string(s).unwrap_or_default()
    }

    let expected_rev = settings_revision_fingerprint(&base_settings);
    let baseline = evaluate_security_baseline(&settings);
    state
        .config_service
        .update_settings_checked(
            settings,
            webcasa_config::GeoLicenseKeyIntent::Unchanged,
            webcasa_config::TrustedPrivateNetworksIntent::Unchanged,
            webcasa_config::TrustedProxyRangesIntent::Unchanged,
            Some(webcasa_config::SettingsRevisionCheck {
                expected: Some(expected_rev),
                revision_of: settings_revision_fingerprint,
                merge_base: Some(base_settings),
            }),
        )
        .await
        .map_err(|e| {
            let status = if matches!(e, webcasa_config::ConfigServiceError::StaleRevision { .. }) {
                StatusCode::CONFLICT
            } else {
                StatusCode::INTERNAL_SERVER_ERROR
            };
            ErrorBuilder::new(status)
                .type_("https://temps.sh/probs/settings-update-failed")
                .title("Failed to Save Hardened Setting")
                .detail(format!("Could not save baseline fix '{check_id}': {e}"))
                .build()
        })?;

    let audit = SecurityBaselineAuditEvent {
        operation_type: "SECURITY_BASELINE_FIXED".to_string(),
        user_id: Some(auth.user_id()),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
        target: check_id.clone(),
        detail: format!("Applied security baseline hardening for '{check_id}'"),
    };
    if let Err(err) = state.audit_service.create_audit_log(&audit).await {
        error!(check_id = %check_id, %err, "Failed to audit security baseline fix");
    }

    Ok(Json(SecurityBaselineFixResponse {
        check_id,
        fixed: true,
        restart_required,
        baseline,
    }))
}

#[utoipa::path(
    get,
    path = "/security/deletion-locks",
    responses(
        (status = 200, description = "Active resource deletion protection locks", body = DeletionLockListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Settings",
    security(("bearer_auth" = []))
)]
pub async fn list_deletion_locks(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SecurityBaselineState>>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsRead);
    if auth.api_key_scope().is_some() {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/scoped-key-forbidden")
            .title("Scoped API Key Forbidden")
            .detail("Listing instance-wide deletion locks requires an unscoped credential.")
            .build());
    }

    let rows = state
        .db
        .query_all_raw(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT resource_type, resource_id, locked_by_user_id, reason, created_at \
             FROM resource_deletion_locks \
             ORDER BY created_at DESC"
                .to_string(),
        ))
        .await
        .map_err(|e| {
            ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                .type_("https://temps.sh/probs/deletion-lock-query-failed")
                .title("Failed to Query Deletion Locks")
                .detail(e.to_string())
                .build()
        })?;

    let mut locks = Vec::with_capacity(rows.len());
    for row in rows {
        if let (Ok(resource_type), Ok(resource_id), Ok(locked_by_user_id), Ok(created_at)) = (
            row.try_get::<String>("", "resource_type"),
            row.try_get::<i32>("", "resource_id"),
            row.try_get::<i32>("", "locked_by_user_id"),
            row.try_get::<String>("", "created_at"),
        ) {
            let reason = row.try_get::<Option<String>>("", "reason").ok().flatten();
            locks.push(DeletionLockEntry {
                resource_type,
                resource_id,
                locked_by_user_id,
                reason,
                created_at,
            });
        }
    }

    Ok(Json(DeletionLockListResponse { locks }))
}

#[utoipa::path(
    put,
    path = "/security/deletion-locks/{resource_type}/{resource_id}",
    params(
        ("resource_type" = String, Path, description = "Resource type: project or external_service"),
        ("resource_id" = i32, Path, description = "Resource ID")
    ),
    request_body = SetDeletionLockRequest,
    responses(
        (status = 200, description = "Deletion lock state updated"),
        (status = 400, description = "Invalid resource type or ID"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Settings",
    security(("bearer_auth" = []))
)]
pub async fn set_deletion_lock(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SecurityBaselineState>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: HeaderMap,
    Path((resource_type, resource_id)): Path<(String, i32)>,
    Json(req): Json<SetDeletionLockRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    verify_same_origin_csrf(&headers)?;

    if resource_id <= 0 {
        return Err(ErrorBuilder::new(StatusCode::BAD_REQUEST)
            .type_("https://temps.sh/probs/invalid-resource-id")
            .title("Invalid Resource ID")
            .detail("resource_id must be a positive integer.")
            .build());
    }

    match resource_type.as_str() {
        "project" => {
            if !auth.is_admin() && state.project_access_checker.is_none() {
                return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
                    .type_("https://temps.sh/probs/project-access-denied")
                    .title("Project Access Denied")
                    .detail("Project access checker is unavailable; failing closed.")
                    .build());
            }
            webcasa_auth::project_permission_guard!(
                auth,
                ProjectsWrite,
                resource_id,
                state.project_access_checker
            );
            webcasa_auth::project_scope_guard!(auth, resource_id);
        }
        "external_service" => {
            permission_guard!(auth, ExternalServicesWrite);
            if auth.api_key_scope().is_some()
                || (!auth.is_admin()
                    && !auth.has_permission(&webcasa_auth::Permission::SystemAdmin))
            {
                return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
                    .type_("https://temps.sh/probs/admin-required")
                    .title("Administrator Access Required")
                    .detail(
                        "Managing managed-service deletion locks requires an unscoped administrator credential.",
                    )
                    .build());
            }
        }
        other => {
            return Err(ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .type_("https://temps.sh/probs/invalid-resource-type")
                .title("Unsupported Resource Type")
                .detail(format!(
                    "Unsupported resource_type '{other}'; expected 'project' or 'external_service'."
                ))
                .build());
        }
    }

    let now = Utc::now().to_rfc3339();
    if req.locked {
        // Prevent locking a project whose deletion teardown has already fenced it.
        if resource_type == "project" {
            let txn = sea_orm::TransactionTrait::begin(state.db.as_ref())
                .await
                .map_err(|e| {
                    ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                        .type_("https://temps.sh/probs/deletion-lock-write-failed")
                        .title("Failed to Begin Deletion Lock Transaction")
                        .detail(e.to_string())
                        .build()
                })?;
            let row = txn
                .query_one_raw(Statement::from_sql_and_values(
                    DbBackend::Sqlite,
                    "SELECT is_deleted FROM projects WHERE id = ?1",
                    [resource_id.into()],
                ))
                .await
                .map_err(|e| {
                    ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                        .type_("https://temps.sh/probs/deletion-lock-write-failed")
                        .title("Failed to Verify Project State")
                        .detail(e.to_string())
                        .build()
                })?;
            let Some(row) = row else {
                return Err(ErrorBuilder::new(StatusCode::NOT_FOUND)
                    .type_("https://temps.sh/probs/project-not-found")
                    .title("Project Not Found")
                    .detail(format!("Project {resource_id} does not exist."))
                    .build());
            };
            let is_deleted = row
                .try_get::<bool>("", "is_deleted")
                .or_else(|_| row.try_get::<i32>("", "is_deleted").map(|v| v != 0))
                .unwrap_or(false);
            if is_deleted {
                return Err(ErrorBuilder::new(StatusCode::CONFLICT)
                    .type_("https://temps.sh/probs/project-deletion-in-progress")
                    .title("Project Deletion In Progress")
                    .detail(format!(
                        "Project {resource_id} is already fenced for deletion and cannot be locked."
                    ))
                    .build());
            }
            txn.execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO resource_deletion_locks (resource_type, resource_id, locked_by_user_id, reason, created_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5) \
                 ON CONFLICT (resource_type, resource_id) DO UPDATE SET \
                     locked_by_user_id = excluded.locked_by_user_id, \
                     reason = excluded.reason, \
                     created_at = excluded.created_at",
                [
                    resource_type.clone().into(),
                    resource_id.into(),
                    auth.user_id().into(),
                    req.reason.clone().into(),
                    now.into(),
                ],
            ))
            .await
            .map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://temps.sh/probs/deletion-lock-write-failed")
                    .title("Failed to Enable Deletion Lock")
                    .detail(e.to_string())
                    .build()
            })?;
            txn.commit().await.map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://temps.sh/probs/deletion-lock-write-failed")
                    .title("Failed to Commit Deletion Lock")
                    .detail(e.to_string())
                    .build()
            })?;
        } else {
            let txn = sea_orm::TransactionTrait::begin(state.db.as_ref()).await.map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://web.casa/probs/deletion-lock-write-failed")
                    .title("Failed to Begin Deletion Lock Transaction")
                    .detail(e.to_string())
                    .build()
            })?;

            let exists = txn
                .query_one_raw(Statement::from_sql_and_values(
                    DbBackend::Sqlite,
                    "SELECT 1 FROM external_services WHERE id = ?1",
                    [resource_id.into()],
                ))
                .await
                .map_err(|e| {
                    ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                        .type_("https://web.casa/probs/deletion-lock-query-failed")
                        .title("Failed to Verify Managed Service Existence")
                        .detail(e.to_string())
                        .build()
                })?;

            if exists.is_none() {
                return Err(ErrorBuilder::new(StatusCode::NOT_FOUND)
                    .type_("https://web.casa/probs/service-not-found")
                    .title("Managed Service Not Found")
                    .detail(format!(
                        "Managed service {resource_id} does not exist and cannot be locked."
                    ))
                    .build());
            }

            txn.execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO resource_deletion_locks (resource_type, resource_id, locked_by_user_id, reason, created_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5) \
                 ON CONFLICT (resource_type, resource_id) DO UPDATE SET \
                     locked_by_user_id = excluded.locked_by_user_id, \
                     reason = excluded.reason, \
                     created_at = excluded.created_at",
                [
                    resource_type.clone().into(),
                    resource_id.into(),
                    auth.user_id().into(),
                    req.reason.clone().into(),
                    now.into(),
                ],
            ))
            .await
            .map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://web.casa/probs/deletion-lock-write-failed")
                    .title("Failed to Enable Deletion Lock")
                    .detail(e.to_string())
                    .build()
            })?;

            txn.commit().await.map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://web.casa/probs/deletion-lock-write-failed")
                    .title("Failed to Commit Deletion Lock")
                    .detail(e.to_string())
                    .build()
            })?;
        }
    } else {
        state
            .db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "DELETE FROM resource_deletion_locks WHERE resource_type = ?1 AND resource_id = ?2",
                [resource_type.clone().into(), resource_id.into()],
            ))
            .await
            .map_err(|e| {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .type_("https://temps.sh/probs/deletion-lock-write-failed")
                    .title("Failed to Disable Deletion Lock")
                    .detail(e.to_string())
                    .build()
            })?;
    }

    let audit = SecurityBaselineAuditEvent {
        operation_type: if req.locked {
            "DELETION_LOCK_ENABLED".to_string()
        } else {
            "DELETION_LOCK_DISABLED".to_string()
        },
        user_id: Some(auth.user_id()),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
        target: format!("{resource_type}:{resource_id}"),
        detail: req.reason.unwrap_or_else(|| "Updated via console".to_string()),
    };
    if let Err(err) = state.audit_service.create_audit_log(&audit).await {
        error!(%err, "Failed to audit deletion lock change");
    }

    Ok(Json(serde_json::json!({
        "resource_type": resource_type,
        "resource_id": resource_id,
        "locked": req.locked
    })))
}

pub fn configure_security_baseline_routes() -> Router<Arc<SecurityBaselineState>> {
    Router::new()
        .route("/security/baseline", get(get_security_baseline))
        .route(
            "/security/baseline/{check_id}/fix",
            post(fix_security_baseline_check),
        )
        .route("/security/deletion-locks", get(list_deletion_locks))
        .route(
            "/security/deletion-locks/{resource_type}/{resource_id}",
            put(set_deletion_lock),
        )
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_security_baseline,
        fix_security_baseline_check,
        list_deletion_locks,
        set_deletion_lock,
    ),
    components(schemas(
        SecurityBaselineCheck,
        SecurityBaselineResponse,
        SecurityBaselineFixResponse,
        DeletionLockEntry,
        DeletionLockListResponse,
        SetDeletionLockRequest,
    )),
    tags((name = "Settings", description = "Invisible secure-by-default baseline and deletion protection locks"))
)]
pub struct SecurityBaselineApiDoc;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_settings_baseline_scoring_reflects_hardening_state() {
        let mut settings = AppSettings::default();
        settings.security_headers.enabled = true;
        settings.tls_pqc_policy = Some(webcasa_config::TlsPqcPolicy::PqcPreferred);
        settings.expose_platform_identity = Some(false);
        settings.rate_limiting.enabled = true;
        settings.mcp_server.enabled = false;

        let report = evaluate_security_baseline(&settings);
        assert_eq!(report.passed_count, report.total_count);
        assert_eq!(report.score, 100);

        settings.security_headers.enabled = false;
        settings.expose_platform_identity = Some(true);
        let degraded = evaluate_security_baseline(&settings);
        assert_eq!(degraded.passed_count, degraded.total_count - 2);
        assert!(degraded.score < 100);
    }
}
