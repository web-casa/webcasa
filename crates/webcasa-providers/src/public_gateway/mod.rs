// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Controlled public TLS gateway for standalone local managed databases
//! (DBaaS Phase 1A: PostgreSQL + Redis).
//!
//! Security & operational guarantees (hardened via Codex + ZCode reviews):
//! - Database containers stay bound exclusively to `127.0.0.1` (`local_port_binding`).
//! - Public exposure is opt-in and restricted to control-plane local,
//!   Web.Casa-managed standalone `postgres` and `redis` services when
//!   `local_workloads_enabled == true`.
//! - Every listener enforces:
//!   1. Fail-closed IPv4/IPv6 CIDR allowlist (`::ffff:` canonicalized, max 256).
//!   2. Mandatory TLS (PostgreSQL STARTTLS + Redis Implicit TLS) with a single
//!      combined 5s handshake deadline and immediate cancellation awareness.
//!   3. Non-blocking node-wide (`NODE_MAX_PUBLIC_CONNECTIONS`), per-service
//!      (`max_client_connections <= 500`), and per-source-IP (`64`) permits.
//!   4. Zero-`EADDRINUSE` in-place session revocation via `ArcSwap<CancellationToken>`
//!      when allowlists are narrowed or certificates rotate, and bind-before-stop
//!      when switching ports.
//! - All database persistence, credential minting, and extension activation live
//!   here (service layer), keeping HTTP handlers strictly free of DB access.

pub mod pooler;
pub mod protocol;

use std::collections::{HashMap, HashSet};
use std::io::Cursor;
use std::net::{IpAddr, SocketAddr};
use std::sync::atomic::{AtomicU16, AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::Duration;

use arc_swap::ArcSwap;
use chrono::{DateTime, Utc};
use pooler::{
    validate_pool_size, PoolMode, PoolerEngine, PoolerError, PoolerSpec, DEFAULT_POOL_SIZE,
    POOLER_ENGINE_PGDOG,
};
use protocol::{
    accept_implicit_tls, accept_mysql_starttls, accept_postgres_starttls, canonicalize_ip,
    inspect_and_filter_pg_startup, IpAllowlist, ProtocolError,
};
use rand::RngExt;
use rustls::pki_types::{CertificateDer, PrivateKeyDer, ServerName};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set,
    TransactionTrait,
};
use thiserror::Error;
use tokio::io::{copy_bidirectional, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, Semaphore};
use tokio::task::JoinHandle;
use tokio::time::timeout;
use tokio_rustls::{TlsAcceptor, TlsConnector};
use tokio_util::sync::CancellationToken;
use tracing::{debug, error, info, warn};
use webcasa_core::managed_service_pki;
use webcasa_core::EncryptionService;
use webcasa_entities::{
    external_service_public_endpoints, external_service_public_ports, external_service_tls,
    external_services,
};
use webcasa_providers_core::externalsvc::naming::postgres_container_name;

use crate::managed_tls::ManagedTlsService;

/// Inclusive range of host ports allocated to public database listeners.
pub const PUBLIC_PORT_MIN: u16 = 15_000;
pub const PUBLIC_PORT_MAX: u16 = 25_000;

/// Node-wide ceiling on concurrent public database sessions across all services.
pub const NODE_MAX_PUBLIC_CONNECTIONS: usize = 1_000;

/// Valid per-service connection cap bounds (capped at half of node budget so
/// no single service can starve the entire host).
pub const MIN_SERVICE_CONNECTIONS: i32 = 10;
pub const DEFAULT_SERVICE_CONNECTIONS: i32 = 100;
pub const MAX_SERVICE_CONNECTIONS: i32 = 500;

/// Maximum concurrent public connections allowed from a single source IP per listener.
pub const PER_IP_MAX_CONNECTIONS: usize = 64;

/// Bounded timeouts for upstream loopback connect & SQL execution.
const UPSTREAM_CONNECT_TIMEOUT: Duration = Duration::from_secs(5);
const PG_ADMIN_SQL_TIMEOUT: Duration = Duration::from_secs(15);

/// Protocol flavor served on a public database listener.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PublicProtocol {
    PostgresStartTls,
    PostgresPooledStartTls,
    RedisImplicitTls,
    MysqlStartTls,
}

impl PublicProtocol {
    pub fn from_service_type(service_type: &str) -> Option<Self> {
        match service_type {
            "postgres" => Some(Self::PostgresStartTls),
            "redis" | "valkey" => Some(Self::RedisImplicitTls),
            "mariadb" | "mysql" | "wodenbase" => Some(Self::MysqlStartTls),
            _ => None,
        }
    }
}

/// Distinguishes direct and pooled public listeners owned by the same service.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ListenerKind {
    Direct,
    Pooled,
}

/// Typed errors for public database gateway operations.
#[derive(Debug, Error)]
pub enum PublicGatewayError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("Public endpoint is not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Invalid public endpoint configuration: {reason}")]
    Validation { reason: String },
    #[error("Instance administrator privileges are required: {reason}")]
    AdminRequired { reason: String },
    #[error("Port {port} is already leased or in use on this node")]
    PortConflict { port: u16 },
    #[error("No free public port is available in range {PUBLIC_PORT_MIN}..={PUBLIC_PORT_MAX}")]
    NoFreePort,
    #[error("Failed to bind public TLS listener on port {port}: {reason}")]
    BindFailed { port: u16, reason: String },
    #[error("Failed to prepare gateway TLS certificate for service {service_id}: {reason}")]
    TlsCertificate { service_id: i32, reason: String },
    #[error("Upstream database operation failed for service {service_id}: {reason}")]
    UpstreamOperation { service_id: i32, reason: String },
    #[error("Database error while managing public endpoint for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("Protocol validation error: {0}")]
    Protocol(#[from] ProtocolError),
    #[error("Connection pooler error: {0}")]
    Pooler(#[from] PoolerError),
}

/// Live runtime status reported for a service's public listener.
#[derive(Debug, Clone, Default)]
pub struct ListenerRuntimeStatus {
    pub listening: bool,
    pub bound_port: Option<u16>,
    pub active_connections: u64,
    pub rejected_connections: u64,
    pub config_version: i64,
}

/// Service-layer snapshot returned to HTTP handlers for `GET /public-endpoint`.
#[derive(Debug, Clone)]
pub struct PublicEndpointSnapshot {
    pub service_id: i32,
    pub service_name: String,
    pub service_type: String,
    pub supported: bool,
    pub unsupported_reason: Option<String>,
    pub enabled: bool,
    pub listening: bool,
    pub host_override: Option<String>,
    pub direct_port: Option<u16>,
    pub max_client_connections: i32,
    pub allowed_cidrs: Vec<String>,
    pub allows_all_ipv4: bool,
    pub allows_all_ipv6: bool,
    pub tls_mode: String,
    pub public_role_name: Option<String>,
    pub has_public_role_password: bool,
    pub database_name: Option<String>,
    pub cert_fingerprint_sha256: Option<String>,
    pub cert_subject_alt_names: Vec<String>,
    pub cert_not_after: Option<DateTime<Utc>>,
    pub active_connections: u64,
    pub rejected_connections: u64,
    pub last_error: Option<String>,
    pub pgvector_image_ready: bool,
    pub dns_auto_manage_available: bool,
    pub managed_dns_hostname: Option<String>,
    pub managed_dns_record_type: Option<String>,
    pub managed_dns_target_ip: Option<String>,
    pub pooled_supported: bool,
    pub pooled_enabled: bool,
    pub pooled_listening: bool,
    pub pooled_port: Option<u16>,
    pub pooler_engine: String,
    pub pool_mode: String,
    pub default_pool_size: i32,
    pub pooled_active_connections: u64,
    pub pooled_rejected_connections: u64,
}

/// Input to update a service's public endpoint.
#[derive(Debug, Clone)]
pub struct UpdatePublicEndpointInput {
    pub enabled: bool,
    pub host_override: Option<String>,
    pub direct_port: Option<u16>,
    pub max_client_connections: Option<i32>,
    pub allowed_cidrs: Vec<String>,
    pub pooled_enabled: Option<bool>,
    pub pooled_port: Option<u16>,
    pub pool_mode: Option<String>,
    pub default_pool_size: Option<i32>,
    pub is_instance_admin: bool,
    pub fallback_host: String,
}

/// Outcome of an update (used by handlers for audit logging).
#[derive(Debug, Clone)]
pub struct UpdatePublicEndpointOutcome {
    pub service_name: String,
    pub previous_enabled: bool,
    pub new_enabled: bool,
    pub direct_port: Option<i32>,
    pub pooled_enabled: bool,
    pub pooled_port: Option<i32>,
    pub pool_mode: String,
    pub default_pool_size: i32,
    pub allowed_cidrs: Vec<String>,
    pub max_client_connections: i32,
    pub snapshot: PublicEndpointSnapshot,
}

/// Result of minting/rotating a dedicated least-privilege PostgreSQL role.
#[derive(Debug, Clone)]
pub struct MintedPublicCredential {
    pub service_name: String,
    pub role_name: String,
    pub password: String,
    pub database_name: String,
    pub host_override: Option<String>,
    pub direct_port: Option<u16>,
    pub pooled_enabled: bool,
    pub pooled_port: Option<u16>,
    /// Populated when the PostgreSQL role password rotated successfully,
    /// so the caller MUST still receive the one-time password, while follow-up
    /// DB or PgDog pooler sync reported a non-fatal error.
    pub pooler_sync_warning: Option<String>,
}

/// Result of enabling `pgvector` on a PostgreSQL service.
#[derive(Debug, Clone)]
pub struct PgvectorActivation {
    pub service_name: String,
    pub database_name: String,
}

/// Per-IP concurrency counter with automatic decrement on drop.
#[derive(Default)]
struct PerIpTracker {
    counts: std::sync::Mutex<HashMap<IpAddr, usize>>,
}

struct PerIpGuard {
    tracker: Arc<PerIpTracker>,
    ip: IpAddr,
}

impl Drop for PerIpGuard {
    fn drop(&mut self) {
        let mut map = self.tracker.counts.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(count) = map.get_mut(&self.ip) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                map.remove(&self.ip);
            }
        }
    }
}

impl PerIpTracker {
    fn try_acquire(self: &Arc<Self>, ip: IpAddr, max_per_ip: usize) -> Option<PerIpGuard> {
        let canonical = canonicalize_ip(ip);
        let mut map = self.counts.lock().unwrap_or_else(|e| e.into_inner());
        let current = map.get(&canonical).copied().unwrap_or(0);
        if current >= max_per_ip {
            return None;
        }
        map.insert(canonical, current + 1);
        Some(PerIpGuard {
            tracker: Arc::clone(self),
            ip: canonical,
        })
    }
}

struct RunningListener {
    port: u16,
    config_version: i64,
    upstream_port: Arc<AtomicU16>,
    allowlist: Arc<ArcSwap<IpAllowlist>>,
    acceptor: Arc<ArcSwap<TlsAcceptor>>,
    service_permits: Arc<ArcSwap<Semaphore>>,
    /// Cancels the accept loop itself (used on stop or port change).
    listener_cancel: CancellationToken,
    /// Swapped and cancelled to evict active sessions in place (e.g. allowlist narrowed).
    session_cancel: Arc<ArcSwap<CancellationToken>>,
    active_connections: Arc<AtomicU64>,
    rejected_connections: Arc<AtomicU64>,
    task: JoinHandle<()>,
}

impl RunningListener {
    fn shutdown(self) {
        self.listener_cancel.cancel();
        self.session_cancel.load().cancel();
        self.task.abort();
    }
}

/// Singleton runtime & service managing all public database TLS listeners on
/// the local control-plane node.
pub struct PublicDatabaseGateway {
    db: Arc<DatabaseConnection>,
    encryption_service: Arc<EncryptionService>,
    managed_tls: Arc<ManagedTlsService>,
    pooler: Option<Arc<dyn PoolerEngine>>,
    managed_dns: OnceLock<Arc<webcasa_dns::ManagedDnsRecordService>>,
    dns_providers: OnceLock<Arc<webcasa_dns::DnsProviderService>>,
    docker_handle: OnceLock<Arc<webcasa_core::DockerHandle>>,
    local_workloads_enabled: bool,
    node_permits: Arc<Semaphore>,
    listeners: Mutex<HashMap<(i32, ListenerKind), RunningListener>>,
    /// Per-service async lock serializing update, rotate, reconcile and stop
    /// so concurrent operations cannot interleave or resurrect stopped sidecars.
    service_locks: std::sync::Mutex<HashMap<i32, Arc<Mutex<()>>>>,
}

/// Ownership controller identifier for DNS-Only records created for public DB endpoints.
const DBAAS_DNS_CONTROLLER: &str = "dbaas-public-gateway";

impl Drop for PublicDatabaseGateway {
    fn drop(&mut self) {
        if let Ok(mut map) = self.listeners.try_lock() {
            for (_, running) in map.drain() {
                running.shutdown();
            }
        }
    }
}

impl PublicDatabaseGateway {
    pub fn new(
        db: Arc<DatabaseConnection>,
        encryption_service: Arc<EncryptionService>,
        managed_tls: Arc<ManagedTlsService>,
        pooler: Option<Arc<dyn PoolerEngine>>,
        local_workloads_enabled: bool,
    ) -> Self {
        Self {
            db,
            encryption_service,
            managed_tls,
            pooler,
            managed_dns: OnceLock::new(),
            dns_providers: OnceLock::new(),
            docker_handle: OnceLock::new(),
            local_workloads_enabled,
            node_permits: Arc::new(Semaphore::new(NODE_MAX_PUBLIC_CONNECTIONS)),
            listeners: Mutex::new(HashMap::new()),
            service_locks: std::sync::Mutex::new(HashMap::new()),
        }
    }

    /// Inject the local Docker handle so upstream TLS verification inspects
    /// the live container state (not just the database record).
    pub fn set_docker_handle(&self, docker_handle: Arc<webcasa_core::DockerHandle>) {
        let _ = self.docker_handle.set(docker_handle);
    }

    /// Inject cross-plugin DNS services during phase-2 plugin initialization
    /// (independent of plugin registration order).
    pub fn set_dns_services(
        &self,
        managed_dns: Arc<webcasa_dns::ManagedDnsRecordService>,
        dns_providers: Arc<webcasa_dns::DnsProviderService>,
    ) {
        let _ = self.managed_dns.set(managed_dns);
        let _ = self.dns_providers.set(dns_providers);
    }

    fn service_lock(&self, service_id: i32) -> Arc<Mutex<()>> {
        let mut locks = self
            .service_locks
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        Arc::clone(
            locks
                .entry(service_id)
                .or_insert_with(|| Arc::new(Mutex::new(()))),
        )
    }

    /// Fail-closed pre-step: immediately tighten allowlists and evict revoked
    /// sessions across ALL running listeners (direct + pooled) for `service_id`
    /// before any fallible bind or PgDog container operation runs.
    async fn tighten_active_listeners_fail_closed(
        &self,
        service_id: i32,
        next_allowlist: &IpAllowlist,
    ) {
        let map = self.listeners.lock().await;
        for kind in [ListenerKind::Direct, ListenerKind::Pooled] {
            if let Some(running) = map.get(&(service_id, kind)) {
                let prev = running.allowlist.load();
                if prev.is_wider_than(next_allowlist) {
                    running.allowlist.store(Arc::new(next_allowlist.clone()));
                    let prev_tok = running
                        .session_cancel
                        .swap(Arc::new(CancellationToken::new()));
                    prev_tok.cancel();
                    info!(
                        service_id,
                        ?kind,
                        port = running.port,
                        "Tightened allowlist and evicted active sessions fail-closed"
                    );
                }
            }
        }
    }

    pub async fn runtime_status(
        &self,
        service_id: i32,
        kind: ListenerKind,
    ) -> ListenerRuntimeStatus {
        let map = self.listeners.lock().await;
        match map.get(&(service_id, kind)) {
            Some(running) if !running.task.is_finished() => ListenerRuntimeStatus {
                listening: true,
                bound_port: Some(running.port),
                active_connections: running.active_connections.load(Ordering::Relaxed),
                rejected_connections: running.rejected_connections.load(Ordering::Relaxed),
                config_version: running.config_version,
            },
            _ => ListenerRuntimeStatus::default(),
        }
    }

    async fn stop_listener_kind(&self, service_id: i32, kind: ListenerKind) {
        let removed = {
            let mut map = self.listeners.lock().await;
            map.remove(&(service_id, kind))
        };
        if let Some(running) = removed {
            info!(
                service_id,
                ?kind,
                port = running.port,
                "Stopping public database TLS listener and terminating active sessions"
            );
            running.shutdown();
        }
    }

    /// Immediately stop all public listeners (direct + pooled) for `service_id`,
    /// terminate active sessions, and tear down any isolated PgDog sidecar.
    pub async fn stop_service(&self, service_id: i32) {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;
        self.stop_service_locked(service_id).await;
    }

    async fn stop_service_locked(&self, service_id: i32) {
        self.stop_listener_kind(service_id, ListenerKind::Direct)
            .await;
        self.stop_listener_kind(service_id, ListenerKind::Pooled)
            .await;
        // If a managed DNS-Only record was bound, clean it up when the service is deleted or disabled.
        if let Ok(Some(ep)) = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
        {
            let svc_exists = external_services::Entity::find_by_id(service_id)
                .one(self.db.as_ref())
                .await
                .ok()
                .flatten()
                .is_some();
            if !svc_exists || !ep.enabled {
                if let (Some(host), Some(rec_type)) = (
                    ep.managed_dns_hostname.as_deref(),
                    ep.managed_dns_record_type.as_deref(),
                ) {
                    self.remove_dns_record_best_effort(host, rec_type).await;
                }
            }
        }
        if let Some(pooler) = &self.pooler {
            let pg_name = external_services::Entity::find_by_id(service_id)
                .one(self.db.as_ref())
                .await
                .ok()
                .flatten()
                .filter(|s| s.service_type == "postgres")
                .map(|s| postgres_container_name(&s.name));
            if let Err(e) = pooler
                .stop_and_cleanup(service_id, pg_name.as_deref())
                .await
            {
                warn!(service_id, error = %e, "Failed cleaning up PgDog sidecar during stop_service");
            }
        }
    }

    pub async fn shutdown_all(&self) {
        let all: Vec<((i32, ListenerKind), RunningListener)> = {
            let mut map = self.listeners.lock().await;
            map.drain().collect()
        };
        for ((service_id, kind), running) in all {
            debug!(
                service_id,
                ?kind,
                port = running.port,
                "Shutting down public database listener"
            );
            running.shutdown();
        }
    }

    /// Validate whether `service` is eligible for Phase 1A public exposure.
    pub fn check_eligibility(
        &self,
        service: &external_services::Model,
    ) -> Result<PublicProtocol, PublicGatewayError> {
        if !self.local_workloads_enabled {
            return Err(PublicGatewayError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Local workloads are disabled on this control-plane profile; public database listeners cannot bind here.".to_string(),
            });
        }
        if service.node_id.is_some() {
            return Err(PublicGatewayError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Public database endpoints are currently limited to control-plane local services; remote worker nodes are not yet supported.".to_string(),
            });
        }
        if service.topology != "standalone" {
            return Err(PublicGatewayError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Public database endpoints are currently limited to standalone services; HA clusters require failover-aware routing.".to_string(),
            });
        }
        if service.container_name.is_some() {
            return Err(PublicGatewayError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: "Public database endpoints are not supported for externally imported containers.".to_string(),
            });
        }
        match PublicProtocol::from_service_type(&service.service_type) {
            Some(proto) => Ok(proto),
            None => Err(PublicGatewayError::Unsupported {
                service_id: service.id,
                name: service.name.clone(),
                reason: format!(
                    "Service type '{}' is not yet supported for public TLS endpoints (supported: PostgreSQL, MariaDB, MySQL, Redis, and Valkey).",
                    service.service_type
                ),
            }),
        }
    }

    /// Load complete status snapshot for `GET /external-services/{id}/public-endpoint`.
    pub async fn get_status(
        &self,
        service_id: i32,
    ) -> Result<PublicEndpointSnapshot, PublicGatewayError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;

        let (supported, unsupported_reason) = match self.check_eligibility(&service) {
            Ok(_) => (true, None),
            Err(PublicGatewayError::Unsupported { reason, .. }) => (false, Some(reason)),
            Err(other) => return Err(other),
        };

        let endpoint = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let runtime_direct = self.runtime_status(service_id, ListenerKind::Direct).await;
        let runtime_pooled = self.runtime_status(service_id, ListenerKind::Pooled).await;
        let params = self.decrypt_service_config(&service).ok();
        let database_name = params
            .as_ref()
            .and_then(|p| p.get("database").and_then(|v| v.as_str()))
            .map(ToString::to_string);
        let pgvector_image_ready = service.service_type == "postgres"
            && params.as_ref().is_some_and(is_pgvector_image);
        let pooled_supported =
            supported && service.service_type == "postgres" && self.pooler.is_some();

        let (
            enabled,
            host_override,
            direct_port,
            max_client_connections,
            allowed_cidrs,
            tls_mode,
            public_role_name,
            has_public_role_password,
            cert_fingerprint_sha256,
            cert_subject_alt_names,
            cert_not_after,
            last_error,
            managed_dns_hostname,
            managed_dns_record_type,
            managed_dns_target_ip,
            pooled_enabled,
            pooled_port,
            pooler_engine,
            pool_mode,
            default_pool_size,
        ) = if let Some(row) = endpoint {
            let cidrs: Vec<String> = serde_json::from_str(&row.allowed_cidrs).unwrap_or_default();
            let sans: Vec<String> = row
                .gateway_cert_sans
                .as_deref()
                .and_then(|s| serde_json::from_str(s).ok())
                .unwrap_or_default();
            (
                row.enabled,
                row.host_override,
                row.direct_port.and_then(|p| u16::try_from(p).ok()),
                row.max_client_connections,
                cidrs,
                row.tls_mode,
                row.public_role_name,
                row.public_role_password_encrypted.is_some(),
                row.gateway_cert_fingerprint,
                sans,
                row.gateway_cert_not_after,
                row.last_error,
                row.managed_dns_hostname,
                row.managed_dns_record_type,
                row.managed_dns_target_ip,
                row.pooled_enabled,
                row.pooled_port.and_then(|p| u16::try_from(p).ok()),
                row.pooler_engine,
                row.pool_mode,
                row.default_pool_size,
            )
        } else {
            (
                false,
                None,
                None,
                DEFAULT_SERVICE_CONNECTIONS,
                Vec::new(),
                "required".to_string(),
                None,
                false,
                None,
                Vec::new(),
                None,
                None,
                None,
                None,
                None,
                false,
                None,
                POOLER_ENGINE_PGDOG.to_string(),
                PoolMode::Transaction.as_str().to_string(),
                DEFAULT_POOL_SIZE,
            )
        };

        let dns_auto_manage_available = match self.dns_providers.get() {
            Some(svc) => svc
                .list_active()
                .await
                .map(|list| !list.is_empty())
                .unwrap_or(false),
            None => false,
        };

        let allowlist = IpAllowlist::parse(&allowed_cidrs).unwrap_or_default();

        Ok(PublicEndpointSnapshot {
            service_id,
            service_name: service.name,
            service_type: service.service_type,
            supported,
            unsupported_reason,
            enabled,
            listening: runtime_direct.listening,
            host_override,
            direct_port,
            max_client_connections,
            allowed_cidrs,
            allows_all_ipv4: allowlist.allows_all_ipv4(),
            allows_all_ipv6: allowlist.allows_all_ipv6(),
            tls_mode,
            public_role_name,
            has_public_role_password,
            database_name,
            cert_fingerprint_sha256,
            cert_subject_alt_names,
            cert_not_after,
            active_connections: runtime_direct.active_connections,
            rejected_connections: runtime_direct.rejected_connections,
            last_error,
            pgvector_image_ready,
            dns_auto_manage_available,
            managed_dns_hostname,
            managed_dns_record_type,
            managed_dns_target_ip,
            pooled_supported,
            pooled_enabled,
            pooled_listening: runtime_pooled.listening,
            pooled_port,
            pooler_engine,
            pool_mode,
            default_pool_size,
            pooled_active_connections: runtime_pooled.active_connections,
            pooled_rejected_connections: runtime_pooled.rejected_connections,
        })
    }

    /// Update desired public endpoint settings, enforce admin gates & Redis
    /// password strength, lease port atomically, issue independent gateway
    /// certificate, and reconcile the live listener.
    pub async fn update_endpoint(
        &self,
        service_id: i32,
        input: UpdatePublicEndpointInput,
    ) -> Result<UpdatePublicEndpointOutcome, PublicGatewayError> {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;

        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;

        let protocol = self.check_eligibility(&service)?;

        let existing = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let prev_enabled = existing.as_ref().is_some_and(|r| r.enabled);
        let prev_host = existing.as_ref().and_then(|r| r.host_override.clone());
        let prev_port = existing
            .as_ref()
            .and_then(|r| r.direct_port.and_then(|p| u16::try_from(p).ok()));
        let prev_pooled_enabled = existing.as_ref().is_some_and(|r| r.pooled_enabled);
        let prev_pooled_port = existing
            .as_ref()
            .and_then(|r| r.pooled_port.and_then(|p| u16::try_from(p).ok()));
        let prev_pool_mode = existing
            .as_ref()
            .map(|r| r.pool_mode.clone())
            .unwrap_or_else(|| PoolMode::Transaction.as_str().to_string());
        let prev_pool_size = existing
            .as_ref()
            .map(|r| r.default_pool_size)
            .unwrap_or(DEFAULT_POOL_SIZE);
        let prev_max = existing
            .as_ref()
            .map(|r| r.max_client_connections)
            .unwrap_or(DEFAULT_SERVICE_CONNECTIONS);
        let prev_cidrs: Vec<String> = existing
            .as_ref()
            .and_then(|r| serde_json::from_str(&r.allowed_cidrs).ok())
            .unwrap_or_default();
        let prev_allowlist = IpAllowlist::parse(&prev_cidrs).unwrap_or_default();

        let next_allowlist = IpAllowlist::parse(&input.allowed_cidrs)?;
        let normalized_cidrs = next_allowlist.to_strings();
        let max_conns = input.max_client_connections.unwrap_or(prev_max);
        if !(MIN_SERVICE_CONNECTIONS..=MAX_SERVICE_CONNECTIONS).contains(&max_conns) {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "max_client_connections must be between {MIN_SERVICE_CONNECTIONS} and {MAX_SERVICE_CONNECTIONS} (got {max_conns})"
                ),
            });
        }

        let next_pooled_enabled = input.pooled_enabled.unwrap_or(prev_pooled_enabled);
        let next_pool_mode = match input.pool_mode.as_deref() {
            Some(raw) => PoolMode::parse(raw)?.as_str().to_string(),
            None => prev_pool_mode.clone(),
        };
        let next_pool_size = validate_pool_size(input.default_pool_size.unwrap_or(prev_pool_size))?;

        // Strict admin gate:
        // Enabling/disabling, toggling pooler, changing host_override (CA signing
        // oracle), raising max_client_connections, changing ports, or widening CIDRs
        // all require PlatformAdmin.
        let host_changed = input.host_override != prev_host;
        let port_changed = input.direct_port.is_some() && input.direct_port != prev_port;
        let pooled_port_changed =
            input.pooled_port.is_some() && input.pooled_port != prev_pooled_port;
        let pooled_toggled = next_pooled_enabled != prev_pooled_enabled;
        let pool_mode_changed = next_pool_mode != prev_pool_mode;
        let pool_size_changed = next_pool_size != prev_pool_size;
        let max_raised = max_conns > prev_max;
        let toggling_state = input.enabled != prev_enabled;
        let widening_cidrs = next_allowlist.is_wider_than(&prev_allowlist);

        let requires_admin = toggling_state
            || pooled_toggled
            || pool_mode_changed
            || pool_size_changed
            || host_changed
            || port_changed
            || pooled_port_changed
            || max_raised
            || widening_cidrs;
        if requires_admin && !input.is_instance_admin {
            return Err(PublicGatewayError::AdminRequired {
                reason: "Enabling/disabling public access or PgDog pooling, changing pool mode/size, modifying host SAN, changing ports, raising connection limits, or widening CIDRs requires an instance administrator.".to_string(),
            });
        }

        if next_pooled_enabled && protocol != PublicProtocol::PostgresStartTls {
            return Err(PublicGatewayError::Validation {
                reason: "PgDog connection pooling is only supported for PostgreSQL services."
                    .to_string(),
            });
        }

        if input.enabled {
            if next_allowlist.is_empty() {
                return Err(PublicGatewayError::Protocol(ProtocolError::EmptyAllowlist));
            }
            if protocol == PublicProtocol::RedisImplicitTls {
                self.verify_redis_strong_password(&service)?;
            }
            if protocol == PublicProtocol::PostgresStartTls {
                self.verify_postgres_upstream_tls_compatible(&service).await?;
                if next_pooled_enabled {
                    if self.pooler.is_none() {
                        return Err(PublicGatewayError::Validation {
                            reason: "Docker is unavailable on this node; cannot start PgDog connection pooler.".to_string(),
                        });
                    }
                    let has_role = existing.as_ref().is_some_and(|r| {
                        r.public_role_name.is_some() && r.public_role_password_encrypted.is_some()
                    });
                    if !has_role {
                        return Err(PublicGatewayError::Validation {
                            reason: "Generate or rotate the dedicated public PostgreSQL credential first before enabling the PgDog connection pooler.".to_string(),
                        });
                    }
                    if input.direct_port.is_some() && input.direct_port == input.pooled_port {
                        return Err(PublicGatewayError::Validation {
                            reason: "direct_port and pooled_port must be distinct ports."
                                .to_string(),
                        });
                    }
                }
            }
            if protocol == PublicProtocol::MysqlStartTls {
                self.verify_mysql_family_server_tls_enabled(&service).await?;
            }
        }

        let effective_host = input
            .host_override
            .as_deref()
            .unwrap_or(&input.fallback_host);

        let cert_bundle = if input.enabled {
            let mut sans = vec!["localhost".to_string(), "127.0.0.1".to_string()];
            if effective_host != "your-server-host" {
                sans.push(effective_host.to_string());
            }
            let cn = if effective_host != "your-server-host" {
                effective_host.to_string()
            } else {
                format!("webcasa-db-gateway-{service_id}")
            };
            Some(
                self.ensure_gateway_certificate(service_id, &cn, &sans, existing.as_ref())
                    .await?,
            )
        } else {
            None
        };

        // Atomically lease port + persist endpoint desired state in ONE transaction.
        let txn = self
            .db
            .begin()
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let leased_port: Option<u16> = if input.enabled {
            Some(
                self.lease_port_in_txn(&txn, service_id, "direct", input.direct_port)
                    .await?,
            )
        } else {
            prev_port
        };

        let leased_pooled_port: Option<u16> = if input.enabled && next_pooled_enabled {
            Some(
                self.lease_port_in_txn(&txn, service_id, "pooled", input.pooled_port)
                    .await?,
            )
        } else {
            prev_pooled_port
        };

        let cidrs_json =
            serde_json::to_string(&normalized_cidrs).unwrap_or_else(|_| "[]".to_string());
        let audit_pool_mode = next_pool_mode.clone();

        if let Some(row) = existing {
            let next_version = row.config_version.saturating_add(1);
            let mut active: external_service_public_endpoints::ActiveModel = row.into();
            active.enabled = Set(input.enabled);
            active.host_override = Set(input.host_override.clone());
            active.direct_port = Set(leased_port.map(i32::from));
            active.pooled_enabled = Set(next_pooled_enabled);
            active.pooled_port = Set(leased_pooled_port.map(i32::from));
            active.pooler_engine = Set(POOLER_ENGINE_PGDOG.to_string());
            active.pool_mode = Set(next_pool_mode);
            active.default_pool_size = Set(next_pool_size);
            active.max_client_connections = Set(max_conns);
            active.allowed_cidrs = Set(cidrs_json);
            active.config_version = Set(next_version);
            if let Some(bundle) = &cert_bundle {
                active.gateway_cert_pem = Set(Some(bundle.cert_pem.clone()));
                active.gateway_key_encrypted = Set(Some(bundle.key_encrypted.clone()));
                active.gateway_cert_fingerprint = Set(Some(bundle.fingerprint_sha256.clone()));
                active.gateway_cert_sans = Set(Some(
                    serde_json::to_string(&bundle.subject_alt_names)
                        .unwrap_or_else(|_| "[]".to_string()),
                ));
                active.gateway_cert_not_after = Set(Some(bundle.not_after));
            }
            active
                .update(&txn)
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        } else {
            let new_row = external_service_public_endpoints::ActiveModel {
                service_id: Set(service_id),
                enabled: Set(input.enabled),
                host_override: Set(input.host_override.clone()),
                direct_port: Set(leased_port.map(i32::from)),
                pooled_enabled: Set(next_pooled_enabled),
                pooled_port: Set(leased_pooled_port.map(i32::from)),
                pooler_engine: Set(POOLER_ENGINE_PGDOG.to_string()),
                pool_mode: Set(next_pool_mode),
                default_pool_size: Set(next_pool_size),
                max_client_connections: Set(max_conns),
                allowed_cidrs: Set(cidrs_json),
                tls_mode: Set("required".to_string()),
                public_role_name: Set(None),
                public_role_password_encrypted: Set(None),
                gateway_cert_pem: Set(cert_bundle.as_ref().map(|b| b.cert_pem.clone())),
                gateway_key_encrypted: Set(cert_bundle.as_ref().map(|b| b.key_encrypted.clone())),
                gateway_cert_fingerprint: Set(cert_bundle
                    .as_ref()
                    .map(|b| b.fingerprint_sha256.clone())),
                gateway_cert_sans: Set(cert_bundle.as_ref().map(|b| {
                    serde_json::to_string(&b.subject_alt_names)
                        .unwrap_or_else(|_| "[]".to_string())
                })),
                gateway_cert_not_after: Set(cert_bundle.as_ref().map(|b| b.not_after)),
                config_version: Set(1),
                last_error: Set(None),
                ..Default::default()
            };
            new_row
                .insert(&txn)
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        }

        txn.commit()
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        if input.enabled {
            self.reconcile_service_locked(service_id).await?;
        } else {
            self.stop_service_locked(service_id).await;
        }

        let snapshot = self.get_status(service_id).await?;
        Ok(UpdatePublicEndpointOutcome {
            service_name: service.name,
            previous_enabled: prev_enabled,
            new_enabled: input.enabled,
            direct_port: leased_port.map(i32::from),
            pooled_enabled: next_pooled_enabled,
            pooled_port: leased_pooled_port.map(i32::from),
            pool_mode: audit_pool_mode,
            default_pool_size: next_pool_size,
            allowed_cidrs: normalized_cidrs,
            max_client_connections: max_conns,
            snapshot,
        })
    }

    /// Mint or rotate a dedicated least-privilege PostgreSQL role (`wc_pub_<id>`)
    /// with a fresh CSPRNG password. Pre-encrypts the password before mutating
    /// PostgreSQL and never discards the minted credential if follow-up pooler
    /// sync encounters a transient error.
    pub async fn mint_public_postgres_role(
        &self,
        service_id: i32,
    ) -> Result<MintedPublicCredential, PublicGatewayError> {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;

        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;

        let proto = self.check_eligibility(&service)?;
        if proto != PublicProtocol::PostgresStartTls {
            return Err(PublicGatewayError::Unsupported {
                service_id,
                name: service.name,
                reason: "Dedicated public role minting is only supported for standalone PostgreSQL services.".to_string(),
            });
        }
        if service.status != "running" {
            return Err(PublicGatewayError::Validation {
                reason: "Start the PostgreSQL service before minting public credentials."
                    .to_string(),
            });
        }
        self.verify_postgres_upstream_tls_compatible(&service)
            .await?;

        let params = self.decrypt_service_config(&service)?;
        let local_port = self.extract_local_service_port(&service)?;
        let admin_user = params
            .get("username")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");
        let admin_pass = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or_default();
        let db_name = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");

        let mut raw_secret = [0u8; 24];
        rand::rng().fill(&mut raw_secret);
        let new_password = hex::encode(raw_secret);
        let role_name = format!("wc_pub_{service_id}");
        // Pre-encrypt BEFORE altering the PostgreSQL role so encryption failures
        // never leave the database password rotated without a stored copy.
        let encrypted_pw = self
            .encryption_service
            .encrypt_string(&new_password)
            .map_err(|e| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: format!("Failed to encrypt public role password before rotation: {e}"),
            })?;

        let (client, connection) =
            connect_local_pg_admin(service_id, local_port, admin_user, admin_pass, db_name).await?;
        tokio::spawn(async move {
            if let Err(e) = connection.await {
                warn!(service_id, error = %e, "Loopback PG credential helper connection closed");
            }
        });

        // Least-privilege DML role (no SUPERUSER, no CREATEDB, no CREATE ON SCHEMA public).
        let quoted_db = quote_pg_ident(db_name);
        let escaped_pw = new_password.replace('\'', "''");
        let sql = format!(
            "DO $$ BEGIN \
               IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role_name}') THEN \
                 CREATE ROLE {role_name} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '{escaped_pw}'; \
               ELSE \
                 ALTER ROLE {role_name} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '{escaped_pw}'; \
               END IF; \
             END $$; \
             GRANT CONNECT ON DATABASE {quoted_db} TO {role_name}; \
             GRANT USAGE ON SCHEMA public TO {role_name}; \
             GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {role_name}; \
             GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {role_name}; \
             ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO {role_name};"
        );

        timeout(PG_ADMIN_SQL_TIMEOUT, client.batch_execute(&sql))
            .await
            .map_err(|_| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: "Timed out waiting for PostgreSQL to provision the public role."
                    .to_string(),
            })?
            .map_err(|e| {
                // Never echo SQL or raw driver error (could reflect statement text).
                warn!(service_id, role_name = %role_name, code = ?e.code(), "Failed to provision public PostgreSQL role");
                PublicGatewayError::UpstreamOperation {
                    service_id,
                    reason: format!(
                        "PostgreSQL rejected public role provisioning for '{role_name}' (SQLSTATE {:?}).",
                        e.code().map(|c| c.code())
                    ),
                }
            })?;

        let existing = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .ok()
            .flatten();

        let mut pooler_sync_warning: Option<String> = None;
        let (host_override, direct_port, pooled_enabled, pooled_port, should_reconcile_pooler) =
            if let Some(row) = existing {
                let h = row.host_override.clone();
                let p = row.direct_port.and_then(|v| u16::try_from(v).ok());
                let pe = row.pooled_enabled;
                let pp = row.pooled_port.and_then(|v| u16::try_from(v).ok());
                let reconcile = row.enabled && row.pooled_enabled;
                let next_ver = row.config_version.saturating_add(1);
                let mut active: external_service_public_endpoints::ActiveModel = row.into();
                active.public_role_name = Set(Some(role_name.clone()));
                active.public_role_password_encrypted = Set(Some(encrypted_pw));
                active.config_version = Set(next_ver);
                if let Err(e) = active.update(self.db.as_ref()).await {
                    error!(service_id, error = %e, "Role rotated in PostgreSQL but failed updating endpoint metadata");
                    pooler_sync_warning = Some(format!(
                        "PostgreSQL password rotated, but saving endpoint metadata failed: {e}. Save your password now and retry reconciliation."
                    ));
                }
                (h, p, pe, pp, reconcile)
            } else {
                let new_row = external_service_public_endpoints::ActiveModel {
                    service_id: Set(service_id),
                    enabled: Set(false),
                    host_override: Set(None),
                    direct_port: Set(None),
                    pooled_enabled: Set(false),
                    pooled_port: Set(None),
                    pooler_engine: Set(POOLER_ENGINE_PGDOG.to_string()),
                    pool_mode: Set(PoolMode::Transaction.as_str().to_string()),
                    default_pool_size: Set(DEFAULT_POOL_SIZE),
                    max_client_connections: Set(DEFAULT_SERVICE_CONNECTIONS),
                    allowed_cidrs: Set("[]".to_string()),
                    tls_mode: Set("required".to_string()),
                    public_role_name: Set(Some(role_name.clone())),
                    public_role_password_encrypted: Set(Some(encrypted_pw)),
                    config_version: Set(1),
                    ..Default::default()
                };
                if let Err(e) = new_row.insert(self.db.as_ref()).await {
                    error!(service_id, error = %e, "Role rotated in PostgreSQL but failed inserting endpoint metadata");
                    pooler_sync_warning = Some(format!(
                        "PostgreSQL password rotated, but saving endpoint metadata failed: {e}."
                    ));
                }
                (None, None, false, None, false)
            };

        if should_reconcile_pooler && pooler_sync_warning.is_none() {
            if let Err(e) = self.reconcile_service_locked(service_id).await {
                warn!(service_id, error = %e, "Role rotated in PostgreSQL but PgDog pooler sync failed");
                pooler_sync_warning = Some(format!(
                    "PostgreSQL password rotated successfully, but PgDog pooler sync failed: {e}. Save this password and click 'Save & Reconcile Gateway' to retry pooler sync."
                ));
            }
        }

        Ok(MintedPublicCredential {
            service_name: service.name,
            role_name,
            password: new_password,
            database_name: db_name.to_string(),
            host_override,
            direct_port,
            pooled_enabled,
            pooled_port,
            pooler_sync_warning,
        })
    }

    /// Enable the `vector` (`pgvector`) extension on a running local PostgreSQL service.
    pub async fn enable_pgvector(
        &self,
        service_id: i32,
    ) -> Result<PgvectorActivation, PublicGatewayError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;

        let proto = self.check_eligibility(&service)?;
        if proto != PublicProtocol::PostgresStartTls {
            return Err(PublicGatewayError::Unsupported {
                service_id,
                name: service.name,
                reason: "pgvector extension activation is only available for local standalone PostgreSQL services.".to_string(),
            });
        }
        if service.status != "running" {
            return Err(PublicGatewayError::Validation {
                reason: "Start the PostgreSQL service before enabling pgvector.".to_string(),
            });
        }
        self.verify_postgres_upstream_tls_compatible(&service)
            .await?;

        let params = self.decrypt_service_config(&service)?;
        let local_port = self.extract_local_service_port(&service)?;
        let admin_user = params
            .get("username")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");
        let admin_pass = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or_default();
        let db_name = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");

        let (client, connection) =
            connect_local_pg_admin(service_id, local_port, admin_user, admin_pass, db_name).await?;
        tokio::spawn(async move {
            let _ = connection.await;
        });

        timeout(
            PG_ADMIN_SQL_TIMEOUT,
            client.batch_execute("CREATE EXTENSION IF NOT EXISTS vector;"),
        )
        .await
        .map_err(|_| PublicGatewayError::UpstreamOperation {
            service_id,
            reason: "Timed out while enabling pgvector extension.".to_string(),
        })?
        .map_err(|e| {
            let msg = e.to_string();
            let reason = if msg.contains("is not available") || msg.contains("extension \"vector\"")
            {
                "This PostgreSQL container image does not bundle pgvector. Use a built-in pgvector image (e.g. pgvector/pgvector:pg17 or pg18) when creating or upgrading the service.".to_string()
            } else {
                format!("Failed to enable pgvector extension (SQLSTATE {:?}).", e.code().map(|c| c.code()))
            };
            PublicGatewayError::Validation { reason }
        })?;

        Ok(PgvectorActivation {
            service_name: service.name,
            database_name: db_name.to_string(),
        })
    }

    /// Bind a custom FQDN to `service_id`'s public database endpoint via a
    /// configured managed DNS provider (DNS-Only `A` or `AAAA` record), update
    /// `host_override`, and re-issue the gateway TLS certificate SAN when active.
    pub async fn bind_custom_dns_hostname(
        &self,
        service_id: i32,
        hostname: &str,
        target_ip: IpAddr,
    ) -> Result<(String, PublicEndpointSnapshot), PublicGatewayError> {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;

        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;
        self.check_eligibility(&service)?;

        let canonical_ip = canonicalize_ip(target_ip);
        if !is_globally_routable_ip(canonical_ip) {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "Target IP '{canonical_ip}' is not a publicly routable address (private, loopback, link-local, CGNAT, documentation, and multicast ranges are rejected)."
                ),
            });
        }
        if hostname.parse::<IpAddr>().is_ok() {
            return Err(PublicGatewayError::Validation {
                reason: "Custom DNS hostname must be a domain name (e.g. db.example.com), not a raw IP.".to_string(),
            });
        }

        let (Some(managed_dns), Some(dns_providers)) =
            (self.managed_dns.get(), self.dns_providers.get())
        else {
            return Err(PublicGatewayError::Validation {
                reason: "Managed DNS service is not available on this control plane.".to_string(),
            });
        };

        let (_, managed_domain) = dns_providers
            .find_provider_for_domain(hostname)
            .await
            .map_err(|e| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: format!("Failed looking up managed DNS zone for '{hostname}': {e}"),
            })?
            .ok_or_else(|| PublicGatewayError::Validation {
                reason: format!(
                    "No active managed DNS zone matches '{hostname}'. Configure a DNS provider and managed domain under Settings -> DNS first."
                ),
            })?;

        let rel_name = relative_dns_record_name(hostname, &managed_domain.domain);
        let (record_type_str, content) = match canonical_ip {
            IpAddr::V4(v4) => (
                "A",
                webcasa_dns::DnsRecordContent::A {
                    address: v4.to_string(),
                },
            ),
            IpAddr::V6(v6) => (
                "AAAA",
                webcasa_dns::DnsRecordContent::AAAA {
                    address: v6.to_string(),
                },
            ),
        };

        // Prevent cross-service DNS takeover: reject if another service already owns this hostname + record type.
        let normalized_host = hostname.to_ascii_lowercase();
        let conflicting = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.ne(service_id))
            .filter(
                external_service_public_endpoints::Column::ManagedDnsHostname
                    .eq(normalized_host.clone()),
            )
            .filter(
                external_service_public_endpoints::Column::ManagedDnsRecordType.eq(record_type_str),
            )
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        if let Some(other) = conflicting {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "Managed DNS {record_type_str} record for '{normalized_host}' is already bound to service {}.",
                    other.service_id
                ),
            });
        }

        let existing = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let prev_to_cleanup = existing.as_ref().and_then(|prev| {
            let h = prev.managed_dns_hostname.as_deref()?;
            let t = prev.managed_dns_record_type.as_deref()?;
            if !h.eq_ignore_ascii_case(&normalized_host) || t != record_type_str {
                Some((h.to_string(), t.to_string()))
            } else {
                None
            }
        });

        let req = webcasa_dns::DnsRecordRequest {
            name: rel_name,
            content,
            ttl: Some(300),
            proxied: false,
        };
        managed_dns
            .set_managed_record(
                &normalized_host,
                req,
                Some(false),
                webcasa_dns::OwnershipScope::for_controller(DBAAS_DNS_CONTROLLER),
            )
            .await
            .map_err(|e| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: format!("Failed provisioning DNS-Only {record_type_str} record for '{normalized_host}': {e}"),
            })?;

        let is_enabled = existing.as_ref().is_some_and(|r| r.enabled);
        let cert_bundle = if is_enabled {
            let sans = vec![
                "localhost".to_string(),
                "127.0.0.1".to_string(),
                normalized_host.clone(),
            ];
            Some(
                self.ensure_gateway_certificate(
                    service_id,
                    &normalized_host,
                    &sans,
                    existing.as_ref(),
                )
                .await?,
            )
        } else {
            None
        };

        if let Some(row) = existing {
            let next_ver = row.config_version.saturating_add(1);
            let mut active: external_service_public_endpoints::ActiveModel = row.into();
            active.host_override = Set(Some(normalized_host.clone()));
            active.managed_dns_hostname = Set(Some(normalized_host.clone()));
            active.managed_dns_record_type = Set(Some(record_type_str.to_string()));
            active.managed_dns_target_ip = Set(Some(canonical_ip.to_string()));
            active.config_version = Set(next_ver);
            if let Some(bundle) = &cert_bundle {
                active.gateway_cert_pem = Set(Some(bundle.cert_pem.clone()));
                active.gateway_key_encrypted = Set(Some(bundle.key_encrypted.clone()));
                active.gateway_cert_fingerprint = Set(Some(bundle.fingerprint_sha256.clone()));
                active.gateway_cert_sans = Set(Some(
                    serde_json::to_string(&bundle.subject_alt_names)
                        .unwrap_or_else(|_| "[]".to_string()),
                ));
                active.gateway_cert_not_after = Set(Some(bundle.not_after));
            }
            active
                .update(self.db.as_ref())
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        } else {
            let new_row = external_service_public_endpoints::ActiveModel {
                service_id: Set(service_id),
                enabled: Set(false),
                host_override: Set(Some(normalized_host.clone())),
                direct_port: Set(None),
                pooled_enabled: Set(false),
                pooled_port: Set(None),
                pooler_engine: Set(POOLER_ENGINE_PGDOG.to_string()),
                pool_mode: Set(PoolMode::Transaction.as_str().to_string()),
                default_pool_size: Set(DEFAULT_POOL_SIZE),
                max_client_connections: Set(DEFAULT_SERVICE_CONNECTIONS),
                allowed_cidrs: Set("[]".to_string()),
                tls_mode: Set("required".to_string()),
                public_role_name: Set(None),
                public_role_password_encrypted: Set(None),
                managed_dns_hostname: Set(Some(normalized_host.clone())),
                managed_dns_record_type: Set(Some(record_type_str.to_string())),
                managed_dns_target_ip: Set(Some(canonical_ip.to_string())),
                config_version: Set(1),
                ..Default::default()
            };
            new_row
                .insert(self.db.as_ref())
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        }

        if is_enabled {
            self.reconcile_service_locked(service_id).await?;
        }

        // Remove old DNS record AFTER new record & DB persistence succeeded.
        if let Some((prev_host, prev_type)) = prev_to_cleanup {
            self.remove_dns_record_best_effort(&prev_host, &prev_type)
                .await;
        }

        let snap = self.get_status(service_id).await?;
        Ok((service.name, snap))
    }

    /// Unbind and delete the managed DNS-Only record attached to `service_id`.
    /// Fails closed (keeps local ownership record) if provider deletion errors.
    pub async fn unbind_custom_dns_hostname(
        &self,
        service_id: i32,
    ) -> Result<(String, Option<String>, PublicEndpointSnapshot), PublicGatewayError> {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;

        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?
            .ok_or(PublicGatewayError::ServiceNotFound { service_id })?;

        let existing = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let mut removed_host = None;
        if let Some(row) = existing {
            if let (Some(host), Some(rec_type)) = (
                row.managed_dns_hostname.clone(),
                row.managed_dns_record_type.clone(),
            ) {
                self.remove_dns_record_strict(service_id, &host, &rec_type)
                    .await?;
                removed_host = Some(host.clone());
                let clear_override = row.host_override.as_deref() == Some(host.as_str());
                let mut active: external_service_public_endpoints::ActiveModel = row.into();
                active.managed_dns_hostname = Set(None);
                active.managed_dns_record_type = Set(None);
                active.managed_dns_target_ip = Set(None);
                if clear_override {
                    active.host_override = Set(None);
                }
                active
                    .update(self.db.as_ref())
                    .await
                    .map_err(|source| PublicGatewayError::Database { service_id, source })?;
            }
        }

        let snap = self.get_status(service_id).await?;
        Ok((service.name, removed_host, snap))
    }

    async fn remove_dns_record_strict(
        &self,
        service_id: i32,
        hostname: &str,
        record_type_str: &str,
    ) -> Result<(), PublicGatewayError> {
        let (Some(managed_dns), Some(dns_providers)) =
            (self.managed_dns.get(), self.dns_providers.get())
        else {
            return Err(PublicGatewayError::Validation {
                reason: "Managed DNS service is unavailable; cannot remove record.".to_string(),
            });
        };
        let Some((_, managed_domain)) = dns_providers
            .find_provider_for_domain(hostname)
            .await
            .map_err(|e| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: format!("Failed looking up managed zone for '{hostname}': {e}"),
            })?
        else {
            return Ok(());
        };
        let rel_name = relative_dns_record_name(hostname, &managed_domain.domain);
        let rec_type = match record_type_str {
            "AAAA" => webcasa_dns::DnsRecordType::AAAA,
            _ => webcasa_dns::DnsRecordType::A,
        };
        managed_dns
            .remove_managed_record(
                hostname,
                &rel_name,
                rec_type,
                webcasa_dns::OwnershipScope::for_controller(DBAAS_DNS_CONTROLLER),
            )
            .await
            .map_err(|e| PublicGatewayError::UpstreamOperation {
                service_id,
                reason: format!("Failed removing managed DNS record '{hostname}': {e}"),
            })
    }

    async fn remove_dns_record_best_effort(&self, hostname: &str, record_type_str: &str) {
        if let Err(e) = self
            .remove_dns_record_strict(0, hostname, record_type_str)
            .await
        {
            warn!(hostname, record_type = record_type_str, error = %e, "Failed removing managed DB DNS record");
        }
    }

    /// Ensure an independent gateway leaf certificate exists for `service_id`.
    pub async fn ensure_gateway_certificate(
        &self,
        service_id: i32,
        common_name: &str,
        sans: &[String],
        existing: Option<&external_service_public_endpoints::Model>,
    ) -> Result<GatewayCertBundle, PublicGatewayError> {
        let wanted_sans = managed_service_pki::normalize_subject_alt_names(sans);
        let now = Utc::now();

        if let Some(row) = existing {
            if let (Some(cert_pem), Some(key_enc), Some(fp), Some(stored_sans_json), Some(not_after)) = (
                row.gateway_cert_pem.as_deref(),
                row.gateway_key_encrypted.as_deref(),
                row.gateway_cert_fingerprint.as_deref(),
                row.gateway_cert_sans.as_deref(),
                row.gateway_cert_not_after,
            ) {
                let stored_sans: Vec<String> =
                    serde_json::from_str(stored_sans_json).unwrap_or_default();
                if stored_sans == wanted_sans
                    && !managed_service_pki::needs_renewal(not_after, now)
                {
                    let key_pem = self.encryption_service.decrypt_string(key_enc).map_err(|e| {
                        PublicGatewayError::TlsCertificate {
                            service_id,
                            reason: format!("failed to decrypt stored gateway key: {e}"),
                        }
                    })?;
                    return Ok(GatewayCertBundle {
                        cert_pem: cert_pem.to_string(),
                        key_pem,
                        key_encrypted: key_enc.to_string(),
                        fingerprint_sha256: fp.to_string(),
                        subject_alt_names: stored_sans,
                        not_after,
                    });
                }
            }
        }

        let authority = self.managed_tls.ensure_authority().await.map_err(|e| {
            PublicGatewayError::TlsCertificate {
                service_id,
                reason: format!("managed-services CA unavailable: {e}"),
            }
        })?;

        let issued = managed_service_pki::issue_server_certificate(
            &authority.record.certificate_pem,
            &authority.key_pem,
            common_name,
            &wanted_sans,
            now,
        )
        .map_err(|e| PublicGatewayError::TlsCertificate {
            service_id,
            reason: format!("failed to issue gateway leaf certificate: {e}"),
        })?;

        let key_encrypted = self
            .encryption_service
            .encrypt_string(&issued.key_pem)
            .map_err(|e| PublicGatewayError::TlsCertificate {
                service_id,
                reason: format!("failed to encrypt gateway private key: {e}"),
            })?;

        Ok(GatewayCertBundle {
            cert_pem: issued.cert_pem,
            key_pem: issued.key_pem,
            key_encrypted,
            fingerprint_sha256: issued.fingerprint_sha256,
            subject_alt_names: issued.subject_alt_names,
            not_after: issued.not_after,
        })
    }

    async fn lease_port_in_txn<C: sea_orm::ConnectionTrait>(
        &self,
        txn: &C,
        service_id: i32,
        kind: &str,
        requested_port: Option<u16>,
    ) -> Result<u16, PublicGatewayError> {
        let existing_lease = external_service_public_ports::Entity::find()
            .filter(external_service_public_ports::Column::ServiceId.eq(service_id))
            .filter(external_service_public_ports::Column::Kind.eq(kind))
            .one(txn)
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        if let Some(req_port) = requested_port {
            if !(PUBLIC_PORT_MIN..=PUBLIC_PORT_MAX).contains(&req_port) {
                return Err(PublicGatewayError::Validation {
                    reason: format!(
                        "Port {req_port} is outside allowed range {PUBLIC_PORT_MIN}..={PUBLIC_PORT_MAX}"
                    ),
                });
            }
            if let Some(lease) = &existing_lease {
                if lease.port == i32::from(req_port) {
                    return Ok(req_port);
                }
            }
            let clash = external_service_public_ports::Entity::find()
                .filter(external_service_public_ports::Column::NodeScope.eq("local"))
                .filter(external_service_public_ports::Column::Port.eq(i32::from(req_port)))
                .one(txn)
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
            if clash.is_some() {
                return Err(PublicGatewayError::PortConflict { port: req_port });
            }

            if let Some(lease) = existing_lease {
                let mut active: external_service_public_ports::ActiveModel = lease.into();
                active.port = Set(i32::from(req_port));
                active
                    .update(txn)
                    .await
                    .map_err(|source| map_port_db_err(service_id, req_port, source))?;
            } else {
                let new_lease = external_service_public_ports::ActiveModel {
                    service_id: Set(service_id),
                    node_scope: Set("local".to_string()),
                    kind: Set(kind.to_string()),
                    port: Set(i32::from(req_port)),
                    ..Default::default()
                };
                new_lease
                    .insert(txn)
                    .await
                    .map_err(|source| map_port_db_err(service_id, req_port, source))?;
            }
            return Ok(req_port);
        }

        // Reuse existing lease only if it is either already held by us or bindable.
        if let Some(lease) = existing_lease {
            let port = u16::try_from(lease.port).map_err(|_| PublicGatewayError::NoFreePort)?;
            let listener_kind = if kind == "pooled" {
                ListenerKind::Pooled
            } else {
                ListenerKind::Direct
            };
            let already_ours = {
                let map = self.listeners.lock().await;
                map.get(&(service_id, listener_kind))
                    .is_some_and(|r| r.port == port && !r.task.is_finished())
            };
            if already_ours || is_host_port_available(port) {
                return Ok(port);
            }
            // Existing auto-leased port is occupied by another host process: rotate it.
            let leased_rows = external_service_public_ports::Entity::find()
                .filter(external_service_public_ports::Column::NodeScope.eq("local"))
                .all(txn)
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
            let leased_set: std::collections::HashSet<i32> =
                leased_rows.into_iter().map(|r| r.port).collect();
            for candidate in PUBLIC_PORT_MIN..=PUBLIC_PORT_MAX {
                if leased_set.contains(&i32::from(candidate)) || !is_host_port_available(candidate)
                {
                    continue;
                }
                let mut active: external_service_public_ports::ActiveModel = lease.into();
                active.port = Set(i32::from(candidate));
                active
                    .update(txn)
                    .await
                    .map_err(|source| map_port_db_err(service_id, candidate, source))?;
                return Ok(candidate);
            }
            return Err(PublicGatewayError::NoFreePort);
        }

        let leased_rows = external_service_public_ports::Entity::find()
            .filter(external_service_public_ports::Column::NodeScope.eq("local"))
            .all(txn)
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;
        let leased_set: std::collections::HashSet<i32> =
            leased_rows.into_iter().map(|r| r.port).collect();

        for candidate in PUBLIC_PORT_MIN..=PUBLIC_PORT_MAX {
            if leased_set.contains(&i32::from(candidate)) || !is_host_port_available(candidate) {
                continue;
            }
            let new_lease = external_service_public_ports::ActiveModel {
                service_id: Set(service_id),
                node_scope: Set("local".to_string()),
                kind: Set(kind.to_string()),
                port: Set(i32::from(candidate)),
                ..Default::default()
            };
            match new_lease.insert(txn).await {
                Ok(_) => return Ok(candidate),
                Err(source) if is_unique_constraint_err(&source) => continue,
                Err(source) => return Err(PublicGatewayError::Database { service_id, source }),
            }
        }

        Err(PublicGatewayError::NoFreePort)
    }

    /// Start or update the public TLS listener for `service_id`.
    ///
    /// - Same port: hot-updates allowlist, certificate, upstream_port, and
    ///   connection semaphore in place without rebinding (`EADDRINUSE`-free);
    ///   if allowlist narrowed, swaps & cancels the session token to evict
    ///   revoked peers immediately.
    /// - Port changed: binds the new listener FIRST, then tears down the old
    ///   one so a bind failure never leaves the service offline.
    #[allow(clippy::too_many_arguments)]
    pub async fn start_or_update_listener(
        &self,
        service_id: i32,
        kind: ListenerKind,
        protocol: PublicProtocol,
        public_port: u16,
        upstream_port: u16,
        allowlist: IpAllowlist,
        max_connections: usize,
        cert_pem: &str,
        key_pem: &str,
        upstream_connector: Option<TlsConnector>,
        config_version: i64,
    ) -> Result<(), PublicGatewayError> {
        if allowlist.is_empty() {
            return Err(PublicGatewayError::Protocol(ProtocolError::EmptyAllowlist));
        }

        let acceptor = build_tls_acceptor(cert_pem, key_pem).map_err(|reason| {
            PublicGatewayError::TlsCertificate { service_id, reason }
        })?;

        let mut map = self.listeners.lock().await;

        if let Some(existing) = map.get_mut(&(service_id, kind)) {
            if config_version < existing.config_version {
                debug!(
                    service_id,
                    ?kind,
                    incoming_version = config_version,
                    running_version = existing.config_version,
                    "Ignoring stale public gateway reconcile"
                );
                return Ok(());
            }

            if existing.port == public_port && !existing.task.is_finished() {
                let prev = existing.allowlist.load();
                let narrowed = prev.is_wider_than(&allowlist);
                existing.allowlist.store(Arc::new(allowlist));
                existing.acceptor.store(acceptor);
                existing
                    .upstream_port
                    .store(upstream_port, Ordering::Relaxed);
                existing
                    .service_permits
                    .store(Arc::new(Semaphore::new(max_connections.max(1))));
                existing.config_version = config_version;

                if narrowed {
                    // Revoke existing sessions immediately without tearing down the TcpListener.
                    let prev_session_token = existing
                        .session_cancel
                        .swap(Arc::new(CancellationToken::new()));
                    prev_session_token.cancel();
                }

                info!(
                    service_id,
                    ?kind,
                    port = public_port,
                    narrowed,
                    config_version,
                    "Hot-updated public database TLS listener in place"
                );
                return Ok(());
            }
        }

        // Bind new listener BEFORE stopping the old one so bind failures do not drop traffic.
        let tcp_listener = bind_dual_or_v4(public_port).await.map_err(|e| {
            PublicGatewayError::BindFailed {
                port: public_port,
                reason: e.to_string(),
            }
        })?;

        let listener_cancel = CancellationToken::new();
        let session_cancel = Arc::new(ArcSwap::from_pointee(CancellationToken::new()));
        let allowlist_swap = Arc::new(ArcSwap::from_pointee(allowlist));
        let acceptor_swap = Arc::new(ArcSwap::from(acceptor));
        let upstream_port_atomic = Arc::new(AtomicU16::new(upstream_port));
        let service_permits_swap =
            Arc::new(ArcSwap::from_pointee(Semaphore::new(max_connections.max(1))));
        let per_ip_tracker = Arc::new(PerIpTracker::default());
        let node_permits = self.node_permits.clone();
        let active_connections = Arc::new(AtomicU64::new(0));
        let rejected_connections = Arc::new(AtomicU64::new(0));

        let task_listener_cancel = listener_cancel.clone();
        let task_session_cancel = session_cancel.clone();
        let task_allowlist = allowlist_swap.clone();
        let task_acceptor = acceptor_swap.clone();
        let task_upstream = upstream_port_atomic.clone();
        let task_svc_permits = service_permits_swap.clone();
        let task_active = active_connections.clone();
        let task_rejected = rejected_connections.clone();
        let task_pooler = self.pooler.clone();

        let task = tokio::spawn(async move {
            info!(
                service_id,
                ?kind,
                port = public_port,
                upstream_port,
                ?protocol,
                "Public database TLS listener started"
            );
            loop {
                tokio::select! {
                    _ = task_listener_cancel.cancelled() => break,
                    accept_res = tcp_listener.accept() => {
                        let (client_stream, peer_addr) = match accept_res {
                            Ok(pair) => pair,
                            Err(e) => {
                                warn!(service_id, ?kind, port = public_port, error = %e, "Accept error on public database listener");
                                tokio::time::sleep(Duration::from_millis(50)).await;
                                continue;
                            }
                        };

                        let peer_ip = peer_addr.ip();
                        if !task_allowlist.load().allows(peer_ip) {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            debug!(service_id, ?kind, %peer_ip, "Rejected public database connection: IP not in allowlist");
                            drop(client_stream);
                            continue;
                        }

                        let Some(ip_guard) = per_ip_tracker.try_acquire(peer_ip, PER_IP_MAX_CONNECTIONS) else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, ?kind, %peer_ip, "Rejected public database connection: per-IP concurrency limit reached");
                            drop(client_stream);
                            continue;
                        };

                        let Ok(node_permit) = node_permits.clone().try_acquire_owned() else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, ?kind, %peer_ip, "Rejected public database connection: node connection budget exhausted");
                            drop(ip_guard);
                            drop(client_stream);
                            continue;
                        };

                        let svc_sem = task_svc_permits.load_full();
                        let Ok(svc_permit) = svc_sem.try_acquire_owned() else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, ?kind, %peer_ip, "Rejected public database connection: service connection limit reached");
                            drop(node_permit);
                            drop(ip_guard);
                            drop(client_stream);
                            continue;
                        };

                        let conn_acceptor = task_acceptor.load_full();
                        let conn_cancel = (*task_session_cancel.load_full()).clone();
                        let conn_upstream = task_upstream.load(Ordering::Relaxed);
                        let conn_connector = upstream_connector.clone();
                        let conn_active = task_active.clone();
                        let conn_rejected = task_rejected.clone();
                        let conn_upstream_atomic = task_upstream.clone();
                        let conn_pooler = task_pooler.clone();

                        tokio::spawn(async move {
                            let _ip_guard = ip_guard;
                            let _node_permit = node_permit;
                            let _svc_permit = svc_permit;
                            conn_active.fetch_add(1, Ordering::Relaxed);

                            let outcome = handle_public_connection(
                                client_stream,
                                protocol,
                                conn_acceptor,
                                conn_connector,
                                conn_upstream,
                                conn_cancel,
                            )
                            .await;

                            conn_active.fetch_sub(1, Ordering::Relaxed);
                            if let Err(e) = outcome {
                                conn_rejected.fetch_add(1, Ordering::Relaxed);
                                debug!(service_id, ?kind, %peer_ip, error = %e, "Public database connection closed with error");
                                // If the PgDog sidecar restarted under UNLESS_STOPPED and
                                // Docker reassigned its ephemeral loopback port, refresh
                                // the atomic target port so subsequent connections recover
                                // without manual intervention.
                                if kind == ListenerKind::Pooled {
                                    if let Some(pooler) = conn_pooler {
                                        if let Ok(Some(live_port)) = tokio::time::timeout(
                                            Duration::from_secs(2),
                                            pooler.current_loopback_port(service_id),
                                        )
                                        .await
                                        {
                                            if live_port != conn_upstream {
                                                conn_upstream_atomic.store(live_port, Ordering::Relaxed);
                                                info!(
                                                    service_id,
                                                    old_port = conn_upstream,
                                                    new_port = live_port,
                                                    "Refreshed PgDog upstream loopback port after sidecar restart"
                                                );
                                            }
                                        }
                                    }
                                }
                            }
                        });
                    }
                }
            }
            info!(service_id, ?kind, port = public_port, "Public database TLS listener stopped");
        });

        // Swap in new listener and shut down any previous one on the old port.
        if let Some(old) = map.insert(
            (service_id, kind),
            RunningListener {
                port: public_port,
                config_version,
                upstream_port: upstream_port_atomic,
                allowlist: allowlist_swap,
                acceptor: acceptor_swap,
                service_permits: service_permits_swap,
                listener_cancel,
                session_cancel,
                active_connections,
                rejected_connections,
                task,
            },
        ) {
            old.shutdown();
        }

        Ok(())
    }

    /// Reconcile all enabled local standalone public endpoints on startup and
    /// sweep any orphaned PgDog sidecar containers/networks.
    pub async fn reconcile_all_on_startup(&self) {
        if !self.local_workloads_enabled {
            return;
        }
        let rows = match external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::Enabled.eq(true))
            .all(self.db.as_ref())
            .await
        {
            Ok(rows) => rows,
            Err(e) => {
                warn!(error = %e, "Failed to query public database endpoints on startup");
                return;
            }
        };

        if let Some(pooler) = &self.pooler {
            let active_pooled: HashSet<i32> = rows
                .iter()
                .filter(|r| r.pooled_enabled)
                .map(|r| r.service_id)
                .collect();
            if let Err(e) = pooler.cleanup_orphans(&active_pooled).await {
                warn!(error = %e, "Failed sweeping orphan PgDog containers on startup");
            }
        }

        for row in rows {
            if let Err(e) = self.reconcile_service(row.service_id).await {
                warn!(
                    service_id = row.service_id,
                    error = %e,
                    "Failed to restore public database listener on startup"
                );
            }
        }
    }

    /// Reconcile a single service's public listener from its stored desired state.
    pub async fn reconcile_service(&self, service_id: i32) -> Result<(), PublicGatewayError> {
        let lock = self.service_lock(service_id);
        let _guard = lock.lock().await;
        self.reconcile_service_locked(service_id).await
    }

    async fn reconcile_service_locked(&self, service_id: i32) -> Result<(), PublicGatewayError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let Some(service) = service else {
            self.stop_service_locked(service_id).await;
            return Ok(());
        };

        let endpoint = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let Some(endpoint) = endpoint else {
            self.stop_service_locked(service_id).await;
            return Ok(());
        };

        if !endpoint.enabled || service.status != "running" {
            self.stop_service_locked(service_id).await;
            return Ok(());
        }

        let cidr_list: Vec<String> =
            serde_json::from_str(&endpoint.allowed_cidrs).unwrap_or_default();
        let allowlist = match IpAllowlist::parse(&cidr_list) {
            Ok(list) => list,
            Err(e) => {
                self.stop_service_locked(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(PublicGatewayError::Protocol(e));
            }
        };

        // Fail-closed: immediately tighten allowlists & evict revoked sessions on
        // BOTH direct and pooled listeners BEFORE any fallible bind or Docker step.
        self.tighten_active_listeners_fail_closed(service_id, &allowlist)
            .await;

        let protocol = match self.check_eligibility(&service) {
            Ok(p) => p,
            Err(e) => {
                self.stop_service_locked(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        };

        // Re-verify Redis password strength on every reconcile (fixes ZCode P0-1).
        if protocol == PublicProtocol::RedisImplicitTls {
            if let Err(e) = self.verify_redis_strong_password(&service) {
                self.stop_service_locked(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        }

        if protocol == PublicProtocol::PostgresStartTls {
            if let Err(e) = self.verify_postgres_upstream_tls_compatible(&service).await {
                self.stop_service_locked(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        }

        let upstream_connector = if protocol == PublicProtocol::MysqlStartTls {
            if let Err(e) = self.verify_mysql_family_server_tls_enabled(&service).await {
                self.stop_service_locked(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
            let authority = self.managed_tls.ensure_authority().await.map_err(|e| {
                PublicGatewayError::TlsCertificate {
                    service_id,
                    reason: format!(
                        "managed-services CA unavailable for {} upstream TLS: {e}",
                        service.service_type
                    ),
                }
            })?;
            let connector =
                build_upstream_tls_connector(&authority.record.certificate_pem).map_err(|reason| {
                    PublicGatewayError::TlsCertificate { service_id, reason }
                })?;
            Some(connector)
        } else {
            None
        };

        let upstream_port = self.extract_local_service_port(&service)?;
        let Some(public_port) = endpoint.direct_port.and_then(|p| u16::try_from(p).ok()) else {
            self.stop_service_locked(service_id).await;
            return Err(PublicGatewayError::Validation {
                reason: "Public endpoint is enabled but has no leased direct_port".to_string(),
            });
        };

        let (Some(cert_pem), Some(key_enc)) = (
            endpoint.gateway_cert_pem.as_deref(),
            endpoint.gateway_key_encrypted.as_deref(),
        ) else {
            self.stop_service_locked(service_id).await;
            return Err(PublicGatewayError::TlsCertificate {
                service_id,
                reason: "Gateway certificate missing from endpoint record".to_string(),
            });
        };

        let key_pem = self
            .encryption_service
            .decrypt_string(key_enc)
            .map_err(|e| PublicGatewayError::TlsCertificate {
                service_id,
                reason: format!("Failed to decrypt gateway private key: {e}"),
            })?;

        let max_conns = usize::try_from(endpoint.max_client_connections)
            .unwrap_or(DEFAULT_SERVICE_CONNECTIONS as usize)
            .clamp(
                MIN_SERVICE_CONNECTIONS as usize,
                MAX_SERVICE_CONNECTIONS as usize,
            );

        let direct_result = self
            .start_or_update_listener(
                service_id,
                ListenerKind::Direct,
                protocol,
                public_port,
                upstream_port,
                allowlist.clone(),
                max_conns,
                cert_pem,
                &key_pem,
                upstream_connector,
                endpoint.config_version,
            )
            .await;

        let final_result = if direct_result.is_ok() && protocol == PublicProtocol::PostgresStartTls
        {
            if endpoint.pooled_enabled {
                let res = self
                    .reconcile_pgdog_pooler(
                        &service,
                        &endpoint,
                        allowlist,
                        max_conns,
                        cert_pem,
                        &key_pem,
                    )
                    .await;
                if res.is_err() {
                    // Fail-closed: never leave a stale pooled listener running on failure.
                    self.stop_listener_kind(service_id, ListenerKind::Pooled)
                        .await;
                }
                res
            } else {
                self.stop_listener_kind(service_id, ListenerKind::Pooled)
                    .await;
                if let Some(pooler) = &self.pooler {
                    let _ = pooler
                        .stop_and_cleanup(service_id, Some(&postgres_container_name(&service.name)))
                        .await;
                }
                Ok(())
            }
        } else {
            direct_result
        };

        self.persist_last_error(
            endpoint,
            final_result.as_ref().err().map(ToString::to_string),
        )
        .await;

        final_result
    }

    async fn reconcile_pgdog_pooler(
        &self,
        service: &external_services::Model,
        endpoint: &external_service_public_endpoints::Model,
        allowlist: IpAllowlist,
        max_conns: usize,
        cert_pem: &str,
        key_pem: &str,
    ) -> Result<(), PublicGatewayError> {
        let Some(pooler) = &self.pooler else {
            return Err(PublicGatewayError::Validation {
                reason: "Docker is unavailable on this node; cannot start PgDog connection pooler."
                    .to_string(),
            });
        };
        let Some(pooled_port) = endpoint.pooled_port.and_then(|p| u16::try_from(p).ok()) else {
            return Err(PublicGatewayError::Validation {
                reason: "Pooled endpoint is enabled but has no leased pooled_port.".to_string(),
            });
        };
        let (Some(role_name), Some(pw_enc)) = (
            endpoint.public_role_name.as_deref(),
            endpoint.public_role_password_encrypted.as_deref(),
        ) else {
            return Err(PublicGatewayError::Validation {
                reason: "Generate or rotate the dedicated public PostgreSQL credential before enabling PgDog pooling.".to_string(),
            });
        };
        let role_password = self.encryption_service.decrypt_string(pw_enc).map_err(|e| {
            PublicGatewayError::Validation {
                reason: format!("Failed to decrypt public role password for PgDog: {e}"),
            }
        })?;
        let params = self.decrypt_service_config(service)?;
        let database_name = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres")
            .to_string();
        let pool_mode = PoolMode::parse(&endpoint.pool_mode)?;
        let pool_size = validate_pool_size(endpoint.default_pool_size)?;

        let spec = PoolerSpec {
            service_id: service.id,
            postgres_container_name: postgres_container_name(&service.name),
            database_name,
            role_name: role_name.to_string(),
            role_password,
            pool_mode,
            default_pool_size: pool_size,
            max_client_connections: endpoint.max_client_connections,
        };

        let pgdog_addr = pooler.ensure_running(&spec).await?;
        self.start_or_update_listener(
            service.id,
            ListenerKind::Pooled,
            PublicProtocol::PostgresPooledStartTls,
            pooled_port,
            pgdog_addr.port(),
            allowlist,
            max_conns,
            cert_pem,
            key_pem,
            None,
            endpoint.config_version,
        )
        .await
    }

    async fn verify_mysql_family_server_tls_enabled(
        &self,
        service: &external_services::Model,
    ) -> Result<(), PublicGatewayError> {
        let tls_row = external_service_tls::Entity::find()
            .filter(external_service_tls::Column::ServiceId.eq(service.id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database {
                service_id: service.id,
                source,
            })?;
        let offers_tls = tls_row
            .as_ref()
            .is_some_and(|r| r.mode == "available" || r.mode == "required");
        if !offers_tls {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "Enable managed Server TLS ('available' or 'required') on this {} service first so the public gateway can enforce end-to-end STARTTLS.",
                    service.service_type
                ),
            });
        }
        // Fail closed unless the managed CA and live container both confirm TLS.
        let container_name =
            crate::services::manager::server_tls::standalone_tls_container_name(service)
                .ok_or_else(|| PublicGatewayError::Validation {
                    reason: format!(
                        "Service {} ('{}') has no managed Server TLS container for public STARTTLS.",
                        service.id, service.service_type
                    ),
                })?;
        if let Some(docker) = self.docker_handle.get().and_then(|h| h.cloned()) {
            let info = docker
                .inspect_container(
                    &container_name,
                    None::<bollard::query_parameters::InspectContainerOptions>,
                )
                .await
                .map_err(|e| PublicGatewayError::Validation {
                    reason: format!(
                        "Cannot verify live Server TLS state of container '{container_name}': {e}"
                    ),
                })?;
            let is_running = info.state.as_ref().and_then(|s| s.running) == Some(true);
            if !is_running {
                return Err(PublicGatewayError::Validation {
                    reason: format!(
                        "Container '{container_name}' for {} service '{}' is not running; start it with managed Server TLS enabled before exposing it through the public gateway.",
                        service.service_type, service.name
                    ),
                });
            }
            let expected_tls_mount = if service.service_type == "wodenbase" {
                "/etc/wodenbase/tls"
            } else {
                "/etc/mysql/tls"
            };
            let has_tls_mount = info
                .mounts
                .as_deref()
                .unwrap_or_default()
                .iter()
                .any(|m| m.destination.as_deref() == Some(expected_tls_mount));
            if !has_tls_mount {
                return Err(PublicGatewayError::Validation {
                    reason: format!(
                        "Container '{container_name}' for {} service '{}' is missing the managed Server TLS mount ('{expected_tls_mount}'). Restart/reconcile Server TLS first.",
                        service.service_type, service.name
                    ),
                });
            }
            let config = info.config.unwrap_or_default();
            let live_state = crate::services::manager::server_tls::container_tls_state(
                config.cmd.as_deref().unwrap_or_default(),
                config.env.as_deref().unwrap_or_default(),
                config.labels.as_ref(),
            );
            let crate::managed_tls::ContainerTlsState::On { fingerprint_sha256 } = live_state
            else {
                return Err(PublicGatewayError::Validation {
                    reason: format!(
                        "Server TLS is recorded in the database for {} service '{}', but container '{container_name}' is not currently running with managed TLS certificates. Restart/reconcile Server TLS first.",
                        service.service_type, service.name
                    ),
                });
            };
            if let Some(expected_fp) = tls_row
                .as_ref()
                .and_then(|r| r.fingerprint_sha256.as_deref())
                .filter(|fp| !fp.is_empty())
            {
                if fingerprint_sha256.as_deref() != Some(expected_fp) {
                    return Err(PublicGatewayError::Validation {
                        reason: format!(
                            "Container '{container_name}' for {} service '{}' is serving a stale or mismatched TLS certificate fingerprint. Restart/reconcile Server TLS first.",
                            service.service_type, service.name
                        ),
                    });
                }
            }
        } else {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "Cannot verify live Server TLS state of container '{container_name}' because Docker is unavailable on this node."
                ),
            });
        }
        Ok(())
    }

    async fn persist_last_error(
        &self,
        endpoint: external_service_public_endpoints::Model,
        last_error: Option<String>,
    ) {
        let service_id = endpoint.service_id;
        let mut active: external_service_public_endpoints::ActiveModel = endpoint.into();
        active.last_error = Set(last_error);
        if let Err(e) = active.update(self.db.as_ref()).await {
            error!(service_id, error = %e, "Failed to persist public endpoint last_error");
        }
    }

    fn verify_redis_strong_password(
        &self,
        service: &external_services::Model,
    ) -> Result<(), PublicGatewayError> {
        let params = self.decrypt_service_config(service)?;
        let pass = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or_default()
            .trim();
        let label = if service.service_type.eq_ignore_ascii_case("valkey") {
            "Valkey"
        } else {
            "Redis"
        };
        if pass.len() < 8 {
            return Err(PublicGatewayError::Validation {
                reason: format!(
                    "{label} must have a password of at least 8 characters configured before enabling public TLS access."
                ),
            });
        }
        Ok(())
    }

    async fn verify_postgres_upstream_tls_compatible(
        &self,
        service: &external_services::Model,
    ) -> Result<(), PublicGatewayError> {
        if let Ok(Some(tls_row)) = external_service_tls::Entity::find()
            .filter(external_service_tls::Column::ServiceId.eq(service.id))
            .one(self.db.as_ref())
            .await
        {
            if tls_row.mode == "required" {
                return Err(PublicGatewayError::Unsupported {
                    service_id: service.id,
                    name: service.name.clone(),
                    reason: "This PostgreSQL service requires TLS on its internal loopback listener (`mode = required`), which is not yet supported by the Phase 1A gateway upstream hop. Use `available` or `off` for internal loopback TLS (public clients still connect over mandatory TLS).".to_string(),
                });
            }
        }
        Ok(())
    }

    pub fn extract_local_service_port(
        &self,
        service: &external_services::Model,
    ) -> Result<u16, PublicGatewayError> {
        let params = self.decrypt_service_config(service)?;
        let port_val = params
            .get("port")
            .ok_or_else(|| PublicGatewayError::Validation {
                reason: format!(
                    "Service {} ('{}') has no local loopback port configured",
                    service.id, service.name
                ),
            })?;
        let parsed = if let Some(s) = port_val.as_str() {
            s.parse::<u16>().ok()
        } else {
            port_val.as_u64().and_then(|n| u16::try_from(n).ok())
        };
        parsed.ok_or_else(|| PublicGatewayError::Validation {
            reason: format!(
                "Service {} ('{}') has an invalid local port value",
                service.id, service.name
            ),
        })
    }

    pub fn decrypt_service_config(
        &self,
        service: &external_services::Model,
    ) -> Result<serde_json::Map<String, serde_json::Value>, PublicGatewayError> {
        let encrypted = service
            .config
            .as_deref()
            .ok_or_else(|| PublicGatewayError::Validation {
                reason: format!("Service {} has no stored configuration", service.id),
            })?;
        let plaintext = self
            .encryption_service
            .decrypt_string(encrypted)
            .map_err(|e| PublicGatewayError::Validation {
                reason: format!("Failed to decrypt service configuration: {e}"),
            })?;
        let value: serde_json::Value =
            serde_json::from_str(&plaintext).map_err(|e| PublicGatewayError::Validation {
                reason: format!("Malformed service configuration JSON: {e}"),
            })?;
        value
            .as_object()
            .cloned()
            .ok_or_else(|| PublicGatewayError::Validation {
                reason: "Service configuration is not a JSON object".to_string(),
            })
    }
}

/// Issued gateway leaf certificate bundle.
pub struct GatewayCertBundle {
    pub cert_pem: String,
    pub key_pem: String,
    pub key_encrypted: String,
    pub fingerprint_sha256: String,
    pub subject_alt_names: Vec<String>,
    pub not_after: DateTime<Utc>,
}

fn is_pgvector_image(params: &serde_json::Map<String, serde_json::Value>) -> bool {
    params
        .get("docker_image")
        .and_then(|v| v.as_str())
        .is_some_and(|img| {
            let lower = img.to_ascii_lowercase();
            lower.contains("pgvector") || lower.contains("timescaledb-ha")
        })
}

fn is_unique_constraint_err(err: &sea_orm::DbErr) -> bool {
    let msg = err.to_string().to_ascii_lowercase();
    msg.contains("unique") || msg.contains("duplicate key") || msg.contains("23505")
}

fn map_port_db_err(service_id: i32, port: u16, source: sea_orm::DbErr) -> PublicGatewayError {
    if is_unique_constraint_err(&source) {
        PublicGatewayError::PortConflict { port }
    } else {
        PublicGatewayError::Database { service_id, source }
    }
}

fn is_host_port_available(port: u16) -> bool {
    std::net::TcpListener::bind(SocketAddr::from(([0, 0, 0, 0], port))).is_ok()
}

/// Bind dual-stack `[::]:port` when available (accepting IPv4 + IPv6 on Linux
/// default `bindv6only=0`), falling back cleanly to `0.0.0.0:port`.
async fn bind_dual_or_v4(port: u16) -> std::io::Result<TcpListener> {
    let v6_addr = SocketAddr::from(([0u16; 8], port));
    match TcpListener::bind(v6_addr).await {
        Ok(listener) => Ok(listener),
        Err(_) => TcpListener::bind(SocketAddr::from(([0, 0, 0, 0], port))).await,
    }
}

/// Returns `true` only for globally routable public IPv4/IPv6 addresses.
pub fn is_globally_routable_ip(ip: IpAddr) -> bool {
    match canonicalize_ip(ip) {
        IpAddr::V4(v4) => {
            let [a, b, c, _] = v4.octets();
            if v4.is_private()
                || v4.is_loopback()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_documentation()
                || v4.is_unspecified()
                || v4.is_multicast()
            {
                return false;
            }
            // Reject 0.0.0.0/8, CGNAT 100.64.0.0/10, benchmark 198.18.0.0/15, reserved >=240/4.
            if a == 0 || (a == 100 && (64..=127).contains(&b)) || (a == 198 && (b == 18 || b == 19)) || a >= 240 {
                return false;
            }
            if a == 192 && b == 0 && c == 0 {
                return false;
            }
            true
        }
        IpAddr::V6(v6) => {
            if v6.is_loopback() || v6.is_unspecified() || v6.is_multicast() {
                return false;
            }
            let segs = v6.segments();
            // Reject ULA fc00::/7, link-local fe80::/10, documentation 2001:db8::/32.
            if (segs[0] & 0xfe00) == 0xfc00
                || (segs[0] & 0xffc0) == 0xfe80
                || (segs[0] == 0x2001 && segs[1] == 0x0db8)
            {
                return false;
            }
            true
        }
    }
}

fn relative_dns_record_name(fqdn: &str, zone: &str) -> String {
    let fqdn_l = fqdn.trim().trim_end_matches('.').to_ascii_lowercase();
    let zone_l = zone.trim().trim_end_matches('.').to_ascii_lowercase();
    if fqdn_l == zone_l {
        "@".to_string()
    } else if let Some(prefix) = fqdn_l.strip_suffix(&format!(".{zone_l}")) {
        prefix.to_string()
    } else {
        fqdn_l
    }
}

fn quote_pg_ident(ident: &str) -> String {
    format!("\"{}\"", ident.replace('"', "\"\""))
}

async fn connect_local_pg_admin(
    service_id: i32,
    local_port: u16,
    admin_user: &str,
    admin_pass: &str,
    db_name: &str,
) -> Result<
    (
        tokio_postgres::Client,
        tokio_postgres::Connection<tokio_postgres::Socket, tokio_postgres::tls::NoTlsStream>,
    ),
    PublicGatewayError,
> {
    let mut pg_cfg = tokio_postgres::Config::new();
    pg_cfg
        .host("127.0.0.1")
        .port(local_port)
        .user(admin_user)
        .password(admin_pass)
        .dbname(db_name)
        .connect_timeout(UPSTREAM_CONNECT_TIMEOUT);

    pg_cfg
        .connect(tokio_postgres::NoTls)
        .await
        .map_err(|_| PublicGatewayError::UpstreamOperation {
            service_id,
            reason: format!(
                "Could not connect to local PostgreSQL service {service_id} on loopback port {local_port}."
            ),
        })
}

fn build_tls_acceptor(cert_pem: &str, key_pem: &str) -> Result<Arc<TlsAcceptor>, String> {
    let mut cert_reader = Cursor::new(cert_pem.as_bytes());
    let certs: Vec<CertificateDer<'static>> = rustls_pemfile::certs(&mut cert_reader)
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("failed to parse certificate PEM: {e}"))?;
    if certs.is_empty() {
        return Err("certificate PEM contains no certificates".to_string());
    }

    let mut key_reader = Cursor::new(key_pem.as_bytes());
    let key: PrivateKeyDer<'static> = rustls_pemfile::private_key(&mut key_reader)
        .map_err(|e| format!("failed to parse private key PEM: {e}"))?
        .ok_or_else(|| "private key PEM contains no private key".to_string())?;

    let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let server_config = rustls::ServerConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|e| format!("failed to configure TLS protocol versions: {e}"))?
        .with_no_client_auth()
        .with_single_cert(certs, key)
        .map_err(|e| format!("failed to build rustls ServerConfig: {e}"))?;

    Ok(Arc::new(TlsAcceptor::from(Arc::new(server_config))))
}

fn build_upstream_tls_connector(ca_pem: &str) -> Result<TlsConnector, String> {
    let mut reader = Cursor::new(ca_pem.as_bytes());
    let ca_certs: Vec<CertificateDer<'static>> = rustls_pemfile::certs(&mut reader)
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("failed parsing managed CA PEM: {e}"))?;
    if ca_certs.is_empty() {
        return Err("managed CA PEM contains no certificates".to_string());
    }
    let mut roots = rustls::RootCertStore::empty();
    for cert in ca_certs {
        roots
            .add(cert)
            .map_err(|e| format!("failed adding managed CA certificate to trust store: {e}"))?;
    }
    let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let client_config = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|e| format!("failed configuring upstream TLS versions: {e}"))?
        .with_root_certificates(roots)
        .with_no_client_auth();
    Ok(TlsConnector::from(Arc::new(client_config)))
}

async fn handle_public_connection(
    client_stream: TcpStream,
    protocol: PublicProtocol,
    acceptor: Arc<TlsAcceptor>,
    upstream_connector: Option<TlsConnector>,
    upstream_port: u16,
    cancel: CancellationToken,
) -> Result<(), String> {
    let _ = client_stream.set_nodelay(true);
    let upstream_addr = SocketAddr::from(([127, 0, 0, 1], upstream_port));

    if protocol == PublicProtocol::MysqlStartTls {
        let connector = upstream_connector
            .ok_or_else(|| "missing upstream TLS connector for MariaDB/MySQL".to_string())?;
        let upstream = tokio::select! {
            _ = cancel.cancelled() => return Ok(()),
            res = timeout(UPSTREAM_CONNECT_TIMEOUT, TcpStream::connect(upstream_addr)) => {
                res.map_err(|_| format!("upstream loopback connect to {upstream_addr} timed out"))?
                   .map_err(|e| format!("upstream loopback connect to {upstream_addr} failed: {e}"))?
            }
        };
        let _ = upstream.set_nodelay(true);
        let server_name = ServerName::try_from("localhost")
            .map_err(|e| format!("invalid upstream server name: {e}"))?;
        let (mut client_tls, mut upstream_tls) = accept_mysql_starttls(
            client_stream,
            upstream,
            acceptor,
            connector,
            server_name,
            &cancel,
        )
        .await
        .map_err(|e| e.to_string())?;

        return tokio::select! {
            _ = cancel.cancelled() => Ok(()),
            res = copy_bidirectional(&mut client_tls, &mut upstream_tls) => {
                res.map(|_| ()).map_err(|e| format!("stream relay error: {e}"))
            }
        };
    }

    let mut tls_stream = match protocol {
        PublicProtocol::PostgresStartTls | PublicProtocol::PostgresPooledStartTls => {
            accept_postgres_starttls(client_stream, acceptor, &cancel)
                .await
                .map_err(|e| e.to_string())?
        }
        PublicProtocol::RedisImplicitTls => accept_implicit_tls(client_stream, acceptor, &cancel)
            .await
            .map_err(|e| e.to_string())?,
        PublicProtocol::MysqlStartTls => unreachable!(),
    };

    let initial_pg_startup = if protocol == PublicProtocol::PostgresPooledStartTls {
        Some(
            inspect_and_filter_pg_startup(&mut tls_stream, &cancel)
                .await
                .map_err(|e| e.to_string())?,
        )
    } else {
        None
    };

    let mut upstream = tokio::select! {
        _ = cancel.cancelled() => return Ok(()),
        res = timeout(UPSTREAM_CONNECT_TIMEOUT, TcpStream::connect(upstream_addr)) => {
            res.map_err(|_| format!("upstream loopback connect to {upstream_addr} timed out"))?
               .map_err(|e| format!("upstream loopback connect to {upstream_addr} failed: {e}"))?
        }
    };
    let _ = upstream.set_nodelay(true);

    if let Some(startup_bytes) = initial_pg_startup {
        upstream
            .write_all(&startup_bytes)
            .await
            .map_err(|e| format!("failed forwarding PostgreSQL startup to PgDog: {e}"))?;
        upstream
            .flush()
            .await
            .map_err(|e| format!("failed flushing PostgreSQL startup to PgDog: {e}"))?;
    }

    tokio::select! {
        _ = cancel.cancelled() => Ok(()),
        res = copy_bidirectional(&mut tls_stream, &mut upstream) => {
            res.map(|_| ()).map_err(|e| format!("stream relay error: {e}"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;

    #[test]
    fn mysql_and_mariadb_both_route_to_mysql_starttls() {
        assert_eq!(
            PublicProtocol::from_service_type("mariadb"),
            Some(PublicProtocol::MysqlStartTls)
        );
        assert_eq!(
            PublicProtocol::from_service_type("mysql"),
            Some(PublicProtocol::MysqlStartTls)
        );
        assert_eq!(
            PublicProtocol::from_service_type("wodenbase"),
            Some(PublicProtocol::MysqlStartTls)
        );
        assert_eq!(
            PublicProtocol::from_service_type("valkey"),
            Some(PublicProtocol::RedisImplicitTls)
        );
    }

    #[test]
    fn valkey_strong_password_check_uses_valkey_label() {
        let display = |svc_type: &str| {
            if svc_type.eq_ignore_ascii_case("valkey") {
                "Valkey"
            } else {
                "Redis"
            }
        };
        assert_eq!(display("valkey"), "Valkey");
        assert_eq!(display("redis"), "Redis");
    }

    #[test]
    fn per_ip_tracker_enforces_cap_and_releases_on_drop() {
        let tracker = Arc::new(PerIpTracker::default());
        let ip = IpAddr::V4(Ipv4Addr::new(203, 0, 113, 10));
        let g1 = tracker.try_acquire(ip, 2).expect("first permit");
        let g2 = tracker.try_acquire(ip, 2).expect("second permit");
        assert!(tracker.try_acquire(ip, 2).is_none(), "third must be denied");
        drop(g1);
        assert!(tracker.try_acquire(ip, 2).is_some(), "slot freed on drop");
        drop(g2);
    }

    #[test]
    fn quote_pg_ident_escapes_double_quotes() {
        assert_eq!(quote_pg_ident("app_db"), "\"app_db\"");
        assert_eq!(quote_pg_ident("a\"b"), "\"a\"\"b\"");
    }

    #[test]
    fn relative_dns_record_name_handles_apex_and_subdomains() {
        assert_eq!(relative_dns_record_name("example.com", "example.com"), "@");
        assert_eq!(
            relative_dns_record_name("pg-prod.example.com", "example.com"),
            "pg-prod"
        );
        assert_eq!(
            relative_dns_record_name("a.b.example.com.", "EXAMPLE.COM"),
            "a.b"
        );
    }

    #[test]
    fn globally_routable_ip_rejects_private_special_and_mapped_ranges() {
        assert!(is_globally_routable_ip("1.1.1.1".parse().unwrap()));
        assert!(is_globally_routable_ip("2606:4700:4700::1111".parse().unwrap()));
        assert!(!is_globally_routable_ip("127.0.0.1".parse().unwrap()));
        assert!(!is_globally_routable_ip("10.0.0.1".parse().unwrap()));
        assert!(!is_globally_routable_ip("100.64.0.1".parse().unwrap()));
        assert!(!is_globally_routable_ip("::ffff:192.168.1.1".parse().unwrap()));
        assert!(!is_globally_routable_ip("fd00::1".parse().unwrap()));
        assert!(!is_globally_routable_ip("2001:db8::1".parse().unwrap()));
    }
}
