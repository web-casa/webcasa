// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers for DBaaS Phase 2:
//! - Database Branching & TTL (`GET/POST /external-services/{id}/branches`,
//!   `POST /external-services/{id}/branch/extend`, `.../branch/promote`)
//! - Engine-enforced read-only SQL & Schema overview for AI/MCP
//!   (`POST /external-services/{id}/readonly-query`, `GET .../schema-overview`)
//! - Custom database hostname DNS-Only binding
//!   (`POST/DELETE /external-services/{id}/public-endpoint/dns`)

use std::net::IpAddr;
use std::sync::Arc;

use axum::{
    extract::{Extension, Path, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tracing::{error, info};
use utoipa::{OpenApi, ToSchema};
use webcasa_auth::{permission_guard, Permission, RequireAuth};
use webcasa_core::error_builder::ErrorBuilder;
use webcasa_core::problemdetails::Problem;
use webcasa_core::{AuditContext, AuditOperation, RequestMetadata};

use crate::branch_service::{
    BranchError, BranchOverview, BranchSummary, CloneMode, CreateBranchInput, DatabaseBranchService,
};
use crate::handlers::public_endpoint_handlers::{
    resolve_fallback_host, snapshot_to_response, validate_host_override,
    PublicEndpointStatusResponse,
};
use crate::handlers::types::AppState;
use crate::public_gateway::PublicDatabaseGateway;
use crate::readonly_query_service::{
    ReadonlyQueryError, ReadonlyQueryResult, ReadonlyQueryService, SchemaColumnInfo,
    SchemaOverview, SchemaTableInfo,
};

/// Axum state shared by DBaaS Phase 2 routes.
#[derive(Clone)]
pub struct DbaasPhase2State {
    pub app: Arc<AppState>,
    pub branches: Arc<DatabaseBranchService>,
    pub readonly_query: Arc<ReadonlyQueryService>,
    pub gateway: Arc<PublicDatabaseGateway>,
}

// ---------------------------------------------------------------------------
// Audit Events
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
struct DatabaseBranchCreatedAudit {
    context: AuditContext,
    parent_service_id: i32,
    child_service_id: i32,
    branch_name: String,
    clone_mode: String,
    expires_at: Option<DateTime<Utc>>,
}

impl AuditOperation for DatabaseBranchCreatedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_BRANCH_CREATED".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

#[derive(Debug, Clone, Serialize)]
struct DatabaseBranchLifecycleAudit {
    context: AuditContext,
    service_id: i32,
    action: String,
    expires_at: Option<DateTime<Utc>>,
}

impl AuditOperation for DatabaseBranchLifecycleAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_BRANCH_UPDATED".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

#[derive(Debug, Clone, Serialize)]
struct ReadonlyQueryExecutedAudit {
    context: AuditContext,
    service_id: i32,
    service_type: String,
    row_count: usize,
    duration_ms: u64,
    truncated: bool,
}

impl AuditOperation for ReadonlyQueryExecutedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_READONLY_QUERY".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

#[derive(Debug, Clone, Serialize)]
struct PublicEndpointDnsAudit {
    context: AuditContext,
    service_id: i32,
    service_name: String,
    action: String,
    hostname: Option<String>,
    target_ip: Option<String>,
}

impl AuditOperation for PublicEndpointDnsAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_PUBLIC_DNS_UPDATED".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct BranchSummaryResponse {
    pub service_id: i32,
    pub service_name: String,
    pub service_type: String,
    pub service_status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent_service_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent_service_name: Option<String>,
    pub branch_name: String,
    pub clone_mode: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[schema(value_type = Option<String>, format = DateTime)]
    pub expires_at: Option<DateTime<Utc>>,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: DateTime<Utc>,
}

impl From<BranchSummary> for BranchSummaryResponse {
    fn from(s: BranchSummary) -> Self {
        Self {
            service_id: s.service_id,
            service_name: s.service_name,
            service_type: s.service_type,
            service_status: s.service_status,
            parent_service_id: s.parent_service_id,
            parent_service_name: s.parent_service_name,
            branch_name: s.branch_name,
            clone_mode: s.clone_mode,
            status: s.status,
            expires_at: s.expires_at,
            created_at: s.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct BranchOverviewResponse {
    pub service_id: i32,
    pub service_type: String,
    pub supported: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unsupported_reason: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_branch: Option<BranchSummaryResponse>,
    pub child_branches: Vec<BranchSummaryResponse>,
}

impl From<BranchOverview> for BranchOverviewResponse {
    fn from(o: BranchOverview) -> Self {
        Self {
            service_id: o.service_id,
            service_type: o.service_type,
            supported: o.supported,
            unsupported_reason: o.unsupported_reason,
            current_branch: o.current_branch.map(Into::into),
            child_branches: o.child_branches.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct CreateBranchRequest {
    /// Short branch slug (e.g. `pr-42`, `staging`, `ai-test`).
    pub branch_name: String,
    /// `"full"` (default, schema + data) or `"schema_only"`.
    #[serde(default)]
    pub clone_mode: Option<String>,
    /// Optional TTL in minutes (15..=43200). Omit or null for a permanent branch.
    #[serde(default)]
    pub ttl_minutes: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct ExtendBranchTtlRequest {
    /// Minutes to add to the branch expiration (15..=43200).
    pub add_minutes: i64,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct ReadonlyQueryRequest {
    /// Single SQL statement executed strictly inside a database-enforced READ ONLY transaction.
    pub sql: String,
    /// Optional row cap (1..=200, default 200).
    #[serde(default)]
    pub limit_rows: Option<usize>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct BindCustomDnsRequest {
    /// Custom FQDN under an active managed DNS zone (e.g. `pg-prod.example.com`).
    pub hostname: String,
    /// Public IPv4 or IPv6 address of this server for the DNS-Only A/AAAA record.
    pub target_ip: String,
}

// ---------------------------------------------------------------------------
// Error Mapping (exhaustive, no catch-all)
// ---------------------------------------------------------------------------

impl From<BranchError> for Problem {
    fn from(err: BranchError) -> Self {
        match err {
            BranchError::ServiceNotFound { .. } | BranchError::NotABranch { .. } => {
                ErrorBuilder::new(StatusCode::NOT_FOUND)
                    .title("Database Branch Not Found")
                    .detail(err.to_string())
                    .build()
            }
            BranchError::Unsupported { .. } | BranchError::Validation { .. } => {
                ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .title("Invalid Branch Request")
                    .detail(err.to_string())
                    .build()
            }
            BranchError::Conflict { .. } => ErrorBuilder::new(StatusCode::CONFLICT)
                .title("Database Branch Conflict")
                .detail(err.to_string())
                .build(),
            BranchError::ConcurrencyLimit { .. } => {
                ErrorBuilder::new(StatusCode::TOO_MANY_REQUESTS)
                    .title("Branch Clone Limit Reached")
                    .detail(err.to_string())
                    .build()
            }
            BranchError::CloneTimeout { .. } => ErrorBuilder::new(StatusCode::GATEWAY_TIMEOUT)
                .title("Branch Clone Timed Out")
                .detail(err.to_string())
                .build(),
            BranchError::CloneFailed { .. }
            | BranchError::ServiceManager { .. }
            | BranchError::Database { .. } => ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                .title("Database Branch Error")
                .detail(err.to_string())
                .build(),
        }
    }
}

impl From<ReadonlyQueryError> for Problem {
    fn from(err: ReadonlyQueryError) -> Self {
        match err {
            ReadonlyQueryError::ServiceNotFound { .. } => ErrorBuilder::new(StatusCode::NOT_FOUND)
                .title("Service Not Found")
                .detail(err.to_string())
                .build(),
            ReadonlyQueryError::Unsupported { .. } | ReadonlyQueryError::Validation { .. } => {
                ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .title("Invalid Read-Only Query")
                    .detail(err.to_string())
                    .build()
            }
            ReadonlyQueryError::Timeout { .. } => ErrorBuilder::new(StatusCode::GATEWAY_TIMEOUT)
                .title("Read-Only Query Timed Out")
                .detail(err.to_string())
                .build(),
            ReadonlyQueryError::EngineError { .. } => ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .title("Database Engine Rejected Query")
                .detail(err.to_string())
                .build(),
            ReadonlyQueryError::Database { .. } => {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .title("Metadata Error")
                    .detail(err.to_string())
                    .build()
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/branches",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Branch lineage and child branches", body = BranchOverviewResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_service_branches(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    super::metrics_handlers::assert_service_owned_by_caller(id, &auth, &state.app).await?;

    let overview = state.branches.get_overview(id).await?;
    Ok(Json(BranchOverviewResponse::from(overview)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/branches",
    params(("id" = i32, Path, description = "Parent external service ID")),
    request_body = CreateBranchRequest,
    responses(
        (status = 201, description = "Isolated database branch created and cloned", body = BranchSummaryResponse),
        (status = 400, description = "Validation or eligibility error"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Parent service not found"),
        (status = 429, description = "Too many concurrent branch clones")
    ),
    security(("bearer_auth" = []))
)]
pub async fn create_service_branch(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<CreateBranchRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesCreate);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let clone_mode = CloneMode::parse(req.clone_mode.as_deref().unwrap_or("full"))?;
    let summary = state
        .branches
        .create_branch(CreateBranchInput {
            parent_service_id: id,
            branch_name: req.branch_name,
            clone_mode,
            ttl_minutes: req.ttl_minutes,
            created_by_user_id: auth.user_id(),
        })
        .await?;

    let audit = DatabaseBranchCreatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        parent_service_id: id,
        child_service_id: summary.service_id,
        branch_name: summary.branch_name.clone(),
        clone_mode: summary.clone_mode.clone(),
        expires_at: summary.expires_at,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing branch creation audit log");
    }

    Ok((StatusCode::CREATED, Json(BranchSummaryResponse::from(summary))))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/branch/extend",
    params(("id" = i32, Path, description = "Branch external service ID")),
    request_body = ExtendBranchTtlRequest,
    responses(
        (status = 200, description = "Branch TTL extended", body = BranchSummaryResponse),
        (status = 400, description = "Invalid TTL"),
        (status = 404, description = "Branch not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn extend_service_branch_ttl(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<ExtendBranchTtlRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let summary = state.branches.extend_ttl(id, req.add_minutes).await?;
    let audit = DatabaseBranchLifecycleAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        action: format!("extend_ttl_+{}m", req.add_minutes),
        expires_at: summary.expires_at,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing branch extend audit log");
    }
    Ok(Json(BranchSummaryResponse::from(summary)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/branch/promote",
    params(("id" = i32, Path, description = "Branch external service ID")),
    responses(
        (status = 200, description = "Temporary branch promoted to permanent database", body = BranchSummaryResponse),
        (status = 404, description = "Branch not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn promote_service_branch(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let summary = state.branches.promote_branch(id).await?;
    let audit = DatabaseBranchLifecycleAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        action: "promote_permanent".to_string(),
        expires_at: None,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing branch promote audit log");
    }
    Ok(Json(BranchSummaryResponse::from(summary)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/readonly-query",
    params(("id" = i32, Path, description = "External service ID")),
    request_body = ReadonlyQueryRequest,
    responses(
        (status = 200, description = "Engine-enforced read-only query results (max 200 rows, 5s timeout)", body = ReadonlyQueryResult),
        (status = 400, description = "Query rejected by validation or engine READ ONLY transaction"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn execute_readonly_query(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<ReadonlyQueryRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    super::metrics_handlers::assert_service_owned_by_caller(id, &auth, &state.app).await?;

    let result = state
        .readonly_query
        .execute_readonly_query(id, &req.sql, req.limit_rows)
        .await?;

    let audit = ReadonlyQueryExecutedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_type: result.service_type.clone(),
        row_count: result.row_count,
        duration_ms: result.duration_ms,
        truncated: result.truncated,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing readonly query audit log");
    }

    Ok(Json(result))
}

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/schema-overview",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Read-only schema overview (tables and columns) for AI/MCP", body = SchemaOverview),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_service_schema_overview(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    super::metrics_handlers::assert_service_owned_by_caller(id, &auth, &state.app).await?;

    let overview = state.readonly_query.get_schema_overview(id).await?;
    Ok(Json(overview))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/public-endpoint/dns",
    params(("id" = i32, Path, description = "External service ID")),
    request_body = BindCustomDnsRequest,
    responses(
        (status = 200, description = "DNS-Only A/AAAA record provisioned and SAN updated", body = PublicEndpointStatusResponse),
        (status = 400, description = "Invalid hostname/IP or unmanaged DNS zone"),
        (status = 403, description = "Instance administrator required")
    ),
    security(("bearer_auth" = []))
)]
pub async fn bind_public_endpoint_dns(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<BindCustomDnsRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    if !auth.is_instance_admin() {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://temps.sh/probs/insufficient-permissions")
            .title("Instance Administrator Required")
            .detail("Binding custom managed DNS records for public database endpoints requires an instance administrator.")
            .build());
    }

    let hostname = validate_host_override(Some(&req.hostname))?.ok_or_else(|| {
        ErrorBuilder::new(StatusCode::BAD_REQUEST)
            .title("Invalid Hostname")
            .detail("hostname is required")
            .build()
    })?;
    let target_ip: IpAddr = req.target_ip.trim().parse().map_err(|_| {
        ErrorBuilder::new(StatusCode::BAD_REQUEST)
            .title("Invalid Target IP")
            .detail(format!(
                "target_ip '{}' must be a valid IPv4 or IPv6 address.",
                req.target_ip
            ))
            .build()
    })?;

    let (service_name, snap) = state
        .gateway
        .bind_custom_dns_hostname(id, &hostname, target_ip)
        .await?;

    info!(service_id = id, %hostname, %target_ip, "Bound managed DNS-Only record for public DB endpoint");
    let audit = PublicEndpointDnsAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_name,
        action: "bind".to_string(),
        hostname: Some(hostname),
        target_ip: Some(target_ip.to_string()),
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing public DB DNS bind audit log");
    }

    let fallback_host = resolve_fallback_host(&state.app).await;
    Ok(Json(snapshot_to_response(snap, &fallback_host)))
}

#[utoipa::path(
    tag = "External Services",
    delete,
    path = "/external-services/{id}/public-endpoint/dns",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Managed DNS-Only record removed", body = PublicEndpointStatusResponse),
        (status = 403, description = "Instance administrator required")
    ),
    security(("bearer_auth" = []))
)]
pub async fn unbind_public_endpoint_dns(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase2State>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    if !auth.is_instance_admin() {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://temps.sh/probs/insufficient-permissions")
            .title("Instance Administrator Required")
            .detail("Removing managed DNS records for public database endpoints requires an instance administrator.")
            .build());
    }

    let (service_name, removed_host, snap) = state.gateway.unbind_custom_dns_hostname(id).await?;
    let audit = PublicEndpointDnsAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_name,
        action: "unbind".to_string(),
        hostname: removed_host,
        target_ip: None,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing public DB DNS unbind audit log");
    }

    let fallback_host = resolve_fallback_host(&state.app).await;
    Ok(Json(snapshot_to_response(snap, &fallback_host)))
}

pub fn configure_routes() -> Router<Arc<DbaasPhase2State>> {
    Router::new()
        .route(
            "/external-services/{id}/branches",
            get(get_service_branches).post(create_service_branch),
        )
        .route(
            "/external-services/{id}/branch/extend",
            post(extend_service_branch_ttl),
        )
        .route(
            "/external-services/{id}/branch/promote",
            post(promote_service_branch),
        )
        .route(
            "/external-services/{id}/readonly-query",
            post(execute_readonly_query),
        )
        .route(
            "/external-services/{id}/schema-overview",
            get(get_service_schema_overview),
        )
        .route(
            "/external-services/{id}/public-endpoint/dns",
            post(bind_public_endpoint_dns).delete(unbind_public_endpoint_dns),
        )
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_service_branches,
        create_service_branch,
        extend_service_branch_ttl,
        promote_service_branch,
        execute_readonly_query,
        get_service_schema_overview,
        bind_public_endpoint_dns,
        unbind_public_endpoint_dns,
    ),
    components(schemas(
        BranchSummaryResponse,
        BranchOverviewResponse,
        CreateBranchRequest,
        ExtendBranchTtlRequest,
        ReadonlyQueryRequest,
        ReadonlyQueryResult,
        SchemaOverview,
        SchemaTableInfo,
        SchemaColumnInfo,
        BindCustomDnsRequest,
    ))
)]
pub struct DbaasPhase2ApiDoc;
