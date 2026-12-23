// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use axum::{
    extract::{Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Json},
    Extension,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use webcasa_core::problemdetails::Problem;
use webcasa_core::{AuditContext, RequestMetadata};
use tracing::error;
use utoipa::{OpenApi, ToSchema};

use super::permission_guard;
use super::RequireAuth;
use crate::ai_harness::{
    AiHarnessCredential, AiHarnessCredentialKind, AiHarnessState, AiHarnessStatusResponse,
};
use crate::apikey_handler_types::{
    ApiKeyListResponse, ApiKeyResponse, CreateApiKeyRequest, CreateApiKeyResponse,
    UpdateApiKeyRequest,
};
use crate::audit::{
    ApiKeyCreatedAudit, ApiKeyDeletedAudit, ApiKeyRotatedAudit, ApiKeyUpdatedAudit,
};
use crate::{
    apikey_service::ApiKeyService,
    apikey_types::{get_available_permissions, AvailablePermissions},
};

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct ListApiKeysQuery {
    pub page: Option<u64>,
    pub page_size: Option<u64>,
}

pub struct ApiKeyState {
    pub api_key_service: Arc<ApiKeyService>,
    /// Anonymous product telemetry reporter
    pub telemetry: Arc<dyn webcasa_core::telemetry::TelemetryReporter>,
    /// Audit logger for write operations (e.g. key rotation)
    pub audit_service: Arc<dyn webcasa_core::AuditLogger>,
    /// Central policy evaluator for sensitive mutations.
    pub sensitive_action_authorizer: Arc<dyn webcasa_core::SensitiveActionAuthorizer>,
}

/// Privilege-escalation ceiling: an API key must never grant more than the
/// creating user's own effective permissions — whether requested as an
/// explicit `role_type: "custom"` permission list, or as a predefined role
/// name (`role_type: "admin"`, `"platform_admin"`, etc.).
///
/// Without this check, any role holding `ApiKeysCreate` (e.g. the standard
/// `Role::User`) could mint a key carrying `Permission::SystemAdmin` or any
/// other permission outside its own role — a full privilege escalation,
/// since `ApiKeyService::create_api_key` only validates that requested
/// custom permission strings parse, and for predefined roles only that the
/// role name is one of the known roles — neither path checks that the
/// requester actually holds the permissions being granted. Unparsable
/// custom permission strings and unrecognized role names are left to that
/// existing validation, which returns 400.
pub(crate) fn enforce_permission_ceiling_for_role(
    auth: &crate::context::AuthContext,
    role_type: &str,
    permissions: Option<&[String]>,
) -> Result<(), Problem> {
    // Explicitly requested permissions are checked for every role type, not
    // only `custom`: a predefined-role request that also lists permissions
    // above the requester's ceiling is rejected (403) rather than having the
    // list silently dropped by the service.
    enforce_explicit_permission_ceiling(auth, permissions)?;

    if role_type == "custom" {
        return Ok(());
    }

    // Predefined role type: the minted key inherits that role's ENTIRE
    // permission set, so every permission the role carries must also be
    // held by the requester — not just some of them.
    if let Some(role) = crate::permissions::Role::from_str(role_type) {
        for perm in role.permissions() {
            if !auth.has_permission(perm) {
                return Err(permission_ceiling_exceeded(&perm.to_string()));
            }
        }
    }
    Ok(())
}

/// Reject any explicitly requested permission the requester does not hold.
///
/// Shared by key creation/rotation (via
/// [`enforce_permission_ceiling_for_role`]) and key update, so a permission
/// list can never widen a key beyond its owner's own permissions on any
/// write path — including update, whose service layer does not currently
/// persist `permissions` but must not become an escalation path if it ever
/// does. Unparsable strings are left to the service layer's validation.
fn enforce_explicit_permission_ceiling(
    auth: &crate::context::AuthContext,
    permissions: Option<&[String]>,
) -> Result<(), Problem> {
    for perm_str in permissions.unwrap_or_default() {
        if let Some(perm) = crate::permissions::Permission::from_str(perm_str) {
            if !auth.has_permission(&perm) {
                return Err(permission_ceiling_exceeded(perm_str));
            }
        }
    }
    Ok(())
}

fn enforce_permission_ceiling(
    auth: &crate::context::AuthContext,
    request: &CreateApiKeyRequest,
) -> Result<(), Problem> {
    enforce_permission_ceiling_for_role(auth, &request.role_type, request.permissions.as_deref())
}

fn permission_ceiling_exceeded(perm_str: &str) -> Problem {
    webcasa_core::error_builder::ErrorBuilder::new(StatusCode::FORBIDDEN)
        .type_("https://web.casa/probs/permission-ceiling-exceeded")
        .title("Forbidden")
        .detail(format!(
            "Cannot grant permission '{perm_str}': it exceeds your own permissions"
        ))
        .value("error_code", "PERMISSION_CEILING_EXCEEDED")
        .build()
}

#[utoipa::path(
    post,
    path = "/api-keys",
    request_body = CreateApiKeyRequest,
    responses(
        (status = 201, description = "API key created successfully", body = CreateApiKeyResponse),
        (status = 400, description = "Bad request: a blank name, an expiry in the past, permissions with a role other than custom, or an invalid scope"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 428, description = "Recent MFA verification required"),
        (status = 409, description = "Conflict - API key name already exists"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn create_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(request): Json<CreateApiKeyRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysCreate);

    enforce_permission_ceiling(&auth, &request)?;

    if request
        .mcp_autonomy_mode
        .is_some_and(webcasa_authz::McpAutonomyMode::is_autonomous)
        && !matches!(auth.source, webcasa_authz::AuthSource::Session { .. })
    {
        return Err(webcasa_core::error_builder::ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/human-session-required")
            .title("Human Session Required")
            .detail("Autonomous MCP API keys can only be minted by a signed-in human browser session.")
            .build());
    }

    crate::require_sensitive_action(
        state.sensitive_action_authorizer.as_ref(),
        &auth,
        webcasa_core::SensitiveAction::CreateApiKey,
    )
    .await?;

    // Capture audit fields before request is moved into the service call.
    let role_type = request.role_type.clone();
    let permissions = request.permissions.clone();

    let api_key = state
        .api_key_service
        .create_api_key(auth.user_id(), request.into())
        .await
        .map_err(|e| e.to_problem())?;

    let audit = ApiKeyCreatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        api_key_id: api_key.id,
        api_key_name: api_key.name.clone(),
        project_id: api_key.project_id,
        environment_id: api_key.environment_id,
        role_type,
        permissions,
    };
    if let Err(e) = state.audit_service.create_audit_log(&audit).await {
        error!(
            "Failed to create audit log for API key {} creation: {}",
            api_key.id, e
        );
    }

    state.telemetry.report(webcasa_core::TelemetryEvent::new(
        webcasa_core::TelemetryEventKind::ApiKeyCreated,
    ));

    Ok((
        StatusCode::CREATED,
        [(header::CACHE_CONTROL, "no-store")],
        Json(api_key),
    ))
}

/// Server-enforced short-lived AI pass presets.
///
/// Permissions and TTL ceilings are fixed on the server so clients cannot widen
/// grants or mint long-lived credentials through the preset endpoint.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum AiTokenPreset {
    /// 2h read-only troubleshooting pass (unscoped).
    ReadonlyTroubleshoot,
    /// 2h project-scoped deployment pass (requires `project_id`).
    ProjectDeploy,
    /// 4h read-only security & certificate/SSH audit pass (unscoped).
    SecurityAudit,
}

impl AiTokenPreset {
    pub fn default_ttl_hours(self) -> i64 {
        match self {
            Self::ReadonlyTroubleshoot => 2,
            Self::ProjectDeploy => 2,
            Self::SecurityAudit => 4,
        }
    }

    pub fn default_name_prefix(self) -> &'static str {
        match self {
            Self::ReadonlyTroubleshoot => "ai-pass-readonly",
            Self::ProjectDeploy => "ai-pass-deploy",
            Self::SecurityAudit => "ai-pass-security-audit",
        }
    }

    pub fn permissions(self) -> Vec<String> {
        match self {
            Self::ReadonlyTroubleshoot => vec![
                "projects:read",
                "deployments:read",
                "environments:read",
                "logs:read",
                "metrics:read",
                "domains:read",
                "external_services:read",
                "error_tracking:read",
                "pipelines:read",
            ],
            Self::ProjectDeploy => vec![
                "projects:read",
                "deployments:read",
                "deployments:create",
                "environments:read",
                "logs:read",
                "pipelines:read",
                "pipelines:execute",
            ],
            Self::SecurityAudit => vec![
                "domains:read",
                "settings:read",
                "system:read",
                "audit:read",
                "vulnerability_scans:read",
                "projects:read",
            ],
        }
        .into_iter()
        .map(String::from)
        .collect()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct CreateAiPresetApiKeyRequest {
    pub preset: AiTokenPreset,
    /// Optional custom label; defaults to a timestamped preset name.
    pub name: Option<String>,
    /// Required when `preset == "project_deploy"`; ignored/rejected for unscoped presets.
    pub project_id: Option<i32>,
    /// Optional environment confinement for `project_deploy`.
    pub environment_id: Option<i32>,
    /// Optional lifetime in hours (must be in `1..=24`; defaults to the preset's TTL).
    pub ttl_hours: Option<i64>,
}

#[utoipa::path(
    post,
    path = "/api-keys/presets",
    request_body = CreateAiPresetApiKeyRequest,
    responses(
        (status = 201, description = "Short-lived AI preset pass created", body = CreateApiKeyResponse),
        (status = 400, description = "Bad request: missing project_id for project_deploy or invalid ttl_hours"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden: requires interactive human browser session and same-origin request"),
        (status = 428, description = "Recent MFA verification required"),
        (status = 409, description = "Conflict - API key name already exists"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn create_ai_preset_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: HeaderMap,
    Json(request): Json<CreateAiPresetApiKeyRequest>,
) -> Result<impl IntoResponse, Problem> {
    if !auth.is_session() || auth.session_id().is_none() {
        return Err(webcasa_core::error_builder::ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/browser-session-required")
            .title("Browser Session Required")
            .detail(
                "Minting a short-lived AI pass requires an interactive human browser session; \
                 API keys, CLI tokens, and deployment tokens cannot mint preset passes.",
            )
            .build());
    }
    crate::verify_same_origin_csrf(&headers)?;

    permission_guard!(auth, ApiKeysCreate);

    let ttl_hours = request
        .ttl_hours
        .unwrap_or_else(|| request.preset.default_ttl_hours());
    if !(1..=24).contains(&ttl_hours) {
        return Err(webcasa_core::error_builder::ErrorBuilder::new(StatusCode::BAD_REQUEST)
            .type_("https://web.casa/probs/invalid-ttl")
            .title("Invalid Short-Lived Pass TTL")
            .detail(format!(
                "ttl_hours must be between 1 and 24 hours for short-lived AI passes (got {ttl_hours})."
            ))
            .build());
    }

    let (project_id, environment_id) = match request.preset {
        AiTokenPreset::ProjectDeploy => {
            let pid = request.project_id.filter(|id| *id > 0).ok_or_else(|| {
                webcasa_core::error_builder::ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .type_("https://web.casa/probs/project-id-required")
                    .title("Project Scope Required")
                    .detail(
                        "The project_deploy preset requires a positive project_id so the pass is \
                         strictly confined to a single project.",
                    )
                    .build()
            })?;
            (Some(pid), request.environment_id)
        }
        AiTokenPreset::ReadonlyTroubleshoot | AiTokenPreset::SecurityAudit => {
            if request.project_id.is_some() || request.environment_id.is_some() {
                return Err(webcasa_core::error_builder::ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .type_("https://web.casa/probs/unexpected-scope")
                    .title("Preset Does Not Accept Project Scope")
                    .detail(
                        "Only the project_deploy preset accepts project_id/environment_id.",
                    )
                    .build());
            }
            (None, None)
        }
    };

    let permissions = request.preset.permissions();
    let default_name = format!(
        "{}-{}",
        request.preset.default_name_prefix(),
        Utc::now().format("%Y%m%d-%H%M%S")
    );
    let name = request
        .name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or(default_name);

    let create_req = CreateApiKeyRequest {
        name,
        role_type: "custom".to_string(),
        permissions: Some(permissions.clone()),
        expires_at: Some(Utc::now() + chrono::Duration::hours(ttl_hours)),
        project_id,
        environment_id,
        mcp_autonomy_mode: None,
        mcp_autonomy_expires_at: None,
    };

    enforce_permission_ceiling(&auth, &create_req)?;

    crate::require_sensitive_action(
        state.sensitive_action_authorizer.as_ref(),
        &auth,
        webcasa_core::SensitiveAction::CreateApiKey,
    )
    .await?;

    let api_key = state
        .api_key_service
        .create_api_key(auth.user_id(), create_req.into())
        .await
        .map_err(|e| e.to_problem())?;

    let audit = ApiKeyCreatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        api_key_id: api_key.id,
        api_key_name: api_key.name.clone(),
        project_id: api_key.project_id,
        environment_id: api_key.environment_id,
        role_type: "custom".to_string(),
        permissions: Some(permissions),
    };
    if let Err(e) = state.audit_service.create_audit_log(&audit).await {
        error!(
            "Failed to create audit log for AI preset API key {} creation: {}",
            api_key.id, e
        );
    }

    state.telemetry.report(webcasa_core::TelemetryEvent::new(
        webcasa_core::TelemetryEventKind::ApiKeyCreated,
    ));

    Ok((
        StatusCode::CREATED,
        [(header::CACHE_CONTROL, "no-store")],
        Json(api_key),
    ))
}

#[utoipa::path(
    get,
    path = "/api-keys",
    params(
        ("page" = Option<u64>, Query, description = "Page number (default: 1)"),
        ("page_size" = Option<u64>, Query, description = "Items per page (default: 20)")
    ),
    responses(
        (status = 200, description = "API keys retrieved successfully", body = ApiKeyListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn list_api_keys(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Query(query): Query<ListApiKeysQuery>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysRead);

    let page = query.page.unwrap_or(1).max(1);
    let page_size = query.page_size.unwrap_or(20).clamp(1, 100);

    match state
        .api_key_service
        .list_api_keys(auth.user_id(), page, page_size)
        .await
    {
        Ok(response) => Ok(Json(response)),
        Err(e) => Err(e.to_problem()),
    }
}

#[utoipa::path(
    get,
    path = "/api-keys/{id}",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    responses(
        (status = 200, description = "API key retrieved successfully", body = ApiKeyResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn get_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Path(api_key_id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysRead);

    match state
        .api_key_service
        .get_api_key(auth.user_id(), api_key_id)
        .await
    {
        Ok(api_key) => Ok(Json(api_key)),
        Err(e) => Err(e.to_problem()),
    }
}

#[utoipa::path(
    patch,
    path = "/api-keys/{id}",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    request_body = UpdateApiKeyRequest,
    responses(
        (status = 200, description = "API key updated successfully", body = ApiKeyResponse),
        (status = 400, description = "Bad request: a blank name, a new expiry in the past (the key's current expiry may be sent back unchanged), a removed expiry, or permissions that differ from the key's (they cannot change after creation)"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 409, description = "Conflict - API key name already exists"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn update_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(api_key_id): Path<i32>,
    Json(request): Json<UpdateApiKeyRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysWrite);

    enforce_explicit_permission_ceiling(&auth, request.permissions.as_deref())?;

    let modifies_autonomy_window = request
        .mcp_autonomy_mode
        .is_some_and(webcasa_authz::McpAutonomyMode::is_autonomous)
        || request.mcp_autonomy_expires_at.is_some();
    if modifies_autonomy_window
        && !matches!(auth.source, webcasa_authz::AuthSource::Session { .. })
    {
        return Err(webcasa_core::error_builder::ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/human-session-required")
            .title("Human Session Required")
            .detail("Enabling or extending autonomous MCP mode requires a signed-in human browser session.")
            .build());
    }

    let changed_fields = [
        ("name", request.name.is_some()),
        ("is_active", request.is_active.is_some()),
        ("expires_at", matches!(request.expires_at, Some(Some(_)))),
        ("mcp_autonomy_mode", request.mcp_autonomy_mode.is_some()),
        ("mcp_autonomy_expires_at", request.mcp_autonomy_expires_at.is_some()),
        ("downgrade_to_readonly", request.downgrade_to_readonly == Some(true)),
    ]
    .into_iter()
    .filter_map(|(field, set)| set.then_some(field))
    .collect::<Vec<_>>();

    let api_key = state
        .api_key_service
        .update_api_key(auth.user_id(), api_key_id, request.into())
        .await
        .map_err(|e| e.to_problem())?;

    audit_api_key_update(&state, &auth, &metadata, &api_key, changed_fields).await;
    Ok(Json(api_key))
}

/// Records a successful change to a key (never its secret). A failed audit
/// write is logged and the change still succeeds.
async fn audit_api_key_update(
    state: &ApiKeyState,
    auth: &webcasa_authz::AuthContext,
    metadata: &RequestMetadata,
    api_key: &crate::apikey_service::ApiKeyResponse,
    changed_fields: Vec<&'static str>,
) {
    let audit = ApiKeyUpdatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        api_key_id: api_key.id,
        api_key_name: api_key.name.clone(),
        changed_fields,
        is_active: api_key.is_active,
        expires_at: api_key.expires_at,
    };
    if let Err(e) = state.audit_service.create_audit_log(&audit).await {
        error!(
            "Failed to create audit log for API key {} update: {}",
            api_key.id, e
        );
    }
}

#[utoipa::path(
    delete,
    path = "/api-keys/{id}",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    responses(
        (status = 204, description = "API key deleted successfully"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn delete_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(api_key_id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysDelete);

    let deleted = state
        .api_key_service
        .delete_api_key(auth.user_id(), api_key_id)
        .await
        .map_err(|e| e.to_problem())?;

    let audit = ApiKeyDeletedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        api_key_id: deleted.id,
        api_key_name: deleted.name,
        key_prefix: deleted.key_prefix,
    };
    if let Err(e) = state.audit_service.create_audit_log(&audit).await {
        error!(
            "Failed to create audit log for API key {} deletion: {}",
            deleted.id, e
        );
    }

    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    post,
    path = "/api-keys/{id}/deactivate",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    responses(
        (status = 200, description = "API key deactivated successfully", body = ApiKeyResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn deactivate_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(api_key_id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysWrite);

    let api_key = state
        .api_key_service
        .deactivate_api_key(auth.user_id(), api_key_id)
        .await
        .map_err(|e| e.to_problem())?;
    audit_api_key_update(&state, &auth, &metadata, &api_key, vec!["is_active"]).await;
    Ok(Json(api_key))
}

#[utoipa::path(
    post,
    path = "/api-keys/{id}/activate",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    responses(
        (status = 200, description = "API key activated successfully", body = ApiKeyResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn activate_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(api_key_id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysWrite);

    let api_key = state
        .api_key_service
        .activate_api_key(auth.user_id(), api_key_id)
        .await
        .map_err(|e| e.to_problem())?;
    audit_api_key_update(&state, &auth, &metadata, &api_key, vec!["is_active"]).await;
    Ok(Json(api_key))
}

#[utoipa::path(
    post,
    path = "/api-keys/{id}/rotate",
    params(
        ("id" = i32, Path, description = "API key ID")
    ),
    responses(
        (status = 200, description = "API key rotated successfully; the response contains the new plaintext secret, shown only once", body = CreateApiKeyResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 428, description = "Recent MFA verification required"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn rotate_api_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(api_key_id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysWrite);
    permission_guard!(auth, ApiKeysCreate);

    crate::require_sensitive_action(
        state.sensitive_action_authorizer.as_ref(),
        &auth,
        webcasa_core::SensitiveAction::RotateApiKey { api_key_id },
    )
    .await?;

    let target = state
        .api_key_service
        .get_api_key(auth.user_id(), api_key_id)
        .await
        .map_err(|e| e.to_problem())?;
    enforce_permission_ceiling_for_role(&auth, &target.role_type, target.permissions.as_deref())?;

    let rotated = state
        .api_key_service
        .rotate_api_key(auth.user_id(), api_key_id)
        .await
        .map_err(|e| e.to_problem())?;

    let audit = ApiKeyRotatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        api_key_id: rotated.id,
        api_key_name: rotated.name.clone(),
    };
    if let Err(e) = state.audit_service.create_audit_log(&audit).await {
        error!(
            "Failed to create audit log for API key {} rotation: {}",
            api_key_id, e
        );
    }

    Ok(Json(rotated))
}

#[utoipa::path(
    get,
    path = "/api-keys/permissions",
    responses(
        (status = 200, description = "Available permissions and roles retrieved successfully", body = AvailablePermissions),
        (status = 401, description = "Unauthorized"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn get_api_key_permissions(RequireAuth(_auth): RequireAuth) -> impl IntoResponse {
    // No specific permission check needed - authenticated users can see available permissions
    Json(get_available_permissions())
}

/// Whether the caller's external AI harness has connected.
///
/// Backs the console's "Let your AI operate Web.Casa" onboarding and its
/// app-wide "finish connecting" banner. `connected` when the dedicated
/// `Temps AI harness` key has authenticated a request, or when a key minted
/// by a browser-approved `temps login` after it has: the CLI falls back to
/// that flow when it is not handed a usable key, so the harness works
/// without ever sending the dedicated key.
#[utoipa::path(
    get,
    path = "/api-keys/ai-harness/status",
    responses(
        (status = 200, description = "AI harness connection status for the caller", body = AiHarnessStatusResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "API Keys",
    security(
        ("bearer_auth" = [])
    )
)]
pub async fn get_ai_harness_status(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<ApiKeyState>>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ApiKeysRead);

    let status = state
        .api_key_service
        .ai_harness_status(auth.user_id())
        .await
        .map_err(|e| e.to_problem())?;
    Ok(Json(status))
}

#[derive(OpenApi)]
#[openapi(
    paths(
        create_api_key,
        create_ai_preset_api_key,
        list_api_keys,
        get_api_key,
        update_api_key,
        delete_api_key,
        activate_api_key,
        deactivate_api_key,
        rotate_api_key,
        get_api_key_permissions,
        get_ai_harness_status,
    ),
    components(
        schemas(
            CreateApiKeyRequest,
            CreateAiPresetApiKeyRequest,
            AiTokenPreset,
            UpdateApiKeyRequest,
            ApiKeyResponse,
            CreateApiKeyResponse,
            ApiKeyListResponse,
            ListApiKeysQuery,
            AvailablePermissions,
            AiHarnessStatusResponse,
            AiHarnessState,
            AiHarnessCredential,
            AiHarnessCredentialKind,
        )
    ),
    tags(
        (name = "API Keys", description = "API key management endpoints")
    ),
    security(
        ("bearer_auth" = [])
    )
)]
pub struct ApiKeyApiDoc;

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;
    use chrono::Utc;
    use sea_orm::{DatabaseBackend, MockDatabase};
    use webcasa_core::{SensitiveActionAuthorizationError, SensitiveActionDecision};
    use webcasa_entities::users;

    use crate::context::AuthContext;
    use crate::permissions::Role;

    struct RequireVerificationAuthorizer;

    #[async_trait]
    impl webcasa_core::SensitiveActionAuthorizer for RequireVerificationAuthorizer {
        async fn authorize(
            &self,
            _action: &webcasa_core::SensitiveAction,
            _principal: &webcasa_core::SensitiveActionPrincipal,
        ) -> Result<SensitiveActionDecision, SensitiveActionAuthorizationError> {
            Ok(SensitiveActionDecision::RequireVerification {
                mfa_setup_required: false,
            })
        }
    }

    struct NoopAuditLogger;

    #[async_trait]
    impl webcasa_core::AuditLogger for NoopAuditLogger {
        async fn create_audit_log(
            &self,
            _operation: &dyn webcasa_core::AuditOperation,
        ) -> webcasa_core::AuditResult<()> {
            Ok(())
        }
    }

    fn guarded_state() -> Arc<ApiKeyState> {
        let db = Arc::new(MockDatabase::new(DatabaseBackend::Postgres).into_connection());
        Arc::new(ApiKeyState {
            api_key_service: Arc::new(ApiKeyService::new(db)),
            telemetry: Arc::new(webcasa_core::telemetry::NoopTelemetryReporter),
            audit_service: Arc::new(NoopAuditLogger),
            sensitive_action_authorizer: Arc::new(RequireVerificationAuthorizer),
        })
    }

    fn request_metadata() -> RequestMetadata {
        RequestMetadata {
            ip_address: "127.0.0.1".to_string(),
            user_agent: "sensitive-action-handler-test".to_string(),
            headers: Default::default(),
            visitor_id_cookie: None,
            session_id_cookie: None,
            base_url: "http://localhost".to_string(),
            scheme: "http".to_string(),
            host: "localhost".to_string(),
            is_secure: false,
        }
    }

    fn test_user(id: i32) -> users::Model {
        let now = Utc::now();
        users::Model {
            id,
            name: "Test User".to_string(),
            email: format!("user{}@example.com", id),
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

    fn user_auth(role: Role) -> AuthContext {
        AuthContext::new_session(test_user(42), role)
    }

    fn api_key_auth(role: Role) -> AuthContext {
        AuthContext::new_api_key(test_user(42), Some(role), None, "caller".to_string(), 7)
    }

    fn persisted_admin_auth() -> AuthContext {
        AuthContext::new_persisted_session(test_user(42), Role::Admin, 99)
    }

    #[tokio::test]
    async fn create_handler_stops_before_service_when_step_up_is_required() {
        let result = create_api_key(
            RequireAuth(persisted_admin_auth()),
            State(guarded_state()),
            Extension(request_metadata()),
            Json(predefined_request("admin")),
        )
        .await;
        let error = match result {
            Err(error) => error,
            Ok(_) => panic!("API key creation must stop before querying the service"),
        };

        assert_eq!(error.status_code, StatusCode::PRECONDITION_REQUIRED);
        assert_eq!(
            error.body.get("action"),
            Some(&serde_json::json!("create_api_key"))
        );
    }

    #[tokio::test]
    async fn rotation_handler_stops_before_service_when_step_up_is_required() {
        let result = rotate_api_key(
            RequireAuth(persisted_admin_auth()),
            State(guarded_state()),
            Extension(request_metadata()),
            Path(123),
        )
        .await;
        let error = match result {
            Err(error) => error,
            Ok(_) => panic!("API key rotation must stop before querying the service"),
        };

        assert_eq!(error.status_code, StatusCode::PRECONDITION_REQUIRED);
        assert_eq!(
            error.body.get("action"),
            Some(&serde_json::json!("rotate_api_key"))
        );
    }

    fn custom_request(permissions: Vec<&str>) -> CreateApiKeyRequest {
        CreateApiKeyRequest {
            project_id: None,
            environment_id: None,
            name: "test-key".to_string(),
            role_type: "custom".to_string(),
            permissions: Some(permissions.into_iter().map(String::from).collect()),
            expires_at: None,
            mcp_autonomy_mode: None,
            mcp_autonomy_expires_at: None,
        }
    }

    /// `Role::User` does not hold `Permission::SystemAdmin` — this is the
    /// exact escalation path that motivated this check (see finding logged
    /// during ADR 0008 research).
    #[test]
    fn custom_role_cannot_grant_permission_actor_does_not_hold() {
        let auth = user_auth(Role::User);
        let req = custom_request(vec!["system:admin"]);
        let err = enforce_permission_ceiling(&auth, &req).unwrap_err();
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
    }

    /// `Role::User` does hold `ProjectsRead` — a custom key scoped to a
    /// subset of the actor's own permissions must succeed.
    #[test]
    fn custom_role_can_grant_permission_actor_holds() {
        let auth = user_auth(Role::User);
        let req = custom_request(vec!["projects:read"]);
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    /// `Role::Admin` holds every permission, including `SystemAdmin` —
    /// confirms the check is a real ceiling, not a blanket denial.
    #[test]
    fn admin_can_grant_any_permission() {
        let auth = user_auth(Role::Admin);
        let req = custom_request(vec!["system:admin", "users:delete"]);
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    fn predefined_request(role_type: &str) -> CreateApiKeyRequest {
        CreateApiKeyRequest {
            project_id: None,
            environment_id: None,
            name: "test-key".to_string(),
            role_type: role_type.to_string(),
            permissions: None,
            expires_at: None,
            mcp_autonomy_mode: None,
            mcp_autonomy_expires_at: None,
        }
    }

    /// `Role::User` does not hold every permission `Role::Admin` carries —
    /// self-minting a key with `role_type: "admin"` is the predefined-role
    /// counterpart of the custom-permission escalation above, and must be
    /// denied the same way.
    #[test]
    fn predefined_role_type_cannot_grant_role_actor_does_not_hold() {
        let auth = user_auth(Role::User);
        let req = predefined_request("admin");
        let err = enforce_permission_ceiling(&auth, &req).unwrap_err();
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
    }

    #[test]
    fn lower_privileged_api_key_cannot_rotate_admin_key() {
        let auth = api_key_auth(Role::User);
        let err = enforce_permission_ceiling_for_role(&auth, "admin", None)
            .expect_err("user API key must not acquire an admin key secret");

        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
        assert_eq!(
            err.body.get("error_code"),
            Some(&serde_json::json!("PERMISSION_CEILING_EXCEEDED"))
        );
    }

    #[test]
    fn api_key_can_rotate_key_within_its_permission_ceiling() {
        let auth = api_key_auth(Role::User);

        assert!(enforce_permission_ceiling_for_role(&auth, "user", None).is_ok());
        assert!(enforce_permission_ceiling_for_role(
            &auth,
            "custom",
            Some(&["projects:read".to_string()])
        )
        .is_ok());
    }

    /// A user requesting a predefined role that is a subset of (or equal
    /// to) their own permissions — the common case of a `Role::User`
    /// minting a `role_type: "user"` key — must succeed.
    #[test]
    fn predefined_role_type_can_grant_role_actor_holds() {
        let auth = user_auth(Role::User);
        let req = predefined_request("user");
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    /// `Role::Admin` holds every permission, including everything
    /// `Role::Admin` itself carries — confirms the predefined-role check is
    /// a real ceiling, not a blanket denial.
    #[test]
    fn admin_can_grant_predefined_admin_role() {
        let auth = user_auth(Role::Admin);
        let req = predefined_request("admin");
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    /// An unrecognized role name is left to the service layer's existing
    /// validation (400), not rejected here as a ceiling violation.
    #[test]
    fn unrecognized_role_type_is_not_a_ceiling_violation() {
        let auth = user_auth(Role::User);
        let req = predefined_request("not-a-real-role");
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    /// An unparsable permission string is left to the service layer's
    /// existing validation (400), not rejected here as a ceiling violation.
    #[test]
    fn unparsable_permission_string_is_not_a_ceiling_violation() {
        let auth = user_auth(Role::User);
        let req = custom_request(vec!["not-a-real-permission"]);
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    fn predefined_request_with_permissions(
        role_type: &str,
        permissions: Vec<&str>,
    ) -> CreateApiKeyRequest {
        CreateApiKeyRequest {
            project_id: None,
            environment_id: None,
            permissions: Some(permissions.into_iter().map(String::from).collect()),
            ..predefined_request(role_type)
        }
    }

    /// A predefined role whose own permission set fits the ceiling must
    /// still be rejected when the request also lists explicit permissions
    /// the requester does not hold — previously the list was silently
    /// dropped and the key created (201).
    #[test]
    fn predefined_role_with_explicit_permissions_above_ceiling_is_rejected() {
        let auth = user_auth(Role::User);
        let req = predefined_request_with_permissions("user", vec!["users:manage", "secrets:read"]);
        let err = enforce_permission_ceiling(&auth, &req).unwrap_err();
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
        assert_eq!(
            err.body.get("error_code"),
            Some(&serde_json::json!("PERMISSION_CEILING_EXCEEDED"))
        );
    }

    #[test]
    fn predefined_role_with_explicit_permissions_within_ceiling_is_allowed() {
        let auth = user_auth(Role::User);
        let req = predefined_request_with_permissions("user", vec!["projects:read"]);
        assert!(enforce_permission_ceiling(&auth, &req).is_ok());
    }

    #[tokio::test]
    async fn create_handler_rejects_explicit_permissions_above_ceiling() {
        let result = create_api_key(
            RequireAuth(user_auth(Role::User)),
            State(guarded_state()),
            Extension(request_metadata()),
            Json(predefined_request_with_permissions(
                "user",
                vec!["users:manage", "secrets:read"],
            )),
        )
        .await;
        let error = match result {
            Err(error) => error,
            Ok(_) => panic!("over-ceiling API key creation must be rejected"),
        };

        assert_eq!(error.status_code, StatusCode::FORBIDDEN);
        assert_eq!(
            error.body.get("error_code"),
            Some(&serde_json::json!("PERMISSION_CEILING_EXCEEDED"))
        );
    }

    fn update_request(permissions: Option<Vec<&str>>) -> UpdateApiKeyRequest {
        UpdateApiKeyRequest {
            name: None,
            is_active: None,
            permissions: permissions.map(|p| p.into_iter().map(String::from).collect()),
            expires_at: None,
            mcp_autonomy_mode: None,
            mcp_autonomy_expires_at: None,
            downgrade_to_readonly: None,
        }
    }

    #[tokio::test]
    async fn update_handler_rejects_permissions_above_ceiling() {
        let result = update_api_key(
            RequireAuth(user_auth(Role::User)),
            State(guarded_state()),
            Extension(request_metadata()),
            Path(123),
            Json(update_request(Some(vec!["system:admin"]))),
        )
        .await;
        let error = match result {
            Err(error) => error,
            Ok(_) => panic!("over-ceiling API key update must be rejected"),
        };

        assert_eq!(error.status_code, StatusCode::FORBIDDEN);
        assert_eq!(
            error.body.get("error_code"),
            Some(&serde_json::json!("PERMISSION_CEILING_EXCEEDED"))
        );
    }

    #[test]
    fn update_permissions_within_ceiling_or_absent_pass_the_check() {
        let auth = user_auth(Role::User);
        let within = update_request(Some(vec!["projects:read"]));
        assert!(enforce_explicit_permission_ceiling(&auth, within.permissions.as_deref()).is_ok());
        let absent = update_request(None);
        assert!(enforce_explicit_permission_ceiling(&auth, absent.permissions.as_deref()).is_ok());
    }

    fn harness_key_model(last_used: bool) -> webcasa_entities::api_keys::Model {
        let now = Utc::now();
        webcasa_entities::api_keys::Model {
            id: 12,
            name: crate::ai_harness::AI_HARNESS_KEY_NAME.to_string(),
            key_hash: "stored-hash-never-returned".to_string(),
            key_prefix: "tk_abc12".to_string(),
            user_id: 42,
            role_type: "admin".to_string(),
            permissions: None,
            is_active: true,
            expires_at: None,
            last_used_at: last_used.then_some(now),
            created_at: now,
            updated_at: now,
            service_id: None,
            project_id: None,
            environment_id: None,
            mcp_autonomy_mode: "guarded".to_string(),
            mcp_autonomy_expires_at: None,
        }
    }

    fn state_over(
        db: sea_orm::DatabaseConnection,
    ) -> (Arc<ApiKeyState>, Arc<RecordingAuditLogger>) {
        let audit = Arc::new(RecordingAuditLogger::default());
        let state = Arc::new(ApiKeyState {
            api_key_service: Arc::new(ApiKeyService::new(Arc::new(db))),
            telemetry: Arc::new(webcasa_core::telemetry::NoopTelemetryReporter),
            audit_service: audit.clone(),
            sensitive_action_authorizer: Arc::new(RequireVerificationAuthorizer),
        });
        (state, audit)
    }

    #[derive(Default)]
    struct RecordingAuditLogger {
        entries: std::sync::Mutex<Vec<(String, String)>>,
    }

    #[async_trait]
    impl webcasa_core::AuditLogger for RecordingAuditLogger {
        async fn create_audit_log(
            &self,
            operation: &dyn webcasa_core::AuditOperation,
        ) -> webcasa_core::AuditResult<()> {
            let payload = operation.serialize()?;
            self.entries
                .lock()
                .unwrap()
                .push((operation.operation_type(), payload));
            Ok(())
        }
    }

    #[tokio::test]
    async fn ai_harness_status_route_requires_authentication() {
        use axum::{body::Body, http::Request, routing::get, Router};
        use tower::ServiceExt;

        let router = Router::new()
            .route("/api-keys/ai-harness/status", get(get_ai_harness_status))
            .with_state(guarded_state());
        let response = router
            .oneshot(
                Request::get("/api-keys/ai-harness/status")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn ai_harness_status_requires_api_key_read_permission() {
        let result =
            get_ai_harness_status(RequireAuth(user_auth(Role::Reader)), State(guarded_state()))
                .await;
        let error = match result {
            Err(error) => error,
            Ok(_) => panic!("a reader without api_keys:read must be refused"),
        };
        assert_eq!(error.status_code, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn ai_harness_status_returns_the_typed_status_without_secrets() {
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([vec![harness_key_model(false)]])
            .append_query_results([Vec::<webcasa_entities::api_keys::Model>::new()])
            .into_connection();
        let (state, _) = state_over(db);

        let response = get_ai_harness_status(RequireAuth(user_auth(Role::Admin)), State(state))
            .await
            .unwrap_or_else(|_| panic!("status lookup succeeds"))
            .into_response();
        assert_eq!(response.status(), StatusCode::OK);
        let body = axum::body::to_bytes(response.into_body(), 1 << 20)
            .await
            .unwrap();
        let json: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(json["status"], "waiting");
        assert_eq!(json["key_id"], 12);
        assert_eq!(json["setup_path"], "/setup/ai");
        assert!(!String::from_utf8_lossy(&body).contains("stored-hash"));
    }

    #[tokio::test]
    async fn ai_harness_status_database_failure_is_a_problem_document() {
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_errors([sea_orm::DbErr::Custom("api_keys unavailable".into())])
            .into_connection();
        let (state, _) = state_over(db);

        let error =
            match get_ai_harness_status(RequireAuth(user_auth(Role::Admin)), State(state)).await {
                Err(error) => error,
                Ok(_) => panic!("a database failure must surface"),
            };
        assert_eq!(error.status_code, StatusCode::INTERNAL_SERVER_ERROR);
        assert!(error.body.contains_key("title"));
    }

    #[tokio::test]
    async fn updating_a_key_is_audit_logged_without_its_secret() {
        let stored = harness_key_model(false);
        let mut updated = stored.clone();
        updated.is_active = false;
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([vec![stored]])
            .append_query_results([vec![updated]])
            .into_connection();
        let (state, audit) = state_over(db);

        let response = update_api_key(
            RequireAuth(user_auth(Role::Admin)),
            State(state),
            Extension(request_metadata()),
            Path(12),
            Json(UpdateApiKeyRequest {
                is_active: Some(false),
                ..Default::default()
            }),
        )
        .await
        .unwrap_or_else(|_| panic!("update succeeds"))
        .into_response();
        assert_eq!(response.status(), StatusCode::OK);

        let entries = audit.entries.lock().unwrap();
        assert_eq!(entries.len(), 1, "{entries:?}");
        assert_eq!(entries[0].0, "API_KEY_UPDATED");
        let payload: serde_json::Value = serde_json::from_str(&entries[0].1).unwrap();
        assert_eq!(payload["api_key_id"], 12);
        assert_eq!(payload["changed_fields"], serde_json::json!(["is_active"]));
        assert_eq!(payload["is_active"], false);
        assert!(!entries[0].1.contains("stored-hash"));
    }

    #[tokio::test]
    async fn activating_or_deactivating_a_key_is_audit_logged_without_its_secret() {
        for active in [false, true] {
            let stored = harness_key_model(false);
            let mut updated = stored.clone();
            updated.is_active = active;
            let db = MockDatabase::new(DatabaseBackend::Postgres)
                .append_query_results([vec![stored]])
                .append_query_results([vec![updated]])
                .into_connection();
            let (state, audit) = state_over(db);

            let auth = RequireAuth(user_auth(Role::Admin));
            let result = if active {
                activate_api_key(auth, State(state), Extension(request_metadata()), Path(12))
                    .await
                    .map(IntoResponse::into_response)
            } else {
                deactivate_api_key(auth, State(state), Extension(request_metadata()), Path(12))
                    .await
                    .map(IntoResponse::into_response)
            };
            let response = result.unwrap_or_else(|_| panic!("the change succeeds"));
            assert_eq!(response.status(), StatusCode::OK);

            let entries = audit.entries.lock().unwrap();
            assert_eq!(entries.len(), 1, "{entries:?}");
            assert_eq!(entries[0].0, "API_KEY_UPDATED");
            let payload: serde_json::Value = serde_json::from_str(&entries[0].1).unwrap();
            assert_eq!(payload["api_key_id"], 12);
            assert_eq!(payload["changed_fields"], serde_json::json!(["is_active"]));
            assert_eq!(payload["is_active"], active);
            assert!(!entries[0].1.contains("stored-hash"));
        }
    }

    #[tokio::test]
    async fn a_refused_permission_change_is_a_400_and_is_not_audited() {
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([vec![harness_key_model(false)]])
            .into_connection();
        let (state, audit) = state_over(db);

        let error = match update_api_key(
            RequireAuth(user_auth(Role::Admin)),
            State(state),
            Extension(request_metadata()),
            Path(12),
            Json(update_request(Some(vec!["projects:read"]))),
        )
        .await
        {
            Err(error) => error,
            Ok(_) => panic!("a permission change must not report success"),
        };
        assert_eq!(error.status_code, StatusCode::BAD_REQUEST);
        assert_eq!(
            error.body.get("error_code"),
            Some(&serde_json::json!("API_KEY_PERMISSIONS_IMMUTABLE"))
        );
        assert!(audit.entries.lock().unwrap().is_empty());
    }

    #[tokio::test]
    async fn deleting_a_key_is_audit_logged_without_its_secret() {
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([vec![harness_key_model(false)]])
            .append_exec_results([sea_orm::MockExecResult {
                last_insert_id: 0,
                rows_affected: 1,
            }])
            .into_connection();
        let (state, audit) = state_over(db);

        let response = delete_api_key(
            RequireAuth(user_auth(Role::Admin)),
            State(state),
            Extension(request_metadata()),
            Path(12),
        )
        .await
        .unwrap_or_else(|_| panic!("delete succeeds"))
        .into_response();
        assert_eq!(response.status(), StatusCode::NO_CONTENT);

        let entries = audit.entries.lock().unwrap();
        assert_eq!(entries.len(), 1);
        let (operation, payload) = &entries[0];
        assert_eq!(operation, "API_KEY_DELETED");
        assert!(payload.contains("\"api_key_id\":12"), "{payload}");
        assert!(payload.contains(crate::ai_harness::AI_HARNESS_KEY_NAME));
        assert!(!payload.contains("stored-hash"));
    }

    #[tokio::test]
    async fn deleting_a_missing_key_is_404_and_not_audited() {
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([Vec::<webcasa_entities::api_keys::Model>::new()])
            .into_connection();
        let (state, audit) = state_over(db);

        let error = match delete_api_key(
            RequireAuth(user_auth(Role::Admin)),
            State(state),
            Extension(request_metadata()),
            Path(77),
        )
        .await
        {
            Err(error) => error,
            Ok(_) => panic!("deleting a missing key must fail"),
        };
        assert_eq!(error.status_code, StatusCode::NOT_FOUND);
        assert!(audit.entries.lock().unwrap().is_empty());
    }

    #[tokio::test]
    async fn preset_pass_rejects_api_key_and_non_persisted_session_callers() {
        let req = CreateAiPresetApiKeyRequest {
            preset: AiTokenPreset::ReadonlyTroubleshoot,
            name: None,
            project_id: None,
            environment_id: None,
            ttl_hours: None,
        };
        for auth in [api_key_auth(Role::Admin), user_auth(Role::Admin)] {
            let err = match create_ai_preset_api_key(
                RequireAuth(auth),
                State(guarded_state()),
                Extension(request_metadata()),
                HeaderMap::new(),
                Json(req.clone()),
            )
            .await
            {
                Err(err) => err,
                Ok(_) => panic!("non-persisted session must be rejected"),
            };
            assert_eq!(err.status_code, StatusCode::FORBIDDEN);
        }
    }

    #[tokio::test]
    async fn preset_pass_rejects_cross_site_csrf_request() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "sec-fetch-site",
            axum::http::HeaderValue::from_static("cross-site"),
        );
        let err = match create_ai_preset_api_key(
            RequireAuth(persisted_admin_auth()),
            State(guarded_state()),
            Extension(request_metadata()),
            headers,
            Json(CreateAiPresetApiKeyRequest {
                preset: AiTokenPreset::ReadonlyTroubleshoot,
                name: None,
                project_id: None,
                environment_id: None,
                ttl_hours: Some(2),
            }),
        )
        .await
        {
            Err(err) => err,
            Ok(_) => panic!("cross-site request must be rejected"),
        };
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn preset_pass_validates_ttl_and_project_scope_requirements() {
        let err_ttl = match create_ai_preset_api_key(
            RequireAuth(persisted_admin_auth()),
            State(guarded_state()),
            Extension(request_metadata()),
            HeaderMap::new(),
            Json(CreateAiPresetApiKeyRequest {
                preset: AiTokenPreset::ReadonlyTroubleshoot,
                name: None,
                project_id: None,
                environment_id: None,
                ttl_hours: Some(25),
            }),
        )
        .await
        {
            Err(err) => err,
            Ok(_) => panic!("ttl > 24h must be rejected"),
        };
        assert_eq!(err_ttl.status_code, StatusCode::BAD_REQUEST);

        let err_missing_project = match create_ai_preset_api_key(
            RequireAuth(persisted_admin_auth()),
            State(guarded_state()),
            Extension(request_metadata()),
            HeaderMap::new(),
            Json(CreateAiPresetApiKeyRequest {
                preset: AiTokenPreset::ProjectDeploy,
                name: None,
                project_id: None,
                environment_id: None,
                ttl_hours: Some(2),
            }),
        )
        .await
        {
            Err(err) => err,
            Ok(_) => panic!("project_deploy without project_id must be rejected"),
        };
        assert_eq!(err_missing_project.status_code, StatusCode::BAD_REQUEST);
    }

    #[test]
    fn preset_permissions_never_grant_api_keys_or_secrets_read() {
        for preset in [
            AiTokenPreset::ReadonlyTroubleshoot,
            AiTokenPreset::ProjectDeploy,
            AiTokenPreset::SecurityAudit,
        ] {
            let perms = preset.permissions();
            assert!(!perms.is_empty());
            for perm in &perms {
                assert!(
                    !perm.starts_with("api_keys:"),
                    "preset {preset:?} must never grant {perm}"
                );
                assert_ne!(
                    perm, "secrets:read",
                    "preset {preset:?} must never grant secrets:read"
                );
                assert_ne!(
                    perm, "system:admin",
                    "preset {preset:?} must never grant system:admin"
                );
            }
        }
    }

    #[tokio::test]
    async fn ephemeral_key_expiry_cannot_be_extended() {
        let now = Utc::now();
        let ephemeral = webcasa_entities::api_keys::Model {
            id: 99,
            name: "ai-pass-readonly-test".to_string(),
            key_hash: "hash".to_string(),
            key_prefix: "wc_test".to_string(),
            user_id: 42,
            role_type: "custom".to_string(),
            permissions: Some(r#"["projects:read"]"#.to_string()),
            is_active: true,
            expires_at: Some(now + chrono::Duration::hours(2)),
            last_used_at: None,
            created_at: now,
            updated_at: now,
            project_id: None,
            environment_id: None,
            service_id: None,
            mcp_autonomy_mode: "guarded".to_string(),
            mcp_autonomy_expires_at: None,
        };
        let db = MockDatabase::new(DatabaseBackend::Postgres)
            .append_query_results([vec![ephemeral]])
            .into_connection();
        let service = ApiKeyService::new(Arc::new(db));
        let err = service
            .update_api_key(
                42,
                99,
                crate::apikey_service::UpdateApiKeyRequest {
                    name: None,
                    is_active: None,
                    permissions: None,
                    expires_at: Some(Some(now + chrono::Duration::hours(48))),
                    mcp_autonomy_mode: None,
                    mcp_autonomy_expires_at: None,
                    downgrade_to_readonly: None,
                },
            )
            .await
            .expect_err("extending ephemeral key expiry must fail");
        assert!(
            matches!(
                err,
                crate::apikey_service::ApiKeyServiceError::EphemeralExpiryImmutable {
                    api_key_id: 99
                }
            ),
            "unexpected error: {err:?}"
        );
    }
}
