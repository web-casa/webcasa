// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Agentless `russh 0.65` client for two-phase host-key probing, read-only host
//! inspection, and administrator-approved remote Docker / Compose actions.

use std::net::SocketAddr;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use russh::client;
use russh::keys::{HashAlg, PrivateKeyWithHashAlg, PublicKeyOrCertificate};
use russh::ChannelMsg;
use serde::{Deserialize, Serialize};
use tokio::sync::Semaphore;
use utoipa::ToSchema;
use zeroize::Zeroizing;

use crate::error::SshServerError;
use crate::policy::{
    validate_container_ref, validate_managed_slug, SecretRedactor, MAX_COMMAND_OUTPUT_BYTES,
};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const AUTH_TIMEOUT: Duration = Duration::from_secs(30);
const CHANNEL_TIMEOUT: Duration = Duration::from_secs(15);
const INSPECT_TIMEOUT: Duration = Duration::from_secs(60);
const ACTION_TIMEOUT: Duration = Duration::from_secs(120);
pub const MAX_CONCURRENT_SSH_SESSIONS: usize = 8;

/// Fixed, non-interpolated read-only inspection script executed over SSH.
/// Outputs structured key=value lines and a JSON-safe container list.
const READ_ONLY_INSPECT_SCRIPT: &str = r#"sh -c '
echo "WEBCASA_HOSTNAME=$(hostname 2>/dev/null || uname -n)"
echo "WEBCASA_OS=$(. /etc/os-release 2>/dev/null && printf "%s" "$PRETTY_NAME" || uname -s)"
echo "WEBCASA_KERNEL=$(uname -sr 2>/dev/null)"
echo "WEBCASA_ARCH=$(uname -m 2>/dev/null)"
echo "WEBCASA_CPUS=$(nproc 2>/dev/null || getconf _NPROCESSORS_ONLN 2>/dev/null || echo 0)"
echo "WEBCASA_UPTIME=$(cat /proc/uptime 2>/dev/null | cut -d" " -f1 || echo 0)"
echo "WEBCASA_LOAD=$(cat /proc/loadavg 2>/dev/null | cut -d" " -f1-3 || echo "0 0 0")"
echo "WEBCASA_MEM=$(free -b 2>/dev/null | awk "/^Mem:/ {print \$2\" \"\$3\" \"\$7}" || echo "0 0 0")"
echo "WEBCASA_DISK=$(df -B1 / 2>/dev/null | awk "NR==2 {print \$2\" \"\$3\" \"\$4}" || echo "0 0 0")"
if command -v docker >/dev/null 2>&1; then
  echo "WEBCASA_DOCKER=$(docker version --format "{{.Server.Version}}" 2>/dev/null || echo "installed-unreachable")"
  echo "WEBCASA_CONTAINERS_BEGIN"
  docker ps -a --format "{{.ID}}	{{.Names}}	{{.Image}}	{{.State}}	{{.Status}}" 2>/dev/null | head -n 100
  echo "WEBCASA_CONTAINERS_END"
else
  echo "WEBCASA_DOCKER=not-installed"
fi
'"#;

/// Host key presented by an SSH server during handshake.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ProbedHostKey {
    pub algorithm: String,
    pub fingerprint: String,
}

/// Credentials held strictly in memory for the lifetime of a single SSH call.
pub enum SshCredentials {
    Password(Zeroizing<String>),
    PrivateKey {
        key: Zeroizing<String>,
        passphrase: Option<Zeroizing<String>>,
    },
}

impl std::fmt::Debug for SshCredentials {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Password(_) => f.write_str("SshCredentials::Password([REDACTED])"),
            Self::PrivateKey { passphrase, .. } => f
                .debug_struct("SshCredentials::PrivateKey")
                .field("has_passphrase", &passphrase.is_some())
                .finish(),
        }
    }
}

/// Structured container summary returned by read-only SSH inspection.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct RemoteContainerSummary {
    pub id: String,
    pub name: String,
    pub image: String,
    pub state: String,
    pub status: String,
}

/// Structured host inspection snapshot.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ServerInspection {
    pub hostname: String,
    pub os: String,
    pub kernel: String,
    pub arch: String,
    pub cpu_cores: u32,
    pub uptime_seconds: u64,
    pub load_average: String,
    pub memory_total_bytes: u64,
    pub memory_used_bytes: u64,
    pub memory_available_bytes: u64,
    pub disk_total_bytes: u64,
    pub disk_used_bytes: u64,
    pub disk_available_bytes: u64,
    pub docker_version: Option<String>,
    pub containers: Vec<RemoteContainerSummary>,
}

/// Structured output of a remote command execution (bounded & redacted).
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct RemoteCommandResult {
    pub exit_code: u32,
    pub stdout: String,
    pub stderr: String,
    pub truncated: bool,
}

/// Structured admin-approved remote Docker / Compose actions.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
#[serde(tag = "action_type", rename_all = "snake_case")]
pub enum RemoteDockerAction {
    ContainerRestart {
        container: String,
    },
    ContainerLogs {
        container: String,
        #[serde(default = "default_tail_lines")]
        tail: u32,
    },
    ComposeUp {
        project_slug: String,
        compose_yaml: String,
    },
    ComposeDown {
        project_slug: String,
    },
    ComposePull {
        project_slug: String,
        compose_yaml: String,
    },
}

fn default_tail_lines() -> u32 {
    100
}

impl RemoteDockerAction {
    pub fn action_type_str(&self) -> &'static str {
        match self {
            Self::ContainerRestart { .. } => "container_restart",
            Self::ContainerLogs { .. } => "container_logs",
            Self::ComposeUp { .. } => "compose_up",
            Self::ComposeDown { .. } => "compose_down",
            Self::ComposePull { .. } => "compose_pull",
        }
    }
}

struct PinningHandler {
    expected_fingerprint: Option<String>,
    presented: Arc<Mutex<Option<ProbedHostKey>>>,
}

impl client::Handler for PinningHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        server_key: &PublicKeyOrCertificate,
    ) -> Result<bool, Self::Error> {
        let key = server_key.public_key();
        let probed = ProbedHostKey {
            algorithm: key.algorithm().as_str().to_string(),
            fingerprint: key.fingerprint(HashAlg::Sha256).to_string(),
        };
        let accepted = self
            .expected_fingerprint
            .as_deref()
            .is_none_or(|expected| expected == probed.fingerprint);
        if let Ok(mut guard) = self.presented.lock() {
            *guard = Some(probed);
        }
        Ok(accepted)
    }
}

/// Bounded concurrent `russh` client wrapper.
#[derive(Clone)]
pub struct SshClientPool {
    semaphore: Arc<Semaphore>,
}

impl Default for SshClientPool {
    fn default() -> Self {
        Self::new(MAX_CONCURRENT_SSH_SESSIONS)
    }
}

impl SshClientPool {
    pub fn new(max_concurrent: usize) -> Self {
        Self {
            semaphore: Arc::new(Semaphore::new(max_concurrent.max(1))),
        }
    }

    fn client_config() -> Arc<client::Config> {
        Arc::new(client::Config {
            inactivity_timeout: Some(Duration::from_secs(90)),
            keepalive_interval: Some(Duration::from_secs(15)),
            ..Default::default()
        })
    }

    async fn acquire_slot(&self) -> Result<tokio::sync::OwnedSemaphorePermit, SshServerError> {
        self.semaphore
            .clone()
            .try_acquire_owned()
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_SESSIONS,
            })
    }

    async fn connect_raw(
        address: SocketAddr,
        server_id: Option<i32>,
        expected_fingerprint: Option<&str>,
    ) -> Result<(client::Handle<PinningHandler>, ProbedHostKey), SshServerError> {
        let presented = Arc::new(Mutex::new(None));
        let handler = PinningHandler {
            expected_fingerprint: expected_fingerprint.map(str::to_string),
            presented: presented.clone(),
        };
        let target = address.to_string();
        let connected = tokio::time::timeout(
            CONNECT_TIMEOUT,
            client::connect(Self::client_config(), address, handler),
        )
        .await
        .map_err(|_| SshServerError::TimedOut {
            target: target.clone(),
            operation: "ssh_connect",
            secs: CONNECT_TIMEOUT.as_secs(),
        })?;

        let seen = presented.lock().ok().and_then(|g| g.clone());
        match (connected, seen, expected_fingerprint) {
            (Ok(handle), Some(key), _) => Ok((handle, key)),
            (Err(_), Some(key), Some(expected)) if key.fingerprint != expected => {
                Err(SshServerError::HostKeyMismatch {
                    server_id: server_id.unwrap_or(0),
                    expected: expected.to_string(),
                    presented: key.fingerprint,
                })
            }
            (Ok(_), None, _) => Err(SshServerError::ConnectionFailed {
                target,
                reason: "Remote server presented no SSH host key".to_string(),
            }),
            (Err(err), _, _) => Err(SshServerError::ConnectionFailed {
                target,
                reason: err.to_string(),
            }),
        }
    }

    /// Phase 1: Probe host key without transmitting any login credentials.
    pub async fn probe_host_key(&self, address: SocketAddr) -> Result<ProbedHostKey, SshServerError> {
        let _permit = self.acquire_slot().await?;
        let (handle, key) = Self::connect_raw(address, None, None).await?;
        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;
        Ok(key)
    }

    async fn authenticate(
        handle: &mut client::Handle<PinningHandler>,
        target: &str,
        username: &str,
        credentials: &SshCredentials,
    ) -> Result<(), SshServerError> {
        let auth_fut = async {
            let res = match credentials {
                SshCredentials::Password(password) => handle
                    .authenticate_password(username, password.as_str())
                    .await
                    .map_err(|e| SshServerError::ConnectionFailed {
                        target: target.to_string(),
                        reason: e.to_string(),
                    })?,
                SshCredentials::PrivateKey { key, passphrase } => {
                    let decoded = russh::keys::decode_secret_key(
                        key.as_str(),
                        passphrase.as_ref().map(|p| p.as_str()),
                    )
                    .map_err(|e| SshServerError::Validation {
                        field: "credential",
                        reason: format!("Private key could not be decoded: {e}"),
                    })?;
                    let hash = handle
                        .best_supported_rsa_hash()
                        .await
                        .map_err(|e| SshServerError::ConnectionFailed {
                            target: target.to_string(),
                            reason: e.to_string(),
                        })?
                        .flatten();
                    handle
                        .authenticate_publickey(
                            username,
                            PrivateKeyWithHashAlg::new(Arc::new(decoded), hash),
                        )
                        .await
                        .map_err(|e| SshServerError::ConnectionFailed {
                            target: target.to_string(),
                            reason: e.to_string(),
                        })?
                }
            };
            if res.success() {
                Ok(())
            } else {
                Err(SshServerError::ConnectionFailed {
                    target: target.to_string(),
                    reason: format!("Authentication rejected for user '{username}'"),
                })
            }
        };

        tokio::time::timeout(AUTH_TIMEOUT, auth_fut)
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.to_string(),
                operation: "ssh_auth",
                secs: AUTH_TIMEOUT.as_secs(),
            })?
    }

    async fn exec_command(
        handle: &client::Handle<PinningHandler>,
        target: &str,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        let mut channel = tokio::time::timeout(CHANNEL_TIMEOUT, handle.channel_open_session())
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.to_string(),
                operation: "ssh_channel_open",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.to_string(),
                reason: e.to_string(),
            })?;

        tokio::time::timeout(CHANNEL_TIMEOUT, channel.exec(true, command))
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.to_string(),
                operation: "ssh_exec",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.to_string(),
                reason: e.to_string(),
            })?;

        if let Some(input) = stdin_payload {
            tokio::time::timeout(CHANNEL_TIMEOUT, channel.data(input))
                .await
                .map_err(|_| SshServerError::TimedOut {
                    target: target.to_string(),
                    operation: "ssh_stdin",
                    secs: CHANNEL_TIMEOUT.as_secs(),
                })?
                .map_err(|e| SshServerError::ConnectionFailed {
                    target: target.to_string(),
                    reason: e.to_string(),
                })?;
            let _ = tokio::time::timeout(CHANNEL_TIMEOUT, channel.eof()).await;
        }

        let mut stdout_buf: Vec<u8> = Vec::new();
        let mut stderr_buf: Vec<u8> = Vec::new();
        let mut truncated = false;
        let mut exit_code: Option<u32> = None;

        let read_fut = async {
            while let Some(msg) = channel.wait().await {
                match msg {
                    ChannelMsg::Data { data } => {
                        append_capped(&mut stdout_buf, &data, &mut truncated);
                    }
                    ChannelMsg::ExtendedData { data, .. } => {
                        append_capped(&mut stderr_buf, &data, &mut truncated);
                    }
                    ChannelMsg::ExitStatus { exit_status } => {
                        exit_code = Some(exit_status);
                    }
                    ChannelMsg::Eof | ChannelMsg::Close => {}
                    _ => {}
                }
            }
        };

        tokio::time::timeout(timeout, read_fut)
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.to_string(),
                operation: "ssh_command",
                secs: timeout.as_secs(),
            })?;

        let stdout = redactor.redact(&String::from_utf8_lossy(&stdout_buf));
        let stderr = redactor.redact(&String::from_utf8_lossy(&stderr_buf));

        Ok(RemoteCommandResult {
            exit_code: exit_code.unwrap_or(1),
            stdout,
            stderr,
            truncated,
        })
    }

    /// Run the fixed read-only inspection script against a pinned SSH server.
    pub async fn inspect_host(
        &self,
        server_id: i32,
        address: SocketAddr,
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        redactor: &SecretRedactor,
    ) -> Result<ServerInspection, SshServerError> {
        let _permit = self.acquire_slot().await?;
        let target = address.to_string();
        let (mut handle, _) =
            Self::connect_raw(address, Some(server_id), Some(expected_fingerprint)).await?;
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let result = Self::exec_command(
            &handle,
            &target,
            READ_ONLY_INSPECT_SCRIPT,
            None,
            INSPECT_TIMEOUT,
            redactor,
        )
        .await;

        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;

        let output = result?;
        Ok(parse_inspection_output(&output.stdout))
    }

    /// Execute a validated, human-approved remote Docker / Compose action on a pinned SSH server.
    pub async fn execute_docker_action(
        &self,
        server_id: i32,
        address: SocketAddr,
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        action: &RemoteDockerAction,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        let (command, stdin_bytes): (String, Option<Vec<u8>>) = match action {
            RemoteDockerAction::ContainerRestart { container } => {
                let c = validate_container_ref(container)?;
                (format!("docker restart -- '{c}'"), None)
            }
            RemoteDockerAction::ContainerLogs { container, tail } => {
                let c = validate_container_ref(container)?;
                let lines = (*tail).clamp(1, 500);
                (format!("docker logs --tail {lines} -- '{c}'"), None)
            }
            RemoteDockerAction::ComposeUp {
                project_slug,
                compose_yaml,
            } => {
                let slug = validate_managed_slug(project_slug)?;
                let cmd = format!(
                    "sh -euc '\
                     umask 077; \
                     DIR=/opt/webcasa-managed/{slug}; \
                     mkdir -p \"$DIR\" && chmod 700 \"$DIR\"; \
                     TMP=$(mktemp \"$DIR/compose.yml.tmp.XXXXXX\"); \
                     chmod 600 \"$TMP\"; \
                     trap \"rm -f \\\"$TMP\\\"\" EXIT; \
                     cat > \"$TMP\"; \
                     mv -f \"$TMP\" \"$DIR/compose.yml\"; \
                     chmod 600 \"$DIR/compose.yml\"; \
                     docker compose -p \"webcasa-{slug}\" -f \"$DIR/compose.yml\" up -d --remove-orphans'"
                );
                (cmd, Some(compose_yaml.as_bytes().to_vec()))
            }
            RemoteDockerAction::ComposeDown { project_slug } => {
                let slug = validate_managed_slug(project_slug)?;
                let cmd = format!(
                    "sh -euc '\
                     DIR=/opt/webcasa-managed/{slug}; \
                     test -f \"$DIR/compose.yml\"; \
                     docker compose -p \"webcasa-{slug}\" -f \"$DIR/compose.yml\" down'"
                );
                (cmd, None)
            }
            RemoteDockerAction::ComposePull {
                project_slug,
                compose_yaml,
            } => {
                let slug = validate_managed_slug(project_slug)?;
                let cmd = format!(
                    "sh -euc '\
                     umask 077; \
                     DIR=/opt/webcasa-managed/{slug}; \
                     mkdir -p \"$DIR\" && chmod 700 \"$DIR\"; \
                     TMP=$(mktemp \"$DIR/compose.yml.tmp.XXXXXX\"); \
                     chmod 600 \"$TMP\"; \
                     trap \"rm -f \\\"$TMP\\\"\" EXIT; \
                     cat > \"$TMP\"; \
                     mv -f \"$TMP\" \"$DIR/compose.yml\"; \
                     chmod 600 \"$DIR/compose.yml\"; \
                     docker compose -p \"webcasa-{slug}\" -f \"$DIR/compose.yml\" pull'"
                );
                (cmd, Some(compose_yaml.as_bytes().to_vec()))
            }
        };

        let _permit = self.acquire_slot().await?;
        let target = address.to_string();
        let (mut handle, _) =
            Self::connect_raw(address, Some(server_id), Some(expected_fingerprint)).await?;
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let result = Self::exec_command(
            &handle,
            &target,
            &command,
            stdin_bytes.as_deref(),
            ACTION_TIMEOUT,
            redactor,
        )
        .await;

        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;

        result
    }
}

fn append_capped(buf: &mut Vec<u8>, chunk: &[u8], truncated: &mut bool) {
    let remaining = MAX_COMMAND_OUTPUT_BYTES.saturating_sub(buf.len());
    if remaining == 0 {
        *truncated = true;
        return;
    }
    if chunk.len() > remaining {
        buf.extend_from_slice(&chunk[..remaining]);
        *truncated = true;
    } else {
        buf.extend_from_slice(chunk);
    }
}

pub fn parse_inspection_output(stdout: &str) -> ServerInspection {
    let mut hostname = String::new();
    let mut os = String::new();
    let mut kernel = String::new();
    let mut arch = String::new();
    let mut cpu_cores = 0u32;
    let mut uptime_seconds = 0u64;
    let mut load_average = String::new();
    let mut memory_total_bytes = 0u64;
    let mut memory_used_bytes = 0u64;
    let mut memory_available_bytes = 0u64;
    let mut disk_total_bytes = 0u64;
    let mut disk_used_bytes = 0u64;
    let mut disk_available_bytes = 0u64;
    let mut docker_version: Option<String> = None;
    let mut containers = Vec::new();
    let mut in_containers = false;

    for line in stdout.lines() {
        if line == "WEBCASA_CONTAINERS_BEGIN" {
            in_containers = true;
            continue;
        }
        if line == "WEBCASA_CONTAINERS_END" {
            in_containers = false;
            continue;
        }
        if in_containers {
            let parts: Vec<&str> = line.split('\t').collect();
            if parts.len() >= 5 {
                containers.push(RemoteContainerSummary {
                    id: parts[0].trim().to_string(),
                    name: parts[1].trim().to_string(),
                    image: parts[2].trim().to_string(),
                    state: parts[3].trim().to_string(),
                    status: parts[4].trim().to_string(),
                });
            }
            continue;
        }
        if let Some(v) = line.strip_prefix("WEBCASA_HOSTNAME=") {
            hostname = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_OS=") {
            os = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_KERNEL=") {
            kernel = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_ARCH=") {
            arch = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_CPUS=") {
            cpu_cores = v.trim().parse().unwrap_or(0);
        } else if let Some(v) = line.strip_prefix("WEBCASA_UPTIME=") {
            uptime_seconds = v.trim().parse::<f64>().map(|f| f.max(0.0) as u64).unwrap_or(0);
        } else if let Some(v) = line.strip_prefix("WEBCASA_LOAD=") {
            load_average = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_MEM=") {
            let nums: Vec<u64> = v
                .split_whitespace()
                .filter_map(|p| p.parse::<u64>().ok())
                .collect();
            if nums.len() >= 3 {
                memory_total_bytes = nums[0];
                memory_used_bytes = nums[1];
                memory_available_bytes = nums[2];
            }
        } else if let Some(v) = line.strip_prefix("WEBCASA_DISK=") {
            let nums: Vec<u64> = v
                .split_whitespace()
                .filter_map(|p| p.parse::<u64>().ok())
                .collect();
            if nums.len() >= 3 {
                disk_total_bytes = nums[0];
                disk_used_bytes = nums[1];
                disk_available_bytes = nums[2];
            }
        } else if let Some(v) = line.strip_prefix("WEBCASA_DOCKER=") {
            let trimmed = v.trim();
            if !trimmed.is_empty() && trimmed != "not-installed" {
                docker_version = Some(trimmed.to_string());
            }
        }
    }

    ServerInspection {
        hostname,
        os,
        kernel,
        arch,
        cpu_cores,
        uptime_seconds,
        load_average,
        memory_total_bytes,
        memory_used_bytes,
        memory_available_bytes,
        disk_total_bytes,
        disk_used_bytes,
        disk_available_bytes,
        docker_version,
        containers,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_fixed_inspection_output() {
        let sample = "\
WEBCASA_HOSTNAME=edge-node-01
WEBCASA_OS=Debian GNU/Linux 13 (trixie)
WEBCASA_KERNEL=Linux 6.12.0
WEBCASA_ARCH=x86_64
WEBCASA_CPUS=8
WEBCASA_UPTIME=12345.67
WEBCASA_LOAD=0.12 0.25 0.30
WEBCASA_MEM=8589934592 2147483648 6442450944
WEBCASA_DISK=53687091200 10737418240 42949672960
WEBCASA_DOCKER=26.1.5
WEBCASA_CONTAINERS_BEGIN
abc123\tdemo-app\tnginxinc/nginx-unprivileged:alpine\trunning\tUp 2 hours
WEBCASA_CONTAINERS_END
";
        let parsed = parse_inspection_output(sample);
        assert_eq!(parsed.hostname, "edge-node-01");
        assert_eq!(parsed.cpu_cores, 8);
        assert_eq!(parsed.uptime_seconds, 12345);
        assert_eq!(parsed.memory_total_bytes, 8589934592);
        assert_eq!(parsed.disk_available_bytes, 42949672960);
        assert_eq!(parsed.docker_version.as_deref(), Some("26.1.5"));
        assert_eq!(parsed.containers.len(), 1);
        assert_eq!(parsed.containers[0].name, "demo-app");
    }
}
