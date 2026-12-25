// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Isolated PostgREST sidecar management and strict reverse-proxy helpers for
//! DBaaS Phase 3A.
//!
//! Security posture:
//! - Zero secrets in Docker env, cmd, labels, or host files: `postgrest.conf`
//!   is built in memory as a POSIX tar archive (`0400`, owned by PostgREST
//!   runtime UID `1000`) and uploaded directly into `/etc/postgrest` of the
//!   container's ephemeral writable layer.
//! - Dedicated per-service Docker bridge network `webcasa-db-rest-<service_id>`
//!   attaching only the target PostgreSQL container and its PostgREST sidecar.
//! - Publishes port `3000/tcp` exclusively on `127.0.0.1` (ephemeral port).
//! - Container bounds: `96 MiB` RAM, `0.5 CPU`, `128 PIDs`, `cap_drop=ALL`,
//!   `no-new-privileges:true`.
//! - Gateway is the sole CORS authority: strips all upstream `Access-Control-*`
//!   headers, handles `OPTIONS` preflight locally, and rejects path traversal.

use std::collections::HashMap;
use std::time::Duration;

use bollard::body_full;
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HostConfig, NetworkConnectRequest,
    NetworkCreateRequest, NetworkDisconnectRequest, NetworkingConfig, PortBinding, RestartPolicy,
    RestartPolicyNameEnum,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptionsBuilder,
    ListContainersOptionsBuilder, ListNetworksOptionsBuilder, RemoveContainerOptionsBuilder,
    StopContainerOptionsBuilder, UploadToContainerOptionsBuilder,
};
use bollard::Docker;
use futures::StreamExt;
use tokio::time::{sleep, Instant};
use tracing::{debug, info, warn};

/// Pinned official PostgREST v16 image (~20.5 MB, ~25-40 MiB RSS, amd64 + arm64).
pub const POSTGREST_IMAGE: &str = "postgrest/postgrest:v16.8";
pub const POSTGREST_CONTAINER_PORT: u16 = 3000;
/// Official `postgrest/postgrest` container runs as UID 1000 (`postgrest`).
const POSTGREST_RUNTIME_UID: u64 = 1000;
const POSTGREST_MEMORY_BYTES: i64 = 96 * 1024 * 1024;
const POSTGREST_NANO_CPUS: i64 = 500_000_000;
const POSTGREST_PIDS_LIMIT: i64 = 128;

const LABEL_MANAGED_BY: &str = "webcasa.managed_by";
const LABEL_MANAGED_BY_VALUE: &str = "webcasa-dbaas-api-gateway";
const LABEL_COMPONENT: &str = "webcasa.component";
const LABEL_COMPONENT_VALUE: &str = "postgrest";
const LABEL_SERVICE_ID: &str = "webcasa.service_id";

pub const POSTGREST_MAX_REQ_BYTES: usize = 2 * 1024 * 1024;
pub const POSTGREST_MAX_RESP_BYTES: usize = 4 * 1024 * 1024;
pub const POSTGREST_PROXY_TIMEOUT: Duration = Duration::from_secs(30);

/// Deterministic container name for a service's PostgREST sidecar.
pub fn postgrest_container_name(service_id: i32) -> String {
    format!("webcasa-postgrest-{service_id}")
}

/// Deterministic isolated Docker network name for a service's PostgREST sidecar.
pub fn postgrest_network_name(service_id: i32) -> String {
    format!("webcasa-db-rest-{service_id}")
}

/// Configuration needed to start or reconcile a PostgREST sidecar.
#[derive(Clone)]
pub struct PostgrestSidecarSpec {
    pub service_id: i32,
    pub pg_container_name: String,
    pub pg_database: String,
    pub authenticator_role: String,
    pub authenticator_password: String,
    pub schemas: String,
    /// Explicit `db-extra-search-path` value (`"public"` when `public` exists,
    /// empty string when `public` has been dropped so PostgREST v13+ does not
    /// fail schema-cache startup on a missing default search path).
    pub extra_search_path: String,
    pub anon_role: String,
    pub jwt_secret: String,
    pub jwt_aud: String,
    pub max_rows: i32,
}

impl std::fmt::Debug for PostgrestSidecarSpec {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PostgrestSidecarSpec")
            .field("service_id", &self.service_id)
            .field("pg_container_name", &self.pg_container_name)
            .field("pg_database", &self.pg_database)
            .field("authenticator_role", &self.authenticator_role)
            .field("authenticator_password", &"***")
            .field("schemas", &self.schemas)
            .field("extra_search_path", &self.extra_search_path)
            .field("anon_role", &self.anon_role)
            .field("jwt_secret", &"***")
            .field("jwt_aud", &self.jwt_aud)
            .field("max_rows", &self.max_rows)
            .finish()
    }
}

/// Running sidecar descriptor returned after start/reconcile.
#[derive(Debug, Clone)]
pub struct RunningPostgrestSidecar {
    pub container_id: String,
    pub loopback_port: u16,
    /// Docker image reported by container inspect (or `POSTGREST_IMAGE` when freshly started).
    pub image: Option<String>,
}

impl RunningPostgrestSidecar {
    /// Whether this running container is already on the current [`POSTGREST_IMAGE`].
    pub fn matches_expected_image(&self) -> bool {
        self.image.as_deref() == Some(POSTGREST_IMAGE)
    }
}

#[derive(Debug, thiserror::Error)]
pub enum PostgrestSidecarError {
    #[error("Docker operation failed for service {service_id} during {action}: {reason}")]
    Docker {
        service_id: i32,
        action: &'static str,
        reason: String,
    },
    #[error("PostgREST sidecar for service {service_id} did not become ready within {timeout_secs}s")]
    ReadinessTimeout { service_id: i32, timeout_secs: u64 },
}

/// Render `postgrest.conf` contents (never logged, uploaded directly into
/// `/etc/postgrest/postgrest.conf` with mode `0400` owned by UID 1000).
pub fn render_postgrest_conf(spec: &PostgrestSidecarSpec) -> String {
    let encoded_user = urlencoding::encode(&spec.authenticator_role);
    let encoded_pass = urlencoding::encode(&spec.authenticator_password);
    let encoded_db = urlencoding::encode(&spec.pg_database);
    let db_uri = format!(
        "postgres://{encoded_user}:{encoded_pass}@{}:5432/{encoded_db}",
        spec.pg_container_name
    );
    let esc = |v: &str| v.replace('\\', "\\\\").replace('"', "\\\"");
    format!(
        "db-uri = \"{}\"\n\
         db-schemas = \"{}\"\n\
         db-extra-search-path = \"{}\"\n\
         db-anon-role = \"{}\"\n\
         db-max-rows = {}\n\
         jwt-secret = \"{}\"\n\
         jwt-aud = \"{}\"\n\
         server-host = \"0.0.0.0\"\n\
         server-port = {}\n\
         openapi-mode = \"disabled\"\n",
        esc(&db_uri),
        esc(&spec.schemas),
        esc(&spec.extra_search_path),
        esc(&spec.anon_role),
        spec.max_rows.clamp(1, 5000),
        esc(&spec.jwt_secret),
        esc(&spec.jwt_aud),
        POSTGREST_CONTAINER_PORT,
    )
}

/// Build an in-memory POSIX ustar archive containing `/etc/postgrest/`
/// (`0755`, UID 1000) and `/etc/postgrest/postgrest.conf` (`0400`, UID 1000)
/// so it works cleanly even on scratch/distroless PostgREST images.
fn build_postgrest_conf_tar(contents: &[u8]) -> Vec<u8> {
    let mut tar = Vec::with_capacity(512 * 3 + contents.len() + 1536);
    append_tar_entry(&mut tar, "etc/", &[], 0o755, 0, b'5');
    append_tar_entry(&mut tar, "etc/postgrest/", &[], 0o755, POSTGREST_RUNTIME_UID, b'5');
    append_tar_entry(
        &mut tar,
        "etc/postgrest/postgrest.conf",
        contents,
        0o400,
        POSTGREST_RUNTIME_UID,
        b'0',
    );
    tar.resize(tar.len() + 1024, 0);
    tar
}

fn append_tar_entry(
    tar: &mut Vec<u8>,
    name: &str,
    contents: &[u8],
    mode: u32,
    uid: u64,
    typeflag: u8,
) {
    let mut header = [0u8; 512];
    let name_bytes = name.as_bytes();
    let copy_len = name_bytes.len().min(100);
    header[..copy_len].copy_from_slice(&name_bytes[..copy_len]);

    write_octal(&mut header[100..108], mode as u64);
    write_octal(&mut header[108..116], uid);
    write_octal(&mut header[116..124], uid);
    write_octal(&mut header[124..136], contents.len() as u64);
    write_octal(&mut header[136..148], 0);
    header[148..156].fill(b' ');
    header[156] = typeflag;
    header[257..263].copy_from_slice(b"ustar\0");
    header[263..265].copy_from_slice(b"00");

    let checksum: u32 = header.iter().map(|&b| u32::from(b)).sum();
    let chk = format!("{checksum:06o}\0 ");
    header[148..156].copy_from_slice(chk.as_bytes());

    tar.extend_from_slice(&header);
    if !contents.is_empty() {
        tar.extend_from_slice(contents);
        let rem = contents.len() % 512;
        if rem != 0 {
            tar.resize(tar.len() + (512 - rem), 0);
        }
    }
}

fn write_octal(slot: &mut [u8], value: u64) {
    let width = slot.len().saturating_sub(1);
    let s = format!("{value:0>width$o}\0");
    let bytes = s.as_bytes();
    let copy_len = bytes.len().min(slot.len());
    slot[..copy_len].copy_from_slice(&bytes[..copy_len]);
}

/// Ensure the official PostgREST image is present locally, pulling it only if missing.
async fn ensure_postgrest_image(
    docker: &Docker,
    service_id: i32,
) -> Result<(), PostgrestSidecarError> {
    if docker.inspect_image(POSTGREST_IMAGE).await.is_ok() {
        return Ok(());
    }
    info!(
        service_id,
        image = POSTGREST_IMAGE,
        "Pulling pinned PostgREST sidecar image"
    );
    let opts = CreateImageOptionsBuilder::default()
        .from_image(POSTGREST_IMAGE)
        .build();
    let mut stream = docker.create_image(Some(opts), None, None);
    while let Some(item) = stream.next().await {
        item.map_err(|e| PostgrestSidecarError::Docker {
            service_id,
            action: "pull_image",
            reason: e.to_string(),
        })?;
    }
    Ok(())
}

/// Ensure isolated per-service Docker bridge network exists and target PG
/// container is connected to it.
async fn ensure_isolated_network(
    docker: &Docker,
    service_id: i32,
    pg_container_name: &str,
) -> Result<String, PostgrestSidecarError> {
    let net_name = postgrest_network_name(service_id);
    let mut filters = HashMap::new();
    filters.insert("name".to_string(), vec![net_name.clone()]);
    let existing = docker
        .list_networks(Some(
            ListNetworksOptionsBuilder::default()
                .filters(&filters)
                .build(),
        ))
        .await
        .map_err(|e| PostgrestSidecarError::Docker {
            service_id,
            action: "list_networks",
            reason: e.to_string(),
        })?;

    let net_id = if let Some(found) = existing
        .into_iter()
        .find(|n| n.name.as_deref() == Some(net_name.as_str()))
    {
        if !is_owned_by_service(found.labels.as_ref(), service_id) {
            return Err(PostgrestSidecarError::Docker {
                service_id,
                action: "verify_network_ownership",
                reason: format!(
                    "Pre-existing Docker network '{net_name}' is not owned by Web.Casa PostgREST for service {service_id}"
                ),
            });
        }
        found.id.unwrap_or_else(|| net_name.clone())
    } else {
        let mut labels = HashMap::new();
        labels.insert(
            LABEL_MANAGED_BY.to_string(),
            LABEL_MANAGED_BY_VALUE.to_string(),
        );
        labels.insert(
            LABEL_COMPONENT.to_string(),
            LABEL_COMPONENT_VALUE.to_string(),
        );
        labels.insert(LABEL_SERVICE_ID.to_string(), service_id.to_string());

        let created = docker
            .create_network(NetworkCreateRequest {
                name: net_name.clone(),
                driver: Some("bridge".to_string()),
                internal: Some(false),
                labels: Some(labels),
                ..Default::default()
            })
            .await
            .map_err(|e| PostgrestSidecarError::Docker {
                service_id,
                action: "create_network",
                reason: e.to_string(),
            })?;
        created.id
    };

    // Connect target PG container (ignore "already exists in network")
    let connect_res = docker
        .connect_network(
            &net_id,
            NetworkConnectRequest {
                container: pg_container_name.to_string(),
                endpoint_config: Some(EndpointSettings {
                    aliases: Some(vec![pg_container_name.to_string()]),
                    ..Default::default()
                }),
            },
        )
        .await;
    if let Err(err) = connect_res {
        let msg = err.to_string();
        if !msg.contains("already exists") && !msg.contains("already connected") {
            return Err(PostgrestSidecarError::Docker {
                service_id,
                action: "connect_pg_to_network",
                reason: msg,
            });
        }
    }

    Ok(net_name)
}

/// Start (or recreate) a service's isolated PostgREST sidecar.
pub async fn start_or_recreate_postgrest(
    docker: &Docker,
    spec: &PostgrestSidecarSpec,
) -> Result<RunningPostgrestSidecar, PostgrestSidecarError> {
    ensure_postgrest_image(docker, spec.service_id).await?;
    // Remove any previous owned sidecar cleanly first (never touches unmanaged containers).
    remove_owned_postgrest_container(docker, spec.service_id).await?;

    let net_name =
        ensure_isolated_network(docker, spec.service_id, &spec.pg_container_name).await?;
    let container_name = postgrest_container_name(spec.service_id);

    let mut labels = HashMap::new();
    labels.insert(
        LABEL_MANAGED_BY.to_string(),
        LABEL_MANAGED_BY_VALUE.to_string(),
    );
    labels.insert(
        LABEL_COMPONENT.to_string(),
        LABEL_COMPONENT_VALUE.to_string(),
    );
    labels.insert(LABEL_SERVICE_ID.to_string(), spec.service_id.to_string());

    let port_key = format!("{POSTGREST_CONTAINER_PORT}/tcp");
    let mut port_bindings = HashMap::new();
    port_bindings.insert(
        port_key.clone(),
        Some(vec![PortBinding {
            host_ip: Some("127.0.0.1".to_string()),
            host_port: Some("0".to_string()),
        }]),
    );

    let mut endpoints = HashMap::new();
    endpoints.insert(net_name.clone(), EndpointSettings::default());

    let body = ContainerCreateBody {
        image: Some(POSTGREST_IMAGE.to_string()),
        user: Some(format!("{POSTGREST_RUNTIME_UID}:{POSTGREST_RUNTIME_UID}")),
        exposed_ports: Some(vec![port_key]),
        cmd: Some(vec![
            "/bin/postgrest".to_string(),
            "/etc/postgrest/postgrest.conf".to_string(),
        ]),
        labels: Some(labels),
        host_config: Some(HostConfig {
            port_bindings: Some(port_bindings),
            memory: Some(POSTGREST_MEMORY_BYTES),
            nano_cpus: Some(POSTGREST_NANO_CPUS),
            pids_limit: Some(POSTGREST_PIDS_LIMIT),
            cap_drop: Some(vec!["ALL".to_string()]),
            security_opt: Some(vec!["no-new-privileges:true".to_string()]),
            restart_policy: Some(RestartPolicy {
                name: Some(RestartPolicyNameEnum::UNLESS_STOPPED),
                maximum_retry_count: None,
            }),
            ..Default::default()
        }),
        networking_config: Some(NetworkingConfig {
            endpoints_config: Some(endpoints),
        }),
        ..Default::default()
    };

    let created = docker
        .create_container(
            Some(
                CreateContainerOptionsBuilder::default()
                    .name(&container_name)
                    .build(),
            ),
            body,
        )
        .await
        .map_err(|e| PostgrestSidecarError::Docker {
            service_id: spec.service_id,
            action: "create_container",
            reason: e.to_string(),
        })?;

    // Upload `postgrest.conf` (0400, UID 1000) directly into `/etc/postgrest`
    // (creating directory entries inside the tar for scratch/distroless images)
    // before starting the container — zero secrets in env/cmd/host disk.
    let conf_bytes = render_postgrest_conf(spec);
    let tar_bytes = build_postgrest_conf_tar(conf_bytes.as_bytes());
    if let Err(e) = docker
        .upload_to_container(
            &created.id,
            Some(
                UploadToContainerOptionsBuilder::default()
                    .path("/")
                    .build(),
            ),
            body_full(tar_bytes.into()),
        )
        .await
    {
        let _ = remove_owned_postgrest_container(docker, spec.service_id).await;
        return Err(PostgrestSidecarError::Docker {
            service_id: spec.service_id,
            action: "upload_config",
            reason: e.to_string(),
        });
    }

    if let Err(e) = docker
        .start_container(&created.id, None::<bollard::query_parameters::StartContainerOptions>)
        .await
    {
        let _ = remove_owned_postgrest_container(docker, spec.service_id).await;
        return Err(PostgrestSidecarError::Docker {
            service_id: spec.service_id,
            action: "start_container",
            reason: e.to_string(),
        });
    }

    // Discover the assigned loopback port and wait for TCP readiness; clean up
    // the newly created container on any failure so no orphan is left behind.
    let port = match inspect_loopback_port(docker, &created.id, spec.service_id).await {
        Ok(p) => p,
        Err(e) => {
            let _ = remove_owned_postgrest_container(docker, spec.service_id).await;
            return Err(e);
        }
    };
    if let Err(e) = wait_for_http_ready(port, spec.service_id, 15).await {
        let _ = remove_owned_postgrest_container(docker, spec.service_id).await;
        return Err(e);
    }

    info!(
        service_id = spec.service_id,
        container_id = %created.id,
        loopback_port = port,
        "Started isolated PostgREST sidecar"
    );

    Ok(RunningPostgrestSidecar {
        container_id: created.id,
        loopback_port: port,
        image: Some(POSTGREST_IMAGE.to_string()),
    })
}

/// Inspect an owned PostgREST container and return its verified `127.0.0.1`
/// loopback port. Returns `None` if not running or ownership labels do not match.
pub async fn inspect_owned_running_port(
    docker: &Docker,
    service_id: i32,
) -> Option<RunningPostgrestSidecar> {
    let name = postgrest_container_name(service_id);
    let info = docker
        .inspect_container(&name, None::<bollard::query_parameters::InspectContainerOptions>)
        .await
        .ok()?;
    if !is_owned_by_service(info.config.as_ref().and_then(|c| c.labels.as_ref()), service_id) {
        return None;
    }
    let running = info
        .state
        .as_ref()
        .and_then(|s| s.running)
        .unwrap_or(false);
    if !running {
        return None;
    }
    let port = extract_loopback_port(&info)?;
    let id = info.id?;
    let image = info.config.as_ref().and_then(|c| c.image.clone());
    Some(RunningPostgrestSidecar {
        container_id: id,
        loopback_port: port,
        image,
    })
}

async fn inspect_loopback_port(
    docker: &Docker,
    container_id: &str,
    service_id: i32,
) -> Result<u16, PostgrestSidecarError> {
    let info = docker
        .inspect_container(
            container_id,
            Some(InspectContainerOptionsBuilder::default().build()),
        )
        .await
        .map_err(|e| PostgrestSidecarError::Docker {
            service_id,
            action: "inspect_container",
            reason: e.to_string(),
        })?;
    extract_loopback_port(&info).ok_or_else(|| PostgrestSidecarError::Docker {
        service_id,
        action: "extract_loopback_port",
        reason: "PostgREST container did not bind 127.0.0.1:3000/tcp".to_string(),
    })
}

fn extract_loopback_port(info: &bollard::models::ContainerInspectResponse) -> Option<u16> {
    let ports = info.network_settings.as_ref()?.ports.as_ref()?;
    let bindings = ports.get(&format!("{POSTGREST_CONTAINER_PORT}/tcp"))?.as_ref()?;
    for b in bindings {
        if b.host_ip.as_deref() == Some("127.0.0.1") {
            if let Some(p) = b.host_port.as_deref().and_then(|s| s.parse::<u16>().ok()) {
                if p > 0 {
                    return Some(p);
                }
            }
        }
    }
    None
}

/// Wait until PostgREST actually responds to HTTP on `127.0.0.1:<port>`
/// (Linux `docker-proxy` accepts TCP connections before the container process
/// binds port 3000, so TCP-only probes return false positives).
async fn wait_for_http_ready(
    port: u16,
    service_id: i32,
    timeout_secs: u64,
) -> Result<(), PostgrestSidecarError> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .timeout(Duration::from_millis(800))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());
    let url = format!("http://127.0.0.1:{port}/");
    let deadline = Instant::now() + Duration::from_secs(timeout_secs);
    while Instant::now() < deadline {
        if let Ok(resp) = client.get(&url).send().await {
            // PostgREST returns 503 while loading its schema cache; wait until
            // it transitions past 503 so callers never see a cold-start 503.
            if resp.status() != reqwest::StatusCode::SERVICE_UNAVAILABLE {
                return Ok(());
            }
        }
        sleep(Duration::from_millis(200)).await;
    }
    Err(PostgrestSidecarError::ReadinessTimeout {
        service_id,
        timeout_secs,
    })
}

fn is_owned_by_service(labels: Option<&HashMap<String, String>>, service_id: i32) -> bool {
    let Some(labels) = labels else {
        return false;
    };
    labels.get(LABEL_MANAGED_BY).map(String::as_str) == Some(LABEL_MANAGED_BY_VALUE)
        && labels.get(LABEL_COMPONENT).map(String::as_str) == Some(LABEL_COMPONENT_VALUE)
        && labels.get(LABEL_SERVICE_ID).map(String::as_str) == Some(service_id.to_string().as_str())
}

/// Remove only the owned PostgREST sidecar container for `service_id`.
pub async fn remove_owned_postgrest_container(
    docker: &Docker,
    service_id: i32,
) -> Result<(), PostgrestSidecarError> {
    let mut filters = HashMap::new();
    filters.insert(
        "label".to_string(),
        vec![
            format!("{LABEL_MANAGED_BY}={LABEL_MANAGED_BY_VALUE}"),
            format!("{LABEL_COMPONENT}={LABEL_COMPONENT_VALUE}"),
            format!("{LABEL_SERVICE_ID}={service_id}"),
        ],
    );
    let containers = docker
        .list_containers(Some(
            ListContainersOptionsBuilder::default()
                .all(true)
                .filters(&filters)
                .build(),
        ))
        .await
        .map_err(|e| PostgrestSidecarError::Docker {
            service_id,
            action: "list_containers",
            reason: e.to_string(),
        })?;

    for c in containers {
        if let Some(id) = c.id {
            let _ = docker
                .stop_container(&id, Some(StopContainerOptionsBuilder::default().t(3).build()))
                .await;
            if let Err(e) = docker
                .remove_container(
                    &id,
                    Some(RemoveContainerOptionsBuilder::default().force(true).build()),
                )
                .await
            {
                warn!(service_id, container_id = %id, error = %e, "Failed removing PostgREST sidecar");
            }
        }
    }
    Ok(())
}

/// Tear down both the owned PostgREST container and its isolated Docker network.
pub async fn teardown_postgrest_sidecar(
    docker: &Docker,
    service_id: i32,
    pg_container_name: Option<&str>,
) {
    if let Err(e) = remove_owned_postgrest_container(docker, service_id).await {
        warn!(service_id, error = %e, "Failed removing PostgREST container during teardown");
    }

    let mut filters = HashMap::new();
    filters.insert(
        "label".to_string(),
        vec![
            format!("{LABEL_MANAGED_BY}={LABEL_MANAGED_BY_VALUE}"),
            format!("{LABEL_COMPONENT}={LABEL_COMPONENT_VALUE}"),
            format!("{LABEL_SERVICE_ID}={service_id}"),
        ],
    );
    if let Ok(nets) = docker
        .list_networks(Some(
            ListNetworksOptionsBuilder::default()
                .filters(&filters)
                .build(),
        ))
        .await
    {
        for net in nets {
            if !is_owned_by_service(net.labels.as_ref(), service_id) {
                continue;
            }
            if let Some(id) = net.id {
                if let Some(pg_name) = pg_container_name {
                    let _ = docker
                        .disconnect_network(
                            &id,
                            NetworkDisconnectRequest {
                                container: pg_name.to_string(),
                                force: Some(true),
                            },
                        )
                        .await;
                }
                if let Err(e) = docker.remove_network(&id).await {
                    debug!(service_id, network_id = %id, error = %e, "PostgREST network remove skipped");
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Reverse-Proxy Path, Header & CORS Sanitization Helpers
// ---------------------------------------------------------------------------

/// Validate and normalize the subpath forwarded to PostgREST.
/// Rejects path traversal (`..`, `%2e`, `%2f`, `%5c`), control chars, and backslashes.
pub fn validate_rest_subpath(raw_subpath: &str) -> Result<String, String> {
    if raw_subpath.len() > 2048 {
        return Err("Request path exceeds 2048 bytes".to_string());
    }
    if raw_subpath
        .bytes()
        .any(|b| b < 0x20 || b == 0x7f || b == b'\\')
    {
        return Err("Request path contains disallowed control characters or backslash".to_string());
    }
    let lower = raw_subpath.to_ascii_lowercase();
    if lower.contains("%2e") || lower.contains("%2f") || lower.contains("%5c") || lower.contains("%00")
    {
        return Err("Request path contains disallowed percent-encoded separator or dot segment".to_string());
    }
    let trimmed = raw_subpath.trim_start_matches('/');
    for seg in trimmed.split('/') {
        if seg == "." || seg == ".." {
            return Err("Request path contains dot traversal segments".to_string());
        }
    }
    if trimmed.is_empty() {
        Ok("/".to_string())
    } else {
        Ok(format!("/{trimmed}"))
    }
}

/// Normalize an origin string (`scheme://host[:port]`, no trailing slash).
pub fn normalize_cors_origin(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("CORS origin cannot be empty".to_string());
    }
    if trimmed == "*" {
        return Err(
            "Wildcard '*' is not allowed in CORS origins; specify exact https:// origins"
                .to_string(),
        );
    }
    let (scheme, authority) = trimmed.split_once("://").ok_or_else(|| {
        format!("CORS origin '{trimmed}' must include scheme (https://)")
    })?;
    if authority.is_empty() || authority.contains(['/', ' ', '\r', '\n', '\t', '?', '#']) {
        return Err(format!(
            "CORS origin '{trimmed}' must contain only scheme, host, and optional port"
        ));
    }
    let host = authority
        .rsplit_once(':')
        .map(|(h, _)| h)
        .unwrap_or(authority);
    let scheme_lower = scheme.to_ascii_lowercase();
    let host_lower = host.to_ascii_lowercase();
    let allowed_scheme = scheme_lower == "https"
        || (scheme_lower == "http" && (host_lower == "localhost" || host_lower == "127.0.0.1"));
    if !allowed_scheme {
        return Err(format!(
            "CORS origin '{trimmed}' must use https:// (or exact http://localhost / http://127.0.0.1 for local dev)"
        ));
    }
    Ok(trimmed.to_ascii_lowercase())
}

/// Return the matched origin if `request_origin` is an exact normalized match
/// against `allowed_origins`. Empty `allowed_origins` always returns `None`.
pub fn match_cors_origin(request_origin: Option<&str>, allowed_origins: &[String]) -> Option<String> {
    if allowed_origins.is_empty() {
        return None;
    }
    let req = request_origin?.trim().trim_end_matches('/').to_ascii_lowercase();
    if allowed_origins.iter().any(|a| a.eq_ignore_ascii_case(&req)) {
        Some(req)
    } else {
        None
    }
}

/// Safe request headers allowed to be forwarded from client to PostgREST.
pub const ALLOWED_FORWARD_REQUEST_HEADERS: &[&str] = &[
    "accept",
    "accept-profile",
    "content-profile",
    "content-type",
    "if-match",
    "if-none-match",
    "prefer",
    "range",
    "range-unit",
];

/// Upstream response headers stripped before returning to the client.
/// Uses a strict allowlist so browser-state headers like `Set-Cookie` or
/// `Clear-Site-Data` can never be injected into the console origin, and the
/// gateway remains the sole authority for CORS and hop-by-hop framing.
pub fn is_stripped_upstream_response_header(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    !matches!(
        lower.as_str(),
        "content-type"
            | "content-range"
            | "content-location"
            | "content-profile"
            | "location"
            | "etag"
            | "preference-applied"
            | "cache-control"
            | "x-total-count"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_and_rejects_traversal_subpaths() {
        assert_eq!(validate_rest_subpath("").unwrap(), "/");
        assert_eq!(validate_rest_subpath("items").unwrap(), "/items");
        assert_eq!(validate_rest_subpath("/rpc/get_stats").unwrap(), "/rpc/get_stats");
        assert!(validate_rest_subpath("../admin").is_err());
        assert!(validate_rest_subpath("items/%2e%2e/secret").is_err());
        assert!(validate_rest_subpath("items%2fsecret").is_err());
        assert!(validate_rest_subpath("items\\secret").is_err());
    }

    #[test]
    fn enforces_strict_cors_origin_matching() {
        assert!(normalize_cors_origin("*").is_err());
        assert!(normalize_cors_origin("http://evil.com").is_err());
        assert!(normalize_cors_origin("http://localhost.evil.example").is_err());
        assert!(normalize_cors_origin("http://127.0.0.1.evil.example").is_err());
        assert!(normalize_cors_origin("https://app.example.com/path").is_err());
        assert_eq!(
            normalize_cors_origin("https://App.Example.com/").unwrap(),
            "https://app.example.com"
        );
        assert_eq!(
            normalize_cors_origin("http://localhost:3000").unwrap(),
            "http://localhost:3000"
        );

        let allowed = vec!["https://app.example.com".to_string()];
        assert_eq!(
            match_cors_origin(Some("https://app.example.com"), &allowed),
            Some("https://app.example.com".to_string())
        );
        assert_eq!(
            match_cors_origin(Some("https://evil.example.com"), &allowed),
            None
        );
        assert_eq!(match_cors_origin(Some("https://app.example.com"), &[]), None);
    }

    #[test]
    fn renders_postgrest_conf_with_disabled_openapi_and_jwt_aud() {
        let spec = PostgrestSidecarSpec {
            service_id: 7,
            pg_container_name: "postgres-demo".to_string(),
            pg_database: "appdb".to_string(),
            authenticator_role: "wc_authenticator".to_string(),
            authenticator_password: "p@ss/word".to_string(),
            schemas: "public".to_string(),
            extra_search_path: "public".to_string(),
            anon_role: "wc_anon".to_string(),
            jwt_secret: "secret123".to_string(),
            jwt_aud: "service:7".to_string(),
            max_rows: 1000,
        };
        let conf = render_postgrest_conf(&spec);
        assert_eq!(POSTGREST_IMAGE, "postgrest/postgrest:v16.8");
        assert!(conf.contains("db-schemas = \"public\""));
        assert!(conf.contains("db-extra-search-path = \"public\""));
        assert!(conf.contains("openapi-mode = \"disabled\""));
        assert!(conf.contains("jwt-aud = \"service:7\""));
        assert!(conf.contains("p%40ss%2Fword"));
        // Guard against deprecated/removed pre-v16 PostgREST keys.
        assert!(!conf.contains("db-schema ="));
        assert!(!conf.contains("jwt-cache-max-lifetime"));
        assert!(!conf.contains("jwt-role-claim-key"));

        // When `public` has been dropped, empty `db-extra-search-path` prevents
        // PostgREST v13+ startup rejection on the missing default search path.
        let no_public_spec = PostgrestSidecarSpec {
            schemas: "api".to_string(),
            extra_search_path: String::new(),
            ..spec
        };
        assert!(render_postgrest_conf(&no_public_spec).contains("db-extra-search-path = \"\""));
    }

    #[test]
    fn running_sidecar_detects_postgrest_image_drift() {
        let current = RunningPostgrestSidecar {
            container_id: "c1".to_string(),
            loopback_port: 30001,
            image: Some(POSTGREST_IMAGE.to_string()),
        };
        assert!(current.matches_expected_image());

        let legacy = RunningPostgrestSidecar {
            container_id: "c2".to_string(),
            loopback_port: 30002,
            image: Some("postgrest/postgrest:v12.2.8".to_string()),
        };
        assert!(!legacy.matches_expected_image());

        let unknown = RunningPostgrestSidecar {
            container_id: "c3".to_string(),
            loopback_port: 30003,
            image: None,
        };
        assert!(!unknown.matches_expected_image());
    }

    #[test]
    fn strips_upstream_cors_and_hop_by_hop_headers() {
        assert!(is_stripped_upstream_response_header("Access-Control-Allow-Origin"));
        assert!(is_stripped_upstream_response_header("access-control-allow-credentials"));
        assert!(is_stripped_upstream_response_header("Transfer-Encoding"));
        assert!(!is_stripped_upstream_response_header("Content-Type"));
        assert!(!is_stripped_upstream_response_header("Content-Range"));
    }
}
