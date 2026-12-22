// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Node-side MySQL (8.4 / 9.7 / 26.10) streaming logical dump and restore
//! helpers backed by `mysqldump` and `mysql --binary-mode`.
//!
//! Security & compatibility guarantees:
//! - Credentials always travel via `MYSQL_PWD` in the exec environment, never
//!   on argv.
//! - System schemas (`mysql`, `information_schema`, `performance_schema`,
//!   `sys`) are strictly excluded from user dumps so target accounts are
//!   preserved on restore.
//! - Uses `--set-gtid-purged=OFF --single-transaction --routines --events
//!   --triggers --hex-blob --no-tablespaces --default-character-set=utf8mb4`
//!   plus 2A-policy `--ssl-mode=REQUIRED|PREFERRED` (never `--ssl`,
//!   `--skip-ssl`, `--compress`, or `--binary-mode` on `mysqldump`).
//! - Uses `SHOW BINARY LOG STATUS` and `@@global.gtid_executed` (never
//!   `SHOW MASTER STATUS`, removed in MySQL 8.4+).
//! - Restore decompresses gzip streams in Rust (validating header, CRC,
//!   trailer, trailing garbage, and **decompressed** byte budget), rewrites
//!   non-literal `DEFINER` clauses via a streaming MySQL lexical scanner, and
//!   feeds the SQL directly into `mysql --binary-mode --ssl-mode=...` (no
//!   container shell pipeline, no `gunzip`/`sed` dependency, no swallowed
//!   pipeline exit codes).

use std::io::{self, BufRead, Read};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use aws_sdk_s3::Client as S3Client;
use bollard::container::LogOutput;
use bollard::exec::{CreateExecOptions, StartExecResults};
use bollard::Docker;
use bytes::Bytes;
use flate2::bufread::MultiGzDecoder;
use futures::{StreamExt, TryStreamExt};
use thiserror::Error;
use tokio::io::AsyncWriteExt;
use tokio::sync::mpsc;
use tokio_util::sync::CancellationToken;
use tracing::{debug, info};
use webcasa_providers_core::externalsvc::server_tls::ServerTlsMode;

use super::s3_multipart::MultipartUpload;

/// File name suffix every MySQL logical dump object ends with.
pub const DUMP_FILE_SUFFIX: &str = "dump.sql.gz";

/// Maximum captured stderr tail for dump/restore errors.
const STDERR_CAPTURE_BYTES: usize = 16 * 1024;

/// Maximum **decompressed** SQL bytes accepted during in-place restore
/// streaming safety guard (100 GiB safety ceiling against gzip bombs).
pub const MAX_RESTORE_BYTES: u64 = 100 * 1024 * 1024 * 1024;

/// Maximum buffered candidate length when scanning a `DEFINER=...` clause.
/// MySQL usernames (<=32 chars) and hostnames (<=255 chars) fit comfortably
/// even when UTF-8 encoded with doubled backticks.
const MAX_DEFINER_CANDIDATE_BYTES: usize = 1024;

/// Chunk size emitted by the streaming decompressor/rewriter.
const RESTORE_CHUNK_BYTES: usize = 64 * 1024;

/// Bounded in-flight channel capacity between S3 reader, decoder, and Docker stdin.
const RESTORE_CHANNEL_CAPACITY: usize = 16;

/// Outer wall-clock deadline for one streaming logical restore.
const RESTORE_TIMEOUT: Duration = Duration::from_secs(6 * 3600);

/// `<bucket_path>/external_services/mysql/<service>`: canonical S3 prefix for
/// a MySQL service's logical dumps.
pub fn service_root(bucket_path: &str, service_name: &str) -> String {
    let root = format!("external_services/mysql/{service_name}");
    match bucket_path.trim_matches('/') {
        "" => root,
        base => format!("{base}/{root}"),
    }
}

/// Validate and normalize a MySQL logical restore location against `bucket`.
///
/// Accepts either `s3://<bucket>/<key>` (stripping the bucket prefix after
/// verifying bucket equality) or a bare object key. Rejects mismatched
/// buckets, empty keys, control characters, leading slashes, `..` path
/// segments, and keys not ending with `.sql.gz`.
pub fn validate_mysql_restore_location(location: &str, bucket: &str) -> Result<String, String> {
    if location.is_empty() || location.chars().any(|c| c.is_control()) {
        return Err("the backup location is empty or holds control characters".to_string());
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
    if key.is_empty() {
        return Err(format!("the backup location '{location}' has an empty object key"));
    }
    if key.starts_with('/') || key.split('/').any(|part| part == "..") {
        return Err(format!("'{location}' is not a valid backup object key"));
    }
    if !key.ends_with(".sql.gz") {
        return Err(format!(
            "MySQL logical restore requires a '.sql.gz' dump object (got '{location}')"
        ));
    }
    Ok(key.to_string())
}

/// Binary-log coordinate returned by `SHOW BINARY LOG STATUS` and
/// `@@global.gtid_executed`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MysqlBinlogCoordinate {
    pub file: String,
    pub position: String,
    pub gtid_executed: String,
}

/// Parse MySQL 8.4+/9.7+/26.10 `SHOW BINARY LOG STATUS` (5 tab-separated
/// columns) followed by `SELECT @@global.gtid_executed`.
pub fn parse_mysql_binlog_status(output: &str) -> Option<MysqlBinlogCoordinate> {
    let mut lines = output.lines();
    let mut fields = lines.next()?.split('\t');
    let file = fields.next()?;
    let position = fields.next()?;
    if file.is_empty() || position.is_empty() {
        return None;
    }
    let gtid_executed = lines.next().unwrap_or_default().trim().to_string();
    Some(MysqlBinlogCoordinate {
        file: file.to_string(),
        position: position.to_string(),
        gtid_executed,
    })
}

/// Effective `--ssl-mode` for MySQL client/dump commands under the 2A policy.
pub fn effective_mysql_client_ssl_mode(
    tls_mode: ServerTlsMode,
    live_tls_enabled: bool,
) -> &'static str {
    if matches!(tls_mode, ServerTlsMode::Available | ServerTlsMode::Required) && live_tls_enabled {
        "REQUIRED"
    } else {
        "PREFERRED"
    }
}

/// Build the POSIX `sh` pipeline that enumerates non-system MySQL schemas and
/// streams a gzipped `mysqldump` to stdout with proper pipeline exit-code
/// propagation on fd 3.
pub fn build_dump_shell(ssl_mode: &str) -> String {
    let mode = if ssl_mode == "REQUIRED" {
        "REQUIRED"
    } else {
        "PREFERRED"
    };
    format!(
        "dbs=$(mysql -N -B -uroot --ssl-mode={mode} -e \"SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('mysql','information_schema','performance_schema','sys') ORDER BY SCHEMA_NAME\") \
         || {{ status=$?; echo \"webcasa: listing MySQL databases failed with status $status\" >&2; exit \"$status\"; }}; \
         if [ -z \"$dbs\" ]; then echo '-- No user databases to dump' | gzip; exit $?; fi; \
         set -f; IFS='\n'; set -- $dbs; unset IFS; \
         exec 4>&1; \
         status=$({{ {{ mysqldump --set-gtid-purged=OFF --single-transaction --routines --events --triggers --hex-blob --no-tablespaces --default-character-set=utf8mb4 --ssl-mode={mode} -uroot --databases -- \"$@\" 3>&- 4>&-; echo $? >&3; }} \
         | gzip >&4 3>&- 4>&-; }} 3>&1); \
         gzip_status=$?; \
         [ \"$status\" = 0 ] && status=$gzip_status; \
         [ \"$status\" = 0 ] && exit 0; \
         echo \"webcasa: mysqldump failed with status ${{status:-unknown}}, gzip with status $gzip_status\" >&2; \
         exit \"${{status:-1}}\""
    )
}

/// Build the direct `mysql` exec argv (no shell pipeline, no `gunzip`/`sed`).
pub fn build_restore_command(ssl_mode: &str) -> Vec<String> {
    let mode = if ssl_mode == "REQUIRED" {
        "REQUIRED"
    } else {
        "PREFERRED"
    };
    vec![
        "mysql".to_string(),
        "--binary-mode".to_string(),
        format!("--ssl-mode={mode}"),
        "--default-character-set=utf8mb4".to_string(),
        "-uroot".to_string(),
    ]
}

/// Streaming MySQL lexical scanner that rewrites ``DEFINER=`user`@`host` ``
/// clauses (including doubled-backtick escapes and arbitrary whitespace) to
/// `DEFINER=CURRENT_USER` only outside string literals, backtick identifiers,
/// line comments (`-- `, `#`), and standard block comments (`/* ... */`).
///
/// Enters versioned comments (`/*!NNNNN ... */`) so conditional DDL/trigger/
/// view headers are normalized while multi-line `INSERT` string values remain
/// completely untouched. Uses bounded O(1) internal buffers.
pub struct DefinerRewriter {
    state: LexState,
    prev_is_word: bool,
    escape_next: bool,
    block_comment_saw_star: bool,
    definer_stage: DefinerStage,
    definer_buf: Vec<u8>,
    out_buf: Vec<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LexState {
    Normal,
    SawSlash,
    SawSlashStar,
    SawDash,
    SawDashDash,
    SingleQuote,
    DoubleQuote,
    Backtick,
    LineComment,
    BlockComment,
    DefinerCandidate,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DefinerStage {
    Keyword { matched: usize },
    AfterKeyword,
    AfterEquals,
    User,
    UserAfterBacktick,
    AfterUser,
    AfterAt,
    Host,
    HostAfterBacktick,
}

impl Default for DefinerRewriter {
    fn default() -> Self {
        Self::new()
    }
}

impl DefinerRewriter {
    pub fn new() -> Self {
        Self {
            state: LexState::Normal,
            prev_is_word: false,
            escape_next: false,
            block_comment_saw_star: false,
            definer_stage: DefinerStage::Keyword { matched: 0 },
            definer_buf: Vec::with_capacity(64),
            out_buf: Vec::with_capacity(RESTORE_CHUNK_BYTES),
        }
    }

    fn is_word_byte(b: u8) -> bool {
        b.is_ascii_alphanumeric() || b == b'_' || b == b'$'
    }

    fn flush_out<F>(&mut self, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        if !self.out_buf.is_empty() {
            emit(&self.out_buf)?;
            self.out_buf.clear();
        }
        Ok(())
    }

    fn push_byte<F>(&mut self, b: u8, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        self.out_buf.push(b);
        if self.out_buf.len() >= RESTORE_CHUNK_BYTES {
            self.flush_out(emit)?;
        }
        Ok(())
    }

    fn push_slice<F>(&mut self, s: &[u8], emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        self.out_buf.extend_from_slice(s);
        if self.out_buf.len() >= RESTORE_CHUNK_BYTES {
            self.flush_out(emit)?;
        }
        Ok(())
    }

    fn abort_definer_and_replay<F>(&mut self, b: u8, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        let last = self.definer_buf.last().copied();
        let buffered = std::mem::take(&mut self.definer_buf);
        self.push_slice(&buffered, emit)?;
        self.prev_is_word = last.is_some_and(Self::is_word_byte);
        self.state = LexState::Normal;
        self.process_normal(b, emit)
    }

    fn process_normal<F>(&mut self, b: u8, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        match b {
            b'\'' => {
                self.push_byte(b, emit)?;
                self.escape_next = false;
                self.prev_is_word = false;
                self.state = LexState::SingleQuote;
            }
            b'"' => {
                self.push_byte(b, emit)?;
                self.escape_next = false;
                self.prev_is_word = false;
                self.state = LexState::DoubleQuote;
            }
            b'`' => {
                self.push_byte(b, emit)?;
                self.prev_is_word = false;
                self.state = LexState::Backtick;
            }
            b'#' => {
                self.push_byte(b, emit)?;
                self.prev_is_word = false;
                self.state = LexState::LineComment;
            }
            b'/' => {
                self.state = LexState::SawSlash;
            }
            b'-' => {
                self.state = LexState::SawDash;
            }
            b'D' | b'd' if !self.prev_is_word => {
                self.definer_buf.clear();
                self.definer_buf.push(b);
                self.definer_stage = DefinerStage::Keyword { matched: 1 };
                self.state = LexState::DefinerCandidate;
            }
            _ => {
                self.push_byte(b, emit)?;
                self.prev_is_word = Self::is_word_byte(b);
            }
        }
        Ok(())
    }

    fn process_definer<F>(&mut self, b: u8, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        const KEYWORD: &[u8] = b"DEFINER";

        if self.definer_buf.len() >= MAX_DEFINER_CANDIDATE_BYTES {
            let next_state = match self.definer_stage {
                DefinerStage::User | DefinerStage::Host => LexState::Backtick,
                _ => LexState::Normal,
            };
            let last = self.definer_buf.last().copied();
            let buffered = std::mem::take(&mut self.definer_buf);
            self.push_slice(&buffered, emit)?;
            self.prev_is_word = last.is_some_and(Self::is_word_byte);
            self.state = next_state;
            return self.process_byte(b, emit);
        }

        match self.definer_stage {
            DefinerStage::Keyword { matched } => {
                if matched < KEYWORD.len() && b.to_ascii_uppercase() == KEYWORD[matched] {
                    self.definer_buf.push(b);
                    let next = matched + 1;
                    self.definer_stage = if next == KEYWORD.len() {
                        DefinerStage::AfterKeyword
                    } else {
                        DefinerStage::Keyword { matched: next }
                    };
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::AfterKeyword => {
                if b.is_ascii_whitespace() {
                    self.definer_buf.push(b);
                    Ok(())
                } else if b == b'=' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::AfterEquals;
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::AfterEquals => {
                if b.is_ascii_whitespace() {
                    self.definer_buf.push(b);
                    Ok(())
                } else if b == b'`' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::User;
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::User => {
                self.definer_buf.push(b);
                if b == b'`' {
                    self.definer_stage = DefinerStage::UserAfterBacktick;
                }
                Ok(())
            }
            DefinerStage::UserAfterBacktick => {
                if b == b'`' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::User;
                    Ok(())
                } else if b.is_ascii_whitespace() {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::AfterUser;
                    Ok(())
                } else if b == b'@' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::AfterAt;
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::AfterUser => {
                if b.is_ascii_whitespace() {
                    self.definer_buf.push(b);
                    Ok(())
                } else if b == b'@' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::AfterAt;
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::AfterAt => {
                if b.is_ascii_whitespace() {
                    self.definer_buf.push(b);
                    Ok(())
                } else if b == b'`' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::Host;
                    Ok(())
                } else {
                    self.abort_definer_and_replay(b, emit)
                }
            }
            DefinerStage::Host => {
                self.definer_buf.push(b);
                if b == b'`' {
                    self.definer_stage = DefinerStage::HostAfterBacktick;
                }
                Ok(())
            }
            DefinerStage::HostAfterBacktick => {
                if b == b'`' {
                    self.definer_buf.push(b);
                    self.definer_stage = DefinerStage::Host;
                    Ok(())
                } else {
                    self.definer_buf.clear();
                    self.push_slice(b"DEFINER=CURRENT_USER", emit)?;
                    self.prev_is_word = true;
                    self.state = LexState::Normal;
                    self.process_normal(b, emit)
                }
            }
        }
    }

    fn process_byte<F>(&mut self, b: u8, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        match self.state {
            LexState::Normal => self.process_normal(b, emit),
            LexState::SawSlash => {
                if b == b'*' {
                    self.state = LexState::SawSlashStar;
                    Ok(())
                } else {
                    self.push_byte(b'/', emit)?;
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                    self.process_normal(b, emit)
                }
            }
            LexState::SawSlashStar => {
                if b == b'!' {
                    // Enter versioned comments so conditional DEFINER clauses
                    // (`/*!50013 DEFINER=`user`@`host`*/`) are normalized.
                    self.push_slice(b"/*!", emit)?;
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                    Ok(())
                } else {
                    self.push_slice(b"/*", emit)?;
                    self.push_byte(b, emit)?;
                    self.prev_is_word = false;
                    self.block_comment_saw_star = b == b'*';
                    self.state = LexState::BlockComment;
                    Ok(())
                }
            }
            LexState::SawDash => {
                if b == b'-' {
                    self.state = LexState::SawDashDash;
                    Ok(())
                } else {
                    self.push_byte(b'-', emit)?;
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                    self.process_normal(b, emit)
                }
            }
            LexState::SawDashDash => {
                self.push_slice(b"--", emit)?;
                self.prev_is_word = false;
                if b.is_ascii_whitespace() || b.is_ascii_control() {
                    self.push_byte(b, emit)?;
                    self.state = if b == b'\n' {
                        LexState::Normal
                    } else {
                        LexState::LineComment
                    };
                    Ok(())
                } else {
                    self.state = LexState::Normal;
                    self.process_normal(b, emit)
                }
            }
            LexState::SingleQuote => {
                self.push_byte(b, emit)?;
                if self.escape_next {
                    self.escape_next = false;
                } else if b == b'\\' {
                    self.escape_next = true;
                } else if b == b'\'' {
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                }
                Ok(())
            }
            LexState::DoubleQuote => {
                self.push_byte(b, emit)?;
                if self.escape_next {
                    self.escape_next = false;
                } else if b == b'\\' {
                    self.escape_next = true;
                } else if b == b'"' {
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                }
                Ok(())
            }
            LexState::Backtick => {
                self.push_byte(b, emit)?;
                if b == b'`' {
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                }
                Ok(())
            }
            LexState::LineComment => {
                self.push_byte(b, emit)?;
                if b == b'\n' {
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                }
                Ok(())
            }
            LexState::BlockComment => {
                self.push_byte(b, emit)?;
                if self.block_comment_saw_star && b == b'/' {
                    self.block_comment_saw_star = false;
                    self.prev_is_word = false;
                    self.state = LexState::Normal;
                } else {
                    self.block_comment_saw_star = b == b'*';
                }
                Ok(())
            }
            LexState::DefinerCandidate => self.process_definer(b, emit),
        }
    }

    /// Feed a chunk of SQL bytes through the rewriter.
    pub fn push<F>(&mut self, chunk: &[u8], emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        for &b in chunk {
            self.process_byte(b, emit)?;
        }
        Ok(())
    }

    /// Flush any pending lookahead buffer and output buffer at EOF.
    pub fn finish<F>(&mut self, emit: &mut F) -> Result<(), String>
    where
        F: FnMut(&[u8]) -> Result<(), String>,
    {
        match self.state {
            LexState::SawSlash => self.push_byte(b'/', emit)?,
            LexState::SawSlashStar => self.push_slice(b"/*", emit)?,
            LexState::SawDash => self.push_byte(b'-', emit)?,
            LexState::SawDashDash => self.push_slice(b"--", emit)?,
            LexState::DefinerCandidate => {
                if matches!(self.definer_stage, DefinerStage::HostAfterBacktick) {
                    self.definer_buf.clear();
                    self.push_slice(b"DEFINER=CURRENT_USER", emit)?;
                } else {
                    let buffered = std::mem::take(&mut self.definer_buf);
                    self.push_slice(&buffered, emit)?;
                }
            }
            LexState::Normal
            | LexState::SingleQuote
            | LexState::DoubleQuote
            | LexState::Backtick
            | LexState::LineComment
            | LexState::BlockComment => {}
        }
        self.state = LexState::Normal;
        self.flush_out(emit)
    }
}

/// Counting wrapper over a `BufRead` so empty compressed inputs and exact
/// compressed byte counts are detected even when `MultiGzDecoder` reads 0 bytes.
struct CountingBufReader<R> {
    inner: R,
    bytes_read: u64,
}

impl<R: BufRead> CountingBufReader<R> {
    fn new(inner: R) -> Self {
        Self {
            inner,
            bytes_read: 0,
        }
    }
}

impl<R: BufRead> Read for CountingBufReader<R> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        let n = self.inner.read(buf)?;
        self.bytes_read = self.bytes_read.saturating_add(n as u64);
        Ok(n)
    }
}

impl<R: BufRead> BufRead for CountingBufReader<R> {
    fn fill_buf(&mut self) -> io::Result<&[u8]> {
        self.inner.fill_buf()
    }

    fn consume(&mut self, amt: usize) {
        self.bytes_read = self.bytes_read.saturating_add(amt as u64);
        self.inner.consume(amt);
    }
}

/// Stream-decompress a gzipped MySQL dump, enforce `max_decompressed_bytes` on
/// the **decompressed** SQL length, rewrite non-literal `DEFINER` clauses, and
/// invoke `emit` with rewritten SQL chunks.
///
/// Rejects empty compressed streams, truncated gzip streams, CRC/trailer
/// mismatches, trailing non-gzip garbage, and streams exceeding
/// `max_decompressed_bytes`.
pub fn decompress_and_rewrite_mysql_dump<R, F>(
    reader: R,
    max_decompressed_bytes: u64,
    cancelled: &AtomicBool,
    mut emit: F,
) -> Result<u64, String>
where
    R: BufRead,
    F: FnMut(&[u8]) -> Result<(), String>,
{
    let counting = CountingBufReader::new(reader);
    let mut decoder = MultiGzDecoder::new(counting);
    let mut rewriter = DefinerRewriter::new();
    let mut buf = vec![0u8; RESTORE_CHUNK_BYTES];
    let mut decompressed_bytes = 0u64;

    loop {
        if cancelled.load(Ordering::Acquire) {
            return Err("MySQL restore cancelled".to_string());
        }
        let n = decoder
            .read(&mut buf)
            .map_err(|e| format!("corrupt or truncated gzip backup stream: {e}"))?;
        if n == 0 {
            break;
        }
        decompressed_bytes = decompressed_bytes.saturating_add(n as u64);
        if decompressed_bytes > max_decompressed_bytes {
            return Err(format!(
                "decompressed backup SQL exceeded safety limit of {max_decompressed_bytes} bytes"
            ));
        }
        rewriter.push(&buf[..n], &mut emit)?;
    }

    if decoder.into_inner().bytes_read == 0 {
        return Err("backup gzip stream is empty".to_string());
    }
    rewriter.finish(&mut emit)?;
    Ok(decompressed_bytes)
}

/// Adapter exposing a bounded async `mpsc::Receiver<Result<Bytes, String>>` as
/// a synchronous `BufRead` inside `spawn_blocking`.
struct ChannelBufReader {
    rx: mpsc::Receiver<Result<Bytes, String>>,
    current: Bytes,
    pos: usize,
    eof: bool,
    cancelled: Arc<AtomicBool>,
}

impl ChannelBufReader {
    fn new(rx: mpsc::Receiver<Result<Bytes, String>>, cancelled: Arc<AtomicBool>) -> Self {
        Self {
            rx,
            current: Bytes::new(),
            pos: 0,
            eof: false,
            cancelled,
        }
    }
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
                return Err(io::Error::new(
                    io::ErrorKind::Interrupted,
                    "MySQL restore cancelled",
                ));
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

/// Typed error for node-side MySQL logical dump/restore operations.
#[derive(Debug, Error)]
pub enum MysqlNodeError {
    #[error("mysql-dump of service {service_id} in '{container}' failed to {step}: {reason}")]
    DumpExec {
        service_id: i32,
        container: String,
        step: &'static str,
        reason: String,
    },
    #[error(
        "mysql-dump of service {service_id} in '{container}' exited with code {exit_code}: {stderr}"
    )]
    DumpFailed {
        service_id: i32,
        container: String,
        exit_code: i64,
        stderr: String,
    },
    #[error("mysql-dump of service {service_id} in '{container}' produced no output")]
    EmptyDump { service_id: i32, container: String },
    #[error("mysql-dump of service {service_id} in '{container}' was cancelled")]
    Cancelled { service_id: i32, container: String },
    #[error("uploading the dump of MySQL service {service_id}: {source}")]
    Upload {
        service_id: i32,
        #[source]
        source: Box<super::worker_data::WorkerDataError>,
    },
    #[error("MySQL restore in container '{container}' failed to {step}: {reason}")]
    RestoreExec {
        container: String,
        step: &'static str,
        reason: String,
    },
    #[error("MySQL restore in container '{container}' exited with code {exit_code}: {stderr}")]
    RestoreFailed {
        container: String,
        exit_code: i64,
        stderr: String,
    },
    #[error("MySQL restore in container '{container}' was cancelled")]
    RestoreCancelled { container: String },
    #[error("MySQL restore refused: {reason}")]
    Refused { reason: String },
}

/// Parameters for one streaming MySQL logical dump.
#[derive(Debug, Clone)]
pub struct MysqlDump {
    pub service_id: i32,
    pub service_name: String,
    pub container_name: String,
    pub root_password: String,
    pub bucket: String,
    pub key: String,
    pub ssl_mode: &'static str,
}

/// Stream a gzipped `mysqldump` out of `dump.container_name` straight to S3
/// via multipart upload without writing a host temp file.
pub async fn dump_backup(
    docker: &Docker,
    client: S3Client,
    dump: &MysqlDump,
    cancel: &CancellationToken,
) -> Result<u64, MysqlNodeError> {
    let container = dump.container_name.clone();
    let exec_error = |step: &'static str, reason: String| MysqlNodeError::DumpExec {
        service_id: dump.service_id,
        container: container.clone(),
        step,
        reason,
    };
    let shell = build_dump_shell(dump.ssl_mode);
    let env = [format!("MYSQL_PWD={}", dump.root_password)];
    let exec = docker
        .create_exec(
            &container,
            CreateExecOptions {
                cmd: Some(vec!["sh", "-c", shell.as_str()]),
                env: Some(env.iter().map(String::as_str).collect()),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                ..Default::default()
            },
        )
        .await
        .map_err(|error| exec_error("create its exec", error.to_string()))?;
    let StartExecResults::Attached { mut output, .. } = docker
        .start_exec(&exec.id, None)
        .await
        .map_err(|error| exec_error("start its exec", error.to_string()))?
    else {
        return Err(exec_error(
            "attach to its exec",
            "the exec started detached".to_string(),
        ));
    };

    let mut upload = MultipartUpload::start_in(
        client,
        &dump.bucket,
        &dump.key,
        &dump.service_name,
        "application/x-gzip",
    )
    .await
    .map_err(|source| MysqlNodeError::Upload {
        service_id: dump.service_id,
        source: Box::new(source.into()),
    })?;

    let mut stderr = String::new();
    loop {
        let chunk = tokio::select! {
            _ = cancel.cancelled() => {
                upload.abort().await;
                return Err(MysqlNodeError::Cancelled {
                    service_id: dump.service_id,
                    container,
                });
            }
            chunk = output.next() => chunk,
        };
        match chunk {
            None => break,
            Some(Ok(LogOutput::StdOut { message })) => {
                if let Err(source) = upload.write(&message).await {
                    upload.abort().await;
                    return Err(MysqlNodeError::Upload {
                        service_id: dump.service_id,
                        source: Box::new(source.into()),
                    });
                }
            }
            Some(Ok(LogOutput::StdErr { message })) => {
                stderr.push_str(&String::from_utf8_lossy(&message));
                if stderr.len() > 2 * STDERR_CAPTURE_BYTES {
                    stderr = tail(&stderr, STDERR_CAPTURE_BYTES);
                }
            }
            Some(Ok(_)) => {}
            Some(Err(error)) => {
                upload.abort().await;
                return Err(exec_error("read its output", error.to_string()));
            }
        }
    }

    let exit_code = match docker.inspect_exec(&exec.id).await {
        Ok(info) => info.exit_code.unwrap_or(-1),
        Err(error) => {
            upload.abort().await;
            return Err(exec_error("read its exit code", error.to_string()));
        }
    };
    if exit_code != 0 {
        upload.abort().await;
        return Err(MysqlNodeError::DumpFailed {
            service_id: dump.service_id,
            container,
            exit_code,
            stderr: tail(&stderr, STDERR_CAPTURE_BYTES),
        });
    }
    if upload.written() == 0 {
        upload.abort().await;
        return Err(MysqlNodeError::EmptyDump {
            service_id: dump.service_id,
            container,
        });
    }
    if !stderr.trim().is_empty() {
        debug!(container = %container, "mysqldump stderr: {}", stderr.trim());
    }
    upload.finish().await.map_err(|source| MysqlNodeError::Upload {
        service_id: dump.service_id,
        source: Box::new(source.into()),
    })
}

/// Parameters for one streaming MySQL logical restore from S3.
pub struct MysqlRestore<'a> {
    pub s3_client: &'a S3Client,
    pub bucket: &'a str,
    pub key: &'a str,
    pub container_name: &'a str,
    pub root_password: &'a str,
    pub ssl_mode: &'static str,
    pub cancel: &'a CancellationToken,
}

/// Stream a gzipped MySQL logical dump object from S3, decompress and verify
/// gzip integrity + decompressed byte cap in Rust, rewrite non-literal
/// `DEFINER` clauses, and pipe straight into `mysql --binary-mode`.
pub async fn restore_dump(
    docker: &Docker,
    restore: MysqlRestore<'_>,
) -> Result<(), MysqlNodeError> {
    let key = validate_mysql_restore_location(restore.key, restore.bucket)
        .map_err(|reason| MysqlNodeError::Refused { reason })?;
    if restore.cancel.is_cancelled() {
        return Err(MysqlNodeError::RestoreCancelled {
            container: restore.container_name.to_string(),
        });
    }

    let container = restore.container_name.to_string();
    let exec_error = |step: &'static str, reason: String| MysqlNodeError::RestoreExec {
        container: container.clone(),
        step,
        reason,
    };

    let object = tokio::select! {
        _ = restore.cancel.cancelled() => {
            return Err(MysqlNodeError::RestoreCancelled { container });
        }
        res = tokio::time::timeout(
            RESTORE_TIMEOUT,
            restore
                .s3_client
                .get_object()
                .bucket(restore.bucket)
                .key(&key)
                .send(),
        ) => {
            res.map_err(|_| exec_error("fetch backup from S3", "timed out".to_string()))?
                .map_err(|e| exec_error("fetch backup from S3", e.to_string()))?
        }
    };

    let cmd = build_restore_command(restore.ssl_mode);
    let env = [format!("MYSQL_PWD={}", restore.root_password)];
    let exec = docker
        .create_exec(
            &container,
            CreateExecOptions {
                cmd: Some(cmd.iter().map(String::as_str).collect()),
                env: Some(env.iter().map(String::as_str).collect()),
                attach_stdin: Some(true),
                attach_stdout: Some(true),
                attach_stderr: Some(true),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| exec_error("create restore exec", e.to_string()))?;
    let StartExecResults::Attached {
        mut output,
        mut input,
    } = docker
        .start_exec(&exec.id, None)
        .await
        .map_err(|e| exec_error("start restore exec", e.to_string()))?
    else {
        return Err(exec_error(
            "attach to restore exec",
            "the exec started detached".to_string(),
        ));
    };

    let drain_task = tokio::spawn(async move {
        let mut stderr = String::new();
        while let Some(chunk) = output.next().await {
            if let Ok(LogOutput::StdErr { message }) = chunk {
                stderr.push_str(&String::from_utf8_lossy(&message));
                if stderr.len() > 2 * STDERR_CAPTURE_BYTES {
                    stderr = tail(&stderr, STDERR_CAPTURE_BYTES);
                }
            }
        }
        stderr
    });

    let cancel_flag = Arc::new(AtomicBool::new(false));
    let (tx_gz, rx_gz) = mpsc::channel::<Result<Bytes, String>>(RESTORE_CHANNEL_CAPACITY);
    let (tx_sql, mut rx_sql) = mpsc::channel::<Result<Bytes, String>>(RESTORE_CHANNEL_CAPACITY);

    let s3_cancel = restore.cancel.clone();
    let s3_cancel_flag = Arc::clone(&cancel_flag);
    let body_stream = object.body.into_async_read();
    let s3_task = tokio::spawn(async move {
        let mut reader = tokio_util::io::ReaderStream::new(body_stream);
        loop {
            let next = tokio::select! {
                _ = s3_cancel.cancelled() => {
                    s3_cancel_flag.store(true, Ordering::Release);
                    break;
                }
                item = reader.try_next() => item,
            };
            match next {
                Ok(Some(bytes)) => {
                    if tx_gz.send(Ok(bytes)).await.is_err() {
                        break;
                    }
                }
                Ok(None) => break,
                Err(err) => {
                    let _ = tx_gz
                        .send(Err(format!("failed reading S3 backup stream: {err}")))
                        .await;
                    break;
                }
            }
        }
    });

    let decode_cancel_flag = Arc::clone(&cancel_flag);
    let decode_task = tokio::task::spawn_blocking(move || {
        let gz_reader = ChannelBufReader::new(rx_gz, Arc::clone(&decode_cancel_flag));
        let result = decompress_and_rewrite_mysql_dump(
            gz_reader,
            MAX_RESTORE_BYTES,
            &decode_cancel_flag,
            |chunk| {
                tx_sql
                    .blocking_send(Ok(Bytes::copy_from_slice(chunk)))
                    .map_err(|_| "restore consumer stopped".to_string())
            },
        );
        if let Err(err) = &result {
            let _ = tx_sql.blocking_send(Err(err.clone()));
        }
        result
    });

    let deadline = tokio::time::Instant::now() + RESTORE_TIMEOUT;
    let mut cancelled = false;
    let mut write_err: Option<String> = None;
    let mut decompressed_sent = 0u64;
    loop {
        let item = tokio::select! {
            _ = restore.cancel.cancelled() => {
                cancelled = true;
                cancel_flag.store(true, Ordering::Release);
                break;
            }
            _ = tokio::time::sleep_until(deadline) => {
                cancel_flag.store(true, Ordering::Release);
                write_err = Some(format!(
                    "MySQL restore timed out after {}s",
                    RESTORE_TIMEOUT.as_secs()
                ));
                break;
            }
            item = rx_sql.recv() => item,
        };
        match item {
            Some(Ok(sql_bytes)) => {
                decompressed_sent = decompressed_sent.saturating_add(sql_bytes.len() as u64);
                if let Err(err) = input.write_all(&sql_bytes).await {
                    cancel_flag.store(true, Ordering::Release);
                    write_err = Some(format!("failed streaming SQL into MySQL: {err}"));
                    break;
                }
            }
            Some(Err(err)) => {
                cancel_flag.store(true, Ordering::Release);
                write_err = Some(err);
                break;
            }
            None => break,
        }
    }

    drop(rx_sql);
    let _ = input.shutdown().await;
    drop(input);
    s3_task.abort();
    let _ = s3_task.await;
    let decode_res = decode_task
        .await
        .map_err(|e| exec_error("join gzip decoder task", e.to_string()))?;
    let stderr = drain_task.await.unwrap_or_default();

    if cancelled {
        return Err(MysqlNodeError::RestoreCancelled { container });
    }
    if let Some(reason) = write_err {
        return Err(exec_error("stream dump into container", reason));
    }
    if let Err(reason) = decode_res {
        return Err(exec_error("decompress and verify gzip dump", reason));
    }

    let exit_code = docker
        .inspect_exec(&exec.id)
        .await
        .map_err(|e| exec_error("read restore exit code", e.to_string()))?
        .exit_code
        .unwrap_or(-1);
    if exit_code != 0 {
        return Err(MysqlNodeError::RestoreFailed {
            container,
            exit_code,
            stderr: tail(&stderr, STDERR_CAPTURE_BYTES),
        });
    }
    info!(
        container = %container,
        bucket = %restore.bucket,
        key = %key,
        decompressed_bytes = decompressed_sent,
        "Completed streaming MySQL logical restore"
    );
    Ok(())
}

fn tail(text: &str, max: usize) -> String {
    let trimmed = text.trim();
    if trimmed.len() <= max {
        return trimmed.to_string();
    }
    let mut start = trimmed.len() - max;
    while !trimmed.is_char_boundary(start) {
        start += 1;
    }
    format!("…{}", &trimmed[start..])
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::write::GzEncoder;
    use flate2::Compression;
    use std::io::Write;

    fn gzip_bytes(data: &[u8]) -> Vec<u8> {
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(data).expect("write gzip");
        encoder.finish().expect("finish gzip")
    }

    fn rewrite_sql_with_chunk_size(sql: &[u8], chunk_size: usize) -> String {
        let mut rewriter = DefinerRewriter::new();
        let mut out = Vec::new();
        for chunk in sql.chunks(chunk_size) {
            rewriter
                .push(chunk, &mut |b| {
                    out.extend_from_slice(b);
                    Ok(())
                })
                .expect("rewrite chunk");
        }
        rewriter
            .finish(&mut |b| {
                out.extend_from_slice(b);
                Ok(())
            })
            .expect("finish rewrite");
        String::from_utf8(out).expect("valid utf8")
    }

    #[test]
    fn service_root_uses_mysql_prefix() {
        assert_eq!(
            service_root("fleet/", "orders"),
            "fleet/external_services/mysql/orders"
        );
        assert_eq!(
            service_root("", "orders"),
            "external_services/mysql/orders"
        );
    }

    #[test]
    fn restore_location_normalizes_same_bucket_and_rejects_invalid_keys() {
        assert_eq!(
            validate_mysql_restore_location(
                "s3://backups/external_services/mysql/orders/u/dump.sql.gz",
                "backups"
            ),
            Ok("external_services/mysql/orders/u/dump.sql.gz".to_string())
        );
        assert_eq!(
            validate_mysql_restore_location(
                "external_services/mysql/orders/u/dump.sql.gz",
                "backups"
            ),
            Ok("external_services/mysql/orders/u/dump.sql.gz".to_string())
        );
        for bad in [
            "",
            "s3://other/external_services/mysql/orders/u/dump.sql.gz",
            "s3://backups/",
            "s3://backups/../../etc/passwd.sql.gz",
            "../escape/dump.sql.gz",
            "/leading/slash/dump.sql.gz",
            "external_services/mysql/orders/u/dump.sql",
            "external_services/mysql/orders/u/dump.sql.gz\n",
        ] {
            assert!(
                validate_mysql_restore_location(bad, "backups").is_err(),
                "must reject {bad:?}"
            );
        }
    }

    #[test]
    fn effective_ssl_mode_follows_2a_policy() {
        assert_eq!(
            effective_mysql_client_ssl_mode(ServerTlsMode::Available, true),
            "REQUIRED"
        );
        assert_eq!(
            effective_mysql_client_ssl_mode(ServerTlsMode::Required, true),
            "REQUIRED"
        );
        assert_eq!(
            effective_mysql_client_ssl_mode(ServerTlsMode::Available, false),
            "PREFERRED"
        );
        assert_eq!(
            effective_mysql_client_ssl_mode(ServerTlsMode::Off, false),
            "PREFERRED"
        );
    }

    #[test]
    fn dump_shell_uses_required_flags_and_excludes_forbidden_ones() {
        let cmd = build_dump_shell("REQUIRED");
        for required in [
            "--set-gtid-purged=OFF",
            "--single-transaction",
            "--routines",
            "--events",
            "--triggers",
            "--hex-blob",
            "--no-tablespaces",
            "--default-character-set=utf8mb4",
            "--ssl-mode=REQUIRED",
            "'mysql','information_schema','performance_schema','sys'",
            "--databases -- \"$@\"",
        ] {
            assert!(cmd.contains(required), "missing {required} in: {cmd}");
        }
        for forbidden in ["--ssl ", "--skip-ssl", "--compress", "--binary-mode", "MYSQL_PWD", "--password"] {
            assert!(!cmd.contains(forbidden), "forbidden {forbidden} in: {cmd}");
        }
    }

    #[test]
    fn restore_command_executes_mysql_directly_without_shell_pipeline() {
        let cmd = build_restore_command("PREFERRED");
        assert_eq!(
            cmd,
            vec![
                "mysql",
                "--binary-mode",
                "--ssl-mode=PREFERRED",
                "--default-character-set=utf8mb4",
                "-uroot",
            ]
        );
        let req = build_restore_command("REQUIRED");
        assert!(req.iter().any(|a| a == "--ssl-mode=REQUIRED"));
        assert!(!req.iter().any(|a| a.contains("gunzip") || a.contains("sed")));
    }

    #[test]
    fn definer_rewriter_preserves_multiline_insert_and_rewrites_ddl_across_chunk_splits() {
        let input = concat!(
            "CREATE DEFINER = `a``b`@`10.0.%` PROCEDURE `p`() BEGIN SELECT 1; END;\n",
            "/*!50013 DEFINER=`app`@`%` SQL SECURITY DEFINER */\n",
            "CREATE /*!50017 DEFINER=`root`@`localhost`*/ TRIGGER `t` BEFORE INSERT ON `x` FOR EACH ROW SET NEW.a=1;\n",
            "-- DEFINER=`comment`@`%`\n",
            "# DEFINER=`hash`@`%`\n",
            "/* DEFINER=`block`@`%` */\n",
            "INSERT INTO `notes` VALUES (1, 'line1\n/*!50013 DEFINER=`app`@`%`*/\nit''s \\'DEFINER=`esc`@`%`\\'');\n",
            "SELECT \"DEFINER=`dbl`@`%`\", `DEFINER=`id`@`%``, MY_DEFINER=`keep`@`%` FROM `notes`;\n",
        );
        let expected = concat!(
            "CREATE DEFINER=CURRENT_USER PROCEDURE `p`() BEGIN SELECT 1; END;\n",
            "/*!50013 DEFINER=CURRENT_USER SQL SECURITY DEFINER */\n",
            "CREATE /*!50017 DEFINER=CURRENT_USER*/ TRIGGER `t` BEFORE INSERT ON `x` FOR EACH ROW SET NEW.a=1;\n",
            "-- DEFINER=`comment`@`%`\n",
            "# DEFINER=`hash`@`%`\n",
            "/* DEFINER=`block`@`%` */\n",
            "INSERT INTO `notes` VALUES (1, 'line1\n/*!50013 DEFINER=`app`@`%`*/\nit''s \\'DEFINER=`esc`@`%`\\'');\n",
            "SELECT \"DEFINER=`dbl`@`%`\", `DEFINER=`id`@`%``, MY_DEFINER=`keep`@`%` FROM `notes`;\n",
        );
        for chunk_size in [1, 2, 3, 7, 32, input.len()] {
            let rewritten = rewrite_sql_with_chunk_size(input.as_bytes(), chunk_size);
            assert_eq!(rewritten, expected, "mismatch at chunk_size={chunk_size}");
        }
    }

    #[test]
    fn decompress_rejects_empty_truncated_corrupt_and_oversized_gzip() {
        let cancel = AtomicBool::new(false);

        // Empty compressed input must fail.
        assert!(
            decompress_and_rewrite_mysql_dump(&[][..], 1024, &cancel, |_| Ok(())).is_err(),
            "empty gzip must fail"
        );

        let sample = b"CREATE DEFINER=`app`@`%` VIEW `v` AS SELECT 1;\n";
        let gz = gzip_bytes(sample);

        // Valid gzip succeeds and rewrites DEFINER.
        let mut out = Vec::new();
        let written = decompress_and_rewrite_mysql_dump(&gz[..], 1024, &cancel, |chunk| {
            out.extend_from_slice(chunk);
            Ok(())
        })
        .expect("valid gzip should decompress");
        assert_eq!(written, sample.len() as u64);
        assert_eq!(
            String::from_utf8(out).expect("utf8"),
            "CREATE DEFINER=CURRENT_USER VIEW `v` AS SELECT 1;\n"
        );

        // Truncated gzip trailer must fail.
        let truncated = &gz[..gz.len() - 4];
        assert!(
            decompress_and_rewrite_mysql_dump(truncated, 1024, &cancel, |_| Ok(())).is_err(),
            "truncated gzip must fail"
        );

        // Corrupted CRC byte in trailer must fail.
        let mut bad_crc = gz.clone();
        let idx = bad_crc.len() - 6;
        bad_crc[idx] ^= 0xff;
        assert!(
            decompress_and_rewrite_mysql_dump(&bad_crc[..], 1024, &cancel, |_| Ok(())).is_err(),
            "corrupted CRC must fail"
        );

        // Trailing garbage after valid gzip must fail.
        let mut trailing = gz.clone();
        trailing.extend_from_slice(b"not-gzip");
        assert!(
            decompress_and_rewrite_mysql_dump(&trailing[..], 1024, &cancel, |_| Ok(())).is_err(),
            "trailing garbage must fail"
        );

        // Gzip bomb guard enforces decompressed byte limit even when compressed size is tiny.
        let bomb_sql = vec![b'A'; 4096];
        let bomb_gz = gzip_bytes(&bomb_sql);
        assert!(bomb_gz.len() < 256, "test fixture should compress tightly");
        let err = decompress_and_rewrite_mysql_dump(&bomb_gz[..], 1024, &cancel, |_| Ok(()))
            .expect_err("oversized decompressed SQL must fail");
        assert!(err.contains("1024"), "{err}");

        // Cancellation interrupts decompression cleanly.
        let cancelled = AtomicBool::new(true);
        assert!(
            decompress_and_rewrite_mysql_dump(&gz[..], 1024, &cancelled, |_| Ok(())).is_err(),
            "cancelled restore must fail"
        );
    }

    #[test]
    fn parses_five_column_show_binary_log_status_output() {
        let sample = "binlog.000012\t48291\t\t\t\n3e11fa47-71ca-11e1-9e33-c80aa9429562:1-5\n";
        assert_eq!(
            parse_mysql_binlog_status(sample),
            Some(MysqlBinlogCoordinate {
                file: "binlog.000012".to_string(),
                position: "48291".to_string(),
                gtid_executed: "3e11fa47-71ca-11e1-9e33-c80aa9429562:1-5".to_string(),
            })
        );
        assert_eq!(parse_mysql_binlog_status(""), None);
    }
}
