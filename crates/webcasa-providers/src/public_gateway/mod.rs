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

pub mod protocol;

use std::collections::HashMap;
use std::io::Cursor;
use std::net::{IpAddr, SocketAddr};
use std::sync::atomic::{AtomicU16, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

use arc_swap::ArcSwap;
use chrono::{DateTime, Utc};
use protocol::{
    accept_implicit_tls, accept_postgres_starttls, canonicalize_ip, IpAllowlist, ProtocolError,
};
use rand::RngExt;
use rustls::pki_types::{CertificateDer, PrivateKeyDer};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set,
    TransactionTrait,
};
use thiserror::Error;
use tokio::io::copy_bidirectional;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, Semaphore};
use tokio::task::JoinHandle;
use tokio::time::timeout;
use tokio_rustls::TlsAcceptor;
use tokio_util::sync::CancellationToken;
use tracing::{debug, error, info, warn};
use webcasa_core::managed_service_pki;
use webcasa_core::EncryptionService;
use webcasa_entities::{
    external_service_public_endpoints, external_service_public_ports, external_service_tls,
    external_services,
};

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
    RedisImplicitTls,
}

impl PublicProtocol {
    pub fn from_service_type(service_type: &str) -> Option<Self> {
        match service_type {
            "postgres" => Some(Self::PostgresStartTls),
            "redis" => Some(Self::RedisImplicitTls),
            _ => None,
        }
    }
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
    pub database_name: Option<String>,
    pub cert_fingerprint_sha256: Option<String>,
    pub cert_subject_alt_names: Vec<String>,
    pub cert_not_after: Option<DateTime<Utc>>,
    pub active_connections: u64,
    pub rejected_connections: u64,
    pub last_error: Option<String>,
    pub pgvector_image_ready: bool,
}

/// Input to update a service's public endpoint.
#[derive(Debug, Clone)]
pub struct UpdatePublicEndpointInput {
    pub enabled: bool,
    pub host_override: Option<String>,
    pub direct_port: Option<u16>,
    pub max_client_connections: Option<i32>,
    pub allowed_cidrs: Vec<String>,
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
    local_workloads_enabled: bool,
    node_permits: Arc<Semaphore>,
    listeners: Mutex<HashMap<i32, RunningListener>>,
}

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
        local_workloads_enabled: bool,
    ) -> Self {
        Self {
            db,
            encryption_service,
            managed_tls,
            local_workloads_enabled,
            node_permits: Arc::new(Semaphore::new(NODE_MAX_PUBLIC_CONNECTIONS)),
            listeners: Mutex::new(HashMap::new()),
        }
    }

    pub async fn runtime_status(&self, service_id: i32) -> ListenerRuntimeStatus {
        let map = self.listeners.lock().await;
        match map.get(&service_id) {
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

    /// Immediately stop the public listener for `service_id` and terminate all
    /// active sessions.
    pub async fn stop_service(&self, service_id: i32) {
        let removed = {
            let mut map = self.listeners.lock().await;
            map.remove(&service_id)
        };
        if let Some(running) = removed {
            info!(
                service_id,
                port = running.port,
                "Stopping public database TLS listener and terminating active sessions"
            );
            running.shutdown();
        }
    }

    pub async fn shutdown_all(&self) {
        let all: Vec<(i32, RunningListener)> = {
            let mut map = self.listeners.lock().await;
            map.drain().collect()
        };
        for (service_id, running) in all {
            debug!(
                service_id,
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
                    "Service type '{}' is not yet supported for public TLS endpoints (Phase 1A supports PostgreSQL and Redis; MariaDB requires native server TLS support in Phase 1B).",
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

        let runtime = self.runtime_status(service_id).await;
        let params = self.decrypt_service_config(&service).ok();
        let database_name = params
            .as_ref()
            .and_then(|p| p.get("database").and_then(|v| v.as_str()))
            .map(ToString::to_string);
        let pgvector_image_ready = service.service_type == "postgres"
            && params.as_ref().is_some_and(is_pgvector_image);

        let (
            enabled,
            host_override,
            direct_port,
            max_client_connections,
            allowed_cidrs,
            tls_mode,
            public_role_name,
            cert_fingerprint_sha256,
            cert_subject_alt_names,
            cert_not_after,
            last_error,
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
                row.gateway_cert_fingerprint,
                sans,
                row.gateway_cert_not_after,
                row.last_error,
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
                None,
                Vec::new(),
                None,
                None,
            )
        };

        let allowlist = IpAllowlist::parse(&allowed_cidrs).unwrap_or_default();

        Ok(PublicEndpointSnapshot {
            service_id,
            service_name: service.name,
            service_type: service.service_type,
            supported,
            unsupported_reason,
            enabled,
            listening: runtime.listening,
            host_override,
            direct_port,
            max_client_connections,
            allowed_cidrs,
            allows_all_ipv4: allowlist.allows_all_ipv4(),
            allows_all_ipv6: allowlist.allows_all_ipv6(),
            tls_mode,
            public_role_name,
            database_name,
            cert_fingerprint_sha256,
            cert_subject_alt_names,
            cert_not_after,
            active_connections: runtime.active_connections,
            rejected_connections: runtime.rejected_connections,
            last_error,
            pgvector_image_ready,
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

        // Strict admin gate (fixes ZCode P0-2):
        // Enabling, disabling an enabled endpoint, changing host_override (CA
        // signing oracle), raising max_client_connections, changing port, or
        // widening CIDRs all require PlatformAdmin.
        let host_changed = input.host_override != prev_host;
        let port_changed = input.direct_port.is_some() && input.direct_port != prev_port;
        let max_raised = max_conns > prev_max;
        let toggling_state = input.enabled != prev_enabled;
        let widening_cidrs = next_allowlist.is_wider_than(&prev_allowlist);

        let requires_admin =
            toggling_state || host_changed || port_changed || max_raised || widening_cidrs;
        if requires_admin && !input.is_instance_admin {
            return Err(PublicGatewayError::AdminRequired {
                reason: "Enabling/disabling public access, modifying host SAN, changing port, raising connection limits, or widening CIDRs requires an instance administrator.".to_string(),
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

        let cidrs_json =
            serde_json::to_string(&normalized_cidrs).unwrap_or_else(|_| "[]".to_string());

        if let Some(row) = existing {
            let next_version = row.config_version.saturating_add(1);
            let mut active: external_service_public_endpoints::ActiveModel = row.into();
            active.enabled = Set(input.enabled);
            active.host_override = Set(input.host_override.clone());
            active.direct_port = Set(leased_port.map(i32::from));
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
                max_client_connections: Set(max_conns),
                allowed_cidrs: Set(cidrs_json),
                tls_mode: Set("required".to_string()),
                public_role_name: Set(None),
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
            self.reconcile_service(service_id).await?;
        } else {
            self.stop_service(service_id).await;
        }

        let snapshot = self.get_status(service_id).await?;
        Ok(UpdatePublicEndpointOutcome {
            service_name: service.name,
            previous_enabled: prev_enabled,
            new_enabled: input.enabled,
            direct_port: leased_port.map(i32::from),
            allowed_cidrs: normalized_cidrs,
            max_client_connections: max_conns,
            snapshot,
        })
    }

    /// Mint or rotate a dedicated least-privilege PostgreSQL role (`wc_pub_<id>`)
    /// with a fresh CSPRNG password (never persisted or logged).
    pub async fn mint_public_postgres_role(
        &self,
        service_id: i32,
    ) -> Result<MintedPublicCredential, PublicGatewayError> {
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
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let (host_override, direct_port) = if let Some(row) = existing {
            let h = row.host_override.clone();
            let p = row.direct_port.and_then(|v| u16::try_from(v).ok());
            let mut active: external_service_public_endpoints::ActiveModel = row.into();
            active.public_role_name = Set(Some(role_name.clone()));
            active
                .update(self.db.as_ref())
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
            (h, p)
        } else {
            let new_row = external_service_public_endpoints::ActiveModel {
                service_id: Set(service_id),
                enabled: Set(false),
                host_override: Set(None),
                direct_port: Set(None),
                max_client_connections: Set(DEFAULT_SERVICE_CONNECTIONS),
                allowed_cidrs: Set("[]".to_string()),
                tls_mode: Set("required".to_string()),
                public_role_name: Set(Some(role_name.clone())),
                config_version: Set(1),
                ..Default::default()
            };
            new_row
                .insert(self.db.as_ref())
                .await
                .map_err(|source| PublicGatewayError::Database { service_id, source })?;
            (None, None)
        };

        Ok(MintedPublicCredential {
            service_name: service.name,
            role_name,
            password: new_password,
            database_name: db_name.to_string(),
            host_override,
            direct_port,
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
            let already_ours = {
                let map = self.listeners.lock().await;
                map.get(&service_id)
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
        protocol: PublicProtocol,
        public_port: u16,
        upstream_port: u16,
        allowlist: IpAllowlist,
        max_connections: usize,
        cert_pem: &str,
        key_pem: &str,
        config_version: i64,
    ) -> Result<(), PublicGatewayError> {
        if allowlist.is_empty() {
            return Err(PublicGatewayError::Protocol(ProtocolError::EmptyAllowlist));
        }

        let acceptor = build_tls_acceptor(cert_pem, key_pem).map_err(|reason| {
            PublicGatewayError::TlsCertificate { service_id, reason }
        })?;

        let mut map = self.listeners.lock().await;

        if let Some(existing) = map.get_mut(&service_id) {
            if config_version < existing.config_version {
                debug!(
                    service_id,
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

        let task = tokio::spawn(async move {
            info!(
                service_id,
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
                                warn!(service_id, port = public_port, error = %e, "Accept error on public database listener");
                                tokio::time::sleep(Duration::from_millis(50)).await;
                                continue;
                            }
                        };

                        let peer_ip = peer_addr.ip();
                        if !task_allowlist.load().allows(peer_ip) {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            debug!(service_id, %peer_ip, "Rejected public database connection: IP not in allowlist");
                            drop(client_stream);
                            continue;
                        }

                        let Some(ip_guard) = per_ip_tracker.try_acquire(peer_ip, PER_IP_MAX_CONNECTIONS) else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, %peer_ip, "Rejected public database connection: per-IP concurrency limit reached");
                            drop(client_stream);
                            continue;
                        };

                        let Ok(node_permit) = node_permits.clone().try_acquire_owned() else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, %peer_ip, "Rejected public database connection: node connection budget exhausted");
                            drop(ip_guard);
                            drop(client_stream);
                            continue;
                        };

                        let svc_sem = task_svc_permits.load_full();
                        let Ok(svc_permit) = svc_sem.try_acquire_owned() else {
                            task_rejected.fetch_add(1, Ordering::Relaxed);
                            warn!(service_id, %peer_ip, "Rejected public database connection: service connection limit reached");
                            drop(node_permit);
                            drop(ip_guard);
                            drop(client_stream);
                            continue;
                        };

                        let conn_acceptor = task_acceptor.load_full();
                        let conn_cancel = (*task_session_cancel.load_full()).clone();
                        let conn_upstream = task_upstream.load(Ordering::Relaxed);
                        let conn_active = task_active.clone();
                        let conn_rejected = task_rejected.clone();

                        tokio::spawn(async move {
                            let _ip_guard = ip_guard;
                            let _node_permit = node_permit;
                            let _svc_permit = svc_permit;
                            conn_active.fetch_add(1, Ordering::Relaxed);

                            let outcome = handle_public_connection(
                                client_stream,
                                protocol,
                                conn_acceptor,
                                conn_upstream,
                                conn_cancel,
                            )
                            .await;

                            conn_active.fetch_sub(1, Ordering::Relaxed);
                            if let Err(e) = outcome {
                                conn_rejected.fetch_add(1, Ordering::Relaxed);
                                debug!(service_id, %peer_ip, error = %e, "Public database connection closed with error");
                            }
                        });
                    }
                }
            }
            info!(service_id, port = public_port, "Public database TLS listener stopped");
        });

        // Swap in new listener and shut down any previous one on the old port.
        if let Some(old) = map.insert(
            service_id,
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

    /// Reconcile all enabled local standalone public endpoints on startup.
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
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let Some(service) = service else {
            self.stop_service(service_id).await;
            return Ok(());
        };

        let endpoint = external_service_public_endpoints::Entity::find()
            .filter(external_service_public_endpoints::Column::ServiceId.eq(service_id))
            .one(self.db.as_ref())
            .await
            .map_err(|source| PublicGatewayError::Database { service_id, source })?;

        let Some(endpoint) = endpoint else {
            self.stop_service(service_id).await;
            return Ok(());
        };

        if !endpoint.enabled || service.status != "running" {
            self.stop_service(service_id).await;
            return Ok(());
        }

        let protocol = match self.check_eligibility(&service) {
            Ok(p) => p,
            Err(e) => {
                self.stop_service(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        };

        // Re-verify Redis password strength on every reconcile (fixes ZCode P0-1).
        if protocol == PublicProtocol::RedisImplicitTls {
            if let Err(e) = self.verify_redis_strong_password(&service) {
                self.stop_service(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        }

        if protocol == PublicProtocol::PostgresStartTls {
            if let Err(e) = self.verify_postgres_upstream_tls_compatible(&service).await {
                self.stop_service(service_id).await;
                self.persist_last_error(endpoint, Some(e.to_string())).await;
                return Err(e);
            }
        }

        let upstream_port = self.extract_local_service_port(&service)?;
        let Some(public_port) = endpoint.direct_port.and_then(|p| u16::try_from(p).ok()) else {
            self.stop_service(service_id).await;
            return Err(PublicGatewayError::Validation {
                reason: "Public endpoint is enabled but has no leased direct_port".to_string(),
            });
        };

        let cidr_list: Vec<String> =
            serde_json::from_str(&endpoint.allowed_cidrs).unwrap_or_default();
        let allowlist = IpAllowlist::parse(&cidr_list)?;

        let (Some(cert_pem), Some(key_enc)) = (
            endpoint.gateway_cert_pem.as_deref(),
            endpoint.gateway_key_encrypted.as_deref(),
        ) else {
            self.stop_service(service_id).await;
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

        let result = self
            .start_or_update_listener(
                service_id,
                protocol,
                public_port,
                upstream_port,
                allowlist,
                max_conns,
                cert_pem,
                &key_pem,
                endpoint.config_version,
            )
            .await;

        self.persist_last_error(endpoint, result.as_ref().err().map(ToString::to_string))
            .await;

        result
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
        if pass.len() < 8 {
            return Err(PublicGatewayError::Validation {
                reason: "Redis must have a password of at least 8 characters configured before enabling public TLS access.".to_string(),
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

async fn handle_public_connection(
    client_stream: TcpStream,
    protocol: PublicProtocol,
    acceptor: Arc<TlsAcceptor>,
    upstream_port: u16,
    cancel: CancellationToken,
) -> Result<(), String> {
    let _ = client_stream.set_nodelay(true);

    let mut tls_stream = match protocol {
        PublicProtocol::PostgresStartTls => {
            accept_postgres_starttls(client_stream, acceptor, &cancel)
                .await
                .map_err(|e| e.to_string())?
        }
        PublicProtocol::RedisImplicitTls => accept_implicit_tls(client_stream, acceptor, &cancel)
            .await
            .map_err(|e| e.to_string())?,
    };

    let upstream_addr = SocketAddr::from(([127, 0, 0, 1], upstream_port));
    let mut upstream = tokio::select! {
        _ = cancel.cancelled() => return Ok(()),
        res = timeout(UPSTREAM_CONNECT_TIMEOUT, TcpStream::connect(upstream_addr)) => {
            res.map_err(|_| format!("upstream loopback connect to {upstream_addr} timed out"))?
               .map_err(|e| format!("upstream loopback connect to {upstream_addr} failed: {e}"))?
        }
    };
    let _ = upstream.set_nodelay(true);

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
}
