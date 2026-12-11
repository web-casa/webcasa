// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Agentless SSH Docker Compose stack driver (`SshComposeDriver`).
//!
//! Security & portability invariants:
//! - All Compose YAML validation, variable interpolation, and security-policy
//!   enforcement happen on the control plane before any artifact is shipped.
//! - Artifacts (`docker-compose.yml`, overrides, `.env`, per-service scoped
//!   `secrets/<service>/<KEY>`) are archived in memory into a bounded,
//!   symlink-free `tar.gz` stream (`<= 4 MiB` uncompressed, `<= 128` files) and
//!   streamed over SSH stdin (`run_streaming_stdin_command`). Secrets and YAML
//!   never enter SSH command-line arguments.
//! - Extraction uses POSIX / BusyBox-compatible `gzip -dc | tar -xf - -C "$GEN_DIR"`
//!   with `umask 077` and `chmod -R go-rwx`, supporting both root and non-root
//!   SSH accounts.
//! - Fallback cleanup verifies ownership labels (`sh.temps.managed=true` plus
//!   project/environment labels when present) rather than deleting arbitrary
//!   containers sharing a Compose project label.

use std::collections::HashMap;
use std::io::Write;
use std::net::IpAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};

use flate2::write::GzEncoder;
use flate2::Compression;
use serde::Deserialize;
use webcasa_deployer::compose::{
    ComposeDeployFailure, ComposeDeployRequest, ComposeError, ComposeExecutor,
    ComposePortBinding, ComposeServiceResult, RemoteComposeLayout, RenderedRemoteBundle,
    MAX_REMOTE_BUNDLE_BYTES, MAX_REMOTE_BUNDLE_FILES,
};

use crate::error::SshServerError;
use crate::policy::{
    resolve_ssh_published_bind_ip, shell_escape_single_quoted, validate_compose_root_dir,
    validate_container_ref, validate_label, validate_managed_slug, validate_secret_generation,
    SecretRedactor,
};
use crate::service::{DeployableSshTarget, SshServerService};

const PREFLIGHT_TIMEOUT: Duration = Duration::from_secs(20);
const PULL_TIMEOUT: Duration = Duration::from_secs(300);
const UP_TIMEOUT: Duration = Duration::from_secs(300);
const TEARDOWN_TIMEOUT: Duration = Duration::from_secs(120);
const SHORT_OP_TIMEOUT: Duration = Duration::from_secs(30);
const READY_POLL_INTERVAL: Duration = Duration::from_secs(2);
const DEFAULT_READY_TIMEOUT: Duration = Duration::from_secs(300);
const TAR_STREAM_CHUNK_BYTES: usize = 32 * 1024;
const REMOTE_DISCOVERY_OUTPUT_LIMIT: usize = 512 * 1024;
const MIN_FREE_DISK_KB: u64 = 128 * 1024; // 128 MiB minimum free space for config + pulls

/// Label injected on every SSH Compose container to scope ownership to the
/// specific Web.Casa control-plane instance when multiple control planes share
/// an SSH Docker host.
const WEBCASA_INSTANCE_LABEL: &str = "sh.webcasa.instance";

/// Remote state produced by `SshComposeDriver::prepare` and consumed by `deploy`.
#[derive(Debug, Clone)]
pub struct SshPreparedCompose {
    pub project_name: String,
    pub scoped_project_name: String,
    pub generation: String,
    pub remote_stack_dir: String,
    pub remote_gen_dir: String,
    pub compose_files: Vec<String>,
    pub env_files: Vec<String>,
    pub extra_redacted_values: Vec<String>,
    pub published_bind_ip: IpAddr,
    pub is_public_bind: bool,
}

/// Agentless SSH Docker Compose driver scoped to a single verified SSH server
/// and control-plane instance.
#[derive(Clone)]
pub struct SshComposeDriver {
    service: Arc<SshServerService>,
    server_id: i32,
    instance_id: String,
}

impl SshComposeDriver {
    pub fn new(service: Arc<SshServerService>, server_id: i32, instance_id: String) -> Self {
        Self {
            service,
            server_id,
            instance_id,
        }
    }

    pub fn server_id(&self) -> i32 {
        self.server_id
    }

    fn scoped_project_name(&self, project_name: &str) -> String {
        format!("{project_name}-i{}", self.instance_id)
    }

    fn remote_stack_dir(&self, remote_root: &str, project_name: &str) -> String {
        format!("{remote_root}/{}/{project_name}", self.instance_id)
    }

    async fn load_target(&self, project: &str) -> Result<DeployableSshTarget, ComposeError> {
        self.service
            .load_deployable_connection(self.server_id)
            .await
            .map_err(|err| map_ssh_compose_err(project, "load SSH server", err))
    }

    fn build_redactor(
        target: &DeployableSshTarget,
        extra_values: impl IntoIterator<Item = String>,
    ) -> SecretRedactor {
        let mut secrets = target.extra_secrets.clone();
        secrets.extend(extra_values);
        SecretRedactor::new(secrets)
    }

    /// Resolve and preflight the remote SSH host:
    /// - verifies Docker Compose v2 (`major >= 2`), `tar`, and `gzip`
    /// - selects the managed Compose root dir (explicit `compose_root_dir`, or
    ///   `/opt/webcasa-managed/compose` for root, or `$HOME/.local/share/webcasa-managed/compose`
    ///   for non-root users)
    /// - verifies the root is not a symlink, is writable, and has basic free space.
    async fn preflight_and_resolve_root(
        &self,
        target: &DeployableSshTarget,
        project_name: &str,
    ) -> Result<String, ComposeError> {
        let configured_root = target
            .compose_root_dir
            .as_deref()
            .map(validate_compose_root_dir)
            .transpose()
            .map_err(|err| map_ssh_compose_err(project_name, "validate compose_root_dir", err))?;

        let root_arg = configured_root.as_deref().unwrap_or("");
        let cmd = format!(
            "sh -ec '\
CFG_ROOT=\"$1\"; \
VER=$(docker compose version --short 2>/dev/null || true); \
echo \"WEBCASA_COMPOSE_VER=$VER\"; \
command -v tar >/dev/null 2>&1 && echo \"WEBCASA_TAR=ok\" || echo \"WEBCASA_TAR=missing\"; \
command -v gzip >/dev/null 2>&1 && echo \"WEBCASA_GZIP=ok\" || echo \"WEBCASA_GZIP=missing\"; \
UID_NUM=$(id -u 2>/dev/null || echo 1000); \
if [ -n \"$CFG_ROOT\" ]; then \
  ROOT=\"$CFG_ROOT\"; \
elif [ \"$UID_NUM\" = \"0\" ]; then \
  ROOT=\"/opt/webcasa-managed/compose\"; \
else \
  ROOT=\"$HOME/.local/share/webcasa-managed/compose\"; \
fi; \
echo \"WEBCASA_ROOT=$ROOT\"; \
if [ -L \"$ROOT\" ]; then echo \"WEBCASA_ROOT_ERR=symlink\"; exit 0; fi; \
mkdir -p \"$ROOT\" 2>/dev/null && chmod 700 \"$ROOT\" 2>/dev/null && test -w \"$ROOT\" && echo \"WEBCASA_ROOT_WRITABLE=1\" || echo \"WEBCASA_ROOT_WRITABLE=0\"; \
AVAIL_KB=$(df -Pk \"$ROOT\" 2>/dev/null | awk \"NR==2 {{print \\$4}}\" || echo 0); \
echo \"WEBCASA_AVAIL_KB=$AVAIL_KB\"' _ {}",
            shell_escape_single_quoted(root_arg)
        );

        let res = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                PREFLIGHT_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(project_name, "preflight remote host", err))?;

        parse_preflight_response(project_name, &res.stdout)
    }

    /// Resolve the remote root directory for teardown/stop/cleanup commands
    /// without creating new directories unnecessarily.
    async fn resolve_existing_root(
        &self,
        target: &DeployableSshTarget,
        project_name: &str,
    ) -> Result<String, ComposeError> {
        if let Some(cfg) = target.compose_root_dir.as_deref() {
            return validate_compose_root_dir(cfg)
                .map_err(|err| map_ssh_compose_err(project_name, "validate compose_root_dir", err));
        }
        let cmd = "sh -c 'if [ \"$(id -u)\" = \"0\" ]; then printf \"%s\" \"/opt/webcasa-managed/compose\"; else printf \"%s\" \"$HOME/.local/share/webcasa-managed/compose\"; fi'";
        let res = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                cmd,
                None,
                PREFLIGHT_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(project_name, "resolve remote root", err))?;
        let resolved = res.stdout.trim();
        validate_compose_root_dir(resolved)
            .map_err(|err| map_ssh_compose_err(project_name, "validate resolved root", err))
    }

    /// Phase 1 (zero-downtime): validate, render remote bundle, stream tar.gz
    /// over SSH stdin, extract with `0700`/`0600` permissions, and `docker compose pull`.
    pub async fn prepare(
        &self,
        executor: &ComposeExecutor,
        request: &ComposeDeployRequest,
        generation: &str,
    ) -> Result<SshPreparedCompose, ComposeError> {
        let project_name = validate_managed_slug(&request.project_name)
            .map_err(|err| map_ssh_compose_err(&request.project_name, "validate project_name", err))?;
        let generation = validate_secret_generation(generation)
            .map_err(|err| map_ssh_compose_err(&project_name, "validate generation", err))?;

        let target = self.load_target(&project_name).await?;
        let resolved_bind = resolve_ssh_published_bind_ip(
            target.server_id,
            &target.server_name,
            target.published_bind_ip.as_deref(),
            target.allow_public_port_bind,
            &target.addresses,
        )
        .map_err(|err| ComposeError::CommandFailed {
            project: project_name.clone(),
            reason: err.to_string(),
        })?;

        let remote_root = self.preflight_and_resolve_root(&target, &project_name).await?;
        let scoped_project_name = self.scoped_project_name(&project_name);
        let remote_stack_dir = self.remote_stack_dir(&remote_root, &project_name);
        let remote_gen_dir = format!("{remote_stack_dir}/generations/{generation}");
        let remote_binds_dir = format!("{remote_stack_dir}/binds");
        let remote_secrets_dir = format!("{remote_gen_dir}/secrets");

        // Inject control-plane instance ownership label so teardown/discovery
        // never touch another control plane's stacks sharing this SSH host.
        let mut scoped_request = request.clone();
        scoped_request
            .labels
            .insert(WEBCASA_INSTANCE_LABEL.to_string(), self.instance_id.clone());

        let layout = RemoteComposeLayout {
            remote_gen_dir: remote_gen_dir.clone(),
            remote_binds_dir: remote_binds_dir.clone(),
            remote_secrets_dir,
            published_bind_ip: resolved_bind.ip,
            inject_temps_network: false,
            allow_build_directives: false,
        };
        let bundle = executor.render_remote_bundle(&scoped_request, &layout)?;
        let tar_gz_bytes = pack_remote_bundle_tar_gz(&project_name, &bundle)?;

        let redactor = Self::build_redactor(
            &target,
            request
                .secrets
                .values()
                .chain(request.environment_vars.values())
                .chain(bundle.redacted_env_values.iter())
                .cloned(),
        );

        // Stream tar.gz over SSH stdin to POSIX/BusyBox-compatible extraction.
        // Host-only confidentiality is enforced by `0700` on `$STACK_DIR`,
        // `generations`, `$GEN_DIR`, and `$GEN_DIR/secrets`. Inside `$GEN_DIR`,
        // per-service secret directories use `0755` with `0444` files (matching
        // local delivery in `compose/secrets.rs`) so non-root container UIDs
        // can read their read-only `/run/secrets` mount, while Compose YAML
        // and `.env` files stay `0600`.
        let mut extra_bind_args = String::new();
        for dir in &bundle.persistent_bind_dirs {
            extra_bind_args.push(' ');
            extra_bind_args.push_str(&shell_escape_single_quoted(dir));
        }
        let extract_cmd = format!(
            "sh -euc '\
umask 077; \
STACK_DIR=\"$1\"; \
GEN_DIR=\"$2\"; \
BINDS_DIR=\"$3\"; \
shift 3; \
mkdir -p \"$STACK_DIR/generations\" \"$GEN_DIR\" \"$BINDS_DIR\"; \
chmod 700 \"$STACK_DIR\" \"$STACK_DIR/generations\" \"$GEN_DIR\"; \
for bdir in \"$@\"; do mkdir -p -- \"$bdir\"; done; \
gzip -dc | tar -xf - -C \"$GEN_DIR\"; \
if [ -d \"$GEN_DIR/secrets\" ]; then \
  chmod 700 \"$GEN_DIR/secrets\"; \
  for sdir in \"$GEN_DIR/secrets\"/*; do \
    [ -d \"$sdir\" ] || continue; \
    chmod 755 \"$sdir\"; \
    for sf in \"$sdir\"/*; do [ -f \"$sf\" ] && chmod 444 \"$sf\"; done; \
  done; \
fi; \
if [ -d \"$GEN_DIR/binds_files\" ]; then \
  chmod 755 \"$GEN_DIR/binds_files\"; \
  for bf in \"$GEN_DIR/binds_files\"/*; do [ -f \"$bf\" ] && chmod 644 \"$bf\"; done; \
fi' _ {} {} {}{extra_bind_args}",
            shell_escape_single_quoted(&remote_stack_dir),
            shell_escape_single_quoted(&remote_gen_dir),
            shell_escape_single_quoted(&remote_binds_dir),
        );

        let (tx, rx) = tokio::sync::mpsc::channel::<Result<Vec<u8>, String>>(16);
        let producer = tokio::spawn(async move {
            for chunk in tar_gz_bytes.chunks(TAR_STREAM_CHUNK_BYTES) {
                if tx.send(Ok(chunk.to_vec())).await.is_err() {
                    break;
                }
            }
        });

        let extract_res = self
            .service
            .ssh_pool()
            .run_streaming_stdin_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &extract_cmd,
                rx,
                &redactor,
            )
            .await;
        let _ = producer.await;

        let extract_out = match extract_res {
            Ok(out) => out,
            Err(err) => {
                // Best-effort cleanup of any partially extracted files on transport error/timeout.
                if let Err(cleanup_err) = self.discard_generation(&project_name, &generation).await {
                    tracing::warn!(
                        ssh_server_id = self.server_id,
                        project = %project_name,
                        remote_gen_dir = %remote_gen_dir,
                        cleanup_error = %cleanup_err,
                        "Failed to discard partially uploaded SSH Compose generation after transport failure"
                    );
                }
                return Err(map_ssh_compose_err(&project_name, "upload compose bundle", err));
            }
        };
        if extract_out.exit_code != 0 {
            if let Err(cleanup_err) = self.discard_generation(&project_name, &generation).await {
                tracing::warn!(
                    ssh_server_id = self.server_id,
                    project = %project_name,
                    remote_gen_dir = %remote_gen_dir,
                    cleanup_error = %cleanup_err,
                    "Failed to discard SSH Compose generation after extraction error"
                );
            }
            return Err(ComposeError::CommandFailed {
                project: project_name,
                reason: format!(
                    "failed to extract Compose bundle on SSH server '{}' (exit {}): {}",
                    target.server_name,
                    extract_out.exit_code,
                    extract_out.stderr.trim()
                ),
            });
        }

        // Pull images while the previous stack keeps serving.
        // Compose file and env paths are passed as positional arguments (`"$@"`)
        // to a fixed script so filenames containing spaces or quotes never split.
        let pull_cmd = build_compose_pull_command(
            &remote_gen_dir,
            &scoped_project_name,
            &bundle.compose_files,
            &bundle.env_files,
        );
        let pull_res = self
            .service
            .ssh_pool()
            .run_transfer_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &pull_cmd,
                None,
                PULL_TIMEOUT,
                &redactor,
            )
            .await;

        match pull_res {
            Ok(out) if out.exit_code == 0 => {
                if let Some(sink) = request.output_sink.as_ref() {
                    let lines: Vec<String> = out
                        .stdout
                        .lines()
                        .chain(out.stderr.lines())
                        .map(str::trim)
                        .filter(|l| !l.is_empty())
                        .map(str::to_string)
                        .collect();
                    if !lines.is_empty() {
                        (sink.0)(lines).await;
                    }
                }
                Ok(SshPreparedCompose {
                    project_name,
                    scoped_project_name,
                    generation,
                    remote_stack_dir,
                    remote_gen_dir,
                    compose_files: bundle.compose_files,
                    env_files: bundle.env_files,
                    extra_redacted_values: bundle.redacted_env_values,
                    published_bind_ip: resolved_bind.ip,
                    is_public_bind: resolved_bind.is_public,
                })
            }
            Ok(out) => {
                let _ = self.discard_generation(&project_name, &generation).await;
                Err(ComposeError::CommandFailed {
                    project: project_name,
                    reason: format!(
                        "docker compose pull failed on SSH server '{}' (exit {}): {}",
                        target.server_name,
                        out.exit_code,
                        nonempty_tail(&out.stderr, &out.stdout)
                    ),
                })
            }
            Err(err) => {
                let _ = self.discard_generation(&project_name, &generation).await;
                Err(map_ssh_compose_err(&project_name, "docker compose pull", err))
            }
        }
    }

    /// Phase 2: start the prepared stack (`up -d --force-recreate --remove-orphans`),
    /// poll until every service reaches a healthy/running state, and discover
    /// all published ports.
    pub async fn deploy(
        &self,
        prepared: SshPreparedCompose,
        request: &ComposeDeployRequest,
    ) -> Result<Vec<ComposeServiceResult>, Box<ComposeDeployFailure>> {
        let project_name = prepared.project_name.clone();
        let scoped_project_name = prepared.scoped_project_name.clone();
        let target = self.load_target(&project_name).await.map_err(|error| {
            Box::new(ComposeDeployFailure {
                error,
                containers: Vec::new(),
                cleanup_containers: Vec::new(),
                retention_error: None,
            })
        })?;
        let redactor = Self::build_redactor(
            &target,
            request
                .secrets
                .values()
                .chain(request.environment_vars.values())
                .chain(prepared.extra_redacted_values.iter())
                .cloned(),
        );
        let mut expected_labels = request.labels.clone();
        expected_labels.insert(WEBCASA_INSTANCE_LABEL.to_string(), self.instance_id.clone());

        let up_cmd = build_compose_up_command(
            &prepared.remote_gen_dir,
            &prepared.remote_stack_dir,
            &prepared.generation,
            &scoped_project_name,
            &prepared.compose_files,
            &prepared.env_files,
        );

        let up_out = self
            .service
            .ssh_pool()
            .run_transfer_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &up_cmd,
                None,
                UP_TIMEOUT,
                &redactor,
            )
            .await
            .map_err(|err| {
                Box::new(ComposeDeployFailure {
                    error: map_ssh_compose_err(&project_name, "docker compose up", err),
                    containers: Vec::new(),
                    cleanup_containers: Vec::new(),
                    retention_error: None,
                })
            })?;

        if let Some(sink) = request.output_sink.as_ref() {
            let lines: Vec<String> = up_out
                .stdout
                .lines()
                .chain(up_out.stderr.lines())
                .map(str::trim)
                .filter(|l| !l.is_empty())
                .map(str::to_string)
                .collect();
            if !lines.is_empty() {
                (sink.0)(lines).await;
            }
        }

        if up_out.exit_code != 0 {
            let discovered = self
                .discover_project_containers(&target, &scoped_project_name, &expected_labels)
                .await
                .unwrap_or_default();
            let results: Vec<ComposeServiceResult> =
                discovered.iter().map(DiscoveredRemoteContainer::to_service_result).collect();
            return Err(Box::new(ComposeDeployFailure {
                error: ComposeError::CommandFailed {
                    project: project_name,
                    reason: format!(
                        "docker compose up failed on SSH server '{}' (exit {}): {}",
                        target.server_name,
                        up_out.exit_code,
                        nonempty_tail(&up_out.stderr, &up_out.stdout)
                    ),
                },
                containers: results.clone(),
                cleanup_containers: results,
                retention_error: None,
            }));
        }

        // Poll readiness until all containers are running (and healthy if healthcheck exists).
        let budget = request.ready_timeout.unwrap_or(DEFAULT_READY_TIMEOUT);
        let deadline = Instant::now() + budget;

        loop {
            let discovered = self
                .discover_project_containers(&target, &scoped_project_name, &expected_labels)
                .await
                .map_err(|error| {
                    Box::new(ComposeDeployFailure {
                        error,
                        containers: Vec::new(),
                        cleanup_containers: Vec::new(),
                        retention_error: None,
                    })
                })?;

            if !discovered.is_empty() {
                // Fail fast on crashed/unhealthy containers.
                if let Some(failed) = discovered.iter().find(|c| c.is_failed()) {
                    let logs = self
                        .tail_container_logs(&target, &failed.container_id, &redactor)
                        .await;
                    let results: Vec<ComposeServiceResult> = discovered
                        .iter()
                        .map(DiscoveredRemoteContainer::to_service_result)
                        .collect();
                    let retention_error = verify_remote_retention_ports(
                        &discovered,
                        prepared.published_bind_ip,
                        prepared.is_public_bind,
                    )
                    .map(|reason| ComposeError::CommandFailed {
                        project: project_name.clone(),
                        reason,
                    });
                    let retainable = if retention_error.is_none() {
                        results.clone()
                    } else {
                        Vec::new()
                    };
                    return Err(Box::new(ComposeDeployFailure {
                        error: ComposeError::ServicesNotReady {
                            project: project_name,
                            timeout_secs: budget.as_secs(),
                            reason: format!(
                                "service '{}' failed (status={}, health={}, exit_code={:?}){}",
                                failed.service_name,
                                failed.status,
                                failed.health_status,
                                failed.exit_code,
                                if logs.is_empty() {
                                    String::new()
                                } else {
                                    format!("\n--- container log tail ---\n{logs}")
                                }
                            ),
                        },
                        containers: retainable,
                        cleanup_containers: results,
                        retention_error,
                    }));
                }

                if discovered.iter().all(DiscoveredRemoteContainer::is_ready) {
                    return Ok(discovered
                        .iter()
                        .map(DiscoveredRemoteContainer::to_service_result)
                        .collect());
                }
            }

            if Instant::now() >= deadline {
                let results: Vec<ComposeServiceResult> = discovered
                    .iter()
                    .map(DiscoveredRemoteContainer::to_service_result)
                    .collect();
                let summary = discovered
                    .iter()
                    .map(|c| format!("{}:{}({})", c.service_name, c.status, c.health_status))
                    .collect::<Vec<_>>()
                    .join(", ");
                let retention_error = verify_remote_retention_ports(
                    &discovered,
                    prepared.published_bind_ip,
                    prepared.is_public_bind,
                )
                .map(|reason| ComposeError::CommandFailed {
                    project: project_name.clone(),
                    reason,
                });
                let retainable = if retention_error.is_none() {
                    results.clone()
                } else {
                    Vec::new()
                };
                return Err(Box::new(ComposeDeployFailure {
                    error: ComposeError::ServicesNotReady {
                        project: project_name,
                        timeout_secs: budget.as_secs(),
                        reason: format!(
                            "timed out waiting for SSH Compose services to become ready [{summary}]"
                        ),
                    },
                    containers: retainable,
                    cleanup_containers: results,
                    retention_error,
                }));
            }

            tokio::time::sleep(READY_POLL_INTERVAL).await;
        }
    }

    /// Stop and remove Compose containers & project network on the SSH host,
    /// NEVER passing `-v` (volumes are preserved).
    ///
    /// When `remove_secrets == true`, removes generation directories under the
    /// stack's `generations/` folder (preserving `keep_generation` when set).
    pub async fn teardown(
        &self,
        project_name: &str,
        remove_secrets: bool,
        keep_generation: Option<&str>,
    ) -> Result<(), ComposeError> {
        let project_name = validate_managed_slug(project_name)
            .map_err(|err| map_ssh_compose_err(project_name, "validate project_name", err))?;
        let keep = keep_generation
            .map(validate_secret_generation)
            .transpose()
            .map_err(|err| map_ssh_compose_err(&project_name, "validate keep_generation", err))?;

        let target = self.load_target(&project_name).await?;
        let root = self.resolve_existing_root(&target, &project_name).await?;
        let scoped_project_name = self.scoped_project_name(&project_name);
        let stack_dir = self.remote_stack_dir(&root, &project_name);
        let (expected_project_id, expected_env_id) = parse_temps_compose_ids(&project_name);

        // Strictly verify that Docker is reachable and every owned container
        // belonging to THIS control-plane instance is removed BEFORE deleting
        // generation files or returning Ok (so cross-host moves never complete
        // while old containers are still alive or Docker is unavailable).
        let cmd = format!(
            "sh -euc '\
STACK_DIR=\"$1\"; \
PROJ=\"$2\"; \
REMOVE_SECRETS=\"$3\"; \
KEEP_GEN=\"$4\"; \
EXPECTED_PID=\"$5\"; \
EXPECTED_EID=\"$6\"; \
INSTANCE_ID=\"$7\"; \
docker version --format \"{{{{.Server.Version}}}}\" >/dev/null; \
docker compose -p \"$PROJ\" down --remove-orphans >/dev/null 2>&1 || true; \
FILTER_ARGS=\"--filter label=com.docker.compose.project=$PROJ --filter label=sh.temps.managed=true --filter label={WEBCASA_INSTANCE_LABEL}=$INSTANCE_ID\"; \
if [ -n \"$EXPECTED_PID\" ]; then FILTER_ARGS=\"$FILTER_ARGS --filter label=sh.temps.project_id=$EXPECTED_PID\"; fi; \
if [ -n \"$EXPECTED_EID\" ]; then FILTER_ARGS=\"$FILTER_ARGS --filter label=sh.temps.environment=$EXPECTED_EID\"; fi; \
CIDS=$(docker ps -aq $FILTER_ARGS); \
if [ -n \"$CIDS\" ]; then docker rm -f $CIDS >/dev/null; fi; \
REMAINING=$(docker ps -aq $FILTER_ARGS); \
if [ -n \"$REMAINING\" ]; then echo \"owned containers still remain after teardown: $REMAINING\" >&2; exit 1; fi; \
if [ -n \"$EXPECTED_PID\" ] && [ -n \"$EXPECTED_EID\" ]; then \
  NIDS=$(docker network ls -q --filter label=com.docker.compose.project=\"$PROJ\"); \
  for nid in $NIDS; do \
    docker network rm \"$nid\" >/dev/null 2>&1 || true; \
  done; \
fi; \
if [ \"$REMOVE_SECRETS\" = \"1\" ] && [ -d \"$STACK_DIR/generations\" ]; then \
  for d in \"$STACK_DIR/generations\"/*; do \
    [ -e \"$d\" ] || continue; \
    base=$(basename \"$d\"); \
    if [ -n \"$KEEP_GEN\" ] && [ \"$base\" = \"$KEEP_GEN\" ]; then continue; fi; \
    rm -rf -- \"$d\"; \
  done; \
  if [ -z \"$KEEP_GEN\" ]; then rm -f -- \"$STACK_DIR/.current_generation\"; fi; \
fi' _ {} {} {} {} {} {} {}",
            shell_escape_single_quoted(&stack_dir),
            shell_escape_single_quoted(&scoped_project_name),
            if remove_secrets { "'1'" } else { "'0'" },
            shell_escape_single_quoted(keep.as_deref().unwrap_or("")),
            shell_escape_single_quoted(expected_project_id.as_deref().unwrap_or("")),
            shell_escape_single_quoted(expected_env_id.as_deref().unwrap_or("")),
            shell_escape_single_quoted(&self.instance_id),
        );

        let out = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                TEARDOWN_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(&project_name, "teardown SSH Compose stack", err))?;

        if out.exit_code != 0 {
            return Err(ComposeError::CommandFailed {
                project: project_name,
                reason: format!(
                    "SSH Compose teardown failed on '{}' (exit {}): {}",
                    target.server_name,
                    out.exit_code,
                    nonempty_tail(&out.stderr, &out.stdout)
                ),
            });
        }
        Ok(())
    }

    /// Stop containers of a Compose stack without removing them (used to retain
    /// failed candidate logs for inspection).
    pub async fn stop(&self, project_name: &str) -> Result<(), ComposeError> {
        let project_name = validate_managed_slug(project_name)
            .map_err(|err| map_ssh_compose_err(project_name, "validate project_name", err))?;
        let target = self.load_target(&project_name).await?;
        let scoped_project_name = self.scoped_project_name(&project_name);
        let (expected_project_id, expected_env_id) = parse_temps_compose_ids(&project_name);

        let cmd = format!(
            "sh -euc '\
PROJ=\"$1\"; EXPECTED_PID=\"$2\"; EXPECTED_EID=\"$3\"; INSTANCE_ID=\"$4\"; \
docker version --format \"{{{{.Server.Version}}}}\" >/dev/null; \
docker compose -p \"$PROJ\" stop >/dev/null 2>&1 || true; \
FILTER_ARGS=\"--filter label=com.docker.compose.project=$PROJ --filter label=sh.temps.managed=true --filter label={WEBCASA_INSTANCE_LABEL}=$INSTANCE_ID\"; \
if [ -n \"$EXPECTED_PID\" ]; then FILTER_ARGS=\"$FILTER_ARGS --filter label=sh.temps.project_id=$EXPECTED_PID\"; fi; \
if [ -n \"$EXPECTED_EID\" ]; then FILTER_ARGS=\"$FILTER_ARGS --filter label=sh.temps.environment=$EXPECTED_EID\"; fi; \
CIDS=$(docker ps -q $FILTER_ARGS); \
if [ -n \"$CIDS\" ]; then docker stop $CIDS >/dev/null; fi' _ {} {} {} {}",
            shell_escape_single_quoted(&scoped_project_name),
            shell_escape_single_quoted(expected_project_id.as_deref().unwrap_or("")),
            shell_escape_single_quoted(expected_env_id.as_deref().unwrap_or("")),
            shell_escape_single_quoted(&self.instance_id),
        );

        let out = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                TEARDOWN_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(&project_name, "stop SSH Compose stack", err))?;

        if out.exit_code != 0 {
            return Err(ComposeError::CommandFailed {
                project: project_name,
                reason: format!(
                    "SSH Compose stop failed on '{}' (exit {}): {}",
                    target.server_name,
                    out.exit_code,
                    nonempty_tail(&out.stderr, &out.stdout)
                ),
            });
        }
        Ok(())
    }

    /// Delete one unpromoted candidate generation directory on the SSH host.
    pub async fn discard_generation(
        &self,
        project_name: &str,
        generation: &str,
    ) -> Result<(), ComposeError> {
        let project_name = validate_managed_slug(project_name)
            .map_err(|err| map_ssh_compose_err(project_name, "validate project_name", err))?;
        let generation = validate_secret_generation(generation)
            .map_err(|err| map_ssh_compose_err(&project_name, "validate generation", err))?;
        let target = self.load_target(&project_name).await?;
        let root = self.resolve_existing_root(&target, &project_name).await?;
        let stack_dir = self.remote_stack_dir(&root, &project_name);
        let gen_dir = format!("{stack_dir}/generations/{generation}");

        let cmd = format!(
            "sh -euc 'rm -rf -- \"$1\"' _ {}",
            shell_escape_single_quoted(&gen_dir)
        );
        let out = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                SHORT_OP_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(&project_name, "discard SSH generation", err))?;
        if out.exit_code != 0 {
            return Err(ComposeError::CommandFailed {
                project: project_name,
                reason: format!(
                    "failed to discard SSH generation '{generation}' (exit {}): {}",
                    out.exit_code,
                    out.stderr.trim()
                ),
            });
        }
        Ok(())
    }

    /// Prune obsolete generation directories on the SSH host, keeping only `keep_generation`.
    pub async fn prune_secret_generations(
        &self,
        project_name: &str,
        keep_generation: Option<&str>,
    ) -> Result<(), ComposeError> {
        let project_name = validate_managed_slug(project_name)
            .map_err(|err| map_ssh_compose_err(project_name, "validate project_name", err))?;
        let keep = keep_generation
            .map(validate_secret_generation)
            .transpose()
            .map_err(|err| map_ssh_compose_err(&project_name, "validate keep_generation", err))?;
        let target = self.load_target(&project_name).await?;
        let root = self.resolve_existing_root(&target, &project_name).await?;
        let stack_dir = self.remote_stack_dir(&root, &project_name);
        let gens_dir = format!("{stack_dir}/generations");

        let cmd = format!(
            "sh -euc '\
GENS=\"$1\"; KEEP=\"$2\"; \
[ -d \"$GENS\" ] || exit 0; \
for d in \"$GENS\"/*; do \
  [ -e \"$d\" ] || continue; \
  base=$(basename \"$d\"); \
  if [ -n \"$KEEP\" ] && [ \"$base\" = \"$KEEP\" ]; then continue; fi; \
  rm -rf -- \"$d\"; \
done' _ {} {}",
            shell_escape_single_quoted(&gens_dir),
            shell_escape_single_quoted(keep.as_deref().unwrap_or("")),
        );

        let out = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                SHORT_OP_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(&project_name, "prune SSH generations", err))?;
        if out.exit_code != 0 {
            return Err(ComposeError::CommandFailed {
                project: project_name,
                reason: format!(
                    "failed to prune SSH generations (exit {}): {}",
                    out.exit_code,
                    out.stderr.trim()
                ),
            });
        }
        Ok(())
    }

    /// Verify every container carries all `expected_labels` before deleting it.
    pub async fn remove_verified_containers(
        &self,
        containers: &[ComposeServiceResult],
        expected_labels: &HashMap<String, String>,
    ) -> Result<(), ComposeError> {
        if containers.is_empty() {
            return Ok(());
        }
        for (k, v) in expected_labels {
            validate_label(k, v)
                .map_err(|err| map_ssh_compose_err("compose", "validate expected labels", err))?;
        }
        let mut valid_ids = Vec::with_capacity(containers.len());
        for c in containers {
            valid_ids.push(
                validate_container_ref(&c.container_id)
                    .map_err(|err| map_ssh_compose_err("compose", "validate container id", err))?,
            );
        }

        let target = self.load_target("compose").await?;
        let mut args = String::new();
        for id in &valid_ids {
            args.push(' ');
            args.push_str(&shell_escape_single_quoted(id));
        }

        let inspect_cmd = format!(
            "sh -c 'for cid in \"$@\"; do out=$(docker inspect --format \"{{{{.Id}}}}\t{{{{json .Config.Labels}}}}\" -- \"$cid\" 2>/dev/null || true); [ -n \"$out\" ] && printf \"%s\\n\" \"$out\"; done' _{args}"
        );
        let structured_redactor = SecretRedactor::new(Vec::new());
        let inspect_out = self
            .service
            .ssh_pool()
            .run_short_command_with_output_limit(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &inspect_cmd,
                None,
                SHORT_OP_TIMEOUT,
                REMOTE_DISCOVERY_OUTPUT_LIMIT,
                &structured_redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err("compose", "verify container labels", err))?;

        let mut verified_ids = Vec::new();
        for line in inspect_out.stdout.lines() {
            let mut parts = line.splitn(2, '\t');
            let (Some(id), Some(labels_json)) = (parts.next(), parts.next()) else {
                continue;
            };
            let Ok(labels) = serde_json::from_str::<HashMap<String, String>>(labels_json.trim()) else {
                continue;
            };
            if expected_labels
                .iter()
                .all(|(k, v)| labels.get(k) == Some(v))
            {
                if let Ok(safe_id) = validate_container_ref(id) {
                    verified_ids.push(safe_id);
                }
            }
        }

        if verified_ids.is_empty() {
            return Ok(());
        }

        let mut rm_args = String::new();
        for id in &verified_ids {
            rm_args.push(' ');
            rm_args.push_str(&shell_escape_single_quoted(id));
        }
        let rm_cmd = format!("docker rm -f --{rm_args}");
        let out = self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &rm_cmd,
                None,
                SHORT_OP_TIMEOUT,
                &target.redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err("compose", "remove verified containers", err))?;
        if out.exit_code != 0 {
            return Err(ComposeError::CommandFailed {
                project: "compose".to_string(),
                reason: format!(
                    "failed to remove verified SSH containers (exit {}): {}",
                    out.exit_code,
                    out.stderr.trim()
                ),
            });
        }
        Ok(())
    }

    async fn discover_project_containers(
        &self,
        target: &DeployableSshTarget,
        scoped_project_name: &str,
        expected_labels: &HashMap<String, String>,
    ) -> Result<Vec<DiscoveredRemoteContainer>, ComposeError> {
        let cmd = build_discover_containers_command(scoped_project_name, expected_labels)?;
        // Never apply application env-value redaction to structured `docker inspect`
        // output (which contains no env vars) so an env value like "running"
        // cannot corrupt container status parsing.
        let structured_redactor = SecretRedactor::new(Vec::new());
        let out = self
            .service
            .ssh_pool()
            .run_short_command_with_output_limit(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                SHORT_OP_TIMEOUT,
                REMOTE_DISCOVERY_OUTPUT_LIMIT,
                &structured_redactor,
            )
            .await
            .map_err(|err| map_ssh_compose_err(scoped_project_name, "discover SSH containers", err))?;

        if out.exit_code != 0 {
            return Err(ComposeError::DiscoveryFailed {
                project: scoped_project_name.to_string(),
                reason: format!(
                    "SSH container discovery exited with status {}: {}",
                    out.exit_code,
                    nonempty_tail(&out.stderr, &out.stdout)
                ),
            });
        }
        if out.truncated {
            return Err(ComposeError::DiscoveryFailed {
                project: scoped_project_name.to_string(),
                reason: "SSH container discovery output was truncated".to_string(),
            });
        }
        parse_discovered_containers(&out.stdout)
    }

    async fn tail_container_logs(
        &self,
        target: &DeployableSshTarget,
        container_id: &str,
        redactor: &SecretRedactor,
    ) -> String {
        let Ok(cid) = validate_container_ref(container_id) else {
            return String::new();
        };
        let cmd = format!("docker logs --tail 60 -- {}", shell_escape_single_quoted(&cid));
        match self
            .service
            .ssh_pool()
            .run_short_command(
                target.server_id,
                &target.addresses,
                &target.expected_fingerprint,
                &target.username,
                &target.credentials,
                &cmd,
                None,
                SHORT_OP_TIMEOUT,
                redactor,
            )
            .await
        {
            Ok(out) => nonempty_tail(&out.stderr, &out.stdout),
            Err(_) => String::new(),
        }
    }
}

#[derive(Debug, Clone)]
struct DiscoveredRemoteContainer {
    container_id: String,
    container_name: String,
    image_name: String,
    service_name: String,
    status: String,
    exit_code: Option<i32>,
    health_status: String,
    ports: Vec<(Option<String>, ComposePortBinding)>,
}

impl DiscoveredRemoteContainer {
    fn is_ready(&self) -> bool {
        let status = self.status.to_ascii_lowercase();
        if status == "exited" && self.exit_code == Some(0) {
            return true;
        }
        if status != "running" {
            return false;
        }
        !matches!(
            self.health_status.to_ascii_lowercase().as_str(),
            "starting" | "unhealthy"
        )
    }

    fn is_failed(&self) -> bool {
        let status = self.status.to_ascii_lowercase();
        let health = self.health_status.to_ascii_lowercase();
        health == "unhealthy"
            || status == "dead"
            || (status == "exited" && self.exit_code.unwrap_or(1) != 0)
    }

    fn to_service_result(&self) -> ComposeServiceResult {
        ComposeServiceResult {
            service_name: self.service_name.clone(),
            container_id: self.container_id.clone(),
            container_name: self.container_name.clone(),
            image_name: self.image_name.clone(),
            ports: self.ports.iter().map(|(_, p)| p.clone()).collect(),
            status: self.status.clone(),
        }
    }
}

#[derive(Debug, Deserialize)]
struct RemotePortJson {
    #[serde(rename = "HostIp")]
    host_ip: Option<String>,
    #[serde(rename = "HostPort")]
    host_port: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RemoteHealthJson {
    #[serde(rename = "Status")]
    status: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RemoteStateJson {
    #[serde(rename = "Status")]
    status: Option<String>,
    #[serde(rename = "ExitCode")]
    exit_code: Option<i32>,
    #[serde(rename = "Health")]
    health: Option<RemoteHealthJson>,
}

/// Build the positional-argument discovery command (`docker ps` + `docker inspect`).
///
/// Filter flags are passed as positional shell arguments (`"$@"`) rather than
/// interpolated inside single quotes, and container state is emitted as
/// `{{json .State}}` so containers without a `HEALTHCHECK` do not trigger
/// Docker's Go template `missingkey=error` failure on `.State.Health`.
fn build_discover_containers_command(
    scoped_project_name: &str,
    expected_labels: &HashMap<String, String>,
) -> Result<String, ComposeError> {
    let mut filter_args = format!(
        " --filter {}",
        shell_escape_single_quoted(&format!(
            "label=com.docker.compose.project={scoped_project_name}"
        ))
    );
    for key in [
        "sh.temps.managed",
        "sh.temps.project_id",
        "sh.temps.environment",
        WEBCASA_INSTANCE_LABEL,
    ] {
        if let Some(val) = expected_labels.get(key) {
            validate_label(key, val).map_err(|err| {
                map_ssh_compose_err(scoped_project_name, "validate discovery label", err)
            })?;
            filter_args.push_str(" --filter ");
            filter_args.push_str(&shell_escape_single_quoted(&format!("label={key}={val}")));
        }
    }
    Ok(format!(
        "sh -euc '\
CIDS=$(docker ps -aq --no-trunc \"$@\"); \
[ -n \"$CIDS\" ] || exit 0; \
docker inspect --format \"{{{{.Id}}}}\t{{{{.Name}}}}\t{{{{.Config.Image}}}}\t{{{{index .Config.Labels \\\"com.docker.compose.service\\\"}}}}\t{{{{json .State}}}}\t{{{{json .NetworkSettings.Ports}}}}\" $CIDS' _{filter_args}"
    ))
}

fn parse_discovered_containers(stdout: &str) -> Result<Vec<DiscoveredRemoteContainer>, ComposeError> {
    let mut out = Vec::new();
    for line in stdout.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let cols: Vec<&str> = trimmed.splitn(6, '\t').collect();
        if cols.len() < 6 {
            continue;
        }
        let container_id = cols[0].trim().to_string();
        let container_name = cols[1].trim().trim_start_matches('/').to_string();
        let image_name = cols[2].trim().to_string();
        let raw_service = cols[3].trim();
        let service_name = if raw_service == "<no value>" {
            String::new()
        } else {
            raw_service.to_string()
        };
        let state: RemoteStateJson = serde_json::from_str(cols[4].trim()).map_err(|e| {
            ComposeError::DiscoveryFailed {
                project: container_name.clone(),
                reason: format!("failed to parse remote container state JSON: {e}"),
            }
        })?;
        let status = state.status.unwrap_or_default();
        let exit_code = state.exit_code;
        let health_status = state
            .health
            .and_then(|h| h.status)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "none".to_string());
        let ports = parse_remote_compose_ports(cols[5]);
        if !container_id.is_empty() {
            out.push(DiscoveredRemoteContainer {
                container_id,
                container_name,
                image_name,
                service_name,
                status,
                exit_code,
                health_status,
                ports,
            });
        }
    }
    Ok(out)
}

fn parse_remote_compose_ports(raw: &str) -> Vec<(Option<String>, ComposePortBinding)> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "null" || trimmed == "{}" {
        return Vec::new();
    }
    let Ok(map) = serde_json::from_str::<HashMap<String, Option<Vec<RemotePortJson>>>>(trimmed) else {
        return Vec::new();
    };
    let mut ports = Vec::new();
    for (spec, bindings) in map {
        let Some(bindings) = bindings else {
            continue;
        };
        let mut parts = spec.split('/');
        let Some(container_port) = parts.next().and_then(|p| p.parse::<u16>().ok()) else {
            continue;
        };
        let protocol = parts.next().unwrap_or("tcp").to_ascii_lowercase();
        for b in bindings {
            if let Some(host_port) = b
                .host_port
                .as_deref()
                .and_then(|p| p.trim().parse::<u16>().ok())
            {
                if host_port > 0 {
                    let host_ip = b
                        .host_ip
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string);
                    let specific_ip = webcasa_entities::deployment_containers::normalize_specific_bind_ip(
                        host_ip.as_deref(),
                    );
                    ports.push((
                        host_ip,
                        ComposePortBinding {
                            container_port,
                            host_port,
                            protocol: protocol.clone(),
                            host_ip: specific_ip,
                        },
                    ));
                }
            }
        }
    }
    ports.sort_by_key(|(_, p)| (p.container_port, p.host_port));
    ports
}

/// Never treat a wildcard (`0.0.0.0` / `::`) binding as private during failed-stack retention.
fn verify_remote_retention_ports(
    containers: &[DiscoveredRemoteContainer],
    allowed_bind_ip: IpAddr,
    is_public_bind: bool,
) -> Option<String> {
    if is_public_bind {
        return Some(
            "failed stack published ports on a public/wildcard interface; removing rather than retaining"
                .to_string(),
        );
    }
    for c in containers {
        for (host_ip, binding) in &c.ports {
            let Some(raw_ip) = host_ip.as_deref() else {
                return Some(format!(
                    "service '{}' published port {} without an explicit private bind IP",
                    c.service_name, binding.host_port
                ));
            };
            let Ok(parsed) = raw_ip.parse::<IpAddr>() else {
                return Some(format!(
                    "service '{}' published port {} on unparseable host IP '{raw_ip}'",
                    c.service_name, binding.host_port
                ));
            };
            if !(parsed.is_loopback() || parsed == allowed_bind_ip) {
                return Some(format!(
                    "service '{}' published port {} on unexpected interface '{parsed}' (expected loopback or {allowed_bind_ip})",
                    c.service_name, binding.host_port
                ));
            }
        }
    }
    None
}

fn parse_temps_compose_ids(project_name: &str) -> (Option<String>, Option<String>) {
    let Some(rest) = project_name.strip_prefix("temps-") else {
        return (None, None);
    };
    let mut parts = rest.split('-');
    let (Some(pid), Some(eid), None) = (parts.next(), parts.next(), parts.next()) else {
        return (None, None);
    };
    if pid.chars().all(|c| c.is_ascii_digit()) && eid.chars().all(|c| c.is_ascii_digit()) {
        (Some(pid.to_string()), Some(eid.to_string()))
    } else {
        (None, None)
    }
}

fn append_compose_positional_args(
    out: &mut String,
    scoped_project_name: &str,
    compose_files: &[String],
    env_files: &[String],
) {
    out.push_str(" -p ");
    out.push_str(&shell_escape_single_quoted(scoped_project_name));
    for f in compose_files {
        out.push_str(" -f ");
        out.push_str(&shell_escape_single_quoted(f));
    }
    for e in env_files {
        out.push_str(" --env-file ");
        out.push_str(&shell_escape_single_quoted(e));
    }
}

fn build_compose_pull_command(
    remote_gen_dir: &str,
    scoped_project_name: &str,
    compose_files: &[String],
    env_files: &[String],
) -> String {
    let mut cmd = format!(
        "sh -euc 'cd \"$1\" && shift && docker compose \"$@\" pull --ignore-buildable' _ {}",
        shell_escape_single_quoted(remote_gen_dir),
    );
    append_compose_positional_args(&mut cmd, scoped_project_name, compose_files, env_files);
    cmd
}

fn build_compose_up_command(
    remote_gen_dir: &str,
    remote_stack_dir: &str,
    generation: &str,
    scoped_project_name: &str,
    compose_files: &[String],
    env_files: &[String],
) -> String {
    let mut cmd = format!(
        "sh -euc 'GEN_DIR=\"$1\"; STACK_DIR=\"$2\"; GEN=\"$3\"; shift 3; cd \"$GEN_DIR\" && docker compose \"$@\" up -d --force-recreate --remove-orphans && printf \"%s\" \"$GEN\" > \"$STACK_DIR/.current_generation\" && chmod 600 \"$STACK_DIR/.current_generation\"' _ {} {} {}",
        shell_escape_single_quoted(remote_gen_dir),
        shell_escape_single_quoted(remote_stack_dir),
        shell_escape_single_quoted(generation),
    );
    append_compose_positional_args(&mut cmd, scoped_project_name, compose_files, env_files);
    cmd
}

/// Pack a validated `RenderedRemoteBundle` into an in-memory `tar.gz` archive
/// with deterministic ownership (`uid=0, gid=0`) and strict file modes (`0600`).
pub fn pack_remote_bundle_tar_gz(
    project_name: &str,
    bundle: &RenderedRemoteBundle,
) -> Result<Vec<u8>, ComposeError> {
    if bundle.files.len() > MAX_REMOTE_BUNDLE_FILES {
        return Err(ComposeError::CommandFailed {
            project: project_name.to_string(),
            reason: format!(
                "Compose bundle has {} files, exceeding safety limit ({MAX_REMOTE_BUNDLE_FILES})",
                bundle.files.len()
            ),
        });
    }
    let mut total_bytes = 0usize;
    let encoder = GzEncoder::new(Vec::new(), Compression::fast());
    let mut builder = tar::Builder::new(encoder);

    for file in &bundle.files {
        if file.relative_path.starts_with('/')
            || file.relative_path.split('/').any(|seg| seg.is_empty() || seg == "." || seg == "..")
        {
            return Err(ComposeError::InvalidComposePath {
                field: "bundle_file".to_string(),
                path: file.relative_path.clone(),
                reason: "unsafe relative path inside remote Compose bundle".to_string(),
            });
        }
        total_bytes = total_bytes.saturating_add(file.contents.len());
        if total_bytes > MAX_REMOTE_BUNDLE_BYTES {
            return Err(ComposeError::CommandFailed {
                project: project_name.to_string(),
                reason: format!(
                    "Compose bundle uncompressed size exceeds {} MiB limit",
                    MAX_REMOTE_BUNDLE_BYTES / 1024 / 1024
                ),
            });
        }
        let mut header = tar::Header::new_ustar();
        header.set_entry_type(tar::EntryType::Regular);
        header.set_size(file.contents.len() as u64);
        header.set_mode(file.mode & 0o644);
        header.set_uid(0);
        header.set_gid(0);
        header.set_mtime(0);
        header.set_cksum();
        builder
            .append_data(&mut header, &file.relative_path, file.contents.as_slice())
            .map_err(|e| ComposeError::CommandFailed {
                project: project_name.to_string(),
                reason: format!("failed to pack '{}' into Compose tar archive: {e}", file.relative_path),
            })?;
    }

    let encoder = builder.into_inner().map_err(|e| ComposeError::CommandFailed {
        project: project_name.to_string(),
        reason: format!("failed to finalize Compose tar archive: {e}"),
    })?;
    let mut gz = encoder.finish().map_err(|e| ComposeError::CommandFailed {
        project: project_name.to_string(),
        reason: format!("failed to finalize Compose gzip stream: {e}"),
    })?;
    gz.flush().ok();
    Ok(gz)
}

fn parse_preflight_response(project_name: &str, stdout: &str) -> Result<String, ComposeError> {
    let mut compose_ver = String::new();
    let mut tar_ok = false;
    let mut gzip_ok = false;
    let mut root = String::new();
    let mut root_err = String::new();
    let mut writable = false;
    let mut avail_kb: u64 = 0;

    for line in stdout.lines() {
        if let Some(v) = line.strip_prefix("WEBCASA_COMPOSE_VER=") {
            compose_ver = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_TAR=") {
            tar_ok = v.trim() == "ok";
        } else if let Some(v) = line.strip_prefix("WEBCASA_GZIP=") {
            gzip_ok = v.trim() == "ok";
        } else if let Some(v) = line.strip_prefix("WEBCASA_ROOT=") {
            root = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_ROOT_ERR=") {
            root_err = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("WEBCASA_ROOT_WRITABLE=") {
            writable = v.trim() == "1";
        } else if let Some(v) = line.strip_prefix("WEBCASA_AVAIL_KB=") {
            avail_kb = v.trim().parse().unwrap_or(0);
        }
    }

    let major = compose_ver
        .trim_start_matches('v')
        .split('.')
        .next()
        .and_then(|m| m.parse::<u32>().ok());
    if !matches!(major, Some(m) if m >= 2) {
        return Err(ComposeError::ComposeUnavailable {
            reason: format!(
                "remote SSH host reported Docker Compose version '{}' (Docker Compose v2 is required)",
                if compose_ver.is_empty() {
                    "not installed"
                } else {
                    compose_ver.as_str()
                }
            ),
        });
    }
    if !tar_ok || !gzip_ok {
        return Err(ComposeError::CommandFailed {
            project: project_name.to_string(),
            reason: "remote SSH host is missing required `tar` or `gzip` utilities".to_string(),
        });
    }
    if !root_err.is_empty() {
        return Err(ComposeError::CommandFailed {
            project: project_name.to_string(),
            reason: format!(
                "remote Compose root directory '{root}' failed safety check ({root_err})"
            ),
        });
    }
    let validated_root = validate_compose_root_dir(&root)
        .map_err(|err| map_ssh_compose_err(project_name, "validate remote compose root", err))?;
    if !writable {
        return Err(ComposeError::CommandFailed {
            project: project_name.to_string(),
            reason: format!(
                "remote Compose root directory '{validated_root}' is not writable by the SSH user; configure `compose_root_dir` to a writable directory or grant ownership"
            ),
        });
    }
    if avail_kb > 0 && avail_kb < MIN_FREE_DISK_KB {
        return Err(ComposeError::CommandFailed {
            project: project_name.to_string(),
            reason: format!(
                "remote SSH host has insufficient free disk space under '{validated_root}' ({} MiB available, minimum {} MiB required)",
                avail_kb / 1024,
                MIN_FREE_DISK_KB / 1024
            ),
        });
    }
    Ok(validated_root)
}

fn nonempty_tail(primary: &str, fallback: &str) -> String {
    let text = if !primary.trim().is_empty() {
        primary.trim()
    } else {
        fallback.trim()
    };
    const MAX_LEN: usize = 2048;
    if text.len() <= MAX_LEN {
        text.to_string()
    } else {
        let mut start = text.len() - MAX_LEN;
        while !text.is_char_boundary(start) && start < text.len() {
            start += 1;
        }
        text[start..].to_string()
    }
}

fn map_ssh_compose_err(project: &str, op: &str, err: SshServerError) -> ComposeError {
    ComposeError::CommandFailed {
        project: project.to_string(),
        reason: format!("SSH Compose {op} failed: {err}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::read::GzDecoder;
    use webcasa_deployer::compose::RemoteBundleFile;

    #[test]
    fn packs_remote_bundle_preserving_safe_read_modes_and_positional_compose_args() {
        let bundle = RenderedRemoteBundle {
            files: vec![
                RemoteBundleFile {
                    relative_path: "docker-compose.yml".to_string(),
                    contents: b"services:\n  web:\n    image: nginx:alpine\n".to_vec(),
                    mode: 0o600,
                },
                RemoteBundleFile {
                    relative_path: "secrets/web/API_KEY".to_string(),
                    contents: b"top-secret".to_vec(),
                    mode: 0o444,
                },
            ],
            compose_files: vec!["my compose file.yml".to_string()],
            env_files: vec![".env".to_string()],
            persistent_bind_dirs: vec![],
            redacted_env_values: vec![],
            total_bytes: 50,
        };
        let gz = pack_remote_bundle_tar_gz("temps-1-2", &bundle).expect("pack");
        let mut archive = tar::Archive::new(GzDecoder::new(gz.as_slice()));
        let mut seen = HashMap::new();
        for entry in archive.entries().expect("entries") {
            let entry = entry.expect("entry");
            let path = entry.path().expect("path").to_string_lossy().to_string();
            let mode = entry.header().mode().expect("mode");
            // Never sets execute or write bits for group/other.
            assert_eq!(mode & 0o133, 0);
            seen.insert(path, mode);
        }
        assert_eq!(seen.get("docker-compose.yml"), Some(&0o600));
        assert_eq!(seen.get("secrets/web/API_KEY"), Some(&0o444));

        // Filenames with spaces stay safely passed as positional shell args.
        let pull = build_compose_pull_command(
            "/opt/webcasa-managed/compose/inst123/temps-1-2/generations/g1",
            "temps-1-2-iinst123",
            &bundle.compose_files,
            &bundle.env_files,
        );
        assert!(pull.contains("docker compose \"$@\" pull --ignore-buildable' _ "));
        assert!(pull.contains("'my compose file.yml'"));
    }

    #[test]
    fn rejects_traversal_inside_bundle_packing() {
        let bundle = RenderedRemoteBundle {
            files: vec![RemoteBundleFile {
                relative_path: "../escape.yml".to_string(),
                contents: b"bad".to_vec(),
                mode: 0o600,
            }],
            compose_files: vec![],
            env_files: vec![],
            persistent_bind_dirs: vec![],
            redacted_env_values: vec![],
            total_bytes: 3,
        };
        assert!(pack_remote_bundle_tar_gz("temps-1-2", &bundle).is_err());
    }

    #[test]
    fn preflight_validates_compose_v2_writable_root_and_symlink_rejection() {
        let ok = parse_preflight_response(
            "temps-1-2",
            "WEBCASA_COMPOSE_VER=2.36.2\nWEBCASA_TAR=ok\nWEBCASA_GZIP=ok\nWEBCASA_ROOT=/home/ops/.local/share/webcasa-managed/compose\nWEBCASA_ROOT_WRITABLE=1\nWEBCASA_AVAIL_KB=512000\n",
        )
        .expect("preflight ok");
        assert_eq!(ok, "/home/ops/.local/share/webcasa-managed/compose");

        let symlink_err = parse_preflight_response(
            "temps-1-2",
            "WEBCASA_COMPOSE_VER=2.36.2\nWEBCASA_TAR=ok\nWEBCASA_GZIP=ok\nWEBCASA_ROOT=/opt/webcasa-managed/compose\nWEBCASA_ROOT_ERR=symlink\n",
        )
        .expect_err("symlink root must fail");
        assert!(symlink_err.to_string().contains("symlink"));

        let v1_err = parse_preflight_response(
            "temps-1-2",
            "WEBCASA_COMPOSE_VER=1.29.2\nWEBCASA_TAR=ok\nWEBCASA_GZIP=ok\nWEBCASA_ROOT=/opt/webcasa-managed/compose\nWEBCASA_ROOT_WRITABLE=1\n",
        )
        .expect_err("compose v1 must fail");
        assert!(matches!(v1_err, ComposeError::ComposeUnavailable { .. }));
    }

    #[test]
    fn retention_check_refuses_public_or_unexpected_bind_ip() {
        let container = DiscoveredRemoteContainer {
            container_id: "abc".to_string(),
            container_name: "web".to_string(),
            image_name: "nginx:alpine".to_string(),
            service_name: "web".to_string(),
            status: "exited".to_string(),
            exit_code: Some(1),
            health_status: "none".to_string(),
            ports: vec![(
                Some("0.0.0.0".to_string()),
                ComposePortBinding {
                    container_port: 80,
                    host_port: 32000,
                    protocol: "tcp".to_string(),
                    host_ip: None,
                },
            )],
        };
        assert!(verify_remote_retention_ports(
            std::slice::from_ref(&container),
            "0.0.0.0".parse().expect("ip"),
            true
        )
        .is_some());
        assert!(verify_remote_retention_ports(
            std::slice::from_ref(&container),
            "10.0.0.5".parse().expect("ip"),
            false
        )
        .is_some());
    }

    #[test]
    fn discover_command_passes_filters_positionally_and_parses_state_json_with_or_without_health() {
        let mut labels = HashMap::new();
        labels.insert("sh.temps.managed".to_string(), "true".to_string());
        labels.insert("sh.temps.project_id".to_string(), "18".to_string());
        labels.insert("sh.webcasa.instance".to_string(), "470a06ce1017".to_string());
        let cmd = build_discover_containers_command("temps-18-18-i470a06ce1017", &labels)
            .expect("build discover cmd");
        assert!(cmd.contains("docker ps -aq --no-trunc \"$@\""));
        assert!(cmd.contains("' _ --filter 'label=com.docker.compose.project=temps-18-18-i470a06ce1017'"));
        assert!(cmd.contains("{{json .State}}"));
        assert!(!cmd.contains(".State.Health"));

        let sample_stdout = concat!(
            "cid-no-hc\t/temps-18-18-web-1\tnginxinc/nginx-unprivileged:alpine\tweb\t{\"Status\":\"running\",\"ExitCode\":0}\t{\"8080/tcp\":[{\"HostIp\":\"10.0.0.5\",\"HostPort\":\"32768\"}]}\n",
            "cid-with-hc\t/temps-18-18-db-1\tpostgres:16\tdb\t{\"Status\":\"running\",\"ExitCode\":0,\"Health\":{\"Status\":\"healthy\"}}\t{}\n",
        );
        let parsed = parse_discovered_containers(sample_stdout).expect("parse");
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0].service_name, "web");
        assert_eq!(parsed[0].health_status, "none");
        assert!(parsed[0].is_ready());
        assert_eq!(parsed[0].ports[0].1.host_port, 32768);
        assert_eq!(parsed[0].ports[0].1.host_ip.as_deref(), Some("10.0.0.5"));
        assert_eq!(parsed[1].service_name, "db");
        assert_eq!(parsed[1].health_status, "healthy");
        assert!(parsed[1].is_ready());
    }
}
