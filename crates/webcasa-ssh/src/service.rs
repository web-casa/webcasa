// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Business logic & Turso persistence for `webcasa-ssh`:
//! - Encrypted credential storage via `EncryptionService`
//! - Two-phase host-key pinning with `config_version` CAS updates
//! - Bounded read-only inspection & redacted failure tracking
//! - Encrypted high-risk action approval queue with single-statement CAS execution

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use chrono::{DateTime, Utc};
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, Statement, TransactionTrait};
use serde::{Deserialize, Serialize};
use webcasa_core::route_table::RouteTableRefresher;
use webcasa_core::EncryptionService;
use utoipa::ToSchema;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::client::{
    ProbedHostKey, RemoteCommandResult, RemoteDockerAction, ServerInspection, SshClientPool,
    SshCredentials,
};
use crate::deployer::SshContainerDeployer;
use crate::error::SshServerError;
use crate::policy::{
    is_host_key_deployable, resolve_ssh_target, resolve_ssh_targets, sha256_hex,
    validate_and_summarize_compose, validate_compose_root_dir, validate_container_ref,
    validate_fingerprint, validate_managed_slug, validate_published_bind_ip, validate_server_name,
    validate_username, SecretRedactor, DEFAULT_SSH_PORT,
};

const APPROVAL_TTL_MINUTES: i64 = 15;
const MAX_APPROVAL_ERROR_CHARS: usize = 1024;
const CONTAINER_LOGS_REDACTION_NOTICE: &str =
    "[container_logs output not persisted at rest; returned only in approval response]";
const PROBE_RATE_WINDOW: Duration = Duration::from_secs(60);
const PROBE_RATE_MAX_REQUESTS: usize = 20;
const DELETION_PREVIEW_LIMIT: usize = 50;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum SshAuthType {
    PrivateKey,
    Password,
}

impl SshAuthType {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::PrivateKey => "private_key",
            Self::Password => "password",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, SshServerError> {
        match raw {
            "private_key" => Ok(Self::PrivateKey),
            "password" => Ok(Self::Password),
            other => Err(SshServerError::Validation {
                field: "auth_type",
                reason: format!("Unsupported auth_type '{other}'; expected 'private_key' or 'password'"),
            }),
        }
    }
}

/// Public masked view of a managed SSH server (never exposes stored credentials).
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct SshServerView {
    pub id: i32,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub auth_type: SshAuthType,
    pub has_credential: bool,
    pub has_passphrase: bool,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub host_key_verified_at: Option<DateTime<Utc>>,
    pub config_version: i64,
    pub status: String,
    pub last_error: Option<String>,
    pub last_inspected_at: Option<DateTime<Utc>>,
    pub inspection: Option<ServerInspection>,
    pub tags: Vec<String>,
    pub published_bind_ip: Option<String>,
    pub allow_public_port_bind: bool,
    pub compose_root_dir: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Input for creating an SSH server record.
#[derive(Debug, Clone)]
pub struct CreateSshServerInput {
    pub name: String,
    pub host: String,
    pub port: Option<u16>,
    pub username: String,
    pub auth_type: SshAuthType,
    pub credential: Zeroizing<String>,
    pub passphrase: Option<Zeroizing<String>>,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub tags: Vec<String>,
    pub published_bind_ip: Option<String>,
    pub allow_public_port_bind: bool,
    pub compose_root_dir: Option<String>,
}

/// Input for updating an SSH server record.
#[derive(Debug, Clone)]
pub struct UpdateSshServerInput {
    pub name: Option<String>,
    pub host: Option<String>,
    pub port: Option<u16>,
    pub username: Option<String>,
    pub auth_type: Option<SshAuthType>,
    pub credential: Option<Zeroizing<String>>,
    pub passphrase: Option<Option<Zeroizing<String>>>,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub tags: Option<Vec<String>>,
    pub published_bind_ip: Option<Option<String>>,
    pub allow_public_port_bind: Option<bool>,
    pub compose_root_dir: Option<Option<String>>,
}

/// Public masked view of an SSH action approval item.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct SshActionApprovalView {
    pub id: String,
    pub server_id: i32,
    pub server_name: Option<String>,
    pub action_type: String,
    pub payload_sha256: String,
    pub summary: serde_json::Value,
    pub requested_by_user_id: i32,
    pub requested_via: String,
    pub status: String,
    pub approved_by_user_id: Option<i32>,
    pub approved_at: Option<DateTime<Utc>>,
    pub result: Option<RemoteCommandResult>,
    pub error_message: Option<String>,
    pub expires_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Ephemeral input for testing draft SSH connection settings without saving.
pub struct TestSshConnectionInput {
    pub host: String,
    pub port: Option<u16>,
    pub username: String,
    pub auth_type: SshAuthType,
    pub credential: Zeroizing<String>,
    pub passphrase: Option<Zeroizing<String>>,
    pub expected_host_key_fingerprint: String,
}

/// Finite, redacted error classification returned by [`SshServerService::test_connection`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum SshConnectionErrorCode {
    HostKeyMismatch,
    AuthFailed,
    Unreachable,
    Timeout,
    PolicyRejected,
    InvalidInput,
    ConnectionError,
}

/// Sanitized outcome of a draft SSH connection test (never echoes credentials or raw stderr).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct SshConnectionTestOutcome {
    pub reachable: bool,
    pub host_key_matched: bool,
    pub auth_ok: bool,
    pub hostname: Option<String>,
    pub os: Option<String>,
    pub docker_version: Option<String>,
    pub error_code: Option<SshConnectionErrorCode>,
    pub error_summary: Option<String>,
}

/// Project currently configured to deploy onto a given SSH server.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct BoundProjectSummary {
    pub id: i32,
    pub name: String,
    pub slug: String,
}

/// Environment currently overriding its deployment target onto a given SSH server.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct BoundEnvironmentSummary {
    pub project_id: i32,
    pub environment_id: i32,
    pub name: String,
}

/// Point-in-time impact & blocker summary returned before deleting an SSH server.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct SshServerDeletionPreview {
    pub server_id: i32,
    pub server_name: String,
    pub active_container_count: u64,
    pub active_compose_placement_count: u64,
    pub bound_project_count: u64,
    pub bound_projects: Vec<BoundProjectSummary>,
    pub bound_environment_count: u64,
    pub bound_environments: Vec<BoundEnvironmentSummary>,
    pub pending_approval_count: u64,
    pub truncated: bool,
    pub can_delete: bool,
    pub blocking_reasons: Vec<String>,
}

struct ServerReferenceSnapshot {
    active_containers: i64,
    active_compose_placements: i64,
    referencing_project_count: u64,
    referencing_projects: Vec<BoundProjectSummary>,
    referencing_env_count: u64,
    referencing_envs: Vec<BoundEnvironmentSummary>,
    pending_approvals: i64,
}

impl ServerReferenceSnapshot {
    fn blocking_reasons(&self) -> Vec<String> {
        let mut reasons = Vec::new();
        if self.active_containers > 0 {
            reasons.push(format!("{} active container(s)", self.active_containers));
        }
        if self.active_compose_placements > 0 {
            reasons.push(format!(
                "{} pinned Compose placement(s)",
                self.active_compose_placements
            ));
        }
        if self.referencing_project_count > 0 {
            let names: Vec<&str> = self
                .referencing_projects
                .iter()
                .take(10)
                .map(|p| p.name.as_str())
                .collect();
            let suffix = if self.referencing_project_count > 10 {
                ", ..."
            } else {
                ""
            };
            reasons.push(format!(
                "{} project(s) [{}{}]",
                self.referencing_project_count,
                names.join(", "),
                suffix
            ));
        }
        if self.referencing_env_count > 0 {
            let names: Vec<&str> = self
                .referencing_envs
                .iter()
                .take(10)
                .map(|e| e.name.as_str())
                .collect();
            let suffix = if self.referencing_env_count > 10 {
                ", ..."
            } else {
                ""
            };
            reasons.push(format!(
                "{} environment(s) [{}{}]",
                self.referencing_env_count,
                names.join(", "),
                suffix
            ));
        }
        reasons
    }
}

struct StoredSshServer {
    view: SshServerView,
    encrypted_credential: String,
    encrypted_passphrase: Option<String>,
}

struct ProbeRateLimiter {
    buckets: Mutex<HashMap<String, Vec<Instant>>>,
}

impl ProbeRateLimiter {
    fn new() -> Self {
        Self {
            buckets: Mutex::new(HashMap::new()),
        }
    }

    fn check(&self, key: &str) -> Result<(), SshServerError> {
        let now = Instant::now();
        let mut guard = self.buckets.lock().map_err(|_| SshServerError::RateLimited {
            operation: "probe_host_key",
            retry_after_secs: 5,
        })?;
        // Bound map cardinality against arbitrary keys.
        if guard.len() > 256 {
            guard.retain(|_, ts| ts.iter().any(|t| now.duration_since(*t) < PROBE_RATE_WINDOW));
        }
        let entries = guard.entry(key.to_string()).or_default();
        entries.retain(|t| now.duration_since(*t) < PROBE_RATE_WINDOW);
        if entries.len() >= PROBE_RATE_MAX_REQUESTS {
            let oldest = entries.first().copied().unwrap_or(now);
            let wait = PROBE_RATE_WINDOW
                .saturating_sub(now.duration_since(oldest))
                .as_secs()
                .max(1);
            return Err(SshServerError::RateLimited {
                operation: "probe_host_key",
                retry_after_secs: wait,
            });
        }
        entries.push(now);
        Ok(())
    }
}

/// Freshly resolved, fail-closed SSH deployment connection bundle.
pub struct DeployableSshTarget {
    pub server_id: i32,
    pub server_name: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub expected_fingerprint: String,
    pub addresses: Vec<SocketAddr>,
    pub published_bind_ip: Option<String>,
    pub allow_public_port_bind: bool,
    pub compose_root_dir: Option<String>,
    pub credentials: SshCredentials,
    pub redactor: SecretRedactor,
    pub extra_secrets: Vec<String>,
}

pub struct SshServerService {
    db: Arc<DatabaseConnection>,
    encryption: Arc<EncryptionService>,
    ssh_pool: SshClientPool,
    probe_limiter: ProbeRateLimiter,
    route_refresher: OnceLock<Arc<dyn RouteTableRefresher>>,
}

impl SshServerService {
    pub fn new(db: Arc<DatabaseConnection>, encryption: Arc<EncryptionService>) -> Self {
        Self {
            db,
            encryption,
            ssh_pool: SshClientPool::default(),
            probe_limiter: ProbeRateLimiter::new(),
            route_refresher: OnceLock::new(),
        }
    }

    /// Attach the proxy route table refresher once all plugins have registered.
    pub fn set_route_refresher(&self, refresher: Arc<dyn RouteTableRefresher>) {
        let _ = self.route_refresher.set(refresher);
    }

    pub fn ssh_pool(&self) -> &SshClientPool {
        &self.ssh_pool
    }

    /// Create an agentless `ContainerDeployer` bound to `server_id`.
    pub fn deployer_for_server(self: &Arc<Self>, server_id: i32) -> SshContainerDeployer {
        SshContainerDeployer::new(Arc::clone(self), server_id)
    }

    /// Stable, non-reversible 12-hex-char identifier derived from this control
    /// plane's master encryption key so multiple control planes sharing an SSH
    /// Docker host never collide on Compose project names, directories, or
    /// ownership checks.
    pub fn instance_id(&self) -> String {
        let subkey = self
            .encryption
            .derive_subkey("webcasa-ssh-compose-instance-id-v1");
        subkey[..6]
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    }

    /// Create an agentless `SshComposeDriver` bound to `server_id`.
    pub fn compose_driver_for_server(
        self: &Arc<Self>,
        server_id: i32,
    ) -> crate::compose::SshComposeDriver {
        crate::compose::SshComposeDriver::new(Arc::clone(self), server_id, self.instance_id())
    }

    async fn notify_routes_changed(&self, reason: &'static str, server_id: i32) {
        if let Some(refresher) = self.route_refresher.get() {
            if let Err(err) = refresher.refresh_routes().await {
                tracing::warn!(
                    server_id,
                    reason,
                    %err,
                    "Failed to refresh proxy route table after SSH server change"
                );
            }
        }
    }

    /// Re-load the latest server row, enforce fail-closed host-key pinning,
    /// decrypt credentials, and freshly resolve SSRF-validated target addresses.
    pub async fn load_deployable_connection(
        &self,
        server_id: i32,
    ) -> Result<DeployableSshTarget, SshServerError> {
        let stored = self.load_stored_server(server_id).await?;
        let Some(expected_fp) = stored.view.host_key_fingerprint.clone() else {
            return Err(SshServerError::HostKeyUnverified { server_id });
        };
        if !is_host_key_deployable(Some(&expected_fp), &stored.view.status) {
            return Err(SshServerError::HostKeyMismatch {
                server_id,
                expected: expected_fp,
                presented: "status=host_key_mismatch".to_string(),
            });
        }
        let addresses = resolve_ssh_targets(&stored.view.host, stored.view.port).await?;
        let (credentials, redactor, extra_secrets) = self.decrypt_credentials_with_list(&stored)?;
        Ok(DeployableSshTarget {
            server_id,
            server_name: stored.view.name,
            host: stored.view.host,
            port: stored.view.port,
            username: stored.view.username,
            expected_fingerprint: expected_fp,
            addresses,
            published_bind_ip: stored.view.published_bind_ip,
            allow_public_port_bind: stored.view.allow_public_port_bind,
            compose_root_dir: stored.view.compose_root_dir,
            credentials,
            redactor,
            extra_secrets,
        })
    }

    /// Phase 1: Probe a target SSH host key without sending any credentials.
    pub async fn probe_host_key(
        &self,
        caller_key: &str,
        host: &str,
        port: Option<u16>,
    ) -> Result<ProbedHostKey, SshServerError> {
        self.probe_limiter.check(caller_key)?;
        let port = port.unwrap_or(DEFAULT_SSH_PORT);
        let addr = resolve_ssh_target(host, port).await?;
        self.ssh_pool.probe_host_key(addr).await
    }

    /// Test draft SSH connection settings without persisting any credentials.
    ///
    /// Enforces caller rate limiting, full target policy resolution across all
    /// resolved addresses (preventing DNS rebinding), and pre-authentication
    /// host-key fingerprint matching. Never returns credentials or raw remote
    /// stderr.
    pub async fn test_connection(
        &self,
        caller_key: &str,
        input: TestSshConnectionInput,
    ) -> Result<SshConnectionTestOutcome, SshServerError> {
        self.probe_limiter.check(caller_key)?;
        let username = validate_username(&input.username)?;
        let port = input.port.unwrap_or(DEFAULT_SSH_PORT);
        let host = input.host.trim().to_string();
        if input.credential.trim().is_empty() {
            return Err(SshServerError::Validation {
                field: "credential",
                reason: "SSH credential must not be empty".to_string(),
            });
        }
        let expected_fp = validate_fingerprint(&input.expected_host_key_fingerprint)?;
        let addrs = match resolve_ssh_targets(&host, port).await {
            Ok(addrs) => addrs,
            Err(SshServerError::BlockedTarget { .. }) => {
                return Ok(SshConnectionTestOutcome {
                    reachable: false,
                    host_key_matched: false,
                    auth_ok: false,
                    hostname: None,
                    os: None,
                    docker_version: None,
                    error_code: Some(SshConnectionErrorCode::PolicyRejected),
                    error_summary: Some(
                        "Target host is blocked by SSH security policy (loopback, link-local, or unresolvable).".to_string(),
                    ),
                });
            }
            Err(err) => return Err(err),
        };

        let mut secrets: Vec<Zeroizing<String>> = vec![input.credential.clone()];
        let credentials = match input.auth_type {
            SshAuthType::Password => SshCredentials::Password(input.credential),
            SshAuthType::PrivateKey => {
                if let Some(ref pass) = input.passphrase {
                    if !pass.is_empty() {
                        secrets.push(pass.clone());
                    }
                }
                SshCredentials::PrivateKey {
                    key: input.credential,
                    passphrase: input.passphrase.filter(|p| !p.is_empty()),
                }
            }
        };
        let redactor = SecretRedactor::from_zeroizing(secrets);

        match self
            .ssh_pool
            .test_draft_connection(&addrs, &expected_fp, &username, &credentials, &redactor)
            .await
        {
            Ok(probe) => Ok(SshConnectionTestOutcome {
                reachable: true,
                host_key_matched: true,
                auth_ok: true,
                hostname: probe.hostname,
                os: probe.os,
                docker_version: probe.docker_version,
                error_code: None,
                error_summary: None,
            }),
            Err(SshServerError::HostKeyMismatch { .. }) => Ok(SshConnectionTestOutcome {
                reachable: true,
                host_key_matched: false,
                auth_ok: false,
                hostname: None,
                os: None,
                docker_version: None,
                error_code: Some(SshConnectionErrorCode::HostKeyMismatch),
                error_summary: Some(
                    "Server presented a different SSH host key than the expected fingerprint."
                        .to_string(),
                ),
            }),
            Err(SshServerError::Validation { field, .. }) => Ok(SshConnectionTestOutcome {
                reachable: true,
                host_key_matched: true,
                auth_ok: false,
                hostname: None,
                os: None,
                docker_version: None,
                error_code: Some(SshConnectionErrorCode::InvalidInput),
                error_summary: Some(format!(
                    "SSH {field} could not be parsed; check the key format or passphrase."
                )),
            }),
            Err(SshServerError::TimedOut { .. }) => Ok(SshConnectionTestOutcome {
                reachable: false,
                host_key_matched: false,
                auth_ok: false,
                hostname: None,
                os: None,
                docker_version: None,
                error_code: Some(SshConnectionErrorCode::Timeout),
                error_summary: Some("SSH connection timed out.".to_string()),
            }),
            Err(SshServerError::ConnectionFailed { reason, .. }) => {
                let lower = reason.to_ascii_lowercase();
                if lower.contains("authentication") {
                    Ok(SshConnectionTestOutcome {
                        reachable: true,
                        host_key_matched: true,
                        auth_ok: false,
                        hostname: None,
                        os: None,
                        docker_version: None,
                        error_code: Some(SshConnectionErrorCode::AuthFailed),
                        error_summary: Some(
                            "SSH authentication failed; verify username and credential."
                                .to_string(),
                        ),
                    })
                } else if lower.contains("tcp connect failed")
                    || lower.contains("connection refused")
                    || lower.contains("unreachable")
                {
                    Ok(SshConnectionTestOutcome {
                        reachable: false,
                        host_key_matched: false,
                        auth_ok: false,
                        hostname: None,
                        os: None,
                        docker_version: None,
                        error_code: Some(SshConnectionErrorCode::Unreachable),
                        error_summary: Some(
                            "Could not reach SSH host/port; check firewall and sshd status."
                                .to_string(),
                        ),
                    })
                } else {
                    Ok(SshConnectionTestOutcome {
                        reachable: false,
                        host_key_matched: false,
                        auth_ok: false,
                        hostname: None,
                        os: None,
                        docker_version: None,
                        error_code: Some(SshConnectionErrorCode::ConnectionError),
                        error_summary: Some(
                            "SSH connection or verification command failed.".to_string(),
                        ),
                    })
                }
            }
            Err(err) => Err(err),
        }
    }

    /// Create a managed SSH server with encrypted credentials and optional pre-verified host key.
    pub async fn create_server(
        &self,
        input: CreateSshServerInput,
    ) -> Result<SshServerView, SshServerError> {
        let name = validate_server_name(&input.name)?;
        let username = validate_username(&input.username)?;
        let port = input.port.unwrap_or(DEFAULT_SSH_PORT);
        let host = input.host.trim().to_string();
        let _validated_addr = resolve_ssh_target(&host, port).await?;

        if input.credential.trim().is_empty() {
            return Err(SshServerError::Validation {
                field: "credential",
                reason: "SSH credential must not be empty".to_string(),
            });
        }

        let (fp, algo, verified_at, status) = match input.host_key_fingerprint.as_deref() {
            Some(raw_fp) if !raw_fp.trim().is_empty() => {
                let fp = validate_fingerprint(raw_fp)?;
                let algo = input
                    .host_key_algorithm
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string);
                (Some(fp), algo, Some(Utc::now().to_rfc3339()), "unknown")
            }
            _ => (None, None, None, "pending_verification"),
        };

        let encrypted_credential = self
            .encryption
            .encrypt_string(input.credential.as_str())
            .map_err(|e| SshServerError::Crypto {
                operation: "encrypt_ssh_credential",
                reason: e.to_string(),
            })?;
        let encrypted_passphrase = match input.passphrase.as_ref() {
            Some(p) if !p.is_empty() => Some(
                self.encryption
                    .encrypt_string(p.as_str())
                    .map_err(|e| SshServerError::Crypto {
                        operation: "encrypt_ssh_passphrase",
                        reason: e.to_string(),
                    })?,
            ),
            _ => None,
        };

        let published_bind_ip = match input.published_bind_ip.as_deref() {
            Some(raw) if !raw.trim().is_empty() => Some(validate_published_bind_ip(raw)?),
            _ => None,
        };
        let compose_root_dir = match input.compose_root_dir.as_deref() {
            Some(raw) if !raw.trim().is_empty() => Some(validate_compose_root_dir(raw)?),
            _ => None,
        };
        let allow_public_port_bind: i32 = i32::from(input.allow_public_port_bind);

        let tags_json = serde_json::to_string(&sanitize_tags(input.tags)).map_err(|e| {
            SshServerError::Validation {
                field: "tags",
                reason: e.to_string(),
            }
        })?;
        let now = Utc::now().to_rfc3339();

        let res = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "INSERT INTO ssh_servers (
                    name, host, port, username, auth_type,
                    encrypted_credential, encrypted_passphrase,
                    host_key_algorithm, host_key_fingerprint, host_key_verified_at,
                    config_version, status, tags_json,
                    published_bind_ip, allow_public_port_bind, compose_root_dir,
                    created_at, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 1, ?11, ?12, ?13, ?14, ?15, ?16, ?16)
                 RETURNING id",
                [
                    name.clone().into(),
                    host.clone().into(),
                    (port as i32).into(),
                    username.into(),
                    input.auth_type.as_str().into(),
                    encrypted_credential.into(),
                    encrypted_passphrase.into(),
                    algo.into(),
                    fp.into(),
                    verified_at.into(),
                    status.into(),
                    tags_json.into(),
                    published_bind_ip.into(),
                    allow_public_port_bind.into(),
                    compose_root_dir.into(),
                    now.into(),
                ],
            ))
            .await
            .map_err(|e| map_unique_or_db_err(&name, "create_ssh_server", e))?;

        let row = res.ok_or_else(|| SshServerError::Database {
            operation: "create_ssh_server_returning",
            source: sea_orm::DbErr::Custom("INSERT RETURNING returned no row".to_string()),
        })?;
        let id: i32 = row.try_get("", "id").map_err(|e| SshServerError::Database {
            operation: "decode_created_ssh_server_id",
            source: e,
        })?;

        self.get_server(id).await
    }

    /// List managed SSH servers paginated (`created_at DESC`, default 20, max 100).
    pub async fn list_servers(
        &self,
        page: u64,
        page_size: u64,
    ) -> Result<(Vec<SshServerView>, u64), SshServerError> {
        let page = page.max(1);
        let page_size = page_size.clamp(1, 100);
        let offset = (page - 1) * page_size;

        let total_row = self
            .db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS cnt FROM ssh_servers".to_string(),
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "count_ssh_servers",
                source: e,
            })?;
        let total: i64 = match total_row {
            Some(row) => row.try_get("", "cnt").unwrap_or(0),
            None => 0,
        };

        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT id, name, host, port, username, auth_type,
                        encrypted_credential, encrypted_passphrase,
                        host_key_algorithm, host_key_fingerprint, host_key_verified_at,
                        config_version, status, last_error, last_inspected_at,
                        inspection_json, tags_json,
                        published_bind_ip, allow_public_port_bind, compose_root_dir,
                        created_at, updated_at
                 FROM ssh_servers
                 ORDER BY created_at DESC, id DESC
                 LIMIT ?1 OFFSET ?2",
                [(page_size as i64).into(), (offset as i64).into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "list_ssh_servers",
                source: e,
            })?;

        let mut items = Vec::with_capacity(rows.len());
        for row in rows {
            items.push(decode_stored_server(&row)?.view);
        }
        Ok((items, total.max(0) as u64))
    }

    /// Fetch a single masked SSH server view.
    pub async fn get_server(&self, server_id: i32) -> Result<SshServerView, SshServerError> {
        Ok(self.load_stored_server(server_id).await?.view)
    }

    async fn load_stored_server(&self, server_id: i32) -> Result<StoredSshServer, SshServerError> {
        let row = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT id, name, host, port, username, auth_type,
                        encrypted_credential, encrypted_passphrase,
                        host_key_algorithm, host_key_fingerprint, host_key_verified_at,
                        config_version, status, last_error, last_inspected_at,
                        inspection_json, tags_json,
                        published_bind_ip, allow_public_port_bind, compose_root_dir,
                        created_at, updated_at
                 FROM ssh_servers
                 WHERE id = ?1",
                [server_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "get_ssh_server",
                source: e,
            })?
            .ok_or(SshServerError::NotFound { server_id })?;

        decode_stored_server(&row)
    }

    /// Update an SSH server. Changing `host` or `port` increments `config_version` and
    /// clears the pinned host key unless a newly verified fingerprint is supplied in the same call.
    pub async fn update_server(
        &self,
        server_id: i32,
        input: UpdateSshServerInput,
    ) -> Result<SshServerView, SshServerError> {
        let existing = self.load_stored_server(server_id).await?;
        let name = match input.name {
            Some(n) => validate_server_name(&n)?,
            None => existing.view.name.clone(),
        };
        let host = match input.host {
            Some(h) => h.trim().to_string(),
            None => existing.view.host.clone(),
        };
        let port = input.port.unwrap_or(existing.view.port);
        let endpoint_changed = host != existing.view.host || port != existing.view.port;
        if endpoint_changed {
            let _validated_addr = resolve_ssh_target(&host, port).await?;
        }
        let username = match input.username {
            Some(u) => validate_username(&u)?,
            None => existing.view.username.clone(),
        };
        let auth_type = input.auth_type.unwrap_or(existing.view.auth_type);
        if auth_type != existing.view.auth_type && input.credential.is_none() {
            return Err(SshServerError::Validation {
                field: "credential",
                reason: "A new credential is required when changing authentication type"
                    .to_string(),
            });
        }

        let encrypted_credential = match input.credential {
            Some(cred) => {
                if cred.trim().is_empty() {
                    return Err(SshServerError::Validation {
                        field: "credential",
                        reason: "SSH credential must not be empty".to_string(),
                    });
                }
                self.encryption
                    .encrypt_string(cred.as_str())
                    .map_err(|e| SshServerError::Crypto {
                        operation: "encrypt_ssh_credential",
                        reason: e.to_string(),
                    })?
            }
            None => existing.encrypted_credential,
        };

        let encrypted_passphrase = match input.passphrase {
            Some(Some(pass)) if !pass.is_empty() => Some(
                self.encryption
                    .encrypt_string(pass.as_str())
                    .map_err(|e| SshServerError::Crypto {
                        operation: "encrypt_ssh_passphrase",
                        reason: e.to_string(),
                    })?,
            ),
            Some(_) => None,
            None => existing.encrypted_passphrase,
        };

        let (host_key_algorithm, host_key_fingerprint, host_key_verified_at, status) =
            if let Some(raw_fp) = input.host_key_fingerprint {
                let fp = validate_fingerprint(&raw_fp)?;
                let algo = input
                    .host_key_algorithm
                    .or(existing.view.host_key_algorithm.clone());
                (
                    algo,
                    Some(fp),
                    Some(Utc::now().to_rfc3339()),
                    "unknown".to_string(),
                )
            } else if endpoint_changed {
                // Force re-verification whenever the target endpoint changes.
                (None, None, None, "pending_verification".to_string())
            } else {
                (
                    existing.view.host_key_algorithm,
                    existing.view.host_key_fingerprint,
                    existing.view.host_key_verified_at.map(|t| t.to_rfc3339()),
                    existing.view.status,
                )
            };

        let published_bind_ip = match input.published_bind_ip {
            Some(Some(raw)) if !raw.trim().is_empty() => Some(validate_published_bind_ip(&raw)?),
            Some(_) => None,
            None => existing.view.published_bind_ip,
        };
        let allow_public_port_bind: i32 = i32::from(
            input
                .allow_public_port_bind
                .unwrap_or(existing.view.allow_public_port_bind),
        );
        let compose_root_dir = match input.compose_root_dir {
            Some(Some(raw)) if !raw.trim().is_empty() => Some(validate_compose_root_dir(&raw)?),
            Some(_) => None,
            None => existing.view.compose_root_dir.clone(),
        };

        // Refuse changing `compose_root_dir` while active (non-deleted) Compose
        // placements still reference this SSH server, so existing generation
        // secret cleanup and relative bind mounts remain anchored to the same root.
        if compose_root_dir != existing.view.compose_root_dir {
            let active_placements_row = self
                .db
                .query_one_raw(Statement::from_sql_and_values(
                    self.db.get_database_backend(),
                    "SELECT COUNT(*) AS cnt
                     FROM compose_placements cp
                     INNER JOIN environments e ON e.id = cp.environment_id
                     WHERE e.deleted_at IS NULL
                       AND (cp.ssh_server_id = ?1 OR (cp.vacate_pending != 0 AND cp.vacate_ssh_server_id = ?1))",
                    [server_id.into()],
                ))
                .await
                .map_err(|e| SshServerError::Database {
                    operation: "check_compose_root_dir_placements",
                    source: e,
                })?;
            let active_placements: i64 = active_placements_row
                .and_then(|r| r.try_get("", "cnt").ok())
                .unwrap_or(0);
            if active_placements > 0 {
                return Err(SshServerError::Conflict {
                    identifier: server_id.to_string(),
                    reason: format!(
                        "Cannot change compose_root_dir while {active_placements} active Compose placement(s) \
                         still reside on SSH server '{}'. Move or delete those Compose environments first.",
                        existing.view.name
                    ),
                });
            }
        }

        let tags_json = serde_json::to_string(&sanitize_tags(
            input.tags.unwrap_or(existing.view.tags),
        ))
        .map_err(|e| SshServerError::Validation {
            field: "tags",
            reason: e.to_string(),
        })?;
        let now = Utc::now().to_rfc3339();
        let next_version = existing.view.config_version + 1;

        let exec = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_servers
                 SET name = ?1, host = ?2, port = ?3, username = ?4, auth_type = ?5,
                     encrypted_credential = ?6, encrypted_passphrase = ?7,
                     host_key_algorithm = ?8, host_key_fingerprint = ?9, host_key_verified_at = ?10,
                     config_version = ?11, status = ?12, tags_json = ?13,
                     published_bind_ip = ?14, allow_public_port_bind = ?15, compose_root_dir = ?16,
                     updated_at = ?17
                 WHERE id = ?18 AND config_version = ?19",
                [
                    name.clone().into(),
                    host.into(),
                    (port as i32).into(),
                    username.into(),
                    auth_type.as_str().into(),
                    encrypted_credential.into(),
                    encrypted_passphrase.into(),
                    host_key_algorithm.into(),
                    host_key_fingerprint.into(),
                    host_key_verified_at.into(),
                    next_version.into(),
                    status.into(),
                    tags_json.into(),
                    published_bind_ip.into(),
                    allow_public_port_bind.into(),
                    compose_root_dir.into(),
                    now.clone().into(),
                    server_id.into(),
                    existing.view.config_version.into(),
                ],
            ))
            .await
            .map_err(|e| map_unique_or_db_err(&name, "update_ssh_server", e))?;

        if exec.rows_affected() == 0 {
            return Err(SshServerError::Conflict {
                identifier: server_id.to_string(),
                reason: "Server configuration was modified concurrently; retry the update"
                    .to_string(),
            });
        }

        // Invalidate any pending approvals bound to the previous server configuration
        // and scrub their encrypted payloads immediately.
        let _ = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'expired',
                     encrypted_payload = NULL,
                     error_message = 'Invalidated because server configuration changed after proposal',
                     updated_at = ?1
                 WHERE server_id = ?2 AND status = 'pending'",
                [now.into(), server_id.into()],
            ))
            .await;

        self.notify_routes_changed("ssh_server_updated", server_id)
            .await;
        self.get_server(server_id).await
    }

    async fn collect_server_references<C: ConnectionTrait>(
        conn: &C,
        server_id: i32,
    ) -> Result<ServerReferenceSnapshot, SshServerError> {
        const REF_SCAN_BATCH_SIZE: i64 = 200;

        let backend = conn.get_database_backend();
        let is_pg = matches!(backend, sea_orm::DatabaseBackend::Postgres);
        let server_id_like = format!("%\"targetSshServerId\"%{server_id}%");

        let active_containers_sql = if is_pg {
            "SELECT COUNT(*) AS cnt FROM deployment_containers
             WHERE ssh_server_id = $1 AND deleted_at IS NULL"
        } else {
            "SELECT COUNT(*) AS cnt FROM deployment_containers
             WHERE ssh_server_id = ?1 AND deleted_at IS NULL"
        };
        let active_containers_row = conn
            .query_one_raw(Statement::from_sql_and_values(
                backend,
                active_containers_sql,
                [server_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "check_ssh_server_container_refs",
                source: e,
            })?;
        let active_containers: i64 = active_containers_row
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        // Bounded cursor scan with coarse SQL pre-filter so large instances never load
        // every project row into memory at once, and at most `DELETION_PREVIEW_LIMIT`
        // display summaries are retained while keeping the exact total match count.
        let project_page_sql = if is_pg {
            "SELECT id, name, slug, CAST(deployment_config AS TEXT) AS deployment_config
             FROM projects
             WHERE is_deleted = FALSE
               AND deployment_config IS NOT NULL
               AND CAST(deployment_config AS TEXT) LIKE $1
               AND id > $2
             ORDER BY id ASC
             LIMIT $3"
        } else {
            "SELECT id, name, slug, CAST(deployment_config AS TEXT) AS deployment_config
             FROM projects
             WHERE is_deleted = 0
               AND deployment_config IS NOT NULL
               AND CAST(deployment_config AS TEXT) LIKE ?1
               AND id > ?2
             ORDER BY id ASC
             LIMIT ?3"
        };
        let mut referencing_project_count: u64 = 0;
        let mut referencing_projects: Vec<BoundProjectSummary> = Vec::new();
        let mut last_project_id: i32 = 0;
        loop {
            let project_rows = conn
                .query_all_raw(Statement::from_sql_and_values(
                    backend,
                    project_page_sql,
                    [
                        server_id_like.clone().into(),
                        last_project_id.into(),
                        REF_SCAN_BATCH_SIZE.into(),
                    ],
                ))
                .await
                .map_err(|e| SshServerError::Database {
                    operation: "check_ssh_server_project_refs",
                    source: e,
                })?;
            let page_len = project_rows.len() as i64;
            for row in project_rows {
                let id: i32 = row.try_get("", "id").unwrap_or_default();
                last_project_id = id;
                let name: String = row.try_get("", "name").unwrap_or_default();
                let slug: String = row.try_get("", "slug").unwrap_or_default();
                let raw_cfg: Option<String> = row.try_get("", "deployment_config").ok();
                if let Some(cfg_str) = raw_cfg {
                    if let Ok(cfg) = serde_json::from_str::<
                        webcasa_entities::deployment_config::DeploymentConfig,
                    >(&cfg_str)
                    {
                        if cfg.configured_target_ssh_server_id() == Some(server_id) {
                            referencing_project_count += 1;
                            if referencing_projects.len() < DELETION_PREVIEW_LIMIT {
                                referencing_projects.push(BoundProjectSummary { id, name, slug });
                            }
                        }
                    }
                }
            }
            if page_len < REF_SCAN_BATCH_SIZE {
                break;
            }
        }

        let env_page_sql = if is_pg {
            "SELECT id, project_id, name, CAST(deployment_config AS TEXT) AS deployment_config
             FROM environments
             WHERE deleted_at IS NULL
               AND deployment_config IS NOT NULL
               AND CAST(deployment_config AS TEXT) LIKE $1
               AND id > $2
             ORDER BY id ASC
             LIMIT $3"
        } else {
            "SELECT id, project_id, name, CAST(deployment_config AS TEXT) AS deployment_config
             FROM environments
             WHERE deleted_at IS NULL
               AND deployment_config IS NOT NULL
               AND CAST(deployment_config AS TEXT) LIKE ?1
               AND id > ?2
             ORDER BY id ASC
             LIMIT ?3"
        };
        let mut referencing_env_count: u64 = 0;
        let mut referencing_envs: Vec<BoundEnvironmentSummary> = Vec::new();
        let mut last_env_id: i32 = 0;
        loop {
            let env_rows = conn
                .query_all_raw(Statement::from_sql_and_values(
                    backend,
                    env_page_sql,
                    [
                        server_id_like.clone().into(),
                        last_env_id.into(),
                        REF_SCAN_BATCH_SIZE.into(),
                    ],
                ))
                .await
                .map_err(|e| SshServerError::Database {
                    operation: "check_ssh_server_environment_refs",
                    source: e,
                })?;
            let page_len = env_rows.len() as i64;
            for row in env_rows {
                let environment_id: i32 = row.try_get("", "id").unwrap_or_default();
                last_env_id = environment_id;
                let project_id: i32 = row.try_get("", "project_id").unwrap_or_default();
                let name: String = row.try_get("", "name").unwrap_or_default();
                let raw_cfg: Option<String> = row.try_get("", "deployment_config").ok();
                if let Some(cfg_str) = raw_cfg {
                    if let Ok(cfg) = serde_json::from_str::<
                        webcasa_entities::deployment_config::DeploymentConfig,
                    >(&cfg_str)
                    {
                        if cfg.configured_target_ssh_server_id() == Some(server_id) {
                            referencing_env_count += 1;
                            if referencing_envs.len() < DELETION_PREVIEW_LIMIT {
                                referencing_envs.push(BoundEnvironmentSummary {
                                    project_id,
                                    environment_id,
                                    name,
                                });
                            }
                        }
                    }
                }
            }
            if page_len < REF_SCAN_BATCH_SIZE {
                break;
            }
        }

        let compose_placements_sql = if is_pg {
            "SELECT COUNT(*) AS cnt
             FROM compose_placements cp
             INNER JOIN environments e ON e.id = cp.environment_id
             WHERE e.deleted_at IS NULL
               AND (cp.ssh_server_id = $1 OR (cp.vacate_pending = TRUE AND cp.vacate_ssh_server_id = $1))"
        } else {
            "SELECT COUNT(*) AS cnt
             FROM compose_placements cp
             INNER JOIN environments e ON e.id = cp.environment_id
             WHERE e.deleted_at IS NULL
               AND (cp.ssh_server_id = ?1 OR (cp.vacate_pending != 0 AND cp.vacate_ssh_server_id = ?1))"
        };
        let compose_placements_row = conn
            .query_one_raw(Statement::from_sql_and_values(
                backend,
                compose_placements_sql,
                [server_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "check_ssh_server_compose_placement_refs",
                source: e,
            })?;
        let active_compose_placements: i64 = compose_placements_row
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let pending_approvals_sql = if is_pg {
            "SELECT COUNT(*) AS cnt FROM ssh_action_approvals
             WHERE server_id = $1 AND status = 'pending'"
        } else {
            "SELECT COUNT(*) AS cnt FROM ssh_action_approvals
             WHERE server_id = ?1 AND status = 'pending'"
        };
        let pending_approvals_row = conn
            .query_one_raw(Statement::from_sql_and_values(
                backend,
                pending_approvals_sql,
                [server_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "check_ssh_server_pending_approvals",
                source: e,
            })?;
        let pending_approvals: i64 = pending_approvals_row
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        Ok(ServerReferenceSnapshot {
            active_containers,
            active_compose_placements,
            referencing_project_count,
            referencing_projects,
            referencing_env_count,
            referencing_envs,
            pending_approvals,
        })
    }

    /// Preview what references or blockers currently prevent deleting `server_id`.
    /// Uses the exact same reference checks enforced inside [`Self::delete_server`].
    pub async fn preview_delete_server(
        &self,
        server_id: i32,
    ) -> Result<SshServerDeletionPreview, SshServerError> {
        let server = self.get_server(server_id).await?;
        let refs = Self::collect_server_references(self.db.as_ref(), server_id).await?;
        let blocking_reasons = refs.blocking_reasons();
        let can_delete = blocking_reasons.is_empty();
        let bound_project_count = refs.referencing_project_count;
        let bound_environment_count = refs.referencing_env_count;
        let truncated = bound_project_count > DELETION_PREVIEW_LIMIT as u64
            || bound_environment_count > DELETION_PREVIEW_LIMIT as u64;

        Ok(SshServerDeletionPreview {
            server_id: server.id,
            server_name: server.name,
            active_container_count: refs.active_containers.max(0) as u64,
            active_compose_placement_count: refs.active_compose_placements.max(0) as u64,
            bound_project_count,
            bound_projects: refs.referencing_projects,
            bound_environment_count,
            bound_environments: refs.referencing_envs,
            pending_approval_count: refs.pending_approvals.max(0) as u64,
            truncated,
            can_delete,
            blocking_reasons,
        })
    }

    /// Delete a managed SSH server inside a transaction after confirming no
    /// active containers, projects, or environments still reference it.
    pub async fn delete_server(&self, server_id: i32) -> Result<(), SshServerError> {
        let backend = self.db.get_database_backend();
        let txn = self
            .db
            .begin()
            .await
            .map_err(|e| SshServerError::Database {
                operation: "begin_delete_ssh_server",
                source: e,
            })?;

        let refs = Self::collect_server_references(&txn, server_id).await?;
        let reasons = refs.blocking_reasons();
        if !reasons.is_empty() {
            return Err(SshServerError::Conflict {
                identifier: server_id.to_string(),
                reason: format!(
                    "Cannot delete SSH server {server_id}: still referenced by {}. Reassign or remove them first.",
                    reasons.join("; ")
                ),
            });
        }

        let exec = txn
            .execute_raw(Statement::from_sql_and_values(
                backend,
                "DELETE FROM ssh_servers WHERE id = ?1",
                [server_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "delete_ssh_server",
                source: e,
            })?;
        if exec.rows_affected() == 0 {
            return Err(SshServerError::NotFound { server_id });
        }
        txn.commit()
            .await
            .map_err(|e| SshServerError::Database {
                operation: "commit_delete_ssh_server",
                source: e,
            })?;
        self.notify_routes_changed("ssh_server_deleted", server_id)
            .await;
        Ok(())
    }

    fn decrypt_credentials(
        &self,
        stored: &StoredSshServer,
    ) -> Result<(SshCredentials, SecretRedactor), SshServerError> {
        let (creds, redactor, _) = self.decrypt_credentials_with_list(stored)?;
        Ok((creds, redactor))
    }

    fn decrypt_credentials_with_list(
        &self,
        stored: &StoredSshServer,
    ) -> Result<(SshCredentials, SecretRedactor, Vec<String>), SshServerError> {
        let secret = Zeroizing::new(
            self.encryption
                .decrypt_string(&stored.encrypted_credential)
                .map_err(|e| SshServerError::Crypto {
                    operation: "decrypt_ssh_credential",
                    reason: e.to_string(),
                })?,
        );
        let mut secrets_to_redact = vec![secret.as_str().to_string()];
        let creds = match stored.view.auth_type {
            SshAuthType::Password => SshCredentials::Password(secret),
            SshAuthType::PrivateKey => {
                let passphrase = match stored.encrypted_passphrase.as_deref() {
                    Some(enc) => {
                        let pass = Zeroizing::new(
                            self.encryption.decrypt_string(enc).map_err(|e| {
                                SshServerError::Crypto {
                                    operation: "decrypt_ssh_passphrase",
                                    reason: e.to_string(),
                                }
                            })?,
                        );
                        secrets_to_redact.push(pass.as_str().to_string());
                        Some(pass)
                    }
                    None => None,
                };
                SshCredentials::PrivateKey {
                    key: secret,
                    passphrase,
                }
            }
        };
        let redactor = SecretRedactor::new(secrets_to_redact.clone());
        Ok((creds, redactor, secrets_to_redact))
    }

    /// Run read-only inspection against a host-key-verified SSH server and CAS-persist the snapshot.
    pub async fn inspect_server(&self, server_id: i32) -> Result<SshServerView, SshServerError> {
        let stored = self.load_stored_server(server_id).await?;
        let expected_fp = stored
            .view
            .host_key_fingerprint
            .clone()
            .ok_or(SshServerError::HostKeyUnverified { server_id })?;
        let captured_version = stored.view.config_version;
        let addr = resolve_ssh_target(&stored.view.host, stored.view.port).await?;
        let (credentials, redactor) = self.decrypt_credentials(&stored)?;

        let outcome = self
            .ssh_pool
            .inspect_host(
                server_id,
                addr,
                &expected_fp,
                &stored.view.username,
                &credentials,
                &redactor,
            )
            .await;

        let now = Utc::now().to_rfc3339();
        match outcome {
            Ok(inspection) => {
                let inspection_json =
                    serde_json::to_string(&inspection).map_err(|e| SshServerError::Validation {
                        field: "inspection",
                        reason: e.to_string(),
                    })?;
                // Guard against stale writes if configuration changed mid-inspection.
                let _ = self
                    .db
                    .execute_raw(Statement::from_sql_and_values(
                        DatabaseBackend::Sqlite,
                        "UPDATE ssh_servers
                         SET status = 'online', last_error = NULL,
                             last_inspected_at = ?1, inspection_json = ?2, updated_at = ?1
                         WHERE id = ?3 AND config_version = ?4",
                        [
                            now.into(),
                            inspection_json.into(),
                            server_id.into(),
                            captured_version.into(),
                        ],
                    ))
                    .await;
                self.get_server(server_id).await
            }
            Err(err) => {
                let status = match &err {
                    SshServerError::HostKeyMismatch { .. } => "host_key_mismatch",
                    SshServerError::ConnectionFailed { reason, .. }
                        if reason.to_ascii_lowercase().contains("authentication") =>
                    {
                        "auth_failed"
                    }
                    _ => "offline",
                };
                let safe_error = redactor.redact(&err.to_string());
                let _ = self
                    .db
                    .execute_raw(Statement::from_sql_and_values(
                        DatabaseBackend::Sqlite,
                        "UPDATE ssh_servers
                         SET status = ?1, last_error = ?2, updated_at = ?3
                         WHERE id = ?4 AND config_version = ?5",
                        [
                            status.into(),
                            safe_error.into(),
                            now.into(),
                            server_id.into(),
                            captured_version.into(),
                        ],
                    ))
                    .await;
                if status == "host_key_mismatch" {
                    self.notify_routes_changed("ssh_server_host_key_mismatch", server_id)
                        .await;
                }
                Err(err)
            }
        }
    }

    /// Create a pending approval request for a high-risk remote Docker / Compose action.
    /// The full action payload is encrypted at rest (`encrypted_payload`); only a secret-free
    /// summary and SHA-256 digest are stored in plaintext for human review.
    pub async fn request_action_approval(
        &self,
        server_id: i32,
        action: RemoteDockerAction,
        requested_by_user_id: i32,
        requested_via: &str,
    ) -> Result<SshActionApprovalView, SshServerError> {
        let server = self.load_stored_server(server_id).await?;
        if server.view.host_key_fingerprint.is_none() {
            return Err(SshServerError::HostKeyUnverified { server_id });
        }
        if requested_via != "mcp" && requested_via != "api" {
            return Err(SshServerError::Validation {
                field: "requested_via",
                reason: "requested_via must be 'mcp' or 'api'".to_string(),
            });
        }

        let mut summary = build_action_summary(&action)?;
        if let Some(obj) = summary.as_object_mut() {
            obj.insert(
                "target_server_config_version".to_string(),
                serde_json::json!(server.view.config_version),
            );
            obj.insert(
                "target_host".to_string(),
                serde_json::json!(server.view.host),
            );
            obj.insert(
                "target_port".to_string(),
                serde_json::json!(server.view.port),
            );
            obj.insert(
                "target_host_key_fingerprint".to_string(),
                serde_json::json!(server.view.host_key_fingerprint),
            );
        }
        let summary_json =
            serde_json::to_string(&summary).map_err(|e| SshServerError::Validation {
                field: "action",
                reason: e.to_string(),
            })?;
        let canonical_payload =
            serde_json::to_string(&action).map_err(|e| SshServerError::Validation {
                field: "action",
                reason: e.to_string(),
            })?;
        let payload_sha256 = sha256_hex(canonical_payload.as_bytes());
        let encrypted_payload = self
            .encryption
            .encrypt_string(&canonical_payload)
            .map_err(|e| SshServerError::Crypto {
                operation: "encrypt_action_payload",
                reason: e.to_string(),
            })?;

        let now = Utc::now();
        let expires_at = now + chrono::Duration::minutes(APPROVAL_TTL_MINUTES);
        let id = Uuid::new_v4().to_string();

        // Sweep expired rows first so dedup index does not block after expiry.
        let _ = self.sweep_expired_approvals().await;

        self.db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "INSERT INTO ssh_action_approvals (
                    id, server_id, action_type, payload_sha256, encrypted_payload,
                    summary_json, requested_by_user_id, requested_via, status,
                    expires_at, created_at, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'pending', ?9, ?10, ?10)",
                [
                    id.clone().into(),
                    server_id.into(),
                    action.action_type_str().into(),
                    payload_sha256.into(),
                    encrypted_payload.into(),
                    summary_json.into(),
                    requested_by_user_id.into(),
                    requested_via.into(),
                    expires_at.to_rfc3339().into(),
                    now.to_rfc3339().into(),
                ],
            ))
            .await
            .map_err(|e| {
                let msg = e.to_string();
                if msg.contains("UNIQUE") || msg.contains("unique") {
                    SshServerError::Conflict {
                        identifier: format!("server:{server_id}"),
                        reason: "An identical pending approval already exists for this server"
                            .to_string(),
                    }
                } else {
                    SshServerError::Database {
                        operation: "create_ssh_action_approval",
                        source: e,
                    }
                }
            })?;

        self.get_approval(&id).await
    }

    pub async fn get_approval(&self, approval_id: &str) -> Result<SshActionApprovalView, SshServerError> {
        let row = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT a.id, a.server_id, s.name AS server_name, a.action_type,
                        a.payload_sha256, a.summary_json, a.requested_by_user_id,
                        a.requested_via, a.status, a.approved_by_user_id, a.approved_at,
                        a.result_json, a.error_message, a.expires_at, a.created_at, a.updated_at
                 FROM ssh_action_approvals a
                 LEFT JOIN ssh_servers s ON s.id = a.server_id
                 WHERE a.id = ?1",
                [approval_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "get_ssh_action_approval",
                source: e,
            })?
            .ok_or_else(|| SshServerError::ApprovalNotFound {
                approval_id: approval_id.to_string(),
            })?;
        decode_approval_view(&row)
    }

    /// List action approvals (optionally filtered by status), newest first.
    pub async fn list_approvals(
        &self,
        status_filter: Option<&str>,
        page: u64,
        page_size: u64,
    ) -> Result<(Vec<SshActionApprovalView>, u64), SshServerError> {
        let _ = self.sweep_expired_approvals().await;
        let page = page.max(1);
        let page_size = page_size.clamp(1, 100);
        let offset = (page - 1) * page_size;

        let (count_stmt, list_stmt) = if let Some(st) = status_filter {
            (
                Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "SELECT COUNT(*) AS cnt FROM ssh_action_approvals WHERE status = ?1",
                    [st.into()],
                ),
                Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "SELECT a.id, a.server_id, s.name AS server_name, a.action_type,
                            a.payload_sha256, a.summary_json, a.requested_by_user_id,
                            a.requested_via, a.status, a.approved_by_user_id, a.approved_at,
                            a.result_json, a.error_message, a.expires_at, a.created_at, a.updated_at
                     FROM ssh_action_approvals a
                     LEFT JOIN ssh_servers s ON s.id = a.server_id
                     WHERE a.status = ?1
                     ORDER BY a.created_at DESC
                     LIMIT ?2 OFFSET ?3",
                    [st.into(), (page_size as i64).into(), (offset as i64).into()],
                ),
            )
        } else {
            (
                Statement::from_string(
                    DatabaseBackend::Sqlite,
                    "SELECT COUNT(*) AS cnt FROM ssh_action_approvals".to_string(),
                ),
                Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "SELECT a.id, a.server_id, s.name AS server_name, a.action_type,
                            a.payload_sha256, a.summary_json, a.requested_by_user_id,
                            a.requested_via, a.status, a.approved_by_user_id, a.approved_at,
                            a.result_json, a.error_message, a.expires_at, a.created_at, a.updated_at
                     FROM ssh_action_approvals a
                     LEFT JOIN ssh_servers s ON s.id = a.server_id
                     ORDER BY a.created_at DESC
                     LIMIT ?1 OFFSET ?2",
                    [(page_size as i64).into(), (offset as i64).into()],
                ),
            )
        };

        let total: i64 = self
            .db
            .query_one_raw(count_stmt)
            .await
            .map_err(|e| SshServerError::Database {
                operation: "count_ssh_action_approvals",
                source: e,
            })?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let rows = self
            .db
            .query_all_raw(list_stmt)
            .await
            .map_err(|e| SshServerError::Database {
                operation: "list_ssh_action_approvals",
                source: e,
            })?;

        let mut items = Vec::with_capacity(rows.len());
        for row in rows {
            items.push(decode_approval_view(&row)?);
        }
        Ok((items, total.max(0) as u64))
    }

    /// Atomically claim a `pending`, unexpired approval via CAS, verify payload integrity,
    /// execute the remote action on the host-key-pinned server, and scrub `encrypted_payload`.
    pub async fn approve_and_execute(
        &self,
        approval_id: &str,
        approver_user_id: i32,
    ) -> Result<SshActionApprovalView, SshServerError> {
        let now = Utc::now().to_rfc3339();

        // Single-statement CAS prevents concurrent double execution and expired approval replay.
        let claimed = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'approved', approved_by_user_id = ?1, approved_at = ?2, updated_at = ?2
                 WHERE id = ?3 AND status = 'pending' AND expires_at > ?2",
                [approver_user_id.into(), now.clone().into(), approval_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "claim_ssh_action_approval",
                source: e,
            })?;

        if claimed.rows_affected() == 0 {
            // Sweep any expired status first so error reflects accurate state.
            let _ = self.sweep_expired_approvals().await;
            let current = self.get_approval(approval_id).await?;
            return Err(SshServerError::ApprovalStateConflict {
                approval_id: approval_id.to_string(),
                state: current.status,
                reason: "Approval is no longer pending or has expired".to_string(),
            });
        }

        // Execute all post-claim steps through a unified cleanup path so that
        // ANY error (decrypt, config drift, DNS, SSH failure) transitions the row
        // out of `'approved'` into `'failed'` and scrubs `encrypted_payload = NULL`.
        let step_result: Result<(RemoteDockerAction, RemoteCommandResult, SecretRedactor), SshServerError> =
            async {
                let payload_row = self
                    .db
                    .query_one_raw(Statement::from_sql_and_values(
                        DatabaseBackend::Sqlite,
                        "SELECT server_id, payload_sha256, encrypted_payload, summary_json
                         FROM ssh_action_approvals WHERE id = ?1",
                        [approval_id.into()],
                    ))
                    .await
                    .map_err(|e| SshServerError::Database {
                        operation: "load_approved_payload",
                        source: e,
                    })?
                    .ok_or_else(|| SshServerError::ApprovalNotFound {
                        approval_id: approval_id.to_string(),
                    })?;

                let server_id: i32 = payload_row.try_get("", "server_id").map_err(|e| {
                    SshServerError::Database {
                        operation: "decode_approval_server_id",
                        source: e,
                    }
                })?;
                let expected_sha: String = payload_row.try_get("", "payload_sha256").map_err(|e| {
                    SshServerError::Database {
                        operation: "decode_approval_sha256",
                        source: e,
                    }
                })?;
                let encrypted_payload: Option<String> =
                    payload_row.try_get("", "encrypted_payload").map_err(|e| {
                        SshServerError::Database {
                            operation: "decode_approval_encrypted_payload",
                            source: e,
                        }
                    })?;
                let summary_raw: String =
                    payload_row.try_get("", "summary_json").unwrap_or_default();
                let summary_val: serde_json::Value =
                    serde_json::from_str(&summary_raw).unwrap_or(serde_json::Value::Null);

                let enc = encrypted_payload.ok_or_else(|| SshServerError::ApprovalStateConflict {
                    approval_id: approval_id.to_string(),
                    state: "failed".to_string(),
                    reason: "Encrypted payload has already been scrubbed".to_string(),
                })?;
                let plaintext = Zeroizing::new(self.encryption.decrypt_string(&enc).map_err(|e| {
                    SshServerError::Crypto {
                        operation: "decrypt_action_payload",
                        reason: e.to_string(),
                    }
                })?);

                if sha256_hex(plaintext.as_bytes()) != expected_sha {
                    return Err(SshServerError::ApprovalStateConflict {
                        approval_id: approval_id.to_string(),
                        state: "failed".to_string(),
                        reason: "Action payload SHA-256 integrity check failed".to_string(),
                    });
                }

                let action: RemoteDockerAction =
                    serde_json::from_str(&plaintext).map_err(|e| SshServerError::Validation {
                        field: "action",
                        reason: format!("Corrupted action payload: {e}"),
                    })?;

                let stored = self.load_stored_server(server_id).await?;
                let expected_fp = stored
                    .view
                    .host_key_fingerprint
                    .clone()
                    .ok_or(SshServerError::HostKeyUnverified { server_id })?;

                // Enforce strict binding to the reviewed server config_version and host key fingerprint.
                if let Some(captured_ver) = summary_val
                    .get("target_server_config_version")
                    .and_then(serde_json::Value::as_i64)
                {
                    if stored.view.config_version != captured_ver {
                        return Err(SshServerError::Conflict {
                            identifier: approval_id.to_string(),
                            reason: format!(
                                "Server configuration changed (version {captured_ver} -> {}) after approval was requested",
                                stored.view.config_version
                            ),
                        });
                    }
                }
                if let Some(captured_fp) = summary_val
                    .get("target_host_key_fingerprint")
                    .and_then(serde_json::Value::as_str)
                {
                    if captured_fp != expected_fp {
                        return Err(SshServerError::Conflict {
                            identifier: approval_id.to_string(),
                            reason: "Server pinned host key changed after approval was requested"
                                .to_string(),
                        });
                    }
                }

                let addr = resolve_ssh_target(&stored.view.host, stored.view.port).await?;
                let (credentials, redactor) = self.decrypt_credentials(&stored)?;

                let cmd_result = self
                    .ssh_pool
                    .execute_docker_action(
                        server_id,
                        addr,
                        &expected_fp,
                        &stored.view.username,
                        &credentials,
                        &action,
                        &redactor,
                    )
                    .await?;

                Ok((action, cmd_result, redactor))
            }
            .await;

        let finished_at = Utc::now().to_rfc3339();
        match step_result {
            Ok((action, cmd_result, redactor)) => {
                self.finalize_approval_outcome(approval_id, &action, cmd_result, &redactor)
                    .await
            }
            Err(err) => {
                let fallback_redactor = SecretRedactor::default();
                let safe_err = fallback_redactor.redact(&err.to_string());
                let _ = self
                    .db
                    .execute_raw(Statement::from_sql_and_values(
                        DatabaseBackend::Sqlite,
                        "UPDATE ssh_action_approvals
                         SET status = 'failed', encrypted_payload = NULL,
                             error_message = ?1, updated_at = ?2
                         WHERE id = ?3",
                        [safe_err.into(), finished_at.into(), approval_id.into()],
                    ))
                    .await;
                if let SshServerError::HostKeyMismatch { server_id, .. } = &err {
                    self.notify_routes_changed("ssh_server_host_key_mismatch", *server_id)
                        .await;
                }
                Err(err)
            }
        }
    }

    /// Persist the final outcome of an approved remote action.
    ///
    /// Exit code `0` records `'executed'` with `error_message = NULL`; any
    /// non-zero exit code records `'failed'` with a bounded, redacted summary
    /// derived from `stderr` (except `ContainerLogs`, which records only a
    /// non-sensitive exit status notice so container stderr is never persisted).
    /// Raw `ContainerLogs` output is never persisted at rest, while the live
    /// HTTP response still returns the redacted output.
    async fn finalize_approval_outcome(
        &self,
        approval_id: &str,
        action: &RemoteDockerAction,
        cmd_result: RemoteCommandResult,
        redactor: &SecretRedactor,
    ) -> Result<SshActionApprovalView, SshServerError> {
        let finished_at = Utc::now().to_rfc3339();
        let safe_result = RemoteCommandResult {
            exit_code: cmd_result.exit_code,
            stdout: redactor.redact(&cmd_result.stdout),
            stderr: redactor.redact(&cmd_result.stderr),
            truncated: cmd_result.truncated,
        };
        let (status, error_message) = if safe_result.exit_code == 0 {
            ("executed", None)
        } else if matches!(action, RemoteDockerAction::ContainerLogs { .. }) {
            (
                "failed",
                Some(format!(
                    "Remote container logs command exited with status {} (container logs are not stored in the database; see approval response)",
                    safe_result.exit_code
                )),
            )
        } else {
            (
                "failed",
                Some(build_nonzero_exit_error_message(
                    safe_result.exit_code,
                    &safe_result.stderr,
                    redactor,
                )),
            )
        };
        // Avoid persisting raw arbitrary container logs at rest; return them only in the
        // live response to the approving administrator and persist a non-sensitive notice.
        let persisted_result = match action {
            RemoteDockerAction::ContainerLogs { .. } => RemoteCommandResult {
                exit_code: safe_result.exit_code,
                stdout: CONTAINER_LOGS_REDACTION_NOTICE.to_string(),
                stderr: String::new(),
                truncated: safe_result.truncated,
            },
            _ => safe_result.clone(),
        };
        let result_json =
            serde_json::to_string(&persisted_result).unwrap_or_else(|_| "{}".to_string());
        let exec = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = ?1, encrypted_payload = NULL,
                     result_json = ?2, error_message = ?3, updated_at = ?4
                 WHERE id = ?5 AND status = 'approved'",
                [
                    status.into(),
                    result_json.into(),
                    error_message.into(),
                    finished_at.into(),
                    approval_id.into(),
                ],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "finalize_ssh_action_approval",
                source: e,
            })?;
        if exec.rows_affected() == 0 {
            tracing::warn!(
                approval_id,
                target_status = status,
                "Skipped finalizing SSH action approval because it is no longer in 'approved' state"
            );
        }
        let mut view = self.get_approval(approval_id).await?;
        view.result = Some(safe_result);
        Ok(view)
    }

    /// Reject a pending approval and immediately scrub its encrypted payload.
    pub async fn reject_approval(
        &self,
        approval_id: &str,
        reviewer_user_id: i32,
    ) -> Result<SshActionApprovalView, SshServerError> {
        let now = Utc::now().to_rfc3339();
        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'rejected', encrypted_payload = NULL,
                     approved_by_user_id = ?1, approved_at = ?2, updated_at = ?2
                 WHERE id = ?3 AND status = 'pending'",
                [reviewer_user_id.into(), now.into(), approval_id.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "reject_ssh_action_approval",
                source: e,
            })?;
        if res.rows_affected() == 0 {
            let current = self.get_approval(approval_id).await?;
            return Err(SshServerError::ApprovalStateConflict {
                approval_id: approval_id.to_string(),
                state: current.status,
                reason: "Only pending approvals can be rejected".to_string(),
            });
        }
        self.get_approval(approval_id).await
    }

    /// Mark expired pending approvals as `'expired'`, mark abandoned in-flight `'approved'`
    /// rows older than `ABANDONED_APPROVAL_TIMEOUT_MINUTES` (15 minutes) as `'failed'`,
    /// and scrub their encrypted payloads.
    ///
    /// Worst-case execution budget before finalize runs:
    /// transfer queue (30s) + connect (15s) + auth (30s) + channel/exec (30s)
    /// + stdin chunks (120s) + `COMPOSE_ACTION_TIMEOUT` (600s) = 825s < 900s (15m).
    pub async fn sweep_expired_approvals(&self) -> Result<u64, SshServerError> {
        const ABANDONED_APPROVAL_TIMEOUT_MINUTES: i64 = 15;
        let now = Utc::now();
        let now_str = now.to_rfc3339();
        let stale_cutoff =
            (now - chrono::Duration::minutes(ABANDONED_APPROVAL_TIMEOUT_MINUTES)).to_rfc3339();
        let res_pending = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'expired', encrypted_payload = NULL, updated_at = ?1
                 WHERE status = 'pending' AND expires_at <= ?1",
                [now_str.clone().into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "sweep_expired_ssh_approvals",
                source: e,
            })?;
        let res_abandoned = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'failed',
                     encrypted_payload = NULL,
                     error_message = 'Execution timed out or was interrupted; remote outcome unknown — verify state before retrying',
                     updated_at = ?1
                 WHERE status = 'approved' AND updated_at <= ?2",
                [now_str.into(), stale_cutoff.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "sweep_abandoned_ssh_approvals",
                source: e,
            })?;
        Ok(res_pending.rows_affected() + res_abandoned.rows_affected())
    }

    /// Recover any `'approved'` rows left behind by a prior crash/restart without replaying them.
    pub async fn recover_abandoned_approvals(&self) -> Result<u64, SshServerError> {
        let now_str = Utc::now().to_rfc3339();
        let res = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE ssh_action_approvals
                 SET status = 'failed',
                     encrypted_payload = NULL,
                     error_message = 'Execution interrupted by server restart; remote outcome unknown — verify state before retrying',
                     updated_at = ?1
                 WHERE status = 'approved'",
                [now_str.into()],
            ))
            .await
            .map_err(|e| SshServerError::Database {
                operation: "recover_abandoned_ssh_approvals",
                source: e,
            })?;
        Ok(res.rows_affected())
    }
}

fn build_nonzero_exit_error_message(
    exit_code: u32,
    stderr: &str,
    redactor: &SecretRedactor,
) -> String {
    let redacted = redactor.redact(stderr);
    let trimmed = redacted.trim();
    if trimmed.is_empty() {
        return format!("Remote command exited with code {exit_code}");
    }
    let prefix = format!("Remote command exited with code {exit_code}: ");
    let budget = MAX_APPROVAL_ERROR_CHARS.saturating_sub(prefix.chars().count());
    if budget == 0 {
        return prefix
            .trim_end()
            .chars()
            .take(MAX_APPROVAL_ERROR_CHARS)
            .collect();
    }
    let total_chars = trimmed.chars().count();
    if total_chars <= budget {
        return format!("{prefix}{trimmed}");
    }
    const ELLIPSIS: &str = "...";
    let ellipsis_chars = ELLIPSIS.chars().count();
    if budget <= ellipsis_chars {
        let tail: String = trimmed
            .chars()
            .skip(total_chars.saturating_sub(budget))
            .collect();
        return format!("{prefix}{tail}");
    }
    let keep_chars = budget - ellipsis_chars;
    let tail: String = trimmed.chars().skip(total_chars - keep_chars).collect();
    format!("{prefix}{ELLIPSIS}{tail}")
}

fn build_action_summary(action: &RemoteDockerAction) -> Result<serde_json::Value, SshServerError> {
    match action {
        RemoteDockerAction::ContainerRestart { container } => {
            let c = validate_container_ref(container)?;
            Ok(serde_json::json!({
                "action_type": "container_restart",
                "container": c,
            }))
        }
        RemoteDockerAction::ContainerLogs { container, tail } => {
            let c = validate_container_ref(container)?;
            Ok(serde_json::json!({
                "action_type": "container_logs",
                "container": c,
                "tail": (*tail).clamp(1, 500),
            }))
        }
        RemoteDockerAction::ComposeUp {
            project_slug,
            compose_yaml,
        } => {
            let summary = validate_and_summarize_compose(project_slug, compose_yaml)?;
            Ok(serde_json::json!({
                "action_type": "compose_up",
                "compose": summary,
            }))
        }
        RemoteDockerAction::ComposeDown { project_slug } => {
            let slug = validate_managed_slug(project_slug)?;
            Ok(serde_json::json!({
                "action_type": "compose_down",
                "project_slug": slug,
            }))
        }
        RemoteDockerAction::ComposePull {
            project_slug,
            compose_yaml,
        } => {
            let summary = validate_and_summarize_compose(project_slug, compose_yaml)?;
            Ok(serde_json::json!({
                "action_type": "compose_pull",
                "compose": summary,
            }))
        }
    }
}

fn sanitize_tags(tags: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = tags
        .into_iter()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty() && t.len() <= 32 && !t.chars().any(|c| c.is_control()))
        .take(16)
        .collect();
    out.sort();
    out.dedup();
    out
}

fn map_unique_or_db_err(identifier: &str, op: &'static str, source: sea_orm::DbErr) -> SshServerError {
    let msg = source.to_string();
    if msg.contains("UNIQUE") || msg.contains("unique") {
        SshServerError::Conflict {
            identifier: identifier.to_string(),
            reason: "An SSH server with the same name or host:port already exists".to_string(),
        }
    } else {
        SshServerError::Database {
            operation: op,
            source,
        }
    }
}

fn parse_rfc3339_utc(raw: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(raw)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}

fn decode_stored_server(row: &sea_orm::QueryResult) -> Result<StoredSshServer, SshServerError> {
    let decode_err = |source| SshServerError::Database {
        operation: "decode_ssh_server_row",
        source,
    };
    let id: i32 = row.try_get("", "id").map_err(decode_err)?;
    let name: String = row.try_get("", "name").map_err(decode_err)?;
    let host: String = row.try_get("", "host").map_err(decode_err)?;
    let port_i32: i32 = row.try_get("", "port").map_err(decode_err)?;
    let username: String = row.try_get("", "username").map_err(decode_err)?;
    let auth_type_raw: String = row.try_get("", "auth_type").map_err(decode_err)?;
    let encrypted_credential: String = row
        .try_get("", "encrypted_credential")
        .map_err(decode_err)?;
    let encrypted_passphrase: Option<String> = row
        .try_get("", "encrypted_passphrase")
        .map_err(decode_err)?;
    let host_key_algorithm: Option<String> =
        row.try_get("", "host_key_algorithm").map_err(decode_err)?;
    let host_key_fingerprint: Option<String> = row
        .try_get("", "host_key_fingerprint")
        .map_err(decode_err)?;
    let host_key_verified_at: Option<String> = row
        .try_get("", "host_key_verified_at")
        .map_err(decode_err)?;
    let config_version: i64 = row.try_get("", "config_version").map_err(decode_err)?;
    let status: String = row.try_get("", "status").map_err(decode_err)?;
    let last_error: Option<String> = row.try_get("", "last_error").map_err(decode_err)?;
    let last_inspected_at: Option<String> =
        row.try_get("", "last_inspected_at").map_err(decode_err)?;
    let inspection_json: Option<String> =
        row.try_get("", "inspection_json").map_err(decode_err)?;
    let tags_json: String = row.try_get("", "tags_json").map_err(decode_err)?;
    let published_bind_ip: Option<String> = row.try_get("", "published_bind_ip").ok().flatten();
    let allow_public_port_bind: bool = row
        .try_get::<bool>("", "allow_public_port_bind")
        .or_else(|_| row.try_get::<i64>("", "allow_public_port_bind").map(|v| v != 0))
        .unwrap_or(false);
    let compose_root_dir: Option<String> = row.try_get("", "compose_root_dir").ok().flatten();
    let created_at: String = row.try_get("", "created_at").map_err(decode_err)?;
    let updated_at: String = row.try_get("", "updated_at").map_err(decode_err)?;

    let inspection = inspection_json
        .as_deref()
        .and_then(|s| serde_json::from_str::<ServerInspection>(s).ok());
    let tags = serde_json::from_str::<Vec<String>>(&tags_json).unwrap_or_default();

    Ok(StoredSshServer {
        view: SshServerView {
            id,
            name,
            host,
            port: u16::try_from(port_i32).unwrap_or(DEFAULT_SSH_PORT),
            username,
            auth_type: SshAuthType::parse(&auth_type_raw)?,
            has_credential: !encrypted_credential.is_empty(),
            has_passphrase: encrypted_passphrase.is_some(),
            host_key_algorithm,
            host_key_fingerprint,
            host_key_verified_at: host_key_verified_at.as_deref().map(parse_rfc3339_utc),
            config_version,
            status,
            last_error,
            last_inspected_at: last_inspected_at.as_deref().map(parse_rfc3339_utc),
            inspection,
            tags,
            published_bind_ip,
            allow_public_port_bind,
            compose_root_dir,
            created_at: parse_rfc3339_utc(&created_at),
            updated_at: parse_rfc3339_utc(&updated_at),
        },
        encrypted_credential,
        encrypted_passphrase,
    })
}

fn decode_approval_view(row: &sea_orm::QueryResult) -> Result<SshActionApprovalView, SshServerError> {
    let decode_err = |source| SshServerError::Database {
        operation: "decode_ssh_approval_row",
        source,
    };
    let id: String = row.try_get("", "id").map_err(decode_err)?;
    let server_id: i32 = row.try_get("", "server_id").map_err(decode_err)?;
    let server_name: Option<String> = row.try_get("", "server_name").ok();
    let action_type: String = row.try_get("", "action_type").map_err(decode_err)?;
    let payload_sha256: String = row.try_get("", "payload_sha256").map_err(decode_err)?;
    let summary_json: String = row.try_get("", "summary_json").map_err(decode_err)?;
    let requested_by_user_id: i32 = row
        .try_get("", "requested_by_user_id")
        .map_err(decode_err)?;
    let requested_via: String = row.try_get("", "requested_via").map_err(decode_err)?;
    let status: String = row.try_get("", "status").map_err(decode_err)?;
    let approved_by_user_id: Option<i32> = row
        .try_get("", "approved_by_user_id")
        .map_err(decode_err)?;
    let approved_at: Option<String> = row.try_get("", "approved_at").map_err(decode_err)?;
    let result_json: Option<String> = row.try_get("", "result_json").map_err(decode_err)?;
    let error_message: Option<String> = row.try_get("", "error_message").map_err(decode_err)?;
    let expires_at: String = row.try_get("", "expires_at").map_err(decode_err)?;
    let created_at: String = row.try_get("", "created_at").map_err(decode_err)?;
    let updated_at: String = row.try_get("", "updated_at").map_err(decode_err)?;

    Ok(SshActionApprovalView {
        id,
        server_id,
        server_name,
        action_type,
        payload_sha256,
        summary: serde_json::from_str(&summary_json).unwrap_or_else(|_| serde_json::json!({})),
        requested_by_user_id,
        requested_via,
        status,
        approved_by_user_id,
        approved_at: approved_at.as_deref().map(parse_rfc3339_utc),
        result: result_json
            .as_deref()
            .and_then(|s| serde_json::from_str::<RemoteCommandResult>(s).ok()),
        error_message,
        expires_at: parse_rfc3339_utc(&expires_at),
        created_at: parse_rfc3339_utc(&created_at),
        updated_at: parse_rfc3339_utc(&updated_at),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm_migration::MigratorTrait;
    use tempfile::TempDir;

    async fn setup_service() -> (TempDir, Arc<DatabaseConnection>, SshServerService) {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("connect turso"),
        );
        webcasa_migrations::Migrator::up(db.as_ref(), None)
            .await
            .expect("run migrations");
        let encryption = Arc::new(
            EncryptionService::new("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
                .expect("encryption service"),
        );
        let svc = SshServerService::new(db.clone(), encryption);
        (dir, db, svc)
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn create_update_endpoint_invalidates_host_key_and_encrypts_approval_payload() {
        let (_dir, db, svc) = setup_service().await;
        let fp = "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU";

        let created = svc
            .create_server(CreateSshServerInput {
                name: "edge-01".to_string(),
                host: "10.0.1.10".to_string(),
                port: Some(22),
                username: "ops".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("TopSecretPassword#99".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(fp.to_string()),
                tags: vec!["prod".to_string()],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");
        assert!(created.has_credential);
        assert_eq!(created.config_version, 1);
        assert_eq!(created.host_key_fingerprint.as_deref(), Some(fp));

        // Verify stored credential is encrypted, never plaintext.
        let raw_row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT encrypted_credential FROM ssh_servers WHERE id = ?1",
                [created.id.into()],
            ))
            .await
            .expect("select raw")
            .expect("row");
        let raw_cred: String = raw_row.try_get("", "encrypted_credential").expect("cred");
        assert!(!raw_cred.contains("TopSecretPassword#99"));

        // Request an action approval containing a Compose secret and ensure plaintext is NOT in DB.
        let approval = svc
            .request_action_approval(
                created.id,
                RemoteDockerAction::ComposeUp {
                    project_slug: "demo-app".to_string(),
                    compose_yaml: "services:\n  web:\n    image: nginx:alpine\n    environment:\n      DB_PASSWORD: UltraSecretDbPass\n".to_string(),
                },
                1,
                "mcp",
            )
            .await
            .expect("request approval");
        assert_eq!(approval.status, "pending");
        let approval_row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT encrypted_payload, summary_json FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.clone().into()],
            ))
            .await
            .expect("select approval")
            .expect("row");
        let enc_payload: String = approval_row.try_get("", "encrypted_payload").expect("enc");
        let summary_json: String = approval_row.try_get("", "summary_json").expect("summary");
        assert!(!enc_payload.contains("UltraSecretDbPass"));
        assert!(!summary_json.contains("UltraSecretDbPass"));

        // Rejecting scrubs encrypted_payload immediately.
        let rejected = svc
            .reject_approval(&approval.id, 1)
            .await
            .expect("reject approval");
        assert_eq!(rejected.status, "rejected");
        let scrubbed = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT encrypted_payload FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.clone().into()],
            ))
            .await
            .expect("select scrubbed")
            .expect("row");
        let after_payload: Option<String> = scrubbed.try_get("", "encrypted_payload").expect("opt");
        assert!(after_payload.is_none());

        // Changing host must bump config_version and clear pinned host key.
        let updated = svc
            .update_server(
                created.id,
                UpdateSshServerInput {
                    name: None,
                    host: Some("10.0.1.11".to_string()),
                    port: None,
                    username: None,
                    auth_type: None,
                    credential: None,
                    passphrase: None,
                    host_key_algorithm: None,
                    host_key_fingerprint: None,
                    tags: None,
                    published_bind_ip: None,
                    allow_public_port_bind: None,
                    compose_root_dir: None,
                },
            )
            .await
            .expect("update host");
        assert_eq!(updated.config_version, 2);
        assert_eq!(updated.status, "pending_verification");
        assert!(updated.host_key_fingerprint.is_none());

        // Inspecting without verified host key must fail with HostKeyUnverified.
        let err = svc
            .inspect_server(created.id)
            .await
            .expect_err("unverified server must not be inspected");
        assert!(matches!(err, SshServerError::HostKeyUnverified { .. }));

        // Re-pin fingerprint, propose an action, then mutate server config -> pending approval is invalidated & scrubbed.
        let repinned = svc
            .update_server(
                created.id,
                UpdateSshServerInput {
                    name: None,
                    host: None,
                    port: None,
                    username: None,
                    auth_type: None,
                    credential: None,
                    passphrase: None,
                    host_key_algorithm: Some("ssh-ed25519".to_string()),
                    host_key_fingerprint: Some(
                        "SHA256:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB".to_string(),
                    ),
                    tags: None,
                    published_bind_ip: None,
                    allow_public_port_bind: None,
                    compose_root_dir: None,
                },
            )
            .await
            .expect("repin");
        let bound_approval = svc
            .request_action_approval(
                repinned.id,
                RemoteDockerAction::ContainerRestart {
                    container: "demo-app".to_string(),
                },
                1,
                "mcp",
            )
            .await
            .expect("propose action");
        assert_eq!(
            bound_approval.summary["target_server_config_version"],
            serde_json::json!(repinned.config_version)
        );
        // Updating server invalidates pending approval and scrubs payload.
        let _ = svc
            .update_server(
                repinned.id,
                UpdateSshServerInput {
                    name: Some("prod-app-01-renamed".to_string()),
                    host: None,
                    port: None,
                    username: None,
                    auth_type: None,
                    credential: None,
                    passphrase: None,
                    host_key_algorithm: None,
                    host_key_fingerprint: None,
                    tags: None,
                    published_bind_ip: None,
                    allow_public_port_bind: None,
                    compose_root_dir: None,
                },
            )
            .await
            .expect("rename server");
        let invalidated = svc.get_approval(&bound_approval.id).await.expect("get invalidated");
        assert_eq!(invalidated.status, "expired");
        let approve_err = svc
            .approve_and_execute(&bound_approval.id, 1)
            .await
            .expect_err("invalidated approval must not execute");
        assert!(matches!(approve_err, SshServerError::ApprovalStateConflict { .. }));

        // Failed pre-execution check transitions claimed approval to 'failed' and scrubs encrypted_payload.
        let fail_approval = svc
            .request_action_approval(
                repinned.id,
                RemoteDockerAction::ContainerRestart {
                    container: "demo-app".to_string(),
                },
                1,
                "mcp",
            )
            .await
            .expect("propose failing action");
        // Tamper payload hash in DB to simulate integrity error after claim.
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET payload_sha256 = 'deadbeef' WHERE id = ?1",
            [fail_approval.id.clone().into()],
        ))
        .await
        .expect("tamper hash");
        let _ = svc
            .approve_and_execute(&fail_approval.id, 1)
            .await
            .expect_err("tampered approval must fail");
        let failed_view = svc.get_approval(&fail_approval.id).await.expect("get failed");
        assert_eq!(failed_view.status, "failed");
        let scrubbed_row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT encrypted_payload FROM ssh_action_approvals WHERE id = ?1",
                [fail_approval.id.clone().into()],
            ))
            .await
            .expect("select scrubbed")
            .expect("row");
        let enc_after: Option<String> = scrubbed_row.try_get("", "encrypted_payload").expect("opt");
        assert!(enc_after.is_none());
    }

    #[tokio::test]
    async fn delete_server_blocks_with_conflict_while_referenced_by_container_or_config() {
        let (_dir, db, svc) = setup_service().await;
        let fp = "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU";
        let created = svc
            .create_server(CreateSshServerInput {
                name: "prod-ssh-01".to_string(),
                host: "10.0.1.25".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret-pass".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(fp.to_string()),
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");

        // Reference from a non-deleted project's deployment_config.
        let now = Utc::now().to_rfc3339();
        let cfg = serde_json::to_string(&webcasa_entities::deployment_config::DeploymentConfig {
            target_ssh_server_id: Some(created.id),
            ..Default::default()
        })
        .unwrap();
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "INSERT INTO projects (name, slug, repo_name, repo_owner, directory, main_branch, preset, created_at, updated_at, is_deleted, deployment_config)
             VALUES ('demo-ssh-proj', 'demo-ssh-proj', 'repo', 'owner', '.', 'main', 'dockerfile', ?1, ?1, 0, ?2)",
            [now.clone().into(), cfg.into()],
        ))
        .await
        .expect("insert project");

        let err = svc
            .delete_server(created.id)
            .await
            .expect_err("must block deletion while referenced by project");
        assert!(matches!(err, SshServerError::Conflict { .. }), "{err:?}");
        assert!(err.to_string().contains("demo-ssh-proj"));

        // Clear project reference -> deletion now succeeds.
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE projects SET deployment_config = '{}' WHERE slug = 'demo-ssh-proj'",
            [],
        ))
        .await
        .expect("clear config");

        svc.delete_server(created.id)
            .await
            .expect("delete succeeds once unreferenced");
    }

    async fn create_test_verified_server(svc: &SshServerService, name: &str) -> SshServerView {
        svc.create_server(CreateSshServerInput {
            name: name.to_string(),
            host: "10.0.2.10".to_string(),
            port: Some(22),
            username: "deploy".to_string(),
            auth_type: SshAuthType::Password,
            credential: Zeroizing::new("SshSecretValue#42".to_string()),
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
        .expect("create server")
    }

    #[tokio::test]
    async fn finalize_approval_outcome_records_executed_for_zero_exit() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "ok-node").await;
        let action = RemoteDockerAction::ComposeUp {
            project_slug: "demo-app".to_string(),
            compose_yaml: "services:\n  web:\n    image: nginx:alpine\n".to_string(),
        };
        let approval = svc
            .request_action_approval(server.id, action.clone(), 1, "api")
            .await
            .expect("request approval");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved' WHERE id = ?1",
            [approval.id.clone().into()],
        ))
        .await
        .expect("mark approved");
        let redactor = SecretRedactor::new(["TopSecretToken123".to_string()]);

        let view = svc
            .finalize_approval_outcome(
                &approval.id,
                &action,
                RemoteCommandResult {
                    exit_code: 0,
                    stdout: "Container demo-app started".to_string(),
                    stderr: String::new(),
                    truncated: false,
                },
                &redactor,
            )
            .await
            .expect("finalize ok");

        assert_eq!(view.status, "executed");
        assert!(view.error_message.is_none());
        let result = view.result.expect("result present");
        assert_eq!(result.exit_code, 0);
        assert_eq!(result.stdout, "Container demo-app started");
        assert!(!result.truncated);

        let row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT status, error_message, encrypted_payload, result_json FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.into()],
            ))
            .await
            .expect("select row")
            .expect("row exists");
        assert_eq!(row.try_get::<String>("", "status").unwrap(), "executed");
        assert!(row.try_get::<Option<String>>("", "error_message").unwrap().is_none());
        assert!(row.try_get::<Option<String>>("", "encrypted_payload").unwrap().is_none());
        let persisted: RemoteCommandResult =
            serde_json::from_str(&row.try_get::<String>("", "result_json").unwrap()).unwrap();
        assert_eq!(persisted.exit_code, 0);
        assert_eq!(persisted.stdout, "Container demo-app started");
    }

    #[tokio::test]
    async fn finalize_approval_outcome_records_failed_with_redacted_bounded_stderr() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "fail-node").await;
        let action = RemoteDockerAction::ComposeUp {
            project_slug: "demo-app".to_string(),
            compose_yaml: "services:\n  web:\n    image: nginx:alpine\n".to_string(),
        };
        let redactor = SecretRedactor::new(["UltraSecretPass#99".to_string()]);

        // 1. Non-zero exit with stderr containing a secret -> failed, redacted error + full redacted result.
        let approval = svc
            .request_action_approval(server.id, action.clone(), 1, "api")
            .await
            .expect("request approval");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved' WHERE id = ?1",
            [approval.id.clone().into()],
        ))
        .await
        .expect("mark approved");
        let view = svc
            .finalize_approval_outcome(
                &approval.id,
                &action,
                RemoteCommandResult {
                    exit_code: 1,
                    stdout: "pulling image\n".to_string(),
                    stderr: "auth failed with UltraSecretPass#99\nError: compose up failed".to_string(),
                    truncated: false,
                },
                &redactor,
            )
            .await
            .expect("finalize failed");
        assert_eq!(view.status, "failed");
        let err = view.error_message.expect("error_message present");
        assert!(err.contains("exited with code 1"), "{err}");
        assert!(err.contains("compose up failed"), "{err}");
        assert!(err.contains("[REDACTED]"), "{err}");
        assert!(!err.contains("UltraSecretPass#99"), "{err}");
        let result = view.result.expect("result present");
        assert_eq!(result.exit_code, 1);
        assert_eq!(result.stdout, "pulling image\n");
        assert!(!result.stderr.contains("UltraSecretPass#99"));

        let row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT status, error_message, encrypted_payload, result_json FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.into()],
            ))
            .await
            .expect("select row")
            .expect("row exists");
        assert_eq!(row.try_get::<String>("", "status").unwrap(), "failed");
        assert!(row.try_get::<Option<String>>("", "encrypted_payload").unwrap().is_none());
        let db_err = row.try_get::<Option<String>>("", "error_message").unwrap().unwrap();
        assert!(!db_err.contains("UltraSecretPass#99"));
        let persisted: RemoteCommandResult =
            serde_json::from_str(&row.try_get::<String>("", "result_json").unwrap()).unwrap();
        assert_eq!(persisted.exit_code, 1);
        assert!(!persisted.stderr.contains("UltraSecretPass#99"));

        // 2. Empty stderr -> clean fallback message with exit code.
        let empty_err_msg = build_nonzero_exit_error_message(127, "   \n  ", &redactor);
        assert_eq!(empty_err_msg, "Remote command exited with code 127");

        // 3. Oversized UTF-8 stderr -> strictly bounded to MAX_APPROVAL_ERROR_CHARS, keeping tail.
        let long_stderr = format!("{}中文结尾错误", "x".repeat(1500));
        let bounded = build_nonzero_exit_error_message(2, &long_stderr, &redactor);
        assert!(bounded.chars().count() <= MAX_APPROVAL_ERROR_CHARS);
        assert!(bounded.contains("exited with code 2: ..."));
        assert!(bounded.ends_with("中文结尾错误"));
    }

    #[tokio::test]
    async fn finalize_approval_outcome_returns_redacted_container_logs_without_persisting() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "logs-node").await;
        let action = RemoteDockerAction::ContainerLogs {
            container: "demo-web".to_string(),
            tail: 50,
        };
        let approval = svc
            .request_action_approval(server.id, action.clone(), 1, "api")
            .await
            .expect("request approval");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved' WHERE id = ?1",
            [approval.id.clone().into()],
        ))
        .await
        .expect("mark approved");
        let redactor = SecretRedactor::new(["LiveLogSecret#77".to_string()]);

        let view = svc
            .finalize_approval_outcome(
                &approval.id,
                &action,
                RemoteCommandResult {
                    exit_code: 0,
                    stdout: "GET /health 200\ntoken=LiveLogSecret#77\n".to_string(),
                    stderr: String::new(),
                    truncated: true,
                },
                &redactor,
            )
            .await
            .expect("finalize logs");

        assert_eq!(view.status, "executed");
        assert!(view.error_message.is_none());
        let live_result = view.result.expect("live logs returned");
        assert_eq!(live_result.exit_code, 0);
        assert!(live_result.truncated);
        assert!(live_result.stdout.contains("GET /health 200"));
        assert!(live_result.stdout.contains("[REDACTED]"));
        assert!(!live_result.stdout.contains("LiveLogSecret#77"));

        let row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT result_json FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.into()],
            ))
            .await
            .expect("select logs row")
            .expect("row exists");
        let raw_json: String = row.try_get("", "result_json").unwrap();
        assert!(!raw_json.contains("GET /health 200"));
        assert!(!raw_json.contains("LiveLogSecret#77"));
        let persisted: RemoteCommandResult = serde_json::from_str(&raw_json).unwrap();
        assert_eq!(persisted.stdout, CONTAINER_LOGS_REDACTION_NOTICE);
        assert!(persisted.stderr.is_empty());
        assert!(persisted.truncated);
    }

    #[tokio::test]
    async fn finalize_approval_outcome_does_not_persist_container_logs_stderr_on_failure() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "logs-fail-node").await;
        let action = RemoteDockerAction::ContainerLogs {
            container: "demo-web".to_string(),
            tail: 50,
        };
        let approval = svc
            .request_action_approval(server.id, action.clone(), 1, "api")
            .await
            .expect("request approval");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved' WHERE id = ?1",
            [approval.id.clone().into()],
        ))
        .await
        .expect("mark approved");
        let redactor = SecretRedactor::new(["LiveStderrSecret#88".to_string()]);

        let view = svc
            .finalize_approval_outcome(
                &approval.id,
                &action,
                RemoteCommandResult {
                    exit_code: 1,
                    stdout: "GET /health 200\n".to_string(),
                    stderr: "FATAL container panic token=LiveStderrSecret#88 raw_container_line\n"
                        .to_string(),
                    truncated: false,
                },
                &redactor,
            )
            .await
            .expect("finalize failed logs");

        assert_eq!(view.status, "failed");
        let expected_err =
            "Remote container logs command exited with status 1 (container logs are not stored in the database; see approval response)";
        assert_eq!(view.error_message.as_deref(), Some(expected_err));

        let live_result = view.result.expect("live logs result returned");
        assert_eq!(live_result.exit_code, 1);
        assert!(live_result.stderr.contains("FATAL container panic"));
        assert!(live_result.stderr.contains("[REDACTED]"));
        assert!(!live_result.stderr.contains("LiveStderrSecret#88"));

        let row = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT status, error_message, result_json FROM ssh_action_approvals WHERE id = ?1",
                [approval.id.into()],
            ))
            .await
            .expect("select failed logs row")
            .expect("row exists");
        assert_eq!(row.try_get::<String>("", "status").unwrap(), "failed");
        let db_err = row
            .try_get::<Option<String>>("", "error_message")
            .unwrap()
            .unwrap();
        assert_eq!(db_err, expected_err);
        assert!(!db_err.contains("raw_container_line"));
        assert!(!db_err.contains("FATAL container panic"));
        assert!(!db_err.contains("LiveStderrSecret#88"));

        let raw_json: String = row.try_get("", "result_json").unwrap();
        assert!(!raw_json.contains("GET /health 200"));
        assert!(!raw_json.contains("raw_container_line"));
        assert!(!raw_json.contains("FATAL container panic"));
        assert!(!raw_json.contains("LiveStderrSecret#88"));
        let persisted: RemoteCommandResult = serde_json::from_str(&raw_json).unwrap();
        assert_eq!(persisted.exit_code, 1);
        assert_eq!(persisted.stdout, CONTAINER_LOGS_REDACTION_NOTICE);
        assert!(persisted.stderr.is_empty());
    }

    #[tokio::test]
    async fn update_server_requires_new_credential_when_switching_auth_type() {
        let (_dir, _db, svc) = setup_service().await;
        let created = svc
            .create_server(CreateSshServerInput {
                name: "auth-switch-node".to_string(),
                host: "10.0.2.20".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::PrivateKey,
                credential: Zeroizing::new("fake-private-key".to_string()),
                passphrase: None,
                host_key_algorithm: None,
                host_key_fingerprint: None,
                tags: vec![],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");

        let err = svc
            .update_server(
                created.id,
                UpdateSshServerInput {
                    name: None,
                    host: None,
                    port: None,
                    username: None,
                    auth_type: Some(SshAuthType::Password),
                    credential: None,
                    passphrase: None,
                    host_key_algorithm: None,
                    host_key_fingerprint: None,
                    tags: None,
                    published_bind_ip: None,
                    allow_public_port_bind: None,
                    compose_root_dir: None,
                },
            )
            .await
            .expect_err("switching auth_type without credential must fail");
        assert!(matches!(
            err,
            SshServerError::Validation {
                field: "credential",
                ..
            }
        ));

        let updated = svc
            .update_server(
                created.id,
                UpdateSshServerInput {
                    name: None,
                    host: None,
                    port: None,
                    username: None,
                    auth_type: Some(SshAuthType::Password),
                    credential: Some(Zeroizing::new("new-password-secret".to_string())),
                    passphrase: None,
                    host_key_algorithm: None,
                    host_key_fingerprint: None,
                    tags: None,
                    published_bind_ip: None,
                    allow_public_port_bind: None,
                    compose_root_dir: None,
                },
            )
            .await
            .expect("switching auth_type with new credential must succeed");
        assert_eq!(updated.auth_type, SshAuthType::Password);
    }

    #[tokio::test]
    async fn finalize_approval_outcome_does_not_overwrite_swept_terminal_row() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "race-node").await;
        let action = RemoteDockerAction::ComposeUp {
            project_slug: "race-compose".to_string(),
            compose_yaml: "services:\n  web:\n    image: nginx:alpine\n".to_string(),
        };
        let approval = svc
            .request_action_approval(server.id, action.clone(), 1, "api")
            .await
            .expect("request approval");
        // Simulate sweep having already transitioned the row to 'failed'.
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'failed', encrypted_payload = NULL, error_message = 'swept timeout' WHERE id = ?1",
            [approval.id.clone().into()],
        ))
        .await
        .expect("mark swept failed");

        let redactor = SecretRedactor::new([]);
        let view = svc
            .finalize_approval_outcome(
                &approval.id,
                &action,
                RemoteCommandResult {
                    exit_code: 0,
                    stdout: "late success".to_string(),
                    stderr: String::new(),
                    truncated: false,
                },
                &redactor,
            )
            .await
            .expect("finalize returns without error");
        assert_eq!(view.status, "failed");
        assert_eq!(view.error_message.as_deref(), Some("swept timeout"));
    }

    #[tokio::test]
    async fn sweep_expired_approvals_keeps_13m_approved_compose_and_sweeps_16m() {
        let (_dir, db, svc) = setup_service().await;
        let server = create_test_verified_server(&svc, "sweep-node").await;
        let action_13m = RemoteDockerAction::ComposeUp {
            project_slug: "slow-compose".to_string(),
            compose_yaml: "services:\n  web:\n    image: nginx:alpine\n".to_string(),
        };
        let action_16m = RemoteDockerAction::ComposeUp {
            project_slug: "stale-compose".to_string(),
            compose_yaml: "services:\n  web:\n    image: nginx:alpine\n".to_string(),
        };
        let active_13m = svc
            .request_action_approval(server.id, action_13m, 1, "api")
            .await
            .expect("request 13m approval");
        let stale_16m = svc
            .request_action_approval(server.id, action_16m, 1, "api")
            .await
            .expect("request 16m approval");

        let now = Utc::now();
        let thirteen_min_ago = (now - chrono::Duration::minutes(13)).to_rfc3339();
        let sixteen_min_ago = (now - chrono::Duration::minutes(16)).to_rfc3339();

        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved', updated_at = ?1 WHERE id = ?2",
            [thirteen_min_ago.into(), active_13m.id.clone().into()],
        ))
        .await
        .expect("mark 13m approved");
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ssh_action_approvals SET status = 'approved', updated_at = ?1 WHERE id = ?2",
            [sixteen_min_ago.into(), stale_16m.id.clone().into()],
        ))
        .await
        .expect("mark 16m approved");

        let swept = svc.sweep_expired_approvals().await.expect("sweep");
        assert_eq!(swept, 1);

        let view_13m = svc.get_approval(&active_13m.id).await.expect("get 13m");
        assert_eq!(view_13m.status, "approved");

        let view_16m = svc.get_approval(&stale_16m.id).await.expect("get 16m");
        assert_eq!(view_16m.status, "failed");
        let row_16m = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT encrypted_payload FROM ssh_action_approvals WHERE id = ?1",
                [stale_16m.id.into()],
            ))
            .await
            .expect("select 16m")
            .expect("row");
        let payload_after: Option<String> = row_16m.try_get("", "encrypted_payload").expect("opt");
        assert!(payload_after.is_none());
    }
}
