// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers for controlled public TLS database endpoints (DBaaS Phase 1A).
//!
//! Strictly follows the three-layer architecture: handlers perform auth,
//! permission & project-scope checks, DTO validation, audit logging, and
//! delegate all persistence and runtime coordination to [`PublicDatabaseGateway`].

use std::net::IpAddr;
use std::sync::Arc;

use axum::{
    extract::{Extension, Path, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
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

use crate::handlers::types::AppState;
use crate::public_gateway::{
    PublicDatabaseGateway, PublicEndpointSnapshot, PublicGatewayError, UpdatePublicEndpointInput,
};

/// Axum state for public endpoint routes.
#[derive(Clone)]
pub struct PublicEndpointState {
    pub app: Arc<AppState>,
    pub gateway: Arc<PublicDatabaseGateway>,
}

#[derive(Debug, Clone, Serialize)]
struct ExternalServicePublicEndpointUpdatedAudit {
    context: AuditContext,
    service_id: i32,
    service_name: String,
    previous_enabled: bool,
    new_enabled: bool,
    direct_port: Option<i32>,
    pooled_enabled: bool,
    pooled_port: Option<i32>,
    pool_mode: String,
    default_pool_size: i32,
    allowed_cidrs: Vec<String>,
    max_client_connections: i32,
}

impl AuditOperation for ExternalServicePublicEndpointUpdatedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_PUBLIC_ENDPOINT_UPDATED".to_string()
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
struct ExternalServicePublicCredentialRotatedAudit {
    context: AuditContext,
    service_id: i32,
    service_name: String,
    role_name: String,
}

impl AuditOperation for ExternalServicePublicCredentialRotatedAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_PUBLIC_CREDENTIAL_ROTATED".to_string()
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
struct ExternalServiceExtensionEnabledAudit {
    context: AuditContext,
    service_id: i32,
    service_name: String,
    database_name: String,
    extension_name: String,
}

impl AuditOperation for ExternalServiceExtensionEnabledAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_EXTENSION_ENABLED".to_string()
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

/// Public endpoint status and masked connection templates.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct PublicEndpointStatusResponse {
    pub service_id: i32,
    pub service_type: String,
    pub supported: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unsupported_reason: Option<String>,
    pub enabled: bool,
    pub listening: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub host_override: Option<String>,
    pub effective_host: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub direct_port: Option<u16>,
    pub max_client_connections: i32,
    pub allowed_cidrs: Vec<String>,
    pub allows_all_ipv4: bool,
    pub allows_all_ipv6: bool,
    pub tls_mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub public_role_name: Option<String>,
    pub has_public_role_password: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub direct_url_template: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verified_url_template: Option<String>,
    pub pooled_supported: bool,
    pub pooled_enabled: bool,
    pub pooled_listening: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooled_port: Option<u16>,
    pub pooler_engine: String,
    pub pool_mode: String,
    pub default_pool_size: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooled_url_template: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooled_verified_url_template: Option<String>,
    pub pooled_active_connections: u64,
    pub pooled_rejected_connections: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cert_fingerprint_sha256: Option<String>,
    pub cert_subject_alt_names: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[schema(value_type = Option<String>, format = DateTime)]
    pub cert_not_after: Option<DateTime<Utc>>,
    pub active_connections: u64,
    pub rejected_connections: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_error: Option<String>,
    pub pgvector_image_ready: bool,
    pub dns_auto_manage_available: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub managed_dns_hostname: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub managed_dns_record_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub managed_dns_target_ip: Option<String>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct UpdatePublicEndpointRequest {
    pub enabled: bool,
    #[serde(default)]
    pub host_override: Option<String>,
    #[serde(default)]
    pub direct_port: Option<u16>,
    #[serde(default)]
    pub max_client_connections: Option<i32>,
    #[serde(default)]
    pub allowed_cidrs: Vec<String>,
    #[serde(default)]
    pub pooled_enabled: Option<bool>,
    #[serde(default)]
    pub pooled_port: Option<u16>,
    #[serde(default)]
    pub pool_mode: Option<String>,
    #[serde(default)]
    pub default_pool_size: Option<i32>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct PublicCredentialMintResponse {
    pub service_id: i32,
    pub role_name: String,
    pub password: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub direct_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verified_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooled_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooled_verified_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pooler_sync_warning: Option<String>,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct EnablePgvectorResponse {
    pub service_id: i32,
    pub enabled: bool,
    pub database: String,
    pub message: String,
}

impl From<PublicGatewayError> for Problem {
    fn from(err: PublicGatewayError) -> Self {
        match err {
            PublicGatewayError::ServiceNotFound { .. } => {
                ErrorBuilder::new(StatusCode::NOT_FOUND)
                    .title("Service Not Found")
                    .detail(err.to_string())
                    .build()
            }
            PublicGatewayError::AdminRequired { .. } => {
                ErrorBuilder::new(StatusCode::FORBIDDEN)
                    .type_("https://web.casa/probs/insufficient-permissions")
                    .title("Instance Administrator Required")
                    .detail(err.to_string())
                    .build()
            }
            PublicGatewayError::Unsupported { .. }
            | PublicGatewayError::Validation { .. }
            | PublicGatewayError::Protocol(_) => ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .title("Invalid Public Endpoint Request")
                .detail(err.to_string())
                .build(),
            PublicGatewayError::PortConflict { .. } | PublicGatewayError::NoFreePort => {
                ErrorBuilder::new(StatusCode::CONFLICT)
                    .title("Port Allocation Conflict")
                    .detail(err.to_string())
                    .build()
            }
            PublicGatewayError::UpstreamOperation { .. } => {
                ErrorBuilder::new(StatusCode::BAD_GATEWAY)
                    .title("Upstream Database Error")
                    .detail(err.to_string())
                    .build()
            }
            PublicGatewayError::Pooler(ref pe) => match pe {
                crate::public_gateway::pooler::PoolerError::InvalidPoolMode { .. }
                | crate::public_gateway::pooler::PoolerError::InvalidPoolSize { .. }
                | crate::public_gateway::pooler::PoolerError::InvalidConfig { .. } => {
                    ErrorBuilder::new(StatusCode::BAD_REQUEST)
                        .title("Invalid Pooler Configuration")
                        .detail(err.to_string())
                        .build()
                }
                crate::public_gateway::pooler::PoolerError::Docker { .. }
                | crate::public_gateway::pooler::PoolerError::StartupTimeout { .. } => {
                    ErrorBuilder::new(StatusCode::BAD_GATEWAY)
                        .title("Connection Pooler Error")
                        .detail(err.to_string())
                        .build()
                }
            },
            PublicGatewayError::BindFailed { .. }
            | PublicGatewayError::TlsCertificate { .. }
            | PublicGatewayError::Database { .. } => {
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .title("Public Gateway Error")
                    .detail(err.to_string())
                    .build()
            }
        }
    }
}

/// Strictly validate `host_override` as either a valid IPv4/IPv6 address or an
/// RFC 1123 DNS hostname (no wildcards `*`, schemes, ports, or control chars).
pub(crate) fn validate_host_override(raw: Option<&str>) -> Result<Option<String>, Problem> {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(None);
    };
    if let Ok(ip) = s.parse::<IpAddr>() {
        return Ok(Some(ip.to_string()));
    }
    let lowered = s.to_ascii_lowercase();
    let valid_dns = !lowered.is_empty()
        && lowered.len() <= 253
        && !lowered.starts_with('.')
        && !lowered.ends_with('.')
        && lowered.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        });
    if !valid_dns {
        return Err(ErrorBuilder::new(StatusCode::BAD_REQUEST)
            .title("Invalid Public Hostname")
            .detail(format!(
                "host_override '{s}' must be a valid RFC 1123 hostname (no wildcards or port) or IP address."
            ))
            .build());
    }
    Ok(Some(lowered))
}

pub(crate) async fn resolve_fallback_host(app: &AppState) -> String {
    if let Some(cfg_svc) = &app.config_service {
        if let Ok(settings) = cfg_svc.get_settings().await {
            if let Some(ext) = settings.external_url.as_deref() {
                if let Ok(url) = reqwest::Url::parse(ext) {
                    if let Some(host) = url.host_str() {
                        return host.to_string();
                    }
                }
            }
        }
    }
    "your-server-host".to_string()
}

fn format_host_for_uri(host: &str) -> String {
    if host.contains(':') && !host.starts_with('[') {
        format!("[{host}]")
    } else {
        host.to_string()
    }
}

fn build_masked_templates(
    service_type: &str,
    host: &str,
    port: Option<u16>,
    database: Option<&str>,
    role_name: Option<&str>,
) -> (Option<String>, Option<String>) {
    let Some(port) = port else {
        return (None, None);
    };
    let h = format_host_for_uri(host);
    match service_type {
        "postgres" => {
            let user = urlencoding::encode(role_name.unwrap_or("<PUBLIC_ROLE>"));
            let db = urlencoding::encode(database.unwrap_or("postgres"));
            let direct = format!("postgresql://{user}:***@{h}:{port}/{db}?sslmode=require");
            let verified = format!(
                "postgresql://{user}:***@{h}:{port}/{db}?sslmode=verify-full&sslrootcert=./webcasa-ca.pem"
            );
            (Some(direct), Some(verified))
        }
        "redis" => {
            let direct = format!("rediss://:***@{h}:{port}/0");
            (Some(direct.clone()), Some(direct))
        }
        "valkey" => {
            let direct = format!("rediss://:***@{h}:{port}/0");
            let verified = format!("valkeys://:***@{h}:{port}/0");
            (Some(direct), Some(verified))
        }
        "mariadb" | "mysql" | "wodenbase" => {
            let db = urlencoding::encode(database.unwrap_or("app"));
            let direct = format!("mysql://<USER>:***@{h}:{port}/{db}?ssl-mode=REQUIRED");
            let verified = format!(
                "mysql://<USER>:***@{h}:{port}/{db}?ssl-mode=VERIFY_IDENTITY&ssl-ca=./webcasa-ca.pem"
            );
            (Some(direct), Some(verified))
        }
        _ => (None, None),
    }
}

pub(crate) fn snapshot_to_response(
    snap: PublicEndpointSnapshot,
    fallback_host: &str,
) -> PublicEndpointStatusResponse {
    let effective_host = snap
        .host_override
        .clone()
        .unwrap_or_else(|| fallback_host.to_string());
    let (direct_url_template, verified_url_template) = build_masked_templates(
        &snap.service_type,
        &effective_host,
        snap.direct_port,
        snap.database_name.as_deref(),
        snap.public_role_name.as_deref(),
    );
    let (pooled_url_template, pooled_verified_url_template) = if snap.pooled_enabled {
        build_masked_templates(
            &snap.service_type,
            &effective_host,
            snap.pooled_port,
            snap.database_name.as_deref(),
            snap.public_role_name.as_deref(),
        )
    } else {
        (None, None)
    };
    PublicEndpointStatusResponse {
        service_id: snap.service_id,
        service_type: snap.service_type,
        supported: snap.supported,
        unsupported_reason: snap.unsupported_reason,
        enabled: snap.enabled,
        listening: snap.listening,
        host_override: snap.host_override,
        effective_host,
        direct_port: snap.direct_port,
        max_client_connections: snap.max_client_connections,
        allowed_cidrs: snap.allowed_cidrs,
        allows_all_ipv4: snap.allows_all_ipv4,
        allows_all_ipv6: snap.allows_all_ipv6,
        tls_mode: snap.tls_mode,
        public_role_name: snap.public_role_name,
        has_public_role_password: snap.has_public_role_password,
        direct_url_template,
        verified_url_template,
        pooled_supported: snap.pooled_supported,
        pooled_enabled: snap.pooled_enabled,
        pooled_listening: snap.pooled_listening,
        pooled_port: snap.pooled_port,
        pooler_engine: snap.pooler_engine,
        pool_mode: snap.pool_mode,
        default_pool_size: snap.default_pool_size,
        pooled_url_template,
        pooled_verified_url_template,
        pooled_active_connections: snap.pooled_active_connections,
        pooled_rejected_connections: snap.pooled_rejected_connections,
        cert_fingerprint_sha256: snap.cert_fingerprint_sha256,
        cert_subject_alt_names: snap.cert_subject_alt_names,
        cert_not_after: snap.cert_not_after,
        active_connections: snap.active_connections,
        rejected_connections: snap.rejected_connections,
        last_error: snap.last_error,
        pgvector_image_ready: snap.pgvector_image_ready,
        dns_auto_manage_available: snap.dns_auto_manage_available,
        managed_dns_hostname: snap.managed_dns_hostname,
        managed_dns_record_type: snap.managed_dns_record_type,
        managed_dns_target_ip: snap.managed_dns_target_ip,
    }
}

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/public-endpoint",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Public TLS endpoint status and masked connection templates", body = PublicEndpointStatusResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_public_endpoint(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<PublicEndpointState>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    super::metrics_handlers::assert_service_owned_by_caller(id, &auth, &state.app).await?;

    let snap = state.gateway.get_status(id).await?;
    let fallback_host = resolve_fallback_host(&state.app).await;
    Ok(Json(snapshot_to_response(snap, &fallback_host)))
}

#[utoipa::path(
    tag = "External Services",
    put,
    path = "/external-services/{id}/public-endpoint",
    params(("id" = i32, Path, description = "External service ID")),
    request_body = UpdatePublicEndpointRequest,
    responses(
        (status = 200, description = "Public endpoint updated and reconciled", body = PublicEndpointStatusResponse),
        (status = 400, description = "Validation or eligibility error"),
        (status = 403, description = "Instance administrator required"),
        (status = 404, description = "Service not found"),
        (status = 409, description = "Port conflict")
    ),
    security(("bearer_auth" = []))
)]
pub async fn update_public_endpoint(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<PublicEndpointState>>,
    Path(id): Path<i32>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<UpdatePublicEndpointRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    super::metrics_handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;

    let host_override = validate_host_override(req.host_override.as_deref())?;
    let fallback_host = resolve_fallback_host(&state.app).await;

    let outcome = state
        .gateway
        .update_endpoint(
            id,
            UpdatePublicEndpointInput {
                enabled: req.enabled,
                host_override,
                direct_port: req.direct_port,
                max_client_connections: req.max_client_connections,
                allowed_cidrs: req.allowed_cidrs,
                pooled_enabled: req.pooled_enabled,
                pooled_port: req.pooled_port,
                pool_mode: req.pool_mode,
                default_pool_size: req.default_pool_size,
                is_instance_admin: auth.is_instance_admin(),
                fallback_host: fallback_host.clone(),
            },
        )
        .await?;

    let audit = ExternalServicePublicEndpointUpdatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_name: outcome.service_name,
        previous_enabled: outcome.previous_enabled,
        new_enabled: outcome.new_enabled,
        direct_port: outcome.direct_port,
        pooled_enabled: outcome.pooled_enabled,
        pooled_port: outcome.pooled_port,
        pool_mode: outcome.pool_mode,
        default_pool_size: outcome.default_pool_size,
        allowed_cidrs: outcome.allowed_cidrs,
        max_client_connections: outcome.max_client_connections,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed to write public endpoint audit log");
    }

    Ok(Json(snapshot_to_response(outcome.snapshot, &fallback_host)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/public-endpoint/credentials",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Dedicated public PostgreSQL role minted/rotated; password returned ONCE", body = PublicCredentialMintResponse),
        (status = 400, description = "Only supported for running local standalone PostgreSQL"),
        (status = 403, description = "Instance administrator required"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn mint_public_postgres_credential(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<PublicEndpointState>>,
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
            .type_("https://web.casa/probs/insufficient-permissions")
            .title("Instance Administrator Required")
            .detail("Minting or rotating dedicated public database credentials requires an instance administrator.")
            .build());
    }

    let minted = state.gateway.mint_public_postgres_role(id).await?;
    let fallback_host = resolve_fallback_host(&state.app).await;
    let effective_host = minted
        .host_override
        .as_deref()
        .unwrap_or(&fallback_host);

    let h = format_host_for_uri(effective_host);
    let u = urlencoding::encode(&minted.role_name);
    let p = urlencoding::encode(&minted.password);
    let d = urlencoding::encode(&minted.database_name);

    let (direct_url, verified_url) = if let Some(port) = minted.direct_port {
        (
            Some(format!("postgresql://{u}:{p}@{h}:{port}/{d}?sslmode=require")),
            Some(format!(
                "postgresql://{u}:{p}@{h}:{port}/{d}?sslmode=verify-full&sslrootcert=./webcasa-ca.pem"
            )),
        )
    } else {
        (None, None)
    };

    let (pooled_url, pooled_verified_url) = if let Some(port) = minted
        .pooled_port
        .filter(|_| minted.pooled_enabled)
    {
        (
            Some(format!("postgresql://{u}:{p}@{h}:{port}/{d}?sslmode=require")),
            Some(format!(
                "postgresql://{u}:{p}@{h}:{port}/{d}?sslmode=verify-full&sslrootcert=./webcasa-ca.pem"
            )),
        )
    } else {
        (None, None)
    };

    info!(
        service_id = id,
        role_name = %minted.role_name,
        "Minted/rotated dedicated public PostgreSQL role"
    );
    let audit = ExternalServicePublicCredentialRotatedAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_name: minted.service_name,
        role_name: minted.role_name.clone(),
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed to write credential rotation audit log");
    }

    let mut headers = HeaderMap::new();
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, max-age=0"),
    );
    headers.insert(header::PRAGMA, HeaderValue::from_static("no-cache"));

    Ok((
        headers,
        Json(PublicCredentialMintResponse {
            service_id: id,
            role_name: minted.role_name,
            password: minted.password,
            direct_url,
            verified_url,
            pooled_url,
            pooled_verified_url,
            pooler_sync_warning: minted.pooler_sync_warning,
            note: "Save this password now — it is shown once and cannot be retrieved again. Rotate to generate a new one.".to_string(),
        }),
    ))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/extensions/pgvector",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "pgvector extension enabled", body = EnablePgvectorResponse),
        (status = 400, description = "Service is not a running PostgreSQL instance or image lacks pgvector"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn enable_pgvector_extension(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<PublicEndpointState>>,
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

    let activation = state.gateway.enable_pgvector(id).await?;

    let audit = ExternalServiceExtensionEnabledAudit {
        context: AuditContext {
            user_id: auth.user_id(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
        },
        service_id: id,
        service_name: activation.service_name,
        database_name: activation.database_name.clone(),
        extension_name: "vector".to_string(),
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed to write pgvector activation audit log");
    }

    Ok(Json(EnablePgvectorResponse {
        service_id: id,
        enabled: true,
        database: activation.database_name.clone(),
        message: format!(
            "Extension 'vector' is enabled in database '{}'.",
            activation.database_name
        ),
    }))
}

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/public-endpoint/ca.pem",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "Managed-services public CA certificate PEM"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Insufficient permissions"),
        (status = 404, description = "Service or CA not found")
    ),
    security(("bearer_auth" = []))
)]
pub async fn download_public_endpoint_ca(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<PublicEndpointState>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    super::metrics_handlers::assert_service_owned_by_caller(id, &auth, &state.app).await?;

    let ca = state
        .app
        .external_service_manager
        .get_managed_ca_certificate(id)
        .await
        .map_err(|e| {
            ErrorBuilder::new(StatusCode::NOT_FOUND)
                .title("CA Certificate Unavailable")
                .detail(format!(
                    "Managed-services CA certificate not available yet: {e}"
                ))
                .build()
        })?;

    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/x-pem-file"),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        HeaderValue::from_static("attachment; filename=\"webcasa-ca.pem\""),
    );
    Ok((headers, ca.certificate_pem))
}

pub fn configure_routes() -> Router<Arc<PublicEndpointState>> {
    Router::new()
        .route(
            "/external-services/{id}/public-endpoint",
            get(get_public_endpoint).put(update_public_endpoint),
        )
        .route(
            "/external-services/{id}/public-endpoint/credentials",
            post(mint_public_postgres_credential),
        )
        .route(
            "/external-services/{id}/extensions/pgvector",
            post(enable_pgvector_extension),
        )
        .route(
            "/external-services/{id}/public-endpoint/ca.pem",
            get(download_public_endpoint_ca),
        )
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_public_endpoint,
        update_public_endpoint,
        mint_public_postgres_credential,
        enable_pgvector_extension,
        download_public_endpoint_ca,
    ),
    components(schemas(
        PublicEndpointStatusResponse,
        UpdatePublicEndpointRequest,
        PublicCredentialMintResponse,
        EnablePgvectorResponse,
    ))
)]
pub struct PublicEndpointApiDoc;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::public_gateway::{
        DEFAULT_SERVICE_CONNECTIONS, MAX_SERVICE_CONNECTIONS, MIN_SERVICE_CONNECTIONS,
        PUBLIC_PORT_MAX, PUBLIC_PORT_MIN,
    };

    #[test]
    fn host_override_enforces_strict_rfc1123_or_ip() {
        assert_eq!(validate_host_override(None).unwrap(), None);
        assert_eq!(validate_host_override(Some("  ")).unwrap(), None);
        assert_eq!(
            validate_host_override(Some("DB.Example.COM")).unwrap(),
            Some("db.example.com".to_string())
        );
        assert_eq!(
            validate_host_override(Some("203.0.113.10")).unwrap(),
            Some("203.0.113.10".to_string())
        );
        assert_eq!(
            validate_host_override(Some("2001:db8::1")).unwrap(),
            Some("2001:db8::1".to_string())
        );
        // Reject wildcards, ports, schemes, paths, leading/trailing hyphens
        assert!(validate_host_override(Some("*.example.com")).is_err());
        assert!(validate_host_override(Some("db.example.com:5432")).is_err());
        assert!(validate_host_override(Some("https://db.example.com")).is_err());
        assert!(validate_host_override(Some("db.example.com/foo")).is_err());
        assert!(validate_host_override(Some("-bad.example.com")).is_err());
    }

    #[test]
    fn masked_templates_never_leak_passwords_and_quote_ipv6() {
        let (direct, verified) = build_masked_templates(
            "postgres",
            "2001:db8::1",
            Some(15432),
            Some("my db"),
            Some("wc_pub_7"),
        );
        assert_eq!(
            direct.as_deref(),
            Some("postgresql://wc_pub_7:***@[2001:db8::1]:15432/my%20db?sslmode=require")
        );
        assert!(verified.unwrap().contains("sslmode=verify-full"));

        let (redis_direct, _) =
            build_masked_templates("redis", "db.example.com", Some(16379), None, None);
        assert_eq!(
            redis_direct.as_deref(),
            Some("rediss://:***@db.example.com:16379/0")
        );

        let (valkey_direct, valkey_verified) =
            build_masked_templates("valkey", "db.example.com", Some(16380), None, None);
        assert_eq!(
            valkey_direct.as_deref(),
            Some("rediss://:***@db.example.com:16380/0")
        );
        assert_eq!(
            valkey_verified.as_deref(),
            Some("valkeys://:***@db.example.com:16380/0")
        );
    }

    #[test]
    fn port_and_connection_constants_are_valid() {
        assert!(PUBLIC_PORT_MIN < PUBLIC_PORT_MAX);
        assert!(MIN_SERVICE_CONNECTIONS <= DEFAULT_SERVICE_CONNECTIONS);
        assert!(DEFAULT_SERVICE_CONNECTIONS <= MAX_SERVICE_CONNECTIONS);
    }
}
