// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! DBaaS Phase 3A: PostgREST Auto REST API + Edge / Serverless HTTP SQL Gateway.
//!
//! Coordinates:
//! - Persistent per-service API gateway configuration in
//!   `external_service_api_gateways` (all secrets encrypted at rest via
//!   `EncryptionService`; HTTP SQL bearer tokens stored only as SHA-256 hashes).
//! - Isolated PostgREST sidecar containers (`postgrest/postgrest:v16.8`) with
//!   zero secrets in Docker env/cmd/labels (`0400` config uploaded via POSIX tar).
//! - Gateway-enforced fixed-`HS256` JWT validation (`iss`, `aud`, `exp`, role
//!   allowlist) and gateway-owned CORS preflight & header stripping.
//! - Edge HTTP SQL execution via dedicated non-superuser PostgreSQL role
//!   (`wc_sql_<id>`, default `read_only`, optional DML-only `read_write`, never DDL).
//! - Per-service mutex serialization, bounded concurrency semaphores, and
//!   lifecycle hooks on startup, service stop, and service deletion.

pub mod http_sql;
pub mod jwt;
pub mod postgrest;

use std::collections::{HashMap, HashSet};
use std::net::IpAddr;
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use chrono::{DateTime, Utc};
use ipnet::IpNet;
use rand::RngExt;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set,
};
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex, RwLock, Semaphore};
use tracing::{info, warn};
use utoipa::ToSchema;
use webcasa_core::{DockerHandle, EncryptionService};
use webcasa_entities::{external_service_api_gateways, external_services};

use self::http_sql::{
    execute_http_sql, HttpSqlExecError, HttpSqlMode, HttpSqlRequest, HttpSqlResponse,
    PgHttpSqlTarget,
};
use self::jwt::{
    hash_bearer_token, mint_postgrest_jwt, service_audience, verify_bearer_token_hash,
    verify_postgrest_jwt, JwtVerifyError, MAX_JWT_TTL_DAYS, ROLE_ANON, ROLE_AUTHENTICATED,
    ROLE_SERVICE,
};
use self::postgrest::{
    inspect_owned_running_port, is_stripped_upstream_response_header, match_cors_origin,
    normalize_cors_origin, start_or_recreate_postgrest, teardown_postgrest_sidecar,
    validate_rest_subpath, PostgrestSidecarError, PostgrestSidecarSpec, RunningPostgrestSidecar,
    ALLOWED_FORWARD_REQUEST_HEADERS, POSTGREST_MAX_RESP_BYTES, POSTGREST_PROXY_TIMEOUT,
};

const MAX_CONCURRENT_POSTGREST_PER_SERVICE: usize = 32;
const MAX_CONCURRENT_HTTP_SQL_PER_SERVICE: usize = 16;

#[derive(Debug, thiserror::Error)]
pub enum ApiGatewayError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("API gateway is not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Invalid API gateway configuration: {0}")]
    Validation(String),
    #[error("Unauthorized: {0}")]
    Unauthorized(String),
    #[error("Forbidden: {0}")]
    Forbidden(String),
    #[error("API gateway is disabled for service {service_id}: {reason}")]
    Disabled { service_id: i32, reason: String },
    #[error("Too many concurrent requests for service {service_id}")]
    RateLimited { service_id: i32 },
    #[error("Upstream API gateway error for service {service_id}: {reason}")]
    Upstream { service_id: i32, reason: String },
    #[error("Gateway timeout for service {service_id}: {reason}")]
    Timeout { service_id: i32, reason: String },
    #[error("Database error for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
}

impl From<JwtVerifyError> for ApiGatewayError {
    fn from(err: JwtVerifyError) -> Self {
        Self::Unauthorized(err.to_string())
    }
}

impl From<PostgrestSidecarError> for ApiGatewayError {
    fn from(err: PostgrestSidecarError) -> Self {
        match err {
            PostgrestSidecarError::ReadinessTimeout {
                service_id,
                timeout_secs,
            } => Self::Timeout {
                service_id,
                reason: format!("PostgREST sidecar did not become ready within {timeout_secs}s"),
            },
            PostgrestSidecarError::Docker {
                service_id,
                action,
                reason,
            } => Self::Upstream {
                service_id,
                reason: format!("Docker {action} failed: {reason}"),
            },
        }
    }
}

/// Public API gateway status returned to the console & MCP (never contains secrets).
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct ApiGatewayStatus {
    pub service_id: i32,
    pub service_type: String,
    pub supported: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unsupported_reason: Option<String>,
    // PostgREST
    pub postgrest_enabled: bool,
    pub postgrest_running: bool,
    pub postgrest_allow_unauthenticated: bool,
    pub postgrest_schemas: String,
    pub postgrest_anon_role: String,
    pub postgrest_max_rows: i32,
    pub postgrest_has_jwt_secret: bool,
    pub postgrest_path: String,
    pub cors_allowed_origins: Vec<String>,
    // Edge HTTP SQL
    pub http_sql_enabled: bool,
    pub http_sql_mode: String,
    pub http_sql_has_token: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub http_sql_token_prefix: Option<String>,
    pub http_sql_statement_timeout_ms: i32,
    pub http_sql_max_rows: i32,
    pub http_sql_path: String,
    // Shared network allowlist (optional CIDR restriction in addition to cryptographic auth)
    pub allowed_cidrs: Vec<String>,
}

/// Configuration patch input from management API.
#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct UpdateApiGatewayInput {
    pub postgrest_enabled: Option<bool>,
    pub postgrest_allow_unauthenticated: Option<bool>,
    pub postgrest_schemas: Option<String>,
    pub postgrest_max_rows: Option<i32>,
    pub cors_allowed_origins: Option<Vec<String>>,
    pub http_sql_enabled: Option<bool>,
    /// `"read_only"` (default) or `"read_write"` (DML only, never DDL).
    pub http_sql_mode: Option<String>,
    pub http_sql_statement_timeout_ms: Option<i32>,
    pub http_sql_max_rows: Option<i32>,
    pub allowed_cidrs: Option<Vec<String>>,
}

/// One-time minted PostgREST JWTs (returned once with `Cache-Control: no-store`).
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct MintedPostgrestTokens {
    pub service_id: i32,
    pub audience: String,
    pub issuer: String,
    pub anon_token: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub service_role_token: Option<String>,
    pub rotated_jwt_secret: bool,
    #[schema(value_type = String, format = DateTime)]
    pub expires_at: DateTime<Utc>,
    pub rest_path: String,
}

/// One-time minted Edge HTTP SQL bearer token (returned once with `Cache-Control: no-store`).
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct MintedHttpSqlToken {
    pub service_id: i32,
    pub token: String,
    pub token_prefix: String,
    pub mode: String,
    pub sql_path: String,
}

/// Sanitized upstream PostgREST response ready to send to the HTTP client.
pub struct ProxiedPostgrestResponse {
    pub status: http::StatusCode,
    pub headers: Vec<(http::header::HeaderName, http::header::HeaderValue)>,
    pub body: bytes::Bytes,
    pub matched_cors_origin: Option<String>,
}

/// Central orchestrator for DBaaS Phase 3A (PostgREST + Edge HTTP SQL).
pub struct DbaasApiGatewayService {
    db: Arc<DatabaseConnection>,
    encryption_service: Arc<EncryptionService>,
    docker_handle: Arc<DockerHandle>,
    local_workloads_enabled: bool,
    http_client: reqwest::Client,
    service_locks: RwLock<HashMap<i32, Arc<Mutex<()>>>>,
    rest_semaphores: RwLock<HashMap<i32, Arc<Semaphore>>>,
    sql_semaphores: RwLock<HashMap<i32, Arc<Semaphore>>>,
    running_sidecars: RwLock<HashMap<i32, RunningPostgrestSidecar>>,
    /// Services whose PostgREST sidecar is currently being torn down / recreated.
    /// Prevents concurrent `get_status` / `resolve_verified_postgrest_port` calls
    /// from re-populating `running_sidecars` with an about-to-be-removed port.
    recreating_sidecars: Arc<StdMutex<HashSet<i32>>>,
}

/// RAII guard that marks a service's sidecar as recreating and removes the mark
/// on every exit path (success, error, or panic).
struct SidecarRecreateGuard {
    recreating: Arc<StdMutex<HashSet<i32>>>,
    service_id: i32,
}

impl SidecarRecreateGuard {
    fn enter(recreating: &Arc<StdMutex<HashSet<i32>>>, service_id: i32) -> Self {
        recreating
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(service_id);
        Self {
            recreating: Arc::clone(recreating),
            service_id,
        }
    }
}

impl Drop for SidecarRecreateGuard {
    fn drop(&mut self) {
        self.recreating
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&self.service_id);
    }
}

impl DbaasApiGatewayService {
    pub fn new(
        db: Arc<DatabaseConnection>,
        encryption_service: Arc<EncryptionService>,
        docker_handle: Arc<DockerHandle>,
        local_workloads_enabled: bool,
    ) -> Self {
        // Strictly disable redirects and ambient proxies so an upstream response
        // can never redirect the gateway into another host or local service.
        let http_client = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .no_proxy()
            .timeout(POSTGREST_PROXY_TIMEOUT)
            .connect_timeout(Duration::from_secs(5))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        Self {
            db,
            encryption_service,
            docker_handle,
            local_workloads_enabled,
            http_client,
            service_locks: RwLock::new(HashMap::new()),
            rest_semaphores: RwLock::new(HashMap::new()),
            sql_semaphores: RwLock::new(HashMap::new()),
            running_sidecars: RwLock::new(HashMap::new()),
            recreating_sidecars: Arc::new(StdMutex::new(HashSet::new())),
        }
    }

    fn is_recreating_sidecar(&self, service_id: i32) -> bool {
        self.recreating_sidecars
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .contains(&service_id)
    }

    fn begin_sidecar_recreate(&self, service_id: i32) -> SidecarRecreateGuard {
        SidecarRecreateGuard::enter(&self.recreating_sidecars, service_id)
    }

    async fn service_lock(&self, service_id: i32) -> Arc<Mutex<()>> {
        if let Some(lock) = self.service_locks.read().await.get(&service_id).cloned() {
            return lock;
        }
        let mut map = self.service_locks.write().await;
        map.entry(service_id)
            .or_insert_with(|| Arc::new(Mutex::new(())))
            .clone()
    }

    async fn rest_semaphore(&self, service_id: i32) -> Arc<Semaphore> {
        if let Some(s) = self.rest_semaphores.read().await.get(&service_id).cloned() {
            return s;
        }
        let mut map = self.rest_semaphores.write().await;
        map.entry(service_id)
            .or_insert_with(|| Arc::new(Semaphore::new(MAX_CONCURRENT_POSTGREST_PER_SERVICE)))
            .clone()
    }

    async fn sql_semaphore(&self, service_id: i32) -> Arc<Semaphore> {
        if let Some(s) = self.sql_semaphores.read().await.get(&service_id).cloned() {
            return s;
        }
        let mut map = self.sql_semaphores.write().await;
        map.entry(service_id)
            .or_insert_with(|| Arc::new(Semaphore::new(MAX_CONCURRENT_HTTP_SQL_PER_SERVICE)))
            .clone()
    }

    /// Return current API gateway status for any external service (non-PG
    /// services return `supported: false` with a clear reason for UI onboarding).
    pub async fn get_status(&self, service_id: i32) -> Result<ApiGatewayStatus, ApiGatewayError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or(ApiGatewayError::ServiceNotFound { service_id })?;

        let unsupported_reason = self.check_support_reason(&service);
        let row = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?;

        let sidecar_running = if row.as_ref().is_some_and(|r| r.postgrest_enabled) {
            if self.is_recreating_sidecar(service_id) {
                false
            } else if self.running_sidecars.read().await.contains_key(&service_id) {
                true
            } else if let Some(docker) = self.docker_handle.get() {
                if let Some(live) = inspect_owned_running_port(docker, service_id).await {
                    if !self.is_recreating_sidecar(service_id) {
                        self.running_sidecars.write().await.insert(service_id, live);
                    }
                    true
                } else {
                    false
                }
            } else {
                false
            }
        } else {
            false
        };

        Ok(build_status_from_row(
            service_id,
            &service.service_type,
            unsupported_reason,
            row.as_ref(),
            sidecar_running,
        ))
    }

    /// Update PostgREST and/or Edge HTTP SQL configuration, provisioning PG
    /// roles and starting/stopping the isolated PostgREST sidecar atomically.
    /// Elevated effective states (`http_sql_enabled && http_sql_mode == ReadWrite`
    /// or `postgrest_enabled && postgrest_allow_unauthenticated`) require `is_admin`.
    pub async fn update_config(
        &self,
        service_id: i32,
        input: UpdateApiGatewayInput,
        is_admin: bool,
    ) -> Result<ApiGatewayStatus, ApiGatewayError> {
        let lock = self.service_lock(service_id).await;
        let _guard = lock.lock().await;

        let (service, pg) = self.load_eligible_postgres(service_id).await?;
        let existing = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?;

        let now = Utc::now();
        let postgrest_enabled = input
            .postgrest_enabled
            .unwrap_or_else(|| existing.as_ref().is_some_and(|r| r.postgrest_enabled));
        let postgrest_allow_unauthenticated = input
            .postgrest_allow_unauthenticated
            .unwrap_or_else(|| {
                existing
                    .as_ref()
                    .is_some_and(|r| r.postgrest_allow_unauthenticated)
            });
        let postgrest_schemas = match input.postgrest_schemas {
            Some(raw) => validate_pg_schema_list(&raw)?,
            None => existing
                .as_ref()
                .map(|r| r.postgrest_schemas.clone())
                .unwrap_or_else(|| "public".to_string()),
        };
        let postgrest_max_rows = input
            .postgrest_max_rows
            .unwrap_or_else(|| existing.as_ref().map(|r| r.postgrest_max_rows).unwrap_or(1000))
            .clamp(1, 5000);

        let cors_origins = match input.cors_allowed_origins {
            Some(list) => {
                if list.len() > 32 {
                    return Err(ApiGatewayError::Validation(
                        "Maximum of 32 CORS origins allowed".to_string(),
                    ));
                }
                let mut normalized = Vec::with_capacity(list.len());
                for origin in list {
                    let norm = normalize_cors_origin(&origin)
                        .map_err(ApiGatewayError::Validation)?;
                    if !normalized.contains(&norm) {
                        normalized.push(norm);
                    }
                }
                normalized
            }
            None => existing
                .as_ref()
                .map(|r| parse_string_vec_json(&r.cors_allowed_origins))
                .unwrap_or_default(),
        };

        let http_sql_enabled = input
            .http_sql_enabled
            .unwrap_or_else(|| existing.as_ref().is_some_and(|r| r.http_sql_enabled));
        let http_sql_mode = match input.http_sql_mode {
            Some(raw) => HttpSqlMode::parse(&raw).map_err(ApiGatewayError::Validation)?,
            None => existing
                .as_ref()
                .and_then(|r| HttpSqlMode::parse(&r.http_sql_mode).ok())
                .unwrap_or(HttpSqlMode::ReadOnly),
        };
        let http_sql_statement_timeout_ms = input
            .http_sql_statement_timeout_ms
            .unwrap_or_else(|| {
                existing
                    .as_ref()
                    .map(|r| r.http_sql_statement_timeout_ms)
                    .unwrap_or(10_000)
            })
            .clamp(500, 30_000);
        let http_sql_max_rows = input
            .http_sql_max_rows
            .unwrap_or_else(|| existing.as_ref().map(|r| r.http_sql_max_rows).unwrap_or(1000))
            .clamp(1, 5000);

        let allowed_cidrs = match input.allowed_cidrs {
            Some(list) => validate_cidr_list(&list)?,
            None => existing
                .as_ref()
                .map(|r| parse_string_vec_json(&r.allowed_cidrs))
                .unwrap_or_default(),
        };

        // Enforce admin gate on the *effective* merged configuration so neither
        // whitespace padding (" read_write ") nor re-enabling a previously
        // writable gateway without resending the mode can bypass authorization.
        let effective_elevated = (http_sql_enabled && http_sql_mode == HttpSqlMode::ReadWrite)
            || (postgrest_enabled && postgrest_allow_unauthenticated);
        if effective_elevated && !is_admin {
            return Err(ApiGatewayError::Forbidden(
                "Enabling read_write HTTP SQL or unauthenticated PostgREST requires an Administrator role.".to_string(),
            ));
        }

        // Ensure PostgREST secrets exist when enabling PostgREST.
        let mut auth_pw_enc = existing
            .as_ref()
            .and_then(|r| r.postgrest_authenticator_password_encrypted.clone());
        let mut jwt_secret_enc = existing
            .as_ref()
            .and_then(|r| r.postgrest_jwt_secret_encrypted.clone());

        let docker = self
            .docker_handle
            .get()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "Docker is unavailable".to_string(),
            })?;

        let (container_id, listen_port) = if postgrest_enabled {
            let auth_pw = match auth_pw_enc.as_deref() {
                Some(enc) => self.decrypt_secret(service_id, enc)?,
                None => {
                    let generated = random_hex(24);
                    auth_pw_enc = Some(self.encrypt_secret(service_id, &generated)?);
                    generated
                }
            };
            let jwt_secret = match jwt_secret_enc.as_deref() {
                Some(enc) => self.decrypt_secret(service_id, enc)?,
                None => {
                    let generated = random_hex(32);
                    jwt_secret_enc = Some(self.encrypt_secret(service_id, &generated)?);
                    generated
                }
            };

            // Provision least-privilege PostgREST roles inside PostgreSQL and
            // verify PostgreSQL >= 14 + schema existence before recreating the sidecar.
            let extra_search_path =
                provision_postgrest_roles(&pg, &postgrest_schemas, &auth_pw).await?;

            // Start or recreate the isolated PostgREST sidecar.
            let spec = PostgrestSidecarSpec {
                service_id,
                pg_container_name: pg.container_name.clone(),
                pg_database: pg.database.clone(),
                authenticator_role: "wc_authenticator".to_string(),
                authenticator_password: auth_pw,
                schemas: postgrest_schemas.clone(),
                extra_search_path,
                anon_role: ROLE_ANON.to_string(),
                jwt_secret,
                jwt_aud: service_audience(service_id),
                max_rows: postgrest_max_rows,
            };
            // Mark recreating and invalidate cached loopback port BEFORE tearing
            // down/recreating the sidecar so concurrent requests can never
            // re-populate or route traffic to a released port.
            let _recreate_guard = self.begin_sidecar_recreate(service_id);
            self.running_sidecars.write().await.remove(&service_id);
            let running = start_or_recreate_postgrest(docker, &spec).await?;
            let cid = Some(running.container_id.clone());
            let port = Some(i32::from(running.loopback_port));
            self.running_sidecars
                .write()
                .await
                .insert(service_id, running);
            drop(_recreate_guard);
            (cid, port)
        } else {
            self.running_sidecars.write().await.remove(&service_id);
            teardown_postgrest_sidecar(docker, service_id, Some(&pg.container_name)).await;
            if existing.as_ref().is_some_and(|r| r.postgrest_enabled) {
                let _ = disable_pg_role_login(&pg, "wc_authenticator").await;
            }
            (None, None)
        };

        // Provision dedicated non-superuser HTTP SQL role when enabled; disable
        // LOGIN when explicitly turned off.
        let mut sql_role_name = existing.as_ref().and_then(|r| r.http_sql_role_name.clone());
        let mut sql_role_pw_enc = existing
            .as_ref()
            .and_then(|r| r.http_sql_role_password_encrypted.clone());
        if http_sql_enabled {
            let role = sql_role_name
                .clone()
                .unwrap_or_else(|| format!("wc_sql_{service_id}"));
            let pw = match sql_role_pw_enc.as_deref() {
                Some(enc) => self.decrypt_secret(service_id, enc)?,
                None => {
                    let generated = random_hex(24);
                    sql_role_pw_enc = Some(self.encrypt_secret(service_id, &generated)?);
                    generated
                }
            };
            provision_http_sql_role(
                &pg,
                &role,
                &pw,
                http_sql_mode,
                http_sql_statement_timeout_ms,
            )
            .await?;
            sql_role_name = Some(role);
        } else if existing.as_ref().is_some_and(|r| r.http_sql_enabled) {
            if let Some(role) = sql_role_name.as_deref() {
                let _ = disable_pg_role_login(&pg, role).await;
            }
        }

        let cors_json = serde_json::to_string(&cors_origins).unwrap_or_else(|_| "[]".to_string());
        let cidrs_json =
            serde_json::to_string(&allowed_cidrs).unwrap_or_else(|_| "[]".to_string());

        let saved = match existing {
            Some(row) => {
                let prev_mode = HttpSqlMode::parse(&row.http_sql_mode)
                    .unwrap_or(HttpSqlMode::ReadOnly);
                // P0-02: Revoke existing HTTP SQL token whenever the gateway is disabled
                // OR escalated from read_only -> read_write so previously issued read-only
                // tokens can never silently acquire write privileges or resurrect on re-enable.
                let revoke_http_sql_token = !http_sql_enabled
                    || (prev_mode != HttpSqlMode::ReadWrite
                        && http_sql_mode == HttpSqlMode::ReadWrite);
                let mut active: external_service_api_gateways::ActiveModel = row.into();
                active.postgrest_enabled = Set(postgrest_enabled);
                active.postgrest_allow_unauthenticated = Set(postgrest_allow_unauthenticated);
                active.postgrest_schemas = Set(postgrest_schemas);
                active.postgrest_max_rows = Set(postgrest_max_rows);
                active.postgrest_authenticator_password_encrypted = Set(auth_pw_enc);
                active.postgrest_jwt_secret_encrypted = Set(jwt_secret_enc);
                active.postgrest_container_id = Set(container_id);
                active.postgrest_listen_port = Set(listen_port);
                active.cors_allowed_origins = Set(cors_json);
                active.http_sql_enabled = Set(http_sql_enabled);
                active.http_sql_mode = Set(http_sql_mode.as_str().to_string());
                if revoke_http_sql_token {
                    active.http_sql_token_hash = Set(None);
                    active.http_sql_token_prefix = Set(None);
                }
                active.http_sql_role_name = Set(sql_role_name);
                active.http_sql_role_password_encrypted = Set(sql_role_pw_enc);
                active.http_sql_statement_timeout_ms = Set(http_sql_statement_timeout_ms);
                active.http_sql_max_rows = Set(http_sql_max_rows);
                active.allowed_cidrs = Set(cidrs_json);
                active.updated_at = Set(now);
                active
                    .update(self.db.as_ref())
                    .await
                    .map_err(|source| ApiGatewayError::Database { service_id, source })?
            }
            None => {
                let active = external_service_api_gateways::ActiveModel {
                    service_id: Set(service_id),
                    postgrest_enabled: Set(postgrest_enabled),
                    postgrest_allow_unauthenticated: Set(postgrest_allow_unauthenticated),
                    postgrest_schemas: Set(postgrest_schemas),
                    postgrest_anon_role: Set(ROLE_ANON.to_string()),
                    postgrest_authenticator_role: Set("wc_authenticator".to_string()),
                    postgrest_authenticator_password_encrypted: Set(auth_pw_enc),
                    postgrest_jwt_secret_encrypted: Set(jwt_secret_enc),
                    postgrest_max_rows: Set(postgrest_max_rows),
                    postgrest_container_id: Set(container_id),
                    postgrest_listen_port: Set(listen_port),
                    cors_allowed_origins: Set(cors_json),
                    http_sql_enabled: Set(http_sql_enabled),
                    http_sql_mode: Set(http_sql_mode.as_str().to_string()),
                    http_sql_token_hash: Set(None),
                    http_sql_token_prefix: Set(None),
                    http_sql_role_name: Set(sql_role_name),
                    http_sql_role_password_encrypted: Set(sql_role_pw_enc),
                    http_sql_statement_timeout_ms: Set(http_sql_statement_timeout_ms),
                    http_sql_max_rows: Set(http_sql_max_rows),
                    allowed_cidrs: Set(cidrs_json),
                    created_at: Set(now),
                    updated_at: Set(now),
                    ..Default::default()
                };
                active
                    .insert(self.db.as_ref())
                    .await
                    .map_err(|source| ApiGatewayError::Database { service_id, source })?
            }
        };

        Ok(build_status_from_row(
            service_id,
            &service.service_type,
            None,
            Some(&saved),
            postgrest_enabled,
        ))
    }

    /// Mint PostgREST `anon` (and optionally `service_role` for admins) JWTs.
    /// When `rotate_secret` is true, rotates the signing key and restarts the
    /// sidecar so all previously issued tokens are immediately invalidated.
    pub async fn mint_postgrest_tokens(
        &self,
        service_id: i32,
        rotate_secret: bool,
        include_service_role: bool,
        ttl_days: Option<i64>,
    ) -> Result<MintedPostgrestTokens, ApiGatewayError> {
        let lock = self.service_lock(service_id).await;
        let _guard = lock.lock().await;

        let (_service, pg) = self.load_eligible_postgres(service_id).await?;
        let row = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or_else(|| ApiGatewayError::Disabled {
                service_id,
                reason: "Enable PostgREST first before minting tokens.".to_string(),
            })?;

        if !row.postgrest_enabled {
            return Err(ApiGatewayError::Disabled {
                service_id,
                reason: "PostgREST is disabled for this service.".to_string(),
            });
        }

        let jwt_secret = if rotate_secret || row.postgrest_jwt_secret_encrypted.is_none() {
            let fresh = random_hex(32);
            let fresh_enc = self.encrypt_secret(service_id, &fresh)?;
            let auth_pw_enc = row
                .postgrest_authenticator_password_encrypted
                .as_deref()
                .ok_or_else(|| ApiGatewayError::Upstream {
                    service_id,
                    reason: "Missing PostgREST authenticator credential".to_string(),
                })?;
            let auth_pw = self.decrypt_secret(service_id, auth_pw_enc)?;
            let docker = self
                .docker_handle
                .get()
                .ok_or_else(|| ApiGatewayError::Upstream {
                    service_id,
                    reason: "Docker is unavailable".to_string(),
                })?;

            // Verify PostgreSQL >= 14 and configured schemas exist BEFORE
            // tearing down the running sidecar so a broken database config
            // fails closed without deleting the active container.
            let pg_compat = verify_postgrest_pg_compatibility(&pg, &row.postgrest_schemas).await?;

            // Recreate sidecar with the new secret BEFORE persisting so old
            // and new state stay consistent.
            let spec = PostgrestSidecarSpec {
                service_id,
                pg_container_name: pg.container_name.clone(),
                pg_database: pg.database.clone(),
                authenticator_role: row.postgrest_authenticator_role.clone(),
                authenticator_password: auth_pw,
                schemas: row.postgrest_schemas.clone(),
                extra_search_path: pg_compat.extra_search_path,
                anon_role: row.postgrest_anon_role.clone(),
                jwt_secret: fresh.clone(),
                jwt_aud: service_audience(service_id),
                max_rows: row.postgrest_max_rows,
            };
            // Mark recreating and invalidate cached loopback port BEFORE tearing
            // down/recreating the sidecar so concurrent requests can never
            // re-populate or route traffic to a released port.
            let _recreate_guard = self.begin_sidecar_recreate(service_id);
            self.running_sidecars.write().await.remove(&service_id);
            let running = start_or_recreate_postgrest(&docker, &spec).await?;
            let mut active: external_service_api_gateways::ActiveModel = row.into();
            active.postgrest_jwt_secret_encrypted = Set(Some(fresh_enc));
            active.postgrest_container_id = Set(Some(running.container_id.clone()));
            active.postgrest_listen_port = Set(Some(i32::from(running.loopback_port)));
            active.updated_at = Set(Utc::now());
            if let Err(source) = active.update(self.db.as_ref()).await {
                // Persistence failed after recreating the sidecar with the new
                // JWT secret: tear down the mismatched container so inspect
                // cannot rediscover a sidecar whose secret disagrees with DB.
                if let Err(cleanup_err) =
                    postgrest::remove_owned_postgrest_container(&docker, service_id).await
                {
                    warn!(
                        service_id,
                        error = %cleanup_err,
                        "Failed removing PostgREST sidecar after JWT rotation DB update error"
                    );
                }
                return Err(ApiGatewayError::Database { service_id, source });
            }
            self.running_sidecars
                .write()
                .await
                .insert(service_id, running);
            drop(_recreate_guard);
            fresh
        } else {
            let enc = row
                .postgrest_jwt_secret_encrypted
                .as_deref()
                .ok_or_else(|| ApiGatewayError::Upstream {
                    service_id,
                    reason: "Missing PostgREST JWT secret".to_string(),
                })?;
            self.decrypt_secret(service_id, enc)?
        };

        let days = ttl_days.unwrap_or(7).clamp(1, MAX_JWT_TTL_DAYS);
        let ttl_secs = days * 86_400;
        let (anon_token, exp_ts) =
            mint_postgrest_jwt(jwt_secret.as_bytes(), service_id, ROLE_ANON, ttl_secs)?;
        let service_role_token = if include_service_role {
            let (tok, _) =
                mint_postgrest_jwt(jwt_secret.as_bytes(), service_id, ROLE_SERVICE, ttl_secs)?;
            Some(tok)
        } else {
            None
        };
        let expires_at =
            DateTime::<Utc>::from_timestamp(exp_ts, 0).unwrap_or_else(Utc::now);

        Ok(MintedPostgrestTokens {
            service_id,
            audience: service_audience(service_id),
            issuer: jwt::JWT_ISSUER.to_string(),
            anon_token,
            service_role_token,
            rotated_jwt_secret: rotate_secret,
            expires_at,
            rest_path: format!("/api/public/dbaas/{service_id}/rest"),
        })
    }

    /// Mint or rotate the Edge HTTP SQL bearer token (`wc_sql_<48 hex>`).
    /// Only the SHA-256 hash and 12-char prefix are persisted. Minting a token
    /// for a `read_write` gateway requires an Administrator role.
    pub async fn mint_http_sql_token(
        &self,
        service_id: i32,
        is_admin: bool,
    ) -> Result<MintedHttpSqlToken, ApiGatewayError> {
        let lock = self.service_lock(service_id).await;
        let _guard = lock.lock().await;

        let (_service, _pg) = self.load_eligible_postgres(service_id).await?;
        let row = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or_else(|| ApiGatewayError::Disabled {
                service_id,
                reason: "Enable Edge HTTP SQL first before minting a bearer token.".to_string(),
            })?;

        if !row.http_sql_enabled {
            return Err(ApiGatewayError::Disabled {
                service_id,
                reason: "Edge HTTP SQL is disabled for this service.".to_string(),
            });
        }
        if row.http_sql_mode == HttpSqlMode::ReadWrite.as_str() && !is_admin {
            return Err(ApiGatewayError::Forbidden(
                "Minting a bearer token for a read_write HTTP SQL gateway requires an Administrator role.".to_string(),
            ));
        }

        let mode = row.http_sql_mode.clone();
        let token = format!("wc_sql_{}", random_hex(24));
        let token_prefix: String = token.chars().take(12).collect();
        let token_hash = hash_bearer_token(&token);

        let mut active: external_service_api_gateways::ActiveModel = row.into();
        active.http_sql_token_hash = Set(Some(token_hash));
        active.http_sql_token_prefix = Set(Some(token_prefix.clone()));
        active.updated_at = Set(Utc::now());
        active
            .update(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?;

        Ok(MintedHttpSqlToken {
            service_id,
            token,
            token_prefix,
            mode,
            sql_path: format!("/api/public/dbaas/{service_id}/sql"),
        })
    }

    /// Proxy a public PostgREST HTTP request after enforcing:
    /// 1. Optional CIDR allowlist (when configured)
    /// 2. Gateway-owned CORS preflight (`OPTIONS`) & origin matching
    /// 3. Gateway-level fixed-`HS256` JWT validation (`iss`, `aud`, `exp`, role allowlist)
    /// 4. Strict path traversal validation & header allowlisting
    /// 5. Verified owned `127.0.0.1` loopback port & bounded concurrency/response size
    #[allow(
        clippy::too_many_arguments,
        reason = "HTTP reverse proxy handler passes method, path, query, headers, body, and client IP explicitly"
    )]
    pub async fn proxy_postgrest_request(
        &self,
        service_id: i32,
        method: http::Method,
        raw_subpath: &str,
        raw_query: Option<&str>,
        req_headers: &http::HeaderMap,
        body: bytes::Bytes,
        client_ip: Option<IpAddr>,
    ) -> Result<ProxiedPostgrestResponse, ApiGatewayError> {
        let row = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or_else(|| ApiGatewayError::Disabled {
                service_id,
                reason: "PostgREST is not configured for this service.".to_string(),
            })?;

        if !row.postgrest_enabled {
            return Err(ApiGatewayError::Disabled {
                service_id,
                reason: "PostgREST is disabled for this service.".to_string(),
            });
        }

        check_optional_cidrs(&row.allowed_cidrs, client_ip)?;

        let allowed_origins = parse_string_vec_json(&row.cors_allowed_origins);
        let req_origin = req_headers
            .get(http::header::ORIGIN)
            .and_then(|v| v.to_str().ok());
        let matched_cors_origin = match_cors_origin(req_origin, &allowed_origins);

        // Handle CORS preflight locally — gateway is the sole CORS authority.
        if method == http::Method::OPTIONS {
            return Ok(ProxiedPostgrestResponse {
                status: http::StatusCode::NO_CONTENT,
                headers: Vec::new(),
                body: bytes::Bytes::new(),
                matched_cors_origin,
            });
        }

        // Enforce JWT at the gateway unless unauthenticated access is explicitly enabled.
        let jwt_secret_enc = row
            .postgrest_jwt_secret_encrypted
            .as_deref()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "PostgREST JWT secret is not initialized".to_string(),
            })?;
        let jwt_secret = self.decrypt_secret(service_id, jwt_secret_enc)?;

        let bearer = extract_bearer_token(req_headers);
        let verified_bearer = match bearer {
            Some(tok) => {
                verify_postgrest_jwt(tok, jwt_secret.as_bytes(), service_id)?;
                Some(tok.to_string())
            }
            None => {
                if !row.postgrest_allow_unauthenticated {
                    return Err(ApiGatewayError::Unauthorized(
                        "Missing Bearer JWT (unauthenticated PostgREST access is disabled)"
                            .to_string(),
                    ));
                }
                None
            }
        };

        let subpath = validate_rest_subpath(raw_subpath).map_err(ApiGatewayError::Validation)?;

        let sem = self.rest_semaphore(service_id).await;
        let _permit = sem
            .try_acquire_owned()
            .map_err(|_| ApiGatewayError::RateLimited { service_id })?;

        let loopback_port = self.resolve_verified_postgrest_port(service_id).await?;
        // Build upstream request; if the sidecar restarted under UNLESS_STOPPED
        // and Docker assigned a new ephemeral loopback port, invalidate the
        // cache, re-inspect the container, and retry once on connect failure.
        let build_req = |port: u16| {
            let url = match raw_query {
                Some(q) if !q.is_empty() => format!("http://127.0.0.1:{port}{subpath}?{q}"),
                _ => format!("http://127.0.0.1:{port}{subpath}"),
            };
            let mut req = self.http_client.request(method.clone(), &url);
            for name in ALLOWED_FORWARD_REQUEST_HEADERS {
                if let Some(val) = req_headers.get(*name) {
                    req = req.header(*name, val);
                }
            }
            if let Some(ref tok) = verified_bearer {
                req = req.header(http::header::AUTHORIZATION, format!("Bearer {tok}"));
            }
            if !body.is_empty() {
                req = req.body(body.clone());
            }
            req
        };

        let first_attempt = build_req(loopback_port).send().await;
        let upstream_resp = match first_attempt {
            Ok(resp) => resp,
            Err(e) if e.is_connect() => {
                self.running_sidecars.write().await.remove(&service_id);
                if let Ok(refreshed_port) = self.resolve_verified_postgrest_port(service_id).await {
                    if refreshed_port != loopback_port {
                        info!(
                            service_id,
                            old_port = loopback_port,
                            new_port = refreshed_port,
                            "PostgREST sidecar loopback port changed after restart; retrying upstream request"
                        );
                        build_req(refreshed_port).send().await.map_err(|retry_err| {
                            if retry_err.is_timeout() {
                                ApiGatewayError::Timeout {
                                    service_id,
                                    reason: "Upstream PostgREST timed out".to_string(),
                                }
                            } else {
                                ApiGatewayError::Upstream {
                                    service_id,
                                    reason: format!("PostgREST upstream request failed: {retry_err}"),
                                }
                            }
                        })?
                    } else {
                        return Err(ApiGatewayError::Upstream {
                            service_id,
                            reason: format!("PostgREST upstream request failed: {e}"),
                        });
                    }
                } else {
                    return Err(ApiGatewayError::Upstream {
                        service_id,
                        reason: format!("PostgREST upstream request failed: {e}"),
                    });
                }
            }
            Err(e) if e.is_timeout() => {
                return Err(ApiGatewayError::Timeout {
                    service_id,
                    reason: "Upstream PostgREST timed out".to_string(),
                });
            }
            Err(e) => {
                return Err(ApiGatewayError::Upstream {
                    service_id,
                    reason: format!("PostgREST upstream request failed: {e}"),
                });
            }
        };

        let status = upstream_resp.status();
        let mut resp_headers = Vec::new();
        for (name, val) in upstream_resp.headers() {
            if !is_stripped_upstream_response_header(name.as_str()) {
                resp_headers.push((name.clone(), val.clone()));
            }
        }

        // Stream response with hard 4 MiB cap to prevent OOM on small VPS hosts.
        let mut buf = bytes::BytesMut::new();
        let mut stream = upstream_resp.bytes_stream();
        use futures::StreamExt;
        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|e| ApiGatewayError::Upstream {
                service_id,
                reason: format!("Error reading PostgREST response body: {e}"),
            })?;
            if buf.len().saturating_add(chunk.len()) > POSTGREST_MAX_RESP_BYTES {
                return Err(ApiGatewayError::Upstream {
                    service_id,
                    reason: "PostgREST response exceeded 4 MiB gateway limit".to_string(),
                });
            }
            buf.extend_from_slice(&chunk);
        }

        Ok(ProxiedPostgrestResponse {
            status,
            headers: resp_headers,
            body: buf.freeze(),
            matched_cors_origin,
        })
    }

    /// Execute an Edge / Serverless HTTP SQL request after enforcing Bearer
    /// token hash verification, optional CIDR allowlist, and bounded concurrency.
    pub async fn execute_http_sql_request(
        &self,
        service_id: i32,
        req_headers: &http::HeaderMap,
        req_body: &HttpSqlRequest,
        client_ip: Option<IpAddr>,
    ) -> Result<HttpSqlResponse, ApiGatewayError> {
        let row = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or_else(|| ApiGatewayError::Disabled {
                service_id,
                reason: "Edge HTTP SQL is not configured for this service.".to_string(),
            })?;

        if !row.http_sql_enabled {
            return Err(ApiGatewayError::Disabled {
                service_id,
                reason: "Edge HTTP SQL is disabled for this service.".to_string(),
            });
        }

        check_optional_cidrs(&row.allowed_cidrs, client_ip)?;

        let expected_hash = row
            .http_sql_token_hash
            .as_deref()
            .ok_or_else(|| ApiGatewayError::Unauthorized("No HTTP SQL token has been minted".to_string()))?;
        let presented = extract_bearer_token(req_headers).ok_or_else(|| {
            ApiGatewayError::Unauthorized("Missing Authorization: Bearer <token> header".to_string())
        })?;
        if !verify_bearer_token_hash(presented, expected_hash) {
            return Err(ApiGatewayError::Unauthorized(
                "Invalid HTTP SQL bearer token".to_string(),
            ));
        }

        let sem = self.sql_semaphore(service_id).await;
        let _permit = sem
            .try_acquire_owned()
            .map_err(|_| ApiGatewayError::RateLimited { service_id })?;

        let (_service, pg) = self.load_eligible_postgres(service_id).await?;
        let role_name = row
            .http_sql_role_name
            .clone()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "HTTP SQL role not provisioned".to_string(),
            })?;
        let role_pw_enc = row
            .http_sql_role_password_encrypted
            .as_deref()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "HTTP SQL role password missing".to_string(),
            })?;
        let role_password = self.decrypt_secret(service_id, role_pw_enc)?;
        let mode = HttpSqlMode::parse(&row.http_sql_mode).unwrap_or(HttpSqlMode::ReadOnly);

        let target = PgHttpSqlTarget {
            service_id,
            host: "127.0.0.1".to_string(),
            port: pg.local_port,
            database: pg.database,
            role_name,
            role_password,
            mode,
            statement_timeout_ms: row.http_sql_statement_timeout_ms.clamp(500, 30_000) as u64,
            max_rows: row.http_sql_max_rows.clamp(1, 5000) as usize,
        };

        execute_http_sql(&target, req_body)
            .await
            .map_err(|e| match e {
                HttpSqlExecError::Validation(msg) | HttpSqlExecError::QueryFailed(msg) => {
                    ApiGatewayError::Validation(msg)
                }
                HttpSqlExecError::Timeout { timeout_ms } => ApiGatewayError::Timeout {
                    service_id,
                    reason: format!("SQL execution timed out after {timeout_ms}ms"),
                },
                HttpSqlExecError::Connection { service_id, reason } => {
                    ApiGatewayError::Upstream { service_id, reason }
                }
            })
    }

    /// Tear down any PostgREST sidecar & network for a service (called before
    /// deleting or stopping the parent database service).
    pub async fn stop_for_service(&self, service_id: i32) {
        let lock = self.service_lock(service_id).await;
        let _guard = lock.lock().await;
        self.running_sidecars.write().await.remove(&service_id);
        self.rest_semaphores.write().await.remove(&service_id);
        self.sql_semaphores.write().await.remove(&service_id);
        let pg_name = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .ok()
            .flatten()
            .map(|s| format!("postgres-{}", s.name));
        if let Some(docker) = self.docker_handle.get() {
            teardown_postgrest_sidecar(docker, service_id, pg_name.as_deref()).await;
        }
    }

    /// Reconcile a single service's enabled PostgREST sidecar (called after
    /// service start/restart so an enabled REST gateway is restored automatically).
    pub async fn reconcile_service(&self, service_id: i32) {
        if !self.local_workloads_enabled {
            return;
        }
        let enabled = external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .ok()
            .flatten()
            .is_some_and(|r| r.postgrest_enabled);
        if !enabled {
            return;
        }
        let mut drifted_live: Option<RunningPostgrestSidecar> = None;
        if let Some(docker) = self.docker_handle.get() {
            if let Some(live) = inspect_owned_running_port(docker, service_id).await {
                if live.matches_expected_image() {
                    self.running_sidecars.write().await.insert(service_id, live);
                    return;
                }
                info!(
                    service_id,
                    current_image = ?live.image,
                    target_image = postgrest::POSTGREST_IMAGE,
                    "PostgREST sidecar image differs from target; upgrading via reconcile"
                );
                drifted_live = Some(live);
            }
        }
        if let Err(e) = self
            .update_config(
                service_id,
                UpdateApiGatewayInput {
                    // Preserve persisted enabled intent inside the per-service lock
                    // so reconcile can never re-enable a concurrently disabled gateway.
                    postgrest_enabled: None,
                    postgrest_allow_unauthenticated: None,
                    postgrest_schemas: None,
                    postgrest_max_rows: None,
                    cors_allowed_origins: None,
                    http_sql_enabled: None,
                    http_sql_mode: None,
                    http_sql_statement_timeout_ms: None,
                    http_sql_max_rows: None,
                    allowed_cidrs: None,
                },
                true,
            )
            .await
        {
            // If upgrade failed before tearing down the previous sidecar (e.g.,
            // preflight rejected PG 13 or a missing schema), keep routing to
            // the still-running container if it is alive.
            if let Some(previous) = drifted_live {
                if let Some(docker) = self.docker_handle.get() {
                    if let Some(still_alive) = inspect_owned_running_port(docker, service_id).await {
                        self.running_sidecars
                            .write()
                            .await
                            .insert(service_id, still_alive);
                    } else {
                        let _ = previous;
                    }
                }
            }
            warn!(service_id, error = %e, "Failed reconciling PostgREST sidecar after service start");
        } else {
            info!(service_id, "Reconciled PostgREST sidecar");
        }
    }

    /// Reconcile all enabled PostgREST sidecars on control-plane startup.
    pub async fn reconcile_all_on_startup(&self) {
        if !self.local_workloads_enabled {
            return;
        }
        let rows = match external_service_api_gateways::Entity::find()
            .filter(external_service_api_gateways::Column::PostgrestEnabled.eq(true))
            .all(self.db.as_ref())
            .await
        {
            Ok(r) => r,
            Err(e) => {
                warn!(error = %e, "Failed loading enabled PostgREST gateways on startup");
                return;
            }
        };

        for row in rows {
            self.reconcile_service(row.service_id).await;
        }
    }

    /// Return the cached owned loopback port on the hot path (read-only lock,
    /// zero Docker calls per request); on cache miss, verify container ownership
    /// via Docker inspect with a bounded 3s timeout and update the cache only
    /// when changed.
    async fn resolve_verified_postgrest_port(&self, service_id: i32) -> Result<u16, ApiGatewayError> {
        if self.is_recreating_sidecar(service_id) {
            return Err(ApiGatewayError::Upstream {
                service_id,
                reason: "PostgREST sidecar is restarting; retry shortly".to_string(),
            });
        }
        if let Some(cached) = self.running_sidecars.read().await.get(&service_id) {
            return Ok(cached.loopback_port);
        }
        let docker = self
            .docker_handle
            .get()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "Docker is unavailable".to_string(),
            })?;
        let live = tokio::time::timeout(
            Duration::from_secs(3),
            inspect_owned_running_port(docker, service_id),
        )
        .await
        .map_err(|_| ApiGatewayError::Timeout {
            service_id,
            reason: "Timed out verifying PostgREST sidecar status".to_string(),
        })?;
        match live {
            Some(live) => {
                if self.is_recreating_sidecar(service_id) {
                    return Err(ApiGatewayError::Upstream {
                        service_id,
                        reason: "PostgREST sidecar is restarting; retry shortly".to_string(),
                    });
                }
                let port = live.loopback_port;
                self.running_sidecars.write().await.insert(service_id, live);
                Ok(port)
            }
            None => Err(ApiGatewayError::Upstream {
                service_id,
                reason: "PostgREST sidecar is not running".to_string(),
            }),
        }
    }

    fn check_support_reason(&self, service: &external_services::Model) -> Option<String> {
        if !self.local_workloads_enabled || service.node_id.is_some() {
            return Some(
                "PostgREST and Edge HTTP SQL currently support local standalone PostgreSQL services only."
                    .to_string(),
            );
        }
        if service.service_type != "postgres" {
            return Some(format!(
                "PostgREST and Edge HTTP SQL support PostgreSQL services only (got '{}').",
                service.service_type
            ));
        }
        if service.topology != "standalone" && !service.topology.is_empty() {
            return Some(
                "Clustered/HA PostgreSQL topologies are not yet supported by the local API gateway."
                    .to_string(),
            );
        }
        None
    }

    async fn load_eligible_postgres(
        &self,
        service_id: i32,
    ) -> Result<(external_services::Model, LocalPgDetails), ApiGatewayError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| ApiGatewayError::Database { service_id, source })?
            .ok_or(ApiGatewayError::ServiceNotFound { service_id })?;

        if let Some(reason) = self.check_support_reason(&service) {
            return Err(ApiGatewayError::Unsupported {
                service_id,
                name: service.name,
                reason,
            });
        }
        if service.status != "running" {
            return Err(ApiGatewayError::Validation(format!(
                "Service '{}' must be running to configure or use the API gateway.",
                service.name
            )));
        }

        let encrypted = service
            .config
            .as_deref()
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "Service configuration is missing".to_string(),
            })?;
        let plaintext = self.decrypt_secret(service_id, encrypted)?;
        let params: serde_json::Map<String, serde_json::Value> =
            serde_json::from_str(&plaintext).map_err(|e| ApiGatewayError::Upstream {
                service_id,
                reason: format!("Invalid service configuration JSON: {e}"),
            })?;

        let local_port = params
            .get("port")
            .and_then(|v| {
                v.as_u64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
            })
            .and_then(|p| u16::try_from(p).ok())
            .ok_or_else(|| ApiGatewayError::Upstream {
                service_id,
                reason: "PostgreSQL local port is missing from service config".to_string(),
            })?;
        let database = params
            .get("database")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("postgres")
            .to_string();
        let admin_user = params
            .get("username")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("postgres")
            .to_string();
        let admin_password = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let container_name = format!("postgres-{}", service.name);

        Ok((
            service,
            LocalPgDetails {
                service_id,
                container_name,
                local_port,
                database,
                admin_user,
                admin_password,
            },
        ))
    }

    fn encrypt_secret(&self, service_id: i32, plaintext: &str) -> Result<String, ApiGatewayError> {
        self.encryption_service
            .encrypt_string(plaintext)
            .map_err(|e| ApiGatewayError::Upstream {
                service_id,
                reason: format!("Failed encrypting gateway secret: {e}"),
            })
    }

    fn decrypt_secret(&self, service_id: i32, ciphertext: &str) -> Result<String, ApiGatewayError> {
        self.encryption_service
            .decrypt_string(ciphertext)
            .map_err(|e| ApiGatewayError::Upstream {
                service_id,
                reason: format!("Failed decrypting gateway secret: {e}"),
            })
    }
}

struct LocalPgDetails {
    service_id: i32,
    container_name: String,
    local_port: u16,
    database: String,
    admin_user: String,
    admin_password: String,
}

async fn connect_admin_pg(pg: &LocalPgDetails) -> Result<tokio_postgres::Client, ApiGatewayError> {
    let mut cfg = tokio_postgres::Config::new();
    cfg.host("127.0.0.1")
        .port(pg.local_port)
        .dbname(&pg.database)
        .user(&pg.admin_user)
        .password(&pg.admin_password)
        .connect_timeout(Duration::from_secs(5));
    let (client, conn) = tokio::time::timeout(
        Duration::from_secs(10),
        cfg.connect(tokio_postgres::NoTls),
    )
    .await
    .map_err(|_| ApiGatewayError::Timeout {
        service_id: pg.service_id,
        reason: "Timed out connecting to local PostgreSQL".to_string(),
    })?
    .map_err(|e| ApiGatewayError::Upstream {
        service_id: pg.service_id,
        reason: format!("Failed connecting to local PostgreSQL: {e}"),
    })?;
    tokio::spawn(async move {
        let _ = conn.await;
    });
    Ok(client)
}

/// Minimum PostgreSQL `server_version_num` supported by PostgREST v16 (PG 14.0).
const MIN_POSTGREST_V16_PG_VERSION_NUM: i32 = 140_000;

struct PostgrestPgCompat {
    extra_search_path: String,
}

fn validate_pg_version_for_postgrest(server_version_num: i32) -> Result<(), ApiGatewayError> {
    if server_version_num < MIN_POSTGREST_V16_PG_VERSION_NUM {
        let major = server_version_num / 10_000;
        return Err(ApiGatewayError::Validation(format!(
            "PostgREST v16 requires PostgreSQL 14 or newer (detected PostgreSQL {major}, server_version_num={server_version_num}). Upgrade PostgreSQL before enabling or updating PostgREST."
        )));
    }
    Ok(())
}

/// Return configured schema names that do not currently exist in PostgreSQL.
/// PostgREST v13+ fails at startup if any schema in `db-schemas` is absent, so
/// we surface a clear 400 validation error before starting the sidecar.
fn find_missing_pg_schemas(schemas_csv: &str, existing_schemas: &[String]) -> Vec<String> {
    schemas_csv
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .filter(|s| !existing_schemas.iter().any(|existing| existing == s))
        .map(str::to_string)
        .collect()
}

/// Verify PostgreSQL version (>= 14) and schema existence using an existing
/// admin client, returning the effective `db-extra-search-path` (`"public"`
/// when `public` exists, empty string otherwise).
async fn verify_postgrest_pg_compat_with_client(
    client: &tokio_postgres::Client,
    pg: &LocalPgDetails,
    schemas_csv: &str,
) -> Result<PostgrestPgCompat, ApiGatewayError> {
    let ver_row = tokio::time::timeout(
        Duration::from_secs(5),
        client.query_one("SELECT current_setting('server_version_num')::int", &[]),
    )
    .await
    .map_err(|_| ApiGatewayError::Timeout {
        service_id: pg.service_id,
        reason: "Timed out verifying PostgreSQL version for PostgREST".to_string(),
    })?
    .map_err(|e| ApiGatewayError::Upstream {
        service_id: pg.service_id,
        reason: format!("Failed checking PostgreSQL version for PostgREST: {e}"),
    })?;
    let server_version_num: i32 = ver_row.get(0);
    validate_pg_version_for_postgrest(server_version_num)?;

    let mut query_schemas: Vec<String> = schemas_csv
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect();
    if !query_schemas.iter().any(|s| s == "public") {
        query_schemas.push("public".to_string());
    }
    let existing_rows = tokio::time::timeout(
        Duration::from_secs(5),
        client.query(
            "SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname = ANY($1)",
            &[&query_schemas],
        ),
    )
    .await
    .map_err(|_| ApiGatewayError::Timeout {
        service_id: pg.service_id,
        reason: "Timed out verifying PostgREST schemas".to_string(),
    })?
    .map_err(|e| ApiGatewayError::Upstream {
        service_id: pg.service_id,
        reason: format!("Failed checking PostgreSQL schemas for PostgREST: {e}"),
    })?;
    let existing_schemas: Vec<String> = existing_rows
        .into_iter()
        .map(|row| row.get::<_, String>(0))
        .collect();
    let missing = find_missing_pg_schemas(schemas_csv, &existing_schemas);
    if !missing.is_empty() {
        return Err(ApiGatewayError::Validation(format!(
            "PostgreSQL schema(s) {} do not exist in database '{}'. Create them before enabling PostgREST.",
            missing.join(", "),
            pg.database
        )));
    }
    let extra_search_path = if existing_schemas.iter().any(|s| s == "public") {
        "public".to_string()
    } else {
        String::new()
    };
    Ok(PostgrestPgCompat { extra_search_path })
}

async fn verify_postgrest_pg_compatibility(
    pg: &LocalPgDetails,
    schemas_csv: &str,
) -> Result<PostgrestPgCompat, ApiGatewayError> {
    let client = connect_admin_pg(pg).await?;
    verify_postgrest_pg_compat_with_client(&client, pg, schemas_csv).await
}

/// Idempotently provision least-privilege PostgREST roles inside PostgreSQL.
/// `wc_anon` receives ONLY `USAGE` on configured schemas — no default table
/// grants, so operators control anonymous exposure via explicit GRANT / RLS.
/// Returns the verified `db-extra-search-path` value for `postgrest.conf`.
async fn provision_postgrest_roles(
    pg: &LocalPgDetails,
    schemas_csv: &str,
    authenticator_password: &str,
) -> Result<String, ApiGatewayError> {
    let client = connect_admin_pg(pg).await?;
    let compat = verify_postgrest_pg_compat_with_client(&client, pg, schemas_csv).await?;
    let esc_pw = authenticator_password.replace('\'', "''");
    let quoted_db = format!("\"{}\"", pg.database.replace('"', "\"\""));

    let mut sql = format!(
        "DO $$ BEGIN \
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_ANON}') THEN \
             CREATE ROLE {ROLE_ANON} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT; \
           END IF; \
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_AUTHENTICATED}') THEN \
             CREATE ROLE {ROLE_AUTHENTICATED} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT; \
           END IF; \
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_SERVICE}') THEN \
             CREATE ROLE {ROLE_SERVICE} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS NOINHERIT; \
           END IF; \
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wc_authenticator') THEN \
             CREATE ROLE wc_authenticator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '{esc_pw}'; \
           ELSE \
             ALTER ROLE wc_authenticator WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '{esc_pw}'; \
           END IF; \
         END $$; \
         GRANT CONNECT ON DATABASE {quoted_db} TO wc_authenticator; \
         GRANT {ROLE_ANON}, {ROLE_AUTHENTICATED}, {ROLE_SERVICE} TO wc_authenticator; \
         DO $$ BEGIN \
           IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'public') THEN \
             REVOKE CREATE ON SCHEMA public FROM {ROLE_ANON}, {ROLE_AUTHENTICATED}, wc_authenticator; \
           END IF; \
         END $$;"
    );

    for schema in schemas_csv.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        let q = format!("\"{}\"", schema.replace('"', "\"\""));
        sql.push_str(&format!(
            " GRANT USAGE ON SCHEMA {q} TO {ROLE_ANON}, {ROLE_AUTHENTICATED}, {ROLE_SERVICE}; \
              REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA {q} FROM {ROLE_ANON}, {ROLE_AUTHENTICATED}; \
              GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA {q} TO {ROLE_SERVICE}; \
              GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA {q} TO {ROLE_SERVICE}; \
              GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA {q} TO {ROLE_SERVICE}; \
              ALTER DEFAULT PRIVILEGES IN SCHEMA {q} GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {ROLE_SERVICE}; \
              ALTER DEFAULT PRIVILEGES IN SCHEMA {q} GRANT USAGE, SELECT ON SEQUENCES TO {ROLE_SERVICE}; \
              ALTER DEFAULT PRIVILEGES IN SCHEMA {q} GRANT EXECUTE ON FUNCTIONS TO {ROLE_SERVICE};"
        ));
    }

    tokio::time::timeout(Duration::from_secs(10), client.batch_execute(&sql))
        .await
        .map_err(|_| ApiGatewayError::Timeout {
            service_id: pg.service_id,
            reason: "Timed out provisioning PostgREST roles".to_string(),
        })?
        .map_err(|e| ApiGatewayError::Upstream {
            service_id: pg.service_id,
            reason: format!("Failed provisioning PostgREST roles: {e}"),
        })?;
    Ok(compat.extra_search_path)
}

/// Idempotently provision the dedicated Edge HTTP SQL role (`wc_sql_<id>`)
/// with `NOBYPASSRLS NOINHERIT`, role-level `statement_timeout`, revoked
/// function `EXECUTE` (blocking `SECURITY DEFINER` bypasses), and either
/// `read_only` (SELECT only) or `read_write` (DML only on `public`, never DDL).
async fn provision_http_sql_role(
    pg: &LocalPgDetails,
    role_name: &str,
    password: &str,
    mode: HttpSqlMode,
    statement_timeout_ms: i32,
) -> Result<(), ApiGatewayError> {
    let client = connect_admin_pg(pg).await?;
    let esc_pw = password.replace('\'', "''");
    let quoted_db = format!("\"{}\"", pg.database.replace('"', "\"\""));
    let bounded_timeout = statement_timeout_ms.clamp(500, 30_000);

    let grant_clause = match mode {
        HttpSqlMode::ReadOnly => format!(
            "REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM {role_name}; \
             REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM {role_name}; \
             GRANT SELECT ON ALL TABLES IN SCHEMA public TO {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE ON TABLES FROM {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO {role_name};"
        ),
        HttpSqlMode::ReadWrite => format!(
            "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {role_name}; \
             GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO {role_name};"
        ),
    };

    let sql = format!(
        "DO $$ BEGIN \
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role_name}') THEN \
             CREATE ROLE {role_name} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT PASSWORD '{esc_pw}'; \
           ELSE \
             ALTER ROLE {role_name} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT PASSWORD '{esc_pw}'; \
           END IF; \
         END $$; \
         ALTER ROLE {role_name} SET statement_timeout = '{bounded_timeout}ms'; \
         REVOKE CREATE ON SCHEMA public FROM {role_name}; \
         REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM {role_name}; \
         GRANT CONNECT ON DATABASE {quoted_db} TO {role_name}; \
         GRANT USAGE ON SCHEMA public TO {role_name}; \
         {grant_clause}"
    );

    tokio::time::timeout(Duration::from_secs(10), client.batch_execute(&sql))
        .await
        .map_err(|_| ApiGatewayError::Timeout {
            service_id: pg.service_id,
            reason: "Timed out provisioning HTTP SQL role".to_string(),
        })?
        .map_err(|e| ApiGatewayError::Upstream {
            service_id: pg.service_id,
            reason: format!("Failed provisioning HTTP SQL role: {e}"),
        })?;
    Ok(())
}

/// Revoke LOGIN on a managed gateway role when the feature is disabled.
async fn disable_pg_role_login(
    pg: &LocalPgDetails,
    role_name: &str,
) -> Result<(), ApiGatewayError> {
    let client = connect_admin_pg(pg).await?;
    let sql = format!(
        "DO $$ BEGIN \
           IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role_name}') THEN \
             ALTER ROLE {role_name} NOLOGIN; \
           END IF; \
         END $$;"
    );
    let _ = tokio::time::timeout(Duration::from_secs(5), client.batch_execute(&sql)).await;
    Ok(())
}

fn validate_pg_schema_list(raw: &str) -> Result<String, ApiGatewayError> {
    let mut out = Vec::new();
    for part in raw.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        let valid = part
            .bytes()
            .enumerate()
            .all(|(i, b)| {
                if i == 0 {
                    b.is_ascii_alphabetic() || b == b'_'
                } else {
                    b.is_ascii_alphanumeric() || b == b'_'
                }
            })
            && part.len() <= 63
            && !part.starts_with("pg_")
            && part != "information_schema";
        if !valid {
            return Err(ApiGatewayError::Validation(format!(
                "Invalid PostgreSQL schema name '{part}'"
            )));
        }
        if !out.contains(&part.to_string()) {
            out.push(part.to_string());
        }
    }
    if out.is_empty() {
        return Err(ApiGatewayError::Validation(
            "At least one PostgreSQL schema must be specified".to_string(),
        ));
    }
    Ok(out.join(","))
}

fn validate_cidr_list(list: &[String]) -> Result<Vec<String>, ApiGatewayError> {
    if list.len() > 64 {
        return Err(ApiGatewayError::Validation(
            "Maximum of 64 CIDR entries allowed".to_string(),
        ));
    }
    let mut normalized = Vec::with_capacity(list.len());
    for raw in list {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let parsed: IpNet = if trimmed.contains('/') {
            trimmed.parse().map_err(|_| {
                ApiGatewayError::Validation(format!("Invalid CIDR entry '{trimmed}'"))
            })?
        } else {
            let ip: IpAddr = trimmed.parse().map_err(|_| {
                ApiGatewayError::Validation(format!("Invalid IP address '{trimmed}'"))
            })?;
            IpNet::from(ip)
        };
        let s = parsed.to_string();
        if !normalized.contains(&s) {
            normalized.push(s);
        }
    }
    Ok(normalized)
}

fn check_optional_cidrs(
    cidrs_json: &str,
    client_ip: Option<IpAddr>,
) -> Result<(), ApiGatewayError> {
    let cidrs = serde_json::from_str::<Vec<String>>(cidrs_json).map_err(|e| {
        tracing::error!(error = %e, "Corrupted API gateway CIDR allowlist JSON; failing closed");
        ApiGatewayError::Forbidden(
            "API gateway CIDR allowlist configuration is invalid; access denied.".to_string(),
        )
    })?;
    if cidrs.is_empty() {
        return Ok(());
    }
    let ip = client_ip.ok_or_else(|| {
        ApiGatewayError::Forbidden("Client IP could not be verified against CIDR allowlist".to_string())
    })?;
    let allowed = cidrs
        .iter()
        .filter_map(|c| c.parse::<IpNet>().ok())
        .any(|net| net.contains(&ip));
    if !allowed {
        return Err(ApiGatewayError::Forbidden(format!(
            "Client IP '{ip}' is not in the configured API gateway CIDR allowlist"
        )));
    }
    Ok(())
}

fn extract_bearer_token(headers: &http::HeaderMap) -> Option<&str> {
    let raw = headers.get(http::header::AUTHORIZATION)?.to_str().ok()?;
    let (scheme, tok) = raw.split_once(' ')?;
    if scheme.eq_ignore_ascii_case("bearer") && !tok.trim().is_empty() {
        Some(tok.trim())
    } else {
        None
    }
}

fn parse_string_vec_json(raw: &str) -> Vec<String> {
    serde_json::from_str::<Vec<String>>(raw).unwrap_or_default()
}

fn random_hex(num_bytes: usize) -> String {
    let mut bytes = vec![0u8; num_bytes];
    let mut rng = rand::rng();
    rng.fill(&mut bytes[..]);
    hex::encode(bytes)
}

fn build_status_from_row(
    service_id: i32,
    service_type: &str,
    unsupported_reason: Option<String>,
    row: Option<&external_service_api_gateways::Model>,
    postgrest_running: bool,
) -> ApiGatewayStatus {
    let supported = unsupported_reason.is_none();
    ApiGatewayStatus {
        service_id,
        service_type: service_type.to_string(),
        supported,
        unsupported_reason,
        postgrest_enabled: row.is_some_and(|r| r.postgrest_enabled),
        postgrest_running,
        postgrest_allow_unauthenticated: row.is_some_and(|r| r.postgrest_allow_unauthenticated),
        postgrest_schemas: row
            .map(|r| r.postgrest_schemas.clone())
            .unwrap_or_else(|| "public".to_string()),
        postgrest_anon_role: row
            .map(|r| r.postgrest_anon_role.clone())
            .unwrap_or_else(|| ROLE_ANON.to_string()),
        postgrest_max_rows: row.map(|r| r.postgrest_max_rows).unwrap_or(1000),
        postgrest_has_jwt_secret: row
            .and_then(|r| r.postgrest_jwt_secret_encrypted.as_ref())
            .is_some(),
        postgrest_path: format!("/api/public/dbaas/{service_id}/rest"),
        cors_allowed_origins: row
            .map(|r| parse_string_vec_json(&r.cors_allowed_origins))
            .unwrap_or_default(),
        http_sql_enabled: row.is_some_and(|r| r.http_sql_enabled),
        http_sql_mode: row
            .map(|r| r.http_sql_mode.clone())
            .unwrap_or_else(|| HttpSqlMode::ReadOnly.as_str().to_string()),
        http_sql_has_token: row.and_then(|r| r.http_sql_token_hash.as_ref()).is_some(),
        http_sql_token_prefix: row.and_then(|r| r.http_sql_token_prefix.clone()),
        http_sql_statement_timeout_ms: row.map(|r| r.http_sql_statement_timeout_ms).unwrap_or(10_000),
        http_sql_max_rows: row.map(|r| r.http_sql_max_rows).unwrap_or(1000),
        http_sql_path: format!("/api/public/dbaas/{service_id}/sql"),
        allowed_cidrs: row
            .map(|r| parse_string_vec_json(&r.allowed_cidrs))
            .unwrap_or_default(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_pg_schema_names() {
        assert_eq!(validate_pg_schema_list("public, app_v1").unwrap(), "public,app_v1");
        assert!(validate_pg_schema_list("pg_catalog").is_err());
        assert!(validate_pg_schema_list("information_schema").is_err());
        assert!(validate_pg_schema_list("public; DROP TABLE x").is_err());
        assert!(validate_pg_schema_list("   ").is_err());
    }

    #[test]
    fn detects_missing_pg_schemas_for_postgrest_v16() {
        let existing = vec!["public".to_string(), "app_v1".to_string()];
        assert!(find_missing_pg_schemas("public,app_v1", &existing).is_empty());
        assert_eq!(
            find_missing_pg_schemas("public,api,analytics", &existing),
            vec!["api".to_string(), "analytics".to_string()]
        );
    }

    #[test]
    fn enforces_postgresql_14_minimum_for_postgrest_v16() {
        assert!(validate_pg_version_for_postgrest(130_016).is_err());
        assert!(validate_pg_version_for_postgrest(139_999).is_err());
        assert!(validate_pg_version_for_postgrest(140_000).is_ok());
        assert!(validate_pg_version_for_postgrest(180_006).is_ok());
    }

    #[test]
    fn sidecar_recreate_guard_marks_and_clears_on_drop() {
        let recreating = Arc::new(StdMutex::new(HashSet::new()));
        {
            let _guard = SidecarRecreateGuard::enter(&recreating, 42);
            assert!(recreating.lock().unwrap().contains(&42));
            assert!(!recreating.lock().unwrap().contains(&7));
        }
        assert!(!recreating.lock().unwrap().contains(&42));
    }

    #[test]
    fn checks_optional_cidr_allowlist() {
        assert!(check_optional_cidrs("[]", None).is_ok());
        assert!(check_optional_cidrs(r#"["203.0.113.0/24"]"#, Some("203.0.113.42".parse().unwrap())).is_ok());
        assert!(check_optional_cidrs(r#"["203.0.113.0/24"]"#, Some("198.51.100.5".parse().unwrap())).is_err());
        assert!(check_optional_cidrs(r#"["203.0.113.0/24"]"#, None).is_err());
    }
}
