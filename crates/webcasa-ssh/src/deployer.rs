// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Agentless SSH `ContainerDeployer` implementation and zero-registry
//! streaming image transfer (`docker save | gzip` → `russh` stdin → `gzip -dc | docker load`).

use std::collections::HashMap;
use std::io::Write;
use std::sync::Arc;
use std::time::Duration;

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use flate2::write::GzEncoder;
use flate2::Compression;
use futures::StreamExt;
use serde::Deserialize;
use webcasa_deployer::remote::RemotePullCredentials;
use webcasa_deployer::{
    normalize_platform, ContainerDeployer, ContainerInfo, ContainerStats, ContainerStatus,
    DeployRequest, DeployResult, DeployerError, ExecResult, ImageBuilder, PortMapping, Protocol,
    MAX_EXEC_OUTPUT_BYTES,
};
use zeroize::Zeroizing;

use crate::error::SshServerError;
use crate::policy::{
    build_ssh_env_delivery, is_host_sensitive_env_key, shell_escape_single_quoted,
    validate_container_ref, validate_env_key, validate_image_ref, validate_label, SecretRedactor,
};
use crate::service::{DeployableSshTarget, SshServerService};

const SHORT_DOCKER_TIMEOUT: Duration = Duration::from_secs(30);
const RUN_DOCKER_TIMEOUT: Duration = Duration::from_secs(120);
const PULL_DOCKER_TIMEOUT: Duration = Duration::from_secs(10 * 60);
const LOG_STREAM_MAX_DURATION: Duration = Duration::from_secs(30 * 60);
const GZIP_FLUSH_THRESHOLD_BYTES: usize = 64 * 1024;

/// Agentless SSH-backed `ContainerDeployer` targeting a single verified SSH server.
///
/// Re-loads the server's pinned host key, status, and DNS resolution from
/// `SshServerService` on every operation so revoked host keys or updated
/// endpoints take effect immediately without caching stale credentials.
#[derive(Clone)]
pub struct SshContainerDeployer {
    service: Arc<SshServerService>,
    server_id: i32,
}

impl SshContainerDeployer {
    pub fn new(service: Arc<SshServerService>, server_id: i32) -> Self {
        Self { service, server_id }
    }

    pub fn server_id(&self) -> i32 {
        self.server_id
    }

    /// Open an interactive PTY session inside a container on this pinned SSH host.
    pub async fn open_pty_session(
        &self,
        container_id: &str,
        user_key: &str,
        cols: u32,
        rows: u32,
    ) -> Result<crate::client::SshPtyHandle, SshServerError> {
        let target = self
            .service
            .load_deployable_connection(self.server_id)
            .await?;
        self.service
            .ssh_pool()
            .open_container_pty_session(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                container_id,
                user_key,
                cols,
                rows,
            )
            .await
    }

    async fn load_target(&self) -> Result<DeployableSshTarget, DeployerError> {
        self.service
            .load_deployable_connection(self.server_id)
            .await
            .map_err(|err| map_ssh_err("load SSH target", self.server_id, err))
    }

    async fn run_short(
        &self,
        target: &DeployableSshTarget,
        command: &str,
        stdin: Option<&[u8]>,
        timeout: Duration,
        extra_redactor: Option<&SecretRedactor>,
    ) -> Result<crate::client::RemoteCommandResult, DeployerError> {
        let redactor = extra_redactor.unwrap_or(&target.redactor);
        self.service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                command,
                stdin,
                timeout,
                redactor,
            )
            .await
            .map_err(|err| map_ssh_err("SSH docker command", self.server_id, err))
    }

    async fn run_transfer(
        &self,
        target: &DeployableSshTarget,
        command: &str,
        stdin: Option<&[u8]>,
        timeout: Duration,
        extra_redactor: Option<&SecretRedactor>,
    ) -> Result<crate::client::RemoteCommandResult, DeployerError> {
        let redactor = extra_redactor.unwrap_or(&target.redactor);
        self.service
            .ssh_pool()
            .run_transfer_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                command,
                stdin,
                timeout,
                redactor,
            )
            .await
            .map_err(|err| map_ssh_err("SSH transfer command", self.server_id, err))
    }

    /// Query the remote Docker daemon's canonical platform (e.g. `linux/amd64`,
    /// `linux/arm64`). Returns `Ok(None)` if Docker did not report a platform.
    pub async fn remote_platform(&self) -> Result<Option<String>, DeployerError> {
        let target = self.load_target().await?;
        let out = self
            .run_short(
                &target,
                "docker info --format '{{.OSType}}/{{.Architecture}}'",
                None,
                SHORT_DOCKER_TIMEOUT,
                None,
            )
            .await?;
        if out.exit_code != 0 {
            return Err(DeployerError::DeploymentFailed(format!(
                "Failed to query Docker platform on SSH server {} ('{}'): {}",
                target.server_id,
                target.server_name,
                best_error_line(&out)
            )));
        }
        let raw = out.stdout.trim();
        if raw.is_empty() || raw == "/" {
            Ok(None)
        } else if let Some((os, arch)) = raw.split_once('/') {
            Ok(Some(normalize_platform(os, arch)))
        } else {
            Ok(Some(normalize_platform("linux", raw)))
        }
    }

    /// Inspect a remote image's ID (`sha256:...`), returning `Ok(None)` when absent.
    pub async fn remote_image_id(&self, image_name: &str) -> Result<Option<String>, DeployerError> {
        let image = validate_image_ref(image_name)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!(
            "docker image inspect --format '{{{{.Id}}}}' -- {}",
            shell_escape_single_quoted(&image)
        );
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code == 0 {
            let id = out.stdout.trim();
            if !id.is_empty() {
                return Ok(Some(id.to_string()));
            }
        }
        Ok(None)
    }

    /// Pull an external registry image directly on the remote SSH host.
    ///
    /// When private registry credentials are supplied, they are passed solely
    /// via `docker login --password-stdin` inside a `0700` temporary
    /// `DOCKER_CONFIG` directory cleaned up via `trap` on exit so the host's
    /// default `~/.docker/config.json` is never modified and secrets never
    /// appear in process arguments.
    pub async fn pull_external_image(
        &self,
        reference: &str,
        target_tag: &str,
        credentials: Option<&RemotePullCredentials>,
    ) -> Result<(), DeployerError> {
        let image_ref = validate_image_ref(reference)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let tag = validate_image_ref(target_tag)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;

        let (cmd, stdin_secret, redactor) = if let Some(creds) = credentials {
            let secret = creds
                .password
                .as_deref()
                .or(creds.identity_token.as_deref())
                .unwrap_or("");
            let username = creds.username.as_deref().unwrap_or("");
            let registry = creds.server_address.as_deref().unwrap_or("");
            if username.contains('\0')
                || username.contains('\n')
                || username.contains('\r')
                || registry.contains('\0')
                || registry.contains('\n')
                || registry.contains('\r')
            {
                return Err(DeployerError::DeploymentFailed(
                    "Registry pull credentials contain disallowed control characters".to_string(),
                ));
            }
            if secret.is_empty() {
                let ref_esc = shell_escape_single_quoted(&image_ref);
                let tag_step = if image_ref != tag {
                    format!(
                        " && docker tag -- {ref_esc} {}",
                        shell_escape_single_quoted(&tag)
                    )
                } else {
                    String::new()
                };
                (
                    format!("sh -euc 'docker pull -- {ref_esc}{tag_step}'"),
                    None,
                    None,
                )
            } else {
                // Pass username, registry, image ref, and optional target tag as
                // positional parameters outside the single-quoted `sh -euc` body
                // so no nested-quote escaping is ever needed and arbitrary
                // characters (including single quotes) cannot break out into shell
                // commands.
                let user_esc = shell_escape_single_quoted(username);
                let reg_esc = shell_escape_single_quoted(registry);
                let ref_esc = shell_escape_single_quoted(&image_ref);
                let tag_esc = if image_ref != tag {
                    shell_escape_single_quoted(&tag)
                } else {
                    "''".to_string()
                };
                let script = format!(
                    "sh -euc 'umask 077; CFG=$(mktemp -d); chmod 700 \"$CFG\"; \
                     trap \"rm -rf \\\"$CFG\\\"\" EXIT; \
                     if [ -n \"$1\" ] && [ -n \"$2\" ]; then \
                       DOCKER_CONFIG=\"$CFG\" docker login --username \"$1\" --password-stdin \"$2\" >/dev/null; \
                     elif [ -n \"$1\" ]; then \
                       DOCKER_CONFIG=\"$CFG\" docker login --username \"$1\" --password-stdin >/dev/null; \
                     elif [ -n \"$2\" ]; then \
                       DOCKER_CONFIG=\"$CFG\" docker login --password-stdin \"$2\" >/dev/null; \
                     else \
                       DOCKER_CONFIG=\"$CFG\" docker login --password-stdin >/dev/null; \
                     fi && \
                     DOCKER_CONFIG=\"$CFG\" docker pull -- \"$3\" && \
                     if [ -n \"$4\" ]; then DOCKER_CONFIG=\"$CFG\" docker tag -- \"$3\" \"$4\"; fi' \
                     _ {user_esc} {reg_esc} {ref_esc} {tag_esc}"
                );
                let mut secrets = vec![secret.to_string()];
                secrets.extend(target.extra_secrets.clone());
                (
                    script,
                    Some(Zeroizing::new(format!("{secret}\n").into_bytes())),
                    Some(SecretRedactor::new(secrets)),
                )
            }
        } else {
            let ref_esc = shell_escape_single_quoted(&image_ref);
            let tag_step = if image_ref != tag {
                format!(
                    " && docker tag -- {ref_esc} {}",
                    shell_escape_single_quoted(&tag)
                )
            } else {
                String::new()
            };
            let script = format!("sh -euc 'docker pull -- {ref_esc}{tag_step}'");
            (script, None, None)
        };

        let out = self
            .run_transfer(
                &target,
                &cmd,
                stdin_secret.as_deref().map(Vec::as_slice),
                PULL_DOCKER_TIMEOUT,
                redactor.as_ref(),
            )
            .await?;

        if out.exit_code != 0 {
            return Err(DeployerError::DeploymentFailed(format!(
                "Failed to pull image '{image_ref}' on SSH server {} ('{}'): {}",
                target.server_id,
                target.server_name,
                best_error_line(&out)
            )));
        }
        Ok(())
    }

    /// Stream a locally-built Docker image over SSH (`export_image_stream` →
    /// bounded `flate2` gzip → `russh` stdin → `gzip -dc | docker load`) with
    /// zero external registry requirement and bounded control-plane memory.
    ///
    /// Skips transfer when the remote host already holds `expected_image_id`
    /// under `image_tag`. Verifies remote architecture matches the local image
    /// before transferring bytes.
    pub async fn stream_load_image_from_builder(
        &self,
        builder: &dyn ImageBuilder,
        image_tag: &str,
        expected_image_id: Option<&str>,
    ) -> Result<(), DeployerError> {
        let tag = validate_image_ref(image_tag)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;

        // Check if remote host already has the exact content-addressed image.
        if let Some(remote_id) = self.remote_image_id(&tag).await? {
            if expected_image_id.is_none_or(|expected| remote_id == expected) {
                tracing::info!(
                    ssh_server_id = self.server_id,
                    image = %tag,
                    image_id = %remote_id,
                    "Remote SSH server already has matching image; skipping transfer"
                );
                return Ok(());
            }
        }

        // Pre-transfer architecture check so we never stream hundreds of MB
        // only to fail with exec format error on the remote host.
        if let (Ok(local_info), Ok(Some(remote_plat))) = (
            builder.inspect_image(&tag).await,
            self.remote_platform().await,
        ) {
            if !webcasa_deployer::platforms_match(&local_info.platform, &remote_plat) {
                return Err(DeployerError::DeploymentFailed(format!(
                    "Image '{tag}' is built for {}, but SSH server {} runs {}; build for a matching platform or select a compatible SSH target",
                    local_info.platform, self.server_id, remote_plat
                )));
            }
        }

        let target = self.load_target().await?;
        let mut tar_stream = builder.export_image_stream(&tag).await.map_err(|e| {
            DeployerError::DeploymentFailed(format!(
                "Failed to export local image '{tag}' for SSH transfer to server {}: {e}",
                target.server_id
            ))
        })?;

        // Two small bounded channels keep memory footprint flat (< 2 MiB) on 2 GB control planes:
        //   async docker save stream -> raw_tx (cap 4) -> blocking GzEncoder -> gz_tx (cap 8) -> russh stdin
        let (raw_tx, mut raw_rx) = tokio::sync::mpsc::channel::<Result<bytes::Bytes, String>>(4);
        let (gz_tx, gz_rx) = tokio::sync::mpsc::channel::<Result<Vec<u8>, String>>(8);

        let producer = tokio::spawn(async move {
            while let Some(item) = tar_stream.next().await {
                let mapped = item.map_err(|e| e.to_string());
                if raw_tx.send(mapped).await.is_err() {
                    break;
                }
            }
        });

        let compressor = tokio::task::spawn_blocking(move || {
            struct ChannelSink {
                tx: tokio::sync::mpsc::Sender<Result<Vec<u8>, String>>,
                pending: Vec<u8>,
            }
            impl Write for ChannelSink {
                fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
                    self.pending.extend_from_slice(buf);
                    if self.pending.len() >= GZIP_FLUSH_THRESHOLD_BYTES {
                        let out = std::mem::take(&mut self.pending);
                        if self.tx.blocking_send(Ok(out)).is_err() {
                            return Err(std::io::Error::new(
                                std::io::ErrorKind::BrokenPipe,
                                "SSH image receiver closed",
                            ));
                        }
                    }
                    Ok(buf.len())
                }
                fn flush(&mut self) -> std::io::Result<()> {
                    if !self.pending.is_empty() {
                        let out = std::mem::take(&mut self.pending);
                        if self.tx.blocking_send(Ok(out)).is_err() {
                            return Err(std::io::Error::new(
                                std::io::ErrorKind::BrokenPipe,
                                "SSH image receiver closed",
                            ));
                        }
                    }
                    Ok(())
                }
            }

            let sink = ChannelSink {
                tx: gz_tx.clone(),
                pending: Vec::with_capacity(GZIP_FLUSH_THRESHOLD_BYTES),
            };
            let mut encoder = GzEncoder::new(sink, Compression::fast());
            while let Some(item) = raw_rx.blocking_recv() {
                match item {
                    Ok(chunk) => {
                        if let Err(err) = encoder.write_all(&chunk) {
                            let _ = gz_tx.blocking_send(Err(format!("gzip write failed: {err}")));
                            return;
                        }
                    }
                    Err(err_msg) => {
                        let _ = gz_tx.blocking_send(Err(err_msg));
                        return;
                    }
                }
            }
            match encoder.finish() {
                Ok(mut sink) => {
                    if let Err(err) = sink.flush() {
                        let _ = gz_tx.blocking_send(Err(format!("gzip flush failed: {err}")));
                    }
                }
                Err(err) => {
                    let _ = gz_tx.blocking_send(Err(format!("gzip finish failed: {err}")));
                }
            }
        });

        let ssh_res = self
            .service
            .ssh_pool()
            .run_streaming_stdin_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                "sh -euc 'gzip -dc | docker load'",
                gz_rx,
                &target.redactor,
            )
            .await;

        producer.abort();
        let _ = compressor.await;

        let out = ssh_res.map_err(|err| map_ssh_err("stream image load", self.server_id, err))?;
        if out.exit_code != 0 {
            return Err(DeployerError::DeploymentFailed(format!(
                "Remote 'gzip -dc | docker load' failed on SSH server {} ('{}') for image '{tag}': {}",
                target.server_id,
                target.server_name,
                best_error_line(&out)
            )));
        }

        // Verify the expected tag is now present on the remote daemon.
        if self.remote_image_id(&tag).await?.is_none() {
            return Err(DeployerError::DeploymentFailed(format!(
                "Image stream completed on SSH server {} ('{}'), but tag '{tag}' was not found after docker load",
                target.server_id, target.server_name
            )));
        }
        Ok(())
    }
}

/// Build the POSIX single-quoted `docker run` shell script (without any env
/// values in argv — single-line vars flow into a mode `0600` temp `--env-file`
/// and multi-line vars are base64-decoded and exported via pure POSIX `sh`
/// without `eval`, passed to Docker solely by key name with `-e KEY`).
pub(crate) fn build_docker_run_command(
    request: &DeployRequest,
    multiline_keys: &[String],
    uses_framed_stdin: bool,
) -> Result<String, DeployerError> {
    let container_name = validate_container_ref(&request.container_name)
        .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
    let image_name = validate_image_ref(&request.image_name)
        .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;

    let env_file_var = if uses_framed_stdin {
        "_wc_env_file"
    } else {
        "ENV_FILE"
    };
    let env_file_ref = format!("\"${env_file_var}\"");

    let mut args: Vec<String> = vec![
        "docker".to_string(),
        "run".to_string(),
        "-d".to_string(),
        "--name".to_string(),
        shell_escape_single_quoted(&container_name),
        "--restart".to_string(),
        shell_escape_single_quoted(&request.restart_policy.to_string()),
        "--env-file".to_string(),
        env_file_ref.clone(),
    ];

    for key in multiline_keys {
        validate_env_key(key).map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        if is_host_sensitive_env_key(key) {
            return Err(DeployerError::DeploymentFailed(format!(
                "Host-runtime environment variable '{key}' cannot be delivered as a multi-line SSH variable"
            )));
        }
        args.push("-e".to_string());
        args.push(shell_escape_single_quoted(key));
    }

    if let Some(cpus) = request.resource_limits.cpu_limit {
        if cpus.is_finite() && cpus > 0.0 {
            args.push("--cpus".to_string());
            args.push(shell_escape_single_quoted(&format!("{cpus:.3}")));
        }
    }
    if let Some(mem_mb) = request.resource_limits.memory_limit_mb {
        if mem_mb > 0 {
            args.push("--memory".to_string());
            args.push(shell_escape_single_quoted(&format!("{mem_mb}m")));
        }
    }

    if let Some(log_cfg) = &request.log_config {
        if log_cfg.max_size.chars().any(char::is_control) {
            return Err(DeployerError::DeploymentFailed(
                "Invalid container log max_size containing control characters".to_string(),
            ));
        }
        args.push("--log-driver".to_string());
        args.push("'json-file'".to_string());
        args.push("--log-opt".to_string());
        args.push(shell_escape_single_quoted(&format!(
            "max-size={}",
            log_cfg.max_size
        )));
        args.push("--log-opt".to_string());
        args.push(shell_escape_single_quoted(&format!(
            "max-file={}",
            log_cfg.max_file
        )));
    }

    for mapping in &request.port_mappings {
        let proto = match mapping.protocol {
            Protocol::Tcp => "tcp",
            Protocol::Udp => "udp",
        };
        let host_bind = match mapping.host_ip.as_deref().map(str::trim) {
            Some(ip) if !ip.is_empty() => {
                if !ip
                    .bytes()
                    .all(|b| b.is_ascii_hexdigit() || matches!(b, b'.' | b':' | b'[' | b']'))
                {
                    return Err(DeployerError::DeploymentFailed(format!(
                        "Invalid host_ip '{ip}' in port mapping"
                    )));
                }
                if ip.contains(':') && !ip.starts_with('[') {
                    format!("[{ip}]")
                } else {
                    ip.to_string()
                }
            }
            // Bind 0.0.0.0 so the control plane Pingora proxy can reach the
            // remote ephemeral port over the network.
            _ => "0.0.0.0".to_string(),
        };
        let spec = format!(
            "{host_bind}:{}:{}/{proto}",
            mapping.host_port, mapping.container_port
        );
        args.push("-p".to_string());
        args.push(shell_escape_single_quoted(&spec));
    }

    let mut label_keys: Vec<&String> = request.labels.keys().collect();
    label_keys.sort_unstable();
    for key in label_keys {
        let val = request.labels.get(key).map(String::as_str).unwrap_or("");
        validate_label(key, val).map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        args.push("--label".to_string());
        args.push(shell_escape_single_quoted(&format!("{key}={val}")));
    }

    if let Some(entrypoint) = &request.entrypoint {
        if entrypoint.is_empty() {
            args.push("--entrypoint".to_string());
            args.push("''".to_string());
        } else if let Some(first) = entrypoint.first() {
            if first.contains('\0') {
                return Err(DeployerError::DeploymentFailed(
                    "Entrypoint contains NUL byte".to_string(),
                ));
            }
            args.push("--entrypoint".to_string());
            args.push(shell_escape_single_quoted(first));
        }
    }

    args.push(shell_escape_single_quoted(&image_name));

    if let Some(entrypoint) = &request.entrypoint {
        if entrypoint.len() > 1 {
            for arg in &entrypoint[1..] {
                if arg.contains('\0') {
                    return Err(DeployerError::DeploymentFailed(
                        "Entrypoint argument contains NUL byte".to_string(),
                    ));
                }
                args.push(shell_escape_single_quoted(arg));
            }
        }
    }
    if let Some(cmd) = &request.command {
        for arg in cmd {
            if arg.contains('\0') {
                return Err(DeployerError::DeploymentFailed(
                    "Container command contains NUL byte".to_string(),
                ));
            }
            args.push(shell_escape_single_quoted(arg));
        }
    }

    let docker_cmd = args.join(" ");
    let inner = if uses_framed_stdin {
        format!(
            "umask 077; _wc_env_file=$(mktemp); chmod 600 \"$_wc_env_file\"; \
             trap \"rm -f \\\"$_wc_env_file\\\"\" EXIT; \
             while IFS= read -r _wc_line; do \
               case \"$_wc_line\" in \
                 S\\ *) printf '%s\\n' \"${{_wc_line#S }}\" >> \"$_wc_env_file\" ;; \
                 M\\ *) \
                   _wc_rest=${{_wc_line#M }}; \
                   _wc_k=${{_wc_rest%% *}}; \
                   _wc_b64=${{_wc_rest#* }}; \
                   _wc_val=$(printf '%s' \"$_wc_b64\" | base64 -d; printf x); \
                   _wc_val=${{_wc_val%x}}; \
                   export \"${{_wc_k}}=${{_wc_val}}\" ;; \
               esac; \
             done && {docker_cmd}"
        )
    } else {
        format!(
            "umask 077; ENV_FILE=$(mktemp); chmod 600 \"$ENV_FILE\"; \
             trap \"rm -f \\\"$ENV_FILE\\\"\" EXIT; cat > \"$ENV_FILE\" && {docker_cmd}"
        )
    };
    Ok(format!("sh -euc {}", shell_escape_single_quoted(&inner)))
}

const MAX_ENV_SECRET_LINES_PER_VAR: usize = 64;
const MAX_TOTAL_ENV_SECRETS: usize = 256;

fn collect_env_secrets(vars: &HashMap<String, String>, out: &mut Vec<String>) {
    let mut added = 0usize;
    let mut keys: Vec<&String> = vars.keys().collect();
    keys.sort_unstable();
    for key in keys {
        if added >= MAX_TOTAL_ENV_SECRETS {
            break;
        }
        let Some(val) = vars.get(key) else {
            continue;
        };
        if val.len() >= 6 {
            out.push(val.clone());
            added += 1;
        }
        if added < MAX_TOTAL_ENV_SECRETS && val.bytes().any(|b| matches!(b, b'\n' | b'\r')) {
            let mut lines_added = 0usize;
            for line in val.lines() {
                if lines_added >= MAX_ENV_SECRET_LINES_PER_VAR
                    || added >= MAX_TOTAL_ENV_SECRETS
                {
                    break;
                }
                let trimmed = line.trim();
                if trimmed.len() >= 12
                    && !(trimmed.starts_with("-----BEGIN ") && trimmed.ends_with("-----"))
                    && !(trimmed.starts_with("-----END ") && trimmed.ends_with("-----"))
                {
                    out.push(trimmed.to_string());
                    lines_added += 1;
                    added += 1;
                }
            }
        }
    }
}

#[async_trait]
impl ContainerDeployer for SshContainerDeployer {
    async fn deploy_container(&self, request: DeployRequest) -> Result<DeployResult, DeployerError> {
        if !request.secrets.is_empty() {
            return Err(DeployerError::SecretMountFailed {
                container_name: request.container_name,
                reason: "File-mounted secrets (/run/secrets) are not supported on agentless SSH targets; configure them as environment variables instead".to_string(),
            });
        }
        if request.control_plane_grants_socket {
            return Err(DeployerError::DeploymentFailed(
                "Host Docker socket grants are not supported on agentless SSH targets".to_string(),
            ));
        }

        let env_delivery = build_ssh_env_delivery(&request.environment_vars)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let run_script = build_docker_run_command(
            &request,
            &env_delivery.multiline_keys,
            env_delivery.uses_framed_stdin,
        )?;

        let target = self.load_target().await?;

        // Build a redactor covering SSH credentials, every non-trivial env value,
        // and individual body lines of multi-line secrets (e.g. PEM keys).
        let mut secrets = target.extra_secrets.clone();
        collect_env_secrets(&request.environment_vars, &mut secrets);
        let redactor = SecretRedactor::new(secrets);

        let out = self
            .run_transfer(
                &target,
                &run_script,
                Some(env_delivery.stdin_payload.as_slice()),
                RUN_DOCKER_TIMEOUT,
                Some(&redactor),
            )
            .await?;

        if out.exit_code != 0 {
            return Err(DeployerError::DeploymentFailed(format!(
                "docker run failed on SSH server {} ('{}'): {}",
                target.server_id,
                target.server_name,
                best_error_line(&out)
            )));
        }

        let container_id = out
            .stdout
            .lines()
            .last()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                DeployerError::DeploymentFailed(format!(
                    "docker run succeeded on SSH server {} ('{}') but returned no container ID",
                    target.server_id, target.server_name
                ))
            })?
            .to_string();

        let info = self.get_container_info(&container_id).await?;
        let primary_requested_port = request
            .port_mappings
            .first()
            .map(|p| p.container_port)
            .unwrap_or(0);
        let resolved_mapping = info
            .ports
            .iter()
            .find(|p| p.container_port == primary_requested_port)
            .or_else(|| info.ports.first());

        let (container_port, host_port) = match resolved_mapping {
            Some(m) => (m.container_port, m.host_port),
            None => (primary_requested_port, 0),
        };

        Ok(DeployResult {
            container_id: info.container_id,
            container_name: info.container_name,
            container_port,
            host_port,
            status: info.status,
            docker_socket_mounted: false,
        })
    }

    async fn exec_in_container(
        &self,
        container_id: &str,
        command: Vec<String>,
        timeout: Duration,
    ) -> Result<ExecResult, DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::ExecFailed {
                container_id: container_id.to_string(),
                reason: e.to_string(),
            })?;
        if command.is_empty() {
            return Err(DeployerError::ExecFailed {
                container_id: cid,
                reason: "Command must not be empty".to_string(),
            });
        }
        let mut parts = vec![
            "docker".to_string(),
            "exec".to_string(),
            "--".to_string(),
            shell_escape_single_quoted(&cid),
        ];
        for arg in &command {
            if arg.contains('\0') {
                return Err(DeployerError::ExecFailed {
                    container_id: cid,
                    reason: "Command argument contains NUL byte".to_string(),
                });
            }
            parts.push(shell_escape_single_quoted(arg));
        }

        let target = self.load_target().await?;
        let res = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &parts.join(" "),
                None,
                timeout,
                &target.redactor,
            )
            .await;

        let out = match res {
            Ok(out) => out,
            Err(SshServerError::TimedOut { secs, .. }) => {
                return Err(DeployerError::ExecTimeout {
                    container_id: cid,
                    timeout_secs: secs,
                });
            }
            Err(err) => {
                return Err(DeployerError::ExecFailed {
                    container_id: cid,
                    reason: err.to_string(),
                });
            }
        };

        // Enforce `ExecResult` contract: combined output capped at MAX_EXEC_OUTPUT_BYTES (4096).
        let combined = if out.stderr.is_empty() {
            out.stdout
        } else if out.stdout.is_empty() {
            out.stderr
        } else {
            format!("{}\n{}", out.stdout, out.stderr)
        };
        let mut truncated = out.truncated;
        let output = truncate_utf8_bytes(&combined, MAX_EXEC_OUTPUT_BYTES, &mut truncated);

        Ok(ExecResult {
            exit_code: i64::from(out.exit_code),
            output,
            truncated,
        })
    }

    async fn start_container(&self, container_id: &str) -> Result<(), DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!("docker start -- {}", shell_escape_single_quoted(&cid));
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "start", &out));
        }
        Ok(())
    }

    async fn stop_container(&self, container_id: &str) -> Result<(), DeployerError> {
        self.stop_container_with_grace(container_id, Duration::from_secs(10))
            .await
    }

    async fn stop_container_with_grace(
        &self,
        container_id: &str,
        grace: Duration,
    ) -> Result<(), DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let secs = grace.as_secs().clamp(1, 3600);
        let cmd = format!(
            "docker stop -t {secs} -- {}",
            shell_escape_single_quoted(&cid)
        );
        let timeout = Duration::from_secs(secs.saturating_add(30));
        let out = self.run_short(&target, &cmd, None, timeout, None).await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "stop", &out));
        }
        Ok(())
    }

    async fn pause_container(&self, container_id: &str) -> Result<(), DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!("docker pause -- {}", shell_escape_single_quoted(&cid));
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "pause", &out));
        }
        Ok(())
    }

    async fn resume_container(&self, container_id: &str) -> Result<(), DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!("docker unpause -- {}", shell_escape_single_quoted(&cid));
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "resume", &out));
        }
        Ok(())
    }

    async fn remove_container(&self, container_id: &str) -> Result<(), DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!("docker rm -f -- {}", shell_escape_single_quoted(&cid));
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "remove", &out));
        }
        Ok(())
    }

    async fn get_container_info(&self, container_id: &str) -> Result<ContainerInfo, DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!(
            "docker inspect --format '{{{{json .}}}}' -- {}",
            shell_escape_single_quoted(&cid)
        );
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "inspect", &out));
        }
        parse_docker_inspect_json(&out.stdout)
    }

    async fn get_container_stats(
        &self,
        container_id: &str,
    ) -> Result<ContainerStats, DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!(
            "docker stats --no-stream --format '{{{{json .}}}}' -- {}",
            shell_escape_single_quoted(&cid)
        );
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "stats", &out));
        }
        parse_docker_stats_json(&cid, &out.stdout)
    }

    async fn list_containers(&self) -> Result<Vec<ContainerInfo>, DeployerError> {
        let target = self.load_target().await?;
        let out = self
            .run_short(
                &target,
                "sh -euc 'ids=$(docker ps -aq | head -n 100); if [ -n \"$ids\" ]; then docker inspect --format \"{{json .}}\" $ids; fi'",
                None,
                SHORT_DOCKER_TIMEOUT,
                None,
            )
            .await?;
        if out.exit_code != 0 {
            return Err(DeployerError::Other(format!(
                "Failed to list containers on SSH server {} ('{}'): {}",
                target.server_id,
                target.server_name,
                best_error_line(&out)
            )));
        }
        let mut results = Vec::new();
        for line in out.stdout.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Ok(info) = parse_docker_inspect_json(trimmed) {
                results.push(info);
            }
        }
        Ok(results)
    }

    async fn get_container_logs(&self, container_id: &str) -> Result<String, DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!(
            "docker logs --tail 500 -- {}",
            shell_escape_single_quoted(&cid)
        );
        let out = self
            .run_short(&target, &cmd, None, SHORT_DOCKER_TIMEOUT, None)
            .await?;
        if out.exit_code != 0 {
            return Err(map_docker_cli_error(&cid, "logs", &out));
        }
        if out.stderr.is_empty() {
            Ok(out.stdout)
        } else if out.stdout.is_empty() {
            Ok(out.stderr)
        } else {
            Ok(format!("{}\n{}", out.stdout, out.stderr))
        }
    }

    async fn stream_container_logs(
        &self,
        container_id: &str,
    ) -> Result<Box<dyn futures::Stream<Item = String> + Unpin + Send>, DeployerError> {
        let cid = validate_container_ref(container_id)
            .map_err(|e| DeployerError::DeploymentFailed(e.to_string()))?;
        let target = self.load_target().await?;
        let cmd = format!(
            "docker logs --tail 200 --follow -- {}",
            shell_escape_single_quoted(&cid)
        );
        let rx = self
            .service
            .ssh_pool()
            .open_line_stream(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                LOG_STREAM_MAX_DURATION,
                target.redactor.clone(),
            )
            .await
            .map_err(|err| map_ssh_err("stream container logs", self.server_id, err))?;

        let stream = futures::stream::unfold(rx, |mut rx| async move {
            rx.recv().await.map(|line| (line, rx))
        });
        Ok(Box::new(Box::pin(stream)))
    }

    async fn image_exists(&self, image_name: &str) -> Result<bool, DeployerError> {
        Ok(self.remote_image_id(image_name).await?.is_some())
    }
}

fn map_ssh_err(op: &str, server_id: i32, err: SshServerError) -> DeployerError {
    DeployerError::DeploymentFailed(format!("SSH server {server_id} ({op}): {err}"))
}

fn best_error_line(out: &crate::client::RemoteCommandResult) -> String {
    let stderr = out.stderr.trim();
    if !stderr.is_empty() {
        return stderr.to_string();
    }
    let stdout = out.stdout.trim();
    if !stdout.is_empty() {
        return stdout.to_string();
    }
    format!("exit code {}", out.exit_code)
}

fn map_docker_cli_error(
    cid: &str,
    op: &str,
    out: &crate::client::RemoteCommandResult,
) -> DeployerError {
    let msg = best_error_line(out);
    if msg.to_ascii_lowercase().contains("no such container")
        || msg.to_ascii_lowercase().contains("no such object")
    {
        return DeployerError::ContainerNotFound(format!("{cid}: {msg}"));
    }
    DeployerError::DeploymentFailed(format!("docker {op} failed for '{cid}': {msg}"))
}

fn truncate_utf8_bytes(input: &str, max_bytes: usize, truncated: &mut bool) -> String {
    if input.len() <= max_bytes {
        return input.to_string();
    }
    *truncated = true;
    let mut end = max_bytes;
    while end > 0 && !input.is_char_boundary(end) {
        end -= 1;
    }
    input[..end].to_string()
}

#[derive(Debug, Deserialize)]
struct DockerInspectPayload {
    #[serde(rename = "Id")]
    id: String,
    #[serde(rename = "Name")]
    name: String,
    #[serde(rename = "Created")]
    created: Option<String>,
    #[serde(rename = "RestartCount", default)]
    restart_count: Option<i64>,
    #[serde(rename = "State")]
    state: Option<DockerInspectState>,
    #[serde(rename = "Config")]
    config: Option<DockerInspectConfig>,
    #[serde(rename = "HostConfig")]
    host_config: Option<DockerInspectHostConfig>,
    #[serde(rename = "NetworkSettings")]
    network_settings: Option<DockerInspectNetwork>,
}

#[derive(Debug, Deserialize)]
struct DockerInspectState {
    #[serde(rename = "Status")]
    status: Option<String>,
    #[serde(rename = "ExitCode")]
    exit_code: Option<i32>,
    #[serde(rename = "OOMKilled")]
    oom_killed: Option<bool>,
    #[serde(rename = "Error")]
    error: Option<String>,
    #[serde(rename = "StartedAt")]
    started_at: Option<String>,
    #[serde(rename = "FinishedAt")]
    finished_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DockerInspectConfig {
    #[serde(rename = "Image")]
    image: Option<String>,
    #[serde(rename = "Labels")]
    labels: Option<HashMap<String, String>>,
}

#[derive(Debug, Deserialize)]
struct DockerInspectHostConfig {
    #[serde(rename = "NanoCpus")]
    nano_cpus: Option<i64>,
}

#[derive(Debug, Deserialize)]
struct DockerInspectNetwork {
    #[serde(rename = "Ports")]
    ports: Option<HashMap<String, Option<Vec<DockerPortBinding>>>>,
}

#[derive(Debug, Deserialize)]
struct DockerPortBinding {
    #[serde(rename = "HostIp")]
    host_ip: Option<String>,
    #[serde(rename = "HostPort")]
    host_port: Option<String>,
}

fn parse_docker_timestamp(raw: Option<&str>) -> Option<DateTime<Utc>> {
    let text = raw?.trim();
    if text.is_empty() || text.starts_with("0001-01-01") {
        return None;
    }
    DateTime::parse_from_rfc3339(text)
        .ok()
        .map(|dt| dt.with_timezone(&Utc))
}

pub(crate) fn parse_docker_inspect_json(raw: &str) -> Result<ContainerInfo, DeployerError> {
    let trimmed = raw.trim();
    let payload: DockerInspectPayload = serde_json::from_str(trimmed).map_err(|e| {
        DeployerError::Other(format!("Failed to parse remote docker inspect JSON: {e}"))
    })?;

    let state = payload.state.as_ref();
    let status = match state
        .and_then(|s| s.status.as_deref())
        .unwrap_or("created")
        .to_ascii_lowercase()
        .as_str()
    {
        "running" => ContainerStatus::Running,
        "paused" => ContainerStatus::Paused,
        "exited" => ContainerStatus::Exited,
        "dead" => ContainerStatus::Dead,
        "created" | "restarting" => ContainerStatus::Created,
        _ => ContainerStatus::Stopped,
    };

    let mut ports = Vec::new();
    if let Some(port_map) = payload.network_settings.and_then(|n| n.ports) {
        let mut keys: Vec<String> = port_map.keys().cloned().collect();
        keys.sort_unstable();
        for key in keys {
            let Some(Some(bindings)) = port_map.get(&key) else {
                continue;
            };
            let mut parts = key.split('/');
            let Ok(container_port) = parts.next().unwrap_or("").parse::<u16>() else {
                continue;
            };
            let protocol = match parts.next().unwrap_or("tcp") {
                "udp" => Protocol::Udp,
                _ => Protocol::Tcp,
            };
            if let Some(binding) = bindings.first() {
                if let Some(host_port) = binding
                    .host_port
                    .as_deref()
                    .and_then(|p| p.parse::<u16>().ok())
                {
                    ports.push(PortMapping {
                        host_port,
                        container_port,
                        protocol,
                        host_ip: binding.host_ip.clone().filter(|s| !s.is_empty()),
                    });
                }
            }
        }
    }

    let is_running = status == ContainerStatus::Running;
    let exit_code = if is_running {
        None
    } else {
        state.and_then(|s| s.exit_code)
    };
    let oom_killed = if is_running {
        None
    } else {
        state.and_then(|s| s.oom_killed)
    };
    let exit_reason = if is_running {
        None
    } else if oom_killed == Some(true) {
        Some("OOMKilled".to_string())
    } else {
        exit_code.map(|c| format!("Exit code {c}"))
    };
    let error_message = state
        .and_then(|s| s.error.as_deref())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    let cpu_limit_cores = payload
        .host_config
        .and_then(|h| h.nano_cpus)
        .filter(|n| *n > 0)
        .map(|n| n as f64 / 1_000_000_000.0);

    Ok(ContainerInfo {
        container_id: payload.id,
        container_name: payload.name.trim_start_matches('/').to_string(),
        image_name: payload
            .config
            .as_ref()
            .and_then(|c| c.image.clone())
            .unwrap_or_default(),
        status,
        created_at: parse_docker_timestamp(payload.created.as_deref()).unwrap_or_else(Utc::now),
        ports,
        // Intentionally never pull back container env vars over inspect to avoid secret exposure.
        environment_vars: HashMap::new(),
        restart_count: payload.restart_count,
        labels: payload
            .config
            .and_then(|c| c.labels)
            .unwrap_or_default(),
        exit_code,
        exit_reason,
        oom_killed,
        error_message,
        finished_at: if is_running {
            None
        } else {
            parse_docker_timestamp(state.and_then(|s| s.finished_at.as_deref()))
        },
        started_at: parse_docker_timestamp(state.and_then(|s| s.started_at.as_deref())),
        cpu_limit_cores,
    })
}

#[derive(Debug, Deserialize)]
struct DockerStatsPayload {
    #[serde(rename = "Name", default)]
    name: String,
    #[serde(rename = "CPUPerc", default)]
    cpu_perc: String,
    #[serde(rename = "MemUsage", default)]
    mem_usage: String,
    #[serde(rename = "MemPerc", default)]
    mem_perc: String,
    #[serde(rename = "NetIO", default)]
    net_io: String,
    #[serde(rename = "BlockIO", default)]
    block_io: String,
}

fn parse_percent(raw: &str) -> f64 {
    raw.trim()
        .trim_end_matches('%')
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && *v >= 0.0)
        .unwrap_or(0.0)
}

fn parse_human_bytes(raw: &str) -> u64 {
    let trimmed = raw.trim();
    let split = trimmed
        .find(|c: char| !c.is_ascii_digit() && c != '.')
        .unwrap_or(trimmed.len());
    let Ok(val) = trimmed[..split].parse::<f64>() else {
        return 0;
    };
    let unit = trimmed[split..].trim().to_ascii_lowercase();
    let mult: f64 = match unit.as_str() {
        "b" | "" => 1.0,
        "kb" => 1_000.0,
        "kib" => 1024.0,
        "mb" => 1_000_000.0,
        "mib" => 1024.0 * 1024.0,
        "gb" => 1_000_000_000.0,
        "gib" => 1024.0 * 1024.0 * 1024.0,
        "tb" => 1_000_000_000_000.0,
        "tib" => 1024.0 * 1024.0 * 1024.0 * 1024.0,
        _ => 1.0,
    };
    if val.is_finite() && val >= 0.0 {
        (val * mult) as u64
    } else {
        0
    }
}

fn parse_pair_bytes(raw: &str) -> (u64, u64) {
    let mut parts = raw.split('/');
    let first = parts.next().map(parse_human_bytes).unwrap_or(0);
    let second = parts.next().map(parse_human_bytes).unwrap_or(0);
    (first, second)
}

pub(crate) fn parse_docker_stats_json(
    container_id: &str,
    raw: &str,
) -> Result<ContainerStats, DeployerError> {
    let line = raw
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty())
        .ok_or_else(|| DeployerError::Other("Empty docker stats response".to_string()))?;
    let payload: DockerStatsPayload = serde_json::from_str(line)
        .map_err(|e| DeployerError::Other(format!("Failed to parse docker stats JSON: {e}")))?;

    let (mem_used, mem_limit) = parse_pair_bytes(&payload.mem_usage);
    let (net_rx, net_tx) = parse_pair_bytes(&payload.net_io);
    let (blk_read, blk_write) = parse_pair_bytes(&payload.block_io);

    Ok(ContainerStats {
        container_id: container_id.to_string(),
        container_name: payload.name,
        cpu_percent: parse_percent(&payload.cpu_perc),
        cpu_limit_cores: None,
        online_cpus: None,
        memory_bytes: mem_used,
        memory_limit_bytes: (mem_limit > 0).then_some(mem_limit),
        memory_percent: Some(parse_percent(&payload.mem_perc)),
        network_rx_bytes: net_rx,
        network_tx_bytes: net_tx,
        block_read_bytes: Some(blk_read),
        block_write_bytes: Some(blk_write),
        restart_count: None,
        started_at: None,
        timestamp: Utc::now(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use webcasa_deployer::{ResourceLimits, RestartPolicy};

    #[test]
    fn docker_run_command_never_embeds_env_values_and_escapes_arguments() {
        let mut env = HashMap::new();
        env.insert("DATABASE_URL".to_string(), "postgres://secret@host/db".to_string());
        let mut labels = HashMap::new();
        labels.insert("sh.temps.project_id".to_string(), "42".to_string());

        let req = DeployRequest {
            image_name: "demo-app:v1".to_string(),
            container_name: "demo_app_1".to_string(),
            environment_vars: env,
            secrets: HashMap::new(),
            port_mappings: vec![PortMapping {
                host_port: 0,
                container_port: 3000,
                protocol: Protocol::Tcp,
                host_ip: None,
            }],
            network_name: None,
            extra_networks: vec![],
            resource_limits: ResourceLimits {
                cpu_limit: Some(0.5),
                memory_limit_mb: Some(256),
                disk_limit_mb: None,
            },
            restart_policy: RestartPolicy::UnlessStopped,
            log_path: PathBuf::from("/tmp/log"),
            command: Some(vec!["sh".to_string(), "-c".to_string(), "echo 'hi'".to_string()]),
            entrypoint: None,
            log_config: None,
            labels,
            project_slug: Some("demo-app".to_string()),
            control_plane_grants_socket: false,
            allowed_capabilities: vec![],
        };

        let script = build_docker_run_command(&req, &[], false).expect("valid command");
        assert!(!script.contains("postgres://secret@host/db"));
        assert!(!script.contains("DATABASE_URL"));
        assert!(script.contains("--env-file"));
        assert!(script.contains("umask 077"));
        assert!(script.contains("0.0.0.0:0:3000/tcp"));
        assert!(script.contains("sh.temps.project_id=42"));
    }

    #[test]
    fn parses_remote_docker_inspect_and_stats_json() {
        let inspect = r#"{
            "Id": "abc123def456",
            "Name": "/demo-web-1",
            "Created": "2026-12-07T02:00:00Z",
            "RestartCount": 1,
            "State": {
                "Status": "running",
                "ExitCode": 0,
                "OOMKilled": false,
                "Error": "",
                "StartedAt": "2026-12-07T02:00:05Z",
                "FinishedAt": "0001-01-01T00:00:00Z"
            },
            "Config": {
                "Image": "demo-app:v1",
                "Labels": {"sh.temps.managed": "true"}
            },
            "HostConfig": {"NanoCpus": 500000000},
            "NetworkSettings": {
                "Ports": {
                    "3000/tcp": [{"HostIp": "0.0.0.0", "HostPort": "32768"}]
                }
            }
        }"#;
        let info = parse_docker_inspect_json(inspect).expect("valid inspect");
        assert_eq!(info.container_id, "abc123def456");
        assert_eq!(info.container_name, "demo-web-1");
        assert_eq!(info.status, ContainerStatus::Running);
        assert_eq!(info.ports.len(), 1);
        assert_eq!(info.ports[0].container_port, 3000);
        assert_eq!(info.ports[0].host_port, 32768);
        assert_eq!(info.cpu_limit_cores, Some(0.5));
        assert!(info.environment_vars.is_empty());

        let stats_raw = r#"{"Name":"demo-web-1","CPUPerc":"12.50%","MemUsage":"64MiB / 512MiB","MemPerc":"12.50%","NetIO":"1.5kB / 2.5kB","BlockIO":"0B / 4KiB"}"#;
        let stats = parse_docker_stats_json("abc123def456", stats_raw).expect("valid stats");
        assert_eq!(stats.cpu_percent, 12.5);
        assert_eq!(stats.memory_bytes, 64 * 1024 * 1024);
        assert_eq!(stats.memory_limit_bytes, Some(512 * 1024 * 1024));
        assert_eq!(stats.network_rx_bytes, 1500);
        assert_eq!(stats.block_write_bytes, Some(4096));
    }

    #[test]
    fn exec_output_truncation_respects_utf8_boundaries() {
        let mut trunc = false;
        let s = "你好世界".repeat(500); // 6000 bytes
        let out = truncate_utf8_bytes(&s, MAX_EXEC_OUTPUT_BYTES, &mut trunc);
        assert!(trunc);
        assert!(out.len() <= MAX_EXEC_OUTPUT_BYTES);
    }

    #[test]
    fn docker_run_command_respects_private_ipv4_and_ipv6_host_ip_bindings() {
        let base_req = |host_ip: Option<String>| DeployRequest {
            image_name: "python:3.12-alpine".into(),
            container_name: "demo-bind-1".into(),
            environment_vars: HashMap::new(),
            secrets: HashMap::new(),
            port_mappings: vec![PortMapping {
                host_port: 0,
                container_port: 8080,
                protocol: Protocol::Tcp,
                host_ip,
            }],
            network_name: None,
            extra_networks: vec![],
            resource_limits: ResourceLimits {
                cpu_limit: None,
                memory_limit_mb: None,
                disk_limit_mb: None,
            },
            restart_policy: RestartPolicy::UnlessStopped,
            log_path: PathBuf::from("/tmp/log"),
            log_config: None,
            command: None,
            entrypoint: None,
            labels: HashMap::new(),
            project_slug: Some("demo-bind".into()),
            control_plane_grants_socket: false,
            allowed_capabilities: vec![],
        };

        let ipv4_cmd = build_docker_run_command(&base_req(Some("10.0.0.5".into())), &[], false)
            .expect("ipv4 bind command");
        assert!(
            ipv4_cmd.contains("10.0.0.5:0:8080/tcp"),
            "unexpected ipv4 cmd: {ipv4_cmd}"
        );
        assert!(!ipv4_cmd.contains("0.0.0.0:0:8080/tcp"), "{ipv4_cmd}");

        let ipv6_cmd = build_docker_run_command(&base_req(Some("fd12::1".into())), &[], false)
            .expect("ipv6 bind command");
        assert!(
            ipv6_cmd.contains("[fd12::1]:0:8080/tcp"),
            "unexpected ipv6 cmd: {ipv6_cmd}"
        );
    }

    #[test]
    fn multiline_ssh_env_delivery_executes_safely_in_real_posix_sh() {
        use base64::engine::general_purpose::STANDARD as B64;
        use base64::Engine as _;
        use std::io::Write as _;
        use std::os::unix::fs::PermissionsExt;
        use std::process::{Command, Stdio};

        let pem = "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADAN$dollar\"quotes\"'single'\\slash\n-----END PRIVATE KEY-----\n\n";
        let crlf_zh = "第一行\r\n第二行：部署完成\r\n";
        let mut env = HashMap::new();
        env.insert("SINGLE_SIMPLE".to_string(), "value=1 'q' $HOME \\x".to_string());
        env.insert("SINGLE_EMPTY".to_string(), String::new());
        env.insert("TLS_PRIVATE_KEY".to_string(), pem.to_string());
        env.insert("APP_NOTE".to_string(), crlf_zh.to_string());

        let delivery = build_ssh_env_delivery(&env).expect("valid multiline delivery");
        assert!(delivery.uses_framed_stdin);

        let req = DeployRequest {
            image_name: "demo-app:v1".to_string(),
            container_name: "demo_multiline_1".to_string(),
            environment_vars: env.clone(),
            secrets: HashMap::new(),
            port_mappings: vec![],
            network_name: None,
            extra_networks: vec![],
            resource_limits: ResourceLimits {
                cpu_limit: None,
                memory_limit_mb: None,
                disk_limit_mb: None,
            },
            restart_policy: RestartPolicy::UnlessStopped,
            log_path: PathBuf::from("/tmp/log"),
            command: None,
            entrypoint: None,
            log_config: None,
            labels: HashMap::new(),
            project_slug: Some("demo-app".to_string()),
            control_plane_grants_socket: false,
            allowed_capabilities: vec![],
        };

        let script = build_docker_run_command(
            &req,
            &delivery.multiline_keys,
            delivery.uses_framed_stdin,
        )
        .expect("valid framed command");

        // Zero secret values and zero eval in the generated shell command.
        assert!(!script.contains("MIIEvgIBADAN"));
        assert!(!script.contains("BEGIN PRIVATE KEY"));
        assert!(!script.contains("部署完成"));
        assert!(!script.contains("value=1"));
        assert!(!script.contains("eval "));
        assert!(script.contains("-e '\\''APP_NOTE'\\''"));
        assert!(script.contains("-e '\\''TLS_PRIVATE_KEY'\\''"));

        // Create a fake `docker` binary that records args, copies --env-file,
        // and dumps inherited multiline env vars as base64.
        let dir = tempfile::TempDir::new().expect("tempdir");
        let env_dump_path = dir.path().join("env_file_dump");
        let tls_dump_path = dir.path().join("tls_b64");
        let note_dump_path = dir.path().join("note_b64");
        let fake_docker = dir.path().join("docker");
        let fake_script = format!(
            "#!/bin/sh\n\
             set -eu\n\
             envfile=''\n\
             while [ $# -gt 0 ]; do\n\
               if [ \"$1\" = '--env-file' ]; then\n\
                 envfile=\"$2\"\n\
                 shift 2\n\
                 continue\n\
               fi\n\
               shift\n\
             done\n\
             cp \"$envfile\" '{}'\n\
             printf '%s' \"$TLS_PRIVATE_KEY\" | base64 | tr -d '\\n' > '{}'\n\
             printf '%s' \"$APP_NOTE\" | base64 | tr -d '\\n' > '{}'\n\
             echo fake_container_id\n",
            env_dump_path.display(),
            tls_dump_path.display(),
            note_dump_path.display(),
        );
        std::fs::write(&fake_docker, fake_script).expect("write fake docker");
        let mut perms = std::fs::metadata(&fake_docker).expect("meta").permissions();
        perms.set_mode(0o755);
        std::fs::set_permissions(&fake_docker, perms).expect("chmod");

        let current_path = std::env::var("PATH").unwrap_or_default();
        let test_path = format!("{}:{current_path}", dir.path().display());

        let mut child = Command::new("/bin/sh")
            .arg("-c")
            .arg(&script)
            .env("PATH", test_path)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("spawn /bin/sh");
        child
            .stdin
            .as_mut()
            .expect("stdin")
            .write_all(delivery.stdin_payload.as_slice())
            .expect("write framed payload");
        let output = child.wait_with_output().expect("wait /bin/sh");
        assert!(
            output.status.success(),
            "sh failed: stdout={}, stderr={}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        );
        assert_eq!(String::from_utf8_lossy(&output.stdout).trim(), "fake_container_id");

        let dumped_env_file = std::fs::read_to_string(&env_dump_path).expect("read env file");
        assert_eq!(
            dumped_env_file,
            "SINGLE_EMPTY=\nSINGLE_SIMPLE=value=1 'q' $HOME \\x\n"
        );

        let dumped_tls_b64 = std::fs::read_to_string(&tls_dump_path).expect("read tls b64");
        let decoded_tls = B64.decode(dumped_tls_b64.trim()).expect("decode tls b64");
        assert_eq!(decoded_tls, pem.as_bytes());

        let dumped_note_b64 = std::fs::read_to_string(&note_dump_path).expect("read note b64");
        let decoded_note = B64.decode(dumped_note_b64.trim()).expect("decode note b64");
        assert_eq!(decoded_note, crlf_zh.as_bytes());

        // Redactor must mask individual PEM body lines even without BEGIN/END headers.
        let mut collected = Vec::new();
        collect_env_secrets(&env, &mut collected);
        let redactor = SecretRedactor::new(collected);
        let leaked_snippet = "error near MIIEvgIBADAN$dollar\"quotes\"'single'\\slash in config";
        let redacted = redactor.redact(leaked_snippet);
        assert!(!redacted.contains("MIIEvgIBADAN"), "{redacted}");
        assert!(redacted.contains("[REDACTED]"), "{redacted}");
    }

    #[test]
    fn collect_env_secrets_bounds_per_var_and_total_secret_count() {
        // Single variable with 200 long lines caps at 1 (whole value) + 64 lines = 65.
        let mut single_huge = HashMap::new();
        let big_ca = (0..200)
            .map(|i| format!("CERT_BODY_LINE_{i:04}_ABCDEFGHIJKL"))
            .collect::<Vec<_>>()
            .join("\n");
        single_huge.insert("CA_BUNDLE".to_string(), big_ca);
        let mut single_out = Vec::new();
        collect_env_secrets(&single_huge, &mut single_out);
        assert_eq!(single_out.len(), 1 + MAX_ENV_SECRET_LINES_PER_VAR);

        // Multiple huge multiline variables cap strictly at MAX_TOTAL_ENV_SECRETS (256).
        let mut many_huge = HashMap::new();
        for v in 0..10 {
            let bundle = (0..100)
                .map(|i| format!("BUNDLE_{v:02}_LINE_{i:04}_MNOPQRSTUV"))
                .collect::<Vec<_>>()
                .join("\n");
            many_huge.insert(format!("BUNDLE_{v:02}"), bundle);
        }
        let mut many_out = Vec::new();
        collect_env_secrets(&many_huge, &mut many_out);
        assert_eq!(many_out.len(), MAX_TOTAL_ENV_SECRETS);
    }
}
