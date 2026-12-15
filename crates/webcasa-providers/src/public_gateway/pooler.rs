// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Isolated connection pooler sidecar management for DBaaS Phase 1B.
//!
//! Runs an unmodified, pinned PgDog container (`ghcr.io/pgdogdev/pgdog`) per
//! pooled PostgreSQL service on a dedicated per-service Docker network
//! (`webcasa-db-pool-<service_id>`) that attaches only the target PostgreSQL
//! container and its PgDog sidecar.
//!
//! Security properties:
//! - PgDog never joins the shared `temps` network; lateral movement across
//!   tenants is blocked at the Docker network boundary.
//! - PgDog's client port (`6432/tcp`) is published exclusively on `127.0.0.1`
//!   (ephemeral loopback port). Public traffic always enters through Web.Casa's
//!   `PublicDatabaseGateway` (CIDR allowlist + rate limits + mandatory TLS +
//!   `admin` database rejection).
//! - `pgdog.toml` (`0644`) and `users.toml` (`0600`) are built in memory as a
//!   POSIX tar archive and uploaded directly into `/pgdog` of the container's
//!   ephemeral writable layer (never written to the host's application data
//!   directory, and destroyed when the sidecar container is removed).
//! - Container and network lifecycle operations strictly verify ownership
//!   labels (`webcasa.component`, `webcasa.service_id`) before stopping or
//!   removing any Docker resource so unmanaged operator containers are never
//!   touched.
//! - Container resources are strictly bounded (128 MiB RAM, 0.5 CPU, 128 PIDs,
//!   `no-new-privileges:true`, all Linux capabilities dropped).

use std::collections::{HashMap, HashSet};
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;

use async_trait::async_trait;
use bollard::body_full;
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HostConfig, NetworkConnectRequest,
    NetworkCreateRequest, NetworkDisconnectRequest, NetworkingConfig, PortBinding, RestartPolicy,
    RestartPolicyNameEnum,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptionsBuilder,
    ListContainersOptionsBuilder, ListNetworksOptionsBuilder, RemoveContainerOptionsBuilder,
    StartContainerOptionsBuilder, StopContainerOptionsBuilder, UploadToContainerOptionsBuilder,
};
use bollard::Docker;
use futures::StreamExt;
use rand::RngExt;
use sha2::{Digest, Sha256};
use thiserror::Error;
use tokio::net::TcpStream;
use tokio::time::{sleep, timeout, Instant};
use tracing::{debug, info, warn};

/// Pinned official PgDog release image (unmodified upstream container).
pub const PGDOG_DEFAULT_IMAGE: &str = "ghcr.io/pgdogdev/pgdog:v0.1.68";
/// Engine identifier stored in `external_service_public_endpoints.pooler_engine`.
pub const POOLER_ENGINE_PGDOG: &str = "pgdog";
/// Internal container port PgDog listens on.
const PGDOG_CONTAINER_PORT: u16 = 6432;
/// Default max server connections per database pool.
pub const DEFAULT_POOL_SIZE: i32 = 20;
/// Minimum configurable server connections per database pool.
pub const MIN_POOL_SIZE: i32 = 5;
/// Maximum configurable server connections per database pool.
pub const MAX_POOL_SIZE: i32 = 100;

/// Docker labels used to identify and reconcile managed pooler resources.
const LABEL_COMPONENT: &str = "webcasa.component";
const LABEL_COMPONENT_POOLER: &str = "db-pooler";
const LABEL_COMPONENT_NETWORK: &str = "db-pooler-network";
const LABEL_SERVICE_ID: &str = "webcasa.service_id";
const LABEL_CONFIG_HASH: &str = "webcasa.pooler_config_hash";

/// Resource limits for each PgDog sidecar (safe for 1 vCPU / 2 GB hosts).
const PGDOG_MEMORY_BYTES: i64 = 128 * 1024 * 1024;
const PGDOG_NANO_CPUS: i64 = 500_000_000;
const PGDOG_PIDS_LIMIT: i64 = 128;
const PGDOG_READY_TIMEOUT: Duration = Duration::from_secs(15);
const PGDOG_IMAGE_PULL_TIMEOUT: Duration = Duration::from_secs(120);

/// Pooling mode exposed to users (maps directly to PgDog `pooler_mode`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PoolMode {
    Transaction,
    Session,
}

impl PoolMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Transaction => "transaction",
            Self::Session => "session",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, PoolerError> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "transaction" => Ok(Self::Transaction),
            "session" => Ok(Self::Session),
            other => Err(PoolerError::InvalidPoolMode {
                mode: other.to_string(),
            }),
        }
    }
}

/// Errors produced while managing a database connection pooler sidecar.
#[derive(Debug, Error)]
pub enum PoolerError {
    #[error("Invalid pool_mode '{mode}'; expected 'transaction' or 'session'")]
    InvalidPoolMode { mode: String },
    #[error("default_pool_size {size} out of allowed range ({min}..={max})")]
    InvalidPoolSize { size: i32, min: i32, max: i32 },
    #[error("Pooler configuration for service {service_id} is incomplete: {reason}")]
    InvalidConfig { service_id: i32, reason: String },
    #[error("Docker operation failed for pooler of service {service_id}: {reason}")]
    Docker { service_id: i32, reason: String },
    #[error("PgDog sidecar for service {service_id} did not become ready within {secs}s")]
    StartupTimeout { service_id: i32, secs: u64 },
}

/// Desired runtime specification for a service's connection pooler sidecar.
#[derive(Clone)]
pub struct PoolerSpec {
    pub service_id: i32,
    pub postgres_container_name: String,
    pub database_name: String,
    pub role_name: String,
    /// Plaintext password for `role_name` (never logged; streamed into container memory/layer only).
    pub role_password: String,
    pub pool_mode: PoolMode,
    pub default_pool_size: i32,
    pub max_client_connections: i32,
}

impl std::fmt::Debug for PoolerSpec {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PoolerSpec")
            .field("service_id", &self.service_id)
            .field("postgres_container_name", &self.postgres_container_name)
            .field("database_name", &self.database_name)
            .field("role_name", &self.role_name)
            .field("role_password", &"***")
            .field("pool_mode", &self.pool_mode)
            .field("default_pool_size", &self.default_pool_size)
            .field("max_client_connections", &self.max_client_connections)
            .finish()
    }
}

/// Pluggable pooler engine abstraction so future engines can be swapped cleanly.
#[async_trait]
pub trait PoolerEngine: Send + Sync {
    async fn ensure_running(&self, spec: &PoolerSpec) -> Result<SocketAddr, PoolerError>;
    async fn stop_and_cleanup(
        &self,
        service_id: i32,
        postgres_container_name: Option<&str>,
    ) -> Result<(), PoolerError>;
    async fn cleanup_orphans(&self, active_service_ids: &HashSet<i32>)
        -> Result<usize, PoolerError>;
    /// Inspect the sidecar container's current ephemeral loopback port if it is
    /// running, so the public gateway can self-heal after an `UNLESS_STOPPED`
    /// container restart that reassigned `host_port = 0`.
    async fn current_loopback_port(&self, _service_id: i32) -> Option<u16> {
        None
    }
}

/// Deterministic container name for a service's PgDog sidecar.
pub fn pooler_container_name(service_id: i32) -> String {
    format!("webcasa-pgdog-{service_id}")
}

/// Deterministic isolated Docker network name for a service's PgDog sidecar.
pub fn pooler_network_name(service_id: i32) -> String {
    format!("webcasa-db-pool-{service_id}")
}

/// Validate `default_pool_size` is within safe bounds.
pub fn validate_pool_size(size: i32) -> Result<i32, PoolerError> {
    if !(MIN_POOL_SIZE..=MAX_POOL_SIZE).contains(&size) {
        return Err(PoolerError::InvalidPoolSize {
            size,
            min: MIN_POOL_SIZE,
            max: MAX_POOL_SIZE,
        });
    }
    Ok(size)
}

/// Escape a string for TOML basic string literal (`"..."`).
pub fn toml_escape(value: &str) -> String {
    let mut out = String::with_capacity(value.len() + 2);
    out.push('"');
    for ch in value.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// Render `pgdog.toml` for a single isolated PostgreSQL service.
pub fn render_pgdog_toml(spec: &PoolerSpec, admin_password: &str) -> String {
    format!(
        r#"[general]
host = "0.0.0.0"
port = {port}
default_pool_size = {pool_size}
pooler_mode = {pool_mode}
admin_user = "webcasa_internal_admin"
admin_password = {admin_password}
connect_timeout = 5000
idle_timeout = 300000
shutdown_timeout = 10000

[[databases]]
name = {db_name}
host = {pg_host}
port = 5432
pooler_mode = {pool_mode}
"#,
        port = PGDOG_CONTAINER_PORT,
        pool_size = spec.default_pool_size,
        pool_mode = toml_escape(spec.pool_mode.as_str()),
        admin_password = toml_escape(admin_password),
        db_name = toml_escape(&spec.database_name),
        pg_host = toml_escape(&spec.postgres_container_name),
    )
}

/// Render `users.toml` containing exclusively the service's least-privilege public role.
pub fn render_users_toml(spec: &PoolerSpec) -> String {
    format!(
        r#"[[users]]
name = {user_name}
database = {db_name}
password = {password}
pool_size = {pool_size}
pooler_mode = {pool_mode}
"#,
        user_name = toml_escape(&spec.role_name),
        db_name = toml_escape(&spec.database_name),
        password = toml_escape(&spec.role_password),
        pool_size = spec.default_pool_size,
        pool_mode = toml_escape(spec.pool_mode.as_str()),
    )
}

/// Compute a stable config drift hash (excludes ephemeral admin password so
/// unchanged specs reuse the running container without unnecessary restarts).
pub fn compute_pooler_config_hash(image: &str, spec: &PoolerSpec) -> String {
    let mut hasher = Sha256::new();
    hasher.update(image.as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.postgres_container_name.as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.database_name.as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.role_name.as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.role_password.as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.pool_mode.as_str().as_bytes());
    hasher.update(b"\0");
    hasher.update(spec.default_pool_size.to_be_bytes());
    hasher.update(spec.max_client_connections.to_be_bytes());
    hex::encode(hasher.finalize())
}

/// Build an in-memory POSIX ustar tar archive containing `pgdog.toml` (`0644`)
/// and `users.toml` (`0600`, containing role credentials) for upload into the
/// sidecar container's `/pgdog` directory.
pub fn build_config_tar(pgdog_toml: &str, users_toml: &str) -> Vec<u8> {
    let mut archive = Vec::with_capacity(4096);
    append_tar_file(&mut archive, "pgdog.toml", pgdog_toml.as_bytes(), 0o644);
    append_tar_file(&mut archive, "users.toml", users_toml.as_bytes(), 0o600);
    // End-of-archive marker: two 512-byte zero blocks.
    archive.extend_from_slice(&[0u8; 1024]);
    archive
}

fn append_tar_file(archive: &mut Vec<u8>, name: &str, content: &[u8], mode: u32) {
    let mut header = [0u8; 512];
    let name_bytes = name.as_bytes();
    let copy_len = name_bytes.len().min(100);
    header[..copy_len].copy_from_slice(&name_bytes[..copy_len]);

    write_octal(&mut header[100..108], u64::from(mode));
    write_octal(&mut header[108..116], 0); // uid
    write_octal(&mut header[116..124], 0); // gid
    write_octal(&mut header[124..136], content.len() as u64);
    write_octal(&mut header[136..148], 0); // mtime
    // Checksum field filled with spaces while computing checksum.
    header[148..156].fill(b' ');
    header[156] = b'0'; // regular file
    header[257..263].copy_from_slice(b"ustar\0");
    header[263..265].copy_from_slice(b"00");

    let checksum: u32 = header.iter().map(|&b| u32::from(b)).sum();
    let chk_str = format!("{checksum:06o}\0 ");
    header[148..156].copy_from_slice(&chk_str.as_bytes()[..8]);

    archive.extend_from_slice(&header);
    archive.extend_from_slice(content);
    let rem = content.len() % 512;
    if rem != 0 {
        archive.resize(archive.len() + (512 - rem), 0);
    }
}

fn write_octal(field: &mut [u8], value: u64) {
    let width = field.len().saturating_sub(1);
    let encoded = format!("{value:0width$o}");
    let bytes = encoded.as_bytes();
    let start = bytes.len().saturating_sub(width);
    let slice = &bytes[start..];
    field[..slice.len()].copy_from_slice(slice);
    field[slice.len()] = 0;
}

fn generate_ephemeral_admin_password() -> String {
    let mut raw = [0u8; 32];
    rand::rng().fill(&mut raw);
    hex::encode(raw)
}

/// Docker-backed PgDog sidecar pooler manager.
pub struct PgDogPooler {
    docker: Arc<Docker>,
    image: String,
}

impl PgDogPooler {
    pub fn new(docker: Arc<Docker>) -> Self {
        Self {
            docker,
            image: PGDOG_DEFAULT_IMAGE.to_string(),
        }
    }

    async fn ensure_image(&self, service_id: i32) -> Result<(), PoolerError> {
        if self.docker.inspect_image(&self.image).await.is_ok() {
            return Ok(());
        }
        info!(service_id, image = %self.image, "Pulling PgDog sidecar image");
        let opts = CreateImageOptionsBuilder::new()
            .from_image(&self.image)
            .build();
        let pull_fut = async {
            let mut stream = self.docker.create_image(Some(opts), None, None);
            while let Some(item) = stream.next().await {
                if let Err(e) = item {
                    return Err(PoolerError::Docker {
                        service_id,
                        reason: format!("failed pulling PgDog image '{}': {e}", self.image),
                    });
                }
            }
            Ok(())
        };
        timeout(PGDOG_IMAGE_PULL_TIMEOUT, pull_fut)
            .await
            .map_err(|_| PoolerError::Docker {
                service_id,
                reason: format!(
                    "timed out pulling PgDog image '{}' after {}s",
                    self.image,
                    PGDOG_IMAGE_PULL_TIMEOUT.as_secs()
                ),
            })?
    }

    async fn ensure_isolated_network(&self, service_id: i32) -> Result<String, PoolerError> {
        let network_name = pooler_network_name(service_id);
        if let Ok(net) = self.docker.inspect_network(&network_name, None).await {
            if !is_owned_pooler_network(net.labels.as_ref(), service_id) {
                return Err(PoolerError::Docker {
                    service_id,
                    reason: format!(
                        "refusing to reuse unmanaged Docker network '{network_name}' (missing expected Web.Casa pooler labels)"
                    ),
                });
            }
            return Ok(network_name);
        }
        let labels = HashMap::from([
            (
                LABEL_COMPONENT.to_string(),
                LABEL_COMPONENT_NETWORK.to_string(),
            ),
            (LABEL_SERVICE_ID.to_string(), service_id.to_string()),
        ]);
        let req = NetworkCreateRequest {
            name: network_name.clone(),
            driver: Some("bridge".to_string()),
            internal: Some(false),
            labels: Some(labels),
            ..Default::default()
        };
        match self.docker.create_network(req).await {
            Ok(_) => Ok(network_name),
            Err(e) => {
                // Concurrent create race: verify ownership if it exists now.
                if let Ok(net) = self.docker.inspect_network(&network_name, None).await {
                    if is_owned_pooler_network(net.labels.as_ref(), service_id) {
                        return Ok(network_name);
                    }
                }
                Err(PoolerError::Docker {
                    service_id,
                    reason: format!("failed to create isolated network '{network_name}': {e}"),
                })
            }
        }
    }

    async fn attach_postgres_to_network(
        &self,
        service_id: i32,
        network_name: &str,
        postgres_container_name: &str,
    ) -> Result<(), PoolerError> {
        let req = NetworkConnectRequest {
            container: postgres_container_name.to_string(),
            endpoint_config: Some(EndpointSettings {
                aliases: Some(vec![postgres_container_name.to_string()]),
                ..Default::default()
            }),
        };
        match self.docker.connect_network(network_name, req).await {
            Ok(()) => Ok(()),
            Err(e) => {
                let msg = e.to_string();
                if msg.contains("already exists") || msg.contains("already connected") {
                    Ok(())
                } else {
                    Err(PoolerError::Docker {
                        service_id,
                        reason: format!(
                            "failed connecting PostgreSQL container '{postgres_container_name}' to isolated network '{network_name}': {e}"
                        ),
                    })
                }
            }
        }
    }

    async fn inspect_running_loopback_addr(
        &self,
        container_name: &str,
        expected_hash: &str,
    ) -> Option<SocketAddr> {
        let info = self
            .docker
            .inspect_container(
                container_name,
                Some(InspectContainerOptionsBuilder::new().build()),
            )
            .await
            .ok()?;

        let running = info.state.as_ref().and_then(|s| s.running).unwrap_or(false);
        if !running {
            return None;
        }
        let labels = info.config.as_ref().and_then(|c| c.labels.as_ref())?;
        if labels.get(LABEL_CONFIG_HASH).map(String::as_str) != Some(expected_hash) {
            return None;
        }
        extract_loopback_port(&info)
    }

    /// Remove a managed PgDog sidecar container ONLY after verifying its
    /// ownership labels match `service_id`. Never touches unmanaged containers.
    async fn remove_managed_container_if_exists(
        &self,
        service_id: i32,
        container_name: &str,
    ) -> Result<(), PoolerError> {
        let inspect = match self
            .docker
            .inspect_container(
                container_name,
                Some(InspectContainerOptionsBuilder::new().build()),
            )
            .await
        {
            Ok(info) => info,
            Err(bollard::errors::Error::DockerResponseServerError {
                status_code: 404, ..
            }) => return Ok(()),
            Err(e) => {
                return Err(PoolerError::Docker {
                    service_id,
                    reason: format!(
                        "failed inspecting container '{container_name}' before removal: {e}"
                    ),
                });
            }
        };

        let labels = inspect.config.as_ref().and_then(|c| c.labels.as_ref());
        if !is_owned_pooler_container(labels, service_id) {
            return Err(PoolerError::Docker {
                service_id,
                reason: format!(
                    "refusing to stop or remove unmanaged container '{container_name}' (missing Web.Casa pooler ownership labels for service {service_id})"
                ),
            });
        }

        if let Err(e) = self
            .docker
            .stop_container(
                container_name,
                Some(StopContainerOptionsBuilder::new().t(5).build()),
            )
            .await
        {
            debug!(service_id, container = %container_name, error = %e, "stop_container returned non-fatal error before force remove");
        }
        self.docker
            .remove_container(
                container_name,
                Some(RemoveContainerOptionsBuilder::new().force(true).build()),
            )
            .await
            .map_err(|e| PoolerError::Docker {
                service_id,
                reason: format!("failed removing PgDog container '{container_name}': {e}"),
            })
    }

    async fn disconnect_and_remove_managed_network(
        &self,
        service_id: i32,
        network_name: &str,
        postgres_container_name: Option<&str>,
    ) -> Result<(), PoolerError> {
        let net = match self.docker.inspect_network(network_name, None).await {
            Ok(n) => n,
            Err(bollard::errors::Error::DockerResponseServerError {
                status_code: 404, ..
            }) => return Ok(()),
            Err(e) => {
                return Err(PoolerError::Docker {
                    service_id,
                    reason: format!("failed inspecting network '{network_name}': {e}"),
                });
            }
        };

        if !is_owned_pooler_network(net.labels.as_ref(), service_id) {
            return Err(PoolerError::Docker {
                service_id,
                reason: format!(
                    "refusing to remove unmanaged Docker network '{network_name}'"
                ),
            });
        }

        // Disconnect any attached containers (e.g. target PostgreSQL container) before removal.
        if let Some(containers) = net.containers {
            for (cid, endpoint) in containers {
                let target = endpoint.name.unwrap_or(cid);
                let _ = self
                    .docker
                    .disconnect_network(
                        network_name,
                        NetworkDisconnectRequest {
                            container: target,
                            force: Some(true),
                        },
                    )
                    .await;
            }
        } else if let Some(pg_name) = postgres_container_name {
            let _ = self
                .docker
                .disconnect_network(
                    network_name,
                    NetworkDisconnectRequest {
                        container: pg_name.to_string(),
                        force: Some(true),
                    },
                )
                .await;
        }

        self.docker
            .remove_network(network_name)
            .await
            .map_err(|e| PoolerError::Docker {
                service_id,
                reason: format!("failed removing isolated pooler network '{network_name}': {e}"),
            })
    }

    async fn wait_tcp_ready(service_id: i32, addr: SocketAddr) -> Result<(), PoolerError> {
        let deadline = Instant::now() + PGDOG_READY_TIMEOUT;
        while Instant::now() < deadline {
            if let Ok(Ok(_stream)) = timeout(Duration::from_secs(1), TcpStream::connect(addr)).await
            {
                return Ok(());
            }
            sleep(Duration::from_millis(200)).await;
        }
        Err(PoolerError::StartupTimeout {
            service_id,
            secs: PGDOG_READY_TIMEOUT.as_secs(),
        })
    }
}

fn extract_loopback_port(info: &bollard::models::ContainerInspectResponse) -> Option<SocketAddr> {
    let ports = info.network_settings.as_ref()?.ports.as_ref()?;
    let bindings = ports
        .get(&format!("{PGDOG_CONTAINER_PORT}/tcp"))?
        .as_ref()?;
    for b in bindings {
        if let Some(host_port) = b.host_port.as_deref().and_then(|p| p.parse::<u16>().ok()) {
            return Some(SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), host_port));
        }
    }
    None
}

#[async_trait]
impl PoolerEngine for PgDogPooler {
    async fn ensure_running(&self, spec: &PoolerSpec) -> Result<SocketAddr, PoolerError> {
        validate_pool_size(spec.default_pool_size)?;
        if spec.database_name.trim().is_empty()
            || spec.role_name.trim().is_empty()
            || spec.role_password.is_empty()
            || spec.postgres_container_name.trim().is_empty()
        {
            return Err(PoolerError::InvalidConfig {
                service_id: spec.service_id,
                reason: "database_name, role_name, role_password and postgres_container_name are required".to_string(),
            });
        }

        let container_name = pooler_container_name(spec.service_id);
        let config_hash = compute_pooler_config_hash(&self.image, spec);

        if let Some(addr) = self
            .inspect_running_loopback_addr(&container_name, &config_hash)
            .await
        {
            debug!(
                service_id = spec.service_id,
                %addr,
                "Reusing running PgDog sidecar with matching configuration hash"
            );
            return Ok(addr);
        }

        self.ensure_image(spec.service_id).await?;
        let network_name = self.ensure_isolated_network(spec.service_id).await?;
        self.attach_postgres_to_network(
            spec.service_id,
            &network_name,
            &spec.postgres_container_name,
        )
        .await?;

        // Replace any stale/drifted managed sidecar container cleanly (ownership-checked).
        self.remove_managed_container_if_exists(spec.service_id, &container_name)
            .await?;

        let admin_password = generate_ephemeral_admin_password();
        let pgdog_toml = render_pgdog_toml(spec, &admin_password);
        let users_toml = render_users_toml(spec);
        let config_tar = build_config_tar(&pgdog_toml, &users_toml);

        let port_key = format!("{PGDOG_CONTAINER_PORT}/tcp");
        let port_bindings = HashMap::from([(
            port_key.clone(),
            Some(vec![PortBinding {
                host_ip: Some("127.0.0.1".to_string()),
                host_port: Some("0".to_string()),
            }]),
        )]);

        let labels = HashMap::from([
            (
                LABEL_COMPONENT.to_string(),
                LABEL_COMPONENT_POOLER.to_string(),
            ),
            (LABEL_SERVICE_ID.to_string(), spec.service_id.to_string()),
            (LABEL_CONFIG_HASH.to_string(), config_hash),
        ]);

        let host_config = HostConfig {
            port_bindings: Some(port_bindings),
            memory: Some(PGDOG_MEMORY_BYTES),
            nano_cpus: Some(PGDOG_NANO_CPUS),
            pids_limit: Some(PGDOG_PIDS_LIMIT),
            security_opt: Some(vec!["no-new-privileges:true".to_string()]),
            cap_drop: Some(vec!["ALL".to_string()]),
            restart_policy: Some(RestartPolicy {
                name: Some(RestartPolicyNameEnum::UNLESS_STOPPED),
                maximum_retry_count: None,
            }),
            ..Default::default()
        };

        let networking_config = NetworkingConfig {
            endpoints_config: Some(HashMap::from([(
                network_name.clone(),
                EndpointSettings::default(),
            )])),
        };

        let body = ContainerCreateBody {
            image: Some(self.image.clone()),
            exposed_ports: Some(vec![port_key]),
            labels: Some(labels),
            host_config: Some(host_config),
            networking_config: Some(networking_config),
            ..Default::default()
        };

        let create_opts = CreateContainerOptionsBuilder::new()
            .name(&container_name)
            .build();
        self.docker
            .create_container(Some(create_opts), body)
            .await
            .map_err(|e| PoolerError::Docker {
                service_id: spec.service_id,
                reason: format!("failed to create PgDog container '{container_name}': {e}"),
            })?;

        // Stream config archive directly into `/pgdog` before starting container.
        let upload_opts = UploadToContainerOptionsBuilder::new().path("/pgdog").build();
        if let Err(e) = self
            .docker
            .upload_to_container(&container_name, Some(upload_opts), body_full(config_tar.into()))
            .await
        {
            let _ = self
                .remove_managed_container_if_exists(spec.service_id, &container_name)
                .await;
            return Err(PoolerError::Docker {
                service_id: spec.service_id,
                reason: format!("failed uploading config to PgDog container '{container_name}': {e}"),
            });
        }

        if let Err(e) = self
            .docker
            .start_container(
                &container_name,
                Some(StartContainerOptionsBuilder::new().build()),
            )
            .await
        {
            let _ = self
                .remove_managed_container_if_exists(spec.service_id, &container_name)
                .await;
            return Err(PoolerError::Docker {
                service_id: spec.service_id,
                reason: format!("failed starting PgDog container '{container_name}': {e}"),
            });
        }

        let inspect = self
            .docker
            .inspect_container(
                &container_name,
                Some(InspectContainerOptionsBuilder::new().build()),
            )
            .await
            .map_err(|e| PoolerError::Docker {
                service_id: spec.service_id,
                reason: format!("failed inspecting PgDog container '{container_name}': {e}"),
            })?;

        let Some(addr) = extract_loopback_port(&inspect) else {
            let _ = self
                .remove_managed_container_if_exists(spec.service_id, &container_name)
                .await;
            return Err(PoolerError::Docker {
                service_id: spec.service_id,
                reason: format!(
                    "PgDog container '{container_name}' started without a 127.0.0.1 port binding"
                ),
            });
        };

        if let Err(e) = Self::wait_tcp_ready(spec.service_id, addr).await {
            let _ = self
                .remove_managed_container_if_exists(spec.service_id, &container_name)
                .await;
            return Err(e);
        }

        info!(
            service_id = spec.service_id,
            container = %container_name,
            network = %network_name,
            %addr,
            pool_mode = spec.pool_mode.as_str(),
            pool_size = spec.default_pool_size,
            "PgDog isolated sidecar pooler is ready"
        );
        Ok(addr)
    }

    async fn current_loopback_port(&self, service_id: i32) -> Option<u16> {
        let container_name = pooler_container_name(service_id);
        let info = self
            .docker
            .inspect_container(
                &container_name,
                Some(InspectContainerOptionsBuilder::new().build()),
            )
            .await
            .ok()?;
        let running = info.state.as_ref().and_then(|s| s.running).unwrap_or(false);
        if !running {
            return None;
        }
        let labels = info.config.as_ref().and_then(|c| c.labels.as_ref())?;
        if labels.get(LABEL_COMPONENT).map(String::as_str) != Some(LABEL_COMPONENT_POOLER)
            || labels.get(LABEL_SERVICE_ID).map(String::as_str) != Some(service_id.to_string().as_str())
        {
            return None;
        }
        extract_loopback_port(&info).map(|addr| addr.port())
    }

    async fn stop_and_cleanup(
        &self,
        service_id: i32,
        postgres_container_name: Option<&str>,
    ) -> Result<(), PoolerError> {
        let container_name = pooler_container_name(service_id);
        let network_name = pooler_network_name(service_id);

        let container_res = self
            .remove_managed_container_if_exists(service_id, &container_name)
            .await;
        let network_res = self
            .disconnect_and_remove_managed_network(
                service_id,
                &network_name,
                postgres_container_name,
            )
            .await;

        container_res?;
        network_res
    }

    async fn cleanup_orphans(
        &self,
        active_service_ids: &HashSet<i32>,
    ) -> Result<usize, PoolerError> {
        let mut cleaned = 0usize;

        let container_filters = HashMap::from([(
            "label".to_string(),
            vec![format!("{LABEL_COMPONENT}={LABEL_COMPONENT_POOLER}")],
        )]);
        let containers = self
            .docker
            .list_containers(Some(
                ListContainersOptionsBuilder::new()
                    .all(true)
                    .filters(&container_filters)
                    .build(),
            ))
            .await
            .map_err(|e| PoolerError::Docker {
                service_id: 0,
                reason: format!("failed listing PgDog sidecar containers during orphan sweep: {e}"),
            })?;

        for c in containers {
            let Some(svc_id) = c
                .labels
                .as_ref()
                .and_then(|l| l.get(LABEL_SERVICE_ID))
                .and_then(|s| s.parse::<i32>().ok())
            else {
                continue;
            };
            if !active_service_ids.contains(&svc_id) {
                if let Some(id) = c.id {
                    match self.remove_managed_container_if_exists(svc_id, &id).await {
                        Ok(()) => cleaned += 1,
                        Err(e) => warn!(service_id = svc_id, error = %e, "Failed removing orphan PgDog container"),
                    }
                }
            }
        }

        let net_filters = HashMap::from([(
            "label".to_string(),
            vec![format!("{LABEL_COMPONENT}={LABEL_COMPONENT_NETWORK}")],
        )]);
        let networks = self
            .docker
            .list_networks(Some(
                ListNetworksOptionsBuilder::new()
                    .filters(&net_filters)
                    .build(),
            ))
            .await
            .map_err(|e| PoolerError::Docker {
                service_id: 0,
                reason: format!("failed listing PgDog isolated networks during orphan sweep: {e}"),
            })?;

        for net in networks {
            let Some(svc_id) = net
                .labels
                .as_ref()
                .and_then(|l| l.get(LABEL_SERVICE_ID))
                .and_then(|s| s.parse::<i32>().ok())
            else {
                continue;
            };
            if !active_service_ids.contains(&svc_id) {
                if let Some(name) = net.name {
                    if let Err(e) = self
                        .disconnect_and_remove_managed_network(svc_id, &name, None)
                        .await
                    {
                        warn!(service_id = svc_id, network = %name, error = %e, "Failed removing orphan PgDog network");
                    }
                }
            }
        }

        if cleaned > 0 {
            info!(cleaned, "Cleaned up orphan PgDog sidecar containers");
        }
        Ok(cleaned)
    }
}

fn is_owned_pooler_container(labels: Option<&HashMap<String, String>>, service_id: i32) -> bool {
    let Some(labels) = labels else {
        return false;
    };
    labels.get(LABEL_COMPONENT).map(String::as_str) == Some(LABEL_COMPONENT_POOLER)
        && labels
            .get(LABEL_SERVICE_ID)
            .and_then(|s| s.parse::<i32>().ok())
            == Some(service_id)
}

fn is_owned_pooler_network(labels: Option<&HashMap<String, String>>, service_id: i32) -> bool {
    let Some(labels) = labels else {
        return false;
    };
    labels.get(LABEL_COMPONENT).map(String::as_str) == Some(LABEL_COMPONENT_NETWORK)
        && labels
            .get(LABEL_SERVICE_ID)
            .and_then(|s| s.parse::<i32>().ok())
            == Some(service_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_spec() -> PoolerSpec {
        PoolerSpec {
            service_id: 42,
            postgres_container_name: "postgres-orders".to_string(),
            database_name: "app_db".to_string(),
            role_name: "wc_pub_42".to_string(),
            role_password: "p@ss\"word\\with\nnewline".to_string(),
            pool_mode: PoolMode::Transaction,
            default_pool_size: 20,
            max_client_connections: 100,
        }
    }

    #[test]
    fn pool_mode_parses_and_rejects_invalid() {
        assert_eq!(PoolMode::parse("transaction").unwrap(), PoolMode::Transaction);
        assert_eq!(PoolMode::parse("SESSION").unwrap(), PoolMode::Session);
        assert!(matches!(
            PoolMode::parse("statement"),
            Err(PoolerError::InvalidPoolMode { .. })
        ));
    }

    #[test]
    fn pool_size_bounds_enforced() {
        assert_eq!(validate_pool_size(5).unwrap(), 5);
        assert_eq!(validate_pool_size(100).unwrap(), 100);
        assert!(validate_pool_size(4).is_err());
        assert!(validate_pool_size(101).is_err());
    }

    #[test]
    fn toml_rendering_escapes_special_characters_and_sets_admin_password() {
        let spec = sample_spec();
        let pgdog = render_pgdog_toml(&spec, "secret-admin-hex");
        assert!(pgdog.contains("pooler_mode = \"transaction\""));
        assert!(pgdog.contains("default_pool_size = 20"));
        assert!(pgdog.contains("host = \"postgres-orders\""));
        assert!(pgdog.contains("admin_password = \"secret-admin-hex\""));

        let users = render_users_toml(&spec);
        assert!(users.contains("name = \"wc_pub_42\""));
        assert!(users.contains("database = \"app_db\""));
        assert!(users.contains("password = \"p@ss\\\"word\\\\with\\nnewline\""));
        assert!(!users.contains('\n') || users.lines().all(|l| !l.starts_with("newline")));
    }

    #[test]
    fn config_hash_changes_on_password_or_pool_size_change() {
        let mut spec_a = sample_spec();
        let h1 = compute_pooler_config_hash(PGDOG_DEFAULT_IMAGE, &spec_a);
        let h1_repeat = compute_pooler_config_hash(PGDOG_DEFAULT_IMAGE, &spec_a);
        assert_eq!(h1, h1_repeat);

        spec_a.role_password = "rotated-secret".to_string();
        let h2 = compute_pooler_config_hash(PGDOG_DEFAULT_IMAGE, &spec_a);
        assert_ne!(h1, h2);

        spec_a.default_pool_size = 40;
        let h3 = compute_pooler_config_hash(PGDOG_DEFAULT_IMAGE, &spec_a);
        assert_ne!(h2, h3);
    }

    #[test]
    fn config_tar_is_valid_512_byte_aligned_ustar_archive() {
        let tar = build_config_tar("[general]\nport = 6432\n", "[[users]]\nname = \"u\"\n");
        assert_eq!(tar.len() % 512, 0);
        assert!(tar.len() >= 512 * 4 + 1024);
        assert_eq!(&tar[..10], b"pgdog.toml");
        assert_eq!(&tar[257..262], b"ustar");
        // Last 1024 bytes must be zero end-of-archive marker.
        assert!(tar[tar.len() - 1024..].iter().all(|&b| b == 0));
    }

    #[test]
    fn debug_redacts_role_password() {
        let spec = sample_spec();
        let rendered = format!("{spec:?}");
        assert!(!rendered.contains("p@ss"));
        assert!(rendered.contains("***"));
    }

    #[test]
    fn ownership_checks_reject_unmanaged_or_cross_service_resources() {
        let owned = HashMap::from([
            (LABEL_COMPONENT.to_string(), LABEL_COMPONENT_POOLER.to_string()),
            (LABEL_SERVICE_ID.to_string(), "42".to_string()),
        ]);
        assert!(is_owned_pooler_container(Some(&owned), 42));
        assert!(!is_owned_pooler_container(Some(&owned), 99));
        assert!(!is_owned_pooler_container(None, 42));

        let owned_net = HashMap::from([
            (LABEL_COMPONENT.to_string(), LABEL_COMPONENT_NETWORK.to_string()),
            (LABEL_SERVICE_ID.to_string(), "42".to_string()),
        ]);
        assert!(is_owned_pooler_network(Some(&owned_net), 42));
        assert!(!is_owned_pooler_network(Some(&owned_net), 7));
        assert!(!is_owned_pooler_network(Some(&owned), 42));
    }
}
