// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Managed WodenBase (v1.1.3+) service provider.
//!
//! WodenBase exposes a MySQL 8.0-compatible wire protocol on port `8738` and an
//! optional HTTPS REST SQL / MCP listener on port `8739` that reuses the same
//! managed TLS certificate and key (`WB_SSL_CERT` / `WB_SSL_KEY`).
//!
//! Security & isolation guarantees:
//! - Three dedicated volumes owned by UID `10001:10001` (`wodenbase`):
//!   - `wodenbase_data_{name}` -> `/var/lib/wodenbase`
//!   - `wodenbase_backup_{name}` -> `/var/lib/wodenbase-backup` (never `/tmp`)
//!   - `wodenbase_tls_{name}` -> `/etc/wodenbase/tls:ro`
//! - `WB_REST_ENCRYPT_KEY` (`hex:<64 lowercase hex>`) and `WB_ROOT_PASSWORD`
//!   are injected only into the WodenBase server container, never into linked
//!   application environments or API responses.
//! - When `enable_rest` is enabled, linked applications receive
//!   `WODENBASE_REST_URL` and `WODENBASE_REST_API_KEY` (bound to the app
//!   read/write account). `WODENBASE_MCP_API_KEY` (bound to the SELECT-only
//!   `wc_mcp` account) is **never** mixed into application environments.
//! - Second port `8739` is bound exclusively to `127.0.0.1:<rest_port>` and
//!   only when `enable_rest || enable_mcp`.

use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use bollard::exec::{CreateExecOptions, StartExecOptions, StartExecResults};
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HealthConfig, HostConfig, NetworkingConfig, PortBinding,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptions,
    ListContainersOptionsBuilder, RemoveContainerOptionsBuilder, RemoveVolumeOptionsBuilder,
    RenameContainerOptions, StartContainerOptions, StopContainerOptionsBuilder,
};
use bollard::Docker;
use futures::{StreamExt, TryStreamExt};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tokio::io::AsyncWriteExt;
use tokio::net::TcpStream;
use tokio::sync::RwLock;
use tokio_util::sync::CancellationToken;
use tracing::{info, warn};
use webcasa_providers_core::externalsvc::error::{EngineError, Result};
use webcasa_providers_core::externalsvc::naming::wodenbase_container_name;
use webcasa_providers_core::externalsvc::port_util::{find_available_port, is_port_available};
use webcasa_providers_core::externalsvc::server_tls::{
    install_tls_directory, ServerTlsMaterial, ServerTlsMode, TlsInstallTarget, SERVER_CERT_FILE,
    SERVER_KEY_FILE, SERVER_TLS_FINGERPRINT_LABEL, SERVER_TLS_MATERIAL_PARAM,
    SERVER_TLS_MODE_PARAM,
};
use webcasa_providers_core::externalsvc::{
    exact_container_name_filter, exact_named_container, DockerResourceNames, ExternalService,
    HealthProbeResult, RestoreCapabilities, RestoreContext, RuntimeEnvVar, ServiceConfig,
    ServiceResourceLimits, ServiceType,
};

pub const DEFAULT_WODENBASE_IMAGE: &str = "ghcr.io/web-casa/wodenbase:1.1.5";
pub const WODENBASE_MYSQL_INTERNAL_PORT: &str = "8738";
pub const WODENBASE_REST_INTERNAL_PORT: &str = "8739";
pub const WODENBASE_MYSQL_DEFAULT_PORT: u16 = 8738;
pub const WODENBASE_REST_DEFAULT_PORT: u16 = 8739;

pub const WODENBASE_DATA_MOUNT_TARGET: &str = "/var/lib/wodenbase";
pub const WODENBASE_BACKUP_MOUNT_TARGET: &str = "/var/lib/wodenbase-backup";
pub const WODENBASE_TLS_MOUNT_TARGET: &str = "/etc/wodenbase/tls";
pub const WODENBASE_TLS_DIR_NAME: &str = "current";
pub const WODENBASE_UID_GID: &str = "10001:10001";

pub const WODENBASE_REST_KEY_NAME: &str = "webcasa-rest";
pub const WODENBASE_MCP_KEY_NAME: &str = "webcasa-mcp";
pub const WODENBASE_RO_USER: &str = "wc_ro";
pub const WODENBASE_MCP_RO_USER: &str = "wc_mcp";
pub const WODENBASE_METRICS_USER: &str = "wc_metrics";
pub const WODENBASE_DEFAULT_AUTH_PLUGIN: &str = "mysql_native_password";

const DEFAULT_MEMORY_TARGET_MB: i64 = 256;
const DEFAULT_MEMORY_LIMIT_MB: i64 = 512;
const DEFAULT_TOKIO_WORKERS: u32 = 2;
const MAX_TOKIO_WORKERS: u32 = 8;

const BOOTSTRAP_READY_TIMEOUT: Duration = Duration::from_secs(60);
const BOOTSTRAP_POLL_INTERVAL: Duration = Duration::from_millis(500);

pub fn wodenbase_data_volume_name(name: &str) -> String {
    format!("wodenbase_data_{name}")
}

pub fn wodenbase_backup_volume_name(name: &str) -> String {
    format!("wodenbase_backup_{name}")
}

pub fn wodenbase_tls_volume_name(name: &str) -> String {
    format!("wodenbase_tls_{name}")
}

/// Generate a fresh WodenBase REST master encryption key formatted strictly as
/// `hex:<64 lowercase hex>` (32 random bytes), as required by WodenBase 1.1.3+.
pub fn generate_rest_encrypt_key() -> String {
    use rand::RngExt;
    let mut bytes = [0u8; 32];
    rand::rng().fill(&mut bytes);
    format!("hex:{}", hex::encode(bytes))
}

/// Validate that `key` matches `hex:<64 lowercase ASCII hex digits>`.
pub fn validate_rest_encrypt_key(key: &str) -> std::result::Result<(), String> {
    let Some(hex_part) = key.strip_prefix("hex:") else {
        return Err(
            "WodenBase rest_encrypt_key must start with 'hex:' followed by 64 lowercase hex characters"
                .to_string(),
        );
    };
    if hex_part.len() != 64
        || !hex_part
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    {
        return Err(
            "WodenBase rest_encrypt_key must be 'hex:' followed by exactly 64 lowercase hex characters"
                .to_string(),
        );
    }
    Ok(())
}

/// Compute a non-reversible SHA-256 hex fingerprint of `rest_encrypt_key` for
/// backup metadata compatibility checks. Never persists or logs the raw key.
pub fn rest_encrypt_key_fingerprint(key: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"webcasa-wodenbase-rest-key-v1:");
    hasher.update(key.as_bytes());
    hex::encode(hasher.finalize())
}

/// Compute safe `WB_TOKIO_WORKERS`, `WB_MEMORY_TARGET`, and `WB_MEMORY_LIMIT`
/// values obeying `0 < WB_MEMORY_TARGET <= WB_MEMORY_LIMIT <= container.memory_mb`.
pub fn compute_wodenbase_runtime_tuning(
    resources: Option<&ServiceResourceLimits>,
    env_overrides: &BTreeMap<String, String>,
) -> std::result::Result<(u32, i64, i64), String> {
    let workers = match resources.and_then(|r| r.nano_cpus) {
        Some(nano_cpus) if nano_cpus > 0 => {
            let scaled = (nano_cpus.saturating_add(999_999_999)) / 1_000_000_000;
            u32::try_from(scaled.clamp(1, i64::from(MAX_TOKIO_WORKERS)))
                .unwrap_or(DEFAULT_TOKIO_WORKERS)
        }
        _ => DEFAULT_TOKIO_WORKERS,
    };

    let mem_cap = resources.and_then(|r| r.memory_mb).filter(|&m| m > 0);
    let parse_mb = |key: &str| -> std::result::Result<Option<i64>, String> {
        let Some(raw) = env_overrides
            .iter()
            .find(|(k, _)| k.eq_ignore_ascii_case(key))
            .map(|(_, v)| v.trim())
        else {
            return Ok(None);
        };
        let parsed = raw
            .parse::<i64>()
            .map_err(|_| format!("{key} must be a positive integer (MiB), got '{raw}'"))?;
        if parsed <= 0 {
            return Err(format!("{key} must be greater than 0 MiB, got {parsed}"));
        }
        Ok(Some(parsed))
    };

    let override_target = parse_mb("WB_MEMORY_TARGET")?;
    let override_limit = parse_mb("WB_MEMORY_LIMIT")?;

    let limit = match (override_limit, mem_cap) {
        (Some(explicit), Some(cap)) if explicit > cap => {
            return Err(format!(
                "WB_MEMORY_LIMIT ({explicit} MiB) exceeds container memory limit ({cap} MiB)"
            ));
        }
        (Some(explicit), _) => explicit,
        (None, Some(cap)) => DEFAULT_MEMORY_LIMIT_MB.min(cap),
        (None, None) => DEFAULT_MEMORY_LIMIT_MB,
    };

    let target = match override_target {
        Some(explicit) => explicit,
        None => DEFAULT_MEMORY_TARGET_MB.min(limit),
    };

    if target > limit {
        return Err(format!(
            "WB_MEMORY_TARGET ({target} MiB) must be less than or equal to WB_MEMORY_LIMIT ({limit} MiB)"
        ));
    }
    if let Some(cap) = mem_cap {
        if limit > cap {
            return Err(format!(
                "WB_MEMORY_LIMIT ({limit} MiB) exceeds container memory limit ({cap} MiB)"
            ));
        }
    }

    Ok((workers, target, limit))
}

fn default_host() -> String {
    "localhost".to_string()
}

fn default_database() -> String {
    "app".to_string()
}

fn default_username() -> String {
    "app".to_string()
}

fn default_docker_image() -> String {
    DEFAULT_WODENBASE_IMAGE.to_string()
}

fn default_false() -> bool {
    false
}

/// Accept both JSON strings and integers for port fields stored by older or
/// hand-built parameter maps.
fn deserialize_optional_port<'de, D>(
    deserializer: D,
) -> std::result::Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let value = Option::<serde_json::Value>::deserialize(deserializer)?;
    match value {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(serde_json::Value::String(s)) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                Ok(None)
            } else {
                Ok(Some(trimmed.to_string()))
            }
        }
        Some(serde_json::Value::Number(n)) => Ok(Some(n.to_string())),
        Some(other) => Err(serde::de::Error::custom(format!(
            "expected port string or number, got {other}"
        ))),
    }
}

/// Input configuration for creating or managing a WodenBase service.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
#[schemars(
    title = "WodenBase Configuration",
    description = "Configuration for WodenBase MySQL-compatible relational and vector database service"
)]
pub struct WodenbaseInputConfig {
    /// Host address (loopback for control-plane local services)
    #[serde(default = "default_host")]
    pub host: String,

    /// MySQL-protocol port (auto-assigned starting from 8738 if omitted)
    #[serde(default, deserialize_with = "deserialize_optional_port")]
    pub port: Option<String>,

    /// Internally allocated host port mapped to container port 8739 when
    /// REST or MCP is enabled. Never supplied by clients.
    #[serde(default, deserialize_with = "deserialize_optional_port")]
    #[schemars(skip)]
    pub rest_port: Option<String>,

    /// Default application database name
    #[serde(default = "default_database")]
    pub database: String,

    /// Application read/write username
    #[serde(default = "default_username")]
    pub username: String,

    /// Application user password (auto-generated if omitted)
    #[serde(default)]
    pub password: Option<String>,

    /// Root password used for provisioning and maintenance (auto-generated if omitted)
    #[serde(default)]
    pub root_password: Option<String>,

    /// Internal REST/MCP master encryption key (`hex:<64 lowercase hex>`).
    #[serde(default)]
    #[schemars(skip)]
    pub rest_encrypt_key: Option<String>,

    /// Persisted API key bound to the application read/write account.
    #[serde(default)]
    #[schemars(skip)]
    pub rest_api_key: Option<String>,

    /// Persisted read-only MCP API key bound to `'wc_mcp'@'%'`.
    /// Never injected into linked application containers.
    #[serde(default)]
    #[schemars(skip)]
    pub mcp_api_key: Option<String>,

    /// Enable the HTTPS REST SQL endpoint (`POST /api/v1/sql` on port 8739).
    #[serde(default = "default_false")]
    pub enable_rest: bool,

    /// Enable the HTTPS MCP endpoint (`POST /mcp` on port 8739, scoped to read-only `wc_mcp`).
    #[serde(default = "default_false")]
    pub enable_mcp: bool,

    /// Full Docker image reference (default: `ghcr.io/web-casa/wodenbase:1.1.5`)
    #[serde(default = "default_docker_image")]
    pub docker_image: String,

    /// Real Docker container name when imported from an existing container.
    #[serde(default)]
    #[schemars(skip)]
    pub container_name: Option<String>,

    /// Optional CPU and memory limits applied to the container.
    #[serde(default)]
    #[schemars(skip)]
    pub resources: Option<ServiceResourceLimits>,

    /// Extra environment variables passed to the server container.
    /// Reserved keys (`WB_ROOT_PASSWORD`, `WB_REST_ENCRYPT_KEY`, `WB_DATA_DIR`,
    /// `WB_PORT`, `WB_HOST`, `WB_SSL_*`, `WB_REQUIRE_SECURE_TRANSPORT`,
    /// `WB_REST_*`, `WB_MCP_*`) are refused.
    #[serde(default)]
    pub env: Option<BTreeMap<String, String>>,

    /// Managed server TLS mode injected internally on container lifecycle calls.
    #[serde(default, rename = "server_tls_mode")]
    #[schemars(skip)]
    pub server_tls_mode: Option<ServerTlsMode>,

    /// Managed server TLS certificate material injected internally at runtime.
    #[serde(default, rename = "server_tls_material")]
    #[schemars(skip)]
    pub server_tls_material: Option<ServerTlsMaterial>,
}

#[derive(Debug, Clone)]
pub(crate) struct WodenbaseConfig {
    pub(crate) host: String,
    pub(crate) port: String,
    pub(crate) rest_port: Option<String>,
    pub(crate) database: String,
    pub(crate) username: String,
    pub(crate) password: String,
    pub(crate) root_password: String,
    pub(crate) rest_encrypt_key: String,
    pub(crate) enable_rest: bool,
    pub(crate) enable_mcp: bool,
    pub(crate) docker_image: String,
    pub(crate) container_name: Option<String>,
    pub(crate) resources: Option<ServiceResourceLimits>,
    pub(crate) env: BTreeMap<String, String>,
    pub(crate) server_tls_mode: Option<ServerTlsMode>,
    pub(crate) server_tls_material: Option<ServerTlsMaterial>,
}

impl WodenbaseConfig {
    pub(crate) fn http_surface_enabled(&self) -> bool {
        self.enable_rest || self.enable_mcp
    }

    pub(crate) fn desired_tls_enabled(&self) -> bool {
        self.server_tls_material.is_some()
            && self.server_tls_mode.is_none_or(ServerTlsMode::offers_tls)
    }
}

/// Build container environment variables for a WodenBase server container.
///
/// Strictly keeps `WB_ROOT_PASSWORD` and `WB_REST_ENCRYPT_KEY` inside the
/// server container; never exposes them to application containers.
pub(crate) fn build_wodenbase_container_env(
    parsed: &WodenbaseConfig,
    service_name: &str,
) -> Result<Vec<String>> {
    let (workers, mem_target, mem_limit) =
        compute_wodenbase_runtime_tuning(parsed.resources.as_ref(), &parsed.env)
            .map_err(|reason| EngineError::invalid_input(service_name, reason))?;

    let mut env = vec![
        format!("WB_ROOT_PASSWORD={}", parsed.root_password),
        format!("WB_REST_ENCRYPT_KEY={}", parsed.rest_encrypt_key),
        format!("WB_DEFAULT_AUTH_PLUGIN={WODENBASE_DEFAULT_AUTH_PLUGIN}"),
        format!("WB_TOKIO_WORKERS={workers}"),
        format!("WB_MEMORY_TARGET={mem_target}"),
        format!("WB_MEMORY_LIMIT={mem_limit}"),
        format!(
            "WB_REST_ENABLED={}",
            if parsed.enable_rest { "ON" } else { "OFF" }
        ),
        format!(
            "WB_MCP_ENABLED={}",
            if parsed.enable_mcp { "ON" } else { "OFF" }
        ),
        "WB_HTTP_ENABLED=OFF".to_string(),
    ];

    if parsed.http_surface_enabled() {
        env.extend([
            "WB_REST_HOST=0.0.0.0".to_string(),
            format!("WB_REST_PORT={WODENBASE_REST_INTERNAL_PORT}"),
            "WB_REST_TLS_MODE=required".to_string(),
            "WB_MCP_MAX_RESULT_ROWS=200".to_string(),
            "WB_MCP_MAX_RESULT_BYTES=262144".to_string(),
            "WB_MCP_MAX_INFLIGHT=4".to_string(),
            "WB_REST_MAX_JSON_RESPONSE_BYTES=1048576".to_string(),
            "WB_REST_MEMORY_LIMIT_MB=64".to_string(),
            "WB_REST_DEFAULT_TIMEOUT_MS=10000".to_string(),
            "WB_REST_MAX_TIMEOUT_MS=30000".to_string(),
            "WB_REST_MAX_INFLIGHT=16".to_string(),
        ]);
    }

    if parsed.desired_tls_enabled() {
        env.push("WB_SSL_MODE=on".to_string());
        env.push(format!(
            "WB_SSL_CERT={WODENBASE_TLS_MOUNT_TARGET}/{WODENBASE_TLS_DIR_NAME}/{SERVER_CERT_FILE}"
        ));
        env.push(format!(
            "WB_SSL_KEY={WODENBASE_TLS_MOUNT_TARGET}/{WODENBASE_TLS_DIR_NAME}/{SERVER_KEY_FILE}"
        ));
        if parsed.server_tls_mode == Some(ServerTlsMode::Required) {
            env.push("WB_REQUIRE_SECURE_TRANSPORT=ON".to_string());
        }
    }

    // Apply non-reserved operator overrides (defense-in-depth: strategy &
    // env_overrides policy already reject reserved keys on create/update).
    let managed_check = |upper: &str| {
        matches!(
            upper,
            "WB_ROOT_PASSWORD"
                | "WB_REST_ENCRYPT_KEY"
                | "WB_DATA_DIR"
                | "WB_PORT"
                | "WB_HOST"
                | "WB_REQUIRE_SECURE_TRANSPORT"
                | "WB_TOKIO_WORKERS"
                | "WB_MEMORY_TARGET"
                | "WB_MEMORY_LIMIT"
        ) || upper.starts_with("WB_SSL_")
            || upper.starts_with("WB_REST_")
            || upper.starts_with("WB_MCP_")
            || upper.starts_with("WB_HTTP_")
            || upper.starts_with("WB_AI_")
            || upper.starts_with("WB_BACKUP_")
            || upper == "WB_AUTH_RSA_PRIVATE_KEY"
            || upper == "WB_DEFAULT_AUTH_PLUGIN"
    };
    for (k, v) in &parsed.env {
        let upper = k.to_ascii_uppercase();
        if managed_check(&upper) {
            continue;
        }
        env.push(format!("{k}={v}"));
    }

    Ok(env)
}

/// Extract a single env var value from Docker `Config.Env` entries.
pub(crate) fn find_env_value<'a>(env: &'a [String], key: &str) -> Option<&'a str> {
    env.iter().find_map(|entry| {
        let (k, v) = entry.split_once('=')?;
        k.eq_ignore_ascii_case(key).then_some(v)
    })
}

/// Parse the 7-column TSV output of `SHOW API KEY` or `CREATE API KEY`:
/// `key_id, name, owner, created_at, expires_at, status, api_key`.
///
/// Validates `status == "active"` and returns the plaintext `api_key`.
/// Callers must never log the returned value.
pub fn parse_api_key_row(output: &str) -> std::result::Result<String, String> {
    for raw_line in output.lines() {
        let line = raw_line.trim_end_matches('\r');
        if line.is_empty() {
            continue;
        }
        let cols: Vec<&str> = line.split('\t').collect();
        if cols.len() < 7 {
            continue;
        }
        if cols[0].eq_ignore_ascii_case("key_id") && cols[5].eq_ignore_ascii_case("status") {
            continue;
        }
        let status = cols[5].trim();
        if !status.eq_ignore_ascii_case("active") {
            return Err(format!(
                "WodenBase API key '{}' has status '{status}', expected 'active'",
                cols[1].trim()
            ));
        }
        let api_key = cols[6].trim();
        if api_key.is_empty() {
            return Err(format!(
                "WodenBase API key '{}' returned an empty key value",
                cols[1].trim()
            ));
        }
        return Ok(api_key.to_string());
    }
    Err("WodenBase API key query returned no valid 7-column row".to_string())
}

fn is_container_not_found(err: &bollard::errors::Error) -> bool {
    matches!(
        err,
        bollard::errors::Error::DockerResponseServerError {
            status_code: 404,
            ..
        }
    )
}

fn escape_sql_literal(value: &str) -> String {
    value.replace('\\', "\\\\").replace('\'', "''")
}

fn escape_sql_ident(value: &str) -> String {
    value.replace('`', "``")
}

/// Normalize WodenBase managed tuning override keys (`WB_MEMORY_TARGET`,
/// `WB_MEMORY_LIMIT`, `WB_TOKIO_WORKERS`) to uppercase with trimmed values so
/// case/whitespace differences never cause false drift recreates.
pub(crate) fn normalize_wodenbase_env_overrides(
    env: BTreeMap<String, String>,
) -> BTreeMap<String, String> {
    env.into_iter()
        .map(|(k, v)| {
            let upper = k.to_ascii_uppercase();
            if matches!(
                upper.as_str(),
                "WB_MEMORY_TARGET" | "WB_MEMORY_LIMIT" | "WB_TOKIO_WORKERS"
            ) {
                (upper, v.trim().to_string())
            } else {
                (k, v)
            }
        })
        .collect()
}

/// Inspect a live WodenBase container's env to check whether TLS is configured
/// (`WB_SSL_MODE=on|auto|required` with non-empty `WB_SSL_CERT` and `WB_SSL_KEY`).
pub async fn container_env_has_wodenbase_tls(docker: &Docker, container_name: &str) -> bool {
    docker
        .inspect_container(container_name, None::<InspectContainerOptions>)
        .await
        .ok()
        .and_then(|info| info.config)
        .is_some_and(|cfg| {
            let env = cfg.env.unwrap_or_default();
            let mode_on = find_env_value(&env, "WB_SSL_MODE").is_some_and(|v| {
                let t = v.trim();
                t.eq_ignore_ascii_case("on")
                    || t.eq_ignore_ascii_case("auto")
                    || t.eq_ignore_ascii_case("required")
            });
            let has_cert = find_env_value(&env, "WB_SSL_CERT").is_some_and(|v| !v.trim().is_empty());
            let has_key = find_env_value(&env, "WB_SSL_KEY").is_some_and(|v| !v.trim().is_empty());
            mode_on && has_cert && has_key
        })
}

/// Replace `WB_ROOT_PASSWORD` in an existing WodenBase container while
/// preserving all mounts, port bindings, TLS env/labels, resource limits,
/// networks, healthcheck, and restart policy via rename-before-replace with
/// automatic rollback on failure. Never logs the password value.
pub async fn sync_container_root_password_env(
    docker: &Docker,
    service_id: i32,
    service_name: &str,
    container_name: &str,
    new_root_password: &str,
) -> std::result::Result<(), String> {
    let info = docker
        .inspect_container(container_name, None::<InspectContainerOptions>)
        .await
        .map_err(|e| {
            format!(
                "Failed inspecting WodenBase container '{container_name}' (service {service_id}) to sync WB_ROOT_PASSWORD: {e}"
            )
        })?;
    let cfg = info.config.ok_or_else(|| {
        format!(
            "WodenBase container '{container_name}' (service {service_id}) inspect response is missing config"
        )
    })?;
    let live_tls = {
        let env = cfg.env.as_deref().unwrap_or_default();
        let mode_on = find_env_value(env, "WB_SSL_MODE").is_some_and(|v| {
            let t = v.trim();
            t.eq_ignore_ascii_case("on")
                || t.eq_ignore_ascii_case("auto")
                || t.eq_ignore_ascii_case("required")
        });
        let has_cert = find_env_value(env, "WB_SSL_CERT").is_some_and(|v| !v.trim().is_empty());
        let has_key = find_env_value(env, "WB_SSL_KEY").is_some_and(|v| !v.trim().is_empty());
        mode_on && has_cert && has_key
    };

    let mut env = cfg.env.unwrap_or_default();
    let mut replaced = false;
    for entry in &mut env {
        if let Some((k, _)) = entry.split_once('=') {
            if k.eq_ignore_ascii_case("WB_ROOT_PASSWORD") {
                *entry = format!("WB_ROOT_PASSWORD={new_root_password}");
                replaced = true;
            }
        }
    }
    if !replaced {
        env.push(format!("WB_ROOT_PASSWORD={new_root_password}"));
    }

    let mut endpoints = HashMap::new();
    if let Some(nets) = info.network_settings.and_then(|ns| ns.networks) {
        for (net_name, settings) in nets {
            endpoints.insert(
                net_name,
                EndpointSettings {
                    aliases: settings.aliases,
                    ..Default::default()
                },
            );
        }
    }
    let networking_config = (!endpoints.is_empty()).then_some(NetworkingConfig {
        endpoints_config: Some(endpoints),
    });

    let body = ContainerCreateBody {
        image: cfg.image,
        user: cfg.user,
        cmd: cfg.cmd,
        entrypoint: cfg.entrypoint,
        working_dir: cfg.working_dir,
        env: Some(env),
        labels: cfg.labels,
        exposed_ports: cfg.exposed_ports,
        healthcheck: cfg.healthcheck,
        host_config: info.host_config,
        networking_config,
        ..Default::default()
    };

    let backup_name = format!(
        "{container_name}-pw-sync-{}",
        uuid::Uuid::new_v4().simple()
    );
    let _ = docker
        .stop_container(
            container_name,
            Some(StopContainerOptionsBuilder::default().t(15).build()),
        )
        .await;
    docker
        .rename_container(
            container_name,
            RenameContainerOptions {
                name: backup_name.clone(),
            },
        )
        .await
        .map_err(|e| {
            format!(
                "Failed renaming WodenBase container '{container_name}' to '{backup_name}' while syncing WB_ROOT_PASSWORD: {e}"
            )
        })?;

    let apply_res: std::result::Result<(), String> = async {
        let create_opts = CreateContainerOptionsBuilder::default()
            .name(container_name)
            .build();
        docker
            .create_container(Some(create_opts), body)
            .await
            .map_err(|e| format!("Failed creating synced WodenBase container '{container_name}': {e}"))?;
        docker
            .start_container(container_name, None::<StartContainerOptions>)
            .await
            .map_err(|e| format!("Failed starting synced WodenBase container '{container_name}': {e}"))?;
        wait_for_wodenbase_sql(
            docker,
            service_name,
            container_name,
            new_root_password,
            live_tls,
            BOOTSTRAP_READY_TIMEOUT,
        )
        .await
        .map_err(|e| e.to_string())?;
        Ok(())
    }
    .await;

    match apply_res {
        Ok(()) => {
            let _ = docker
                .remove_container(
                    &backup_name,
                    Some(
                        RemoveContainerOptionsBuilder::default()
                            .force(true)
                            .v(false)
                            .build(),
                    ),
                )
                .await;
            Ok(())
        }
        Err(err) => {
            let _ = docker
                .remove_container(
                    container_name,
                    Some(
                        RemoveContainerOptionsBuilder::default()
                            .force(true)
                            .v(false)
                            .build(),
                    ),
                )
                .await;
            if let Err(rename_err) = docker
                .rename_container(
                    &backup_name,
                    RenameContainerOptions {
                        name: container_name.to_string(),
                    },
                )
                .await
            {
                warn!(
                    service_id,
                    backup = %backup_name,
                    container = %container_name,
                    error = %rename_err,
                    "Rollback failed to rename backup WodenBase container back after WB_ROOT_PASSWORD sync failure"
                );
            } else if let Err(start_err) = docker
                .start_container(container_name, None::<StartContainerOptions>)
                .await
            {
                warn!(
                    service_id,
                    container = %container_name,
                    error = %start_err,
                    "Rollback failed to restart previous WodenBase container after WB_ROOT_PASSWORD sync failure"
                );
            }
            Err(err.replace(new_root_password, "[REDACTED]"))
        }
    }
}

fn derive_mcp_readonly_password(service_name: &str, root_password: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"webcasa-wodenbase-mcp-ro-v1:");
    hasher.update(service_name.as_bytes());
    hasher.update(b":");
    hasher.update(root_password.as_bytes());
    hex::encode(&hasher.finalize()[..16])
}

/// Derive the deterministic password for the least-privilege WodenBase metrics
/// account (`wc_metrics`). Matches the metrics scraper derivation byte-for-byte.
pub fn derive_wodenbase_metrics_password(service_name: &str, root_password: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"webcasa-wodenbase-metrics-v1:");
    hasher.update(service_name.as_bytes());
    hasher.update(b":");
    hasher.update(root_password.as_bytes());
    hex::encode(&hasher.finalize()[..16])
}

/// Run a single SQL statement inside `container_name` against `127.0.0.1:8738`
/// as `root` with `MYSQL_PWD` passed via exec env (never on argv).
pub(crate) async fn exec_wodenbase_root_sql(
    docker: &Docker,
    service_name: &str,
    container_name: &str,
    root_password: &str,
    use_ssl: bool,
    with_headers: bool,
    sql: &str,
) -> Result<(i64, String, String)> {
    let mysql_pwd = format!("MYSQL_PWD={root_password}");
    let mut cmd = vec![
        "mysql",
        "-h",
        "127.0.0.1",
        "-P",
        WODENBASE_MYSQL_INTERNAL_PORT,
        "-uroot",
        "-B",
    ];
    if !with_headers {
        cmd.push("-N");
    }
    if use_ssl {
        cmd.push("--ssl");
    }
    let exec = docker
        .create_exec(
            container_name,
            CreateExecOptions {
                attach_stdin: Some(true),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                env: Some(vec![mysql_pwd.as_str()]),
                cmd: Some(cmd),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| {
            EngineError::failed(
                service_name,
                format!("Failed creating WodenBase SQL exec in '{container_name}': {e}"),
            )
        })?;

    let StartExecResults::Attached {
        mut output,
        mut input,
    } = docker
        .start_exec(&exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| {
            EngineError::failed(
                service_name,
                format!("Failed starting WodenBase SQL exec in '{container_name}': {e}"),
            )
        })?
    else {
        return Err(EngineError::failed(
            service_name,
            format!("WodenBase SQL exec in '{container_name}' did not attach streams"),
        ));
    };

    input
        .write_all(sql.as_bytes())
        .await
        .map_err(|e| {
            EngineError::failed(
                service_name,
                format!("Failed writing SQL stdin to '{container_name}': {e}"),
            )
        })?;
    let _ = input.shutdown().await;
    drop(input);

    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    const MAX_OUTPUT_BYTES: usize = 256 * 1024;
    while let Some(chunk) = output.next().await {
        match chunk {
            Ok(bollard::container::LogOutput::StdOut { message }) => {
                if stdout.len() < MAX_OUTPUT_BYTES {
                    let take = message.len().min(MAX_OUTPUT_BYTES - stdout.len());
                    stdout.extend_from_slice(&message[..take]);
                }
            }
            Ok(bollard::container::LogOutput::StdErr { message }) => {
                if stderr.len() < MAX_OUTPUT_BYTES {
                    let take = message.len().min(MAX_OUTPUT_BYTES - stderr.len());
                    stderr.extend_from_slice(&message[..take]);
                }
            }
            Ok(_) => {}
            Err(e) => {
                return Err(EngineError::failed(
                    service_name,
                    format!("Error reading WodenBase SQL exec output in '{container_name}': {e}"),
                ));
            }
        }
    }

    let inspect = docker.inspect_exec(&exec.id).await.map_err(|e| {
        EngineError::failed(
            service_name,
            format!("Failed inspecting WodenBase SQL exec in '{container_name}': {e}"),
        )
    })?;
    let exit_code = inspect.exit_code.unwrap_or(-1);
    let stdout_str = String::from_utf8_lossy(&stdout).into_owned();
    let stderr_str = String::from_utf8_lossy(&stderr)
        .replace(root_password, "[REDACTED]");
    Ok((exit_code, stdout_str, stderr_str))
}

fn is_api_key_missing_error(stderr: &str) -> bool {
    let lower = stderr.to_ascii_lowercase();
    lower.contains("api key does not exist") || lower.contains("unknown api key")
}

pub(crate) async fn wait_for_wodenbase_sql(
    docker: &Docker,
    service_name: &str,
    container_name: &str,
    root_password: &str,
    use_ssl: bool,
    timeout_dur: Duration,
) -> Result<()> {
    let deadline = Instant::now() + timeout_dur;
    let mut last_err;
    loop {
        match exec_wodenbase_root_sql(
            docker,
            service_name,
            container_name,
            root_password,
            use_ssl,
            false,
            "SELECT 1;\n",
        )
        .await
        {
            Ok((0, _, _)) => return Ok(()),
            Ok((code, _, stderr)) => {
                // Fail immediately on explicit MySQL 1045 authentication error
                // during post-restore checks rather than polling the deadline.
                if super::wodenbase_node::is_mysql_access_denied_1045(&stderr) {
                    return Err(EngineError::failed(
                        service_name,
                        format!("WodenBase root login rejected (exit {code}): {}", stderr.trim()),
                    ));
                }
                last_err = format!("exit {code}: {}", stderr.trim());
            }
            Err(e) => {
                last_err = e.to_string();
            }
        }
        if Instant::now() >= deadline {
            return Err(EngineError::failed(
                service_name,
                format!(
                    "WodenBase container '{container_name}' did not become ready for SQL within {}s: {last_err}",
                    timeout_dur.as_secs()
                ),
            ));
        }
        tokio::time::sleep(BOOTSTRAP_POLL_INTERVAL).await;
    }
}

fn build_wodenbase_init_sql(
    database: &str,
    username: &str,
    password: &str,
    mcp_pass: &str,
    metrics_pass: &str,
) -> String {
    let db_ident = escape_sql_ident(database);
    let user_lit = escape_sql_literal(username);
    let pass_lit = escape_sql_literal(password);
    let mcp_pass_lit = escape_sql_literal(mcp_pass);
    let metrics_pass_lit = escape_sql_literal(metrics_pass);

    format!(
        "CREATE DATABASE IF NOT EXISTS `{db_ident}`;\n\
         CREATE USER IF NOT EXISTS '{user_lit}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{pass_lit}';\n\
         ALTER USER '{user_lit}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{pass_lit}';\n\
         GRANT ALL PRIVILEGES ON `{db_ident}`.* TO '{user_lit}'@'%';\n\
         CREATE USER IF NOT EXISTS '{WODENBASE_MCP_RO_USER}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{mcp_pass_lit}';\n\
         ALTER USER '{WODENBASE_MCP_RO_USER}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{mcp_pass_lit}';\n\
         REVOKE ALL PRIVILEGES, GRANT OPTION FROM '{WODENBASE_MCP_RO_USER}'@'%';\n\
         GRANT SELECT ON `{db_ident}`.* TO '{WODENBASE_MCP_RO_USER}'@'%';\n\
         CREATE USER IF NOT EXISTS '{WODENBASE_METRICS_USER}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{metrics_pass_lit}';\n\
         ALTER USER '{WODENBASE_METRICS_USER}'@'%' IDENTIFIED WITH {WODENBASE_DEFAULT_AUTH_PLUGIN} BY '{metrics_pass_lit}';\n\
         REVOKE ALL PRIVILEGES, GRANT OPTION FROM '{WODENBASE_METRICS_USER}'@'%';\n\
         GRANT PROCESS, SHOW DATABASES, SHOW VIEW ON *.* TO '{WODENBASE_METRICS_USER}'@'%';\n\
         FLUSH PRIVILEGES;\n"
    )
}

/// Converge database, app read/write user, `wc_mcp` SELECT-only MCP user,
/// `wc_metrics` least-privilege monitoring user, and (when enabled)
/// `webcasa-rest` / `webcasa-mcp` API keys over loopback TLS.
/// Leaves `'wc_ro'@'%'` exclusively owned by `ReadonlyQueryService` so the
/// two subsystems never clobber each other's password.
///
/// Returns `(Option<rest_api_key>, Option<mcp_api_key>)`. Plaintext keys are
/// never logged.
pub(crate) async fn converge_wodenbase_accounts_and_keys(
    docker: &Docker,
    service_name: &str,
    container_name: &str,
    root_password: &str,
    database: &str,
    username: &str,
    password: &str,
    enable_rest: bool,
    enable_mcp: bool,
    use_ssl: bool,
) -> Result<(Option<String>, Option<String>)> {
    let mcp_pass = derive_mcp_readonly_password(service_name, root_password);
    let metrics_pass = derive_wodenbase_metrics_password(service_name, root_password);
    let init_sql = build_wodenbase_init_sql(database, username, password, &mcp_pass, &metrics_pass);

    let (code, _, stderr) = exec_wodenbase_root_sql(
        docker,
        service_name,
        container_name,
        root_password,
        use_ssl,
        false,
        &init_sql,
    )
    .await?;
    if code != 0 {
        let redacted = stderr
            .replace(password, "[REDACTED]")
            .replace(&mcp_pass, "[REDACTED]")
            .replace(&metrics_pass, "[REDACTED]");
        return Err(EngineError::failed(
            service_name,
            format!("Failed converging WodenBase database/users in '{container_name}' (exit {code}): {}", redacted.trim()),
        ));
    }

    let rest_api_key = if enable_rest {
        Some(
            ensure_api_key(
                docker,
                service_name,
                container_name,
                root_password,
                use_ssl,
                WODENBASE_REST_KEY_NAME,
                username,
            )
            .await?,
        )
    } else {
        drop_api_key_if_exists(
            docker,
            service_name,
            container_name,
            root_password,
            use_ssl,
            WODENBASE_REST_KEY_NAME,
            username,
        )
        .await?;
        None
    };

    let mcp_api_key = if enable_mcp {
        Some(
            ensure_api_key(
                docker,
                service_name,
                container_name,
                root_password,
                use_ssl,
                WODENBASE_MCP_KEY_NAME,
                WODENBASE_MCP_RO_USER,
            )
            .await?,
        )
    } else {
        drop_api_key_if_exists(
            docker,
            service_name,
            container_name,
            root_password,
            use_ssl,
            WODENBASE_MCP_KEY_NAME,
            WODENBASE_MCP_RO_USER,
        )
        .await?;
        None
    };

    Ok((rest_api_key, mcp_api_key))
}

fn build_drop_api_key_sql(key_name: &str, owner_user: &str) -> String {
    let key_lit = escape_sql_literal(key_name);
    let owner_lit = escape_sql_literal(owner_user);
    format!("DROP API KEY '{key_lit}' FOR '{owner_lit}'@'%';\n")
}

async fn drop_api_key_if_exists(
    docker: &Docker,
    service_name: &str,
    container_name: &str,
    root_password: &str,
    use_ssl: bool,
    key_name: &str,
    owner_user: &str,
) -> Result<()> {
    let drop_sql = build_drop_api_key_sql(key_name, owner_user);
    let (code, _, stderr) = exec_wodenbase_root_sql(
        docker,
        service_name,
        container_name,
        root_password,
        use_ssl,
        false,
        &drop_sql,
    )
    .await?;
    if code == 0 || is_api_key_missing_error(&stderr) {
        return Ok(());
    }
    Err(EngineError::failed(
        service_name,
        format!(
            "Failed dropping WodenBase API key '{key_name}' for '{owner_user}'@'%' (exit {code}): {}",
            stderr.trim()
        ),
    ))
}

async fn ensure_api_key(
    docker: &Docker,
    service_name: &str,
    container_name: &str,
    root_password: &str,
    use_ssl: bool,
    key_name: &str,
    owner_user: &str,
) -> Result<String> {
    let key_lit = escape_sql_literal(key_name);
    let owner_lit = escape_sql_literal(owner_user);
    let show_sql = format!("SHOW API KEY '{key_lit}' FOR '{owner_lit}'@'%';\n");

    let (code, stdout, stderr) = exec_wodenbase_root_sql(
        docker,
        service_name,
        container_name,
        root_password,
        use_ssl,
        false,
        &show_sql,
    )
    .await?;
    if code == 0 {
        return parse_api_key_row(&stdout)
            .map_err(|reason| EngineError::failed(service_name, reason));
    }
    if !is_api_key_missing_error(&stderr) {
        return Err(EngineError::failed(
            service_name,
            format!(
                "Failed inspecting WodenBase API key '{key_name}' for '{owner_user}'@'%' (exit {code}): {}",
                stderr.trim()
            ),
        ));
    }

    let create_sql = format!("CREATE API KEY '{key_lit}' FOR '{owner_lit}'@'%';\n");
    let (create_code, create_stdout, create_stderr) = exec_wodenbase_root_sql(
        docker,
        service_name,
        container_name,
        root_password,
        use_ssl,
        false,
        &create_sql,
    )
    .await?;
    if create_code != 0 {
        return Err(EngineError::failed(
            service_name,
            format!(
                "Failed creating WodenBase API key '{key_name}' for '{owner_user}'@'%' (exit {create_code}): {}",
                create_stderr.trim()
            ),
        ));
    }
    parse_api_key_row(&create_stdout)
        .map_err(|reason| EngineError::failed(service_name, reason))
}

pub struct WodenbaseService {
    name: String,
    docker: Arc<Docker>,
    config: RwLock<Option<WodenbaseConfig>>,
}

impl WodenbaseService {
    pub fn new(name: String, docker: Arc<Docker>) -> Self {
        Self {
            name,
            docker,
            config: RwLock::new(None),
        }
    }

    pub fn parameter_schema() -> Option<serde_json::Value> {
        let schema = schemars::schema_for!(WodenbaseInputConfig);
        serde_json::to_value(schema).ok()
    }

    fn container_name(&self) -> String {
        wodenbase_container_name(&self.name)
    }

    fn data_volume_name(&self) -> String {
        wodenbase_data_volume_name(&self.name)
    }

    fn backup_volume_name(&self) -> String {
        wodenbase_backup_volume_name(&self.name)
    }

    fn tls_volume_name(&self) -> String {
        wodenbase_tls_volume_name(&self.name)
    }

    async fn ensure_network(&self) -> Result<()> {
        let network_name = webcasa_core::NETWORK_NAME.as_str();
        if self.docker.inspect_network(network_name, None).await.is_ok() {
            return Ok(());
        }
        let options = bollard::models::NetworkCreateRequest {
            name: network_name.to_string(),
            driver: Some("bridge".to_string()),
            ..Default::default()
        };
        if let Err(err) = self.docker.create_network(options).await {
            if !err.to_string().contains("already exists") {
                return Err(EngineError::failed(
                    &self.name,
                    format!("Failed to create Docker network {network_name}: {err}"),
                ));
            }
        }
        Ok(())
    }

    async fn pull_image_if_needed(&self, image: &str) -> Result<()> {
        if self.docker.inspect_image(image).await.is_ok() {
            return Ok(());
        }
        info!(service = %self.name, image = %image, "Pulling WodenBase Docker image");
        let options = CreateImageOptionsBuilder::default()
            .from_image(image)
            .build();
        let mut stream = self.docker.create_image(Some(options), None, None);
        while stream
            .try_next()
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to pull WodenBase image {image}: {e}"),
                )
            })?
            .is_some()
        {}
        Ok(())
    }

    pub(crate) fn parse_config(&self, config: &ServiceConfig) -> Result<WodenbaseConfig> {
        let input: WodenbaseInputConfig = serde_json::from_value(config.parameters.clone())
            .map_err(|e| {
                EngineError::invalid_input(&self.name, format!("Invalid WodenBase parameters: {e}"))
            })?;
        let port = input
            .port
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| WODENBASE_MYSQL_INTERNAL_PORT.to_string());
        let port_num: u16 = port.parse().map_err(|_| {
            EngineError::invalid_input(&self.name, format!("Invalid WodenBase port '{port}'"))
        })?;
        if port_num == 0 {
            return Err(EngineError::invalid_input(
                &self.name,
                "WodenBase port must be between 1 and 65535",
            ));
        }

        let rest_port = input.rest_port.filter(|p| !p.trim().is_empty());
        if let Some(ref rp) = rest_port {
            let rp_num: u16 = rp.parse().map_err(|_| {
                EngineError::invalid_input(&self.name, format!("Invalid WodenBase rest_port '{rp}'"))
            })?;
            if rp_num == 0 {
                return Err(EngineError::invalid_input(
                    &self.name,
                    "WodenBase rest_port must be between 1 and 65535",
                ));
            }
            if rp_num == port_num {
                return Err(EngineError::invalid_input(
                    &self.name,
                    format!("WodenBase rest_port ({rp_num}) must differ from MySQL port ({port_num})"),
                ));
            }
        }

        let password = input
            .password
            .filter(|p| !p.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(&self.name, "WodenBase password must be provided")
            })?;
        let root_password = input
            .root_password
            .filter(|p| !p.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(
                    &self.name,
                    "WodenBase root_password must be provided separately from the application password",
                )
            })?;
        let rest_encrypt_key = input
            .rest_encrypt_key
            .filter(|k| !k.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(
                    &self.name,
                    "WodenBase rest_encrypt_key must be provisioned internally before startup",
                )
            })?;
        validate_rest_encrypt_key(&rest_encrypt_key)
            .map_err(|reason| EngineError::invalid_input(&self.name, reason))?;

        let docker_image = if input.docker_image.trim().is_empty() {
            DEFAULT_WODENBASE_IMAGE.to_string()
        } else {
            input.docker_image
        };
        let env = normalize_wodenbase_env_overrides(input.env.unwrap_or_default());
        compute_wodenbase_runtime_tuning(input.resources.as_ref(), &env)
            .map_err(|reason| EngineError::invalid_input(&self.name, reason))?;

        let server_tls_mode = input.server_tls_mode.or_else(|| {
            config
                .parameters
                .get(SERVER_TLS_MODE_PARAM)
                .and_then(|v| serde_json::from_value::<ServerTlsMode>(v.clone()).ok())
        });
        let server_tls_material = input.server_tls_material.or_else(|| {
            config
                .parameters
                .get(SERVER_TLS_MATERIAL_PARAM)
                .and_then(|v| serde_json::from_value::<ServerTlsMaterial>(v.clone()).ok())
        });

        Ok(WodenbaseConfig {
            host: if input.host.trim().is_empty() {
                default_host()
            } else {
                input.host
            },
            port,
            rest_port,
            database: if input.database.trim().is_empty() {
                default_database()
            } else {
                input.database
            },
            username: if input.username.trim().is_empty() {
                default_username()
            } else {
                input.username
            },
            password,
            root_password,
            rest_encrypt_key,
            enable_rest: input.enable_rest,
            enable_mcp: input.enable_mcp,
            docker_image,
            container_name: input.container_name,
            resources: input.resources,
            env,
            server_tls_mode,
            server_tls_material,
        })
    }

    fn ensure_rest_port(&self, parsed: &mut WodenbaseConfig) -> Result<()> {
        if !parsed.http_surface_enabled() {
            return Ok(());
        }
        let mysql_port: u16 = parsed.port.parse().map_err(|_| {
            EngineError::invalid_input(&self.name, format!("Invalid WodenBase port '{}'", parsed.port))
        })?;
        if let Some(ref existing) = parsed.rest_port {
            let rp: u16 = existing.parse().map_err(|_| {
                EngineError::invalid_input(
                    &self.name,
                    format!("Invalid WodenBase rest_port '{existing}'"),
                )
            })?;
            if rp == mysql_port {
                return Err(EngineError::invalid_input(
                    &self.name,
                    format!("WodenBase rest_port ({rp}) must differ from MySQL port ({mysql_port})"),
                ));
            }
            return Ok(());
        }
        for candidate_base in [WODENBASE_REST_DEFAULT_PORT, WODENBASE_REST_DEFAULT_PORT + 1] {
            if let Some(port) = find_available_port(candidate_base) {
                if port != mysql_port && is_port_available(port) {
                    parsed.rest_port = Some(port.to_string());
                    return Ok(());
                }
            }
        }
        Err(EngineError::failed(
            &self.name,
            "No available loopback port found for WodenBase REST/MCP listener (8739)",
        ))
    }

    pub(crate) fn container_matches_desired(
        info: &bollard::models::ContainerInspectResponse,
        parsed: &WodenbaseConfig,
    ) -> bool {
        let Some(cfg) = info.config.as_ref() else {
            return false;
        };
        if cfg.image.as_deref() != Some(parsed.docker_image.as_str()) {
            return false;
        }
        let env = cfg.env.as_deref().unwrap_or_default();
        let cmd = cfg.cmd.as_deref().unwrap_or_default();
        let labels = cfg.labels.as_ref();

        // Check root password env drift (keeps Docker healthcheck in sync after rotation).
        if find_env_value(env, "WB_ROOT_PASSWORD") != Some(parsed.root_password.as_str()) {
            return false;
        }
        // Check default auth plugin drift (sqlx-mysql 0.8.6 requires mysql_native_password).
        if !find_env_value(env, "WB_DEFAULT_AUTH_PLUGIN")
            .is_some_and(|v| v.trim().eq_ignore_ascii_case(WODENBASE_DEFAULT_AUTH_PLUGIN))
        {
            return false;
        }

        // Check REST/MCP toggle drift.
        let desired_rest = if parsed.enable_rest { "ON" } else { "OFF" };
        let desired_mcp = if parsed.enable_mcp { "ON" } else { "OFF" };
        let live_rest = find_env_value(env, "WB_REST_ENABLED").unwrap_or("OFF");
        let live_mcp = find_env_value(env, "WB_MCP_ENABLED").unwrap_or("OFF");
        if !live_rest.eq_ignore_ascii_case(desired_rest)
            || !live_mcp.eq_ignore_ascii_case(desired_mcp)
        {
            return false;
        }
        // Treat missing WB_HTTP_ENABLED as ON so legacy containers converge to OFF.
        let live_http = find_env_value(env, "WB_HTTP_ENABLED").unwrap_or("ON");
        if !live_http.eq_ignore_ascii_case("OFF") {
            return false;
        }

        // Check published port and loopback binding drift strictly:
        // 8738/tcp must have exactly one 127.0.0.1:<port> binding;
        // 8739/tcp must have exactly one 127.0.0.1:<rest_port> binding iff
        // enable_rest || enable_mcp, otherwise absent or empty.
        let bindings = info
            .host_config
            .as_ref()
            .and_then(|hc| hc.port_bindings.as_ref());
        let has_exact_loopback_binding = |container_port: &str, expected_port: &str| -> bool {
            bindings
                .and_then(|b| b.get(container_port))
                .and_then(|v| v.as_deref())
                .is_some_and(|list| {
                    list.len() == 1
                        && list[0].host_ip.as_deref() == Some("127.0.0.1")
                        && list[0].host_port.as_deref() == Some(expected_port)
                })
        };
        let binding_absent_or_empty = |container_port: &str| -> bool {
            bindings
                .and_then(|b| b.get(container_port))
                .and_then(|v| v.as_deref())
                .is_none_or(<[_]>::is_empty)
        };
        if !has_exact_loopback_binding(
            &format!("{WODENBASE_MYSQL_INTERNAL_PORT}/tcp"),
            parsed.port.as_str(),
        ) {
            return false;
        }
        let rest_container_port = format!("{WODENBASE_REST_INTERNAL_PORT}/tcp");
        if parsed.http_surface_enabled() {
            if !parsed
                .rest_port
                .as_deref()
                .is_some_and(|rp| has_exact_loopback_binding(&rest_container_port, rp))
            {
                return false;
            }
        } else if !binding_absent_or_empty(&rest_container_port) {
            return false;
        }

        // Check operator env override drift with normalized tuning keys/values.
        let normalized_env = normalize_wodenbase_env_overrides(parsed.env.clone());
        if crate::env_overrides::drift_reason(env, labels, &normalized_env).is_some() {
            return false;
        }

        // Check TLS mount, mode, and fingerprint drift.
        let live_state =
            crate::services::manager::server_tls::container_tls_state(cmd, env, labels);
        let has_tls_mount = info
            .mounts
            .as_deref()
            .unwrap_or_default()
            .iter()
            .any(|m| m.destination.as_deref() == Some(WODENBASE_TLS_MOUNT_TARGET));
        let desired_tls = parsed.desired_tls_enabled();
        if !desired_tls {
            return matches!(live_state, crate::managed_tls::ContainerTlsState::Off)
                && !has_tls_mount;
        }
        let crate::managed_tls::ContainerTlsState::On { fingerprint_sha256 } = live_state else {
            return false;
        };
        if !has_tls_mount {
            return false;
        }
        let desired_fp = parsed
            .server_tls_material
            .as_ref()
            .map(|m| m.fingerprint_sha256.as_str());
        if fingerprint_sha256.as_deref() != desired_fp {
            return false;
        }
        let live_require_secure = find_env_value(env, "WB_REQUIRE_SECURE_TRANSPORT")
            .is_some_and(|v| v.eq_ignore_ascii_case("ON"));
        let wants_require_secure = parsed.server_tls_mode == Some(ServerTlsMode::Required);
        live_require_secure == wants_require_secure
    }

    async fn create_wodenbase_container(
        &self,
        parsed: &WodenbaseConfig,
        container_name: &str,
    ) -> Result<()> {
        if parsed.http_surface_enabled() && !parsed.desired_tls_enabled() {
            return Err(EngineError::failed(
                &self.name,
                "WodenBase REST/MCP requires managed Server TLS (WB_REST_TLS_MODE=required); enable Server TLS before turning on enable_rest or enable_mcp",
            ));
        }

        if parsed.server_tls_mode == Some(ServerTlsMode::Required)
            && parsed.server_tls_material.is_none()
            && parsed.container_name.is_none()
        {
            return Err(EngineError::failed(
                &self.name,
                "Refusing to create WodenBase container with server_tls_mode=required without TLS certificate material",
            ));
        }

        let env_vars = build_wodenbase_container_env(parsed, &self.name)?;

        let mut port_bindings = HashMap::new();
        port_bindings.insert(
            format!("{WODENBASE_MYSQL_INTERNAL_PORT}/tcp"),
            Some(vec![PortBinding {
                host_ip: Some("127.0.0.1".to_string()),
                host_port: Some(parsed.port.clone()),
            }]),
        );
        if parsed.http_surface_enabled() {
            let rest_port = parsed.rest_port.as_deref().ok_or_else(|| {
                EngineError::failed(
                    &self.name,
                    "WodenBase REST/MCP enabled without an allocated rest_port",
                )
            })?;
            port_bindings.insert(
                format!("{WODENBASE_REST_INTERNAL_PORT}/tcp"),
                Some(vec![PortBinding {
                    host_ip: Some("127.0.0.1".to_string()),
                    host_port: Some(rest_port.to_string()),
                }]),
            );
        }

        let data_volume = self.data_volume_name();
        let backup_volume = self.backup_volume_name();
        for vol in [&data_volume, &backup_volume] {
            self.docker
                .create_volume(bollard::models::VolumeCreateRequest {
                    name: Some(vol.clone()),
                    ..Default::default()
                })
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to create WodenBase volume '{vol}': {e}"),
                    )
                })?;
        }

        let mut binds = vec![
            format!("{data_volume}:{WODENBASE_DATA_MOUNT_TARGET}"),
            format!("{backup_volume}:{WODENBASE_BACKUP_MOUNT_TARGET}"),
        ];
        let mut container_labels = HashMap::new();
        if !parsed.env.is_empty() {
            let (k, v) = crate::env_overrides::container_label(&parsed.env);
            container_labels.insert(k, v);
        }

        if let Some(material) = parsed
            .server_tls_material
            .as_ref()
            .filter(|_| parsed.server_tls_mode.is_none_or(ServerTlsMode::offers_tls))
        {
            let tls_volume = self.tls_volume_name();
            self.docker
                .create_volume(bollard::models::VolumeCreateRequest {
                    name: Some(tls_volume.clone()),
                    ..Default::default()
                })
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to create WodenBase TLS volume '{tls_volume}': {e}"),
                    )
                })?;

            install_tls_directory(
                self.docker.as_ref(),
                TlsInstallTarget {
                    service_name: &self.name,
                    image: &parsed.docker_image,
                    volume: &tls_volume,
                    mount_target: WODENBASE_TLS_MOUNT_TARGET,
                    dir: WODENBASE_TLS_DIR_NAME,
                    owner_user: "wodenbase",
                },
                material,
            )
            .await
            .map_err(|e| EngineError::failed(&self.name, e.to_string()))?;

            container_labels.insert(
                SERVER_TLS_FINGERPRINT_LABEL.to_string(),
                material.fingerprint_sha256.clone(),
            );
            binds.push(format!("{tls_volume}:{WODENBASE_TLS_MOUNT_TARGET}:ro"));
        }

        let mut host_config = HostConfig {
            binds: Some(binds),
            port_bindings: Some(port_bindings),
            restart_policy: Some(bollard::models::RestartPolicy {
                name: Some(bollard::models::RestartPolicyNameEnum::UNLESS_STOPPED),
                maximum_retry_count: None,
            }),
            security_opt: Some(vec!["no-new-privileges:true".to_string()]),
            pids_limit: Some(512),
            ..Default::default()
        };
        if let Some(limits) = &parsed.resources {
            if let Some(mem) = limits.memory_mb {
                host_config.memory = Some(mem.saturating_mul(1024 * 1024));
            }
            if let Some(cpu) = limits.nano_cpus {
                host_config.nano_cpus = Some(cpu);
            }
        }

        let mut endpoints = HashMap::new();
        endpoints.insert(
            webcasa_core::NETWORK_NAME.as_str().to_string(),
            EndpointSettings::default(),
        );

        let ssl_flag = if parsed.desired_tls_enabled() {
            " --ssl"
        } else {
            ""
        };
        let healthcheck_cmd = format!(
            "MYSQL_PWD=\"$WB_ROOT_PASSWORD\" mysql -h 127.0.0.1 -P {WODENBASE_MYSQL_INTERNAL_PORT} -uroot{ssl_flag} -N -e 'SELECT 1' >/dev/null 2>&1"
        );

        let container_body = ContainerCreateBody {
            image: Some(parsed.docker_image.clone()),
            user: Some(WODENBASE_UID_GID.to_string()),
            env: Some(env_vars),
            labels: (!container_labels.is_empty()).then_some(container_labels),
            healthcheck: Some(HealthConfig {
                test: Some(vec!["CMD-SHELL".to_string(), healthcheck_cmd]),
                interval: Some(10_000_000_000),
                timeout: Some(5_000_000_000),
                retries: Some(10),
                start_period: Some(15_000_000_000),
                start_interval: None,
            }),
            host_config: Some(host_config),
            networking_config: Some(NetworkingConfig {
                endpoints_config: Some(endpoints),
            }),
            ..Default::default()
        };

        let create_opts = CreateContainerOptionsBuilder::default()
            .name(container_name)
            .build();
        self.docker
            .create_container(Some(create_opts), container_body)
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to create WodenBase container {container_name}: {e}"),
                )
            })?;
        Ok(())
    }

    async fn remove_container_only(&self, container_name: &str) {
        let _ = self
            .docker
            .remove_container(
                container_name,
                Some(
                    RemoveContainerOptionsBuilder::default()
                        .force(true)
                        .v(false)
                        .build(),
                ),
            )
            .await;
    }

    fn build_env_map(
        &self,
        host: String,
        port: String,
        rest_host: String,
        rest_port: String,
        parameters: &HashMap<String, String>,
    ) -> HashMap<String, String> {
        let database = parameters
            .get("database")
            .cloned()
            .unwrap_or_else(default_database);
        let username = parameters
            .get("username")
            .cloned()
            .unwrap_or_else(default_username);
        let password = parameters.get("password").cloned().unwrap_or_default();

        let encoded_user = urlencoding::encode(&username);
        let encoded_password = urlencoding::encode(&password);
        let encoded_db = urlencoding::encode(&database);
        let url = format!("mysql://{encoded_user}:{encoded_password}@{host}:{port}/{encoded_db}");

        let enable_rest = parameters
            .get("enable_rest")
            .is_some_and(|v| v.eq_ignore_ascii_case("true"));

        let mut env = HashMap::new();
        // Primary WodenBase variables.
        env.insert("DATABASE_URL".to_string(), url.clone());
        env.insert("WODENBASE_URL".to_string(), url.clone());
        env.insert("WODENBASE_HOST".to_string(), host.clone());
        env.insert("WODENBASE_PORT".to_string(), port.clone());
        env.insert("WODENBASE_USER".to_string(), username.clone());
        env.insert("WODENBASE_PASSWORD".to_string(), password.clone());
        env.insert("WODENBASE_DATABASE".to_string(), database.clone());
        // MySQL-driver compatibility aliases.
        env.insert("MYSQL_HOST".to_string(), host);
        env.insert("MYSQL_PORT".to_string(), port);
        env.insert("MYSQL_USER".to_string(), username);
        env.insert("MYSQL_PASSWORD".to_string(), password);
        env.insert("MYSQL_DATABASE".to_string(), database);
        env.insert("MYSQL_URL".to_string(), url);

        // REST credentials ONLY when enable_rest == true.
        // WODENBASE_MCP_API_KEY (read-only) and WB_REST_ENCRYPT_KEY (master
        // encryption key) are NEVER injected into application environments.
        if enable_rest {
            env.insert(
                "WODENBASE_REST_URL".to_string(),
                format!("https://{rest_host}:{rest_port}/api/v1/sql"),
            );
            if let Some(rest_key) = parameters
                .get("rest_api_key")
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                env.insert("WODENBASE_REST_API_KEY".to_string(), rest_key.to_string());
            }
        }
        env
    }
}

#[async_trait]
impl ExternalService for WodenbaseService {
    async fn init(&self, config: ServiceConfig) -> Result<HashMap<String, String>> {
        let mut parsed = self.parse_config(&config)?;
        self.ensure_rest_port(&mut parsed)?;
        {
            let mut guard = self.config.write().await;
            *guard = Some(parsed.clone());
        }

        let container_name = parsed
            .container_name
            .clone()
            .unwrap_or_else(|| self.container_name());

        self.ensure_network().await?;

        let mut filters = HashMap::new();
        filters.insert(
            "name".to_string(),
            vec![exact_container_name_filter(&container_name)],
        );
        let existing = self
            .docker
            .list_containers(Some(
                ListContainersOptionsBuilder::default()
                    .all(true)
                    .filters(&filters)
                    .build(),
            ))
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to list WodenBase containers: {e}"),
                )
            })?;

        let exists = exact_named_container(&existing, &container_name).is_some();
        let mut needs_create = !exists;
        let mut created_fresh_container = false;
        let mut recreate_backup_name: Option<String> = None;

        if exists && parsed.container_name.is_none() {
            let info = self
                .docker
                .inspect_container(&container_name, None::<InspectContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!(
                            "Failed to inspect existing WodenBase container {container_name}: {e}"
                        ),
                    )
                })?;
            if !Self::container_matches_desired(&info, &parsed) {
                info!(
                    service = %self.name,
                    container = %container_name,
                    "Recreating existing WodenBase container to match target image/TLS/REST/MCP state (with rename-before-replace rollback)"
                );
                crate::parameter_strategies::validate_managed_service_image(
                    "wodenbase",
                    &parsed.docker_image,
                )
                .map_err(|reason| EngineError::failed(&self.name, reason))?;
                if parsed.http_surface_enabled() && !parsed.desired_tls_enabled() {
                    return Err(EngineError::failed(
                        &self.name,
                        "WodenBase REST/MCP requires managed Server TLS; enable Server TLS before turning on enable_rest or enable_mcp",
                    ));
                }
                self.pull_image_if_needed(&parsed.docker_image).await?;
                let backup_name = format!(
                    "{container_name}-recreate-{}",
                    uuid::Uuid::new_v4().simple()
                );
                let _ = self.stop().await;
                self.docker
                    .rename_container(
                        &container_name,
                        RenameContainerOptions {
                            name: backup_name.clone(),
                        },
                    )
                    .await
                    .map_err(|e| {
                        EngineError::failed(
                            &self.name,
                            format!(
                                "Failed to rename outdated WodenBase container {container_name} to {backup_name}: {e}"
                            ),
                        )
                    })?;
                recreate_backup_name = Some(backup_name);
                needs_create = true;
            }
        }

        let bootstrap_result = async {
            if needs_create {
                crate::parameter_strategies::validate_managed_service_image(
                    "wodenbase",
                    &parsed.docker_image,
                )
                .map_err(|reason| EngineError::failed(&self.name, reason))?;
                self.pull_image_if_needed(&parsed.docker_image).await?;
                self.create_wodenbase_container(&parsed, &container_name)
                    .await?;
                created_fresh_container = true;
            }
            self.start().await?;
            let use_ssl = parsed.desired_tls_enabled();
            wait_for_wodenbase_sql(
                self.docker.as_ref(),
                &self.name,
                &container_name,
                &parsed.root_password,
                use_ssl,
                BOOTSTRAP_READY_TIMEOUT,
            )
            .await?;
            converge_wodenbase_accounts_and_keys(
                self.docker.as_ref(),
                &self.name,
                &container_name,
                &parsed.root_password,
                &parsed.database,
                &parsed.username,
                &parsed.password,
                parsed.enable_rest,
                parsed.enable_mcp,
                use_ssl,
            )
            .await
        }
        .await;

        let (rest_api_key, mcp_api_key) = match bootstrap_result {
            Ok(keys) => {
                if let Some(prev_name) = recreate_backup_name {
                    self.remove_container_only(&prev_name).await;
                }
                keys
            }
            Err(err) => {
                // Only clean up a freshly created container; never delete
                // existing data/backup volumes or imported containers.
                if created_fresh_container && parsed.container_name.is_none() {
                    self.remove_container_only(&container_name).await;
                }
                if let Some(prev_name) = recreate_backup_name {
                    if let Err(rename_err) = self
                        .docker
                        .rename_container(
                            &prev_name,
                            RenameContainerOptions {
                                name: container_name.clone(),
                            },
                        )
                        .await
                    {
                        warn!(
                            service = %self.name,
                            backup = %prev_name,
                            container = %container_name,
                            error = %rename_err,
                            "Rollback failed to rename previous WodenBase container back after drift recreate failure"
                        );
                    } else if let Err(start_err) = self
                        .docker
                        .start_container(&container_name, None::<StartContainerOptions>)
                        .await
                    {
                        warn!(
                            service = %self.name,
                            container = %container_name,
                            error = %start_err,
                            "Rollback restored previous WodenBase container name but failed to restart it"
                        );
                    }
                }
                return Err(err);
            }
        };

        let mut inferred = HashMap::new();
        inferred.insert("host".to_string(), parsed.host);
        inferred.insert("port".to_string(), parsed.port);
        if let Some(rp) = parsed.rest_port {
            inferred.insert("rest_port".to_string(), rp);
        }
        inferred.insert("database".to_string(), parsed.database);
        inferred.insert("username".to_string(), parsed.username);
        inferred.insert("password".to_string(), parsed.password);
        inferred.insert("root_password".to_string(), parsed.root_password);
        inferred.insert("rest_encrypt_key".to_string(), parsed.rest_encrypt_key);
        inferred.insert("docker_image".to_string(), parsed.docker_image);
        if let Some(key) = rest_api_key {
            inferred.insert("rest_api_key".to_string(), key);
        }
        if let Some(key) = mcp_api_key {
            inferred.insert("mcp_api_key".to_string(), key);
        }
        Ok(inferred)
    }

    async fn health_check(&self) -> Result<bool> {
        let container_name = self.container_name();
        match self
            .docker
            .inspect_container(&container_name, None::<InspectContainerOptions>)
            .await
        {
            Ok(info) => Ok(info.state.and_then(|s| s.running).unwrap_or(false)),
            Err(err) if is_container_not_found(&err) => Ok(false),
            Err(err) => Err(EngineError::failed(
                &self.name,
                format!("Failed to inspect WodenBase container {container_name}: {err}"),
            )),
        }
    }

    async fn health_probe(&self, service_config: ServiceConfig) -> Result<HealthProbeResult> {
        let start = Instant::now();
        let host = service_config
            .parameters
            .get("host")
            .and_then(|v| v.as_str())
            .unwrap_or("127.0.0.1");
        let port = service_config
            .parameters
            .get("port")
            .and_then(|v| v.as_str())
            .unwrap_or(WODENBASE_MYSQL_INTERNAL_PORT);
        let addr = format!("{host}:{port}");

        match tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(&addr)).await {
            Ok(Ok(_)) => Ok(HealthProbeResult::operational(Some(
                start.elapsed().as_millis() as i32,
            ))),
            Ok(Err(_)) => Ok(HealthProbeResult::down(
                "Unable to connect to WodenBase MySQL TCP endpoint",
            )),
            Err(_) => Ok(HealthProbeResult::down(
                "WodenBase health probe timed out after 5s",
            )),
        }
    }

    fn get_type(&self) -> ServiceType {
        ServiceType::Wodenbase
    }

    fn get_name(&self) -> String {
        self.name.clone()
    }

    fn get_connection_info(&self) -> Result<String> {
        Ok(format!(
            "mysql://{}:{}",
            self.container_name(),
            WODENBASE_MYSQL_INTERNAL_PORT
        ))
    }

    async fn cleanup(&self) -> Result<()> {
        self.stop().await
    }

    fn get_parameter_schema(&self) -> Option<serde_json::Value> {
        Self::parameter_schema()
    }

    async fn start(&self) -> Result<()> {
        let container_name = self.container_name();
        self.docker
            .start_container(&container_name, None::<StartContainerOptions>)
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to start WodenBase container {container_name}: {e}"),
                )
            })?;
        Ok(())
    }

    async fn stop(&self) -> Result<()> {
        let container_name = self.container_name();
        match self
            .docker
            .stop_container(
                &container_name,
                Some(StopContainerOptionsBuilder::default().t(15).build()),
            )
            .await
        {
            Ok(()) => Ok(()),
            Err(err) if is_container_not_found(&err) => Ok(()),
            Err(err) if err.to_string().contains("304") => Ok(()),
            Err(err) => Err(EngineError::failed(
                &self.name,
                format!("Failed to stop WodenBase container {container_name}: {err}"),
            )),
        }
    }

    async fn remove(&self) -> Result<()> {
        let container_name = self.container_name();
        let _ = self.stop().await;
        match self
            .docker
            .remove_container(
                &container_name,
                Some(
                    RemoveContainerOptionsBuilder::default()
                        .force(true)
                        .v(true)
                        .build(),
                ),
            )
            .await
        {
            Ok(()) => {}
            Err(err) if is_container_not_found(&err) => {}
            Err(err) => {
                return Err(EngineError::failed(
                    &self.name,
                    format!("Failed to remove WodenBase container {container_name}: {err}"),
                ));
            }
        }
        for volume in [
            self.data_volume_name(),
            self.backup_volume_name(),
            self.tls_volume_name(),
        ] {
            if let Err(err) = self
                .docker
                .remove_volume(
                    &volume,
                    Some(RemoveVolumeOptionsBuilder::default().force(true).build()),
                )
                .await
            {
                warn!(
                    service = %self.name,
                    volume = %volume,
                    error = %err,
                    "Failed to remove WodenBase volume"
                );
            }
        }
        Ok(())
    }

    fn docker_resource_names(&self) -> Option<DockerResourceNames> {
        Some(DockerResourceNames {
            containers: vec![self.container_name()],
            volumes: vec![
                self.data_volume_name(),
                self.backup_volume_name(),
                self.tls_volume_name(),
            ],
        })
    }

    fn get_environment_variables(
        &self,
        parameters: &HashMap<String, String>,
    ) -> Result<HashMap<String, String>> {
        let host = parameters
            .get("host")
            .cloned()
            .filter(|h| !h.trim().is_empty())
            .map(|h| if h == "localhost" { "127.0.0.1".to_string() } else { h })
            .unwrap_or_else(|| "127.0.0.1".to_string());
        let port = parameters
            .get("port")
            .cloned()
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| WODENBASE_MYSQL_INTERNAL_PORT.to_string());
        let rest_port = parameters
            .get("rest_port")
            .cloned()
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| WODENBASE_REST_INTERNAL_PORT.to_string());
        Ok(self.build_env_map(host.clone(), port, host, rest_port, parameters))
    }

    fn get_docker_environment_variables(
        &self,
        parameters: &HashMap<String, String>,
    ) -> Result<HashMap<String, String>> {
        let host = parameters
            .get("container_name")
            .filter(|v| !v.trim().is_empty())
            .cloned()
            .unwrap_or_else(|| self.container_name());
        Ok(self.build_env_map(
            host.clone(),
            WODENBASE_MYSQL_INTERNAL_PORT.to_string(),
            host,
            WODENBASE_REST_INTERNAL_PORT.to_string(),
            parameters,
        ))
    }

    fn get_runtime_env_definitions(&self) -> Vec<RuntimeEnvVar> {
        vec![
            RuntimeEnvVar {
                name: "DATABASE_URL".to_string(),
                description: "WodenBase MySQL-protocol connection URL".to_string(),
                example: "mysql://app:password@wodenbase-main:8738/app".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "WODENBASE_URL".to_string(),
                description: "WodenBase connection URL alias".to_string(),
                example: "mysql://app:password@wodenbase-main:8738/app".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "WODENBASE_HOST".to_string(),
                description: "WodenBase hostname".to_string(),
                example: "wodenbase-main".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "WODENBASE_PORT".to_string(),
                description: "WodenBase MySQL-protocol port".to_string(),
                example: "8738".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "WODENBASE_USER".to_string(),
                description: "WodenBase application username".to_string(),
                example: "app".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "WODENBASE_PASSWORD".to_string(),
                description: "WodenBase application password".to_string(),
                example: "secret".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "WODENBASE_DATABASE".to_string(),
                description: "WodenBase default database name".to_string(),
                example: "app".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "WODENBASE_REST_URL".to_string(),
                description: "WodenBase HTTPS REST SQL endpoint URL (when enable_rest is true)"
                    .to_string(),
                example: "https://wodenbase-main:8739/api/v1/sql".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "WODENBASE_REST_API_KEY".to_string(),
                description: "WodenBase REST API key for the application account (when enable_rest is true)"
                    .to_string(),
                example: "wb_ak_...".to_string(),
                sensitive: true,
            },
        ]
    }

    fn get_local_address(&self, service_config: ServiceConfig) -> Result<String> {
        let host = service_config
            .parameters
            .get("host")
            .and_then(|v| v.as_str())
            .unwrap_or("127.0.0.1");
        let port = service_config
            .parameters
            .get("port")
            .and_then(|v| v.as_str())
            .unwrap_or(WODENBASE_MYSQL_INTERNAL_PORT);
        Ok(format!("{host}:{port}"))
    }

    fn get_effective_address(&self, service_config: ServiceConfig) -> Result<(String, String)> {
        let host = service_config
            .parameters
            .get("container_name")
            .and_then(|v| v.as_str())
            .filter(|v| !v.trim().is_empty())
            .map(ToString::to_string)
            .unwrap_or_else(|| self.container_name());
        Ok((host, WODENBASE_MYSQL_INTERNAL_PORT.to_string()))
    }

    fn get_docker_container_name(&self) -> String {
        self.container_name()
    }

    fn get_docker_internal_port(&self) -> String {
        WODENBASE_MYSQL_INTERNAL_PORT.to_string()
    }

    async fn upgrade(&self, _old_config: ServiceConfig, new_config: ServiceConfig) -> Result<()> {
        let mut parsed = self.parse_config(&new_config)?;
        self.ensure_rest_port(&mut parsed)?;
        crate::parameter_strategies::validate_managed_service_image(
            "wodenbase",
            &parsed.docker_image,
        )
        .map_err(|reason| EngineError::invalid_input(&self.name, reason))?;
        if parsed.http_surface_enabled() && !parsed.desired_tls_enabled() {
            return Err(EngineError::failed(
                &self.name,
                "WodenBase REST/MCP requires managed Server TLS; enable Server TLS before upgrading with enable_rest or enable_mcp",
            ));
        }

        // Validate network and pull target image BEFORE touching the running container.
        self.ensure_network().await?;
        self.pull_image_if_needed(&parsed.docker_image).await?;

        let container_name = parsed
            .container_name
            .clone()
            .unwrap_or_else(|| self.container_name());
        let backup_name = format!(
            "{container_name}-upgrade-prev-{}",
            uuid::Uuid::new_v4().simple()
        );
        let mut renamed = false;

        let existing = self
            .docker
            .inspect_container(&container_name, None::<InspectContainerOptions>)
            .await;
        if existing.is_ok() {
            let _ = self.stop().await;
            self.docker
                .rename_container(
                    &container_name,
                    RenameContainerOptions {
                        name: backup_name.clone(),
                    },
                )
                .await
                .map_err(|err| {
                    EngineError::failed(
                        &self.name,
                        format!(
                            "Failed to rename old WodenBase container '{container_name}' to '{backup_name}' during upgrade: {err}"
                        ),
                    )
                })?;
            renamed = true;
        }

        let upgrade_result = async {
            self.create_wodenbase_container(&parsed, &container_name)
                .await?;
            self.docker
                .start_container(&container_name, None::<StartContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!(
                            "Failed to start upgraded WodenBase container {container_name}: {e}"
                        ),
                    )
                })?;
            wait_for_wodenbase_sql(
                self.docker.as_ref(),
                &self.name,
                &container_name,
                &parsed.root_password,
                parsed.desired_tls_enabled(),
                BOOTSTRAP_READY_TIMEOUT,
            )
            .await?;
            Ok::<(), EngineError>(())
        }
        .await;

        match upgrade_result {
            Ok(()) => {
                {
                    let mut guard = self.config.write().await;
                    *guard = Some(parsed);
                }
                if renamed {
                    self.remove_container_only(&backup_name).await;
                }
                Ok(())
            }
            Err(upgrade_err) => {
                self.remove_container_only(&container_name).await;
                if renamed {
                    if let Err(rename_err) = self
                        .docker
                        .rename_container(
                            &backup_name,
                            RenameContainerOptions {
                                name: container_name.clone(),
                            },
                        )
                        .await
                    {
                        warn!(
                            service = %self.name,
                            backup = %backup_name,
                            container = %container_name,
                            error = %rename_err,
                            "Rollback failed to rename backup WodenBase container back"
                        );
                    } else if let Err(start_err) = self
                        .docker
                        .start_container(&container_name, None::<StartContainerOptions>)
                        .await
                    {
                        warn!(
                            service = %self.name,
                            container = %container_name,
                            error = %start_err,
                            "Rollback restored container name but failed to restart previous WodenBase container"
                        );
                    }
                }
                Err(upgrade_err)
            }
        }
    }

    fn defers_target_writes(&self, _backup_location: &str) -> bool {
        true
    }

    async fn restore_capabilities(
        &self,
        _service_config: ServiceConfig,
    ) -> Result<RestoreCapabilities> {
        Ok(RestoreCapabilities {
            restore_in_place: true,
            restore_to_new_service: false,
            pitr: false,
            earliest_pitr_time: None,
            latest_pitr_time: None,
        })
    }

    async fn restore_in_place(&self, ctx: RestoreContext<'_>) -> Result<()> {
        let parsed = self.parse_config(&ctx.source_config)?;
        if parsed
            .container_name
            .as_deref()
            .is_some_and(|n| !n.trim().is_empty())
            || ctx
                .source_service
                .container_name
                .as_deref()
                .is_some_and(|n| !n.trim().is_empty())
        {
            return Err(EngineError::invalid_input(
                &self.name,
                "WodenBase in-place restore is unsupported for imported containers",
            ));
        }
        let container_name = self.container_name();
        let data_volume = self.data_volume_name();
        let backup_volume = self.backup_volume_name();
        let cancel = CancellationToken::new();
        let finished = CancellationToken::new();
        let use_ssl = parsed.desired_tls_enabled()
            || container_env_has_wodenbase_tls(self.docker.as_ref(), &container_name).await;

        let restore_fut = async {
            let res = super::wodenbase_node::restore_backup(
                self.docker.as_ref(),
                super::wodenbase_node::WodenbaseRestore {
                    service_id: ctx.source_service.id,
                    service_name: &self.name,
                    container_name: &container_name,
                    data_volume: &data_volume,
                    backup_volume: &backup_volume,
                    image: &parsed.docker_image,
                    s3_client: ctx.s3_client,
                    bucket: &ctx.s3_credentials.bucket_name,
                    key: ctx.backup_location,
                    database: &parsed.database,
                    username: &parsed.username,
                    password: &parsed.password,
                    root_password: &parsed.root_password,
                    rest_encrypt_key: &parsed.rest_encrypt_key,
                    enable_rest: parsed.enable_rest,
                    enable_mcp: parsed.enable_mcp,
                    use_ssl,
                    cancel: &cancel,
                    gate: Some(ctx.gate),
                },
            )
            .await;
            finished.cancel();
            res
        };
        let gate_fut = async {
            loop {
                if ctx.gate.is_cancelled() {
                    cancel.cancel();
                    break;
                }
                tokio::select! {
                    _ = finished.cancelled() => break,
                    _ = tokio::time::sleep(Duration::from_millis(200)) => {}
                }
            }
        };
        let (result, ()) = tokio::join!(restore_fut, gate_fut);
        let outcome = result.map_err(|e| EngineError::failed(&self.name, e.to_string()))?;
        if outcome.rotated_root_password.is_some() {
            let rollback_note = match super::wodenbase_node::rollback_restore_orig(
                self.docker.as_ref(),
                ctx.source_service.id,
                &container_name,
                &parsed.docker_image,
                &data_volume,
                &backup_volume,
                &outcome.orig_dir,
            )
            .await
            {
                Ok(()) => " (original data volume restored and previous container restarted)".to_string(),
                Err(rb_err) => format!(" (automatic rollback of '{}' also failed: {rb_err})", outcome.orig_dir),
            };
            return Err(EngineError::failed(
                &self.name,
                format!(
                    "WodenBase root password would rotate during restore, but this caller cannot persist encrypted credentials; invoke restore through BackupRestoreService{rollback_note}"
                ),
            ));
        }
        super::wodenbase_node::cleanup_restore_orig(
            self.docker.as_ref(),
            ctx.source_service.id,
            &parsed.docker_image,
            &data_volume,
            &backup_volume,
            &outcome.orig_dir,
        )
        .await;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_docker() -> Arc<Docker> {
        Arc::new(
            Docker::connect_with_local_defaults().unwrap_or_else(|_| {
                Docker::connect_with_http_defaults().expect("http docker client")
            }),
        )
    }

    #[test]
    fn rest_encrypt_key_generation_and_validation() {
        let key = generate_rest_encrypt_key();
        assert_eq!(key.len(), 68);
        assert!(key.starts_with("hex:"));
        assert!(validate_rest_encrypt_key(&key).is_ok());

        for bad in [
            "",
            &key[4..], // missing hex: prefix
            &key.to_ascii_uppercase(),
            "hex:abcd",
            "hex:zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",
        ] {
            assert!(validate_rest_encrypt_key(bad).is_err(), "must reject {bad:?}");
        }
    }

    #[test]
    fn runtime_tuning_enforces_memory_ordering_and_cpu_scaling() {
        let limits = ServiceResourceLimits {
            memory_mb: Some(1024),
            memory_swap_mb: None,
            nano_cpus: Some(3_500_000_000),
            cpu_shares: None,
            shm_size_mb: None,
        };
        let (workers, target, limit) =
            compute_wodenbase_runtime_tuning(Some(&limits), &BTreeMap::new()).unwrap();
        assert_eq!(workers, 4);
        assert_eq!(target, 256);
        assert_eq!(limit, 512);

        let small = ServiceResourceLimits {
            memory_mb: Some(192),
            memory_swap_mb: None,
            nano_cpus: Some(500_000_000),
            cpu_shares: None,
            shm_size_mb: None,
        };
        let (w_small, t_small, l_small) =
            compute_wodenbase_runtime_tuning(Some(&small), &BTreeMap::new()).unwrap();
        assert_eq!(w_small, 1);
        assert_eq!(t_small, 192);
        assert_eq!(l_small, 192);

        // Explicit target > limit rejected.
        let bad_order = BTreeMap::from([
            ("WB_MEMORY_TARGET".to_string(), "400".to_string()),
            ("WB_MEMORY_LIMIT".to_string(), "300".to_string()),
        ]);
        assert!(compute_wodenbase_runtime_tuning(Some(&limits), &bad_order).is_err());

        // Explicit limit > container memory_mb rejected.
        let bad_cap = BTreeMap::from([
            ("WB_MEMORY_TARGET".to_string(), "256".to_string()),
            ("WB_MEMORY_LIMIT".to_string(), "2048".to_string()),
        ]);
        assert!(compute_wodenbase_runtime_tuning(Some(&limits), &bad_cap).is_err());
    }

    #[test]
    fn parse_api_key_row_checks_status_and_extracts_key() {
        let valid = "id123\twebcasa-rest\t'app'@'%'\t2026-12-22\tNULL\tactive\twb_ak_test_value_0123456789\n";
        assert_eq!(
            parse_api_key_row(valid).unwrap(),
            "wb_ak_test_value_0123456789"
        );
        let with_header = format!("key_id\tname\towner\tcreated_at\texpires_at\tstatus\tapi_key\n{valid}");
        assert_eq!(
            parse_api_key_row(&with_header).unwrap(),
            "wb_ak_test_value_0123456789"
        );
        let revoked = "id123\twebcasa-rest\t'app'@'%'\t2026-12-22\tNULL\trevoked\twb_ak_dead\n";
        assert!(parse_api_key_row(revoked).is_err());
        assert!(parse_api_key_row("only\tthree\tcols\n").is_err());
    }

    #[test]
    fn env_vars_dual_addresses_and_strict_mcp_rest_key_isolation() {
        let svc = WodenbaseService::new("orders".to_string(), test_docker());
        let master_key = generate_rest_encrypt_key();
        let params = HashMap::from([
            ("host".to_string(), "localhost".to_string()),
            ("port".to_string(), "8738".to_string()),
            ("rest_port".to_string(), "8739".to_string()),
            ("database".to_string(), "shop".to_string()),
            ("username".to_string(), "app".to_string()),
            ("password".to_string(), "p@ss/word".to_string()),
            ("root_password".to_string(), "root-secret".to_string()),
            ("rest_encrypt_key".to_string(), master_key.clone()),
            ("rest_api_key".to_string(), "wb_ak_rest_only".to_string()),
            ("mcp_api_key".to_string(), "wb_ak_mcp_readonly_secret".to_string()),
            ("enable_rest".to_string(), "true".to_string()),
            ("enable_mcp".to_string(), "true".to_string()),
        ]);

        let host_env = svc.get_environment_variables(&params).unwrap();
        assert_eq!(
            host_env.get("WODENBASE_HOST").map(String::as_str),
            Some("127.0.0.1")
        );
        assert_eq!(
            host_env.get("WODENBASE_REST_URL").map(String::as_str),
            Some("https://127.0.0.1:8739/api/v1/sql")
        );
        assert_eq!(
            host_env.get("WODENBASE_REST_API_KEY").map(String::as_str),
            Some("wb_ak_rest_only")
        );
        assert_eq!(
            host_env.get("WODENBASE_URL").map(String::as_str),
            Some("mysql://app:p%40ss%2Fword@127.0.0.1:8738/shop")
        );
        assert_eq!(host_env.get("DATABASE_URL"), host_env.get("WODENBASE_URL"));
        assert_eq!(host_env.get("MYSQL_URL"), host_env.get("WODENBASE_URL"));
        // Strict isolation: MCP key and master encryption key must never appear.
        assert!(!host_env.contains_key("WODENBASE_MCP_API_KEY"));
        assert!(!host_env.contains_key("WB_REST_ENCRYPT_KEY"));
        assert!(!host_env.contains_key("rest_encrypt_key"));
        assert!(host_env
            .values()
            .all(|v| !v.contains("wb_ak_mcp_readonly_secret") && !v.contains(&master_key)));

        let docker_env = svc.get_docker_environment_variables(&params).unwrap();
        assert_eq!(
            docker_env.get("WODENBASE_HOST").map(String::as_str),
            Some("wodenbase-orders")
        );
        assert_eq!(
            docker_env.get("WODENBASE_PORT").map(String::as_str),
            Some("8738")
        );
        assert_eq!(
            docker_env.get("WODENBASE_REST_URL").map(String::as_str),
            Some("https://wodenbase-orders:8739/api/v1/sql")
        );
        assert_eq!(
            docker_env.get("WODENBASE_REST_API_KEY").map(String::as_str),
            Some("wb_ak_rest_only")
        );
        assert!(!docker_env.contains_key("WODENBASE_MCP_API_KEY"));
        assert!(!docker_env.contains_key("WB_REST_ENCRYPT_KEY"));
        assert!(docker_env
            .values()
            .all(|v| !v.contains("wb_ak_mcp_readonly_secret") && !v.contains(&master_key)));

        // When enable_rest is false, neither REST URL nor key is emitted.
        let mut no_rest = params.clone();
        no_rest.insert("enable_rest".to_string(), "false".to_string());
        let no_rest_env = svc.get_docker_environment_variables(&no_rest).unwrap();
        assert!(!no_rest_env.contains_key("WODENBASE_REST_URL"));
        assert!(!no_rest_env.contains_key("WODENBASE_REST_API_KEY"));
        assert!(!no_rest_env.contains_key("WODENBASE_MCP_API_KEY"));
    }

    #[test]
    fn docker_resource_names_include_all_three_volumes() {
        let svc = WodenbaseService::new("orders".to_string(), test_docker());
        let resources = svc.docker_resource_names().expect("resource names");
        assert_eq!(resources.containers, vec!["wodenbase-orders"]);
        assert_eq!(
            resources.volumes,
            vec![
                "wodenbase_data_orders",
                "wodenbase_backup_orders",
                "wodenbase_tls_orders",
            ]
        );
    }

    #[test]
    fn container_env_omits_rest_listener_vars_when_disabled_and_sets_guardrails_when_enabled() {
        let master = generate_rest_encrypt_key();
        let make_cfg = |enable_rest: bool, enable_mcp: bool, mode: ServerTlsMode| WodenbaseConfig {
            host: "localhost".to_string(),
            port: "8738".to_string(),
            rest_port: (enable_rest || enable_mcp).then(|| "8739".to_string()),
            database: "app".to_string(),
            username: "app".to_string(),
            password: "pw".to_string(),
            root_password: "root".to_string(),
            rest_encrypt_key: master.clone(),
            enable_rest,
            enable_mcp,
            docker_image: DEFAULT_WODENBASE_IMAGE.to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::new(),
            server_tls_mode: Some(mode),
            server_tls_material: Some(ServerTlsMaterial {
                cert_pem: "cert".to_string(),
                key_pem: "key".to_string(),
                fingerprint_sha256: "fp1".to_string(),
            }),
        };

        let off_env =
            build_wodenbase_container_env(&make_cfg(false, false, ServerTlsMode::Available), "s")
                .unwrap();
        assert!(off_env.contains(&"WB_REST_ENABLED=OFF".to_string()));
        assert!(off_env.contains(&"WB_MCP_ENABLED=OFF".to_string()));
        assert!(off_env.contains(&"WB_HTTP_ENABLED=OFF".to_string()));
        assert!(off_env.contains(&"WB_SSL_MODE=on".to_string()));
        assert!(off_env.contains(&"WB_SSL_CERT=/etc/wodenbase/tls/current/server.crt".to_string()));
        assert!(off_env.contains(&"WB_SSL_KEY=/etc/wodenbase/tls/current/server.key".to_string()));
        assert!(off_env.iter().all(|e| !e.starts_with("WB_SSL_CA=")));
        assert!(off_env.iter().all(|e| !e.starts_with("WB_REST_PORT=")));
        assert!(off_env
            .iter()
            .all(|e| !e.starts_with("WB_REQUIRE_SECURE_TRANSPORT=")));

        let on_env =
            build_wodenbase_container_env(&make_cfg(true, true, ServerTlsMode::Required), "s")
                .unwrap();
        assert!(on_env.contains(&"WB_REST_ENABLED=ON".to_string()));
        assert!(on_env.contains(&"WB_MCP_ENABLED=ON".to_string()));
        assert!(on_env.contains(&"WB_HTTP_ENABLED=OFF".to_string()));
        assert!(on_env.contains(&"WB_REST_HOST=0.0.0.0".to_string()));
        assert!(on_env.contains(&"WB_REST_PORT=8739".to_string()));
        assert!(on_env.contains(&"WB_REST_TLS_MODE=required".to_string()));
        assert!(on_env.contains(&"WB_MCP_MAX_RESULT_ROWS=200".to_string()));
        assert!(on_env.contains(&"WB_MCP_MAX_RESULT_BYTES=262144".to_string()));
        assert!(on_env.contains(&"WB_MCP_MAX_INFLIGHT=4".to_string()));
        assert!(on_env.contains(&"WB_REST_MAX_JSON_RESPONSE_BYTES=1048576".to_string()));
        assert!(on_env.contains(&"WB_REST_MEMORY_LIMIT_MB=64".to_string()));
        assert!(on_env.contains(&"WB_REST_DEFAULT_TIMEOUT_MS=10000".to_string()));
        assert!(on_env.contains(&"WB_REST_MAX_TIMEOUT_MS=30000".to_string()));
        assert!(on_env.contains(&"WB_REST_MAX_INFLIGHT=16".to_string()));
        assert!(on_env.contains(&"WB_REQUIRE_SECURE_TRANSPORT=ON".to_string()));
    }

    #[test]
    fn container_matches_desired_detects_tls_rest_and_port_drift() {
        use bollard::models::{ContainerConfig, ContainerInspectResponse, MountPoint};

        let master = generate_rest_encrypt_key();
        let cfg = WodenbaseConfig {
            host: "localhost".to_string(),
            port: "8738".to_string(),
            rest_port: Some("8740".to_string()),
            database: "app".to_string(),
            username: "app".to_string(),
            password: "pw".to_string(),
            root_password: "root".to_string(),
            rest_encrypt_key: master,
            enable_rest: true,
            enable_mcp: false,
            docker_image: DEFAULT_WODENBASE_IMAGE.to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::new(),
            server_tls_mode: Some(ServerTlsMode::Available),
            server_tls_material: Some(ServerTlsMaterial {
                cert_pem: "cert".to_string(),
                key_pem: "key".to_string(),
                fingerprint_sha256: "fp-match".to_string(),
            }),
        };

        let env = build_wodenbase_container_env(&cfg, "s").unwrap();
        let info = ContainerInspectResponse {
            config: Some(ContainerConfig {
                image: Some(DEFAULT_WODENBASE_IMAGE.to_string()),
                env: Some(env),
                labels: Some(HashMap::from([(
                    SERVER_TLS_FINGERPRINT_LABEL.to_string(),
                    "fp-match".to_string(),
                )])),
                ..Default::default()
            }),
            host_config: Some(HostConfig {
                port_bindings: Some(HashMap::from([
                    (
                        "8738/tcp".to_string(),
                        Some(vec![PortBinding {
                            host_ip: Some("127.0.0.1".to_string()),
                            host_port: Some("8738".to_string()),
                        }]),
                    ),
                    (
                        "8739/tcp".to_string(),
                        Some(vec![PortBinding {
                            host_ip: Some("127.0.0.1".to_string()),
                            host_port: Some("8740".to_string()),
                        }]),
                    ),
                ])),
                ..Default::default()
            }),
            mounts: Some(vec![MountPoint {
                destination: Some(WODENBASE_TLS_MOUNT_TARGET.to_string()),
                ..Default::default()
            }]),
            ..Default::default()
        };

        assert!(WodenbaseService::container_matches_desired(&info, &cfg));

        let mut drifted_mcp = cfg.clone();
        drifted_mcp.enable_mcp = true;
        assert!(!WodenbaseService::container_matches_desired(
            &info,
            &drifted_mcp
        ));

        let mut drifted_tls = cfg.clone();
        drifted_tls.server_tls_mode = Some(ServerTlsMode::Required);
        assert!(!WodenbaseService::container_matches_desired(
            &info,
            &drifted_tls
        ));

        let mut drifted_port = cfg.clone();
        drifted_port.rest_port = Some("8741".to_string());
        assert!(!WodenbaseService::container_matches_desired(
            &info,
            &drifted_port
        ));

        // 0.0.0.0 exposure or multiple bindings on 8738/tcp must be flagged as drift.
        let mut exposed_info = info.clone();
        exposed_info
            .host_config
            .as_mut()
            .unwrap()
            .port_bindings
            .as_mut()
            .unwrap()
            .insert(
                "8738/tcp".to_string(),
                Some(vec![PortBinding {
                    host_ip: Some("0.0.0.0".to_string()),
                    host_port: Some("8738".to_string()),
                }]),
            );
        assert!(!WodenbaseService::container_matches_desired(
            &exposed_info,
            &cfg
        ));

        let mut multi_bind_info = info.clone();
        multi_bind_info
            .host_config
            .as_mut()
            .unwrap()
            .port_bindings
            .as_mut()
            .unwrap()
            .insert(
                "8738/tcp".to_string(),
                Some(vec![
                    PortBinding {
                        host_ip: Some("127.0.0.1".to_string()),
                        host_port: Some("8738".to_string()),
                    },
                    PortBinding {
                        host_ip: Some("::1".to_string()),
                        host_port: Some("8738".to_string()),
                    },
                ]),
            );
        assert!(!WodenbaseService::container_matches_desired(
            &multi_bind_info,
            &cfg
        ));

        // Root password env drift (e.g. after offline reset) must trigger sync.
        let mut drifted_pw = cfg.clone();
        drifted_pw.root_password = "rotated-root-password".to_string();
        assert!(!WodenbaseService::container_matches_desired(
            &info,
            &drifted_pw
        ));

        // Lowercase + whitespace tuning override normalizes identically to live env.
        let mut case_cfg = cfg.clone();
        case_cfg.env = BTreeMap::from([("wb_memory_target".to_string(), " 256 ".to_string())]);
        let mut case_info = info.clone();
        case_info
            .config
            .as_mut()
            .unwrap()
            .labels
            .as_mut()
            .unwrap()
            .extend([crate::env_overrides::container_label(
                &normalize_wodenbase_env_overrides(case_cfg.env.clone()),
            )]);
        assert!(WodenbaseService::container_matches_desired(
            &case_info, &case_cfg
        ));

        // Legacy containers missing WB_HTTP_ENABLED or setting it to ON must drift.
        let mut missing_http_info = info.clone();
        missing_http_info
            .config
            .as_mut()
            .unwrap()
            .env
            .as_mut()
            .unwrap()
            .retain(|entry| !entry.starts_with("WB_HTTP_ENABLED="));
        assert!(!WodenbaseService::container_matches_desired(
            &missing_http_info,
            &cfg
        ));

        let mut http_on_info = missing_http_info;
        http_on_info
            .config
            .as_mut()
            .unwrap()
            .env
            .as_mut()
            .unwrap()
            .push("WB_HTTP_ENABLED=ON".to_string());
        assert!(!WodenbaseService::container_matches_desired(
            &http_on_info,
            &cfg
        ));
    }

    #[test]
    fn drop_api_key_sql_escapes_literals_and_detects_1105_missing_error() {
        assert_eq!(
            build_drop_api_key_sql(WODENBASE_REST_KEY_NAME, "app"),
            "DROP API KEY 'webcasa-rest' FOR 'app'@'%';\n"
        );
        assert_eq!(
            build_drop_api_key_sql("key'with\\chars", "user'name"),
            "DROP API KEY 'key''with\\\\chars' FOR 'user''name'@'%';\n"
        );
        assert!(is_api_key_missing_error(
            "ERROR 1105 (HY000): API key does not exist"
        ));
        assert!(is_api_key_missing_error(
            "ERROR 1105: unknown api key 'webcasa-rest'"
        ));
        assert!(!is_api_key_missing_error(
            "ERROR 1105 (HY000): API key store locked"
        ));
        assert!(!is_api_key_missing_error(
            "ERROR 1045 (28000): Access denied for user 'root'@'localhost'"
        ));
        assert!(!is_api_key_missing_error(
            "ERROR 1064 (42000): You have an error in your SQL syntax"
        ));
    }

    #[test]
    fn wodenbase_auth_plugin_metrics_password_and_init_sql() {
        let master = generate_rest_encrypt_key();
        let cfg = WodenbaseConfig {
            host: "localhost".to_string(),
            port: "8738".to_string(),
            rest_port: None,
            database: "app".to_string(),
            username: "app".to_string(),
            password: "pw".to_string(),
            root_password: "root".to_string(),
            rest_encrypt_key: master,
            enable_rest: false,
            enable_mcp: false,
            docker_image: DEFAULT_WODENBASE_IMAGE.to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::from([(
                "WB_DEFAULT_AUTH_PLUGIN".to_string(),
                "caching_sha2_password".to_string(),
            )]),
            server_tls_mode: None,
            server_tls_material: None,
        };
        let env = build_wodenbase_container_env(&cfg, "orders").unwrap();
        assert_eq!(
            find_env_value(&env, "WB_DEFAULT_AUTH_PLUGIN"),
            Some("mysql_native_password")
        );
        assert!(env.iter().all(|e| !e.contains("caching_sha2_password")));

        // Verify drift detection flags missing/wrong WB_DEFAULT_AUTH_PLUGIN.
        let mut info = bollard::models::ContainerInspectResponse {
            config: Some(bollard::models::ContainerConfig {
                image: Some(DEFAULT_WODENBASE_IMAGE.to_string()),
                env: Some(vec![
                    "WB_ROOT_PASSWORD=root".to_string(),
                    "WB_REST_ENABLED=OFF".to_string(),
                    "WB_MCP_ENABLED=OFF".to_string(),
                    "WB_HTTP_ENABLED=OFF".to_string(),
                ]),
                ..Default::default()
            }),
            host_config: Some(HostConfig {
                port_bindings: Some(HashMap::from([(
                    "8738/tcp".to_string(),
                    Some(vec![PortBinding {
                        host_ip: Some("127.0.0.1".to_string()),
                        host_port: Some("8738".to_string()),
                    }]),
                )])),
                ..Default::default()
            }),
            ..Default::default()
        };
        let mut clean_cfg = cfg.clone();
        clean_cfg.env.clear();
        assert!(!WodenbaseService::container_matches_desired(
            &info, &clean_cfg
        ));
        info.config
            .as_mut()
            .unwrap()
            .env
            .as_mut()
            .unwrap()
            .push("WB_DEFAULT_AUTH_PLUGIN=mysql_native_password".to_string());
        assert!(WodenbaseService::container_matches_desired(
            &info, &clean_cfg
        ));

        // Verify exact SHA-256 derivation formula for wc_metrics.
        let mut expected = Sha256::new();
        expected.update(b"webcasa-wodenbase-metrics-v1:orders:root-pw");
        let expected_hex = hex::encode(&expected.finalize()[..16]);
        assert_eq!(
            derive_wodenbase_metrics_password("orders", "root-pw"),
            expected_hex
        );

        let sql = build_wodenbase_init_sql("shop", "app", "app-pw", "mcp-pw", "metrics-pw");
        assert!(sql.contains(
            "CREATE USER IF NOT EXISTS 'app'@'%' IDENTIFIED WITH mysql_native_password BY 'app-pw';"
        ));
        assert!(sql.contains(
            "ALTER USER 'app'@'%' IDENTIFIED WITH mysql_native_password BY 'app-pw';"
        ));
        assert!(sql.contains(
            "CREATE USER IF NOT EXISTS 'wc_mcp'@'%' IDENTIFIED WITH mysql_native_password BY 'mcp-pw';"
        ));
        assert!(sql.contains(
            "ALTER USER 'wc_mcp'@'%' IDENTIFIED WITH mysql_native_password BY 'mcp-pw';"
        ));
        assert!(sql.contains(
            "CREATE USER IF NOT EXISTS 'wc_metrics'@'%' IDENTIFIED WITH mysql_native_password BY 'metrics-pw';"
        ));
        assert!(sql.contains(
            "ALTER USER 'wc_metrics'@'%' IDENTIFIED WITH mysql_native_password BY 'metrics-pw';"
        ));
        assert!(sql.contains("REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'wc_metrics'@'%';"));
        assert!(sql.contains("GRANT PROCESS, SHOW DATABASES, SHOW VIEW ON *.* TO 'wc_metrics'@'%';"));
        assert!(!sql.contains("GRANT SELECT ON `shop`.* TO 'wc_metrics'"));

        // Verify defers_target_writes is true so restore stays cancellable before stop.
        let svc = WodenbaseService::new("orders".to_string(), test_docker());
        assert!(svc.defers_target_writes("external_services/wodenbase/orders/u/backup.wodenbase.bundle.gz"));
    }
}
