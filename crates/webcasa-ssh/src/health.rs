// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Chunked, two-phase, tri-state remote Docker health & resource inspection for
//! agentless SSH servers.
//!
//! Design guarantees:
//! - Phase 1 (`inspect`) and Phase 2 (`stats --no-trunc`) are completely
//!   isolated so a slow or failing `docker stats` call never discards
//!   authoritative container status or dynamic port discovery.
//! - Containers are inspected in chunks of at most `HEALTH_INSPECT_CHUNK_SIZE`
//!   with a dedicated 512 KiB output cap and explicit `BEGIN`/`END` framing.
//! - A container is only marked `NotFound` when Docker returns explicit
//!   `No such object` / `No such container` evidence inside a complete,
//!   non-truncated batch where the daemon responded cleanly. Truncation,
//!   permission errors, daemon failures, or parse errors degrade safely to
//!   `Unknown` so false missing-container alarms and premature route removals
//!   never happen.

use std::collections::HashMap;
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::Deserialize;
use webcasa_deployer::{ContainerInfo, ContainerStats, ContainerStatus, PortMapping, Protocol};

use crate::error::SshServerError;
use crate::policy::{shell_escape_single_quoted, validate_container_ref};
use crate::service::SshServerService;

pub const HEALTH_INSPECT_CHUNK_SIZE: usize = 25;
pub const HEALTH_INSPECT_MAX_OUTPUT_BYTES: usize = 512 * 1024;
const HEALTH_INSPECT_TIMEOUT: Duration = Duration::from_secs(20);
const HEALTH_STATS_TIMEOUT: Duration = Duration::from_secs(15);

/// Per-container inspection outcome returned by a batched SSH health poll.
#[derive(Debug, Clone)]
pub enum SshContainerInspectOutcome {
    /// Docker reported an authoritative container inspection snapshot.
    Found(Box<ContainerInfo>),
    /// Docker explicitly reported that the container does not exist inside a
    /// complete, non-truncated batch with a healthy daemon.
    NotFound,
    /// State could not be determined safely (truncation, daemon error,
    /// permission failure, parse error, or missing response line).
    Unknown(String),
}

/// Host-level result of inspecting a batch of containers on one SSH server.
#[derive(Debug, Clone)]
pub enum SshHostInspectResult {
    /// SSH host and Docker daemon were reachable; inspect outcomes are keyed by
    /// the exact requested container IDs.
    Reachable(HashMap<String, SshContainerInspectOutcome>),
    /// SSH host or its Docker daemon was unreachable, misconfigured, or failed
    /// host-key verification.
    HostUnreachable {
        reason: String,
        is_host_key_mismatch: bool,
    },
}

/// Build the fixed, non-interpolated batch `docker inspect` command for a slice
/// of already-validated container IDs.
pub fn build_batch_inspect_command(validated_ids: &[String]) -> String {
    let mut args = String::new();
    for id in validated_ids {
        args.push(' ');
        args.push_str(&shell_escape_single_quoted(id));
    }
    format!(
        "sh -c '\
echo \"WEBCASA_INSPECT_BEGIN\"; \
docker version --format \"{{{{.Server.Version}}}}\" >/dev/null 2>&1 || {{ echo \"WEBCASA_DAEMON_ERR\"; echo \"WEBCASA_INSPECT_END\"; exit 0; }}; \
for cid in \"$@\"; do \
  out=$(docker inspect --format \"{{{{.Id}}}}\t{{{{.Name}}}}\t{{{{.Config.Image}}}}\t{{{{.State.Status}}}}\t{{{{.State.Running}}}}\t{{{{.State.ExitCode}}}}\t{{{{.State.OOMKilled}}}}\t{{{{.RestartCount}}}}\t{{{{.Created}}}}\t{{{{.State.StartedAt}}}}\t{{{{.State.FinishedAt}}}}\t{{{{.HostConfig.NanoCpus}}}}\t{{{{json .NetworkSettings.Ports}}}}\" -- \"$cid\" 2>&1); \
  rc=$?; \
  if [ $rc -eq 0 ]; then \
    clean=$(printf \"%s\" \"$out\" | tr \"\\r\\n\" \"  \"); \
    printf \"FOUND\\t%s\\t%s\\n\" \"$cid\" \"$clean\"; \
  elif printf \"%s\" \"$out\" | grep -qiE \"No such (object|container)\"; then \
    printf \"NOT_FOUND\\t%s\\n\" \"$cid\"; \
  else \
    err=$(printf \"%s\" \"$out\" | tr \"\\r\\n\\t\" \"   \" | cut -c1-200); \
    printf \"UNKNOWN\\t%s\\t%s\\n\" \"$cid\" \"$err\"; \
  fi; \
done; \
echo \"WEBCASA_INSPECT_END\"' _{args}"
    )
}

/// Build the isolated Phase 2 `docker stats --no-trunc --no-stream` command for
/// validated running container IDs.
pub fn build_batch_stats_command(validated_ids: &[String]) -> String {
    let mut args = String::new();
    for id in validated_ids {
        args.push(' ');
        args.push_str(&shell_escape_single_quoted(id));
    }
    format!(
        "docker stats --no-trunc --no-stream --format '{{{{.ID}}}}\\t{{{{.Name}}}}\\t{{{{.CPUPerc}}}}\\t{{{{.MemUsage}}}}\\t{{{{.NetIO}}}}\\t{{{{.BlockIO}}}}' --{args}"
    )
}

#[derive(Debug, Deserialize)]
struct DockerPortBindingJson {
    #[serde(rename = "HostIp")]
    host_ip: Option<String>,
    #[serde(rename = "HostPort")]
    host_port: Option<String>,
}

fn parse_rfc3339_nonzero(raw: &str) -> Option<DateTime<Utc>> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.starts_with("0001-01-01") {
        return None;
    }
    DateTime::parse_from_rfc3339(trimmed)
        .ok()
        .map(|dt| dt.with_timezone(&Utc))
}

fn parse_container_status(status: &str, running: bool) -> ContainerStatus {
    match status.trim().to_ascii_lowercase().as_str() {
        "running" => ContainerStatus::Running,
        "created" | "restarting" => ContainerStatus::Created,
        "paused" => ContainerStatus::Paused,
        "exited" => ContainerStatus::Exited,
        "dead" => ContainerStatus::Dead,
        _ if running => ContainerStatus::Running,
        _ => ContainerStatus::Exited,
    }
}

fn parse_ports_json(raw: &str) -> Result<Vec<PortMapping>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "null" || trimmed == "{}" {
        return Ok(Vec::new());
    }
    let map: HashMap<String, Option<Vec<DockerPortBindingJson>>> =
        serde_json::from_str(trimmed).map_err(|e| format!("invalid ports JSON: {e}"))?;
    let mut out = Vec::new();
    for (spec, bindings) in map {
        let Some(bindings) = bindings else {
            continue;
        };
        let mut parts = spec.split('/');
        let Some(cport) = parts.next().and_then(|p| p.parse::<u16>().ok()) else {
            continue;
        };
        let protocol = match parts.next().unwrap_or("tcp").to_ascii_lowercase().as_str() {
            "udp" => Protocol::Udp,
            _ => Protocol::Tcp,
        };
        for binding in bindings {
            if let Some(hport) = binding
                .host_port
                .as_deref()
                .and_then(|p| p.trim().parse::<u16>().ok())
            {
                if hport > 0 {
                    out.push(PortMapping {
                        host_port: hport,
                        container_port: cport,
                        protocol: protocol.clone(),
                        host_ip: binding
                            .host_ip
                            .as_deref()
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                            .map(str::to_string),
                    });
                }
            }
        }
    }
    out.sort_by_key(|p| (p.container_port, p.host_port));
    out.dedup_by(|a, b| {
        a.container_port == b.container_port
            && a.host_port == b.host_port
            && matches!(
                (&a.protocol, &b.protocol),
                (Protocol::Tcp, Protocol::Tcp) | (Protocol::Udp, Protocol::Udp)
            )
    });
    Ok(out)
}

/// Parse framed Phase 1 `docker inspect` output strictly.
///
/// Returns `Err(reason)` when the Docker daemon itself reported unavailability
/// (`WEBCASA_DAEMON_ERR`). Otherwise returns a map covering every ID in
/// `requested_ids` with tri-state `Found` / `NotFound` / `Unknown`.
pub fn parse_batch_inspect_output(
    requested_ids: &[String],
    stdout: &str,
    truncated: bool,
) -> Result<HashMap<String, SshContainerInspectOutcome>, String> {
    let mut results: HashMap<String, SshContainerInspectOutcome> = HashMap::new();

    if truncated {
        for id in requested_ids {
            results.insert(
                id.clone(),
                SshContainerInspectOutcome::Unknown(
                    "SSH inspect output was truncated; refusing to assume missing containers"
                        .to_string(),
                ),
            );
        }
        return Ok(results);
    }

    let mut saw_begin = false;
    let mut saw_end = false;
    let mut daemon_err = false;
    let mut parsed_lines: HashMap<String, SshContainerInspectOutcome> = HashMap::new();

    for raw_line in stdout.lines() {
        let line = raw_line.trim_end_matches('\r');
        if line == "WEBCASA_INSPECT_BEGIN" {
            saw_begin = true;
            continue;
        }
        if line == "WEBCASA_INSPECT_END" {
            saw_end = true;
            break;
        }
        if !saw_begin {
            continue;
        }
        if line == "WEBCASA_DAEMON_ERR" {
            daemon_err = true;
            continue;
        }

        let mut head = line.splitn(3, '\t');
        let Some(tag) = head.next() else {
            continue;
        };
        let Some(req_cid) = head.next().map(str::trim).filter(|s| !s.is_empty()) else {
            continue;
        };
        let rest = head.next().unwrap_or("");

        match tag {
            "NOT_FOUND" => {
                parsed_lines.insert(req_cid.to_string(), SshContainerInspectOutcome::NotFound);
            }
            "UNKNOWN" => {
                parsed_lines.insert(
                    req_cid.to_string(),
                    SshContainerInspectOutcome::Unknown(rest.trim().to_string()),
                );
            }
            "FOUND" => {
                let fields: Vec<&str> = rest.splitn(13, '\t').collect();
                if fields.len() < 13 {
                    parsed_lines.insert(
                        req_cid.to_string(),
                        SshContainerInspectOutcome::Unknown(format!(
                            "malformed inspect line (expected 13 fields, got {})",
                            fields.len()
                        )),
                    );
                    continue;
                }
                let id = fields[0].trim();
                let name = fields[1].trim().trim_start_matches('/');
                let image = fields[2].trim();
                let state_status = fields[3].trim();
                let running = fields[4].trim().eq_ignore_ascii_case("true");
                let exit_code = fields[5].trim().parse::<i32>().ok();
                let oom_killed = fields[6].trim().eq_ignore_ascii_case("true");
                let restart_count = fields[7].trim().parse::<i64>().ok();
                let created_at = parse_rfc3339_nonzero(fields[8]).unwrap_or_else(Utc::now);
                let started_at = parse_rfc3339_nonzero(fields[9]);
                let finished_at = if running {
                    None
                } else {
                    parse_rfc3339_nonzero(fields[10])
                };
                let nano_cpus = fields[11].trim().parse::<i64>().unwrap_or(0);
                let cpu_limit_cores = (nano_cpus > 0).then_some(nano_cpus as f64 / 1_000_000_000.0);
                let ports = match parse_ports_json(fields[12]) {
                    Ok(p) => p,
                    Err(err) => {
                        parsed_lines.insert(
                            req_cid.to_string(),
                            SshContainerInspectOutcome::Unknown(err),
                        );
                        continue;
                    }
                };
                let status = parse_container_status(state_status, running);
                let exit_reason = if oom_killed {
                    Some("OOMKilled".to_string())
                } else if !running {
                    exit_code.map(|code| format!("Exited with code {code}"))
                } else {
                    None
                };
                let info = ContainerInfo {
                    container_id: if id.is_empty() {
                        req_cid.to_string()
                    } else {
                        id.to_string()
                    },
                    container_name: name.to_string(),
                    image_name: image.to_string(),
                    status,
                    created_at,
                    ports,
                    environment_vars: HashMap::new(),
                    restart_count,
                    labels: HashMap::new(),
                    exit_code,
                    exit_reason,
                    oom_killed: Some(oom_killed),
                    error_message: None,
                    started_at,
                    finished_at,
                    cpu_limit_cores,
                };
                parsed_lines.insert(
                    req_cid.to_string(),
                    SshContainerInspectOutcome::Found(Box::new(info)),
                );
            }
            _ => {}
        }
    }

    if daemon_err {
        return Err("Remote Docker daemon is unavailable".to_string());
    }

    if !saw_begin || !saw_end {
        for id in requested_ids {
            results.insert(
                id.clone(),
                SshContainerInspectOutcome::Unknown(
                    "Incomplete SSH inspect framing (missing BEGIN/END markers)".to_string(),
                ),
            );
        }
        return Ok(results);
    }

    for id in requested_ids {
        let outcome = parsed_lines.remove(id).unwrap_or_else(|| {
            SshContainerInspectOutcome::Unknown(
                "Container omitted from SSH inspect output without NotFound evidence".to_string(),
            )
        });
        results.insert(id.clone(), outcome);
    }

    Ok(results)
}

fn parse_human_bytes(raw: &str) -> u64 {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "--" {
        return 0;
    }
    let idx = trimmed
        .find(|c: char| !c.is_ascii_digit() && c != '.')
        .unwrap_or(trimmed.len());
    let num: f64 = trimmed[..idx].trim().parse().unwrap_or(0.0);
    let unit = trimmed[idx..].trim().to_ascii_lowercase();
    let mult = match unit.as_str() {
        "b" | "" => 1.0,
        "kb" | "k" => 1_000.0,
        "kib" => 1_024.0,
        "mb" | "m" => 1_000_000.0,
        "mib" => 1_048_576.0,
        "gb" | "g" => 1_000_000_000.0,
        "gib" => 1_073_741_824.0,
        "tb" | "t" => 1_000_000_000_000.0,
        "tib" => 1_099_511_627_776.0,
        _ => 1.0,
    };
    (num.max(0.0) * mult) as u64
}

fn parse_io_pair(raw: &str) -> (u64, u64) {
    let mut parts = raw.split('/');
    let first = parts.next().map(parse_human_bytes).unwrap_or(0);
    let second = parts.next().map(parse_human_bytes).unwrap_or(0);
    (first, second)
}

/// Parse Phase 2 `docker stats --no-trunc --no-stream` output keyed by full
/// 64-character container ID (strictly matching `requested_ids` to prevent any
/// prefix collision).
pub fn parse_batch_stats_output(
    requested_ids: &[String],
    stdout: &str,
) -> HashMap<String, ContainerStats> {
    let now = Utc::now();
    let mut out = HashMap::new();
    for line in stdout.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let cols: Vec<&str> = trimmed.split('\t').collect();
        if cols.len() < 6 {
            continue;
        }
        let full_id = cols[0].trim();
        if full_id.is_empty() {
            continue;
        }
        // Match exact requested ID first; only fall back to unique prefix match
        // when a DB row stored a short ID (reject ambiguous matches).
        let matched_key = if requested_ids.iter().any(|r| r == full_id) {
            Some(full_id.to_string())
        } else {
            let mut prefix_matches = requested_ids
                .iter()
                .filter(|r| full_id.starts_with(r.as_str()) || r.starts_with(full_id));
            match (prefix_matches.next(), prefix_matches.next()) {
                (Some(only), None) => Some(only.clone()),
                _ => None,
            }
        };
        let Some(matched_key) = matched_key else {
            continue;
        };

        let container_name = cols[1].trim().to_string();
        let cpu_percent = cols[2]
            .trim()
            .trim_end_matches('%')
            .parse::<f64>()
            .unwrap_or(0.0);
        let (memory_bytes, mem_limit) = parse_io_pair(cols[3]);
        let (network_rx_bytes, network_tx_bytes) = parse_io_pair(cols[4]);
        let (block_read_bytes, block_write_bytes) = parse_io_pair(cols[5]);

        let memory_percent = if mem_limit > 0 {
            Some((memory_bytes as f64 / mem_limit as f64) * 100.0)
        } else {
            None
        };

        out.insert(
            matched_key,
            ContainerStats {
                container_id: full_id.to_string(),
                container_name,
                cpu_percent,
                cpu_limit_cores: None,
                online_cpus: None,
                memory_bytes,
                memory_limit_bytes: (mem_limit > 0).then_some(mem_limit),
                memory_percent,
                network_rx_bytes,
                network_tx_bytes,
                block_read_bytes: Some(block_read_bytes),
                block_write_bytes: Some(block_write_bytes),
                restart_count: None,
                started_at: None,
                timestamp: now,
            },
        );
    }
    out
}

impl SshServerService {
    /// Phase 1 batched container health inspection on a verified SSH server.
    pub async fn inspect_containers_batch(
        &self,
        server_id: i32,
        container_ids: &[String],
    ) -> SshHostInspectResult {
        if container_ids.is_empty() {
            return SshHostInspectResult::Reachable(HashMap::new());
        }

        let target = match self.load_deployable_connection(server_id).await {
            Ok(target) => target,
            Err(err) => {
                let is_mismatch = matches!(err, SshServerError::HostKeyMismatch { .. });
                return SshHostInspectResult::HostUnreachable {
                    reason: err.to_string(),
                    is_host_key_mismatch: is_mismatch,
                };
            }
        };

        let mut all_outcomes: HashMap<String, SshContainerInspectOutcome> =
            HashMap::with_capacity(container_ids.len());
        let mut valid_ids: Vec<String> = Vec::with_capacity(container_ids.len());

        for cid in container_ids {
            match validate_container_ref(cid) {
                Ok(valid) => valid_ids.push(valid),
                Err(err) => {
                    all_outcomes.insert(
                        cid.clone(),
                        SshContainerInspectOutcome::Unknown(format!(
                            "Invalid container reference: {err}"
                        )),
                    );
                }
            }
        }

        for chunk in valid_ids.chunks(HEALTH_INSPECT_CHUNK_SIZE) {
            let cmd = build_batch_inspect_command(chunk);
            let res = self
                .ssh_pool()
                .run_short_command_with_output_limit(
                    target.server_id,
                    &target.addresses,
                    &target.expected_fingerprint,
                    &target.username,
                    &target.credentials,
                    &cmd,
                    None,
                    HEALTH_INSPECT_TIMEOUT,
                    HEALTH_INSPECT_MAX_OUTPUT_BYTES,
                    &target.redactor,
                )
                .await;

            match res {
                Ok(output) => match parse_batch_inspect_output(chunk, &output.stdout, output.truncated)
                {
                    Ok(chunk_outcomes) => {
                        all_outcomes.extend(chunk_outcomes);
                    }
                    Err(daemon_err) => {
                        return SshHostInspectResult::HostUnreachable {
                            reason: daemon_err,
                            is_host_key_mismatch: false,
                        };
                    }
                },
                Err(err) => {
                    let is_mismatch = matches!(err, SshServerError::HostKeyMismatch { .. });
                    return SshHostInspectResult::HostUnreachable {
                        reason: err.to_string(),
                        is_host_key_mismatch: is_mismatch,
                    };
                }
            }
        }

        SshHostInspectResult::Reachable(all_outcomes)
    }

    /// Phase 2 isolated optional resource stats collection (`docker stats --no-trunc`).
    /// Never fails Phase 1; returns partial/empty results on error or timeout.
    pub async fn collect_container_stats_batch(
        &self,
        server_id: i32,
        running_container_ids: &[String],
    ) -> HashMap<String, ContainerStats> {
        if running_container_ids.is_empty() {
            return HashMap::new();
        }
        let Ok(target) = self.load_deployable_connection(server_id).await else {
            return HashMap::new();
        };

        let valid_ids: Vec<String> = running_container_ids
            .iter()
            .filter_map(|cid| validate_container_ref(cid).ok())
            .collect();
        let mut all_stats = HashMap::new();

        for chunk in valid_ids.chunks(HEALTH_INSPECT_CHUNK_SIZE) {
            let cmd = build_batch_stats_command(chunk);
            match self
                .ssh_pool()
                .run_short_command_with_output_limit(
                    target.server_id,
                    &target.addresses,
                    &target.expected_fingerprint,
                    &target.username,
                    &target.credentials,
                    &cmd,
                    None,
                    HEALTH_STATS_TIMEOUT,
                    HEALTH_INSPECT_MAX_OUTPUT_BYTES,
                    &target.redactor,
                )
                .await
            {
                Ok(output) if output.exit_code == 0 && !output.truncated => {
                    all_stats.extend(parse_batch_stats_output(chunk, &output.stdout));
                }
                Ok(output) => {
                    tracing::debug!(
                        ssh_server_id = server_id,
                        exit_code = output.exit_code,
                        truncated = output.truncated,
                        "SSH docker stats batch skipped"
                    );
                }
                Err(err) => {
                    tracing::debug!(
                        ssh_server_id = server_id,
                        %err,
                        "SSH docker stats batch failed (isolated from health inspect)"
                    );
                }
            }
        }

        all_stats
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_tri_state_batch_inspect_with_ports_and_evidence() {
        let ids = vec![
            "aaa111".to_string(),
            "bbb222".to_string(),
            "ccc333".to_string(),
            "ddd444".to_string(),
        ];
        let stdout = "\
WEBCASA_INSPECT_BEGIN
FOUND\taaa111\taaa111full\t/web-app\tnginx:alpine\trunning\ttrue\t0\tfalse\t2\t2026-12-07T01:00:00Z\t2026-12-07T01:05:00Z\t0001-01-01T00:00:00Z\t1500000000\t{\"80/tcp\":[{\"HostIp\":\"10.0.0.5\",\"HostPort\":\"32789\"}],\"443/tcp\":[{\"HostIp\":\"10.0.0.5\",\"HostPort\":\"32790\"}]}
NOT_FOUND\tbbb222
UNKNOWN\tccc333\tpermission denied while trying to connect to the Docker daemon socket
WEBCASA_INSPECT_END
";
        let map = parse_batch_inspect_output(&ids, stdout, false).expect("daemon ok");
        match map.get("aaa111").expect("aaa111") {
            SshContainerInspectOutcome::Found(info) => {
                assert_eq!(info.container_id, "aaa111full");
                assert_eq!(info.container_name, "web-app");
                assert_eq!(info.status, ContainerStatus::Running);
                assert_eq!(info.restart_count, Some(2));
                assert_eq!(info.oom_killed, Some(false));
                assert_eq!(info.cpu_limit_cores, Some(1.5));
                assert_eq!(info.ports.len(), 2);
                assert_eq!(info.ports[0].container_port, 80);
                assert_eq!(info.ports[0].host_port, 32789);
                assert_eq!(info.ports[1].container_port, 443);
                assert_eq!(info.ports[1].host_port, 32790);
            }
            other => panic!("expected Found, got {other:?}"),
        }
        assert!(matches!(
            map.get("bbb222"),
            Some(SshContainerInspectOutcome::NotFound)
        ));
        assert!(matches!(
            map.get("ccc333"),
            Some(SshContainerInspectOutcome::Unknown(_))
        ));
        // Omitted ID must degrade to Unknown, NEVER NotFound.
        assert!(matches!(
            map.get("ddd444"),
            Some(SshContainerInspectOutcome::Unknown(_))
        ));
    }

    #[test]
    fn truncated_or_unframed_output_never_marks_not_found() {
        let ids = vec!["aaa111".to_string()];
        let stdout = "WEBCASA_INSPECT_BEGIN\nNOT_FOUND\taaa111\n";
        // Missing END marker -> Unknown.
        let unframed = parse_batch_inspect_output(&ids, stdout, false).expect("ok");
        assert!(matches!(
            unframed.get("aaa111"),
            Some(SshContainerInspectOutcome::Unknown(_))
        ));

        // Truncated -> Unknown even with END marker.
        let truncated =
            parse_batch_inspect_output(&ids, "WEBCASA_INSPECT_BEGIN\nNOT_FOUND\taaa111\nWEBCASA_INSPECT_END\n", true)
                .expect("ok");
        assert!(matches!(
            truncated.get("aaa111"),
            Some(SshContainerInspectOutcome::Unknown(_))
        ));

        // Daemon unavailable -> Err.
        let err = parse_batch_inspect_output(
            &ids,
            "WEBCASA_INSPECT_BEGIN\nWEBCASA_DAEMON_ERR\nWEBCASA_INSPECT_END\n",
            false,
        )
        .expect_err("daemon err");
        assert!(err.contains("Docker daemon"));
    }

    #[test]
    fn parses_no_trunc_stats_with_exact_64_char_ids() {
        let id1 = "a".repeat(64);
        let id2 = "b".repeat(64);
        let stdout = format!(
            "{id1}\tweb\t12.50%\t128MiB / 2GiB\t1.5MB / 2.5MB\t4KiB / 8KiB\n\
             {id2}\tapi\t0.25%\t64MiB / 1GiB\t0B / 0B\t0B / 0B\n"
        );
        let parsed = parse_batch_stats_output(&[id1.clone(), id2.clone()], &stdout);
        assert_eq!(parsed.len(), 2);
        let s1 = parsed.get(&id1).expect("id1");
        assert!((s1.cpu_percent - 12.5).abs() < 0.01);
        assert_eq!(s1.memory_bytes, 128 * 1024 * 1024);
        assert_eq!(s1.memory_limit_bytes, Some(2 * 1024 * 1024 * 1024));
    }
}
