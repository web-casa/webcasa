// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Host-independent in-memory Docker Compose bundle renderer for remote
//! agentless SSH targets.
//!
//! Renders the exact Compose files, `.env` / synthesized `env_file` entries,
//! security / label / env / per-service secrets overrides directly against the
//! remote host's directory layout (`remote_gen_dir`, `remote_binds_dir`,
//! `remote_secrets_dir`) so no local control-plane filesystem paths ever leak
//! into a remote SSH deployment.

use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::net::IpAddr;
use std::path::{Component, Path, PathBuf};

use webcasa_entities::compose_security::ComposeSecurityCheck as PolicyCheck;
use yaml_serde::Value as YamlValue;

use super::files::{
    is_reserved_generated_compose_file, render_env_file, EnvFileSource,
    RESERVED_GENERATED_COMPOSE_FILES,
};
use super::{ComposeDeployRequest, ComposeError, ComposeExecutor, TEMPS_SECRETS_OVERRIDE};

/// Maximum total uncompressed size of a remote Compose bundle (4 MiB).
pub const MAX_REMOTE_BUNDLE_BYTES: usize = 4 * 1024 * 1024;
/// Maximum number of files permitted inside a single remote Compose bundle.
pub const MAX_REMOTE_BUNDLE_FILES: usize = 128;
/// Maximum size of any individual file inside a remote Compose bundle (1 MiB).
pub const MAX_REMOTE_BUNDLE_FILE_BYTES: usize = 1024 * 1024;

/// Remote directory layout injected by the caller (e.g. `SshComposeDriver`).
#[derive(Debug, Clone)]
pub struct RemoteComposeLayout {
    /// Per-generation remote working directory (mode `0700`), e.g.
    /// `/opt/webcasa-managed/compose/temps-1-2/generations/deployment-5-abc`.
    pub remote_gen_dir: String,
    /// Stable cross-deployment remote directory for synthesized relative bind mounts, e.g.
    /// `/opt/webcasa-managed/compose/temps-1-2/binds`.
    pub remote_binds_dir: String,
    /// Per-generation remote secrets root (mode `0700`), e.g.
    /// `/opt/webcasa-managed/compose/temps-1-2/generations/deployment-5-abc/secrets`.
    pub remote_secrets_dir: String,
    /// Verified host IP used to rebind normalized loopback published ports on the remote host.
    pub published_bind_ip: IpAddr,
    /// Whether to inject the shared control-plane `temps` external network.
    /// Must be `false` for agentless SSH hosts (each stack uses its own isolated project network).
    pub inject_temps_network: bool,
    /// Whether `build:` directives are permitted. `false` enforces pure `image:` stacks.
    pub allow_build_directives: bool,
}

/// One validated file entry ready to be archived into a tar.gz stream for
/// extraction inside `remote_gen_dir`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteBundleFile {
    /// Clean relative path inside `remote_gen_dir` (no leading `/`, no `..`).
    pub relative_path: String,
    /// Raw file bytes.
    pub contents: Vec<u8>,
    /// POSIX file mode (`0o600` for secrets/env/compose).
    pub mode: u32,
}

/// Complete host-independent Compose bundle and deterministic `docker compose`
/// input arguments for remote execution.
#[derive(Debug, Clone)]
pub struct RenderedRemoteBundle {
    pub files: Vec<RemoteBundleFile>,
    /// Ordered `-f` file paths relative to `remote_gen_dir`.
    pub compose_files: Vec<String>,
    /// Ordered `--env-file` paths relative to `remote_gen_dir`.
    pub env_files: Vec<String>,
    /// Persistent host directories under `remote_binds_dir` that must exist on the
    /// remote SSH host before `docker compose up` (never created on the control plane).
    pub persistent_bind_dirs: Vec<String>,
    /// Sensitive values parsed from repository `.env` / `env_file` entries so the
    /// remote driver redacts them from any failure logs.
    pub redacted_env_values: Vec<String>,
    /// Total uncompressed payload bytes across `files`.
    pub total_bytes: usize,
}

/// Read at most `max_bytes` from `path` without loading unbounded files into memory.
fn read_bounded_bytes(path: &Path, max_bytes: usize, field: &str) -> Result<Vec<u8>, ComposeError> {
    let file = std::fs::File::open(path).map_err(|e| ComposeError::FileWriteFailed {
        path: path.display().to_string(),
        reason: format!("failed to open {field} from repository: {e}"),
    })?;
    let mut buf = Vec::new();
    file.take((max_bytes as u64).saturating_add(1))
        .read_to_end(&mut buf)
        .map_err(|e| ComposeError::FileWriteFailed {
            path: path.display().to_string(),
            reason: format!("failed to read {field} from repository: {e}"),
        })?;
    if buf.len() > max_bytes {
        return Err(ComposeError::InvalidComposePath {
            field: field.to_string(),
            path: path.display().to_string(),
            reason: format!(
                "{field} exceeds maximum allowed remote bundle budget ({max_bytes} bytes)"
            ),
        });
    }
    Ok(buf)
}

/// Extract non-empty values from dotenv text (`KEY=VALUE`) for failure-log redaction.
fn extract_dotenv_values_for_redaction(raw: &str, out: &mut Vec<String>) {
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let body = trimmed.strip_prefix("export ").unwrap_or(trimmed);
        let Some((_, value)) = body.split_once('=') else {
            continue;
        };
        let cleaned = value
            .trim()
            .trim_matches('"')
            .trim_matches('\'')
            .trim();
        if cleaned.len() >= 4 {
            out.push(cleaned.to_string());
        }
    }
}

fn normalize_clean_relative_path(raw: &str, field: &str) -> Result<String, ComposeError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(ComposeError::InvalidComposePath {
            field: field.to_string(),
            path: raw.to_string(),
            reason: "path must not be empty".to_string(),
        });
    }
    let path = Path::new(trimmed);
    if path.is_absolute() {
        return Err(ComposeError::InvalidComposePath {
            field: field.to_string(),
            path: raw.to_string(),
            reason: "absolute paths are not permitted inside a remote Compose bundle".to_string(),
        });
    }
    let mut parts = Vec::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::Normal(segment) => {
                let s = segment.to_str().ok_or_else(|| ComposeError::InvalidComposePath {
                    field: field.to_string(),
                    path: raw.to_string(),
                    reason: "path must be valid UTF-8".to_string(),
                })?;
                if s.is_empty() || s.chars().any(|c| c.is_control()) {
                    return Err(ComposeError::InvalidComposePath {
                        field: field.to_string(),
                        path: raw.to_string(),
                        reason: "path contains control characters".to_string(),
                    });
                }
                parts.push(s);
            }
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(ComposeError::InvalidComposePath {
                    field: field.to_string(),
                    path: raw.to_string(),
                    reason: "path traversal is not permitted inside a remote Compose bundle"
                        .to_string(),
                });
            }
        }
    }
    if parts.is_empty() {
        return Err(ComposeError::InvalidComposePath {
            field: field.to_string(),
            path: raw.to_string(),
            reason: "path resolves to empty directory".to_string(),
        });
    }
    Ok(parts.join("/"))
}

fn validate_remote_abs_dir(raw: &str, field: &str) -> Result<String, ComposeError> {
    let trimmed = raw.trim().trim_end_matches('/');
    if !trimmed.starts_with('/')
        || trimmed.len() <= 1
        || trimmed.contains("..")
        || trimmed.chars().any(|c| c.is_control())
    {
        return Err(ComposeError::InvalidComposePath {
            field: field.to_string(),
            path: raw.to_string(),
            reason: "remote directory must be a clean absolute Unix path".to_string(),
        });
    }
    Ok(trimmed.to_string())
}

struct BundleAccumulator {
    files: Vec<RemoteBundleFile>,
    seen_paths: HashSet<String>,
    total_bytes: usize,
}

impl BundleAccumulator {
    fn new() -> Self {
        Self {
            files: Vec::new(),
            seen_paths: HashSet::new(),
            total_bytes: 0,
        }
    }

    fn push(&mut self, relative_path: &str, contents: Vec<u8>, mode: u32) -> Result<(), ComposeError> {
        let clean = normalize_clean_relative_path(relative_path, "bundle_file")?;
        if contents.len() > MAX_REMOTE_BUNDLE_FILE_BYTES {
            return Err(ComposeError::CommandFailed {
                project: clean,
                reason: format!(
                    "remote Compose bundle file exceeds the {} KiB per-file limit ({} bytes)",
                    MAX_REMOTE_BUNDLE_FILE_BYTES / 1024,
                    contents.len()
                ),
            });
        }
        if self.files.len() >= MAX_REMOTE_BUNDLE_FILES {
            return Err(ComposeError::CommandFailed {
                project: clean,
                reason: format!(
                    "remote Compose bundle exceeds the {MAX_REMOTE_BUNDLE_FILES} file safety limit"
                ),
            });
        }
        let next_total = self.total_bytes.saturating_add(contents.len());
        if next_total > MAX_REMOTE_BUNDLE_BYTES {
            return Err(ComposeError::CommandFailed {
                project: clean,
                reason: format!(
                    "remote Compose bundle exceeds the {} MiB total uncompressed size limit",
                    MAX_REMOTE_BUNDLE_BYTES / 1024 / 1024
                ),
            });
        }
        if !self.seen_paths.insert(clean.clone()) {
            // Replace previous entry with same normalized path cleanly.
            if let Some(existing) = self.files.iter_mut().find(|f| f.relative_path == clean) {
                self.total_bytes = self
                    .total_bytes
                    .saturating_sub(existing.contents.len())
                    .saturating_add(contents.len());
                existing.contents = contents;
                existing.mode = mode;
                return Ok(());
            }
        }
        self.total_bytes = next_total;
        self.files.push(RemoteBundleFile {
            relative_path: clean,
            contents,
            mode,
        });
        Ok(())
    }

    fn contains(&self, relative_path: &str) -> bool {
        self.seen_paths.contains(relative_path)
    }
}

impl ComposeExecutor {
    /// Render a complete, self-contained remote Compose bundle in memory with
    /// all generated paths anchored to `layout` rather than the control plane's
    /// local filesystem.
    pub fn render_remote_bundle(
        &self,
        request: &ComposeDeployRequest,
        layout: &RemoteComposeLayout,
    ) -> Result<RenderedRemoteBundle, ComposeError> {
        let remote_gen_dir = validate_remote_abs_dir(&layout.remote_gen_dir, "remote_gen_dir")?;
        let remote_binds_dir =
            validate_remote_abs_dir(&layout.remote_binds_dir, "remote_binds_dir")?;
        let remote_secrets_dir =
            validate_remote_abs_dir(&layout.remote_secrets_dir, "remote_secrets_dir")?;

        if !layout.allow_build_directives {
            let main_has_build = self.has_build_directives(&request.compose_content);
            let override_has_build = request
                .compose_override
                .as_deref()
                .is_some_and(|ov| self.has_build_directives(ov));
            if main_has_build || override_has_build {
                return Err(ComposeError::CommandFailed {
                    project: request.project_name.clone(),
                    reason: "Agentless SSH Docker Compose deployments currently support pure \
                             `image:` services only. Remove `build:` directives (push pre-built \
                             images to a registry and reference them via `image:`), or deploy \
                             this stack on the control plane / a worker node."
                        .to_string(),
                });
            }
        }

        // Defense-in-depth policy validation on the exact content about to be rendered.
        self.preflight_validate(&request.compose_content, request.compose_override.as_deref())?;

        let compose_file_raw = request
            .compose_path
            .as_deref()
            .unwrap_or("docker-compose.yml");
        let compose_file = normalize_clean_relative_path(compose_file_raw, "compose_path")?;
        Self::validate_compose_path_not_generated(&compose_file)?;

        let mut acc = BundleAccumulator::new();

        // 1. User compose file (strip overridden ports if needed, rewrite missing
        //    relative binds to remote persistent binds dir, rebind loopback ports
        //    to the SSH host's resolved bind IP).
        let services_with_port_overrides = request
            .compose_override
            .as_deref()
            .filter(|ov| !ov.trim().is_empty())
            .map(|ov| self.services_with_ports_in_override(ov))
            .unwrap_or_default();

        let compose_to_write = if !services_with_port_overrides.is_empty() {
            self.strip_ports_for_services(&request.compose_content, &services_with_port_overrides)
        } else {
            request.compose_content.clone()
        };

        // Any relative bind mount in a remote-SSH deployment is planned purely in
        // memory (NEVER calling `std::fs::create_dir_all` on the control plane):
        // - checked-in regular files from `repo_dir` are packed into the bundle under
        //   `binds_files/<stable_name>` (mode 0644) and mounted from `remote_gen_dir`;
        // - checked-in symlinks are rejected fail-closed;
        // - directories or missing relative mounts are rewritten to
        //   `remote_binds_dir/<stable_name>` and returned in `persistent_bind_dirs`
        //   so the SSH driver creates them on the remote host.
        let mut persistent_bind_dirs: Vec<String> = Vec::new();
        let compose_to_write = Self::plan_remote_relative_bind_mounts(
            &compose_to_write,
            request.repo_dir.as_deref(),
            &compose_file,
            &remote_gen_dir,
            &remote_binds_dir,
            &mut acc,
            &mut persistent_bind_dirs,
        )?;
        let compose_to_write = Self::rebind_loopback_published_ports(
            &compose_to_write,
            layout.published_bind_ip,
            "compose file",
        )?;
        acc.push(&compose_file, compose_to_write.into_bytes(), 0o600)?;

        let mut redacted_env_values: Vec<String> = Vec::new();

        // 2. Repository .env file if provided.
        let already_written_env = request
            .env_content
            .as_deref()
            .is_some_and(|content| !content.trim().is_empty());
        if let Some(ref env_content) = request.env_content {
            if !env_content.trim().is_empty() {
                extract_dotenv_values_for_redaction(env_content, &mut redacted_env_values);
                acc.push(".env", env_content.trim().as_bytes().to_vec(), 0o600)?;
            }
        }

        // 3. Satisfy every `env_file:` declared in the compose file.
        for plan in Self::plan_env_files_for_compose_file(
            &request.compose_content,
            &compose_file,
            request.repo_dir.as_deref(),
        ) {
            if already_written_env && plan.path == ".env" {
                continue;
            }
            if is_reserved_generated_compose_file(Path::new(&plan.path)) {
                return Err(ComposeError::SecurityPolicyViolation {
                    check: None,
                    service: "<compose-files>".to_string(),
                    field: "env_file".to_string(),
                    reason: format!(
                        "'{}' is a reserved Compose file name; rename the env_file entry.",
                        plan.path
                    ),
                });
            }
            if !self.enforced(PolicyCheck::EnvFiles) && Self::is_dangerous_host_path(&plan.path) {
                continue;
            }
            let contents = match &plan.source {
                EnvFileSource::Repository(repo_path) => {
                    // Reject symlinks when reading repository env files into remote bundle.
                    let meta = std::fs::symlink_metadata(repo_path).map_err(|e| {
                        ComposeError::FileWriteFailed {
                            path: repo_path.display().to_string(),
                            reason: format!("failed to stat repository env file: {e}"),
                        }
                    })?;
                    if meta.file_type().is_symlink() {
                        return Err(ComposeError::InvalidComposePath {
                            field: "env_file".to_string(),
                            path: plan.path.clone(),
                            reason: "symlink env_file is not allowed in remote Compose bundles"
                                .to_string(),
                        });
                    }
                    let remaining_budget = MAX_REMOTE_BUNDLE_FILE_BYTES
                        .min(MAX_REMOTE_BUNDLE_BYTES.saturating_sub(acc.total_bytes));
                    let bytes = read_bounded_bytes(repo_path, remaining_budget, "env_file")?;
                    let text = String::from_utf8(bytes).map_err(|e| ComposeError::FileWriteFailed {
                        path: repo_path.display().to_string(),
                        reason: format!("repository env file is not valid UTF-8: {e}"),
                    })?;
                    extract_dotenv_values_for_redaction(&text, &mut redacted_env_values);
                    text
                }
                EnvFileSource::ProjectEnvironment => render_env_file(&request.environment_vars)?,
            };
            acc.push(&plan.path, contents.into_bytes(), 0o600)?;
        }

        // 4. Temps project/environment variables -> `.env.temps` + env override pointing at
        //    the REMOTE path `$remote_gen_dir/.env.temps`.
        if !request.environment_vars.is_empty() {
            let temps_env = render_env_file(&request.environment_vars)?;
            acc.push(".env.temps", temps_env.into_bytes(), 0o600)?;
            let remote_temps_env = format!("{remote_gen_dir}/.env.temps");
            let env_override = self.generate_env_override(
                &request.compose_content,
                &remote_temps_env,
                &request.environment_vars,
            );
            if !env_override.is_empty() {
                acc.push(
                    "docker-compose.temps-env.yml",
                    env_override.into_bytes(),
                    0o600,
                )?;
            }
        }

        // 5. Optional shared network override (disabled on agentless SSH hosts).
        if layout.inject_temps_network {
            let network_content = self.generate_network_override(&request.compose_content);
            if !network_content.is_empty() {
                acc.push(
                    "docker-compose.temps-network.yml",
                    network_content.into_bytes(),
                    0o600,
                )?;
            }
        }

        // 6. Security override (same policy defaults as local/worker).
        let healthcheck_loopback_overrides = Self::healthcheck_loopback_overrides(
            &request.compose_content,
            request.compose_override.as_deref(),
        );
        let security_content = self.generate_security_override_with_image_init(
            &request.compose_content,
            &request.unsandboxed_services,
            &HashSet::new(),
            &healthcheck_loopback_overrides,
        );
        if !security_content.is_empty() {
            acc.push(
                "docker-compose.temps-security.yml",
                security_content.into_bytes(),
                0o600,
            )?;
        }

        // 7. Labels override (`sh.temps.project_id`, `sh.temps.environment`, `sh.temps.deploy_id`, `sh.temps.managed`).
        if !request.labels.is_empty() {
            let labels_content =
                self.generate_labels_override(&request.compose_content, &request.labels);
            if !labels_content.is_empty() {
                acc.push(
                    "docker-compose.temps-labels.yml",
                    labels_content.into_bytes(),
                    0o600,
                )?;
            }
        }

        // 8. User inline override (validated + loopback ports rebound to remote bind IP).
        if let Some(ref user_override) = request.compose_override {
            if !user_override.trim().is_empty() {
                Self::validate_compose_override_with_policy(
                    &request.project_name,
                    &request.compose_content,
                    user_override,
                    &self.policy,
                )?;
                let rebound_override = Self::rebind_loopback_published_ports(
                    user_override,
                    layout.published_bind_ip,
                    "compose override",
                )?;
                acc.push(
                    "docker-compose.temps-override.yml",
                    rebound_override.into_bytes(),
                    0o600,
                )?;
            }
        }

        // 9. Per-service scoped secrets under `secrets/<service>/<KEY>` (mode 0600)
        //    with `docker-compose.temps-secrets.yml` mounting each service's own
        //    isolated remote directory at `/run/secrets:ro`.
        if !request.secrets.is_empty() {
            let documents = [
                request.compose_content.as_str(),
                request.compose_override.as_deref().unwrap_or_default(),
            ];
            let services = self.all_service_names(&documents);
            let skip_services = Self::services_managing_own_secrets(&documents);
            let mut remote_mounts: HashMap<String, PathBuf> = HashMap::new();

            for service in &services {
                if skip_services.contains(service) {
                    continue;
                }
                Self::validate_service_dir_name(service)?;
                let service_secrets =
                    Self::secrets_for_service(&request.secrets, &request.secret_compose_services, service);
                if service_secrets.is_empty() {
                    continue;
                }
                for (key, value) in service_secrets {
                    if key.is_empty()
                        || key.contains('/')
                        || key.contains('\\')
                        || key == "."
                        || key == ".."
                        || key.chars().any(|c| c.is_control())
                    {
                        return Err(ComposeError::InvalidEnvironmentVariable {
                            key: key.clone(),
                            reason: "secret key contains invalid path characters".to_string(),
                        });
                    }
                    // Host-only boundary is enforced by the `0700` generation directory;
                    // individual read-only secret files under `secrets/<service>/` use `0444`
                    // (matching local delivery in `compose/secrets.rs`) so non-root container
                    // UIDs can read their own `/run/secrets/<KEY>` mount.
                    let rel = format!("secrets/{service}/{key}");
                    acc.push(&rel, value.as_bytes().to_vec(), 0o444)?;
                }
                remote_mounts.insert(
                    service.clone(),
                    PathBuf::from(format!("{remote_secrets_dir}/{service}")),
                );
            }

            let (secrets_override, _) =
                self.generate_secrets_override(&remote_mounts, &skip_services);
            if !secrets_override.is_empty() {
                acc.push(TEMPS_SECRETS_OVERRIDE, secrets_override.into_bytes(), 0o600)?;
            }
        }

        // Deterministic `-f` and `--env-file` order matching `ComposeExecutor::compose_input_args`.
        let mut compose_files = vec![compose_file];
        for generated in RESERVED_GENERATED_COMPOSE_FILES {
            if acc.contains(generated) {
                compose_files.push((*generated).to_string());
            }
        }
        let mut env_files = Vec::new();
        for env_name in [".env", ".env.temps"] {
            if acc.contains(env_name) {
                env_files.push(env_name.to_string());
            }
        }

        Ok(RenderedRemoteBundle {
            files: acc.files,
            compose_files,
            env_files,
            persistent_bind_dirs,
            redacted_env_values,
            total_bytes: acc.total_bytes,
        })
    }

    /// Plan relative bind mounts for a remote SSH host purely in memory without
    /// ever mutating the control-plane filesystem.
    fn plan_remote_relative_bind_mounts(
        compose_content: &str,
        repo_dir: Option<&Path>,
        compose_file: &str,
        remote_gen_dir: &str,
        remote_binds_dir: &str,
        acc: &mut BundleAccumulator,
        persistent_bind_dirs: &mut Vec<String>,
    ) -> Result<String, ComposeError> {
        let mut root: YamlValue =
            yaml_serde::from_str(compose_content).map_err(|error| ComposeError::InvalidComposeYaml {
                compose_source: "compose file".to_string(),
                reason: error.to_string(),
            })?;
        root.apply_merge()
            .map_err(|error| ComposeError::InvalidComposeYaml {
                compose_source: "compose file".to_string(),
                reason: format!("failed to expand YAML merge keys: {error}"),
            })?;

        let Some(services) = root.get_mut("services").and_then(YamlValue::as_mapping_mut) else {
            return Ok(compose_content.to_string());
        };
        let compose_parent_rel = Path::new(compose_file)
            .parent()
            .unwrap_or_else(|| Path::new(""));
        let mut changed = false;

        for definition in services.values_mut() {
            let Some(entries) = definition
                .as_mapping_mut()
                .and_then(|service| service.get_mut(YamlValue::String("volumes".to_string())))
                .and_then(YamlValue::as_sequence_mut)
            else {
                continue;
            };

            for entry in entries {
                let Some(source) = Self::volume_source(entry) else {
                    continue;
                };
                if (Self::is_named_volume_ref(&source) && !Self::is_explicit_bind_mount(entry))
                    || Self::is_dangerous_host_path(&source)
                {
                    continue;
                }

                let normalized = Self::lexically_normalize(&source);
                let stable_name = Self::stable_bind_name(&normalized);

                // If a repository checkout is available, inspect the checked-in path
                // (read-only) to distinguish a regular file (pack into bundle) from
                // a directory or non-existent mount (provision on the remote host).
                let repo_candidate = repo_dir.map(|dir| dir.join(compose_parent_rel).join(&normalized));
                let remote_target = if let Some(ref candidate) = repo_candidate {
                    match std::fs::symlink_metadata(candidate) {
                        Ok(meta) if meta.file_type().is_symlink() => {
                            return Err(ComposeError::InvalidComposePath {
                                field: "volumes".to_string(),
                                path: source,
                                reason: "symlink bind mount source is not allowed in remote SSH Compose bundles".to_string(),
                            });
                        }
                        Ok(meta) if meta.is_file() => {
                            let rel_bundle_path = format!("binds_files/{stable_name}");
                            if !acc.contains(&rel_bundle_path) {
                                let remaining_budget = MAX_REMOTE_BUNDLE_FILE_BYTES
                                    .min(MAX_REMOTE_BUNDLE_BYTES.saturating_sub(acc.total_bytes));
                                let bytes = read_bounded_bytes(
                                    candidate,
                                    remaining_budget,
                                    "bind mount file",
                                )?;
                                acc.push(&rel_bundle_path, bytes, 0o644)?;
                            }
                            format!("{remote_gen_dir}/{rel_bundle_path}")
                        }
                        _ => {
                            let remote_dir = format!("{remote_binds_dir}/{stable_name}");
                            if !persistent_bind_dirs.contains(&remote_dir) {
                                persistent_bind_dirs.push(remote_dir.clone());
                            }
                            remote_dir
                        }
                    }
                } else {
                    let remote_dir = format!("{remote_binds_dir}/{stable_name}");
                    if !persistent_bind_dirs.contains(&remote_dir) {
                        persistent_bind_dirs.push(remote_dir.clone());
                    }
                    remote_dir
                };

                if let Some(short) = entry.as_str() {
                    let mut parts = short.splitn(3, ':');
                    let _ = parts.next();
                    let Some(target) = parts.next() else {
                        continue;
                    };
                    let mode = parts.next();
                    *entry = YamlValue::String(match mode {
                        Some(mode) => format!("{remote_target}:{target}:{mode}"),
                        None => format!("{remote_target}:{target}"),
                    });
                    changed = true;
                } else if let Some(mapping) = entry.as_mapping_mut() {
                    mapping.insert(
                        YamlValue::String("source".to_string()),
                        YamlValue::String(remote_target),
                    );
                    changed = true;
                }
            }
        }

        if changed {
            yaml_serde::to_string(&root).map_err(|error| ComposeError::InvalidComposeYaml {
                compose_source: "compose file".to_string(),
                reason: format!("failed to render remote relative bind mounts: {error}"),
            })
        } else {
            Ok(compose_content.to_string())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::compose::test_support::{deploy_request, disabled_executor};

    fn sample_layout(bind_ip: IpAddr) -> RemoteComposeLayout {
        RemoteComposeLayout {
            remote_gen_dir: "/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce"
                .to_string(),
            remote_binds_dir: "/opt/webcasa-managed/compose/temps-1-2/binds".to_string(),
            remote_secrets_dir:
                "/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce/secrets"
                    .to_string(),
            published_bind_ip: bind_ip,
            inject_temps_network: false,
            allow_build_directives: false,
        }
    }

    #[test]
    fn renders_remote_paths_scoped_secrets_and_skips_temps_network() {
        let executor = disabled_executor(PathBuf::from("/tmp/should-never-appear-in-bundle"));
        let yaml = r#"
services:
  web:
    image: nginx:alpine
    ports:
      - "127.0.0.1:0:80"
  worker:
    image: alpine:3.20
    command: ["sleep", "3600"]
"#;
        let mut req = deploy_request(yaml, "docker-compose.yml");
        req.environment_vars
            .insert("APP_MODE".to_string(), "prod".to_string());
        req.secrets
            .insert("WEB_ONLY".to_string(), "super-secret-web".to_string());
        req.secrets
            .insert("SHARED_TOKEN".to_string(), "shared-val".to_string());
        req.secret_compose_services
            .insert("WEB_ONLY".to_string(), vec!["web".to_string()]);
        req.labels
            .insert("sh.temps.project_id".to_string(), "1".to_string());

        let layout = sample_layout("10.10.0.5".parse().expect("ip"));
        let bundle = executor
            .render_remote_bundle(&req, &layout)
            .expect("render bundle");

        // No control-plane path leaked anywhere.
        for file in &bundle.files {
            let text = String::from_utf8_lossy(&file.contents);
            assert!(
                !text.contains("/tmp/should-never-appear-in-bundle"),
                "local control-plane path leaked into {}",
                file.relative_path
            );
            assert_eq!(file.mode, 0o600);
        }

        // Network override skipped for SSH hosts.
        assert!(!bundle
            .compose_files
            .iter()
            .any(|f| f == "docker-compose.temps-network.yml"));
        // Secrets override is last.
        assert_eq!(
            bundle.compose_files.last().map(String::as_str),
            Some(TEMPS_SECRETS_OVERRIDE)
        );

        // Ports rebound to private SSH bind IP.
        let main_compose = bundle
            .files
            .iter()
            .find(|f| f.relative_path == "docker-compose.yml")
            .expect("main compose");
        let main_text = String::from_utf8_lossy(&main_compose.contents);
        assert!(main_text.contains("10.10.0.5:0:80"), "{main_text}");

        // Env override points at remote `.env.temps`.
        let env_override = bundle
            .files
            .iter()
            .find(|f| f.relative_path == "docker-compose.temps-env.yml")
            .expect("env override");
        assert!(String::from_utf8_lossy(&env_override.contents)
            .contains("/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce/.env.temps"));

        // Per-service secret isolation preserved: worker does NOT get WEB_ONLY.
        assert!(bundle
            .files
            .iter()
            .any(|f| f.relative_path == "secrets/web/WEB_ONLY"));
        assert!(bundle
            .files
            .iter()
            .any(|f| f.relative_path == "secrets/web/SHARED_TOKEN"));
        assert!(bundle
            .files
            .iter()
            .any(|f| f.relative_path == "secrets/worker/SHARED_TOKEN"));
        assert!(!bundle
            .files
            .iter()
            .any(|f| f.relative_path == "secrets/worker/WEB_ONLY"));
    }

    #[test]
    fn rejects_build_directives_when_disallowed() {
        let executor = disabled_executor(PathBuf::from("/tmp/unused"));
        let yaml = r#"
services:
  web:
    build: .
    ports:
      - "127.0.0.1:0:80"
"#;
        let req = deploy_request(yaml, "docker-compose.yml");
        let layout = sample_layout("10.10.0.5".parse().expect("ip"));
        let err = executor
            .render_remote_bundle(&req, &layout)
            .expect_err("build: must be rejected");
        assert!(
            err.to_string().contains("pure `image:` services only"),
            "{err}"
        );
    }
}
