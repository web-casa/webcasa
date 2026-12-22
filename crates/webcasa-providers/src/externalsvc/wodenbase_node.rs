// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Node-side WodenBase native backup (`wodenbase-backup`) and deadlock-free
//! restore helpers.
//!
//! Verified runtime facts (WodenBase v1.1.3):
//! - `BACKUP DATABASE TO 'file:///var/lib/wodenbase-backup/job-<uuid>/repo'`
//!   writes to the dedicated non-overlapping spool volume (never `/tmp`).
//! - `SHOW WB BACKUP JOBS` reports the job status in column **`State`**
//!   (NOT `Status`).
//! - `repository.json` carries `format` (`WB_BACKUP_REPOSITORY/4`) and
//!   `storage_fingerprint`.
//! - `wodenbase-backup restore --writable` cannot target the container mount
//!   root `/var/lib/wodenbase` directly (`os error 13`); it must restore into a
//!   staging subdirectory inside `/var/lib/wodenbase` followed by an atomic
//!   same-volume swap (with rollback).
//! - Restoring a backup with a different `WB_REST_ENCRYPT_KEY` refuses to start
//!   when REST/MCP is enabled, so fingerprint compatibility is enforced
//!   fail-closed **before** stopping the running container.
//! - After restore, the engine starts once to recreate
//!   `system/admin-recovery.json`. Only an explicit MySQL `1045` login
//!   rejection triggers offline `wodenbase admin reset-root-password
//!   --password-stdin --yes` with a brand-new password guaranteed `!= old`
//!   (avoiding exit code 2).

use std::collections::HashMap;
use std::io::{self, BufRead, Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant};

use aws_sdk_s3::Client as S3Client;
use bollard::container::LogOutput;
use bollard::exec::{CreateExecOptions, StartExecOptions, StartExecResults};
use bollard::models::{ContainerCreateBody, HostConfig, Mount, MountType};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, RemoveContainerOptionsBuilder, StartContainerOptions,
    StopContainerOptionsBuilder,
};
use bollard::Docker;
use bytes::Bytes;
use flate2::bufread::MultiGzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use futures::{Stream, StreamExt};
use sha2::{Digest, Sha256};
use thiserror::Error;
use tokio::io::AsyncWriteExt;
use tokio::sync::{mpsc, Mutex};
use tokio_util::sync::CancellationToken;
use tracing::{info, warn};

use super::s3_multipart::MultipartUpload;
use super::wodenbase::{
    converge_wodenbase_accounts_and_keys, exec_wodenbase_root_sql, rest_encrypt_key_fingerprint,
    wait_for_wodenbase_sql, WODENBASE_BACKUP_MOUNT_TARGET, WODENBASE_DATA_MOUNT_TARGET,
    WODENBASE_UID_GID,
};

pub const BUNDLE_FILE_SUFFIX: &str = "backup.wodenbase.bundle.gz";
pub const MAX_METADATA_BYTES: usize = 256 * 1024;
pub const MAX_RESTORE_BUNDLE_BYTES: u64 = 16 * 1024 * 1024 * 1024;
const MIN_BACKUP_SPOOL_FREE_BYTES: u64 = 256 * 1024 * 1024;
const MIN_VOLUME_FREE_MARGIN_BYTES: u64 = 256 * 1024 * 1024;

/// Whether a backup location (bare key or `s3://` URL) identifies a WodenBase
/// native bundle (`backup.wodenbase.bundle.gz`, `*.wodenbase.bundle.gz`,
/// `.../wodenbase.bundle.gz`, or bare `wodenbase.bundle.gz`).
pub fn is_wodenbase_bundle_location(location: &str) -> bool {
    location.ends_with(".wodenbase.bundle.gz")
        || location.ends_with("/wodenbase.bundle.gz")
        || location == "wodenbase.bundle.gz"
}
const BACKUP_JOB_POLL_INTERVAL: Duration = Duration::from_millis(500);
const BACKUP_JOB_TIMEOUT: Duration = Duration::from_secs(3600);
const POST_RESTORE_READY_TIMEOUT: Duration = Duration::from_secs(60);
const STREAM_CHUNK_BYTES: usize = 64 * 1024;
const STREAM_CHANNEL_CAPACITY: usize = 16;
const MAX_CAPTURE_BYTES: usize = 256 * 1024;

static SERVICE_OP_LOCKS: LazyLock<Mutex<HashMap<i32, Arc<Mutex<()>>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

async fn service_lock(service_id: i32) -> Arc<Mutex<()>> {
    let mut map = SERVICE_OP_LOCKS.lock().await;
    Arc::clone(map.entry(service_id).or_insert_with(|| Arc::new(Mutex::new(()))))
}

#[derive(Debug, Error)]
pub enum WodenbaseNodeError {
    #[error("WodenBase backup/restore of service {service_id} was cancelled")]
    Cancelled { service_id: i32 },
    #[error("WodenBase backup/restore refused for service {service_id}: {reason}")]
    Refused { service_id: i32, reason: String },
    #[error("WodenBase backup/restore of service {service_id} failed during {step}: {reason}")]
    Failed {
        service_id: i32,
        step: &'static str,
        reason: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WodenbaseBackupJobRow {
    pub job_id: String,
    pub state: String,
    pub base_id: Option<String>,
    pub bytes: Option<u64>,
    pub error: Option<String>,
    pub failure_class: Option<String>,
}

/// Parse TSV output (with header row) from `BACKUP DATABASE` or
/// `SHOW WB BACKUP JOBS`. Looks up **`State`** (not `Status`) by header name.
pub fn parse_wb_backup_jobs_tsv(output: &str, expected_job_id: Option<&str>) -> Option<WodenbaseBackupJobRow> {
    let mut lines = output.lines().map(|l| l.trim_end_matches('\r')).filter(|l| !l.is_empty());
    let header_line = lines.next()?;
    let headers: Vec<&str> = header_line.split('\t').collect();
    let col_idx = |name: &str| {
        headers
            .iter()
            .position(|h| h.trim().eq_ignore_ascii_case(name))
    };
    let job_id_idx = col_idx("Job_ID")?;
    let state_idx = col_idx("State")?;
    let base_id_idx = col_idx("Base_ID");
    let bytes_idx = col_idx("Bytes");
    let error_idx = col_idx("Error");
    let failure_class_idx = col_idx("Failure_Class");

    for line in lines {
        let cols: Vec<&str> = line.split('\t').collect();
        let Some(job_id) = cols.get(job_id_idx).map(|s| s.trim()) else {
            continue;
        };
        if let Some(target) = expected_job_id {
            if job_id != target {
                continue;
            }
        }
        let state = cols.get(state_idx)?.trim().to_string();
        let opt_col = |idx: Option<usize>| {
            idx.and_then(|i| cols.get(i))
                .map(|s| s.trim())
                .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("NULL"))
                .map(ToString::to_string)
        };
        let bytes = opt_col(bytes_idx).and_then(|s| s.parse::<u64>().ok());
        return Some(WodenbaseBackupJobRow {
            job_id: job_id.to_string(),
            state,
            base_id: opt_col(base_id_idx),
            bytes,
            error: opt_col(error_idx),
            failure_class: opt_col(failure_class_idx),
        });
    }
    None
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WodenbaseRepoInfo {
    pub format: String,
    pub storage_fingerprint: String,
}

/// Extract `format` and `storage_fingerprint` from `repo/repository.json`.
pub fn parse_repository_metadata(json_str: &str) -> Result<WodenbaseRepoInfo, String> {
    let value: serde_json::Value =
        serde_json::from_str(json_str).map_err(|e| format!("invalid repository.json: {e}"))?;
    let format = value
        .get("format")
        .and_then(serde_json::Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "repository.json is missing 'format'".to_string())?
        .to_string();
    let storage_fingerprint = value
        .get("storage_fingerprint")
        .and_then(serde_json::Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "repository.json is missing 'storage_fingerprint'".to_string())?
        .to_string();
    Ok(WodenbaseRepoInfo {
        format,
        storage_fingerprint,
    })
}

/// Validate and normalize a WodenBase native restore location against `bucket`.
/// Accepts `s3://<bucket>/<key>` or a bare object key matching
/// [`is_wodenbase_bundle_location`].
pub fn validate_wodenbase_restore_location(location: &str, bucket: &str) -> Result<String, String> {
    if location.is_empty() || location.chars().any(|c| c.is_control()) {
        return Err("the backup location is empty or contains control characters".to_string());
    }
    let key = match location.strip_prefix("s3://") {
        Some(rest) => rest
            .strip_prefix(bucket)
            .and_then(|rest| rest.strip_prefix('/'))
            .ok_or_else(|| {
                format!("the backup '{location}' is not in the S3 source's bucket '{bucket}'")
            })?,
        None => location,
    };
    if key.is_empty() || key.starts_with('/') || key.split('/').any(|p| p == "..") {
        return Err(format!("'{location}' is not a valid WodenBase backup object key"));
    }
    if !is_wodenbase_bundle_location(key) {
        return Err(format!(
            "WodenBase native restore requires a WodenBase bundle object ('{BUNDLE_FILE_SUFFIX}' or '*.wodenbase.bundle.gz'; got '{location}')"
        ));
    }
    Ok(key.to_string())
}

/// Fail-closed check before stopping the target container:
/// - If the backup recorded `rest_master_key_fingerprint`, the target's
///   `rest_encrypt_key` fingerprint must match verbatim.
/// - If the target has `enable_rest || enable_mcp`, the backup must record a
///   matching `rest_master_key_fingerprint` (Wave 3A Probe 5A confirmed a
///   mismatched key prevents startup with `API key master key unavailable`).
pub fn check_rest_master_key_compatibility(
    target_rest_or_mcp_enabled: bool,
    target_key_fingerprint: Option<&str>,
    backup_key_fingerprint: Option<&str>,
) -> Result<(), String> {
    match (backup_key_fingerprint, target_key_fingerprint) {
        (Some(backup_fp), Some(target_fp)) if backup_fp == target_fp => Ok(()),
        (Some(_), Some(_)) => Err(
            "Backup REST master encryption key fingerprint does not match the target service's rest_encrypt_key; refusing restore before stopping the running container"
                .to_string(),
        ),
        (Some(_), None) => Err(
            "Backup records a REST master encryption key fingerprint, but target service has no rest_encrypt_key; refusing restore"
                .to_string(),
        ),
        (None, _) if target_rest_or_mcp_enabled => Err(
            "Target WodenBase service has REST/MCP enabled, but backup metadata lacks rest_master_key_fingerprint; refusing restore before stopping the running container"
                .to_string(),
        ),
        (None, _) => Ok(()),
    }
}

/// Match ONLY explicit MySQL authentication denial (`ERROR 1045` / SQLSTATE
/// `28000` / `Access denied for user`). Never matches TLS, network, timeout,
/// or lock errors.
pub fn is_mysql_access_denied_1045(err_msg: &str) -> bool {
    let lower = err_msg.to_ascii_lowercase();
    lower.contains("error 1045")
        || lower.contains("(28000)")
        || lower.contains("access denied for user")
}

/// Generate a fresh 32-char URL-safe root password strictly different from
/// `old_password` (offline `reset-root-password` exits with code 2 if equal).
pub fn generate_distinct_root_password(old_password: &str) -> String {
    use rand::RngExt;
    const CHARSET: &[u8] =
        b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-";
    let mut rng = rand::rng();
    loop {
        let candidate: String = (0..32)
            .map(|_| CHARSET[rng.random_range(0..CHARSET.len())] as char)
            .collect();
        if candidate != old_password {
            return candidate;
        }
    }
}

pub struct WodenbaseDump<'a> {
    pub service_id: i32,
    pub service_name: &'a str,
    pub container_name: &'a str,
    pub data_volume: &'a str,
    pub backup_volume: &'a str,
    pub image: &'a str,
    pub root_password: &'a str,
    pub rest_encrypt_key: &'a str,
    pub use_ssl: bool,
    pub s3_client: S3Client,
    pub bucket: &'a str,
    pub key: &'a str,
}

#[derive(Debug, Clone)]
pub struct WodenbaseBackupArtifact {
    pub size_bytes: u64,
    pub sha256: String,
    pub base_id: String,
    pub repository_format: String,
    pub storage_fingerprint: String,
    pub rest_master_key_fingerprint: String,
}

pub struct WodenbaseRestore<'a> {
    pub service_id: i32,
    pub service_name: &'a str,
    pub container_name: &'a str,
    pub data_volume: &'a str,
    pub backup_volume: &'a str,
    pub image: &'a str,
    pub s3_client: &'a S3Client,
    pub bucket: &'a str,
    pub key: &'a str,
    pub database: &'a str,
    pub username: &'a str,
    pub password: &'a str,
    pub root_password: &'a str,
    pub rest_encrypt_key: &'a str,
    pub enable_rest: bool,
    pub enable_mcp: bool,
    pub use_ssl: bool,
    pub cancel: &'a CancellationToken,
    pub gate: Option<&'a dyn webcasa_providers_core::externalsvc::RestoreGate>,
}

#[derive(Debug, Clone)]
pub struct WodenbaseRestoreOutcome {
    pub base_id: String,
    pub rotated_root_password: Option<String>,
    pub rest_api_key: Option<String>,
    pub mcp_api_key: Option<String>,
    /// Preserved on-volume original data archive (`.restore-orig-<op_id>`).
    /// Callers must call [`cleanup_restore_orig`] only after persisting any
    /// rotated credentials and syncing container env, or call
    /// [`rollback_restore_orig`] if post-restore persistence fails.
    pub orig_dir: String,
}

struct HelperGuard<'a> {
    docker: &'a Docker,
    name: String,
    active: bool,
}

impl<'a> HelperGuard<'a> {
    async fn remove_now(&mut self) {
        if !self.active {
            return;
        }
        self.active = false;
        let _ = self
            .docker
            .remove_container(
                &self.name,
                Some(
                    RemoveContainerOptionsBuilder::default()
                        .force(true)
                        .v(false)
                        .build(),
                ),
            )
            .await;
    }
}

impl Drop for HelperGuard<'_> {
    fn drop(&mut self) {
        if !self.active {
            return;
        }
        let docker = self.docker.clone();
        let name = self.name.clone();
        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            handle.spawn(async move {
                let _ = docker
                    .remove_container(
                        &name,
                        Some(
                            RemoveContainerOptionsBuilder::default()
                                .force(true)
                                .v(false)
                                .build(),
                        ),
                    )
                    .await;
            });
        }
    }
}

async fn create_helper_container<'a>(
    docker: &'a Docker,
    service_id: i32,
    image: &str,
    data_volume: &str,
    backup_volume: &str,
    purpose: &str,
) -> Result<HelperGuard<'a>, WodenbaseNodeError> {
    let name = format!(
        "wodenbase-helper-{service_id}-{purpose}-{}",
        uuid::Uuid::new_v4().simple()
    );
    let body = ContainerCreateBody {
        image: Some(image.to_string()),
        user: Some(WODENBASE_UID_GID.to_string()),
        entrypoint: Some(vec!["sh".to_string()]),
        cmd: Some(vec!["-c".to_string(), "sleep 3600".to_string()]),
        network_disabled: Some(true),
        host_config: Some(HostConfig {
            mounts: Some(vec![
                Mount {
                    target: Some(WODENBASE_DATA_MOUNT_TARGET.to_string()),
                    source: Some(data_volume.to_string()),
                    typ: Some(MountType::VOLUME),
                    ..Default::default()
                },
                Mount {
                    target: Some(WODENBASE_BACKUP_MOUNT_TARGET.to_string()),
                    source: Some(backup_volume.to_string()),
                    typ: Some(MountType::VOLUME),
                    ..Default::default()
                },
            ]),
            security_opt: Some(vec!["no-new-privileges:true".to_string()]),
            ..Default::default()
        }),
        ..Default::default()
    };
    let opts = CreateContainerOptionsBuilder::default().name(&name).build();
    docker
        .create_container(Some(opts), body)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "create_helper",
            reason: format!("failed creating helper container '{name}': {e}"),
        })?;
    let guard = HelperGuard {
        docker,
        name: name.clone(),
        active: true,
    };
    docker
        .start_container(&name, None::<StartContainerOptions>)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "start_helper",
            reason: format!("failed starting helper container '{name}': {e}"),
        })?;
    Ok(guard)
}

async fn exec_capture(
    docker: &Docker,
    service_id: i32,
    container: &str,
    step: &'static str,
    cmd: Vec<&str>,
    stdin_payload: Option<&[u8]>,
) -> Result<(i64, String, String), WodenbaseNodeError> {
    let exec = docker
        .create_exec(
            container,
            CreateExecOptions {
                attach_stdin: Some(stdin_payload.is_some()),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                cmd: Some(cmd),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step,
            reason: format!("failed creating exec in '{container}': {e}"),
        })?;
    let StartExecResults::Attached {
        mut output,
        mut input,
    } = docker
        .start_exec(&exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step,
            reason: format!("failed starting exec in '{container}': {e}"),
        })?
    else {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step,
            reason: format!("exec in '{container}' did not attach streams"),
        });
    };
    if let Some(payload) = stdin_payload {
        input
            .write_all(payload)
            .await
            .map_err(|e| WodenbaseNodeError::Failed {
                service_id,
                step,
                reason: format!("failed writing stdin to '{container}': {e}"),
            })?;
        let _ = input.shutdown().await;
    }
    drop(input);

    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    while let Some(chunk) = output.next().await {
        match chunk {
            Ok(LogOutput::StdOut { message }) => {
                if stdout.len() < MAX_CAPTURE_BYTES {
                    let take = message.len().min(MAX_CAPTURE_BYTES - stdout.len());
                    stdout.extend_from_slice(&message[..take]);
                }
            }
            Ok(LogOutput::StdErr { message }) => {
                if stderr.len() < MAX_CAPTURE_BYTES {
                    let take = message.len().min(MAX_CAPTURE_BYTES - stderr.len());
                    stderr.extend_from_slice(&message[..take]);
                }
            }
            Ok(_) => {}
            Err(e) => {
                return Err(WodenbaseNodeError::Failed {
                    service_id,
                    step,
                    reason: format!("error reading exec stream in '{container}': {e}"),
                });
            }
        }
    }
    let inspect = docker
        .inspect_exec(&exec.id)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step,
            reason: format!("failed inspecting exec in '{container}': {e}"),
        })?;
    Ok((
        inspect.exit_code.unwrap_or(-1),
        String::from_utf8_lossy(&stdout).into_owned(),
        String::from_utf8_lossy(&stderr).into_owned(),
    ))
}

fn parse_df_avail_bytes(stdout: &str) -> Option<u64> {
    stdout
        .lines()
        .nth(1)
        .and_then(|line| line.split_whitespace().nth(3))
        .and_then(|v| v.parse::<u64>().ok())
}

async fn query_volume_free_bytes(
    docker: &Docker,
    service_id: i32,
    container: &str,
    mount_path: &str,
    step: &'static str,
) -> Result<u64, WodenbaseNodeError> {
    let (code, stdout, stderr) = exec_capture(
        docker,
        service_id,
        container,
        step,
        vec!["df", "-B1", "-P", mount_path],
        None,
    )
    .await?;
    if code != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step,
            reason: format!("df failed for {mount_path} (exit {code}): {}", stderr.trim()),
        });
    }
    parse_df_avail_bytes(&stdout).ok_or_else(|| WodenbaseNodeError::Failed {
        service_id,
        step,
        reason: format!("could not parse available bytes from df output for {mount_path}"),
    })
}

/// Compute a safe decompressed bundle ceiling from S3 `Content-Length` and
/// available space on both the spool volume (holds bundle + imported repo) and
/// the data volume, leaving at least [`MIN_VOLUME_FREE_MARGIN_BYTES`] free on
/// each.
pub(crate) fn compute_restore_bundle_limit(
    content_length: Option<u64>,
    spool_free_bytes: u64,
    data_free_bytes: u64,
) -> Result<u64, String> {
    if spool_free_bytes <= MIN_VOLUME_FREE_MARGIN_BYTES {
        return Err(format!(
            "insufficient free space in {WODENBASE_BACKUP_MOUNT_TARGET}: {spool_free_bytes} bytes available, need more than {MIN_VOLUME_FREE_MARGIN_BYTES} bytes safety margin"
        ));
    }
    if data_free_bytes <= MIN_VOLUME_FREE_MARGIN_BYTES {
        return Err(format!(
            "insufficient free space in {WODENBASE_DATA_MOUNT_TARGET}: {data_free_bytes} bytes available, need more than {MIN_VOLUME_FREE_MARGIN_BYTES} bytes safety margin"
        ));
    }
    // Spool holds both the decompressed bundle and the imported repository (~2x).
    let spool_cap = (spool_free_bytes - MIN_VOLUME_FREE_MARGIN_BYTES) / 2;
    let data_cap = data_free_bytes - MIN_VOLUME_FREE_MARGIN_BYTES;
    if spool_cap == 0 || data_cap == 0 {
        return Err("insufficient free space to safely stage restore bundle".to_string());
    }
    let limit = MAX_RESTORE_BUNDLE_BYTES.min(spool_cap).min(data_cap);
    if let Some(compressed_bytes) = content_length {
        if compressed_bytes > limit {
            return Err(format!(
                "backup object ({compressed_bytes} bytes compressed) exceeds safe volume restore limit ({limit} bytes; spool free={spool_free_bytes}, data free={data_free_bytes})"
            ));
        }
    }
    Ok(limit)
}

fn verify_bundle_sha256(expected: Option<&str>, actual: &str) -> Result<(), String> {
    let Some(expected) = expected.map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(());
    };
    if !expected.eq_ignore_ascii_case(actual) {
        return Err(format!(
            "decompressed bundle SHA-256 mismatch: expected '{expected}', got '{actual}'"
        ));
    }
    Ok(())
}

async fn check_spool_free_space(
    docker: &Docker,
    service_id: i32,
    container: &str,
) -> Result<(), WodenbaseNodeError> {
    let avail = query_volume_free_bytes(
        docker,
        service_id,
        container,
        WODENBASE_BACKUP_MOUNT_TARGET,
        "spool_space_check",
    )
    .await?;
    if avail < MIN_BACKUP_SPOOL_FREE_BYTES {
        return Err(WodenbaseNodeError::Refused {
            service_id,
            reason: format!(
                "insufficient free space in {WODENBASE_BACKUP_MOUNT_TARGET}: {avail} bytes available, need at least {MIN_BACKUP_SPOOL_FREE_BYTES} bytes"
            ),
        });
    }
    Ok(())
}

async fn cleanup_spool_dir(docker: &Docker, service_id: i32, container: &str, dir: &str) {
    let _ = exec_capture(
        docker,
        service_id,
        container,
        "cleanup_spool",
        vec!["rm", "-rf", "--", dir],
        None,
    )
    .await;
}

enum PipeChunk {
    StdOut(Bytes),
    StdErr(Bytes),
}

trait GzipChunkSink {
    fn write_chunk(
        &mut self,
        chunk: Bytes,
    ) -> futures::future::BoxFuture<'_, Result<(), WodenbaseNodeError>>;
}

struct MultipartUploadSink<'a> {
    service_id: i32,
    upload: &'a mut MultipartUpload,
}

impl GzipChunkSink for MultipartUploadSink<'_> {
    fn write_chunk(
        &mut self,
        chunk: Bytes,
    ) -> futures::future::BoxFuture<'_, Result<(), WodenbaseNodeError>> {
        let service_id = self.service_id;
        Box::pin(async move {
            self.upload
                .write(&chunk)
                .await
                .map_err(|e| WodenbaseNodeError::Failed {
                    service_id,
                    step: "s3_upload_part",
                    reason: e.to_string(),
                })
        })
    }
}

/// Three-stage deadlock-free streaming gzip + SHA-256 pipeline:
/// 1. `reader_task` drains the source stream into bounded `raw_tx`.
/// 2. `enc_task` (blocking) hashes and gzips `raw_rx` into bounded `gz_tx`.
/// 3. The caller task ONLY drains `gz_rx` into `sink` (never sends to `raw_tx`).
///
/// On any error or cancellation, `cancelled_flag` is raised, `pipeline_cancel`
/// interrupts `reader_task`, `gz_rx` is dropped to unblock `enc_task`, and both
/// background tasks are awaited before returning.
async fn stream_gzip_pipe<S, Sink>(
    service_id: i32,
    mut source: S,
    cancel: &CancellationToken,
    sink: &mut Sink,
) -> Result<(String, Vec<u8>), WodenbaseNodeError>
where
    S: Stream<Item = Result<PipeChunk, String>> + Send + Unpin + 'static,
    Sink: GzipChunkSink,
{
    let (raw_tx, mut raw_rx) = mpsc::channel::<Bytes>(STREAM_CHANNEL_CAPACITY);
    let (gz_tx, mut gz_rx) = mpsc::channel::<Result<Bytes, String>>(STREAM_CHANNEL_CAPACITY);
    let cancelled_flag = Arc::new(AtomicBool::new(false));
    let pipeline_cancel = cancel.child_token();

    let reader_cancel = pipeline_cancel.clone();
    let reader_flag = Arc::clone(&cancelled_flag);
    let reader_task = tokio::spawn(async move {
        let mut stderr = Vec::new();
        loop {
            let item = tokio::select! {
                _ = reader_cancel.cancelled() => {
                    reader_flag.store(true, Ordering::Release);
                    return Err(WodenbaseNodeError::Cancelled { service_id });
                }
                next = source.next() => next,
            };
            match item {
                Some(Ok(PipeChunk::StdOut(bytes))) => {
                    let sent = tokio::select! {
                        _ = reader_cancel.cancelled() => {
                            reader_flag.store(true, Ordering::Release);
                            return Err(WodenbaseNodeError::Cancelled { service_id });
                        }
                        res = raw_tx.send(bytes) => res,
                    };
                    if sent.is_err() {
                        if reader_flag.load(Ordering::Acquire) {
                            return Err(WodenbaseNodeError::Cancelled { service_id });
                        }
                        return Err(WodenbaseNodeError::Failed {
                            service_id,
                            step: "gzip_encode",
                            reason: "gzip encoder stopped early".to_string(),
                        });
                    }
                }
                Some(Ok(PipeChunk::StdErr(message))) => {
                    if stderr.len() < MAX_CAPTURE_BYTES {
                        let take = message.len().min(MAX_CAPTURE_BYTES - stderr.len());
                        stderr.extend_from_slice(&message[..take]);
                    }
                }
                Some(Err(reason)) => {
                    return Err(WodenbaseNodeError::Failed {
                        service_id,
                        step: "stream_export",
                        reason,
                    });
                }
                None => break,
            }
        }
        drop(raw_tx);
        Ok(stderr)
    });

    let flag_for_enc = Arc::clone(&cancelled_flag);
    let enc_task = tokio::task::spawn_blocking(move || -> Result<String, String> {
        let mut hasher = Sha256::new();
        let mut writer = ChannelWriter {
            tx: gz_tx,
            buf: Vec::with_capacity(STREAM_CHUNK_BYTES),
            cancelled: flag_for_enc,
        };
        let mut encoder = GzEncoder::new(&mut writer, Compression::default());
        while let Some(chunk) = raw_rx.blocking_recv() {
            hasher.update(&chunk);
            encoder
                .write_all(&chunk)
                .map_err(|e| format!("gzip compression failed: {e}"))?;
        }
        let writer = encoder
            .finish()
            .map_err(|e| format!("gzip finalization failed: {e}"))?;
        writer.flush_final()?;
        Ok(hex::encode(hasher.finalize()))
    });

    let pump_res: Result<(), WodenbaseNodeError> = async {
        loop {
            let gz_item = tokio::select! {
                _ = pipeline_cancel.cancelled() => {
                    return Err(WodenbaseNodeError::Cancelled { service_id });
                }
                item = gz_rx.recv() => item,
            };
            let Some(gz_chunk) = gz_item else {
                break;
            };
            let chunk = gz_chunk.map_err(|reason| WodenbaseNodeError::Failed {
                service_id,
                step: "gzip_encode",
                reason,
            })?;
            sink.write_chunk(chunk).await?;
        }
        Ok(())
    }
    .await;

    if let Err(err) = pump_res {
        cancelled_flag.store(true, Ordering::Release);
        pipeline_cancel.cancel();
        drop(gz_rx);
        let _ = reader_task.await;
        let _ = enc_task.await;
        return Err(err);
    }

    drop(gz_rx);
    let reader_res = reader_task.await.map_err(|e| WodenbaseNodeError::Failed {
        service_id,
        step: "stream_export",
        reason: format!("reader join failed: {e}"),
    })?;
    let enc_res = enc_task.await.map_err(|e| WodenbaseNodeError::Failed {
        service_id,
        step: "gzip_encode",
        reason: format!("encoder join failed: {e}"),
    })?;

    let stderr = reader_res?;
    let sha256 = enc_res.map_err(|reason| WodenbaseNodeError::Failed {
        service_id,
        step: "gzip_encode",
        reason,
    })?;
    Ok((sha256, stderr))
}

/// Stream `file_path` out of `container`, gzip-compress while computing SHA-256
/// in constant memory, and upload to S3 via multipart upload.
async fn stream_gzip_upload_from_container(
    docker: &Docker,
    service_id: i32,
    container: &str,
    file_path: &str,
    s3_client: S3Client,
    bucket: &str,
    key: &str,
    cancel: &CancellationToken,
) -> Result<(u64, String), WodenbaseNodeError> {
    let exec = docker
        .create_exec(
            container,
            CreateExecOptions {
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                cmd: Some(vec!["cat", "--", file_path]),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_export",
            reason: format!("failed creating cat exec: {e}"),
        })?;

    let StartExecResults::Attached { output, .. } = docker
        .start_exec(&exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_export",
            reason: format!("failed starting cat exec: {e}"),
        })?
    else {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step: "stream_export",
            reason: "cat exec did not attach streams".to_string(),
        });
    };

    let mut upload =
        MultipartUpload::start_in(s3_client, bucket, key, "wodenbase", "application/gzip")
            .await
            .map_err(|e| WodenbaseNodeError::Failed {
                service_id,
                step: "s3_upload_start",
                reason: e.to_string(),
            })?;

    let mapped_stream = output.filter_map(|item| async move {
        match item {
            Ok(LogOutput::StdOut { message }) => Some(Ok(PipeChunk::StdOut(message))),
            Ok(LogOutput::StdErr { message }) => Some(Ok(PipeChunk::StdErr(message))),
            Ok(_) => None,
            Err(e) => Some(Err(format!("error reading bundle stream: {e}"))),
        }
    });
    let mapped_stream = Box::pin(mapped_stream);

    let mut sink = MultipartUploadSink {
        service_id,
        upload: &mut upload,
    };
    let (sha256, stderr) = match stream_gzip_pipe(service_id, mapped_stream, cancel, &mut sink).await
    {
        Ok(res) => res,
        Err(err) => {
            upload.abort().await;
            return Err(err);
        }
    };

    let inspect = match docker.inspect_exec(&exec.id).await {
        Ok(info) => info,
        Err(e) => {
            upload.abort().await;
            return Err(WodenbaseNodeError::Failed {
                service_id,
                step: "stream_export",
                reason: format!("failed inspecting cat exec: {e}"),
            });
        }
    };
    if inspect.exit_code.unwrap_or(-1) != 0 {
        upload.abort().await;
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step: "stream_export",
            reason: format!(
                "reading exported bundle failed (exit {:?}): {}",
                inspect.exit_code,
                String::from_utf8_lossy(&stderr).trim()
            ),
        });
    }

    let uploaded_bytes = match upload.finish().await {
        Ok(total) => total,
        Err(e) => {
            return Err(WodenbaseNodeError::Failed {
                service_id,
                step: "s3_upload_finish",
                reason: e.to_string(),
            });
        }
    };
    Ok((uploaded_bytes, sha256))
}

struct ChannelWriter {
    tx: mpsc::Sender<Result<Bytes, String>>,
    buf: Vec<u8>,
    cancelled: Arc<AtomicBool>,
}

impl ChannelWriter {
    fn flush_final(&mut self) -> Result<(), String> {
        if !self.buf.is_empty() {
            let chunk = Bytes::from(std::mem::take(&mut self.buf));
            self.tx
                .blocking_send(Ok(chunk))
                .map_err(|_| "upload receiver closed".to_string())?;
        }
        Ok(())
    }
}

impl Write for ChannelWriter {
    fn write(&mut self, data: &[u8]) -> io::Result<usize> {
        if self.cancelled.load(Ordering::Acquire) {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "cancelled"));
        }
        self.buf.extend_from_slice(data);
        while self.buf.len() >= STREAM_CHUNK_BYTES {
            let chunk = Bytes::from(self.buf.drain(..STREAM_CHUNK_BYTES).collect::<Vec<u8>>());
            self.tx
                .blocking_send(Ok(chunk))
                .map_err(|_| io::Error::other("upload receiver closed"))?;
        }
        Ok(data.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        if !self.buf.is_empty() {
            let chunk = Bytes::from(std::mem::take(&mut self.buf));
            self.tx
                .blocking_send(Ok(chunk))
                .map_err(|_| io::Error::other("upload receiver closed"))?;
        }
        Ok(())
    }
}

/// Read an S3 metadata companion object with a hard byte ceiling (`max_bytes`).
pub async fn read_metadata_bounded(
    s3_client: &S3Client,
    bucket: &str,
    key: &str,
    max_bytes: usize,
) -> Result<serde_json::Value, String> {
    let resp = s3_client
        .get_object()
        .bucket(bucket)
        .key(key)
        .send()
        .await
        .map_err(|e| format!("failed reading backup metadata s3://{bucket}/{key}: {e}"))?;
    let mut body = resp.body;
    let mut buf = Vec::new();
    while let Some(chunk) = body
        .next()
        .await
        .transpose()
        .map_err(|e| format!("failed streaming backup metadata: {e}"))?
    {
        if buf.len().saturating_add(chunk.len()) > max_bytes {
            return Err(format!(
                "backup metadata exceeds maximum allowed size of {max_bytes} bytes"
            ));
        }
        buf.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&buf).map_err(|e| format!("invalid backup metadata JSON: {e}"))
}

/// Derive companion `metadata.json` key next to a backup artifact key.
fn metadata_key_for(object_key: &str) -> String {
    match object_key.rsplit_once('/') {
        Some((dir, _)) => format!("{dir}/metadata.json"),
        None => "metadata.json".to_string(),
    }
}

async fn poll_backup_job_completion(
    docker: &Docker,
    dump: &WodenbaseDump<'_>,
    job_id: &str,
    cancel: &CancellationToken,
) -> Result<String, WodenbaseNodeError> {
    let deadline = Instant::now() + BACKUP_JOB_TIMEOUT;
    let final_row = loop {
        if cancel.is_cancelled() {
            return Err(WodenbaseNodeError::Cancelled {
                service_id: dump.service_id,
            });
        }
        let (poll_code, poll_out, poll_err) = exec_wodenbase_root_sql(
            docker,
            dump.service_name,
            dump.container_name,
            dump.root_password,
            dump.use_ssl,
            true,
            "SHOW WB BACKUP JOBS;\n",
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id: dump.service_id,
            step: "poll_backup_job",
            reason: e.to_string(),
        })?;
        if poll_code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "poll_backup_job",
                reason: format!("SHOW WB BACKUP JOBS failed (exit {poll_code}): {}", poll_err.trim()),
            });
        }
        let row = parse_wb_backup_jobs_tsv(&poll_out, Some(job_id)).ok_or_else(|| {
            WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "poll_backup_job",
                reason: format!("backup job '{job_id}' disappeared from SHOW WB BACKUP JOBS"),
            }
        })?;
        match row.state.to_ascii_uppercase().as_str() {
            "COMPLETED" => break row,
            "FAILED" | "CANCELLED" => {
                return Err(WodenbaseNodeError::Failed {
                    service_id: dump.service_id,
                    step: "poll_backup_job",
                    reason: format!(
                        "backup job '{}' ended in state {}: {}",
                        row.job_id,
                        row.state,
                        row.error.unwrap_or_else(|| "no error detail".to_string())
                    ),
                });
            }
            _ => {
                if Instant::now() >= deadline {
                    return Err(WodenbaseNodeError::Failed {
                        service_id: dump.service_id,
                        step: "poll_backup_job",
                        reason: format!(
                            "backup job '{}' timed out in state '{}'",
                            row.job_id, row.state
                        ),
                    });
                }
                tokio::time::sleep(BACKUP_JOB_POLL_INTERVAL).await;
            }
        }
    };

    final_row
        .base_id
        .ok_or_else(|| WodenbaseNodeError::Failed {
            service_id: dump.service_id,
            step: "poll_backup_job",
            reason: format!(
                "completed backup job '{}' did not report a Base_ID",
                final_row.job_id
            ),
        })
}

/// Perform an online native WodenBase backup into S3 (`*.wodenbase.bundle.gz`).
pub async fn dump_backup(
    docker: &Docker,
    dump: &WodenbaseDump<'_>,
    cancel: &CancellationToken,
) -> Result<WodenbaseBackupArtifact, WodenbaseNodeError> {
    let lock = service_lock(dump.service_id).await;
    let _guard = lock.lock().await;

    let mut helper = create_helper_container(
        docker,
        dump.service_id,
        dump.image,
        dump.data_volume,
        dump.backup_volume,
        "bak",
    )
    .await?;

    let job_dir = format!(
        "{WODENBASE_BACKUP_MOUNT_TARGET}/job-{}",
        uuid::Uuid::new_v4().simple()
    );
    let repo_dir = format!("{job_dir}/repo");
    let bundle_path = format!("{job_dir}/backup.bundle");

    let result = async {
        check_spool_free_space(docker, dump.service_id, &helper.name).await?;

        // Create 0700 isolated job dir and confirm it is not a symlink.
        let (code, _, stderr) = exec_capture(
            docker,
            dump.service_id,
            &helper.name,
            "mkdir_spool",
            vec![
                "sh",
                "-c",
                "mkdir -m 0700 -- \"$1\" && test ! -L \"$1\" && test -d \"$1\"",
                "--",
                &job_dir,
            ],
            None,
        )
        .await?;
        if code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "mkdir_spool",
                reason: format!("failed creating spool dir (exit {code}): {}", stderr.trim()),
            });
        }

        let sql = format!("BACKUP DATABASE TO 'file://{repo_dir}';\n");
        let (code, stdout, stderr) = exec_wodenbase_root_sql(
            docker,
            dump.service_name,
            dump.container_name,
            dump.root_password,
            dump.use_ssl,
            true,
            &sql,
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id: dump.service_id,
            step: "backup_sql",
            reason: e.to_string(),
        })?;
        if code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "backup_sql",
                reason: format!("BACKUP DATABASE failed (exit {code}): {}", stderr.trim()),
            });
        }
        let initial = parse_wb_backup_jobs_tsv(&stdout, None).ok_or_else(|| {
            WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "backup_sql",
                reason: "could not parse Job_ID/State from BACKUP DATABASE output".to_string(),
            }
        })?;

        let base_id = poll_backup_job_completion(docker, dump, &initial.job_id, cancel).await?;

        let (v_code, _, v_err) = exec_capture(
            docker,
            dump.service_id,
            &helper.name,
            "verify_repo",
            vec!["wodenbase-backup", "verify", "--repository", &repo_dir],
            None,
        )
        .await?;
        if v_code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "verify_repo",
                reason: format!("wodenbase-backup verify failed (exit {v_code}): {}", v_err.trim()),
            });
        }

        let repo_json_path = format!("{repo_dir}/repository.json");
        let (r_code, repo_json, r_err) = exec_capture(
            docker,
            dump.service_id,
            &helper.name,
            "read_repo_json",
            vec!["cat", "--", &repo_json_path],
            None,
        )
        .await?;
        if r_code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "read_repo_json",
                reason: format!("reading repository.json failed (exit {r_code}): {}", r_err.trim()),
            });
        }
        let repo_info = parse_repository_metadata(&repo_json).map_err(|reason| {
            WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "read_repo_json",
                reason,
            }
        })?;

        let (e_code, _, e_err) = exec_capture(
            docker,
            dump.service_id,
            &helper.name,
            "export_bundle",
            vec![
                "wodenbase-backup",
                "export",
                "--repository",
                &repo_dir,
                "--base",
                &base_id,
                "--output",
                &bundle_path,
            ],
            None,
        )
        .await?;
        if e_code != 0 {
            return Err(WodenbaseNodeError::Failed {
                service_id: dump.service_id,
                step: "export_bundle",
                reason: format!("wodenbase-backup export failed (exit {e_code}): {}", e_err.trim()),
            });
        }

        let (size_bytes, sha256) = stream_gzip_upload_from_container(
            docker,
            dump.service_id,
            &helper.name,
            &bundle_path,
            dump.s3_client.clone(),
            dump.bucket,
            dump.key,
            cancel,
        )
        .await?;

        Ok(WodenbaseBackupArtifact {
            size_bytes,
            sha256,
            base_id,
            repository_format: repo_info.format,
            storage_fingerprint: repo_info.storage_fingerprint,
            rest_master_key_fingerprint: rest_encrypt_key_fingerprint(dump.rest_encrypt_key),
        })
    }
    .await;

    cleanup_spool_dir(docker, dump.service_id, &helper.name, &job_dir).await;
    helper.remove_now().await;
    result
}

struct ChannelBufReader {
    rx: mpsc::Receiver<Result<Bytes, String>>,
    current: Bytes,
    pos: usize,
    eof: bool,
    cancelled: Arc<AtomicBool>,
}

impl Read for ChannelBufReader {
    fn read(&mut self, dst: &mut [u8]) -> io::Result<usize> {
        let src = self.fill_buf()?;
        if src.is_empty() {
            return Ok(0);
        }
        let n = dst.len().min(src.len());
        dst[..n].copy_from_slice(&src[..n]);
        self.consume(n);
        Ok(n)
    }
}

impl BufRead for ChannelBufReader {
    fn fill_buf(&mut self) -> io::Result<&[u8]> {
        while self.pos >= self.current.len() {
            if self.cancelled.load(Ordering::Acquire) {
                return Err(io::Error::new(io::ErrorKind::Interrupted, "cancelled"));
            }
            if self.eof {
                return Ok(&[]);
            }
            match self.rx.blocking_recv() {
                Some(Ok(chunk)) => {
                    self.current = chunk;
                    self.pos = 0;
                }
                Some(Err(reason)) => {
                    self.eof = true;
                    return Err(io::Error::other(reason));
                }
                None => {
                    self.eof = true;
                    return Ok(&[]);
                }
            }
        }
        Ok(&self.current[self.pos..])
    }

    fn consume(&mut self, amt: usize) {
        self.pos = (self.pos + amt).min(self.current.len());
    }
}

async fn stream_gunzip_s3_into_helper(
    docker: &Docker,
    service_id: i32,
    helper_container: &str,
    s3_client: &S3Client,
    bucket: &str,
    object_key: &str,
    dest_path: &str,
    spool_free_bytes: u64,
    data_free_bytes: u64,
    cancel: &CancellationToken,
) -> Result<(u64, String), WodenbaseNodeError> {
    let get_resp = s3_client
        .get_object()
        .bucket(bucket)
        .key(object_key)
        .send()
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "s3_download",
            reason: format!("failed downloading s3://{bucket}/{object_key}: {e}"),
        })?;
    let content_length = get_resp
        .content_length()
        .and_then(|v| u64::try_from(v).ok());
    let max_bundle_bytes =
        compute_restore_bundle_limit(content_length, spool_free_bytes, data_free_bytes).map_err(
            |reason| WodenbaseNodeError::Refused {
                service_id,
                reason,
            },
        )?;
    let mut body = get_resp.body;

    let exec = docker
        .create_exec(
            helper_container,
            CreateExecOptions {
                attach_stdin: Some(true),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                cmd: Some(vec![
                    "sh",
                    "-c",
                    "umask 077 && cat > \"$1\"",
                    "--",
                    dest_path,
                ]),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: format!("failed creating stdin exec: {e}"),
        })?;
    let StartExecResults::Attached {
        mut output,
        mut input,
    } = docker
        .start_exec(&exec.id, None::<StartExecOptions>)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: format!("failed starting stdin exec: {e}"),
        })?
    else {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: "stdin exec did not attach streams".to_string(),
        });
    };

    let (gz_tx, gz_rx) = mpsc::channel::<Result<Bytes, String>>(STREAM_CHANNEL_CAPACITY);
    let (raw_tx, mut raw_rx) = mpsc::channel::<Result<Bytes, String>>(STREAM_CHANNEL_CAPACITY);
    let cancelled_flag = Arc::new(AtomicBool::new(false));
    let dec_flag = Arc::clone(&cancelled_flag);

    let dec_task = tokio::task::spawn_blocking(move || -> Result<(u64, String), String> {
        let reader = ChannelBufReader {
            rx: gz_rx,
            current: Bytes::new(),
            pos: 0,
            eof: false,
            cancelled: dec_flag.clone(),
        };
        let mut decoder = MultiGzDecoder::new(reader);
        let mut hasher = Sha256::new();
        let mut buf = vec![0u8; STREAM_CHUNK_BYTES];
        let mut total = 0u64;
        loop {
            if dec_flag.load(Ordering::Acquire) {
                return Err("cancelled".to_string());
            }
            let n = decoder
                .read(&mut buf)
                .map_err(|e| format!("corrupt or truncated gzip backup stream: {e}"))?;
            if n == 0 {
                break;
            }
            total = total.saturating_add(n as u64);
            if total > max_bundle_bytes {
                return Err(format!(
                    "decompressed WodenBase bundle exceeded safe ceiling of {max_bundle_bytes} bytes"
                ));
            }
            hasher.update(&buf[..n]);
            raw_tx
                .blocking_send(Ok(Bytes::copy_from_slice(&buf[..n])))
                .map_err(|_| "restore stdin writer closed".to_string())?;
        }
        if total == 0 {
            return Err("decompressed WodenBase bundle is empty".to_string());
        }
        Ok((total, hex::encode(hasher.finalize())))
    });

    let write_task = tokio::spawn(async move {
        while let Some(item) = raw_rx.recv().await {
            let chunk = item?;
            input
                .write_all(&chunk)
                .await
                .map_err(|e| format!("failed writing bundle bytes to helper: {e}"))?;
        }
        let _ = input.shutdown().await;
        Ok::<(), String>(())
    });

    let mut download_err: Option<WodenbaseNodeError> = None;
    loop {
        let next = tokio::select! {
            _ = cancel.cancelled() => {
                cancelled_flag.store(true, Ordering::Release);
                download_err = Some(WodenbaseNodeError::Cancelled { service_id });
                break;
            }
            item = body.next() => item,
        };
        match next {
            Some(Ok(chunk)) => {
                let sent = tokio::select! {
                    _ = cancel.cancelled() => {
                        cancelled_flag.store(true, Ordering::Release);
                        download_err = Some(WodenbaseNodeError::Cancelled { service_id });
                        break;
                    }
                    res = gz_tx.send(Ok(chunk)) => res,
                };
                if sent.is_err() {
                    break;
                }
            }
            Some(Err(e)) => {
                let _ = gz_tx.send(Err(format!("S3 read failed: {e}"))).await;
                download_err = Some(WodenbaseNodeError::Failed {
                    service_id,
                    step: "s3_download",
                    reason: e.to_string(),
                });
                break;
            }
            None => break,
        }
    }
    drop(gz_tx);

    let dec_res = dec_task
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "gunzip",
            reason: format!("decoder join failed: {e}"),
        })?;
    let write_res = write_task
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: format!("writer join failed: {e}"),
        })?;

    let mut stderr = Vec::new();
    while let Some(chunk) = output.next().await {
        if let Ok(LogOutput::StdErr { message }) = chunk {
            if stderr.len() < MAX_CAPTURE_BYTES {
                let take = message.len().min(MAX_CAPTURE_BYTES - stderr.len());
                stderr.extend_from_slice(&message[..take]);
            }
        }
    }

    if let Some(err) = download_err {
        return Err(err);
    }
    let (total, actual_sha256) = dec_res.map_err(|reason| WodenbaseNodeError::Failed {
        service_id,
        step: "gunzip",
        reason,
    })?;
    write_res.map_err(|reason| WodenbaseNodeError::Failed {
        service_id,
        step: "stream_restore_download",
        reason,
    })?;

    let inspect = docker
        .inspect_exec(&exec.id)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: format!("failed inspecting stdin exec: {e}"),
        })?;
    if inspect.exit_code.unwrap_or(-1) != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step: "stream_restore_download",
            reason: format!(
                "writing bundle failed (exit {:?}): {}",
                inspect.exit_code,
                String::from_utf8_lossy(&stderr).trim()
            ),
        });
    }
    Ok((total, actual_sha256))
}

const ARCHIVE_DATA_SCRIPT: &str = r#"
set -eu
DATA="$1"
ORIG="$2"
STAGING="$3"
mkdir -m 0700 -- "$ORIG"
moved=0
rollback_phase1() {
  if [ "$moved" -ne 0 ]; then
    for p in "$ORIG"/* "$ORIG"/.[!.]* "$ORIG"/..?*; do
      [ -e "$p" ] || [ -L "$p" ] || continue
      mv -- "$p" "$DATA/" || true
    done
  fi
  rmdir -- "$ORIG" 2>/dev/null || true
}
for p in "$DATA"/* "$DATA"/.[!.]* "$DATA"/..?*; do
  [ -e "$p" ] || [ -L "$p" ] || continue
  case "$p" in "$ORIG"|"$STAGING") continue ;; esac
  if ! mv -- "$p" "$ORIG/"; then
    rollback_phase1
    exit 1
  fi
  moved=1
done
"#;

const ROLLBACK_PHASE2_SCRIPT: &str = r#"
set -eu
DATA="$1"
STAGING="$2"
ORIG="$3"
rm -rf -- "$STAGING" || true
if [ -d "$ORIG" ]; then
  for p in "$ORIG"/* "$ORIG"/.[!.]* "$ORIG"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    mv -- "$p" "$DATA/"
  done
  rmdir -- "$ORIG" 2>/dev/null || true
fi
"#;

const PROMOTE_STAGING_SCRIPT: &str = r#"
set -eu
DATA="$1"
STAGING="$2"
ORIG="$3"
if [ ! -d "$ORIG" ]; then
  echo "original backup dir missing before promotion: $ORIG" >&2
  exit 2
fi
rollback_phase3() {
  for p in "$DATA"/* "$DATA"/.[!.]* "$DATA"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    case "$p" in "$ORIG"|"$STAGING") continue ;; esac
    rm -rf -- "$p" || true
  done
  rm -rf -- "$STAGING" || true
  for p in "$ORIG"/* "$ORIG"/.[!.]* "$ORIG"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    mv -- "$p" "$DATA/" || true
  done
  rmdir -- "$ORIG" 2>/dev/null || true
}
for p in "$STAGING"/* "$STAGING"/.[!.]* "$STAGING"/..?*; do
  [ -e "$p" ] || [ -L "$p" ] || continue
  if ! mv -- "$p" "$DATA/"; then
    rollback_phase3
    exit 1
  fi
done
rmdir -- "$STAGING" || true
"#;

const ROLLBACK_FROM_ORIG_SCRIPT: &str = r#"
set -eu
DATA="$1"
ORIG="$2"
if [ ! -d "$ORIG" ]; then
  echo "original backup dir missing: $ORIG" >&2
  exit 2
fi
has_entries=0
for p in "$ORIG"/* "$ORIG"/.[!.]* "$ORIG"/..?*; do
  if [ -e "$p" ] || [ -L "$p" ]; then
    has_entries=1
    break
  fi
done
if [ "$has_entries" -eq 0 ]; then
  echo "original backup dir is empty: $ORIG" >&2
  exit 3
fi
for p in "$DATA"/* "$DATA"/.[!.]* "$DATA"/..?*; do
  [ -e "$p" ] || [ -L "$p" ] || continue
  case "$p" in "$ORIG") continue ;; esac
  rm -rf -- "$p"
done
for p in "$ORIG"/* "$ORIG"/.[!.]* "$ORIG"/..?*; do
  [ -e "$p" ] || [ -L "$p" ] || continue
  mv -- "$p" "$DATA/"
done
rmdir -- "$ORIG"
"#;

fn validate_restore_orig_dir(orig_dir: &str) -> Result<(), String> {
    let prefix = format!("{WODENBASE_DATA_MOUNT_TARGET}/.restore-orig-");
    let Some(suffix) = orig_dir.strip_prefix(&prefix) else {
        return Err(format!(
            "refusing to operate on unexpected restore archive path '{orig_dir}'"
        ));
    };
    if suffix.is_empty() || suffix.contains('/') || suffix.contains("..") {
        return Err(format!(
            "refusing to operate on invalid restore archive path '{orig_dir}'"
        ));
    }
    Ok(())
}

async fn rollback_with_helper(
    docker: &Docker,
    service_id: i32,
    container_name: &str,
    helper_name: &str,
    orig_dir: &str,
) -> Result<(), WodenbaseNodeError> {
    validate_restore_orig_dir(orig_dir).map_err(|reason| WodenbaseNodeError::Refused {
        service_id,
        reason,
    })?;
    let _ = docker
        .stop_container(
            container_name,
            Some(StopContainerOptionsBuilder::default().t(15).build()),
        )
        .await;
    let (code, _, stderr) = exec_capture(
        docker,
        service_id,
        helper_name,
        "rollback_orig",
        vec![
            "sh",
            "-c",
            ROLLBACK_FROM_ORIG_SCRIPT,
            "--",
            WODENBASE_DATA_MOUNT_TARGET,
            orig_dir,
        ],
        None,
    )
    .await?;
    if code != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id,
            step: "rollback_orig",
            reason: format!(
                "restoring original data from '{orig_dir}' failed (exit {code}): {}",
                stderr.trim()
            ),
        });
    }
    docker
        .start_container(container_name, None::<StartContainerOptions>)
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id,
            step: "rollback_restart",
            reason: format!("original data restored, but failed restarting '{container_name}': {e}"),
        })?;
    Ok(())
}

/// Roll back a restored WodenBase data volume to the preserved `orig_dir`
/// archive and restart the original container.
pub async fn rollback_restore_orig(
    docker: &Docker,
    service_id: i32,
    container_name: &str,
    image: &str,
    data_volume: &str,
    backup_volume: &str,
    orig_dir: &str,
) -> Result<(), WodenbaseNodeError> {
    validate_restore_orig_dir(orig_dir).map_err(|reason| WodenbaseNodeError::Refused {
        service_id,
        reason,
    })?;
    let lock = service_lock(service_id).await;
    let _guard = lock.lock().await;
    let mut helper = create_helper_container(
        docker,
        service_id,
        image,
        data_volume,
        backup_volume,
        "rbk",
    )
    .await?;
    let res = rollback_with_helper(docker, service_id, container_name, &helper.name, orig_dir).await;
    helper.remove_now().await;
    res
}

/// Remove the preserved `orig_dir` archive after external commit (DB
/// persistence and any container env sync) has succeeded.
pub async fn cleanup_restore_orig(
    docker: &Docker,
    service_id: i32,
    image: &str,
    data_volume: &str,
    backup_volume: &str,
    orig_dir: &str,
) {
    if let Err(reason) = validate_restore_orig_dir(orig_dir) {
        warn!(service_id, %reason, "Skipping cleanup of unexpected restore archive path");
        return;
    }
    let lock = service_lock(service_id).await;
    let _guard = lock.lock().await;
    let mut helper = match create_helper_container(
        docker,
        service_id,
        image,
        data_volume,
        backup_volume,
        "cln",
    )
    .await
    {
        Ok(h) => h,
        Err(e) => {
            warn!(service_id, error = %e, orig_dir, "Failed creating helper to remove .restore-orig archive");
            return;
        }
    };
    if let Err(e) = exec_capture(
        docker,
        service_id,
        &helper.name,
        "cleanup_orig",
        vec!["rm", "-rf", "--", orig_dir],
        None,
    )
    .await
    {
        warn!(service_id, error = %e, orig_dir, "Failed removing .restore-orig archive");
    }
    helper.remove_now().await;
}

struct RestorePaths {
    restore_dir: String,
    bundle_path: String,
    imported_dir: String,
    staging_dir: String,
    orig_dir: String,
}

async fn prepare_and_verify_restore_spool(
    docker: &Docker,
    req: &WodenbaseRestore<'_>,
    helper_name: &str,
    object_key: &str,
    paths: &RestorePaths,
    expected_sha256: Option<&str>,
) -> Result<(), WodenbaseNodeError> {
    let spool_free = query_volume_free_bytes(
        docker,
        req.service_id,
        helper_name,
        WODENBASE_BACKUP_MOUNT_TARGET,
        "spool_space_check",
    )
    .await?;
    let data_free = query_volume_free_bytes(
        docker,
        req.service_id,
        helper_name,
        WODENBASE_DATA_MOUNT_TARGET,
        "data_space_check",
    )
    .await?;
    compute_restore_bundle_limit(None, spool_free, data_free).map_err(|reason| {
        WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason,
        }
    })?;

    let (mk_code, _, mk_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "mkdir_restore_spool",
        vec![
            "sh",
            "-c",
            "mkdir -m 0700 -- \"$1\" && test ! -L \"$1\" && test -d \"$1\"",
            "--",
            &paths.restore_dir,
        ],
        None,
    )
    .await?;
    if mk_code != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "mkdir_restore_spool",
            reason: format!("failed creating restore spool (exit {mk_code}): {}", mk_err.trim()),
        });
    }

    // Stream & gunzip from S3 directly into spool dir while server still runs,
    // verifying SHA-256 and dynamic volume free-space ceiling before stop.
    let (_bundle_bytes, actual_sha256) = stream_gunzip_s3_into_helper(
        docker,
        req.service_id,
        helper_name,
        req.s3_client,
        req.bucket,
        object_key,
        &paths.bundle_path,
        spool_free,
        data_free,
        req.cancel,
    )
    .await?;
    verify_bundle_sha256(expected_sha256, &actual_sha256).map_err(|reason| {
        WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason,
        }
    })?;

    if req.cancel.is_cancelled() {
        return Err(WodenbaseNodeError::Cancelled {
            service_id: req.service_id,
        });
    }

    let (imp_code, _, imp_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "import_bundle",
        vec![
            "wodenbase-backup",
            "import",
            "--repository",
            &paths.imported_dir,
            "--input",
            &paths.bundle_path,
        ],
        None,
    )
    .await?;
    if imp_code != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "import_bundle",
            reason: format!("wodenbase-backup import failed (exit {imp_code}): {}", imp_err.trim()),
        });
    }

    let (ver_code, _, ver_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "verify_imported",
        vec!["wodenbase-backup", "verify", "--repository", &paths.imported_dir],
        None,
    )
    .await?;
    if ver_code != 0 {
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "verify_imported",
            reason: format!("wodenbase-backup verify failed (exit {ver_code}): {}", ver_err.trim()),
        });
    }

    Ok(())
}

async fn execute_two_phase_volume_swap(
    docker: &Docker,
    req: &WodenbaseRestore<'_>,
    helper_name: &str,
    paths: &RestorePaths,
    base_id: &str,
) -> Result<(), WodenbaseNodeError> {
    // Stop the running server before touching its data volume.
    if let Err(e) = docker
        .stop_container(
            req.container_name,
            Some(StopContainerOptionsBuilder::default().t(15).build()),
        )
        .await
    {
        if !e.to_string().contains("304") && !e.to_string().contains("404") {
            return Err(WodenbaseNodeError::Failed {
                service_id: req.service_id,
                step: "stop_container",
                reason: format!("failed stopping '{}': {e}", req.container_name),
            });
        }
    }

    // Phase 1: archive existing data into .restore-orig-<op_id> FIRST so
    // WodenBase 1.1.3 allows restoring into /var/lib/wodenbase/.restore-staging-<op_id>
    // (it refuses with "restore target is inside a database directory" while
    // system/ is still present at the volume root). Never deletes $DATA.
    let (ph1_code, _, ph1_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "archive_orig",
        vec![
            "sh",
            "-c",
            ARCHIVE_DATA_SCRIPT,
            "--",
            WODENBASE_DATA_MOUNT_TARGET,
            &paths.orig_dir,
            &paths.staging_dir,
        ],
        None,
    )
    .await?;
    if ph1_code != 0 {
        let _ = docker
            .start_container(req.container_name, None::<StartContainerOptions>)
            .await;
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "archive_orig",
            reason: format!("archiving original data failed (exit {ph1_code}): {}", ph1_err.trim()),
        });
    }

    // Phase 2: same-volume zero-copy restore into .restore-staging-<op_id>.
    let (rst_code, _, rst_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "restore_staging",
        vec![
            "wodenbase-backup",
            "restore",
            "--repository",
            &paths.imported_dir,
            "--base",
            base_id,
            "--data-dir",
            &paths.staging_dir,
            "--writable",
        ],
        None,
    )
    .await?;
    if rst_code != 0 {
        let rb = exec_capture(
            docker,
            req.service_id,
            helper_name,
            "rollback_phase2",
            vec![
                "sh",
                "-c",
                ROLLBACK_PHASE2_SCRIPT,
                "--",
                WODENBASE_DATA_MOUNT_TARGET,
                &paths.staging_dir,
                &paths.orig_dir,
            ],
            None,
        )
        .await;
        let _ = docker
            .start_container(req.container_name, None::<StartContainerOptions>)
            .await;
        let rb_note = match rb {
            Ok((0, _, _)) => String::new(),
            Ok((c, _, se)) => format!("; rollback also failed (exit {c}): {}", se.trim()),
            Err(e) => format!("; rollback also failed: {e}"),
        };
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "restore_staging",
            reason: format!(
                "wodenbase-backup restore failed (exit {rst_code}): {}{rb_note}",
                rst_err.trim()
            ),
        });
    }

    // Phase 3: promote staged entries (including hidden lock files) into $DATA.
    let (ph3_code, _, ph3_err) = exec_capture(
        docker,
        req.service_id,
        helper_name,
        "promote_staging",
        vec![
            "sh",
            "-c",
            PROMOTE_STAGING_SCRIPT,
            "--",
            WODENBASE_DATA_MOUNT_TARGET,
            &paths.staging_dir,
            &paths.orig_dir,
        ],
        None,
    )
    .await?;
    if ph3_code != 0 {
        let _ = docker
            .start_container(req.container_name, None::<StartContainerOptions>)
            .await;
        return Err(WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "promote_staging",
            reason: format!("promoting restored staging dir failed (exit {ph3_code}): {}", ph3_err.trim()),
        });
    }

    Ok(())
}

async fn converge_restored_instance_or_rollback(
    docker: &Docker,
    req: &WodenbaseRestore<'_>,
    helper_name: &str,
    base_id: String,
    orig_dir: &str,
) -> Result<WodenbaseRestoreOutcome, WodenbaseNodeError> {
    // Every failure after Phase 3 rolls back $DATA from $ORIG and restarts
    // the original container while the helper is still alive.
    let post_swap_res: Result<WodenbaseRestoreOutcome, WodenbaseNodeError> = async {
        // Start once to rebuild system/admin-recovery.json and reserve file.
        docker
            .start_container(req.container_name, None::<StartContainerOptions>)
            .await
            .map_err(|e| WodenbaseNodeError::Failed {
                service_id: req.service_id,
                step: "start_restored",
                reason: format!("failed starting restored container '{}': {e}", req.container_name),
            })?;

        let mut active_root_pw = req.root_password.to_string();
        let mut rotated_root_password: Option<String> = None;

        match wait_for_wodenbase_sql(
            docker,
            req.service_name,
            req.container_name,
            &active_root_pw,
            req.use_ssl,
            POST_RESTORE_READY_TIMEOUT,
        )
        .await
        {
            Ok(()) => {}
            Err(err) if is_mysql_access_denied_1045(&err.to_string()) => {
                info!(
                    service_id = req.service_id,
                    "Restored WodenBase rejected stored root password with MySQL 1045; performing offline root password reset"
                );
                let _ = docker
                    .stop_container(
                        req.container_name,
                        Some(StopContainerOptionsBuilder::default().t(15).build()),
                    )
                    .await;
                let fresh_pw = generate_distinct_root_password(&active_root_pw);
                let stdin_bytes = format!("{fresh_pw}\n");
                let (rst_pw_code, _, rst_pw_err) = exec_capture(
                    docker,
                    req.service_id,
                    helper_name,
                    "reset_root_password",
                    vec![
                        "wodenbase",
                        "admin",
                        "reset-root-password",
                        "--data-dir",
                        WODENBASE_DATA_MOUNT_TARGET,
                        "--password-stdin",
                        "--yes",
                    ],
                    Some(stdin_bytes.as_bytes()),
                )
                .await?;
                if rst_pw_code != 0 {
                    let safe_err = rst_pw_err.replace(&fresh_pw, "[REDACTED]");
                    return Err(WodenbaseNodeError::Failed {
                        service_id: req.service_id,
                        step: "reset_root_password",
                        reason: format!(
                            "offline root password reset failed (exit {rst_pw_code}): {}",
                            safe_err.trim()
                        ),
                    });
                }
                docker
                    .start_container(req.container_name, None::<StartContainerOptions>)
                    .await
                    .map_err(|e| WodenbaseNodeError::Failed {
                        service_id: req.service_id,
                        step: "restart_after_reset",
                        reason: format!("failed restarting after root password reset: {e}"),
                    })?;
                wait_for_wodenbase_sql(
                    docker,
                    req.service_name,
                    req.container_name,
                    &fresh_pw,
                    req.use_ssl,
                    POST_RESTORE_READY_TIMEOUT,
                )
                .await
                .map_err(|e| WodenbaseNodeError::Failed {
                    service_id: req.service_id,
                    step: "verify_reset_login",
                    reason: e.to_string(),
                })?;
                active_root_pw = fresh_pw.clone();
                rotated_root_password = Some(fresh_pw);
            }
            Err(err) => {
                // Never trigger offline password reset on TLS/network/lock errors.
                return Err(WodenbaseNodeError::Failed {
                    service_id: req.service_id,
                    step: "post_restore_probe",
                    reason: err.to_string(),
                });
            }
        }

        let (rest_api_key, mcp_api_key) = converge_wodenbase_accounts_and_keys(
            docker,
            req.service_name,
            req.container_name,
            &active_root_pw,
            req.database,
            req.username,
            req.password,
            req.enable_rest,
            req.enable_mcp,
            req.use_ssl,
        )
        .await
        .map_err(|e| WodenbaseNodeError::Failed {
            service_id: req.service_id,
            step: "converge_accounts",
            reason: e.to_string(),
        })?;

        // Keep orig_dir alive until caller persists rotated credentials
        // and syncs container env.
        Ok(WodenbaseRestoreOutcome {
            base_id,
            rotated_root_password,
            rest_api_key,
            mcp_api_key,
            orig_dir: orig_dir.to_string(),
        })
    }
    .await;

    match post_swap_res {
        Ok(outcome) => Ok(outcome),
        Err(err) => {
            if let Err(rb_err) = rollback_with_helper(
                docker,
                req.service_id,
                req.container_name,
                helper_name,
                orig_dir,
            )
            .await
            {
                return Err(match err {
                    WodenbaseNodeError::Failed {
                        service_id,
                        step,
                        reason,
                    } => WodenbaseNodeError::Failed {
                        service_id,
                        step,
                        reason: format!("{reason}; rollback to '{orig_dir}' also failed: {rb_err}"),
                    },
                    other => other,
                });
            }
            Err(err)
        }
    }
}

async fn enter_write_phase_gate(
    service_id: i32,
    gate: Option<&dyn webcasa_providers_core::externalsvc::RestoreGate>,
) -> Result<(), WodenbaseNodeError> {
    if let Some(gate) = gate {
        gate.begin_target_writes()
            .await
            .map_err(|_| WodenbaseNodeError::Cancelled { service_id })?;
    }
    Ok(())
}

/// Restore a WodenBase native bundle atomically with deadlock-free root
/// password convergence.
pub async fn restore_backup(
    docker: &Docker,
    req: WodenbaseRestore<'_>,
) -> Result<WodenbaseRestoreOutcome, WodenbaseNodeError> {
    let lock = service_lock(req.service_id).await;
    let _guard = lock.lock().await;

    let object_key = validate_wodenbase_restore_location(req.key, req.bucket).map_err(|reason| {
        WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason,
        }
    })?;

    // Fail-closed metadata & REST master key fingerprint check BEFORE stopping
    // the running container.
    let meta_key = metadata_key_for(&object_key);
    let metadata = read_metadata_bounded(req.s3_client, req.bucket, &meta_key, MAX_METADATA_BYTES)
        .await
        .map_err(|reason| WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason,
        })?;
    let engine = metadata
        .get("engine")
        .and_then(serde_json::Value::as_str)
        .unwrap_or_default();
    if !matches!(engine, "wodenbase" | "wodenbase_native") {
        return Err(WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason: format!("backup metadata engine '{engine}' is not a WodenBase backup"),
        });
    }
    let backup_key_fp = metadata
        .get("rest_master_key_fingerprint")
        .and_then(serde_json::Value::as_str)
        .filter(|s| !s.is_empty());
    let target_key_fp = (!req.rest_encrypt_key.is_empty())
        .then(|| rest_encrypt_key_fingerprint(req.rest_encrypt_key));
    check_rest_master_key_compatibility(
        req.enable_rest || req.enable_mcp,
        target_key_fp.as_deref(),
        backup_key_fp,
    )
    .map_err(|reason| WodenbaseNodeError::Refused {
        service_id: req.service_id,
        reason,
    })?;
    let base_id = metadata
        .get("base_id")
        .and_then(serde_json::Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| WodenbaseNodeError::Refused {
            service_id: req.service_id,
            reason: "backup metadata is missing 'base_id'".to_string(),
        })?
        .to_string();
    let expected_sha256 = metadata
        .get("sha256")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_lowercase);

    let mut helper = create_helper_container(
        docker,
        req.service_id,
        req.image,
        req.data_volume,
        req.backup_volume,
        "rst",
    )
    .await?;

    let op_id = uuid::Uuid::new_v4().simple().to_string();
    let restore_dir = format!("{WODENBASE_BACKUP_MOUNT_TARGET}/restore-{op_id}");
    let paths = RestorePaths {
        bundle_path: format!("{restore_dir}/backup.bundle"),
        imported_dir: format!("{restore_dir}/imported"),
        staging_dir: format!("{WODENBASE_DATA_MOUNT_TARGET}/.restore-staging-{op_id}"),
        orig_dir: format!("{WODENBASE_DATA_MOUNT_TARGET}/.restore-orig-{op_id}"),
        restore_dir,
    };

    let res = async {
        prepare_and_verify_restore_spool(
            docker,
            &req,
            &helper.name,
            &object_key,
            &paths,
            expected_sha256.as_deref(),
        )
        .await?;
        enter_write_phase_gate(req.service_id, req.gate).await?;
        execute_two_phase_volume_swap(docker, &req, &helper.name, &paths, &base_id).await?;
        converge_restored_instance_or_rollback(
            docker,
            &req,
            &helper.name,
            base_id,
            &paths.orig_dir,
        )
        .await
    }
    .await;

    cleanup_spool_dir(docker, req.service_id, &helper.name, &paths.restore_dir).await;
    helper.remove_now().await;
    res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_wb_backup_jobs_reads_state_column_not_status() {
        let header = "Job_ID\tKind\tState\tPhase\tBase_ID\tRequested_LSN\tRequested_Source_Time\tDurable_Through_LSN\tCovered_Time\tCatalog_Generation\tBytes\tError\tCreated_Unix_Ms\tStarted_Unix_Ms\tCompleted_Unix_Ms\tFailure_Class\tPhase_Times_Us\tRepository_ID\tFiles_Done\tPhase_Remaining_Bytes";
        let running = "job-1\tFULL\tRUNNING\tCOPY_DATA\tbase-1\t10\t0\t0\t0\t1\t0\tNULL\t1\t2\tNULL\tNULL\t{}\trepo-1\t5\t100";
        let completed = "job-2\tFULL\tCOMPLETED\tQUERY_READY\tbase-2\t406\t0\t406\t0\t1\t2121490\tNULL\t1\t2\t3\tNULL\t{}\trepo-1\t85\t0";
        let failed = "job-3\tFULL\tFAILED\tCOPY_DATA\tNULL\t0\t0\t0\t0\t1\t0\tdisk full\t1\t2\t3\tIO\t{}\trepo-1\t0\t0";
        let tsv = format!("{header}\n{running}\n{completed}\n{failed}\n");

        let row1 = parse_wb_backup_jobs_tsv(&tsv, Some("job-1")).unwrap();
        assert_eq!(row1.state, "RUNNING");
        assert_eq!(row1.base_id.as_deref(), Some("base-1"));

        let row2 = parse_wb_backup_jobs_tsv(&tsv, Some("job-2")).unwrap();
        assert_eq!(row2.state, "COMPLETED");
        assert_eq!(row2.base_id.as_deref(), Some("base-2"));
        assert_eq!(row2.bytes, Some(2_121_490));

        let row3 = parse_wb_backup_jobs_tsv(&tsv, Some("job-3")).unwrap();
        assert_eq!(row3.state, "FAILED");
        assert_eq!(row3.error.as_deref(), Some("disk full"));
        assert_eq!(row3.failure_class.as_deref(), Some("IO"));

        // Header using legacy "Status" instead of "State" must not match.
        let wrong_header = header.replace("\tState\t", "\tStatus\t");
        assert!(parse_wb_backup_jobs_tsv(&format!("{wrong_header}\n{completed}\n"), None).is_none());
    }

    #[test]
    fn parse_repository_metadata_extracts_format_and_fingerprint() {
        let json = r#"{
            "format": "WB_BACKUP_REPOSITORY/4",
            "storage_fingerprint": "backup=2;page=16384;endian=little;control=3;catalog=80;sysvars=2",
            "wal_encoding": "ADAPTIVE_LZ4"
        }"#;
        let info = parse_repository_metadata(json).unwrap();
        assert_eq!(info.format, "WB_BACKUP_REPOSITORY/4");
        assert!(info.storage_fingerprint.contains("catalog=80"));
        assert!(parse_repository_metadata("{}").is_err());
    }

    #[test]
    fn restore_location_validation_accepts_bucket_and_bare_keys() {
        assert!(is_wodenbase_bundle_location("backup.wodenbase.bundle.gz"));
        assert!(is_wodenbase_bundle_location("a/b/wodenbase.bundle.gz"));
        assert!(is_wodenbase_bundle_location("wodenbase.bundle.gz"));
        assert!(!is_wodenbase_bundle_location("dump.sql.gz"));
        assert!(!is_wodenbase_bundle_location("not-wodenbase.bundle.gz"));

        assert_eq!(
            validate_wodenbase_restore_location(
                "s3://b/external_services/wodenbase/svc/2026/12/22/u/backup.wodenbase.bundle.gz",
                "b"
            )
            .unwrap(),
            "external_services/wodenbase/svc/2026/12/22/u/backup.wodenbase.bundle.gz"
        );
        assert_eq!(
            validate_wodenbase_restore_location("external_services/wodenbase/svc/wodenbase.bundle.gz", "b").unwrap(),
            "external_services/wodenbase/svc/wodenbase.bundle.gz"
        );
        assert!(validate_wodenbase_restore_location("s3://other/backup.wodenbase.bundle.gz", "b").is_err());
        assert!(validate_wodenbase_restore_location("../escape.wodenbase.bundle.gz", "b").is_err());
        assert!(validate_wodenbase_restore_location("dump.sql.gz", "b").is_err());
        assert!(validate_wodenbase_restore_location("", "b").is_err());
    }

    #[test]
    fn restore_bundle_limit_and_sha256_verification() {
        assert_eq!(
            parse_df_avail_bytes("Filesystem 1B-blocks Used Available Use% Mounted on\n/dev/sda1 1000 100 900 10% /v\n"),
            Some(900)
        );
        let one_gib = 1024_u64 * 1024 * 1024;
        assert!(compute_restore_bundle_limit(None, 200 * 1024 * 1024, one_gib).is_err());
        assert!(compute_restore_bundle_limit(None, one_gib, 200 * 1024 * 1024).is_err());
        let limit = compute_restore_bundle_limit(Some(10 * 1024 * 1024), one_gib, one_gib).unwrap();
        assert_eq!(limit, (one_gib - MIN_VOLUME_FREE_MARGIN_BYTES) / 2);
        assert!(compute_restore_bundle_limit(Some(limit + 1), one_gib, one_gib).is_err());

        let capped = compute_restore_bundle_limit(None, 100 * one_gib, 100 * one_gib).unwrap();
        assert_eq!(capped, MAX_RESTORE_BUNDLE_BYTES);
        assert_eq!(MAX_RESTORE_BUNDLE_BYTES, 16 * one_gib);

        assert!(verify_bundle_sha256(None, "abcd").is_ok());
        assert!(verify_bundle_sha256(Some("  "), "abcd").is_ok());
        assert!(verify_bundle_sha256(Some("ABCD"), "abcd").is_ok());
        assert!(verify_bundle_sha256(Some("dead"), "beef").is_err());
    }

    #[test]
    fn validate_restore_orig_dir_rejects_traversal() {
        assert!(validate_restore_orig_dir("/var/lib/wodenbase/.restore-orig-abc123").is_ok());
        assert!(validate_restore_orig_dir("/var/lib/wodenbase/.restore-orig-").is_err());
        assert!(validate_restore_orig_dir("/var/lib/wodenbase/.restore-orig-a/b").is_err());
        assert!(validate_restore_orig_dir("/var/lib/wodenbase/.restore-orig-..").is_err());
        assert!(validate_restore_orig_dir("/var/lib/wodenbase/system").is_err());
    }

    #[test]
    fn two_phase_swap_scripts_preserve_original_data_on_failure() {
        let tmp = std::env::temp_dir().join(format!("wb-swap-test-{}", uuid::Uuid::new_v4().simple()));
        let data = tmp.join("data");
        let orig = data.join(".restore-orig-op1");
        let staging = data.join(".restore-staging-op1");
        std::fs::create_dir_all(data.join("system")).unwrap();
        std::fs::write(data.join("system/keep.txt"), "original-system").unwrap();
        std::fs::write(data.join(".hidden"), "original-hidden").unwrap();

        // Phase 1 happy path archives all original entries (including hidden files).
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                ARCHIVE_DATA_SCRIPT,
                "--",
                data.to_str().unwrap(),
                orig.to_str().unwrap(),
                staging.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        assert!(!data.join("system").exists());
        assert!(!data.join(".hidden").exists());
        assert_eq!(
            std::fs::read_to_string(orig.join("system/keep.txt")).unwrap(),
            "original-system"
        );
        assert_eq!(
            std::fs::read_to_string(orig.join(".hidden")).unwrap(),
            "original-hidden"
        );

        // Phase 2 failure restores $ORIG back to $DATA and removes $STAGING.
        std::fs::create_dir_all(&staging).unwrap();
        std::fs::write(staging.join("partial.db"), "partial").unwrap();
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                ROLLBACK_PHASE2_SCRIPT,
                "--",
                data.to_str().unwrap(),
                staging.to_str().unwrap(),
                orig.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        assert!(!staging.exists());
        assert!(!orig.exists());
        assert_eq!(
            std::fs::read_to_string(data.join("system/keep.txt")).unwrap(),
            "original-system"
        );
        assert_eq!(
            std::fs::read_to_string(data.join(".hidden")).unwrap(),
            "original-hidden"
        );

        // Phase 1 failure partway through (first file moves, second collides with
        // non-empty dir inside $ORIG): moved entry returns to $DATA and untouched
        // files in $DATA are never deleted.
        std::fs::write(data.join("00_first.txt"), "moved-then-rolled-back").unwrap();
        let fail_script = format!(
            "mkdir -m 0700 -- \"$2\" && mkdir -- \"$2/system\" && cp -r -- \"$1/system/keep.txt\" \"$2/system/keep.txt\" && {}",
            ARCHIVE_DATA_SCRIPT.replace("mkdir -m 0700 -- \"$ORIG\"\n", "")
        );
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                &fail_script,
                "--",
                data.to_str().unwrap(),
                orig.to_str().unwrap(),
                staging.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(!status.success());
        assert_eq!(
            std::fs::read_to_string(data.join("00_first.txt")).unwrap(),
            "moved-then-rolled-back"
        );
        assert_eq!(
            std::fs::read_to_string(data.join("system/keep.txt")).unwrap(),
            "original-system"
        );
        assert_eq!(
            std::fs::read_to_string(data.join(".hidden")).unwrap(),
            "original-hidden"
        );
        let _ = std::fs::remove_file(data.join("00_first.txt"));
        let _ = std::fs::remove_dir_all(&orig);

        // Phase 1 -> Phase 3 happy path promotes hidden lock files too.
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                ARCHIVE_DATA_SCRIPT,
                "--",
                data.to_str().unwrap(),
                orig.to_str().unwrap(),
                staging.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        std::fs::create_dir_all(&staging).unwrap();
        std::fs::write(staging.join("new.db"), "restored").unwrap();
        std::fs::write(staging.join(".wodenbase-restore-work-1.lock"), "lock").unwrap();
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                PROMOTE_STAGING_SCRIPT,
                "--",
                data.to_str().unwrap(),
                staging.to_str().unwrap(),
                orig.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        assert!(!staging.exists());
        assert!(orig.exists());
        assert_eq!(std::fs::read_to_string(data.join("new.db")).unwrap(), "restored");
        assert!(data.join(".wodenbase-restore-work-1.lock").exists());

        // Post-swap rollback restores original data and removes restored files.
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                ROLLBACK_FROM_ORIG_SCRIPT,
                "--",
                data.to_str().unwrap(),
                orig.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        assert!(!data.join("new.db").exists());
        assert!(!orig.exists());
        assert_eq!(
            std::fs::read_to_string(data.join("system/keep.txt")).unwrap(),
            "original-system"
        );

        // Phase 3 failure (collision with read-only dir) rolls back to $ORIG cleanly.
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                ARCHIVE_DATA_SCRIPT,
                "--",
                data.to_str().unwrap(),
                orig.to_str().unwrap(),
                staging.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(status.success());
        std::fs::create_dir_all(&staging).unwrap();
        std::fs::write(staging.join("a_new.db"), "staged-new").unwrap();
        // Pre-create a conflicting non-empty dir in $DATA with the same name as a staged file
        // so `mv` fails partway through Phase 3.
        std::fs::create_dir_all(data.join("z_collide")).unwrap();
        std::fs::write(data.join("z_collide/marker"), "block").unwrap();
        std::fs::write(staging.join("z_collide"), "cannot-overwrite-dir").unwrap();
        let status = std::process::Command::new("sh")
            .args([
                "-c",
                PROMOTE_STAGING_SCRIPT,
                "--",
                data.to_str().unwrap(),
                staging.to_str().unwrap(),
                orig.to_str().unwrap(),
            ])
            .status()
            .unwrap();
        assert!(!status.success());
        assert!(!data.join("a_new.db").exists());
        assert!(!staging.exists());
        assert!(!orig.exists());
        assert_eq!(
            std::fs::read_to_string(data.join("system/keep.txt")).unwrap(),
            "original-system"
        );

        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[tokio::test]
    async fn stream_gzip_pipe_handles_over_4mib_incompressible_data_without_deadlock() {
        // Generate > 4 MiB of incompressible pseudo-random bytes (> 16 * 64 KiB channel cap).
        let total_len = 5 * 1024 * 1024 + 137;
        let mut raw = vec![0u8; total_len];
        let mut state = 0x9e37_79b9_7f4a_7c15_u64;
        for byte in &mut raw {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            *byte = (state & 0xff) as u8;
        }
        let expected_sha = hex::encode(Sha256::digest(&raw));

        let pipe_chunks: Vec<Result<PipeChunk, String>> = raw
            .chunks(STREAM_CHUNK_BYTES)
            .map(|c| Ok(PipeChunk::StdOut(Bytes::copy_from_slice(c))))
            .collect();
        let source = futures::stream::iter(pipe_chunks);
        let cancel = CancellationToken::new();
        struct VecSink(Vec<u8>);
        impl GzipChunkSink for VecSink {
            fn write_chunk(
                &mut self,
                chunk: Bytes,
            ) -> futures::future::BoxFuture<'_, Result<(), WodenbaseNodeError>> {
                self.0.extend_from_slice(&chunk);
                Box::pin(async { Ok(()) })
            }
        }
        let mut sink = VecSink(Vec::new());
        let (sha, stderr) = tokio::time::timeout(
            Duration::from_secs(15),
            stream_gzip_pipe(1, source, &cancel, &mut sink),
        )
        .await
        .expect("stream_gzip_pipe must not deadlock on >4 MiB incompressible input")
        .expect("stream_gzip_pipe should succeed");
        let compressed = sink.0;
        assert!(stderr.is_empty());
        assert_eq!(sha, expected_sha);

        let mut decoded = Vec::new();
        MultiGzDecoder::new(compressed.as_slice())
            .read_to_end(&mut decoded)
            .unwrap();
        assert_eq!(decoded, raw);
    }

    #[test]
    fn rest_master_key_compatibility_fails_closed() {
        assert!(check_rest_master_key_compatibility(true, Some("fp1"), Some("fp1")).is_ok());
        assert!(check_rest_master_key_compatibility(false, Some("fp1"), Some("fp1")).is_ok());
        assert!(check_rest_master_key_compatibility(false, Some("fp1"), None).is_ok());
        assert!(check_rest_master_key_compatibility(true, Some("fp1"), Some("fp2")).is_err());
        assert!(check_rest_master_key_compatibility(false, Some("fp1"), Some("fp2")).is_err());
        assert!(check_rest_master_key_compatibility(true, Some("fp1"), None).is_err());
        assert!(check_rest_master_key_compatibility(false, None, Some("fp1")).is_err());
    }

    #[test]
    fn mysql_1045_classifier_ignores_tls_and_network_errors() {
        assert!(is_mysql_access_denied_1045(
            "ERROR 1045 (28000): Access denied for user 'root'@'127.0.0.1'"
        ));
        assert!(is_mysql_access_denied_1045("Access denied for user 'root'"));
        assert!(!is_mysql_access_denied_1045("ERROR 2026 (HY000): TLS/SSL error"));
        assert!(!is_mysql_access_denied_1045("Connection refused"));
        assert!(!is_mysql_access_denied_1045("timed out after 60s"));
    }

    #[test]
    fn distinct_root_password_never_equals_old_password() {
        let old = "OldPassword123456789012345678901";
        let fresh = generate_distinct_root_password(old);
        assert_ne!(fresh, old);
        assert_eq!(fresh.len(), 32);
        assert!(fresh
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'));
    }

    #[tokio::test]
    async fn restore_gate_blocks_write_phase_when_cancelled() {
        struct RejectGate;
        #[async_trait::async_trait]
        impl webcasa_providers_core::externalsvc::RestoreGate for RejectGate {
            fn is_cancelled(&self) -> bool {
                true
            }
            async fn begin_target_writes(
                &self,
            ) -> Result<(), webcasa_providers_core::externalsvc::RestoreCancelled> {
                Err(webcasa_providers_core::externalsvc::RestoreCancelled {
                    target: "wodenbase-9".to_string(),
                })
            }
        }

        let err = enter_write_phase_gate(9, Some(&RejectGate))
            .await
            .expect_err("cancelled gate must refuse entering write phase");
        assert!(
            matches!(err, WodenbaseNodeError::Cancelled { service_id: 9 }),
            "{err:?}"
        );
        assert!(
            enter_write_phase_gate(
                9,
                Some(&webcasa_providers_core::externalsvc::NoopRestoreGate)
            )
            .await
            .is_ok()
        );
        assert!(enter_write_phase_gate(9, None).await.is_ok());
    }
}
