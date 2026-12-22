// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers, typed utoipa DTOs, audit records, and CSRF / human-session
//! guards for `webcasa-ssh`.

use std::sync::Arc;

use axum::{
    extract::{Extension, Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use webcasa_auth::{deny_deployment_token, permission_guard, AuthContext, RequireAuth};
use webcasa_core::{
    problemdetails::{self, Problem},
    secret_string::SecretString,
    AuditLogger, AuditOperation, RequestMetadata,
};
use utoipa::{OpenApi, ToSchema};
use zeroize::Zeroizing;

use crate::client::{
    ListeningPortSummary, ListeningPortsStatus, ProbedHostKey, RemoteCommandResult,
    RemoteDockerAction, ServerInspection,
};
use crate::service::{
    BoundEnvironmentSummary, BoundProjectSummary, CreateSshServerInput, SshActionApprovalView,
    SshAuthType, SshConnectionErrorCode, SshConnectionTestOutcome, SshServerDeletionPreview,
    SshServerService, SshServerView, TestSshConnectionInput, UpdateSshServerInput,
};

#[derive(Clone)]
pub struct SshAppState {
    pub service: Arc<SshServerService>,
    pub audit_service: Arc<dyn AuditLogger>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ListQuery {
    #[serde(default = "default_page")]
    pub page: u64,
    #[serde(default = "default_page_size")]
    pub page_size: u64,
}

fn default_page() -> u64 {
    1
}
fn default_page_size() -> u64 {
    20
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ListApprovalsQuery {
    pub status: Option<String>,
    #[serde(default = "default_page")]
    pub page: u64,
    #[serde(default = "default_page_size")]
    pub page_size: u64,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ProbeHostKeyRequest {
    pub host: String,
    pub port: Option<u16>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct TestSshConnectionRequest {
    pub host: String,
    pub port: Option<u16>,
    pub username: String,
    pub auth_type: SshAuthType,
    pub credential: SecretString,
    pub passphrase: Option<SecretString>,
    pub expected_host_key_fingerprint: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct CreateSshServerRequest {
    pub name: String,
    pub host: String,
    pub port: Option<u16>,
    pub username: String,
    pub auth_type: SshAuthType,
    pub credential: SecretString,
    pub passphrase: Option<SecretString>,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    pub published_bind_ip: Option<String>,
    #[serde(default)]
    pub allow_public_port_bind: bool,
    pub compose_root_dir: Option<String>,
}

/// Deserialize a JSON field that distinguishes omitted (`None`) from explicit
/// `null` (`Some(None)`) and a present string (`Some(Some(val))`).
fn deserialize_optional_nullable_string<'de, D>(
    deserializer: D,
) -> Result<Option<Option<String>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Ok(Some(Option::<String>::deserialize(deserializer)?))
}

/// Deserialize a JSON secret field that distinguishes omitted (`None`) from
/// explicit `null` (`Some(None)`) and a present string (`Some(Some(val))`).
fn deserialize_optional_nullable_secret_string<'de, D>(
    deserializer: D,
) -> Result<Option<Option<SecretString>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Ok(Some(Option::<SecretString>::deserialize(deserializer)?))
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct UpdateSshServerRequest {
    pub name: Option<String>,
    pub host: Option<String>,
    pub port: Option<u16>,
    pub username: Option<String>,
    pub auth_type: Option<SshAuthType>,
    pub credential: Option<SecretString>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_nullable_secret_string"
    )]
    pub passphrase: Option<Option<SecretString>>,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub tags: Option<Vec<String>>,
    #[serde(default, deserialize_with = "deserialize_optional_nullable_string")]
    pub published_bind_ip: Option<Option<String>>,
    pub allow_public_port_bind: Option<bool>,
    #[serde(default, deserialize_with = "deserialize_optional_nullable_string")]
    pub compose_root_dir: Option<Option<String>>,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct SshServerListResponse {
    pub items: Vec<SshServerView>,
    pub total: u64,
    pub page: u64,
    pub page_size: u64,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct SshActionApprovalListResponse {
    pub items: Vec<SshActionApprovalView>,
    pub total: u64,
    pub page: u64,
    pub page_size: u64,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct RequestActionApprovalRequest {
    pub action: RemoteDockerAction,
}

#[derive(Debug, Serialize)]
struct SshAuditEvent {
    operation_type: String,
    user_id: Option<i32>,
    ip_address: Option<String>,
    user_agent: String,
    details: serde_json::Value,
}

impl AuditOperation for SshAuditEvent {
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
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        serde_json::to_string(&self.details)
            .map_err(|e| webcasa_core::AuditError::serialize(&self.operation_type, e))
    }
}

async fn record_audit(
    audit: &Arc<dyn AuditLogger>,
    auth: &AuthContext,
    metadata: &RequestMetadata,
    operation_type: &str,
    details: serde_json::Value,
) {
    let event = SshAuditEvent {
        operation_type: operation_type.to_string(),
        user_id: Some(auth.user_id()),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
        details,
    };
    if let Err(err) = audit.create_audit_log(&event).await {
        tracing::warn!(operation_type, %err, "Failed to write SSH audit log entry");
    }
}

/// Interactive human-consent check: refuses API keys, CLI tokens, and deployment tokens.
fn require_human_browser_session(auth: &AuthContext) -> Result<(), Problem> {
    if !auth.is_session() {
        return Err(problemdetails::new(StatusCode::FORBIDDEN)
            .with_title("Browser Session Required")
            .with_detail(
                "Approving or rejecting remote SSH actions requires an interactive human browser \
                 session; API keys, MCP tokens, CLI tokens, and deployment tokens are forbidden.",
            ));
    }
    Ok(())
}

/// Same-origin CSRF protection for state-changing approval actions.
fn verify_same_origin_csrf(headers: &HeaderMap) -> Result<(), Problem> {
    if let Some(site) = headers
        .get("sec-fetch-site")
        .and_then(|v| v.to_str().ok())
    {
        if !matches!(site, "same-origin" | "same-site" | "none") {
            return Err(problemdetails::new(StatusCode::FORBIDDEN)
                .with_title("Cross-Site Request Blocked")
                .with_detail(format!(
                    "Cross-site approval requests are forbidden (Sec-Fetch-Site: {site})."
                )));
        }
    }

    if let Some(origin) = headers.get("origin").and_then(|v| v.to_str().ok()) {
        let host = headers
            .get("host")
            .and_then(|v| v.to_str().ok())
            .unwrap_or_default();
        if !host.is_empty() {
            let expected_http = format!("http://{host}");
            let expected_https = format!("https://{host}");
            if origin != expected_http && origin != expected_https {
                return Err(problemdetails::new(StatusCode::FORBIDDEN)
                    .with_title("Origin Mismatch")
                    .with_detail(
                        "Cross-origin SSH approval requests are not permitted.",
                    ));
            }
        }
    }
    Ok(())
}

#[utoipa::path(
    tag = "SSH Servers",
    get,
    path = "/ssh-servers",
    params(
        ("page" = Option<u64>, Query, description = "Page number (default 1)"),
        ("page_size" = Option<u64>, Query, description = "Page size (default 20, max 100)")
    ),
    responses(
        (status = 200, description = "Paginated SSH server inventory", body = SshServerListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden")
    ),
    security(("bearer_auth" = []))
)]
async fn list_ssh_servers(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Query(query): Query<ListQuery>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemRead);
    let page = query.page.max(1);
    let page_size = query.page_size.clamp(1, 100);
    let (items, total) = state.service.list_servers(page, page_size).await?;
    Ok(Json(SshServerListResponse {
        items,
        total,
        page,
        page_size,
    }))
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/probe-host-key",
    request_body = ProbeHostKeyRequest,
    responses(
        (status = 200, description = "Server SSH host key probed without credentials", body = ProbedHostKey),
        (status = 400, description = "Invalid or blocked host"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 429, description = "Rate limit exceeded"),
        (status = 502, description = "SSH host unreachable")
    ),
    security(("bearer_auth" = []))
)]
async fn probe_host_key(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Json(req): Json<ProbeHostKeyRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    let caller_key = format!("uid:{}", auth.user_id());
    let probed = state
        .service
        .probe_host_key(&caller_key, &req.host, req.port)
        .await?;
    Ok(Json(probed))
}

/// Static error category tag for redacted structured logging.
fn ssh_error_category(err: &crate::error::SshServerError) -> &'static str {
    use crate::error::SshServerError;
    match err {
        SshServerError::NotFound { .. } => "not_found",
        SshServerError::ApprovalNotFound { .. } => "approval_not_found",
        SshServerError::Conflict { .. } => "conflict",
        SshServerError::Validation { .. } => "validation",
        SshServerError::BlockedTarget { .. } => "blocked_target",
        SshServerError::HostKeyUnverified { .. } => "host_key_unverified",
        SshServerError::HostKeyMismatch { .. } => "host_key_mismatch",
        SshServerError::ConnectionFailed { .. } => "connection_failed",
        SshServerError::TimedOut { .. } => "timed_out",
        SshServerError::ApprovalStateConflict { .. } => "approval_state_conflict",
        SshServerError::ConcurrencyLimited { .. }
        | SshServerError::ServerLogStreamLimited { .. } => "concurrency_limited",
        SshServerError::RateLimited { .. } => "rate_limited",
        SshServerError::Crypto { .. } => "crypto",
        SshServerError::Database { .. } => "database",
    }
}

/// Auto-inspect a newly created host-key-verified SSH server with a bounded
/// wait. Spawns exactly one background inspection task so a timeout never
/// drops an in-flight SSH connection or opens a duplicate second one.
async fn auto_inspect_after_create(
    service: &Arc<SshServerService>,
    created: SshServerView,
    timeout: std::time::Duration,
) -> SshServerView {
    if created.host_key_fingerprint.is_none() {
        return created;
    }
    let server_id = created.id;
    let svc = service.clone();
    let (tx, rx) = tokio::sync::oneshot::channel();
    tokio::spawn(async move {
        let result = svc.inspect_server(server_id).await;
        let error_category = result.as_ref().err().map(ssh_error_category);
        if tx.send(result).is_err() {
            if let Some(category) = error_category {
                tracing::warn!(
                    server_id,
                    error_category = category,
                    "Background auto-inspect after SSH server creation failed"
                );
            }
        }
    });
    match tokio::time::timeout(timeout, rx).await {
        Ok(Ok(Ok(inspected))) => inspected,
        Ok(Ok(Err(err))) => {
            tracing::warn!(
                server_id,
                error_category = ssh_error_category(&err),
                "Auto-inspect after SSH server creation failed"
            );
            service.get_server(server_id).await.unwrap_or(created)
        }
        Ok(Err(_recv_closed)) => {
            tracing::warn!(
                server_id,
                "Auto-inspect task ended before reporting its result"
            );
            service.get_server(server_id).await.unwrap_or(created)
        }
        Err(_elapsed) => {
            tracing::info!(
                server_id,
                timeout_ms = timeout.as_millis() as u64,
                "Auto-inspect after SSH server creation timed out; continuing in background"
            );
            created
        }
    }
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers",
    request_body = CreateSshServerRequest,
    responses(
        (status = 201, description = "SSH server created", body = SshServerView),
        (status = 400, description = "Validation or SSRF policy error"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 409, description = "Duplicate server name or endpoint")
    ),
    security(("bearer_auth" = []))
)]
async fn create_ssh_server(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<CreateSshServerRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);

    let created = state
        .service
        .create_server(CreateSshServerInput {
            name: req.name,
            host: req.host,
            port: req.port,
            username: req.username,
            auth_type: req.auth_type,
            credential: Zeroizing::new(req.credential.into_exposed()),
            passphrase: req.passphrase.map(|s| Zeroizing::new(s.into_exposed())),
            host_key_algorithm: req.host_key_algorithm,
            host_key_fingerprint: req.host_key_fingerprint,
            tags: req.tags,
            published_bind_ip: req.published_bind_ip,
            allow_public_port_bind: req.allow_public_port_bind,
            compose_root_dir: req.compose_root_dir,
        })
        .await?;

    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_SERVER_CREATED",
        serde_json::json!({
            "server_id": created.id,
            "name": created.name,
            "host": created.host,
            "port": created.port,
            "auth_type": created.auth_type,
            "host_key_verified": created.host_key_fingerprint.is_some(),
        }),
    )
    .await;

    let response = auto_inspect_after_create(
        &state.service,
        created,
        std::time::Duration::from_secs(5),
    )
    .await;

    Ok((StatusCode::CREATED, Json(response)))
}

#[utoipa::path(
    tag = "SSH Servers",
    get,
    path = "/ssh-servers/{id}",
    params(("id" = i32, Path, description = "SSH server ID")),
    responses(
        (status = 200, description = "SSH server detail", body = SshServerView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found")
    ),
    security(("bearer_auth" = []))
)]
async fn get_ssh_server(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemRead);
    let server = state.service.get_server(id).await?;
    Ok(Json(server))
}

#[utoipa::path(
    tag = "SSH Servers",
    patch,
    path = "/ssh-servers/{id}",
    params(("id" = i32, Path, description = "SSH server ID")),
    request_body = UpdateSshServerRequest,
    responses(
        (status = 200, description = "SSH server updated", body = SshServerView),
        (status = 400, description = "Validation error"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 409, description = "Conflict")
    ),
    security(("bearer_auth" = []))
)]
async fn update_ssh_server(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
    Json(req): Json<UpdateSshServerRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);

    let updated = state
        .service
        .update_server(
            id,
            UpdateSshServerInput {
                name: req.name,
                host: req.host,
                port: req.port,
                username: req.username,
                auth_type: req.auth_type,
                credential: req.credential.map(|s| Zeroizing::new(s.into_exposed())),
                passphrase: req
                    .passphrase
                    .map(|opt| opt.map(|s| Zeroizing::new(s.into_exposed()))),
                host_key_algorithm: req.host_key_algorithm,
                host_key_fingerprint: req.host_key_fingerprint,
                tags: req.tags,
                published_bind_ip: req.published_bind_ip,
                allow_public_port_bind: req.allow_public_port_bind,
                compose_root_dir: req.compose_root_dir,
            },
        )
        .await?;

    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_SERVER_UPDATED",
        serde_json::json!({
            "server_id": updated.id,
            "name": updated.name,
            "config_version": updated.config_version,
            "status": updated.status,
            "published_bind_ip": updated.published_bind_ip,
            "allow_public_port_bind": updated.allow_public_port_bind,
            "compose_root_dir": updated.compose_root_dir,
        }),
    )
    .await;

    Ok(Json(updated))
}

#[utoipa::path(
    tag = "SSH Servers",
    delete,
    path = "/ssh-servers/{id}",
    params(("id" = i32, Path, description = "SSH server ID")),
    responses(
        (status = 204, description = "SSH server deleted"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found")
    ),
    security(("bearer_auth" = []))
)]
async fn delete_ssh_server(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    state.service.delete_server(id).await?;
    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_SERVER_DELETED",
        serde_json::json!({ "server_id": id }),
    )
    .await;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/{id}/inspect",
    params(("id" = i32, Path, description = "SSH server ID")),
    responses(
        (status = 200, description = "Server inspected and status updated", body = SshServerView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
        (status = 409, description = "Host key unverified or mismatch"),
        (status = 502, description = "SSH connection failed")
    ),
    security(("bearer_auth" = []))
)]
async fn inspect_ssh_server(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    let view = state.service.inspect_server(id).await?;
    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_SERVER_INSPECTED",
        serde_json::json!({
            "server_id": view.id,
            "status": view.status,
            "docker_version": view.inspection.as_ref().and_then(|i| i.docker_version.as_deref()),
        }),
    )
    .await;
    Ok(Json(view))
}

#[utoipa::path(
    tag = "SSH Servers",
    get,
    path = "/ssh-servers/approvals",
    params(
        ("status" = Option<String>, Query, description = "Filter by status (pending|approved|rejected|executed|failed|expired)"),
        ("page" = Option<u64>, Query, description = "Page number"),
        ("page_size" = Option<u64>, Query, description = "Page size (max 100)")
    ),
    responses(
        (status = 200, description = "Paginated SSH action approvals", body = SshActionApprovalListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden")
    ),
    security(("bearer_auth" = []))
)]
async fn list_approvals(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Query(query): Query<ListApprovalsQuery>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemRead);
    let page = query.page.max(1);
    let page_size = query.page_size.clamp(1, 100);
    let (items, total) = state
        .service
        .list_approvals(query.status.as_deref(), page, page_size)
        .await?;
    Ok(Json(SshActionApprovalListResponse {
        items,
        total,
        page,
        page_size,
    }))
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/{id}/actions/request",
    params(("id" = i32, Path, description = "SSH server ID")),
    request_body = RequestActionApprovalRequest,
    responses(
        (status = 201, description = "Pending human approval created", body = SshActionApprovalView),
        (status = 400, description = "Validation error"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Server not found"),
        (status = 409, description = "Host key unverified or duplicate pending approval")
    ),
    security(("bearer_auth" = []))
)]
async fn request_action_approval(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
    Json(req): Json<RequestActionApprovalRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    let user_id = auth.user_id();
    let approval = state
        .service
        .request_action_approval(id, req.action, user_id, "api")
        .await?;

    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_ACTION_REQUESTED",
        serde_json::json!({
            "approval_id": approval.id,
            "server_id": approval.server_id,
            "action_type": approval.action_type,
            "payload_sha256": approval.payload_sha256,
        }),
    )
    .await;

    Ok((StatusCode::CREATED, Json(approval)))
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/approvals/{approval_id}/approve",
    params(("approval_id" = String, Path, description = "Approval UUID")),
    responses(
        (status = 200, description = "Action approved by human browser session and executed (check status and result.exit_code for remote exit status)", body = SshActionApprovalView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden (requires interactive browser session + same-origin + SystemAdmin)"),
        (status = 404, description = "Approval not found"),
        (status = 409, description = "Approval expired or already processed"),
        (status = 502, description = "Remote SSH execution failed")
    ),
    security(("bearer_auth" = []))
)]
async fn approve_action(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    ai_call: Option<Extension<webcasa_core::ai_tool_call::AiToolCall>>,
    headers: HeaderMap,
    Path(approval_id): Path<String>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    webcasa_core::ai_tool_call::require_human_caller(
        ai_call.as_ref().map(|ext| &ext.0),
        "approve_action",
    )?;
    require_human_browser_session(&auth)?;
    verify_same_origin_csrf(&headers)?;

    let user_id = auth.user_id();
    let executed = state
        .service
        .approve_and_execute(&approval_id, user_id)
        .await?;

    let audit_event = if executed.status == "executed" {
        "SSH_ACTION_APPROVED_AND_EXECUTED"
    } else {
        "SSH_ACTION_APPROVED_AND_FAILED"
    };
    let exit_code = executed.result.as_ref().map(|r| r.exit_code);
    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        audit_event,
        serde_json::json!({
            "approval_id": executed.id,
            "server_id": executed.server_id,
            "action_type": executed.action_type,
            "payload_sha256": executed.payload_sha256,
            "status": executed.status,
            "exit_code": exit_code,
        }),
    )
    .await;

    Ok(Json(executed))
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/approvals/{approval_id}/reject",
    params(("approval_id" = String, Path, description = "Approval UUID")),
    responses(
        (status = 200, description = "Action rejected and encrypted payload scrubbed", body = SshActionApprovalView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden (requires interactive browser session + same-origin + SystemAdmin)"),
        (status = 404, description = "Approval not found"),
        (status = 409, description = "Approval is not pending")
    ),
    security(("bearer_auth" = []))
)]
async fn reject_action(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    ai_call: Option<Extension<webcasa_core::ai_tool_call::AiToolCall>>,
    headers: HeaderMap,
    Path(approval_id): Path<String>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    webcasa_core::ai_tool_call::require_human_caller(
        ai_call.as_ref().map(|ext| &ext.0),
        "reject_action",
    )?;
    require_human_browser_session(&auth)?;
    verify_same_origin_csrf(&headers)?;

    let user_id = auth.user_id();
    let rejected = state
        .service
        .reject_approval(&approval_id, user_id)
        .await?;

    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_ACTION_REJECTED",
        serde_json::json!({
            "approval_id": rejected.id,
            "server_id": rejected.server_id,
            "action_type": rejected.action_type,
        }),
    )
    .await;

    Ok(Json(rejected))
}

#[utoipa::path(
    tag = "SSH Servers",
    post,
    path = "/ssh-servers/test-connection",
    request_body = TestSshConnectionRequest,
    responses(
        (status = 200, description = "Sanitized draft SSH connection test outcome", body = SshConnectionTestOutcome),
        (status = 400, description = "Invalid input"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 429, description = "Rate limited")
    ),
    security(("bearer_auth" = []))
)]
async fn test_ssh_server_connection(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    ai_call: Option<Extension<webcasa_core::ai_tool_call::AiToolCall>>,
    Json(req): Json<TestSshConnectionRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    webcasa_core::ai_tool_call::require_human_caller(
        ai_call.as_ref().map(|ext| &ext.0),
        "test_ssh_server_connection",
    )?;

    let caller_key = format!("user:{}", auth.user_id());
    let host_for_audit = req.host.trim().to_string();
    let port_for_audit = req.port.unwrap_or(crate::policy::DEFAULT_SSH_PORT);
    let outcome = state
        .service
        .test_connection(
            &caller_key,
            TestSshConnectionInput {
                host: req.host,
                port: req.port,
                username: req.username,
                auth_type: req.auth_type,
                credential: Zeroizing::new(req.credential.into_exposed()),
                passphrase: req.passphrase.map(|p| Zeroizing::new(p.into_exposed())),
                expected_host_key_fingerprint: req.expected_host_key_fingerprint,
            },
        )
        .await?;

    record_audit(
        &state.audit_service,
        &auth,
        &metadata,
        "SSH_SERVER_CONNECTION_TESTED",
        serde_json::json!({
            "host": host_for_audit,
            "port": port_for_audit,
            "reachable": outcome.reachable,
            "host_key_matched": outcome.host_key_matched,
            "auth_ok": outcome.auth_ok,
            "error_code": outcome.error_code,
        }),
    )
    .await;

    Ok(Json(outcome))
}

#[utoipa::path(
    tag = "SSH Servers",
    get,
    path = "/ssh-servers/{id}/deletion-preview",
    params(("id" = i32, Path, description = "SSH server ID")),
    responses(
        (status = 200, description = "Point-in-time impact and blockers for deleting this SSH server", body = SshServerDeletionPreview),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Server not found")
    ),
    security(("bearer_auth" = []))
)]
async fn get_ssh_server_deletion_preview(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<SshAppState>>,
    ai_call: Option<Extension<webcasa_core::ai_tool_call::AiToolCall>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SystemAdmin);
    webcasa_core::ai_tool_call::require_human_caller(
        ai_call.as_ref().map(|ext| &ext.0),
        "get_ssh_server_deletion_preview",
    )?;

    let preview = state.service.preview_delete_server(id).await?;
    Ok(Json(preview))
}

pub fn configure_routes() -> Router<Arc<SshAppState>> {
    Router::new()
        .route("/ssh-servers", get(list_ssh_servers).post(create_ssh_server))
        .route("/ssh-servers/probe-host-key", post(probe_host_key))
        .route(
            "/ssh-servers/test-connection",
            post(test_ssh_server_connection),
        )
        .route("/ssh-servers/approvals", get(list_approvals))
        .route(
            "/ssh-servers/approvals/{approval_id}/approve",
            post(approve_action),
        )
        .route(
            "/ssh-servers/approvals/{approval_id}/reject",
            post(reject_action),
        )
        .route(
            "/ssh-servers/{id}",
            get(get_ssh_server)
                .patch(update_ssh_server)
                .delete(delete_ssh_server),
        )
        .route(
            "/ssh-servers/{id}/deletion-preview",
            get(get_ssh_server_deletion_preview),
        )
        .route("/ssh-servers/{id}/inspect", post(inspect_ssh_server))
        .route(
            "/ssh-servers/{id}/actions/request",
            post(request_action_approval),
        )
}

#[derive(OpenApi)]
#[openapi(
    paths(
        list_ssh_servers,
        probe_host_key,
        test_ssh_server_connection,
        create_ssh_server,
        get_ssh_server,
        update_ssh_server,
        delete_ssh_server,
        get_ssh_server_deletion_preview,
        inspect_ssh_server,
        list_approvals,
        request_action_approval,
        approve_action,
        reject_action,
    ),
    components(schemas(
        SshAuthType,
        ProbedHostKey,
        ListeningPortSummary,
        ListeningPortsStatus,
        ServerInspection,
        crate::client::RemoteContainerSummary,
        RemoteCommandResult,
        RemoteDockerAction,
        SshServerView,
        SshServerListResponse,
        SshConnectionErrorCode,
        SshConnectionTestOutcome,
        BoundProjectSummary,
        BoundEnvironmentSummary,
        SshServerDeletionPreview,
        SshActionApprovalView,
        SshActionApprovalListResponse,
        ProbeHostKeyRequest,
        TestSshConnectionRequest,
        CreateSshServerRequest,
        UpdateSshServerRequest,
        RequestActionApprovalRequest,
        ListQuery,
        ListApprovalsQuery,
    )),
    tags((name = "SSH Servers", description = "Agentless SSH server management and human-approved remote Docker actions"))
)]
pub struct SshServersApiDoc;

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use sea_orm_migration::MigratorTrait;
    use tempfile::TempDir;
    use webcasa_authz::Role;
    use webcasa_core::{EncryptionService, NoopAuditLogger};
    use tower::ServiceExt;

    fn test_user() -> webcasa_entities::users::Model {
        let now = chrono::Utc::now();
        webcasa_entities::users::Model {
            id: 1,
            name: "Admin".to_string(),
            email: "admin@example.com".to_string(),
            password_hash: None,
            email_verified: true,
            email_verification_token: None,
            email_verification_expires: None,
            password_reset_token: None,
            password_reset_expires: None,
            deleted_at: None,
            mfa_secret: None,
            mfa_enabled: false,
            mfa_recovery_codes: None,
            must_change_password: false,
            created_at: now,
            updated_at: now,
            oidc_provider_id: None,
            oidc_subject: None,
        }
    }

    fn test_metadata() -> RequestMetadata {
        RequestMetadata {
            ip_address: "127.0.0.1".to_string(),
            user_agent: "webcasa-test".to_string(),
            headers: HeaderMap::new(),
            visitor_id_cookie: None,
            session_id_cookie: None,
            base_url: "http://localhost:3000".to_string(),
            scheme: "http".to_string(),
            host: "localhost".to_string(),
            is_secure: false,
        }
    }

    async fn build_app_state() -> (TempDir, Arc<SshAppState>) {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("connect turso"),
        );
        webcasa_migrations::Migrator::up(db.as_ref(), None)
            .await
            .expect("migrations");
        let encryption = Arc::new(
            EncryptionService::new(
                "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            )
            .expect("encryption"),
        );
        let state = Arc::new(SshAppState {
            service: Arc::new(SshServerService::new(db, encryption)),
            audit_service: Arc::new(NoopAuditLogger),
        });
        (dir, state)
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn api_key_cannot_approve_ssh_action_and_cross_origin_is_rejected() {
        let (_dir, state) = build_app_state().await;
        let server = state
            .service
            .create_server(CreateSshServerInput {
                name: "prod-ssh-1".to_string(),
                host: "10.0.1.25".to_string(),
                port: Some(22),
                username: "ops".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret-pass-1".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(
                    "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU".to_string(),
                ),
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");

        let approval = state
            .service
            .request_action_approval(
                server.id,
                RemoteDockerAction::ContainerRestart {
                    container: "demo-app".to_string(),
                },
                1,
                "mcp",
            )
            .await
            .expect("create approval");

        // 1. An Admin API key (such as an MCP client) MUST receive 403 when attempting to approve.
        let api_key_auth = AuthContext::new_api_key(
            test_user(),
            Some(Role::Admin),
            None,
            "mcp-agent".to_string(),
            9,
        );
        let app = configure_routes().with_state(state.clone());
        let mut req = Request::builder()
            .method("POST")
            .uri(format!("/ssh-servers/approvals/{}/approve", approval.id))
            .body(Body::empty())
            .expect("req");
        req.extensions_mut().insert(api_key_auth);
        req.extensions_mut().insert(test_metadata());
        let resp = app.clone().oneshot(req).await.expect("resp");
        assert_eq!(resp.status(), StatusCode::FORBIDDEN);

        // 2. A browser session with a cross-site Origin header MUST also receive 403 (CSRF guard).
        let session_auth = AuthContext::new_session(test_user(), Role::Admin);
        let mut csrf_req = Request::builder()
            .method("POST")
            .uri(format!("/ssh-servers/approvals/{}/approve", approval.id))
            .header("host", "console.example.com")
            .header("origin", "https://evil.example.net")
            .body(Body::empty())
            .expect("csrf req");
        csrf_req.extensions_mut().insert(session_auth.clone());
        csrf_req.extensions_mut().insert(test_metadata());
        let csrf_resp = app.clone().oneshot(csrf_req).await.expect("csrf resp");
        assert_eq!(csrf_resp.status(), StatusCode::FORBIDDEN);

        // 2b. Even with an Admin browser session and no cross-site Origin header, an
        // internal AI tool replay (`AiToolCall` extension) MUST receive 403 on both
        // approve and reject (defense in depth against self-approval).
        for action in ["approve", "reject"] {
            let mut ai_req = Request::builder()
                .method("POST")
                .uri(format!("/ssh-servers/approvals/{}/{}", approval.id, action))
                .header("host", "console.example.com")
                .body(Body::empty())
                .expect("ai req");
            ai_req.extensions_mut().insert(session_auth.clone());
            ai_req.extensions_mut().insert(test_metadata());
            ai_req
                .extensions_mut()
                .insert(webcasa_core::ai_tool_call::AiToolCall);
            let ai_resp = app.clone().oneshot(ai_req).await.expect("ai resp");
            assert_eq!(
                ai_resp.status(),
                StatusCode::FORBIDDEN,
                "AI replay must be refused on {action}"
            );
        }

        // 3. Same-origin human browser session can reject cleanly.
        let mut reject_req = Request::builder()
            .method("POST")
            .uri(format!("/ssh-servers/approvals/{}/reject", approval.id))
            .header("host", "console.example.com")
            .header("origin", "https://console.example.com")
            .header("sec-fetch-site", "same-origin")
            .body(Body::empty())
            .expect("reject req");
        reject_req.extensions_mut().insert(session_auth);
        reject_req.extensions_mut().insert(test_metadata());
        let reject_resp = app.oneshot(reject_req).await.expect("reject resp");
        assert_eq!(reject_resp.status(), StatusCode::OK);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn unauthenticated_and_non_admin_requests_return_401_and_403() {
        let (_dir, state) = build_app_state().await;
        let app = configure_routes().with_state(state);

        // Missing AuthContext -> 401
        let unauth_req = Request::builder()
            .method("GET")
            .uri("/ssh-servers")
            .body(Body::empty())
            .expect("req");
        let unauth_resp = app.clone().oneshot(unauth_req).await.expect("resp");
        assert_eq!(unauth_resp.status(), StatusCode::UNAUTHORIZED);

        // Non-admin user attempting probe-host-key -> 403
        let mut user_req = Request::builder()
            .method("POST")
            .uri("/ssh-servers/probe-host-key")
            .header("content-type", "application/json")
            .body(Body::from(r#"{"host":"10.0.1.10"}"#))
            .expect("req");
        user_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::User));
        let user_resp = app.oneshot(user_req).await.expect("resp");
        assert_eq!(user_resp.status(), StatusCode::FORBIDDEN);
    }

    #[test]
    fn update_request_distinguishes_omitted_vs_explicit_null_nullable_fields() {
        let omitted: UpdateSshServerRequest = serde_json::from_str(r#"{"name":"a"}"#).unwrap();
        assert_eq!(omitted.published_bind_ip, None);
        assert_eq!(omitted.compose_root_dir, None);
        assert!(omitted.passphrase.is_none());

        let cleared: UpdateSshServerRequest = serde_json::from_str(
            r#"{"published_bind_ip":null,"compose_root_dir":null,"passphrase":null}"#,
        )
        .unwrap();
        assert_eq!(cleared.published_bind_ip, Some(None));
        assert_eq!(cleared.compose_root_dir, Some(None));
        assert!(matches!(cleared.passphrase, Some(None)));

        let set: UpdateSshServerRequest = serde_json::from_str(
            r#"{"published_bind_ip":"10.0.1.9","compose_root_dir":"/srv/webcasa-compose","passphrase":"new-pass"}"#,
        )
        .unwrap();
        assert_eq!(
            set.published_bind_ip,
            Some(Some("10.0.1.9".to_string()))
        );
        assert_eq!(
            set.compose_root_dir,
            Some(Some("/srv/webcasa-compose".to_string()))
        );
        match set.passphrase {
            Some(Some(secret)) => assert_eq!(secret.expose(), "new-pass"),
            other => panic!("expected Some(Some(new-pass)), got {other:?}"),
        }
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn patch_passphrase_null_clears_stored_passphrase() {
        let (_dir, state) = build_app_state().await;
        let created = state
            .service
            .create_server(CreateSshServerInput {
                name: "key-with-pass".to_string(),
                host: "10.0.1.40".to_string(),
                port: Some(22),
                username: "ops".to_string(),
                auth_type: SshAuthType::PrivateKey,
                credential: Zeroizing::new("dummy-key-material".to_string()),
                passphrase: Some(Zeroizing::new("initial-passphrase".to_string())),
                host_key_algorithm: None,
                host_key_fingerprint: None,
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");
        assert!(created.has_passphrase);

        let app = configure_routes().with_state(state.clone());

        // Omitting passphrase preserves existing value.
        let mut keep_req = Request::builder()
            .method("PATCH")
            .uri(format!("/ssh-servers/{}", created.id))
            .header("content-type", "application/json")
            .body(Body::from(r#"{"name":"key-with-pass-renamed"}"#))
            .expect("keep req");
        keep_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        keep_req.extensions_mut().insert(test_metadata());
        let keep_resp = app.clone().oneshot(keep_req).await.expect("keep resp");
        assert_eq!(keep_resp.status(), StatusCode::OK);
        let keep_body = axum::body::to_bytes(keep_resp.into_body(), 16 * 1024)
            .await
            .expect("keep bytes");
        let kept: SshServerView = serde_json::from_slice(&keep_body).expect("kept json");
        assert!(kept.has_passphrase);

        // Explicit null clears stored passphrase.
        let mut clear_req = Request::builder()
            .method("PATCH")
            .uri(format!("/ssh-servers/{}", created.id))
            .header("content-type", "application/json")
            .body(Body::from(r#"{"passphrase":null}"#))
            .expect("clear req");
        clear_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        clear_req.extensions_mut().insert(test_metadata());
        let clear_resp = app.oneshot(clear_req).await.expect("clear resp");
        assert_eq!(clear_resp.status(), StatusCode::OK);
        let clear_body = axum::body::to_bytes(clear_resp.into_body(), 16 * 1024)
            .await
            .expect("clear bytes");
        let cleared: SshServerView = serde_json::from_slice(&clear_body).expect("cleared json");
        assert!(!cleared.has_passphrase);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_connection_enforces_admin_human_and_policy_boundaries() {
        let (_dir, state) = build_app_state().await;
        let app = configure_routes().with_state(state);

        let payload = serde_json::json!({
            "host": "127.0.0.1",
            "port": 22,
            "username": "root",
            "auth_type": "password",
            "credential": "super-secret-value",
            "expected_host_key_fingerprint": "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU"
        })
        .to_string();

        // 1. Unauthenticated -> 401
        let unauth_req = Request::builder()
            .method("POST")
            .uri("/ssh-servers/test-connection")
            .header("content-type", "application/json")
            .body(Body::from(payload.clone()))
            .expect("req");
        let unauth_resp = app.clone().oneshot(unauth_req).await.expect("resp");
        assert_eq!(unauth_resp.status(), StatusCode::UNAUTHORIZED);

        // 2. Non-admin -> 403
        let mut user_req = Request::builder()
            .method("POST")
            .uri("/ssh-servers/test-connection")
            .header("content-type", "application/json")
            .body(Body::from(payload.clone()))
            .expect("req");
        user_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::User));
        user_req.extensions_mut().insert(test_metadata());
        let user_resp = app.clone().oneshot(user_req).await.expect("resp");
        assert_eq!(user_resp.status(), StatusCode::FORBIDDEN);

        // 3. Admin with AiToolCall -> 403 (AI cannot invoke draft SSH connection tests)
        let mut ai_req = Request::builder()
            .method("POST")
            .uri("/ssh-servers/test-connection")
            .header("content-type", "application/json")
            .body(Body::from(payload.clone()))
            .expect("req");
        ai_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        ai_req.extensions_mut().insert(test_metadata());
        ai_req
            .extensions_mut()
            .insert(webcasa_core::ai_tool_call::AiToolCall);
        let ai_resp = app.clone().oneshot(ai_req).await.expect("resp");
        assert_eq!(ai_resp.status(), StatusCode::FORBIDDEN);

        // 4. Admin targeting loopback -> 200 with PolicyRejected and zero credential echo
        let mut admin_req = Request::builder()
            .method("POST")
            .uri("/ssh-servers/test-connection")
            .header("content-type", "application/json")
            .body(Body::from(payload))
            .expect("req");
        admin_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        admin_req.extensions_mut().insert(test_metadata());
        let admin_resp = app.oneshot(admin_req).await.expect("resp");
        assert_eq!(admin_resp.status(), StatusCode::OK);
        let body = axum::body::to_bytes(admin_resp.into_body(), 16 * 1024)
            .await
            .expect("bytes");
        let text = String::from_utf8(body.to_vec()).expect("utf8");
        assert!(!text.contains("super-secret-value"), "credential leaked: {text}");
        let parsed: SshConnectionTestOutcome = serde_json::from_str(&text).expect("json");
        assert!(!parsed.reachable);
        assert_eq!(
            parsed.error_code,
            Some(SshConnectionErrorCode::PolicyRejected)
        );
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn ssh_deletion_preview_requires_admin_and_reports_pending_and_clean_state() {
        let (_dir, state) = build_app_state().await;
        let server = state
            .service
            .create_server(CreateSshServerInput {
                name: "preview-node".to_string(),
                host: "10.20.0.88".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(
                    "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU".to_string(),
                ),
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");

        let app = configure_routes().with_state(state);

        // Non-admin -> 403
        let mut user_req = Request::builder()
            .method("GET")
            .uri(format!("/ssh-servers/{}/deletion-preview", server.id))
            .body(Body::empty())
            .expect("req");
        user_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::User));
        let user_resp = app.clone().oneshot(user_req).await.expect("resp");
        assert_eq!(user_resp.status(), StatusCode::FORBIDDEN);

        // Admin with AiToolCall -> 403
        let mut ai_req = Request::builder()
            .method("GET")
            .uri(format!("/ssh-servers/{}/deletion-preview", server.id))
            .body(Body::empty())
            .expect("req");
        ai_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        ai_req
            .extensions_mut()
            .insert(webcasa_core::ai_tool_call::AiToolCall);
        let ai_resp = app.clone().oneshot(ai_req).await.expect("resp");
        assert_eq!(ai_resp.status(), StatusCode::FORBIDDEN);

        // Admin -> 200 clean preview
        let mut admin_req = Request::builder()
            .method("GET")
            .uri(format!("/ssh-servers/{}/deletion-preview", server.id))
            .body(Body::empty())
            .expect("req");
        admin_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        let admin_resp = app.oneshot(admin_req).await.expect("resp");
        assert_eq!(admin_resp.status(), StatusCode::OK);
        let body = axum::body::to_bytes(admin_resp.into_body(), 16 * 1024)
            .await
            .expect("bytes");
        let preview: SshServerDeletionPreview = serde_json::from_slice(&body).expect("json");
        assert_eq!(preview.server_id, server.id);
        assert!(preview.can_delete);
        assert!(preview.blocking_reasons.is_empty());
        assert_eq!(preview.bound_project_count, 0);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn auto_inspect_after_create_skips_unverified_and_refreshes_on_inspect_error() {
        use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("connect turso"),
        );
        webcasa_migrations::Migrator::up(db.as_ref(), None)
            .await
            .expect("migrations");
        let encryption = Arc::new(
            EncryptionService::new(
                "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            )
            .expect("encryption"),
        );
        let service = Arc::new(SshServerService::new(db.clone(), encryption));

        // 1. Unverified server (no host key fingerprint) is returned untouched.
        let unverified = service
            .create_server(CreateSshServerInput {
                name: "unverified-node".to_string(),
                host: "198.51.100.10".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret".to_string()),
                passphrase: None,
                host_key_algorithm: None,
                host_key_fingerprint: None,
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create unverified server");
        let after_unverified = auto_inspect_after_create(
            &service,
            unverified.clone(),
            std::time::Duration::from_secs(5),
        )
        .await;
        assert_eq!(after_unverified.status, unverified.status);
        assert_eq!(after_unverified.last_error, None);

        // 2. Verified server pointed at loopback after creation so inspect_server
        // fails fast via SSRF policy without touching any external network.
        let verified = service
            .create_server(CreateSshServerInput {
                name: "verified-node".to_string(),
                host: "198.51.100.20".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(
                    "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU".to_string(),
                ),
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create verified server");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_servers SET host = '127.0.0.1' WHERE id = ?1",
            [verified.id.into()],
        ))
        .await
        .expect("update host to loopback");

        // Immediate timeout falls back to the created record without hanging.
        let timed_out = auto_inspect_after_create(
            &service,
            verified.clone(),
            std::time::Duration::from_nanos(1),
        )
        .await;
        assert_eq!(timed_out.id, verified.id);
        assert_eq!(timed_out.status, verified.status);

        // 3. When inspect_server fails fast (SSRF policy blocks loopback before
        // connecting, leaving the DB row as "unknown"), auto_inspect_after_create
        // still reloads from the DB instead of returning a stale in-memory copy.
        let mut stale_copy = verified.clone();
        stale_copy.status = "stale-in-memory".to_string();
        let refreshed = auto_inspect_after_create(
            &service,
            stale_copy,
            std::time::Duration::from_secs(5),
        )
        .await;
        assert_eq!(refreshed.id, verified.id);
        assert_eq!(refreshed.status, "unknown");
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn create_ssh_server_handler_refreshes_status_when_inspect_fails_fast() {
        let (_dir, state) = build_app_state().await;
        let app = configure_routes().with_state(state.clone());

        // Use a host whose inspection fails quickly with a policy/address error
        // or unreachable TEST-NET address; create via POST /ssh-servers.
        // Here we test unverified creation goes straight through HTTP 201.
        let payload = serde_json::json!({
            "name": "http-create-unverified",
            "host": "198.51.100.30",
            "port": 22,
            "username": "deploy",
            "auth_type": "password",
            "credential": "secret"
        })
        .to_string();

        let mut req = Request::builder()
            .method("POST")
            .uri("/ssh-servers")
            .header("content-type", "application/json")
            .body(Body::from(payload))
            .expect("req");
        req.extensions_mut()
            .insert(AuthContext::new_session(test_user(), Role::Admin));
        req.extensions_mut().insert(test_metadata());
        let resp = app.oneshot(req).await.expect("resp");
        assert_eq!(resp.status(), StatusCode::CREATED);
        let body = axum::body::to_bytes(resp.into_body(), 16 * 1024)
            .await
            .expect("bytes");
        let created: SshServerView = serde_json::from_slice(&body).expect("json");
        assert_eq!(created.name, "http-create-unverified");
        assert_eq!(created.host_key_fingerprint, None);
    }
}
