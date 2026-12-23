// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Agentless `russh 0.66` client for two-phase host-key probing, read-only host
//! inspection, and administrator-approved remote Docker / Compose actions.

use std::borrow::Cow;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use bytes::Bytes;
use russh::client;
use russh::keys::{Algorithm, EcdsaCurve, HashAlg, PrivateKeyWithHashAlg, PublicKeyOrCertificate};
use russh::{ChannelMsg, Preferred};
use serde::{Deserialize, Serialize};
use tokio::sync::Semaphore;
use utoipa::ToSchema;
use zeroize::Zeroizing;

use crate::error::SshServerError;
use crate::policy::{
    normalize_fingerprint, validate_container_ref, validate_managed_slug, SecretRedactor,
    MAX_COMMAND_OUTPUT_BYTES, MAX_CONTROL_STDIN_BYTES,
};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const AUTH_TIMEOUT: Duration = Duration::from_secs(30);
const CHANNEL_TIMEOUT: Duration = Duration::from_secs(15);
const INSPECT_TIMEOUT: Duration = Duration::from_secs(60);
const TEST_CONNECTION_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_TEST_CANDIDATE_ADDRS: usize = 4;
const MAX_LISTENING_PORTS: usize = 64;
const MAX_PORT_LINE_BYTES: usize = 256;
const ACTION_TIMEOUT: Duration = Duration::from_secs(120);
const COMPOSE_ACTION_TIMEOUT: Duration = Duration::from_secs(600);
const SHORT_QUEUE_WAIT: Duration = Duration::from_secs(10);
const TRANSFER_QUEUE_WAIT: Duration = Duration::from_secs(30);
const STREAM_CHUNK_IDLE_TIMEOUT: Duration = Duration::from_secs(60);
const STREAM_TOTAL_TIMEOUT: Duration = Duration::from_secs(15 * 60);
const SSH_STDIN_CHUNK_BYTES: usize = 32 * 1024;
const LOG_STREAM_MAX_LINE_BYTES: usize = 16 * 1024;
const INSPECT_MAX_OUTPUT_BYTES: usize = 256 * 1024;
const MAX_PEM_BLOCK_LINES: usize = 128;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum OutputCaptureMode {
    Head,
    Tail,
}
pub const MAX_CONCURRENT_SSH_SESSIONS: usize = 8;
pub const MAX_CONCURRENT_SSH_TRANSFERS: usize = 2;
pub const MAX_CONCURRENT_LOG_STREAMS: usize = 24;
pub const MAX_CONCURRENT_LOG_STREAMS_PER_SERVER: usize = 4;
pub const MAX_CONCURRENT_SSH_PTY_SESSIONS: usize = 4;
pub const MAX_CONCURRENT_SSH_PTY_PER_USER: usize = 2;
pub const PTY_MAX_FRAME_BYTES: usize = 64 * 1024;
const PTY_WRITE_TIMEOUT: Duration = Duration::from_secs(10);
const PTY_EXIT_DRAIN_GRACE: Duration = Duration::from_secs(2);
const PTY_CLOSE_TIMEOUT: Duration = Duration::from_secs(3);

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
if command -v ss >/dev/null 2>&1; then
  if PORTS_OUT=$(ss -ltnH 2>/dev/null); then
    echo "WEBCASA_PORTS_BEGIN"
    printf "%s\n" "$PORTS_OUT" | awk "NF>=4 {print \$4}" | sort -u | head -n 65
    echo "WEBCASA_PORTS_END"
  else
    echo "WEBCASA_PORTS_UNAVAILABLE"
  fi
elif command -v netstat >/dev/null 2>&1; then
  if PORTS_OUT=$(netstat -ltn 2>/dev/null); then
    echo "WEBCASA_PORTS_BEGIN"
    printf "%s\n" "$PORTS_OUT" | awk "NR>2 && NF>=4 {print \$4}" | sort -u | head -n 65
    echo "WEBCASA_PORTS_END"
  else
    echo "WEBCASA_PORTS_UNAVAILABLE"
  fi
else
  echo "WEBCASA_PORTS_UNAVAILABLE"
fi
'"#;

/// Minimal fixed, non-interpolated read-only script used by draft SSH connection tests.
const TEST_CONNECTION_SCRIPT: &str = r#"sh -c '
echo "WEBCASA_HOSTNAME=$(hostname 2>/dev/null || uname -n)"
echo "WEBCASA_OS=$(. /etc/os-release 2>/dev/null && printf "%s" "$PRETTY_NAME" || uname -s)"
if command -v docker >/dev/null 2>&1; then
  echo "WEBCASA_DOCKER=$(docker version --format "{{.Server.Version}}" 2>/dev/null || echo "installed-unreachable")"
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

/// Bounded read-only TCP listening endpoint observed during host inspection.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, ToSchema)]
pub struct ListeningPortSummary {
    /// Transport protocol (`"tcp"`).
    pub protocol: String,
    /// Bound interface address (e.g. `"0.0.0.0"`, `"127.0.0.1"`, `"::"`).
    pub address: String,
    /// Listening TCP port number.
    pub port: u16,
}

/// Collection completeness of [`ServerInspection::listening_tcp_ports`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum ListeningPortsStatus {
    Ok,
    Truncated,
    #[default]
    Unavailable,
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
    #[serde(default)]
    pub listening_tcp_ports: Vec<ListeningPortSummary>,
    #[serde(default)]
    pub listening_ports_status: ListeningPortsStatus,
    /// SSH key-exchange algorithm negotiated during the inspection connection
    /// (e.g. `mlkem768x25519-sha256` or `curve25519-sha256`). `None` for legacy
    /// snapshots recorded before KEX reporting was added.
    #[serde(default)]
    pub ssh_kex_algorithm: Option<String>,
}

/// Minimal host summary returned by [`SshClientPool::test_draft_connection`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DraftConnectionProbe {
    pub hostname: Option<String>,
    pub os: Option<String>,
    pub docker_version: Option<String>,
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
    negotiated_kex: Arc<Mutex<Option<String>>>,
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
            fingerprint: normalize_fingerprint(&key.fingerprint(HashAlg::Sha256).to_string()),
        };
        let accepted = self
            .expected_fingerprint
            .as_deref()
            .is_none_or(|expected| normalize_fingerprint(expected) == probed.fingerprint);
        if let Ok(mut guard) = self.presented.lock() {
            *guard = Some(probed);
        }
        Ok(accepted)
    }

    async fn kex_done(
        &mut self,
        _shared_secret: Option<&[u8]>,
        names: &russh::Names,
        _session: &mut client::Session,
    ) -> Result<(), Self::Error> {
        // Record only the initial KEX algorithm name for pinned connections.
        // Never inspect, log, or persist `_shared_secret`.
        if self.expected_fingerprint.is_some() {
            if let Ok(mut guard) = self.negotiated_kex.lock() {
                if guard.is_none() {
                    *guard = Some(names.kex.as_ref().to_string());
                }
            }
        }
        Ok(())
    }
}

/// Hardened SSH algorithm preferences: preserves russh's default PQC-first
/// key-exchange order (`mlkem768x25519-sha256` ahead of `curve25519-sha256`)
/// while dropping legacy SHA-1 `ssh-rsa` host-key signatures.
fn hardened_preferred() -> Preferred {
    Preferred {
        key: Cow::Borrowed(&[
            Algorithm::Ed25519,
            Algorithm::Ecdsa {
                curve: EcdsaCurve::NistP256,
            },
            Algorithm::Ecdsa {
                curve: EcdsaCurve::NistP384,
            },
            Algorithm::Ecdsa {
                curve: EcdsaCurve::NistP521,
            },
            Algorithm::Rsa {
                hash: Some(HashAlg::Sha512),
            },
            Algorithm::Rsa {
                hash: Some(HashAlg::Sha256),
            },
        ]),
        ..Preferred::DEFAULT
    }
}

/// Inbound control or stdin frame sent from a browser terminal to a remote SSH PTY.
#[derive(Debug, Clone)]
pub enum SshPtyInput {
    Data(Bytes),
    Resize { cols: u32, rows: u32 },
}

/// Outbound event emitted by a remote SSH PTY session.
#[derive(Debug, Clone)]
pub enum SshPtyEvent {
    Output(Bytes),
    Exit(i32),
}

/// Active interactive PTY session bridged over a split `russh` channel.
pub struct SshPtyHandle {
    pub input_tx: tokio::sync::mpsc::Sender<SshPtyInput>,
    pub output_rx: tokio::sync::mpsc::Receiver<SshPtyEvent>,
    shutdown_tx: Option<tokio::sync::oneshot::Sender<()>>,
}

impl SshPtyHandle {
    /// Signal the background PTY driver to close the SSH channel and disconnect cleanly.
    pub fn close(mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
    }
}

impl Drop for SshPtyHandle {
    fn drop(&mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
    }
}

struct PtyUserGuard {
    counts: Arc<Mutex<HashMap<String, usize>>>,
    user_key: String,
}

impl Drop for PtyUserGuard {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.counts.lock() {
            if let Some(count) = guard.get_mut(&self.user_key) {
                if *count <= 1 {
                    guard.remove(&self.user_key);
                } else {
                    *count -= 1;
                }
            }
        }
    }
}

/// Map an SSH `ExitSignal` to the conventional POSIX `128 + signo` exit status.
pub fn sig_to_posix_exit_code(sig: &russh::Sig) -> i32 {
    let signo = match sig {
        russh::Sig::HUP => 1,
        russh::Sig::INT => 2,
        russh::Sig::QUIT => 3,
        russh::Sig::ILL => 4,
        russh::Sig::ABRT => 6,
        russh::Sig::FPE => 8,
        russh::Sig::KILL => 9,
        russh::Sig::USR1 => 10,
        russh::Sig::SEGV => 11,
        russh::Sig::PIPE => 13,
        russh::Sig::ALRM => 14,
        russh::Sig::TERM => 15,
        russh::Sig::Custom(name) => match name.trim().to_ascii_uppercase().as_str() {
            "HUP" | "SIGHUP" => 1,
            "INT" | "SIGINT" => 2,
            "QUIT" | "SIGQUIT" => 3,
            "KILL" | "SIGKILL" => 9,
            "USR2" | "SIGUSR2" => 12,
            "TERM" | "SIGTERM" => 15,
            _ => 15,
        },
    };
    128 + signo
}

pub(crate) fn action_timeout_for(action: &RemoteDockerAction) -> Duration {
    match action {
        RemoteDockerAction::ContainerRestart { .. } | RemoteDockerAction::ContainerLogs { .. } => {
            ACTION_TIMEOUT
        }
        RemoteDockerAction::ComposeUp { .. }
        | RemoteDockerAction::ComposeDown { .. }
        | RemoteDockerAction::ComposePull { .. } => COMPOSE_ACTION_TIMEOUT,
    }
}

struct LogStreamServerGuard {
    servers: Arc<Mutex<HashMap<i32, Arc<Semaphore>>>>,
    server_id: i32,
    permit: Option<tokio::sync::OwnedSemaphorePermit>,
}

impl Drop for LogStreamServerGuard {
    fn drop(&mut self) {
        let mut servers = self.servers.lock().unwrap_or_else(|e| e.into_inner());
        drop(self.permit.take());
        if let Some(sem) = servers.get(&self.server_id) {
            if Arc::strong_count(sem) == 1
                && sem.available_permits() == MAX_CONCURRENT_LOG_STREAMS_PER_SERVER
            {
                servers.remove(&self.server_id);
            }
        }
    }
}

struct PemLineRedactor {
    in_pem_block: bool,
    pem_lines_seen: usize,
}

impl PemLineRedactor {
    fn new() -> Self {
        Self {
            in_pem_block: false,
            pem_lines_seen: 0,
        }
    }

    fn redact_line(&mut self, line: &str, redactor: &SecretRedactor) -> String {
        let has_begin = line.contains("-----BEGIN") && line.contains("PRIVATE KEY-----");
        let has_end = line.contains("-----END") && line.contains("PRIVATE KEY-----");

        if self.in_pem_block {
            self.pem_lines_seen += 1;
            if has_end || self.pem_lines_seen >= MAX_PEM_BLOCK_LINES {
                self.in_pem_block = false;
                self.pem_lines_seen = 0;
            }
            return "[REDACTED PRIVATE KEY]".to_string();
        }

        if has_begin {
            if !has_end {
                self.in_pem_block = true;
                self.pem_lines_seen = 0;
            }
            return redactor.redact(line);
        }

        redactor.redact(line)
    }
}

fn expected_utf8_char_len(lead: u8) -> Option<usize> {
    match lead {
        0xC2..=0xDF => Some(2),
        0xE0..=0xEF => Some(3),
        0xF0..=0xF4 => Some(4),
        _ => None,
    }
}

struct Utf8LineDecoder {
    buf: Vec<u8>,
    max_line_bytes: usize,
}

impl Utf8LineDecoder {
    fn new(max_line_bytes: usize) -> Self {
        Self {
            buf: Vec::new(),
            max_line_bytes: max_line_bytes.max(1),
        }
    }

    fn push(&mut self, bytes: &[u8]) -> Vec<String> {
        self.buf.extend_from_slice(bytes);
        let mut lines = Vec::new();
        while let Some(pos) = self.buf.iter().position(|&b| b == b'\n') {
            let mut raw: Vec<u8> = self.buf.drain(..=pos).collect();
            while matches!(raw.last(), Some(b'\n' | b'\r')) {
                raw.pop();
            }
            lines.push(String::from_utf8_lossy(&raw).into_owned());
        }
        while let Some(chunk) = self.flush_oversized_chunk() {
            lines.push(chunk);
        }
        lines
    }

    fn flush_oversized_chunk(&mut self) -> Option<String> {
        if self.buf.len() <= self.max_line_bytes {
            return None;
        }
        let split_at = self.safe_utf8_prefix_len(self.max_line_bytes);
        let split_at = if split_at > 0 {
            split_at
        } else {
            // Only reachable when `max_line_bytes < 4` and a single multi-byte
            // character spans the cap; wait for remaining bytes if incomplete.
            match std::str::from_utf8(&self.buf) {
                Ok(valid) => valid.chars().next()?.len_utf8(),
                Err(err) if err.valid_up_to() > 0 => err.valid_up_to(),
                Err(err) => err.error_len()?,
            }
        };
        let raw: Vec<u8> = self.buf.drain(..split_at).collect();
        Some(String::from_utf8_lossy(&raw).into_owned())
    }

    fn safe_utf8_prefix_len(&self, limit: usize) -> usize {
        let candidate = &self.buf[..limit];
        match std::str::from_utf8(candidate) {
            Ok(_) => return limit,
            Err(err) if err.error_len().is_none() => return err.valid_up_to(),
            Err(_) => {}
        }
        // Invalid bytes appear earlier in `candidate`; still avoid splitting an
        // incomplete multi-byte UTF-8 sequence at the tail of `candidate`.
        let search_start = limit.saturating_sub(3);
        for idx in (search_start..limit).rev() {
            if let Some(expected) = expected_utf8_char_len(candidate[idx]) {
                let present = limit - idx;
                if present < expected
                    && candidate[idx + 1..]
                        .iter()
                        .all(|b| (b & 0b1100_0000) == 0b1000_0000)
                {
                    return idx;
                }
            }
        }
        limit
    }

    fn finish(&mut self) -> Option<String> {
        if self.buf.is_empty() {
            return None;
        }
        let mut raw = std::mem::take(&mut self.buf);
        while matches!(raw.last(), Some(b'\n' | b'\r')) {
            raw.pop();
        }
        if raw.is_empty() {
            None
        } else {
            Some(String::from_utf8_lossy(&raw).into_owned())
        }
    }
}

/// Bounded concurrent `russh` client wrapper with isolated concurrency pools
/// for short control/inspection operations, long image transfer/deploy
/// operations, live container log streams, and interactive PTY terminal sessions.
#[derive(Clone)]
pub struct SshClientPool {
    short_ops: Arc<Semaphore>,
    transfers: Arc<Semaphore>,
    log_streams: Arc<Semaphore>,
    log_stream_servers: Arc<Mutex<HashMap<i32, Arc<Semaphore>>>>,
    pty_sessions: Arc<Semaphore>,
    pty_user_counts: Arc<Mutex<HashMap<String, usize>>>,
}

impl Default for SshClientPool {
    fn default() -> Self {
        Self::new(MAX_CONCURRENT_SSH_SESSIONS)
    }
}

impl SshClientPool {
    pub fn new(max_concurrent: usize) -> Self {
        Self {
            short_ops: Arc::new(Semaphore::new(max_concurrent.max(1))),
            transfers: Arc::new(Semaphore::new(MAX_CONCURRENT_SSH_TRANSFERS)),
            log_streams: Arc::new(Semaphore::new(MAX_CONCURRENT_LOG_STREAMS)),
            log_stream_servers: Arc::new(Mutex::new(HashMap::new())),
            pty_sessions: Arc::new(Semaphore::new(MAX_CONCURRENT_SSH_PTY_SESSIONS)),
            pty_user_counts: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    fn client_config() -> Arc<client::Config> {
        Arc::new(client::Config {
            inactivity_timeout: Some(Duration::from_secs(120)),
            keepalive_interval: Some(Duration::from_secs(15)),
            preferred: hardened_preferred(),
            ..Default::default()
        })
    }

    fn transfer_client_config() -> Arc<client::Config> {
        Arc::new(client::Config {
            inactivity_timeout: Some(Duration::from_secs(180)),
            keepalive_interval: Some(Duration::from_secs(15)),
            preferred: hardened_preferred(),
            ..Default::default()
        })
    }

    fn pty_client_config() -> Arc<client::Config> {
        Arc::new(client::Config {
            inactivity_timeout: Some(Duration::from_secs(16 * 60)),
            keepalive_interval: Some(Duration::from_secs(30)),
            preferred: hardened_preferred(),
            ..Default::default()
        })
    }

    async fn acquire_pty_slots(
        &self,
        user_key: &str,
    ) -> Result<(tokio::sync::OwnedSemaphorePermit, PtyUserGuard), SshServerError> {
        let user_guard = {
            let mut counts = self.pty_user_counts.lock().map_err(|_| {
                SshServerError::ConcurrencyLimited {
                    limit: MAX_CONCURRENT_SSH_PTY_PER_USER,
                }
            })?;
            let current = counts.get(user_key).copied().unwrap_or(0);
            if current >= MAX_CONCURRENT_SSH_PTY_PER_USER {
                return Err(SshServerError::ConcurrencyLimited {
                    limit: MAX_CONCURRENT_SSH_PTY_PER_USER,
                });
            }
            counts.insert(user_key.to_string(), current + 1);
            PtyUserGuard {
                counts: self.pty_user_counts.clone(),
                user_key: user_key.to_string(),
            }
        };

        let permit = tokio::time::timeout(SHORT_QUEUE_WAIT, self.pty_sessions.clone().acquire_owned())
            .await
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_PTY_SESSIONS,
            })?
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_PTY_SESSIONS,
            })?;

        Ok((permit, user_guard))
    }

    fn acquire_log_stream_slots(
        &self,
        server_id: i32,
    ) -> Result<(tokio::sync::OwnedSemaphorePermit, LogStreamServerGuard), SshServerError> {
        let server_permit = {
            let mut servers = self
                .log_stream_servers
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            let sem = servers
                .entry(server_id)
                .or_insert_with(|| Arc::new(Semaphore::new(MAX_CONCURRENT_LOG_STREAMS_PER_SERVER)))
                .clone();
            sem.try_acquire_owned()
                .map_err(|_| SshServerError::ServerLogStreamLimited {
                    server_id,
                    limit: MAX_CONCURRENT_LOG_STREAMS_PER_SERVER,
                })?
        };
        let server_guard = LogStreamServerGuard {
            servers: self.log_stream_servers.clone(),
            server_id,
            permit: Some(server_permit),
        };
        let global_permit = self
            .log_streams
            .clone()
            .try_acquire_owned()
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_LOG_STREAMS,
            })?;
        Ok((global_permit, server_guard))
    }

    async fn acquire_short_slot(&self) -> Result<tokio::sync::OwnedSemaphorePermit, SshServerError> {
        tokio::time::timeout(SHORT_QUEUE_WAIT, self.short_ops.clone().acquire_owned())
            .await
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_SESSIONS,
            })?
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_SESSIONS,
            })
    }

    async fn acquire_transfer_slot(
        &self,
    ) -> Result<tokio::sync::OwnedSemaphorePermit, SshServerError> {
        tokio::time::timeout(TRANSFER_QUEUE_WAIT, self.transfers.clone().acquire_owned())
            .await
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_TRANSFERS,
            })?
            .map_err(|_| SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_TRANSFERS,
            })
    }

    async fn connect_raw(
        address: SocketAddr,
        server_id: Option<i32>,
        expected_fingerprint: Option<&str>,
        config: Arc<client::Config>,
    ) -> Result<(client::Handle<PinningHandler>, ProbedHostKey, Option<String>), SshServerError>
    {
        let presented = Arc::new(Mutex::new(None));
        let negotiated_kex = Arc::new(Mutex::new(None));
        let normalized_expected = expected_fingerprint.map(normalize_fingerprint);
        let handler = PinningHandler {
            expected_fingerprint: normalized_expected.clone(),
            presented: presented.clone(),
            negotiated_kex: negotiated_kex.clone(),
        };
        let target = address.to_string();
        let connected =
            tokio::time::timeout(CONNECT_TIMEOUT, client::connect(config, address, handler))
                .await
                .map_err(|_| SshServerError::TimedOut {
                    target: target.clone(),
                    operation: "ssh_connect",
                    secs: CONNECT_TIMEOUT.as_secs(),
                })?;

        let seen = presented.lock().ok().and_then(|g| g.clone());
        let kex = negotiated_kex.lock().ok().and_then(|g| g.clone());
        match (connected, seen, normalized_expected.as_deref()) {
            (Ok(handle), Some(key), _) => Ok((handle, key, kex)),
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

    /// Connect to the first reachable address in a validated dual-stack list.
    /// Immediately fails closed on `HostKeyMismatch` without trying other IPs.
    async fn connect_any(
        addresses: &[SocketAddr],
        server_id: Option<i32>,
        expected_fingerprint: Option<&str>,
        config: Arc<client::Config>,
    ) -> Result<
        (
            client::Handle<PinningHandler>,
            SocketAddr,
            ProbedHostKey,
            Option<String>,
        ),
        SshServerError,
    > {
        let mut last_err: Option<SshServerError> = None;
        for &addr in addresses {
            match Self::connect_raw(addr, server_id, expected_fingerprint, config.clone()).await {
                Ok((handle, key, kex)) => return Ok((handle, addr, key, kex)),
                Err(err @ SshServerError::HostKeyMismatch { .. }) => return Err(err),
                Err(err) => {
                    last_err = Some(err);
                }
            }
        }
        Err(last_err.unwrap_or_else(|| SshServerError::ConnectionFailed {
            target: "<empty>".to_string(),
            reason: "No validated target addresses available".to_string(),
        }))
    }

    /// Phase 1: Probe host key without transmitting any login credentials.
    pub async fn probe_host_key(&self, address: SocketAddr) -> Result<ProbedHostKey, SshServerError> {
        let _permit = self.acquire_short_slot().await?;
        let (handle, key, _) =
            Self::connect_raw(address, None, None, Self::client_config()).await?;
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

    #[allow(
        clippy::too_many_arguments,
        reason = "Internal execution helper keeps explicit per-call limits without widening global constants"
    )]
    async fn exec_command_with_limit(
        handle: &client::Handle<PinningHandler>,
        target: &str,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        max_output_bytes: usize,
        capture_mode: OutputCaptureMode,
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
            if input.len() > MAX_CONTROL_STDIN_BYTES {
                let _ = channel.close().await;
                return Err(SshServerError::Validation {
                    field: "stdin",
                    reason: format!(
                        "Control command stdin payload ({} bytes) exceeds maximum ({MAX_CONTROL_STDIN_BYTES} bytes)",
                        input.len()
                    ),
                });
            }
            for chunk in input.chunks(SSH_STDIN_CHUNK_BYTES) {
                if let Err(err) = tokio::time::timeout(CHANNEL_TIMEOUT, channel.data(chunk))
                    .await
                    .map_err(|_| SshServerError::TimedOut {
                        target: target.to_string(),
                        operation: "ssh_stdin",
                        secs: CHANNEL_TIMEOUT.as_secs(),
                    })
                    .and_then(|r| {
                        r.map_err(|e| SshServerError::ConnectionFailed {
                            target: target.to_string(),
                            reason: e.to_string(),
                        })
                    })
                {
                    let _ = channel.close().await;
                    return Err(err);
                }
            }
            if let Err(err) = tokio::time::timeout(CHANNEL_TIMEOUT, channel.eof())
                .await
                .map_err(|_| SshServerError::TimedOut {
                    target: target.to_string(),
                    operation: "ssh_stdin_eof",
                    secs: CHANNEL_TIMEOUT.as_secs(),
                })
                .and_then(|r| {
                    r.map_err(|e| SshServerError::ConnectionFailed {
                        target: target.to_string(),
                        reason: e.to_string(),
                    })
                })
            {
                let _ = channel.close().await;
                return Err(err);
            }
        }

        let mut stdout_buf: Vec<u8> = Vec::new();
        let mut stderr_buf: Vec<u8> = Vec::new();
        let mut stdout_truncated = false;
        let mut stderr_truncated = false;
        let mut exit_code: Option<u32> = None;

        let read_fut = async {
            while let Some(msg) = channel.wait().await {
                match msg {
                    ChannelMsg::Data { data } => {
                        append_capped_with_mode(
                            &mut stdout_buf,
                            &data,
                            max_output_bytes,
                            capture_mode,
                            &mut stdout_truncated,
                        );
                    }
                    ChannelMsg::ExtendedData { data, .. } => {
                        append_capped_with_mode(
                            &mut stderr_buf,
                            &data,
                            max_output_bytes,
                            capture_mode,
                            &mut stderr_truncated,
                        );
                    }
                    ChannelMsg::ExitStatus { exit_status } => {
                        exit_code = Some(exit_status);
                    }
                    ChannelMsg::Eof | ChannelMsg::Close => {}
                    _ => {}
                }
            }
        };

        if tokio::time::timeout(timeout, read_fut).await.is_err() {
            let _ = channel.close().await;
            return Err(SshServerError::TimedOut {
                target: target.to_string(),
                operation: "ssh_command",
                secs: timeout.as_secs(),
            });
        }

        let stdout = redactor.redact(&bytes_to_utf8_with_mode(
            &stdout_buf,
            stdout_truncated,
            capture_mode,
        ));
        let stderr = redactor.redact(&bytes_to_utf8_with_mode(
            &stderr_buf,
            stderr_truncated,
            capture_mode,
        ));

        Ok(RemoteCommandResult {
            exit_code: exit_code.unwrap_or(1),
            stdout,
            stderr,
            truncated: stdout_truncated || stderr_truncated,
        })
    }

    /// Execute a validated short-lived remote command using the short-ops pool.
    #[allow(clippy::too_many_arguments)]
    pub async fn run_short_command(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        self.run_short_command_with_output_limit(
            server_id,
            addresses,
            expected_fingerprint,
            username,
            credentials,
            command,
            stdin_payload,
            timeout,
            MAX_COMMAND_OUTPUT_BYTES,
            redactor,
        )
        .await
    }

    /// Execute a validated short-lived remote command with a caller-specified
    /// bounded output cap (clamped to `<= 512 KiB`) for structured batch queries.
    #[allow(clippy::too_many_arguments)]
    pub async fn run_short_command_with_output_limit(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        max_output_bytes: usize,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        let (result, _) = self
            .run_short_command_with_output_limit_and_kex(
                server_id,
                addresses,
                expected_fingerprint,
                username,
                credentials,
                command,
                stdin_payload,
                timeout,
                max_output_bytes,
                OutputCaptureMode::Tail,
                redactor,
            )
            .await?;
        Ok(result)
    }

    #[allow(clippy::too_many_arguments)]
    async fn run_short_command_with_output_limit_and_kex(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        max_output_bytes: usize,
        capture_mode: OutputCaptureMode,
        redactor: &SecretRedactor,
    ) -> Result<(RemoteCommandResult, Option<String>), SshServerError> {
        let capped_limit = max_output_bytes.clamp(1024, 512 * 1024);
        let _permit = self.acquire_short_slot().await?;
        let (mut handle, addr, _, negotiated_kex) = Self::connect_any(
            addresses,
            Some(server_id),
            Some(expected_fingerprint),
            Self::client_config(),
        )
        .await?;
        let target = addr.to_string();
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let result = Self::exec_command_with_limit(
            &handle,
            &target,
            command,
            stdin_payload,
            timeout,
            capped_limit,
            capture_mode,
            redactor,
        )
        .await;
        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;
        result.map(|out| (out, negotiated_kex))
    }

    /// Execute a longer remote command (e.g. `docker pull` / `docker run`) using
    /// the isolated transfer semaphore so routine inspections are never starved.
    #[allow(clippy::too_many_arguments)]
    pub async fn run_transfer_command(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        stdin_payload: Option<&[u8]>,
        timeout: Duration,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        let _permit = self.acquire_transfer_slot().await?;
        let (mut handle, addr, _, _) = Self::connect_any(
            addresses,
            Some(server_id),
            Some(expected_fingerprint),
            Self::transfer_client_config(),
        )
        .await?;
        let target = addr.to_string();
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let result = Self::exec_command_with_limit(
            &handle,
            &target,
            command,
            stdin_payload,
            timeout,
            MAX_COMMAND_OUTPUT_BYTES,
            OutputCaptureMode::Tail,
            redactor,
        )
        .await;
        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;
        result
    }

    /// Stream bounded chunks into a remote command's stdin while concurrently
    /// draining remote stdout/stderr so SSH flow-control windows never deadlock.
    #[allow(clippy::too_many_arguments)]
    pub async fn run_streaming_stdin_command(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        mut stdin_rx: tokio::sync::mpsc::Receiver<Result<Vec<u8>, String>>,
        redactor: &SecretRedactor,
    ) -> Result<RemoteCommandResult, SshServerError> {
        let _permit = self.acquire_transfer_slot().await?;
        let (mut handle, addr, _, _) = Self::connect_any(
            addresses,
            Some(server_id),
            Some(expected_fingerprint),
            Self::transfer_client_config(),
        )
        .await?;
        let target = addr.to_string();
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let mut channel = tokio::time::timeout(CHANNEL_TIMEOUT, handle.channel_open_session())
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_channel_open",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        tokio::time::timeout(CHANNEL_TIMEOUT, channel.exec(true, command))
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_exec",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        let mut stdout_buf: Vec<u8> = Vec::new();
        let mut stderr_buf: Vec<u8> = Vec::new();
        let mut stdout_truncated = false;
        let mut stderr_truncated = false;
        let mut exit_code: Option<u32> = None;

        let deadline = tokio::time::Instant::now() + STREAM_TOTAL_TIMEOUT;
        let mut stdin_done = false;
        let mut channel_closed = false;
        let mut stream_err: Option<SshServerError> = None;

        while !channel_closed {
            let now = tokio::time::Instant::now();
            if now >= deadline {
                stream_err = Some(SshServerError::TimedOut {
                    target: target.clone(),
                    operation: "ssh_stream_transfer",
                    secs: STREAM_TOTAL_TIMEOUT.as_secs(),
                });
                break;
            }
            let remaining = deadline.saturating_duration_since(now);
            let step_timeout = remaining.min(STREAM_CHUNK_IDLE_TIMEOUT);

            if !stdin_done {
                tokio::select! {
                    biased;
                    msg = channel.wait() => {
                        match msg {
                            Some(ChannelMsg::Data { data }) => {
                                append_capped(&mut stdout_buf, &data, &mut stdout_truncated);
                            }
                            Some(ChannelMsg::ExtendedData { data, .. }) => {
                                append_capped(&mut stderr_buf, &data, &mut stderr_truncated);
                            }
                            Some(ChannelMsg::ExitStatus { exit_status }) => {
                                exit_code = Some(exit_status);
                            }
                            Some(ChannelMsg::Close) | None => {
                                channel_closed = true;
                            }
                            Some(_) => {}
                        }
                    }
                    chunk = tokio::time::timeout(step_timeout, stdin_rx.recv()) => {
                        match chunk {
                            Ok(Some(Ok(bytes))) => {
                                for piece in bytes.chunks(SSH_STDIN_CHUNK_BYTES) {
                                    match tokio::time::timeout(STREAM_CHUNK_IDLE_TIMEOUT, channel.data(piece)).await {
                                        Ok(Ok(())) => {}
                                        Ok(Err(e)) => {
                                            stream_err = Some(SshServerError::ConnectionFailed {
                                                target: target.clone(),
                                                reason: format!("SSH stdin stream write failed: {e}"),
                                            });
                                            break;
                                        }
                                        Err(_) => {
                                            stream_err = Some(SshServerError::TimedOut {
                                                target: target.clone(),
                                                operation: "ssh_stream_stdin_write",
                                                secs: STREAM_CHUNK_IDLE_TIMEOUT.as_secs(),
                                            });
                                            break;
                                        }
                                    }
                                }
                                if stream_err.is_some() {
                                    break;
                                }
                            }
                            Ok(Some(Err(err_msg))) => {
                                stream_err = Some(SshServerError::ConnectionFailed {
                                    target: target.clone(),
                                    reason: format!("Local image stream failed: {err_msg}"),
                                });
                                break;
                            }
                            Ok(None) => {
                                stdin_done = true;
                                match tokio::time::timeout(CHANNEL_TIMEOUT, channel.eof()).await {
                                    Ok(Ok(())) => {}
                                    Ok(Err(e)) => {
                                        stream_err = Some(SshServerError::ConnectionFailed {
                                            target: target.clone(),
                                            reason: format!("Failed to send SSH EOF after image stream: {e}"),
                                        });
                                        break;
                                    }
                                    Err(_) => {
                                        stream_err = Some(SshServerError::TimedOut {
                                            target: target.clone(),
                                            operation: "ssh_stream_eof",
                                            secs: CHANNEL_TIMEOUT.as_secs(),
                                        });
                                        break;
                                    }
                                }
                            }
                            Err(_) => {
                                stream_err = Some(SshServerError::TimedOut {
                                    target: target.clone(),
                                    operation: "ssh_stream_idle",
                                    secs: STREAM_CHUNK_IDLE_TIMEOUT.as_secs(),
                                });
                                break;
                            }
                        }
                    }
                }
            } else {
                match tokio::time::timeout(remaining, channel.wait()).await {
                    Ok(Some(ChannelMsg::Data { data })) => {
                        append_capped(&mut stdout_buf, &data, &mut stdout_truncated);
                    }
                    Ok(Some(ChannelMsg::ExtendedData { data, .. })) => {
                        append_capped(&mut stderr_buf, &data, &mut stderr_truncated);
                    }
                    Ok(Some(ChannelMsg::ExitStatus { exit_status })) => {
                        exit_code = Some(exit_status);
                    }
                    Ok(Some(ChannelMsg::Close)) | Ok(None) => {
                        channel_closed = true;
                    }
                    Ok(Some(_)) => {}
                    Err(_) => {
                        stream_err = Some(SshServerError::TimedOut {
                            target: target.clone(),
                            operation: "ssh_stream_exit",
                            secs: STREAM_TOTAL_TIMEOUT.as_secs(),
                        });
                        break;
                    }
                }
            }
        }

        if let Some(err) = stream_err {
            let _ = channel.close().await;
            let _ = handle
                .disconnect(russh::Disconnect::ByApplication, "", "en")
                .await;
            return Err(err);
        }

        let _ = handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;

        let stdout = redactor.redact(&bytes_to_utf8_tail(&stdout_buf, stdout_truncated));
        let stderr = redactor.redact(&bytes_to_utf8_tail(&stderr_buf, stderr_truncated));
        Ok(RemoteCommandResult {
            exit_code: exit_code.unwrap_or(1),
            stdout,
            stderr,
            truncated: stdout_truncated || stderr_truncated,
        })
    }

    /// Open a bounded streaming line reader over SSH (e.g. `docker logs -f`).
    /// Dropping the returned receiver terminates the remote SSH channel cleanly.
    #[allow(clippy::too_many_arguments)]
    pub async fn open_line_stream(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        command: &str,
        max_duration: Duration,
        redactor: SecretRedactor,
    ) -> Result<tokio::sync::mpsc::Receiver<String>, SshServerError> {
        let (global_permit, server_guard) = self.acquire_log_stream_slots(server_id)?;
        let (mut handle, addr, _, _) = Self::connect_any(
            addresses,
            Some(server_id),
            Some(expected_fingerprint),
            Self::client_config(),
        )
        .await?;
        let target = addr.to_string();
        Self::authenticate(&mut handle, &target, username, credentials).await?;

        let mut channel = tokio::time::timeout(CHANNEL_TIMEOUT, handle.channel_open_session())
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_channel_open",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        tokio::time::timeout(CHANNEL_TIMEOUT, channel.exec(true, command))
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_exec",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        let (tx, rx) = tokio::sync::mpsc::channel::<String>(128);
        tokio::spawn(async move {
            let _global_permit = global_permit;
            let _server_guard = server_guard;
            let mut stdout_decoder = Utf8LineDecoder::new(LOG_STREAM_MAX_LINE_BYTES);
            let mut stderr_decoder = Utf8LineDecoder::new(LOG_STREAM_MAX_LINE_BYTES);
            let mut stdout_pem_redactor = PemLineRedactor::new();
            let mut stderr_pem_redactor = PemLineRedactor::new();
            let deadline = tokio::time::Instant::now() + max_duration;

            'stream: loop {
                if tokio::time::Instant::now() >= deadline {
                    break;
                }
                let msg = tokio::select! {
                    biased;
                    _ = tx.closed() => break 'stream,
                    _ = tokio::time::sleep_until(deadline) => break 'stream,
                    m = channel.wait() => m,
                };
                match msg {
                    Some(ChannelMsg::Data { data }) => {
                        for line in stdout_decoder.push(&data) {
                            let clean = stdout_pem_redactor.redact_line(&line, &redactor);
                            match tokio::time::timeout_at(deadline, tx.send(clean)).await {
                                Ok(Ok(())) => {}
                                _ => break 'stream,
                            }
                        }
                    }
                    Some(ChannelMsg::ExtendedData { data, .. }) => {
                        for line in stderr_decoder.push(&data) {
                            let clean = stderr_pem_redactor.redact_line(&line, &redactor);
                            match tokio::time::timeout_at(deadline, tx.send(clean)).await {
                                Ok(Ok(())) => {}
                                _ => break 'stream,
                            }
                        }
                    }
                    Some(ChannelMsg::Close) | None => break 'stream,
                    Some(_) => {}
                }
            }
            if tokio::time::Instant::now() < deadline {
                let mut trailing = Vec::new();
                if let Some(line) = stdout_decoder.finish() {
                    trailing.push(stdout_pem_redactor.redact_line(&line, &redactor));
                }
                if let Some(line) = stderr_decoder.finish() {
                    trailing.push(stderr_pem_redactor.redact_line(&line, &redactor));
                }
                for clean in trailing {
                    if tokio::time::timeout_at(deadline, tx.send(clean))
                        .await
                        .is_err()
                    {
                        break;
                    }
                }
            }
            let _ = tokio::time::timeout(Duration::from_secs(2), channel.close()).await;
            let _ = tokio::time::timeout(
                Duration::from_secs(2),
                handle.disconnect(russh::Disconnect::ByApplication, "", "en"),
            )
            .await;
        });

        Ok(rx)
    }

    /// Open an interactive PTY session running `docker exec -it` inside a
    /// validated container on a host-key-pinned SSH server.
    ///
    /// Uses `Channel::split()` to drive reads and writes concurrently without
    /// SSH flow-control deadlocks, drains trailing output after `ExitStatus` /
    /// `ExitSignal`, and closes the remote channel with bounded timeouts when
    /// dropped or cancelled.
    #[allow(
        clippy::too_many_arguments,
        reason = "Explicit pinned connection parameters avoid wrapping transient credentials in extra structs"
    )]
    pub async fn open_container_pty_session(
        &self,
        server_id: i32,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        container_id: &str,
        user_key: &str,
        cols: u32,
        rows: u32,
    ) -> Result<SshPtyHandle, SshServerError> {
        let validated_container = validate_container_ref(container_id)?;
        let (permit, user_guard) = self.acquire_pty_slots(user_key).await?;

        let (mut handle, addr, _, _) = Self::connect_any(
            addresses,
            Some(server_id),
            Some(expected_fingerprint),
            Self::pty_client_config(),
        )
        .await?;
        let target = addr.to_string();
        if let Err(err) = Self::authenticate(&mut handle, &target, username, credentials).await {
            let _ = tokio::time::timeout(
                PTY_CLOSE_TIMEOUT,
                handle.disconnect(russh::Disconnect::ByApplication, "", "en"),
            )
            .await;
            return Err(err);
        }

        let channel = tokio::time::timeout(CHANNEL_TIMEOUT, handle.channel_open_session())
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_pty_channel_open",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        let init_cols = cols.clamp(1, 500);
        let init_rows = rows.clamp(1, 200);
        tokio::time::timeout(
            CHANNEL_TIMEOUT,
            channel.request_pty(true, "xterm-256color", init_cols, init_rows, 0, 0, &[]),
        )
        .await
        .map_err(|_| SshServerError::TimedOut {
            target: target.clone(),
            operation: "ssh_request_pty",
            secs: CHANNEL_TIMEOUT.as_secs(),
        })?
        .map_err(|e| SshServerError::ConnectionFailed {
            target: target.clone(),
            reason: e.to_string(),
        })?;

        let command = format!(
            "docker exec -it -- '{validated_container}' /bin/sh -c \
             'if command -v bash >/dev/null 2>&1; then exec bash; else exec sh; fi'"
        );
        tokio::time::timeout(CHANNEL_TIMEOUT, channel.exec(true, command))
            .await
            .map_err(|_| SshServerError::TimedOut {
                target: target.clone(),
                operation: "ssh_pty_exec",
                secs: CHANNEL_TIMEOUT.as_secs(),
            })?
            .map_err(|e| SshServerError::ConnectionFailed {
                target: target.clone(),
                reason: e.to_string(),
            })?;

        let (mut read_half, write_half) = channel.split();

        // Wait for the SSH server to explicitly acknowledge BOTH `request_pty`
        // and `exec` (`ChannelMsg::Success`) before returning the handle, so
        // rejected PTY/exec requests fail closed before the session is audited
        // as opened. Buffer any early output/exit messages that arrive in the
        // same TCP segment as the second `Success`.
        let mut early_events: Vec<SshPtyEvent> = Vec::new();
        let mut early_exit_code: Option<i32> = None;
        let mut early_eof = false;
        let mut acks_received: u8 = 0;
        let setup_deadline = tokio::time::Instant::now() + CHANNEL_TIMEOUT;
        while acks_received < 2 {
            let remaining = setup_deadline.saturating_duration_since(tokio::time::Instant::now());
            if remaining.is_zero() {
                return Err(SshServerError::TimedOut {
                    target: target.clone(),
                    operation: "ssh_pty_setup_ack",
                    secs: CHANNEL_TIMEOUT.as_secs(),
                });
            }
            match tokio::time::timeout(remaining, read_half.wait()).await {
                Ok(Some(ChannelMsg::Success)) => {
                    acks_received += 1;
                }
                Ok(Some(ChannelMsg::Failure)) => {
                    let stage = if acks_received == 0 {
                        "PTY allocation"
                    } else {
                        "remote docker exec command"
                    };
                    return Err(SshServerError::ConnectionFailed {
                        target: target.clone(),
                        reason: format!("SSH server rejected {stage}"),
                    });
                }
                Ok(Some(ChannelMsg::Data { data }))
                | Ok(Some(ChannelMsg::ExtendedData { data, .. })) => {
                    if early_events.len() < 32 {
                        early_events.push(SshPtyEvent::Output(Bytes::copy_from_slice(data.as_ref())));
                    }
                }
                Ok(Some(ChannelMsg::ExitStatus { exit_status })) => {
                    early_exit_code = Some(exit_status as i32);
                }
                Ok(Some(ChannelMsg::ExitSignal { signal_name, .. })) => {
                    early_exit_code = Some(sig_to_posix_exit_code(&signal_name));
                }
                Ok(Some(ChannelMsg::Eof)) => {
                    early_eof = true;
                }
                Ok(Some(ChannelMsg::Close)) | Ok(None) => {
                    return Err(SshServerError::ConnectionFailed {
                        target: target.clone(),
                        reason: "SSH channel closed before PTY session started".to_string(),
                    });
                }
                Ok(Some(_)) => {}
                Err(_) => {
                    return Err(SshServerError::TimedOut {
                        target: target.clone(),
                        operation: "ssh_pty_setup_ack",
                        secs: CHANNEL_TIMEOUT.as_secs(),
                    });
                }
            }
        }

        let (input_tx, mut input_rx) = tokio::sync::mpsc::channel::<SshPtyInput>(64);
        let (output_tx, output_rx) = tokio::sync::mpsc::channel::<SshPtyEvent>(64);
        let (shutdown_tx, mut shutdown_rx) = tokio::sync::oneshot::channel::<()>();
        let (read_done_tx, read_done_rx) = tokio::sync::oneshot::channel::<()>();

        let read_task = tokio::spawn(async move {
            for evt in early_events {
                if output_tx.send(evt).await.is_err() {
                    let _ = read_done_tx.send(());
                    return;
                }
            }

            let mut exit_code: Option<i32> = early_exit_code;
            let mut drain_deadline: Option<tokio::time::Instant> =
                if exit_code.is_some() || early_eof {
                    Some(tokio::time::Instant::now() + PTY_EXIT_DRAIN_GRACE)
                } else {
                    None
                };

            loop {
                let next_msg = if let Some(deadline) = drain_deadline {
                    let remaining = deadline.saturating_duration_since(tokio::time::Instant::now());
                    if remaining.is_zero() {
                        break;
                    }
                    match tokio::time::timeout(remaining, read_half.wait()).await {
                        Ok(msg) => msg,
                        Err(_) => break,
                    }
                } else {
                    read_half.wait().await
                };

                match next_msg {
                    Some(ChannelMsg::Data { data })
                    | Some(ChannelMsg::ExtendedData { data, .. }) => {
                        let bytes = Bytes::copy_from_slice(data.as_ref());
                        if output_tx.send(SshPtyEvent::Output(bytes)).await.is_err() {
                            break;
                        }
                    }
                    Some(ChannelMsg::ExitStatus { exit_status }) => {
                        exit_code = Some(exit_status as i32);
                        drain_deadline
                            .get_or_insert_with(|| tokio::time::Instant::now() + PTY_EXIT_DRAIN_GRACE);
                    }
                    Some(ChannelMsg::ExitSignal { signal_name, .. }) => {
                        exit_code = Some(sig_to_posix_exit_code(&signal_name));
                        drain_deadline
                            .get_or_insert_with(|| tokio::time::Instant::now() + PTY_EXIT_DRAIN_GRACE);
                    }
                    Some(ChannelMsg::Eof) => {
                        if exit_code.is_some() {
                            break;
                        }
                        drain_deadline
                            .get_or_insert_with(|| tokio::time::Instant::now() + PTY_EXIT_DRAIN_GRACE);
                    }
                    Some(ChannelMsg::Close) | None => break,
                    Some(_) => {}
                }
            }

            let final_code = exit_code.unwrap_or(-1);
            let _ = output_tx.send(SshPtyEvent::Exit(final_code)).await;
            let _ = read_done_tx.send(());
        });

        tokio::spawn(async move {
            let _permit = permit;
            let _user_guard = user_guard;
            let mut read_done_rx = read_done_rx;

            loop {
                tokio::select! {
                    biased;
                    _ = &mut shutdown_rx => break,
                    _ = &mut read_done_rx => break,
                    maybe_input = input_rx.recv() => {
                        match maybe_input {
                            Some(SshPtyInput::Data(bytes)) => {
                                if bytes.len() > PTY_MAX_FRAME_BYTES {
                                    break;
                                }
                                let write_res = tokio::time::timeout(
                                    PTY_WRITE_TIMEOUT,
                                    write_half.data(&bytes[..]),
                                )
                                .await;
                                if !matches!(write_res, Ok(Ok(()))) {
                                    break;
                                }
                            }
                            Some(SshPtyInput::Resize { cols, rows }) => {
                                let clamped_cols = cols.clamp(1, 500);
                                let clamped_rows = rows.clamp(1, 200);
                                let resize_res = tokio::time::timeout(
                                    PTY_WRITE_TIMEOUT,
                                    write_half.window_change(clamped_cols, clamped_rows, 0, 0),
                                )
                                .await;
                                if !matches!(resize_res, Ok(Ok(()))) {
                                    break;
                                }
                            }
                            None => break,
                        }
                    }
                }
            }

            read_task.abort();
            let _ = tokio::time::timeout(PTY_CLOSE_TIMEOUT, async {
                let _ = write_half.eof().await;
                let _ = write_half.close().await;
                let _ = handle
                    .disconnect(russh::Disconnect::ByApplication, "", "en")
                    .await;
            })
            .await;
        });

        Ok(SshPtyHandle {
            input_tx,
            output_rx,
            shutdown_tx: Some(shutdown_tx),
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
        let (output, negotiated_kex) = self
            .run_short_command_with_output_limit_and_kex(
                server_id,
                &[address],
                expected_fingerprint,
                username,
                credentials,
                READ_ONLY_INSPECT_SCRIPT,
                None,
                INSPECT_TIMEOUT,
                INSPECT_MAX_OUTPUT_BYTES,
                OutputCaptureMode::Head,
                redactor,
            )
            .await?;
        if output.truncated {
            tracing::warn!(
                server_id,
                limit_bytes = INSPECT_MAX_OUTPUT_BYTES,
                "SSH host inspection output exceeded limit and was head-truncated"
            );
        }
        let mut inspection = parse_inspection_output(&output.stdout);
        inspection.ssh_kex_algorithm = negotiated_kex;
        Ok(inspection)
    }

    /// Execute a minimal read-only connection test against pre-resolved,
    /// policy-validated socket addresses with strict host-key verification
    /// before authentication.
    pub async fn test_draft_connection(
        &self,
        addresses: &[SocketAddr],
        expected_fingerprint: &str,
        username: &str,
        credentials: &SshCredentials,
        redactor: &SecretRedactor,
    ) -> Result<DraftConnectionProbe, SshServerError> {
        let capped_addrs = &addresses[..addresses.len().min(MAX_TEST_CANDIDATE_ADDRS)];
        let output = tokio::time::timeout(
            TEST_CONNECTION_TIMEOUT,
            self.run_short_command(
                0,
                capped_addrs,
                expected_fingerprint,
                username,
                credentials,
                TEST_CONNECTION_SCRIPT,
                None,
                TEST_CONNECTION_TIMEOUT,
                redactor,
            ),
        )
        .await
        .map_err(|_| SshServerError::TimedOut {
            target: "draft-ssh-target".to_string(),
            operation: "test_draft_connection",
            secs: TEST_CONNECTION_TIMEOUT.as_secs(),
        })??;

        if output.exit_code != 0 || !output.stdout.contains("WEBCASA_HOSTNAME=") {
            return Err(SshServerError::ConnectionFailed {
                target: "draft-ssh-target".to_string(),
                reason: "Remote SSH command did not succeed (restricted shell or execution denied)"
                    .to_string(),
            });
        }

        let parsed = parse_inspection_output(&output.stdout);
        Ok(DraftConnectionProbe {
            hostname: (!parsed.hostname.is_empty()).then_some(parsed.hostname),
            os: (!parsed.os.is_empty()).then_some(parsed.os),
            docker_version: parsed.docker_version,
        })
    }

    /// Execute a validated, human-approved remote Docker / Compose action on a pinned SSH server.
    #[allow(
        clippy::too_many_arguments,
        reason = "Explicit pinned connection parameters avoid wrapping transient credentials in extra structs"
    )]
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
                     cat > \"$TMP\" && \
                     mv -f \"$TMP\" \"$DIR/compose.yml\" && \
                     chmod 600 \"$DIR/compose.yml\" && \
                     docker compose -p \"webcasa-{slug}\" -f \"$DIR/compose.yml\" up -d --remove-orphans'"
                );
                (cmd, Some(compose_yaml.as_bytes().to_vec()))
            }
            RemoteDockerAction::ComposeDown { project_slug } => {
                let slug = validate_managed_slug(project_slug)?;
                let cmd = format!(
                    "sh -euc '\
                     DIR=/opt/webcasa-managed/{slug}; \
                     test -f \"$DIR/compose.yml\" && \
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
                     cat > \"$TMP\" && \
                     mv -f \"$TMP\" \"$DIR/compose.yml\" && \
                     chmod 600 \"$DIR/compose.yml\" && \
                     docker compose -p \"webcasa-{slug}\" -f \"$DIR/compose.yml\" pull'"
                );
                (cmd, Some(compose_yaml.as_bytes().to_vec()))
            }
        };

        self.run_transfer_command(
            server_id,
            &[address],
            expected_fingerprint,
            username,
            credentials,
            &command,
            stdin_bytes.as_deref(),
            action_timeout_for(action),
            redactor,
        )
        .await
    }
}

fn append_capped(buf: &mut Vec<u8>, chunk: &[u8], truncated: &mut bool) {
    append_capped_limit(buf, chunk, MAX_COMMAND_OUTPUT_BYTES, truncated);
}

fn append_capped_limit(
    buf: &mut Vec<u8>,
    chunk: &[u8],
    limit: usize,
    truncated: &mut bool,
) {
    append_capped_with_mode(buf, chunk, limit, OutputCaptureMode::Tail, truncated);
}

fn append_capped_with_mode(
    buf: &mut Vec<u8>,
    chunk: &[u8],
    limit: usize,
    mode: OutputCaptureMode,
    truncated: &mut bool,
) {
    if limit == 0 {
        if !chunk.is_empty() {
            *truncated = true;
        }
        return;
    }
    match mode {
        OutputCaptureMode::Head => {
            if buf.len() >= limit {
                if !chunk.is_empty() {
                    *truncated = true;
                }
                return;
            }
            let remaining = limit - buf.len();
            if chunk.len() > remaining {
                buf.extend_from_slice(&chunk[..remaining]);
                *truncated = true;
            } else {
                buf.extend_from_slice(chunk);
            }
        }
        OutputCaptureMode::Tail => {
            if chunk.len() > limit || (chunk.len() == limit && !buf.is_empty()) {
                buf.clear();
                buf.extend_from_slice(&chunk[chunk.len() - limit..]);
                *truncated = true;
            } else if buf.len() > limit - chunk.len() {
                let overflow = buf.len() - (limit - chunk.len());
                if overflow >= buf.len() {
                    buf.clear();
                } else {
                    buf.drain(..overflow);
                }
                buf.extend_from_slice(chunk);
                *truncated = true;
            } else {
                buf.extend_from_slice(chunk);
            }
        }
    }
}

fn bytes_to_utf8_with_mode(bytes: &[u8], truncated: bool, mode: OutputCaptureMode) -> String {
    match mode {
        OutputCaptureMode::Head => bytes_to_utf8_head(bytes, truncated),
        OutputCaptureMode::Tail => bytes_to_utf8_tail(bytes, truncated),
    }
}

fn bytes_to_utf8_head(bytes: &[u8], truncated: bool) -> String {
    if !truncated {
        return String::from_utf8_lossy(bytes).into_owned();
    }
    let end = match std::str::from_utf8(bytes) {
        Ok(_) => bytes.len(),
        Err(err) if err.error_len().is_none() => err.valid_up_to(),
        Err(_) => {
            let mut e = bytes.len();
            let search_start = e.saturating_sub(3);
            for idx in (search_start..e).rev() {
                if let Some(expected) = expected_utf8_char_len(bytes[idx]) {
                    let present = e - idx;
                    if present < expected
                        && bytes[idx + 1..]
                            .iter()
                            .all(|b| (b & 0b1100_0000) == 0b1000_0000)
                    {
                        e = idx;
                        break;
                    }
                }
            }
            e
        }
    };
    String::from_utf8_lossy(&bytes[..end]).into_owned()
}

fn bytes_to_utf8_tail(bytes: &[u8], truncated: bool) -> String {
    let mut start = 0;
    if truncated {
        while start < bytes.len() && start < 3 && (bytes[start] & 0b1100_0000) == 0b1000_0000 {
            start += 1;
        }
    }
    String::from_utf8_lossy(&bytes[start..]).into_owned()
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
    let mut in_ports = false;
    let mut ports_marker_seen = false;
    let mut ports_unavailable = false;
    let mut ports_truncated = false;
    let mut raw_port_lines: usize = 0;
    let mut listening_ports_set: std::collections::BTreeSet<ListeningPortSummary> =
        std::collections::BTreeSet::new();

    for line in stdout.lines() {
        if line == "WEBCASA_CONTAINERS_BEGIN" {
            in_containers = true;
            continue;
        }
        if line == "WEBCASA_CONTAINERS_END" {
            in_containers = false;
            continue;
        }
        if line == "WEBCASA_PORTS_BEGIN" {
            in_ports = true;
            ports_marker_seen = true;
            continue;
        }
        if line == "WEBCASA_PORTS_END" {
            in_ports = false;
            continue;
        }
        if line == "WEBCASA_PORTS_UNAVAILABLE" {
            ports_unavailable = true;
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
        if in_ports {
            if line.trim().is_empty() {
                continue;
            }
            raw_port_lines += 1;
            if raw_port_lines > MAX_LISTENING_PORTS {
                ports_truncated = true;
            }
            if line.len() > MAX_PORT_LINE_BYTES {
                ports_truncated = true;
                continue;
            }
            if let Some((address, port)) = parse_tcp_listening_endpoint(line) {
                if listening_ports_set.len() >= MAX_LISTENING_PORTS {
                    ports_truncated = true;
                } else {
                    listening_ports_set.insert(ListeningPortSummary {
                        protocol: "tcp".to_string(),
                        address,
                        port,
                    });
                }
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

    let listening_ports_status = if ports_unavailable || !ports_marker_seen {
        ListeningPortsStatus::Unavailable
    } else if ports_truncated {
        ListeningPortsStatus::Truncated
    } else {
        ListeningPortsStatus::Ok
    };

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
        listening_tcp_ports: listening_ports_set.into_iter().collect(),
        listening_ports_status,
        ssh_kex_algorithm: None,
    }
}

/// Parse a local endpoint printed by `ss -ltnH` or `netstat -ltn`, e.g.
/// `0.0.0.0:80`, `*:443`, `[::]:22`, `:::8080`, `127.0.0.1%lo:3000`.
fn parse_tcp_listening_endpoint(raw: &str) -> Option<(String, u16)> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let (host_part, port_part) = trimmed.rsplit_once(':')?;
    let port: u16 = port_part.parse().ok()?;
    if port == 0 {
        return None;
    }
    let clean_host = host_part
        .trim_start_matches('[')
        .trim_end_matches(']')
        .split('%')
        .next()
        .unwrap_or("")
        .trim();
    let normalized_host = match clean_host {
        "" | "*" => "0.0.0.0".to_string(),
        other => other.to_string(),
    };
    Some((normalized_host, port))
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

    #[test]
    fn maps_ssh_signals_to_posix_exit_codes() {
        assert_eq!(sig_to_posix_exit_code(&russh::Sig::INT), 130);
        assert_eq!(sig_to_posix_exit_code(&russh::Sig::KILL), 137);
        assert_eq!(sig_to_posix_exit_code(&russh::Sig::TERM), 143);
        assert_eq!(
            sig_to_posix_exit_code(&russh::Sig::Custom("SIGUSR2".to_string())),
            140
        );
        assert_eq!(
            sig_to_posix_exit_code(&russh::Sig::Custom("UNKNOWN".to_string())),
            143
        );
    }

    #[tokio::test]
    async fn pty_slots_are_isolated_from_short_ops_and_enforce_per_user_cap() {
        let pool = SshClientPool::new(2);

        let (p1, g1) = pool.acquire_pty_slots("uid:1").await.expect("pty 1");
        let (p2, g2) = pool.acquire_pty_slots("uid:1").await.expect("pty 2");

        // Same user cannot exceed MAX_CONCURRENT_SSH_PTY_PER_USER (2).
        let err = pool
            .acquire_pty_slots("uid:1")
            .await
            .err()
            .expect("third pty for same user must fail");
        assert!(matches!(
            err,
            SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_SSH_PTY_PER_USER
            }
        ));

        // Another user can still acquire remaining global PTY slots, and short_ops stays unaffected.
        let (p3, g3) = pool.acquire_pty_slots("uid:2").await.expect("pty 3");
        let (p4, g4) = pool.acquire_pty_slots("uid:2").await.expect("pty 4");
        let short = pool.acquire_short_slot().await.expect("short slot unaffected");

        drop((p1, g1, p2, g2, p3, g3, p4, g4, short));

        // After releasing guards, user 1 can acquire again cleanly.
        let (_p5, _g5) = pool.acquire_pty_slots("uid:1").await.expect("pty released");
    }

    #[test]
    fn parses_bounded_tcp_listening_ports_and_distinguishes_truncation_and_unavailable() {
        let sample = "\
WEBCASA_HOSTNAME=edge-1
WEBCASA_PORTS_BEGIN
0.0.0.0:80
*:443
[::]:443
127.0.0.1%lo:3000
0.0.0.0:80
garbage-line
WEBCASA_PORTS_END
";
        let parsed = parse_inspection_output(sample);
        assert_eq!(parsed.listening_ports_status, ListeningPortsStatus::Ok);
        assert_eq!(parsed.listening_tcp_ports.len(), 4);
        assert!(parsed.listening_tcp_ports.iter().any(|p| p.address == "0.0.0.0" && p.port == 80));
        assert!(parsed.listening_tcp_ports.iter().any(|p| p.address == "0.0.0.0" && p.port == 443));
        assert!(parsed.listening_tcp_ports.iter().any(|p| p.address == "::" && p.port == 443));
        assert!(parsed.listening_tcp_ports.iter().any(|p| p.address == "127.0.0.1" && p.port == 3000));

        // Unavailable marker
        let unavailable = parse_inspection_output("WEBCASA_HOSTNAME=edge-1\nWEBCASA_PORTS_UNAVAILABLE\n");
        assert_eq!(unavailable.listening_ports_status, ListeningPortsStatus::Unavailable);
        assert!(unavailable.listening_tcp_ports.is_empty());

        // Truncation when > MAX_LISTENING_PORTS entries are returned
        let mut many = String::from("WEBCASA_PORTS_BEGIN\n");
        for port in 1000..(1000 + MAX_LISTENING_PORTS + 3) {
            many.push_str(&format!("0.0.0.0:{port}\n"));
        }
        many.push_str("WEBCASA_PORTS_END\n");
        let truncated = parse_inspection_output(&many);
        assert_eq!(truncated.listening_ports_status, ListeningPortsStatus::Truncated);
        assert_eq!(truncated.listening_tcp_ports.len(), MAX_LISTENING_PORTS);

        // Even with duplicates (fewer than MAX_LISTENING_PORTS unique entries), exceeding the
        // raw 64-line probe budget must report Truncated rather than Ok.
        let mut dup_capped = String::from("WEBCASA_PORTS_BEGIN\n");
        for _ in 0..(MAX_LISTENING_PORTS + 1) {
            dup_capped.push_str("0.0.0.0:80\n");
        }
        dup_capped.push_str("WEBCASA_PORTS_END\n");
        let dup_parsed = parse_inspection_output(&dup_capped);
        assert_eq!(
            dup_parsed.listening_ports_status,
            ListeningPortsStatus::Truncated
        );
        assert_eq!(dup_parsed.listening_tcp_ports.len(), 1);
    }

    #[test]
    fn hardened_preferred_prefers_mlkem_and_excludes_sha1_ssh_rsa() {
        let preferred = hardened_preferred();
        assert_eq!(
            preferred.kex.first().map(|k| k.as_ref()),
            Some("mlkem768x25519-sha256"),
            "hybrid ML-KEM-768 + X25519 should be the top-priority SSH KEX"
        );
        assert!(
            !preferred
                .key
                .iter()
                .any(|alg| matches!(alg, Algorithm::Rsa { hash: None })),
            "legacy SHA-1 ssh-rsa host key signature must not be advertised"
        );
        assert!(
            preferred
                .key
                .iter()
                .any(|alg| matches!(alg, Algorithm::Ed25519)),
            "Ed25519 host key signature must remain enabled"
        );
    }

    #[test]
    fn legacy_inspection_json_deserializes_with_none_ssh_kex() {
        let legacy = serde_json::json!({
            "hostname": "alma10",
            "os": "AlmaLinux 10.3",
            "kernel": "Linux 6.12",
            "arch": "x86_64",
            "cpu_cores": 2,
            "uptime_seconds": 100,
            "load_average": "0.10 0.10 0.10",
            "memory_total_bytes": 1024,
            "memory_used_bytes": 512,
            "memory_available_bytes": 512,
            "disk_total_bytes": 4096,
            "disk_used_bytes": 1024,
            "disk_available_bytes": 3072,
            "docker_version": "27.0.0",
            "containers": []
        });
        let parsed: ServerInspection =
            serde_json::from_value(legacy).expect("legacy snapshot without ssh_kex_algorithm");
        assert_eq!(parsed.ssh_kex_algorithm, None);
    }

    #[tokio::test]
    async fn log_stream_slots_are_isolated_from_short_ops_and_enforce_per_server_cap() {
        let pool = SshClientPool::new(1);
        let mut held = Vec::new();
        for _ in 0..MAX_CONCURRENT_LOG_STREAMS_PER_SERVER {
            held.push(pool.acquire_log_stream_slots(10).expect("server 10 stream"));
        }

        // 5th stream to the same server fails immediately with ServerLogStreamLimited.
        let err = pool
            .acquire_log_stream_slots(10)
            .err()
            .expect("5th stream on same server must fail");
        assert!(matches!(
            err,
            SshServerError::ServerLogStreamLimited {
                server_id: 10,
                limit: MAX_CONCURRENT_LOG_STREAMS_PER_SERVER
            }
        ));

        // Short ops pool remains completely unblocked even with log streams saturated.
        let short = pool
            .acquire_short_slot()
            .await
            .expect("short_ops must remain unblocked");
        drop(short);

        // Another server can still open a log stream.
        let other = pool
            .acquire_log_stream_slots(20)
            .expect("server 20 stream allowed");

        // Dropping all permits releases both global and per-server slots and prunes the map.
        drop(held);
        drop(other);
        assert_eq!(pool.log_streams.available_permits(), MAX_CONCURRENT_LOG_STREAMS);
        assert!(pool
            .log_stream_servers
            .lock()
            .expect("lock")
            .is_empty());

        // Re-acquiring succeeds after release.
        let (_g, _s) = pool
            .acquire_log_stream_slots(10)
            .expect("server 10 stream re-acquired");
    }

    #[test]
    fn log_stream_global_cap_rejects_excess_streams_and_releases_server_slot() {
        let pool = SshClientPool::new(2);
        let mut held = Vec::new();
        for i in 0..MAX_CONCURRENT_LOG_STREAMS {
            let server_id = (i / MAX_CONCURRENT_LOG_STREAMS_PER_SERVER) as i32;
            held.push(pool.acquire_log_stream_slots(server_id).expect("global stream"));
        }
        let err = pool
            .acquire_log_stream_slots(999)
            .err()
            .expect("stream beyond global cap must fail");
        assert!(matches!(
            err,
            SshServerError::ConcurrencyLimited {
                limit: MAX_CONCURRENT_LOG_STREAMS
            }
        ));
        // Failed global acquisition must not leak an idle entry for server 999.
        assert!(!pool
            .log_stream_servers
            .lock()
            .expect("lock")
            .contains_key(&999));
        drop(held);
        assert_eq!(pool.log_streams.available_permits(), MAX_CONCURRENT_LOG_STREAMS);
        assert!(pool
            .log_stream_servers
            .lock()
            .expect("lock")
            .is_empty());
    }

    #[test]
    fn append_capped_limit_preserves_tail_and_skips_split_utf8_prefix() {
        // Exact boundary does not flag truncation.
        let mut exact = Vec::new();
        let mut trunc = false;
        append_capped_limit(&mut exact, b"12345", 5, &mut trunc);
        assert_eq!(exact, b"12345");
        assert!(!trunc);

        // Incremental overflow keeps newest bytes.
        append_capped_limit(&mut exact, b"67", 5, &mut trunc);
        assert_eq!(exact, b"34567");
        assert!(trunc);

        // Single chunk larger than limit keeps its tail.
        let mut big = Vec::new();
        let mut big_trunc = false;
        append_capped_limit(&mut big, b"abcdefghij", 4, &mut big_trunc);
        assert_eq!(big, b"ghij");
        assert!(big_trunc);

        // Multi-byte Chinese characters exceeding limit must never emit leading U+FFFD.
        let text = "旧日志头部的中文内容".repeat(5) + "最新错误：连接被拒绝";
        let mut utf8_buf = Vec::new();
        let mut utf8_trunc = false;
        let limit = 25; // deliberately not a multiple of 3 bytes
        for chunk in text.as_bytes().chunks(7) {
            append_capped_limit(&mut utf8_buf, chunk, limit, &mut utf8_trunc);
        }
        assert!(utf8_trunc);
        assert!(utf8_buf.len() <= limit);
        let decoded = bytes_to_utf8_tail(&utf8_buf, utf8_trunc);
        assert!(!decoded.contains('\u{FFFD}'), "unexpected U+FFFD: {decoded:?}");
        assert!(text.ends_with(&decoded), "expected tail of source: {decoded:?}");
    }

    #[test]
    fn utf8_line_decoder_handles_split_multibyte_and_interleaved_streams() {
        let chinese = "部署成功：你好世界\n";
        let emoji = "🚀启动完成\r\n";

        // Byte-by-byte split across packets.
        let mut dec = Utf8LineDecoder::new(16 * 1024);
        let mut out = Vec::new();
        for b in chinese.as_bytes().iter().chain(emoji.as_bytes().iter()) {
            out.extend(dec.push(&[*b]));
        }
        assert!(dec.finish().is_none());
        assert_eq!(out, vec!["部署成功：你好世界", "🚀启动完成"]);

        // 2-byte and 3-byte boundary splits.
        for chunk_size in [2usize, 3usize, 5usize] {
            let mut d = Utf8LineDecoder::new(16 * 1024);
            let mut lines = Vec::new();
            let combined = format!("{chinese}{emoji}最后一行无换行");
            for chunk in combined.as_bytes().chunks(chunk_size) {
                lines.extend(d.push(chunk));
            }
            if let Some(tail) = d.finish() {
                lines.push(tail);
            }
            assert_eq!(
                lines,
                vec!["部署成功：你好世界", "🚀启动完成", "最后一行无换行"]
            );
            assert!(lines.iter().all(|l| !l.contains('\u{FFFD}')));
        }

        // Oversized line without newline must not split trailing incomplete UTF-8 char.
        let mut capped = Utf8LineDecoder::new(5);
        let raw = "你好世界".as_bytes(); // 12 bytes
        let mut emitted = Vec::new();
        emitted.extend(capped.push(&raw[..7])); // includes complete "你", "好", and 1st byte of "世"
        emitted.extend(capped.push(&raw[7..]));
        if let Some(tail) = capped.finish() {
            emitted.push(tail);
        }
        assert_eq!(emitted.concat(), "你好世界");
        assert!(emitted.iter().all(|l| !l.contains('\u{FFFD}')));

        // Separate stdout and stderr decoders keep interleaved partial lines intact.
        let mut stdout_dec = Utf8LineDecoder::new(16 * 1024);
        let mut stderr_dec = Utf8LineDecoder::new(16 * 1024);
        let mut stdout_lines = Vec::new();
        let mut stderr_lines = Vec::new();
        let out_bytes = "标准输出：你好\n".as_bytes();
        let err_bytes = "错误输出：警告\n".as_bytes();
        stdout_lines.extend(stdout_dec.push(&out_bytes[..7]));
        stderr_lines.extend(stderr_dec.push(&err_bytes[..8]));
        stdout_lines.extend(stdout_dec.push(&out_bytes[7..]));
        stderr_lines.extend(stderr_dec.push(&err_bytes[8..]));
        assert_eq!(stdout_lines, vec!["标准输出：你好"]);
        assert_eq!(stderr_lines, vec!["错误输出：警告"]);
    }

    #[test]
    fn pem_line_redactor_masks_multiline_blocks_and_recovers_after_cap() {
        let redactor = SecretRedactor::new([]);
        let mut pem = PemLineRedactor::new();

        // Normal lines before PEM block pass through.
        assert_eq!(pem.redact_line("before line", &redactor), "before line");

        // Multiline PEM private key leaks zero body bytes.
        let begin_out = pem.redact_line("-----BEGIN OPENSSH PRIVATE KEY-----", &redactor);
        assert!(!begin_out.contains("OPENSSH"));
        let body_1 = pem.redact_line("b3BlbnNzaC1rZXktdjEAAAAABG5vbmU=", &redactor);
        let body_2 = pem.redact_line("SECRETKEYBODYLINE1234567890==", &redactor);
        let end_out = pem.redact_line("-----END OPENSSH PRIVATE KEY-----", &redactor);
        assert_eq!(body_1, "[REDACTED PRIVATE KEY]");
        assert_eq!(body_2, "[REDACTED PRIVATE KEY]");
        assert_eq!(end_out, "[REDACTED PRIVATE KEY]");

        // Normal line after END passes through intact.
        assert_eq!(pem.redact_line("after line", &redactor), "after line");

        // Single-line BEGIN+END does not swallow subsequent lines.
        let inline_out = pem.redact_line(
            "prefix -----BEGIN PRIVATE KEY-----abc-----END PRIVATE KEY-----",
            &redactor,
        );
        assert!(!inline_out.contains("abc"));
        assert_eq!(pem.redact_line("still normal", &redactor), "still normal");

        // Unterminated BEGIN recovers after MAX_PEM_BLOCK_LINES (128).
        let _ = pem.redact_line("-----BEGIN RSA PRIVATE KEY-----", &redactor);
        for i in 0..MAX_PEM_BLOCK_LINES {
            let line = format!("body-line-{i}");
            let out = pem.redact_line(&line, &redactor);
            assert_eq!(out, "[REDACTED PRIVATE KEY]", "line {i} must be redacted");
        }
        assert_eq!(
            pem.redact_line("recovered normal log line", &redactor),
            "recovered normal log line"
        );
    }

    #[test]
    fn append_capped_with_mode_head_keeps_oldest_and_tail_keeps_newest() {
        let mut head_buf = Vec::new();
        let mut head_trunc = false;
        append_capped_with_mode(
            &mut head_buf,
            b"WEBCASA_HOSTNAME=edge-01\n",
            16,
            OutputCaptureMode::Head,
            &mut head_trunc,
        );
        append_capped_with_mode(
            &mut head_buf,
            b"MORE_VERBOSE_OUTPUT=12345\n",
            16,
            OutputCaptureMode::Head,
            &mut head_trunc,
        );
        assert!(head_trunc);
        assert_eq!(head_buf, b"WEBCASA_HOSTNAME");

        let mut tail_buf = Vec::new();
        let mut tail_trunc = false;
        append_capped_with_mode(
            &mut tail_buf,
            b"OLD_HEADER=abc\n",
            10,
            OutputCaptureMode::Tail,
            &mut tail_trunc,
        );
        append_capped_with_mode(
            &mut tail_buf,
            b"NEW_TAIL=9",
            10,
            OutputCaptureMode::Tail,
            &mut tail_trunc,
        );
        assert!(tail_trunc);
        assert_eq!(tail_buf, b"NEW_TAIL=9");

        // Head UTF-8 boundary truncation drops incomplete trailing char instead of emitting U+FFFD.
        let zh = "主机名：节点一二三四";
        let mut zh_head = Vec::new();
        let mut zh_trunc = false;
        append_capped_with_mode(&mut zh_head, zh.as_bytes(), 10, OutputCaptureMode::Head, &mut zh_trunc);
        assert!(zh_trunc);
        let decoded = bytes_to_utf8_with_mode(&zh_head, zh_trunc, OutputCaptureMode::Head);
        assert!(!decoded.contains('\u{FFFD}'), "unexpected U+FFFD: {decoded:?}");
        assert!(zh.starts_with(&decoded), "expected prefix of source: {decoded:?}");
    }

    #[test]
    fn log_stream_slots_recover_from_poisoned_mutex() {
        let pool = SshClientPool::new(1);
        let servers = pool.log_stream_servers.clone();
        let _ = std::panic::catch_unwind(move || {
            let _guard = servers.lock().expect("lock");
            panic!("intentional poison");
        });
        assert!(pool.log_stream_servers.is_poisoned());

        let (global, server_guard) = pool
            .acquire_log_stream_slots(42)
            .expect("must recover from poisoned mutex");
        drop((global, server_guard));

        let remaining = pool
            .log_stream_servers
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        assert!(remaining.is_empty());
    }

    #[test]
    fn action_timeout_for_uses_600s_for_compose_and_120s_for_fast_actions() {
        assert_eq!(
            action_timeout_for(&RemoteDockerAction::ContainerRestart {
                container: "web".to_string(),
            }),
            Duration::from_secs(120)
        );
        assert_eq!(
            action_timeout_for(&RemoteDockerAction::ContainerLogs {
                container: "web".to_string(),
                tail: 100,
            }),
            Duration::from_secs(120)
        );
        assert_eq!(
            action_timeout_for(&RemoteDockerAction::ComposeUp {
                project_slug: "demo".to_string(),
                compose_yaml: "services: {}".to_string(),
            }),
            Duration::from_secs(600)
        );
        assert_eq!(
            action_timeout_for(&RemoteDockerAction::ComposeDown {
                project_slug: "demo".to_string(),
            }),
            Duration::from_secs(600)
        );
        assert_eq!(
            action_timeout_for(&RemoteDockerAction::ComposePull {
                project_slug: "demo".to_string(),
                compose_yaml: "services: {}".to_string(),
            }),
            Duration::from_secs(600)
        );
    }
}
