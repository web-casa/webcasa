// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers for DBaaS Phase 3A:
//! - Management endpoints (authenticated, RBAC + audit logged):
//!   - `GET  /external-services/{id}/api-gateway`
//!   - `PUT  /external-services/{id}/api-gateway`
//!   - `POST /external-services/{id}/api-gateway/postgrest/tokens`
//!   - `POST /external-services/{id}/api-gateway/http-sql/token`
//! - Public data-plane endpoints (mounted via `configure_public_routes`,
//!   ADR-051, enforced by gateway JWT / constant-time bearer token + CIDR):
//!   - `ANY  /public/dbaas/{id}/rest`
//!   - `ANY  /public/dbaas/{id}/rest/{*path}`
//!   - `POST /public/dbaas/{id}/sql`

use std::net::IpAddr;
use std::sync::Arc;

use axum::{
    body::Bytes,
    extract::{DefaultBodyLimit, Extension, Path, RawQuery, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{any, get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use tracing::error;
use utoipa::{OpenApi, ToSchema};
use webcasa_auth::{permission_guard, Permission, RequireAuth, Role};
use webcasa_core::error_builder::ErrorBuilder;
use webcasa_core::problemdetails::Problem;
use webcasa_core::{AuditContext, AuditOperation, RequestMetadata};

use crate::api_gateway::http_sql::{
    HttpSqlMode, HttpSqlQueryResult, HttpSqlRequest, HttpSqlResponse, HttpSqlStatementInput,
    HTTP_SQL_MAX_BODY_BYTES,
};
use crate::api_gateway::postgrest::POSTGREST_MAX_REQ_BYTES;
use crate::api_gateway::{
    ApiGatewayError, ApiGatewayStatus, DbaasApiGatewayService, MintedHttpSqlToken,
    MintedPostgrestTokens, UpdateApiGatewayInput,
};
use crate::handlers::types::AppState;

/// Axum state for authenticated DBaaS Phase 3A management routes.
#[derive(Clone)]
pub struct DbaasPhase3State {
    pub app: Arc<AppState>,
    pub api_gateway: Arc<DbaasApiGatewayService>,
}

/// Axum state for public DBaaS Phase 3A data-plane routes.
#[derive(Clone)]
pub struct DbaasPhase3PublicState {
    pub api_gateway: Arc<DbaasApiGatewayService>,
}

// ---------------------------------------------------------------------------
// Audit Operations (never include plaintext secrets or SQL parameters)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
struct ApiGatewayUpdatedAudit {
    context: AuditContext,
    service_id: i32,
    postgrest_enabled: bool,
    postgrest_allow_unauthenticated: bool,
    cors_origins_count: usize,
    http_sql_enabled: bool,
    http_sql_mode: String,
    allowed_cidrs_count: usize,
}

impl AuditOperation for ApiGatewayUpdatedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_API_GATEWAY_UPDATED".to_string()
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
struct ApiGatewayTokenMintedAudit {
    context: AuditContext,
    service_id: i32,
    kind: String,
    rotated_secret: bool,
    included_service_role: bool,
}

impl AuditOperation for ApiGatewayTokenMintedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_API_GATEWAY_TOKEN_MINTED".to_string()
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
// Request DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Default, Deserialize, ToSchema)]
pub struct MintPostgrestTokensRequest {
    /// Rotate the underlying HS256 JWT signing secret (invalidates all old tokens).
    #[serde(default)]
    pub rotate_secret: bool,
    /// Also mint a `wc_service_role` (`BYPASSRLS`) token for server-side callers
    /// (requires Admin role).
    #[serde(default)]
    pub include_service_role: bool,
    /// Token lifetime in days (1..=90, default 7).
    #[serde(default)]
    pub ttl_days: Option<i64>,
}

// ---------------------------------------------------------------------------
// Exhaustive Error Mapping
// ---------------------------------------------------------------------------

impl From<ApiGatewayError> for Problem {
    fn from(err: ApiGatewayError) -> Self {
        match err {
            ApiGatewayError::ServiceNotFound { .. } => ErrorBuilder::new(StatusCode::NOT_FOUND)
                .title("Service Not Found")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::Unsupported { .. } | ApiGatewayError::Validation(_) => {
                ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .title("Invalid API Gateway Request")
                    .detail(err.to_string())
                    .build()
            }
            ApiGatewayError::Unauthorized(_) => ErrorBuilder::new(StatusCode::UNAUTHORIZED)
                .title("Unauthorized")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::Forbidden(_) => ErrorBuilder::new(StatusCode::FORBIDDEN)
                .title("Forbidden")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::Disabled { .. } => ErrorBuilder::new(StatusCode::SERVICE_UNAVAILABLE)
                .title("API Gateway Disabled")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::RateLimited { .. } => {
                ErrorBuilder::new(StatusCode::TOO_MANY_REQUESTS)
                    .title("Rate Limit Exceeded")
                    .detail(err.to_string())
                    .build()
            }
            ApiGatewayError::Timeout { .. } => ErrorBuilder::new(StatusCode::GATEWAY_TIMEOUT)
                .title("API Gateway Timeout")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::Upstream { .. } => ErrorBuilder::new(StatusCode::BAD_GATEWAY)
                .title("API Gateway Upstream Error")
                .detail(err.to_string())
                .build(),
            ApiGatewayError::Database { service_id, source } => {
                error!(service_id, error = %source, "API gateway database error");
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .title("Internal Server Error")
                    .detail("Failed to load or persist API gateway configuration.")
                    .build()
            }
        }
    }
}

fn build_audit_context(auth: &RequireAuth, metadata: &RequestMetadata) -> AuditContext {
    AuditContext {
        user_id: auth.0.user_id(),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
    }
}

fn extract_client_ip(metadata: Option<&RequestMetadata>) -> Option<IpAddr> {
    metadata.and_then(|m| m.ip_address.parse::<IpAddr>().ok())
}

// ---------------------------------------------------------------------------
// Authenticated Management Handlers
// ---------------------------------------------------------------------------

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/api-gateway",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "API gateway status (PostgREST & Edge HTTP SQL)", body = ApiGatewayStatus),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_service_api_gateway(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3State>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesRead,
    )
    .await?;
    let status = state.api_gateway.get_status(id).await?;
    Ok((StatusCode::OK, Json(status)))
}

#[utoipa::path(
    tag = "External Services",
    put,
    path = "/external-services/{id}/api-gateway",
    params(("id" = i32, Path, description = "External service ID")),
    request_body = UpdateApiGatewayInput,
    responses(
        (status = 200, description = "Updated API gateway configuration", body = ApiGatewayStatus),
        (status = 400, description = "Invalid configuration or unsupported service"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn update_service_api_gateway(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3State>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
    Json(input): Json<UpdateApiGatewayInput>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let is_admin = auth.effective_role == Role::Admin;
    let status = state.api_gateway.update_config(id, input, is_admin).await?;

    let audit = ApiGatewayUpdatedAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        postgrest_enabled: status.postgrest_enabled,
        postgrest_allow_unauthenticated: status.postgrest_allow_unauthenticated,
        cors_origins_count: status.cors_allowed_origins.len(),
        http_sql_enabled: status.http_sql_enabled,
        http_sql_mode: status.http_sql_mode.clone(),
        allowed_cidrs_count: status.allowed_cidrs.len(),
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing API gateway update audit log");
    }

    Ok((StatusCode::OK, Json(status)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/api-gateway/postgrest/tokens",
    params(("id" = i32, Path, description = "External service ID")),
    request_body = MintPostgrestTokensRequest,
    responses(
        (status = 200, description = "One-time minted PostgREST JWTs (Cache-Control: no-store)", body = MintedPostgrestTokens),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 503, description = "PostgREST disabled")
    ),
    security(("bearer_auth" = []))
)]
pub async fn mint_postgrest_tokens(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3State>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
    Json(req): Json<MintPostgrestTokensRequest>,
) -> Result<Response, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    if req.include_service_role && auth.effective_role != Role::Admin {
        return Err(ErrorBuilder::new(StatusCode::FORBIDDEN)
            .title("Admin Role Required")
            .detail("Minting a BYPASSRLS service_role JWT requires an Administrator role.")
            .build());
    }

    let minted = state
        .api_gateway
        .mint_postgrest_tokens(id, req.rotate_secret, req.include_service_role, req.ttl_days)
        .await?;

    let audit = ApiGatewayTokenMintedAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        kind: "postgrest_jwt".to_string(),
        rotated_secret: req.rotate_secret,
        included_service_role: req.include_service_role,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing PostgREST token mint audit log");
    }

    let mut resp = (StatusCode::OK, Json(minted)).into_response();
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store"),
    );
    Ok(resp)
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/api-gateway/http-sql/token",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "One-time minted Edge HTTP SQL bearer token (Cache-Control: no-store)", body = MintedHttpSqlToken),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 503, description = "Edge HTTP SQL disabled")
    ),
    security(("bearer_auth" = []))
)]
pub async fn mint_http_sql_token(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3State>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
) -> Result<Response, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let is_admin = auth.effective_role == Role::Admin;
    let minted = state.api_gateway.mint_http_sql_token(id, is_admin).await?;

    let audit = ApiGatewayTokenMintedAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        kind: "http_sql_bearer".to_string(),
        rotated_secret: true,
        included_service_role: false,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing HTTP SQL token mint audit log");
    }

    let mut resp = (StatusCode::OK, Json(minted)).into_response();
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store"),
    );
    Ok(resp)
}

// ---------------------------------------------------------------------------
// Public Data-Plane Handlers (ADR-051 `configure_public_routes`)
// ---------------------------------------------------------------------------

async fn proxy_postgrest_root(
    State(state): State<Arc<DbaasPhase3PublicState>>,
    metadata: Option<Extension<RequestMetadata>>,
    Path(id): Path<i32>,
    RawQuery(query): RawQuery,
    method: Method,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Response, Problem> {
    proxy_postgrest_inner(
        state,
        metadata,
        id,
        "",
        query.as_deref(),
        method,
        &headers,
        body,
    )
    .await
}

async fn proxy_postgrest_subpath(
    State(state): State<Arc<DbaasPhase3PublicState>>,
    metadata: Option<Extension<RequestMetadata>>,
    Path((id, subpath)): Path<(i32, String)>,
    RawQuery(query): RawQuery,
    method: Method,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Response, Problem> {
    proxy_postgrest_inner(
        state,
        metadata,
        id,
        &subpath,
        query.as_deref(),
        method,
        &headers,
        body,
    )
    .await
}

#[allow(
    clippy::too_many_arguments,
    reason = "Axum public reverse-proxy handler unpacks state, metadata, path, query, method, headers, and body"
)]
async fn proxy_postgrest_inner(
    state: Arc<DbaasPhase3PublicState>,
    metadata: Option<Extension<RequestMetadata>>,
    id: i32,
    subpath: &str,
    query: Option<&str>,
    method: Method,
    headers: &HeaderMap,
    body: Bytes,
) -> Result<Response, Problem> {
    let client_ip = extract_client_ip(metadata.as_ref().map(|e| &e.0));
    let proxied = state
        .api_gateway
        .proxy_postgrest_request(id, method, subpath, query, headers, body, client_ip)
        .await?;

    let mut resp = (proxied.status, proxied.body).into_response();
    let out_headers = resp.headers_mut();
    for (k, v) in proxied.headers {
        if matches!(
            k,
            header::CONTENT_TYPE | header::CONTENT_RANGE | header::LOCATION | header::ETAG
        ) {
            out_headers.insert(k, v);
        } else {
            out_headers.append(k, v);
        }
    }
    out_headers.append(header::VARY, HeaderValue::from_static("Origin"));
    if let Some(origin) = proxied.matched_cors_origin {
        if let Ok(origin_val) = HeaderValue::from_str(&origin) {
            out_headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin_val);
            out_headers.insert(
                header::ACCESS_CONTROL_ALLOW_METHODS,
                HeaderValue::from_static("GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS"),
            );
            out_headers.insert(
                header::ACCESS_CONTROL_ALLOW_HEADERS,
                HeaderValue::from_static(
                    "Authorization, Content-Type, Accept, Prefer, Range, Range-Unit, Accept-Profile, Content-Profile, If-Match, If-None-Match",
                ),
            );
            out_headers.insert(
                header::ACCESS_CONTROL_EXPOSE_HEADERS,
                HeaderValue::from_static("Content-Range, Preference-Applied, Location"),
            );
            out_headers.insert(
                header::ACCESS_CONTROL_MAX_AGE,
                HeaderValue::from_static("600"),
            );
        }
    }
    Ok(resp)
}

async fn execute_http_sql_public(
    State(state): State<Arc<DbaasPhase3PublicState>>,
    metadata: Option<Extension<RequestMetadata>>,
    Path(id): Path<i32>,
    headers: HeaderMap,
    Json(req): Json<HttpSqlRequest>,
) -> Result<impl IntoResponse, Problem> {
    let client_ip = extract_client_ip(metadata.as_ref().map(|e| &e.0));
    let result = state
        .api_gateway
        .execute_http_sql_request(id, &headers, &req, client_ip)
        .await?;
    Ok((StatusCode::OK, Json(result)))
}

// ---------------------------------------------------------------------------
// Routers & OpenAPI
// ---------------------------------------------------------------------------

pub fn configure_routes() -> Router<Arc<DbaasPhase3State>> {
    Router::new()
        .route(
            "/external-services/{id}/api-gateway",
            get(get_service_api_gateway).put(update_service_api_gateway),
        )
        .route(
            "/external-services/{id}/api-gateway/postgrest/tokens",
            post(mint_postgrest_tokens),
        )
        .route(
            "/external-services/{id}/api-gateway/http-sql/token",
            post(mint_http_sql_token),
        )
}

pub fn configure_public_routes() -> Router<Arc<DbaasPhase3PublicState>> {
    let rest_routes = Router::new()
        .route("/public/dbaas/{id}/rest", any(proxy_postgrest_root))
        .route(
            "/public/dbaas/{id}/rest/{*path}",
            any(proxy_postgrest_subpath),
        )
        .layer(DefaultBodyLimit::max(POSTGREST_MAX_REQ_BYTES));

    let sql_routes = Router::new()
        .route("/public/dbaas/{id}/sql", post(execute_http_sql_public))
        .layer(DefaultBodyLimit::max(HTTP_SQL_MAX_BODY_BYTES));

    rest_routes.merge(sql_routes)
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_service_api_gateway,
        update_service_api_gateway,
        mint_postgrest_tokens,
        mint_http_sql_token,
    ),
    components(schemas(
        ApiGatewayStatus,
        UpdateApiGatewayInput,
        MintPostgrestTokensRequest,
        MintedPostgrestTokens,
        MintedHttpSqlToken,
        HttpSqlMode,
        HttpSqlRequest,
        HttpSqlStatementInput,
        HttpSqlQueryResult,
        HttpSqlResponse,
    ))
)]
pub struct DbaasPhase3ApiDoc;
