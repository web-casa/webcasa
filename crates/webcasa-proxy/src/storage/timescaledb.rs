// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! TimescaleDB (PostgreSQL) implementation of [`ProxyLogStorage`].
//!
//! This is the DEFAULT backend and preserves the exact prior behaviour: every
//! read method delegates to the existing [`ProxyLogService`] query logic, and
//! the write path inserts batches into the `proxy_logs` hypertable as one
//! `jsonb` row array per statement ([`JsonRowsInsert`]), so the SQL text is
//! the same for every batch size.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Arc;
use webcasa_core::escape::escape_like;

use async_trait::async_trait;
use sea_orm::{
    ConnectionTrait, DatabaseBackend, DatabaseConnection, QueryResult, Statement, TransactionTrait,
    Value,
};
use serde::Serialize;
use std::sync::LazyLock;
use webcasa_core::UtcDateTime;
use webcasa_database::{JsonRowsInsert, JsonRowsInsertError};
use webcasa_entities::proxy_logs;
use tokio::io::AsyncWriteExt;
use tracing::{debug, warn};

use super::{ProxyLogStorage, WriteBatchOutcome};
use crate::handler::proxy_logs::ProxyLogsQuery;
use crate::service::proxy_log_service::{
    AiAgentBreakdownRow, AiAgentTimelineRow, AiPageBreakdownRow, AiStatusBreakdownRow,
    AiTimelineGroupBy, CreateProxyLogRequest, ProjectHealthSummary, ProxyLogService,
    ProxyLogServiceError, StatsFilters, TimeBucketStats,
};
use crate::traffic_aggregation::{
    TrafficAggregationRequest, TrafficAggregationResponse, TrafficAggregationRow, TrafficDimension,
    TrafficDimensionValue, TrafficFilter, TrafficFilterOperator, TrafficMetric,
    TrafficMetricValues, TrafficOrderField, TrafficSortDirection,
};

/// Rows per INSERT statement. Every statement binds the same three
/// parameters whatever its size; this bounds how large one message to the
/// database (and the JSON document built for it) can get.
const TIMESCALE_ROWS_PER_INSERT: usize = 1_000;

/// The exact column list (and order) used by the prior `batch_insert`. Kept
/// verbatim so the INSERT is byte-for-byte identical to the original hard-coded
/// path. NOTE: `trace_id` and `error_group_id` are intentionally omitted here to
/// match the original behaviour (they exist on the entity but were never written
/// by the batch path).
const INSERT_COLUMNS: [&str; 39] = [
    "timestamp",
    "method",
    "path",
    "query_string",
    "host",
    "status_code",
    "response_time_ms",
    "request_source",
    "is_system_request",
    "routing_status",
    "project_id",
    "environment_id",
    "deployment_id",
    "session_id",
    "visitor_id",
    "container_id",
    "upstream_host",
    "error_message",
    "client_ip",
    "user_agent",
    "referrer",
    "request_id",
    "ip_geolocation_id",
    "browser",
    "browser_version",
    "operating_system",
    "device_type",
    "is_bot",
    "bot_name",
    "request_size_bytes",
    "response_size_bytes",
    "cache_status",
    "request_headers",
    "response_headers",
    "created_date",
    "shield_verdict",
    "shield_reasons",
    "ja4",
    "ja4_source",
];

/// Columns set once per statement rather than per row.
const SHARED_COLUMNS: [&str; 2] = ["timestamp", "created_date"];

/// The batch INSERT: one SQL text for every batch size, so each pooled
/// connection prepares and caches it once (see [`JsonRowsInsert`]). Every
/// column in [`INSERT_COLUMNS`] is written, the shared ones as parameters and
/// the rest from [`ProxyLogRow`] objects.
static PROXY_LOG_INSERT: LazyLock<Result<JsonRowsInsert, JsonRowsInsertError>> =
    LazyLock::new(|| {
        let row_columns: Vec<&str> = INSERT_COLUMNS
            .iter()
            .copied()
            .filter(|column| !SHARED_COLUMNS.contains(column))
            .collect();
        JsonRowsInsert::new("proxy_logs", &SHARED_COLUMNS, &row_columns)
    });

/// One `proxy_logs` row as sent to the database, keyed by column name. Its
/// fields are exactly [`INSERT_COLUMNS`] minus [`SHARED_COLUMNS`]
/// (`row_fields_are_the_insert_columns` keeps them in step).
#[derive(Serialize)]
struct ProxyLogRow<'a> {
    method: &'a str,
    path: &'a str,
    query_string: Option<&'a str>,
    host: &'a str,
    status_code: i16,
    response_time_ms: Option<i32>,
    request_source: &'a str,
    is_system_request: bool,
    routing_status: &'a str,
    project_id: Option<i32>,
    environment_id: Option<i32>,
    deployment_id: Option<i32>,
    session_id: Option<i32>,
    visitor_id: Option<i32>,
    container_id: Option<&'a str>,
    upstream_host: Option<&'a str>,
    error_message: Option<&'a str>,
    client_ip: Option<&'a str>,
    user_agent: Option<&'a str>,
    referrer: Option<&'a str>,
    request_id: &'a str,
    ip_geolocation_id: Option<i32>,
    browser: Option<&'a str>,
    browser_version: Option<&'a str>,
    operating_system: Option<&'a str>,
    device_type: Option<&'a str>,
    is_bot: Option<bool>,
    bot_name: Option<&'a str>,
    request_size_bytes: Option<i64>,
    response_size_bytes: Option<i64>,
    cache_status: Option<&'a str>,
    request_headers: Option<&'a serde_json::Value>,
    response_headers: Option<&'a serde_json::Value>,
    shield_verdict: Option<&'a str>,
    shield_reasons: Option<serde_json::Value>,
    ja4: Option<&'a str>,
    ja4_source: Option<&'a str>,
}

impl<'a> From<&'a CreateProxyLogRequest> for ProxyLogRow<'a> {
    fn from(entry: &'a CreateProxyLogRequest) -> Self {
        Self {
            method: &entry.method,
            path: &entry.path,
            query_string: entry.query_string.as_deref(),
            host: &entry.host,
            status_code: entry.status_code,
            response_time_ms: entry.response_time_ms,
            request_source: &entry.request_source,
            is_system_request: entry.is_system_request,
            routing_status: &entry.routing_status,
            project_id: entry.project_id,
            environment_id: entry.environment_id,
            deployment_id: entry.deployment_id,
            session_id: entry.session_id,
            visitor_id: entry.visitor_id,
            container_id: entry.container_id.as_deref(),
            upstream_host: entry.upstream_host.as_deref(),
            error_message: entry.error_message.as_deref(),
            client_ip: entry.client_ip.as_deref(),
            user_agent: entry.user_agent.as_deref(),
            referrer: entry.referrer.as_deref(),
            request_id: &entry.request_id,
            ip_geolocation_id: entry.ip_geolocation_id,
            browser: entry.browser.as_deref(),
            browser_version: entry.browser_version.as_deref(),
            operating_system: entry.operating_system.as_deref(),
            device_type: entry.device_type.as_deref(),
            is_bot: entry.is_bot,
            bot_name: entry.bot_name.as_deref(),
            request_size_bytes: entry.request_size_bytes,
            response_size_bytes: entry.response_size_bytes,
            cache_status: entry.cache_status.as_deref(),
            request_headers: entry.request_headers.as_ref(),
            response_headers: entry.response_headers.as_ref(),
            shield_verdict: entry.shield_verdict.as_deref(),
            shield_reasons: crate::service::proxy_log_service::shield_reasons_to_json(
                &entry.shield_reasons,
            ),
            ja4: entry.ja4.as_deref(),
            ja4_source: entry.ja4_source.as_deref(),
        }
    }
}

/// Foreign-key parents a row of `proxy_logs` pins with `FOR KEY SHARE` while
/// the INSERT runs, in the order they are compared: project, environment,
/// deployment, then the per-visitor rows. `None` sorts first, consistently.
type ParentKey = (
    Option<i32>,
    Option<i32>,
    Option<i32>,
    Option<i32>,
    Option<i32>,
    Option<i32>,
);

fn parent_key(entry: &CreateProxyLogRequest) -> ParentKey {
    (
        entry.project_id,
        entry.environment_id,
        entry.deployment_id,
        entry.session_id,
        entry.visitor_id,
        entry.ip_geolocation_id,
    )
}

/// Indices of `entries` in the order their rows must be inserted.
///
/// Each inserted row makes Postgres run one `SELECT 1 FROM <parent> WHERE id =
/// $n FOR KEY SHARE` per foreign key, in row order, and hold every lock until
/// the statement ends. Those keys are `request_sessions`, `visitor` and
/// `ip_geolocations`; the project, environment and deployment ones were
/// dropped so a project delete no longer cascades into the log, and an edit
/// of those rows no longer contends with log writes at all. A batch in
/// request-arrival order therefore pins sessions, visitors and addresses in
/// an arbitrary, per-batch order. Any transaction that takes a stronger lock
/// on two of those rows in a different order can then close a lock cycle with
/// the batch: Postgres aborts the batch with `40P01 deadlock detected` and
/// the whole batch was lost (issue #1425).
///
/// Sorting by the parent key gives every batch -- from this process, another
/// proxy node, or the next flush -- one consistent lock order for any given
/// set of parents, which removes most of the batch-against-batch cycles. The
/// leading project/environment/deployment components no longer take locks;
/// they only group rows, so session ids are not globally ascending across
/// rows and the sort narrows the window rather than closing it. The sort is
/// stable, so rows that share all parents keep their arrival order. What
/// remains, including an unrelated transaction taking its own locks in the
/// opposite order, cannot be fixed from here and is covered by the bounded
/// retry in `ProxyLogBatchWriter`.
pub(crate) fn fk_lock_order(entries: &[CreateProxyLogRequest]) -> Vec<usize> {
    let mut order: Vec<usize> = (0..entries.len()).collect();
    order.sort_by_key(|&index| parent_key(&entries[index]));
    order
}

/// Async daily-rolling JSONL access-log writer.
///
/// Writes one compact JSON line per HTTP request to `<dir>/YYYY-MM-DD.jsonl`.
/// When no directory is configured, falls back to
/// `std::env::temp_dir().join("webcasa-proxy-logs")`.
pub struct DailyJsonlAccessLogWriter {
    dir: PathBuf,
    write_lock: tokio::sync::Mutex<()>,
}

#[derive(Serialize)]
struct AccessLogJsonlRecord<'a> {
    timestamp: String,
    method: &'a str,
    path: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    query_string: Option<&'a str>,
    host: &'a str,
    status_code: i16,
    #[serde(skip_serializing_if = "Option::is_none")]
    response_time_ms: Option<i32>,
    request_source: &'a str,
    routing_status: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    project_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    environment_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    deployment_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    client_ip: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    user_agent: Option<&'a str>,
    request_id: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    request_size_bytes: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    response_size_bytes: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    cache_status: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    shield_verdict: Option<&'a str>,
}

impl DailyJsonlAccessLogWriter {
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            write_lock: tokio::sync::Mutex::new(()),
        }
    }

    pub fn default_fallback() -> Self {
        Self::new(std::env::temp_dir().join("webcasa-proxy-logs"))
    }

    /// Return the path of the daily JSONL file for `now` (`<dir>/YYYY-MM-DD.jsonl`).
    pub fn file_path_for(&self, now: chrono::DateTime<chrono::Utc>) -> PathBuf {
        self.dir.join(format!("{}.jsonl", now.format("%Y-%m-%d")))
    }

    /// Append a batch of proxy log entries to today's JSONL file.
    pub async fn append_batch(
        &self,
        entries: &[CreateProxyLogRequest],
        now: chrono::DateTime<chrono::Utc>,
    ) -> Result<PathBuf, std::io::Error> {
        let path = self.file_path_for(now);
        if entries.is_empty() {
            return Ok(path);
        }

        let timestamp = now.to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let mut buf = Vec::with_capacity(entries.len() * 256);
        for entry in entries {
            let record = AccessLogJsonlRecord {
                timestamp: timestamp.clone(),
                method: &entry.method,
                path: &entry.path,
                query_string: entry.query_string.as_deref(),
                host: &entry.host,
                status_code: entry.status_code,
                response_time_ms: entry.response_time_ms,
                request_source: &entry.request_source,
                routing_status: &entry.routing_status,
                project_id: entry.project_id,
                environment_id: entry.environment_id,
                deployment_id: entry.deployment_id,
                client_ip: entry.client_ip.as_deref(),
                user_agent: entry.user_agent.as_deref(),
                request_id: &entry.request_id,
                request_size_bytes: entry.request_size_bytes,
                response_size_bytes: entry.response_size_bytes,
                cache_status: entry.cache_status.as_deref(),
                shield_verdict: entry.shield_verdict.as_deref(),
            };
            if let Ok(line) = serde_json::to_vec(&record) {
                buf.extend_from_slice(&line);
                buf.push(b'\n');
            }
        }

        let _guard = self.write_lock.lock().await;
        tokio::fs::create_dir_all(&self.dir).await?;
        let mut file = tokio::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&path)
            .await?;
        file.write_all(&buf).await?;
        file.flush().await?;
        Ok(path)
    }
}

fn status_class_for(status_code: i16) -> &'static str {
    match status_code {
        100..=199 => "1xx",
        200..=299 => "2xx",
        300..=399 => "3xx",
        400..=499 => "4xx",
        500..=599 => "5xx",
        _ => "other",
    }
}

/// Embedded Turso + local daily-rolling JSONL proxy log storage.
///
/// Retains the `TimescaleDbProxyLogStore` type name so downstream callers
/// (`temps-cli`, `ProxyLogService`, `ProxyLogBatchWriter`) keep compiling
/// without signature changes.
pub struct TimescaleDbProxyLogStore {
    db: Arc<DatabaseConnection>,
    /// Internal relay used to dispatch read queries to `ProxyLogService`.
    reader: ProxyLogService,
    /// Daily-rolling local JSONL access-log writer.
    jsonl_writer: Arc<DailyJsonlAccessLogWriter>,
}

impl TimescaleDbProxyLogStore {
    pub fn new(db: Arc<DatabaseConnection>) -> Self {
        let reader = ProxyLogService::new(db.clone());
        Self {
            db,
            reader,
            jsonl_writer: Arc::new(DailyJsonlAccessLogWriter::default_fallback()),
        }
    }

    /// Construct a store writing daily-rolling JSONL access logs into `log_dir`
    /// (typically `<data_dir>/logs/proxy`).
    pub fn with_log_dir(db: Arc<DatabaseConnection>, log_dir: PathBuf) -> Self {
        let reader = ProxyLogService::new(db.clone());
        Self {
            db,
            reader,
            jsonl_writer: Arc::new(DailyJsonlAccessLogWriter::new(log_dir)),
        }
    }

    /// Access the configured daily JSONL writer (useful for diagnostics/tests).
    pub fn jsonl_writer(&self) -> &DailyJsonlAccessLogWriter {
        &self.jsonl_writer
    }

    /// Upsert rolled-up hourly bucket statistics into Turso's `proxy_log_summaries`
    /// table for fast dashboard aggregations.
    pub(crate) async fn upsert_proxy_log_summaries<C: ConnectionTrait>(
        conn: &C,
        entries: &[CreateProxyLogRequest],
        now: chrono::DateTime<chrono::Utc>,
    ) -> Result<(), sea_orm::DbErr> {
        if entries.is_empty() {
            return Ok(());
        }

        #[derive(Default)]
        struct SummaryAcc {
            request_count: i64,
            error_count: i64,
            total_bytes: i64,
            latency_sum: f64,
            latency_count: i64,
        }

        let bucket_start = now.format("%Y-%m-%dT%H:00:00Z").to_string();
        let updated_at = now.to_rfc3339_opts(chrono::SecondsFormat::Micros, true);

        let mut buckets: BTreeMap<(i32, i32, &'static str), SummaryAcc> = BTreeMap::new();
        for entry in entries {
            let key = (
                entry.project_id.unwrap_or(0),
                entry.environment_id.unwrap_or(0),
                status_class_for(entry.status_code),
            );
            let acc = buckets.entry(key).or_default();
            acc.request_count += 1;
            if entry.status_code >= 400 {
                acc.error_count += 1;
            }
            acc.total_bytes += entry.request_size_bytes.unwrap_or(0).max(0)
                + entry.response_size_bytes.unwrap_or(0).max(0);
            if let Some(ms) = entry.response_time_ms {
                acc.latency_sum += f64::from(ms);
                acc.latency_count += 1;
            }
        }

        for ((project_id, environment_id, status_class), acc) in buckets {
            let avg_latency_ms = if acc.latency_count > 0 {
                acc.latency_sum / (acc.latency_count as f64)
            } else {
                0.0
            };
            let stmt = Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "INSERT INTO proxy_log_summaries \
                    (bucket_start, project_id, environment_id, status_class, \
                     request_count, error_count, total_bytes, avg_latency_ms, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) \
                 ON CONFLICT (bucket_start, project_id, environment_id, status_class) DO UPDATE SET \
                    request_count = proxy_log_summaries.request_count + excluded.request_count, \
                    error_count = proxy_log_summaries.error_count + excluded.error_count, \
                    total_bytes = proxy_log_summaries.total_bytes + excluded.total_bytes, \
                    avg_latency_ms = CASE \
                        WHEN (proxy_log_summaries.request_count + excluded.request_count) > 0 \
                        THEN ((proxy_log_summaries.avg_latency_ms * proxy_log_summaries.request_count) \
                              + (excluded.avg_latency_ms * excluded.request_count)) \
                             / CAST(proxy_log_summaries.request_count + excluded.request_count AS REAL) \
                        ELSE 0.0 \
                    END, \
                    updated_at = excluded.updated_at",
                vec![
                    bucket_start.clone().into(),
                    project_id.into(),
                    environment_id.into(),
                    status_class.into(),
                    acc.request_count.into(),
                    acc.error_count.into(),
                    acc.total_bytes.into(),
                    avg_latency_ms.into(),
                    updated_at.clone().into(),
                ],
            );
            conn.execute_raw(stmt).await?;
        }

        Ok(())
    }

    /// Multi-row batch INSERT in [`fk_lock_order`].
    #[cfg(test)]
    async fn batch_insert(&self, entries: &[CreateProxyLogRequest]) -> Result<(), sea_orm::DbErr> {
        self.insert_in_order(entries, fk_lock_order(entries)).await
    }

    /// Insert `entries` as one statement, rows in the order given by `order`.
    #[cfg(test)]
    pub(crate) async fn insert_in_order(
        &self,
        entries: &[CreateProxyLogRequest],
        order: Vec<usize>,
    ) -> Result<(), sea_orm::DbErr> {
        insert_rows(self.db.as_ref(), entries, &order).await
    }
}

/// One `INSERT` of `entries[order[..]]`, rows in that order, on `conn` (the
/// pool, or a transaction that groups several of these).
async fn insert_rows<C: ConnectionTrait>(
    conn: &C,
    entries: &[CreateProxyLogRequest],
    order: &[usize],
) -> Result<(), sea_orm::DbErr> {
    if order.is_empty() {
        return Ok(());
    }
    let insert = PROXY_LOG_INSERT.as_ref().map_err(|error| {
        sea_orm::DbErr::Custom(format!("proxy log INSERT could not be built: {error}"))
    })?;
    let rows: Vec<ProxyLogRow<'_>> = order
        .iter()
        .map(|&index| ProxyLogRow::from(&entries[index]))
        .collect();
    let now = chrono::Utc::now();
    let statement = insert
        .statement(vec![now.into(), now.date_naive().into()], &rows)
        .map_err(|error| sea_orm::DbErr::Custom(error.to_string()))?;
    conn.execute_raw(statement).await?;

    debug!("Batch inserted {} proxy log entries", order.len());
    Ok(())
}

#[async_trait]
impl ProxyLogStorage for TimescaleDbProxyLogStore {
    async fn write_batch(
        &self,
        entries: &[CreateProxyLogRequest],
    ) -> Result<WriteBatchOutcome, ProxyLogServiceError> {
        if entries.is_empty() {
            return Ok(WriteBatchOutcome::default());
        }
        let now = chrono::Utc::now();

        // 1. Append to daily-rolling local JSONL access log (fail-open on I/O errors).
        if let Err(err) = self.jsonl_writer.append_batch(entries, now).await {
            warn!(error = %err, "Failed to append proxy access log JSONL batch (non-fatal)");
        }

        // 2. Write raw entries to `proxy_logs` and roll up into `proxy_log_summaries`
        //    in one transaction so the batch lands atomically.
        let order = fk_lock_order(entries);
        let transaction = self.db.begin().await?;
        let mut fk_violation = false;
        for chunk in order.chunks(TIMESCALE_ROWS_PER_INSERT) {
            if let Err(err) = insert_rows(&transaction, entries, chunk).await {
                if crate::service::proxy_log_service::is_foreign_key_violation(&err) {
                    fk_violation = true;
                    break;
                }
                return Err(err.into());
            }
        }

        if fk_violation {
            // Await rollback before starting recovery so the single-writer
            // SQLite/Turso pool releases the transaction lock immediately and
            // earlier chunks are never double-inserted.
            if let Err(rollback_err) = transaction.rollback().await {
                debug!(
                    error = %rollback_err,
                    "Rollback after proxy_logs FK conflict returned an error (continuing with chunk-splitting recovery)"
                );
            }

            // Recover inside ONE atomic transaction by retrying healthy chunks
            // in bulk and binary-splitting only chunks that contain a stale FK.
            // Any non-FK error rolls back the entire transaction so retries
            // never duplicate rows or diverge from `proxy_log_summaries`.
            let backend = self.db.get_database_backend();
            let recovery_txn = self.db.begin().await?;
            let mut work: Vec<&[usize]> = order.chunks(TIMESCALE_ROWS_PER_INSERT).rev().collect();
            let mut persisted_entries = Vec::with_capacity(entries.len());
            let mut skipped_stale_fk = 0usize;

            while let Some(slice) = work.pop() {
                if slice.is_empty() {
                    continue;
                }
                if backend == DatabaseBackend::Postgres {
                    recovery_txn
                        .execute_unprepared("SAVEPOINT sp_proxy_log_fk")
                        .await?;
                }
                match insert_rows(&recovery_txn, entries, slice).await {
                    Ok(()) => {
                        if backend == DatabaseBackend::Postgres {
                            recovery_txn
                                .execute_unprepared("RELEASE SAVEPOINT sp_proxy_log_fk")
                                .await?;
                        }
                        for &idx in slice {
                            persisted_entries.push(entries[idx].clone());
                        }
                    }
                    Err(err)
                        if crate::service::proxy_log_service::is_foreign_key_violation(&err) =>
                    {
                        if backend == DatabaseBackend::Postgres {
                            recovery_txn
                                .execute_unprepared(
                                    "ROLLBACK TO SAVEPOINT sp_proxy_log_fk; RELEASE SAVEPOINT sp_proxy_log_fk",
                                )
                                .await?;
                        }
                        if slice.len() == 1 {
                            skipped_stale_fk += 1;
                        } else {
                            let mid = slice.len() / 2;
                            work.push(&slice[mid..]);
                            work.push(&slice[..mid]);
                        }
                    }
                    Err(err) => {
                        let _ = recovery_txn.rollback().await;
                        return Err(err.into());
                    }
                }
            }

            if skipped_stale_fk > 0 {
                debug!(
                    dropped = skipped_stale_fk,
                    persisted = persisted_entries.len(),
                    "Skipped stale proxy log entries referencing deleted parent records"
                );
            }

            if !persisted_entries.is_empty() {
                if let Err(err) =
                    Self::upsert_proxy_log_summaries(&recovery_txn, &persisted_entries, now).await
                {
                    let msg = err.to_string();
                    if msg.contains("no such table") {
                        debug!("proxy_log_summaries table absent; skipping rollup ({msg})");
                    } else {
                        let _ = recovery_txn.rollback().await;
                        return Err(err.into());
                    }
                }
            }

            recovery_txn.commit().await?;
            return Ok(WriteBatchOutcome {
                persisted: persisted_entries.len(),
                skipped_stale_fk,
            });
        }

        if let Err(err) = Self::upsert_proxy_log_summaries(&transaction, entries, now).await {
            let msg = err.to_string();
            if msg.contains("no such table") {
                debug!("proxy_log_summaries table absent; skipping rollup ({msg})");
            } else {
                return Err(err.into());
            }
        }
        transaction.commit().await?;
        Ok(WriteBatchOutcome {
            persisted: entries.len(),
            skipped_stale_fk: 0,
        })
    }

    async fn aggregate_traffic(
        &self,
        project_id: i32,
        request: TrafficAggregationRequest,
    ) -> Result<TrafficAggregationResponse, ProxyLogServiceError> {
        request.validate()?;
        let (sql, values, count_sql) = build_traffic_query(project_id, &request)?;
        let count_values = values.clone();
        let transaction = self.db.begin().await?;
        let rows = transaction
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                sql,
                values,
            ))
            .await?;
        let empty_page_total = if rows.is_empty() {
            let row = transaction
                .query_one_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    count_sql,
                    count_values,
                ))
                .await?;
            row.map(|row| row.try_get::<i64>("", "total_groups"))
                .transpose()?
                .map(|value| value.max(0) as u64)
        } else {
            None
        };
        transaction.commit().await?;
        let mut response = traffic_response_from_rows(&request, rows)?;
        if let Some(total_groups) = empty_page_total {
            response.total_groups = total_groups;
            response.total_pages = total_groups.div_ceil(request.page_size);
        }
        Ok(response)
    }

    async fn list_with_filters(
        &self,
        start_date: Option<UtcDateTime>,
        end_date: Option<UtcDateTime>,
        filters: ProxyLogsQuery,
        page: u64,
        page_size: u64,
    ) -> Result<(Vec<proxy_logs::Model>, u64), ProxyLogServiceError> {
        self.reader
            .list_with_filters(start_date, end_date, filters, page, page_size)
            .await
    }

    async fn list_page(
        &self,
        start_date: Option<UtcDateTime>,
        end_date: Option<UtcDateTime>,
        filters: ProxyLogsQuery,
        limit: u64,
    ) -> Result<Vec<proxy_logs::Model>, ProxyLogServiceError> {
        self.reader
            .list_page(start_date, end_date, filters, limit)
            .await
    }

    async fn get_by_id(
        &self,
        id: i32,
        timestamp: Option<UtcDateTime>,
    ) -> Result<Option<proxy_logs::Model>, ProxyLogServiceError> {
        self.reader.get_by_id(id, timestamp).await
    }

    async fn get_by_request_id(
        &self,
        request_id: &str,
        timestamp: Option<UtcDateTime>,
    ) -> Result<Option<proxy_logs::Model>, ProxyLogServiceError> {
        self.reader.get_by_request_id(request_id, timestamp).await
    }

    async fn get_today_count(
        &self,
        filters: Option<StatsFilters>,
    ) -> Result<i64, ProxyLogServiceError> {
        self.reader.get_today_count(filters).await
    }

    async fn get_time_bucket_stats(
        &self,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        bucket_interval: String,
        filters: Option<StatsFilters>,
    ) -> Result<Vec<TimeBucketStats>, ProxyLogServiceError> {
        self.reader
            .get_time_bucket_stats(start_time, end_time, bucket_interval, filters)
            .await
    }

    async fn get_projects_health_summary(
        &self,
        project_ids: &[i32],
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        is_bot: Option<bool>,
    ) -> Result<Vec<ProjectHealthSummary>, ProxyLogServiceError> {
        self.reader
            .get_projects_health_summary(project_ids, start_time, end_time, is_bot)
            .await
    }

    async fn get_ai_agent_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        path: Option<String>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        limit: u64,
    ) -> Result<Vec<AiAgentBreakdownRow>, ProxyLogServiceError> {
        self.reader
            .get_ai_agent_breakdown(
                project_id,
                environment_id,
                path,
                start_time,
                end_time,
                limit,
            )
            .await
    }

    async fn get_ai_page_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        path: Option<String>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        limit: u64,
    ) -> Result<Vec<AiPageBreakdownRow>, ProxyLogServiceError> {
        self.reader
            .get_ai_page_breakdown(
                project_id,
                environment_id,
                path,
                start_time,
                end_time,
                limit,
            )
            .await
    }

    async fn get_ai_agent_timeline(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        bucket_interval: String,
        group_by: AiTimelineGroupBy,
    ) -> Result<Vec<AiAgentTimelineRow>, ProxyLogServiceError> {
        self.reader
            .get_ai_agent_timeline(
                project_id,
                environment_id,
                start_time,
                end_time,
                bucket_interval,
                group_by,
            )
            .await
    }

    async fn get_ai_status_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
    ) -> Result<Vec<AiStatusBreakdownRow>, ProxyLogServiceError> {
        self.reader
            .get_ai_status_breakdown(project_id, environment_id, start_time, end_time)
            .await
    }
}

fn sqlite_dimension_expression(dimension: TrafficDimension) -> &'static str {
    match dimension {
        TrafficDimension::ClientIp => "NULLIF(client_ip, '')",
        TrafficDimension::Method => "method",
        TrafficDimension::Path => "path",
        TrafficDimension::Host => "host",
        TrafficDimension::StatusCode => "status_code",
        TrafficDimension::StatusClass => {
            "CASE WHEN status_code BETWEEN 100 AND 599 THEN CAST(status_code / 100 AS TEXT) || 'xx' ELSE 'other' END"
        }
        TrafficDimension::EnvironmentId => "environment_id",
        TrafficDimension::DeploymentId => "deployment_id",
        TrafficDimension::RequestSource => "request_source",
        TrafficDimension::IsBot => "is_bot",
        TrafficDimension::Browser => "NULLIF(browser, '')",
        TrafficDimension::OperatingSystem => "NULLIF(operating_system, '')",
        TrafficDimension::DeviceType => "NULLIF(device_type, '')",
        TrafficDimension::CacheStatus => "NULLIF(cache_status, '')",
        TrafficDimension::Referrer => "NULLIF(referrer, '')",
    }
}

fn metric_alias(metric: TrafficMetric) -> &'static str {
    match metric {
        TrafficMetric::Requests => "requests",
        TrafficMetric::Errors => "errors",
        TrafficMetric::ErrorRate => "error_rate",
        TrafficMetric::LatencyAvg => "latency_avg_ms",
        TrafficMetric::LatencyMin => "latency_min_ms",
        TrafficMetric::LatencyMax => "latency_max_ms",
        TrafficMetric::LatencyP50 => "latency_p50_ms",
        TrafficMetric::LatencyP95 => "latency_p95_ms",
        TrafficMetric::LatencyP99 => "latency_p99_ms",
        TrafficMetric::UniqueIps => "unique_ips",
        TrafficMetric::UniquePaths => "unique_paths",
        TrafficMetric::BotRequests => "bot_requests",
        TrafficMetric::RobotsTxtRequests => "robots_txt_requests",
        TrafficMetric::LastSeen => "last_seen",
    }
}

fn sqlite_metric_expression(metric: TrafficMetric) -> &'static str {
    match metric {
        TrafficMetric::Requests => "COUNT(*)",
        TrafficMetric::Errors => "COALESCE(SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END), 0)",
        TrafficMetric::ErrorRate => {
            "CAST(COALESCE(SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END), 0) AS REAL) / NULLIF(CAST(COUNT(*) AS REAL), 0.0)"
        }
        TrafficMetric::LatencyAvg => "AVG(CAST(response_time_ms AS REAL))",
        TrafficMetric::LatencyMin => "CAST(MIN(response_time_ms) AS REAL)",
        TrafficMetric::LatencyMax => "CAST(MAX(response_time_ms) AS REAL)",
        // SQLite/Turso lacks ordered-set `PERCENTILE_CONT`; approximate cleanly
        // without failing the query.
        TrafficMetric::LatencyP50 => "AVG(CAST(response_time_ms AS REAL))",
        TrafficMetric::LatencyP95 => "CAST(MAX(response_time_ms) AS REAL)",
        TrafficMetric::LatencyP99 => "CAST(MAX(response_time_ms) AS REAL)",
        TrafficMetric::UniqueIps => "COUNT(DISTINCT NULLIF(client_ip, ''))",
        TrafficMetric::UniquePaths => "COUNT(DISTINCT path)",
        TrafficMetric::BotRequests => "COALESCE(SUM(CASE WHEN is_bot = 1 THEN 1 ELSE 0 END), 0)",
        TrafficMetric::RobotsTxtRequests => {
            "COALESCE(SUM(CASE WHEN path = '/robots.txt' THEN 1 ELSE 0 END), 0)"
        }
        TrafficMetric::LastSeen => "MAX(timestamp)",
    }
}

fn null_metric_expression(_metric: TrafficMetric) -> &'static str {
    "NULL"
}

fn bind_filter_value(
    dimension: TrafficDimension,
    raw: &str,
) -> Result<Value, ProxyLogServiceError> {
    match dimension {
        TrafficDimension::StatusCode => raw.parse::<i16>().map(Value::from).map_err(|_| {
            ProxyLogServiceError::InvalidFilter(format!(
                "status_code filter value '{raw}' is not a valid HTTP status"
            ))
        }),
        TrafficDimension::EnvironmentId | TrafficDimension::DeploymentId => {
            raw.parse::<i32>().map(Value::from).map_err(|_| {
                ProxyLogServiceError::InvalidFilter(format!(
                    "{} filter value '{raw}' is not a valid integer",
                    dimension.api_name()
                ))
            })
        }
        TrafficDimension::IsBot => raw.parse::<bool>().map(Value::from).map_err(|_| {
            ProxyLogServiceError::InvalidFilter(format!(
                "is_bot filter value '{raw}' must be true or false"
            ))
        }),
        _ => Ok(raw.to_owned().into()),
    }
}

fn append_sqlite_filter(
    filter: &TrafficFilter,
    conditions: &mut Vec<String>,
    values: &mut Vec<Value>,
) -> Result<(), ProxyLogServiceError> {
    let expression = sqlite_dimension_expression(filter.dimension);
    let mut push_value = |raw: &str| -> Result<String, ProxyLogServiceError> {
        values.push(bind_filter_value(filter.dimension, raw)?);
        Ok(format!("?{}", values.len()))
    };

    let condition = match filter.operator {
        TrafficFilterOperator::Eq | TrafficFilterOperator::NotEq => {
            let placeholder = push_value(&filter.values[0])?;
            let operator = if filter.operator == TrafficFilterOperator::Eq {
                "="
            } else {
                "<>"
            };
            format!("{expression} {operator} {placeholder}")
        }
        TrafficFilterOperator::Contains | TrafficFilterOperator::StartsWith => {
            let escaped = escape_like(&filter.values[0]);
            let pattern = if filter.operator == TrafficFilterOperator::Contains {
                format!("%{escaped}%")
            } else {
                format!("{escaped}%")
            };
            let placeholder = push_value(&pattern)?;
            format!("LOWER(CAST({expression} AS TEXT)) LIKE LOWER({placeholder}) ESCAPE '\\'")
        }
        TrafficFilterOperator::In => {
            let placeholders = filter
                .values
                .iter()
                .map(|raw| push_value(raw))
                .collect::<Result<Vec<_>, _>>()?;
            format!("{expression} IN ({})", placeholders.join(", "))
        }
    };
    conditions.push(condition);
    Ok(())
}

fn build_traffic_query(
    project_id: i32,
    request: &TrafficAggregationRequest,
) -> Result<(String, Vec<Value>, String), ProxyLogServiceError> {
    let mut values = vec![
        project_id.into(),
        request.start_time.into(),
        request.end_time.into(),
    ];
    let mut conditions = vec![
        "project_id = ?1".to_string(),
        "timestamp >= ?2".to_string(),
        "timestamp < ?3".to_string(),
    ];
    if let Some(environment_id) = request.environment_id {
        values.push(environment_id.into());
        conditions.push(format!("environment_id = ?{}", values.len()));
    }
    if !request.include_synthetic {
        conditions.push("request_source <> 'temps_monitor'".to_string());
        conditions.push("COALESCE(user_agent, '') NOT LIKE 'Temps-Status-Monitor/%'".to_string());
    }
    for filter in &request.filters {
        append_sqlite_filter(filter, &mut conditions, &mut values)?;
    }

    let mut dimension_selects = Vec::with_capacity(4);
    let mut groups = Vec::with_capacity(request.dimensions.len());
    for index in 0..4 {
        if let Some(dimension) = request.dimensions.get(index).copied() {
            let expression = sqlite_dimension_expression(dimension);
            dimension_selects.push(format!("CAST({expression} AS TEXT) AS d{index}"));
            groups.push(expression);
        } else {
            dimension_selects.push(format!("NULL AS d{index}"));
        }
    }

    let all_metrics = [
        TrafficMetric::Requests,
        TrafficMetric::Errors,
        TrafficMetric::ErrorRate,
        TrafficMetric::LatencyAvg,
        TrafficMetric::LatencyMin,
        TrafficMetric::LatencyMax,
        TrafficMetric::LatencyP50,
        TrafficMetric::LatencyP95,
        TrafficMetric::LatencyP99,
        TrafficMetric::UniqueIps,
        TrafficMetric::UniquePaths,
        TrafficMetric::BotRequests,
        TrafficMetric::RobotsTxtRequests,
        TrafficMetric::LastSeen,
    ];
    let metric_selects = all_metrics.map(|metric| {
        let expression = if request.metrics.contains(&metric) {
            sqlite_metric_expression(metric)
        } else {
            null_metric_expression(metric)
        };
        format!("{expression} AS {}", metric_alias(metric))
    });

    let mut orders = request
        .order_by
        .iter()
        .map(|order| {
            let field = match order.field {
                TrafficOrderField::Dimension(dimension) => {
                    let index = request
                        .dimensions
                        .iter()
                        .position(|candidate| *candidate == dimension)
                        .unwrap_or(0);
                    format!("d{index}")
                }
                TrafficOrderField::Metric(metric) => metric_alias(metric).to_string(),
            };
            let direction = match order.direction {
                TrafficSortDirection::Asc => "ASC",
                TrafficSortDirection::Desc => "DESC",
            };
            format!("{field} {direction} NULLS LAST")
        })
        .collect::<Vec<_>>();
    if orders.is_empty() {
        let metric = request
            .metrics
            .first()
            .copied()
            .unwrap_or(TrafficMetric::Requests);
        orders.push(format!("{} DESC NULLS LAST", metric_alias(metric)));
    }
    for index in 0..request.dimensions.len() {
        let prefix = format!("d{index} ");
        if !orders.iter().any(|order| order.starts_with(&prefix)) {
            orders.push(format!("d{index} ASC NULLS LAST"));
        }
    }
    let order = orders.join(", ");
    let offset = (request.page - 1).saturating_mul(request.page_size);
    let selects = dimension_selects
        .into_iter()
        .chain(metric_selects)
        .collect::<Vec<_>>()
        .join(",\n                ");
    let sql = format!(
        "SELECT {selects}, COUNT(*) OVER() AS total_groups\n\
         FROM proxy_logs\n\
         WHERE {conditions}\n\
         {group_by}\n\
         ORDER BY {order}\n\
         LIMIT {limit} OFFSET {offset}",
        conditions = conditions.join(" AND "),
        group_by = if groups.is_empty() {
            String::new()
        } else {
            format!("GROUP BY {}", groups.join(", "))
        },
        limit = request.page_size,
    );
    let count_sql = if groups.is_empty() {
        "SELECT 1 AS total_groups".to_string()
    } else {
        format!(
            "SELECT COUNT(*) AS total_groups FROM (SELECT 1 FROM proxy_logs WHERE {conditions} GROUP BY {groups}) grouped",
            conditions = conditions.join(" AND "),
            groups = groups.join(", "),
        )
    };
    Ok((sql, values, count_sql))
}

fn traffic_response_from_rows(
    request: &TrafficAggregationRequest,
    rows: Vec<QueryResult>,
) -> Result<TrafficAggregationResponse, ProxyLogServiceError> {
    let total_groups = rows
        .first()
        .map(|row| row.try_get::<i64>("", "total_groups"))
        .transpose()?
        .unwrap_or(0)
        .max(0) as u64;
    let mut result = Vec::with_capacity(rows.len());
    for row in rows {
        let mut dimensions = Vec::with_capacity(request.dimensions.len());
        for (index, dimension) in request.dimensions.iter().copied().enumerate() {
            dimensions.push(TrafficDimensionValue {
                dimension,
                value: row.try_get("", &format!("d{index}"))?,
            });
        }
        result.push(TrafficAggregationRow {
            dimensions,
            metrics: TrafficMetricValues {
                requests: row.try_get("", "requests")?,
                errors: row.try_get("", "errors")?,
                error_rate: row.try_get("", "error_rate")?,
                latency_avg_ms: row.try_get("", "latency_avg_ms")?,
                latency_min_ms: row.try_get("", "latency_min_ms")?,
                latency_max_ms: row.try_get("", "latency_max_ms")?,
                latency_p50_ms: row.try_get("", "latency_p50_ms")?,
                latency_p95_ms: row.try_get("", "latency_p95_ms")?,
                latency_p99_ms: row.try_get("", "latency_p99_ms")?,
                unique_ips: row.try_get("", "unique_ips")?,
                unique_paths: row.try_get("", "unique_paths")?,
                bot_requests: row.try_get("", "bot_requests")?,
                robots_txt_requests: row.try_get("", "robots_txt_requests")?,
                last_seen: row.try_get("", "last_seen")?,
            },
        });
    }
    let total_pages = total_groups.div_ceil(request.page_size);
    Ok(TrafficAggregationResponse {
        rows: result,
        total_groups,
        page: request.page,
        page_size: request.page_size,
        total_pages,
        dimensions: request.dimensions.clone(),
        metrics: request.metrics.clone(),
        synthetic_excluded: !request.include_synthetic,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::traffic_aggregation::TrafficOrderBy;
    use chrono::Utc;

    fn make_store() -> TimescaleDbProxyLogStore {
        let db = Arc::new(DatabaseConnection::default());
        TimescaleDbProxyLogStore::new(db)
    }

    #[tokio::test]
    async fn test_batch_insert_empty_is_noop() {
        let store = make_store();
        // Empty batch must short-circuit without touching the (disconnected) db.
        let result = store.batch_insert(&[]).await;
        assert!(result.is_ok());
    }

    fn entry_with_parents(
        request_id: &str,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        deployment_id: Option<i32>,
    ) -> CreateProxyLogRequest {
        CreateProxyLogRequest {
            method: "GET".to_string(),
            path: "/".to_string(),
            query_string: None,
            host: "app.example.test".to_string(),
            status_code: 200,
            response_time_ms: Some(1),
            request_source: "proxy".to_string(),
            is_system_request: false,
            routing_status: "routed".to_string(),
            project_id,
            environment_id,
            deployment_id,
            session_id: None,
            visitor_id: None,
            visitor_uuid: None,
            session_uuid: None,
            container_id: None,
            upstream_host: None,
            error_message: None,
            client_ip: None,
            user_agent: None,
            referrer: None,
            request_id: request_id.to_string(),
            ip_geolocation_id: None,
            browser: None,
            browser_version: None,
            operating_system: None,
            device_type: None,
            is_bot: None,
            bot_name: None,
            request_size_bytes: None,
            response_size_bytes: None,
            cache_status: None,
            request_headers: None,
            response_headers: None,
            trace_id: None,
            error_group_id: None,
            shield_verdict: None,
            shield_reasons: Vec::new(),
            ja4: None,
            ja4_source: None,
        }
    }

    fn ordered_request_ids(entries: &[CreateProxyLogRequest]) -> Vec<&str> {
        fk_lock_order(entries)
            .into_iter()
            .map(|index| entries[index].request_id.as_str())
            .collect()
    }

    #[test]
    fn fk_lock_order_sorts_by_project_then_environment_then_deployment() {
        let entries = vec![
            entry_with_parents("e2-d9", Some(1), Some(2), Some(9)),
            entry_with_parents("p2", Some(2), Some(1), Some(1)),
            entry_with_parents("e1-d5", Some(1), Some(1), Some(5)),
            entry_with_parents("e2-d3", Some(1), Some(2), Some(3)),
        ];
        assert_eq!(
            ordered_request_ids(&entries),
            vec!["e1-d5", "e2-d3", "e2-d9", "p2"]
        );
    }

    #[test]
    fn fk_lock_order_is_independent_of_arrival_order() {
        // Two batches holding the same rows in opposite arrival order must lock
        // the parents in the same sequence; that is the whole point.
        let forward = vec![
            entry_with_parents("a", Some(1), Some(1), Some(1)),
            entry_with_parents("b", Some(1), Some(2), Some(2)),
            entry_with_parents("c", Some(2), Some(3), Some(3)),
        ];
        let reversed: Vec<CreateProxyLogRequest> = forward.iter().rev().cloned().collect();
        assert_eq!(
            ordered_request_ids(&forward),
            ordered_request_ids(&reversed)
        );
    }

    #[test]
    fn fk_lock_order_puts_unrouted_rows_first_and_keeps_arrival_order_on_ties() {
        let entries = vec![
            entry_with_parents("routed", Some(4), Some(4), Some(4)),
            entry_with_parents("unrouted-1", None, None, None),
            entry_with_parents("project-only", Some(4), None, None),
            entry_with_parents("unrouted-2", None, None, None),
        ];
        assert_eq!(
            ordered_request_ids(&entries),
            vec!["unrouted-1", "unrouted-2", "project-only", "routed"]
        );
    }

    #[test]
    fn fk_lock_order_covers_every_row_exactly_once() {
        let entries: Vec<CreateProxyLogRequest> = (0..50)
            .map(|i| entry_with_parents(&format!("r{i}"), Some(i % 3), Some(i % 7), Some(i % 5)))
            .collect();
        let mut order = fk_lock_order(&entries);
        order.sort_unstable();
        assert_eq!(order, (0..entries.len()).collect::<Vec<_>>());
        assert!(fk_lock_order(&[]).is_empty());
    }

    #[test]
    fn test_insert_columns_are_39() {
        // Regression guard: the prior batch_insert wrote exactly 35 columns;
        // Shield's verdict and reasons and the JA4 and its source (ADR 066)
        // make 39. trace_id / error_group_id are intentionally excluded.
        assert_eq!(INSERT_COLUMNS.len(), 39);
        assert!(!INSERT_COLUMNS.contains(&"trace_id"));
        assert!(!INSERT_COLUMNS.contains(&"error_group_id"));
        assert!(!INSERT_COLUMNS.contains(&"id"));
    }

    /// Every serialized row carries exactly the per-row columns, so the row
    /// struct and the column list cannot drift apart.
    #[test]
    fn row_fields_are_the_insert_columns() {
        let entry = entry_with_parents("cols", Some(1), Some(2), Some(3));
        let row = serde_json::to_value(ProxyLogRow::from(&entry)).unwrap();
        let mut keys: Vec<&str> = row
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        let mut expected: Vec<&str> = INSERT_COLUMNS
            .iter()
            .copied()
            .filter(|column| !SHARED_COLUMNS.contains(column))
            .collect();
        expected.sort_unstable();
        assert_eq!(keys, expected);
    }

    /// The statement text is the same for one row and for a full chunk, so a
    /// pooled connection caches a single prepared statement for the writer.
    #[test]
    fn the_insert_sql_does_not_depend_on_the_batch_size() {
        let insert = PROXY_LOG_INSERT.as_ref().expect("proxy log insert builds");
        let sql = insert.sql();
        assert!(sql.starts_with(
            "INSERT INTO \"proxy_logs\" (\"timestamp\", \"created_date\", \"method\""
        ));
        assert!(sql.contains("ORDER BY e.key"), "rows keep the lock order");
        assert!(
            !sql.contains("?4"),
            "three parameters whatever the size: {sql}"
        );
    }

    #[test]
    fn test_store_constructs() {
        let _store = make_store();
    }

    /// The not-found report (ADR 109 D1) groups 404s by path and by the page
    /// that linked to them. An empty `Referer` must group as null so that
    /// "no referrer" can be filtered out rather than ranked as a source.
    #[test]
    fn traffic_query_groups_by_referrer_with_empty_values_as_null() {
        let request = TrafficAggregationRequest {
            start_time: chrono::Utc::now() - chrono::Duration::days(7),
            end_time: chrono::Utc::now(),
            environment_id: None,
            dimensions: vec![TrafficDimension::Path, TrafficDimension::Referrer],
            metrics: vec![TrafficMetric::Requests],
            filters: vec![
                TrafficFilter {
                    dimension: TrafficDimension::StatusCode,
                    operator: TrafficFilterOperator::Eq,
                    values: vec!["404".to_string()],
                },
                TrafficFilter {
                    dimension: TrafficDimension::Referrer,
                    operator: TrafficFilterOperator::NotEq,
                    values: vec![String::new()],
                },
            ],
            order_by: Vec::new(),
            include_synthetic: false,
            page: 1,
            page_size: 20,
        };
        let (sql, values, count_sql) = build_traffic_query(7, &request).expect("valid query");
        assert!(sql.contains("CAST(NULLIF(referrer, '') AS TEXT) AS d1"));
        assert!(sql.contains("GROUP BY path, NULLIF(referrer, '')"));
        assert!(sql.contains("status_code = ?4"));
        assert!(sql.contains("NULLIF(referrer, '') <> ?5"));
        assert!(count_sql.contains("GROUP BY path, NULLIF(referrer, '')"));
        assert_eq!(values.len(), 5);
    }

    #[test]
    fn traffic_query_supports_multi_dimension_metrics_and_excludes_monitor() {
        let mut request = TrafficAggregationRequest {
            start_time: chrono::Utc::now() - chrono::Duration::hours(1),
            end_time: chrono::Utc::now(),
            environment_id: Some(3),
            dimensions: vec![TrafficDimension::ClientIp, TrafficDimension::Path],
            metrics: vec![
                TrafficMetric::Requests,
                TrafficMetric::LatencyMin,
                TrafficMetric::LatencyMax,
                TrafficMetric::BotRequests,
                TrafficMetric::RobotsTxtRequests,
                TrafficMetric::ErrorRate,
            ],
            filters: vec![TrafficFilter {
                dimension: TrafficDimension::Path,
                operator: TrafficFilterOperator::Eq,
                values: vec!["/api/health' OR TRUE --".to_string()],
            }],
            order_by: vec![TrafficOrderBy {
                field: TrafficOrderField::Metric(TrafficMetric::ErrorRate),
                direction: TrafficSortDirection::Asc,
            }],
            include_synthetic: false,
            page: 1,
            page_size: 20,
        };
        let (sql, values, _count_sql) = build_traffic_query(7, &request).expect("valid query");
        assert!(sql.contains("CAST(NULLIF(client_ip, '') AS TEXT) AS d0"));
        assert!(sql.contains("CAST(path AS TEXT) AS d1"));
        assert!(sql.contains("CAST(MIN(response_time_ms) AS REAL)"));
        assert!(sql.contains("CAST(MAX(response_time_ms) AS REAL)"));
        assert!(sql.contains("SUM(CASE WHEN is_bot = 1 THEN 1 ELSE 0 END)"));
        assert!(sql.contains("SUM(CASE WHEN path = '/robots.txt' THEN 1 ELSE 0 END)"));
        assert!(sql.contains("request_source <> 'temps_monitor'"));
        assert!(sql.contains("Temps-Status-Monitor/%"));
        assert!(sql
            .contains("ORDER BY error_rate ASC NULLS LAST, d0 ASC NULLS LAST, d1 ASC NULLS LAST"));
        assert!(!sql.contains("OR TRUE"), "filter values must remain bound");
        assert_eq!(values.len(), 5);

        request.order_by[0].direction = TrafficSortDirection::Desc;
        let (sql, _, _) = build_traffic_query(7, &request).expect("valid descending query");
        assert!(sql
            .contains("ORDER BY error_rate DESC NULLS LAST, d0 ASC NULLS LAST, d1 ASC NULLS LAST"));
    }

    #[tokio::test]
    async fn daily_jsonl_and_proxy_log_summaries_rollup_round_trip() {
        let db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open in-memory Turso");
        db.execute_unprepared(
            r#"
            CREATE TABLE IF NOT EXISTS "proxy_logs" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "timestamp" TEXT NOT NULL,
                "method" TEXT NOT NULL,
                "path" TEXT NOT NULL,
                "query_string" TEXT,
                "host" TEXT NOT NULL,
                "status_code" INTEGER NOT NULL,
                "response_time_ms" INTEGER,
                "request_source" TEXT NOT NULL,
                "is_system_request" INTEGER NOT NULL,
                "routing_status" TEXT NOT NULL,
                "project_id" INTEGER,
                "environment_id" INTEGER,
                "deployment_id" INTEGER,
                "session_id" INTEGER,
                "visitor_id" INTEGER,
                "container_id" TEXT,
                "upstream_host" TEXT,
                "error_message" TEXT,
                "client_ip" TEXT,
                "user_agent" TEXT,
                "referrer" TEXT,
                "request_id" TEXT NOT NULL,
                "ip_geolocation_id" INTEGER,
                "browser" TEXT,
                "browser_version" TEXT,
                "operating_system" TEXT,
                "device_type" TEXT,
                "is_bot" INTEGER,
                "bot_name" TEXT,
                "request_size_bytes" INTEGER,
                "response_size_bytes" INTEGER,
                "cache_status" TEXT,
                "request_headers" TEXT,
                "response_headers" TEXT,
                "created_date" TEXT NOT NULL,
                "trace_id" TEXT,
                "error_group_id" INTEGER,
                "shield_verdict" TEXT,
                "shield_reasons" TEXT,
                "ja4" TEXT,
                "ja4_source" TEXT
            );
            CREATE TABLE IF NOT EXISTS "proxy_log_summaries" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "bucket_start" TEXT NOT NULL,
                "project_id" INTEGER,
                "environment_id" INTEGER,
                "status_class" TEXT NOT NULL,
                "request_count" INTEGER NOT NULL DEFAULT 0,
                "error_count" INTEGER NOT NULL DEFAULT 0,
                "total_bytes" INTEGER NOT NULL DEFAULT 0,
                "avg_latency_ms" REAL NOT NULL DEFAULT 0.0,
                "updated_at" TEXT NOT NULL,
                UNIQUE("bucket_start", "project_id", "environment_id", "status_class")
            );
            "#,
        )
        .await
        .expect("create proxy_logs + proxy_log_summaries");

        let tmp = temp_dir::TempDir::new().expect("temp dir");
        let log_dir = tmp.path().join("logs").join("proxy");
        let store = TimescaleDbProxyLogStore::with_log_dir(db.clone(), log_dir.clone());

        let mut ok_req = entry_with_parents("req-1", Some(42), Some(7), Some(1));
        ok_req.status_code = 200;
        ok_req.response_time_ms = Some(20);
        ok_req.response_size_bytes = Some(512);
        ok_req.client_ip = Some("203.0.113.10".to_string());

        let mut err_req = entry_with_parents("req-2", Some(42), Some(7), Some(1));
        err_req.status_code = 502;
        err_req.response_time_ms = Some(100);
        err_req.response_size_bytes = Some(128);
        err_req.client_ip = Some("203.0.113.10".to_string());

        store
            .write_batch(&[ok_req.clone(), err_req])
            .await
            .expect("first write_batch");

        // Second batch in the same hour updates existing 2xx rollup atomically.
        let mut ok_req2 = ok_req;
        ok_req2.request_id = "req-3".to_string();
        ok_req2.response_time_ms = Some(40);
        ok_req2.response_size_bytes = Some(488);
        store
            .write_batch(&[ok_req2])
            .await
            .expect("second write_batch");

        // 1. Verify daily-rolling JSONL access log file contains all 3 lines.
        let today_path = store.jsonl_writer().file_path_for(Utc::now());
        let contents = std::fs::read_to_string(&today_path).expect("read daily jsonl");
        let lines: Vec<&str> = contents.lines().collect();
        assert_eq!(lines.len(), 3, "expected 3 JSONL records in {today_path:?}");
        let parsed: serde_json::Value =
            serde_json::from_str(lines[0]).expect("valid JSON line");
        assert_eq!(parsed["request_id"], "req-1");
        assert_eq!(parsed["status_code"], 200);

        // 2. Verify proxy_log_summaries rolled up counts, bytes, and weighted latency.
        let rows = db
            .query_all_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT status_class, request_count, error_count, total_bytes, avg_latency_ms \
                 FROM proxy_log_summaries WHERE project_id = 42 AND environment_id = 7 \
                 ORDER BY status_class ASC"
                    .to_string(),
            ))
            .await
            .expect("query proxy_log_summaries");
        assert_eq!(rows.len(), 2, "expected 2xx and 5xx summary rows");

        assert_eq!(rows[0].try_get::<String>("", "status_class").unwrap(), "2xx");
        assert_eq!(rows[0].try_get::<i64>("", "request_count").unwrap(), 2);
        assert_eq!(rows[0].try_get::<i64>("", "error_count").unwrap(), 0);
        assert_eq!(rows[0].try_get::<i64>("", "total_bytes").unwrap(), 1000);
        let avg_2xx: f64 = rows[0].try_get("", "avg_latency_ms").unwrap();
        assert!((avg_2xx - 30.0).abs() < 1e-6, "weighted avg (20+40)/2 = 30, got {avg_2xx}");

        assert_eq!(rows[1].try_get::<String>("", "status_class").unwrap(), "5xx");
        assert_eq!(rows[1].try_get::<i64>("", "request_count").unwrap(), 1);
        assert_eq!(rows[1].try_get::<i64>("", "error_count").unwrap(), 1);
        assert_eq!(rows[1].try_get::<i64>("", "total_bytes").unwrap(), 128);
        let avg_5xx: f64 = rows[1].try_get("", "avg_latency_ms").unwrap();
        assert!((avg_5xx - 100.0).abs() < 1e-6);

        // 3. Verify time-bucket stats and traffic aggregation work on Turso.
        let start = Utc::now() - chrono::Duration::hours(1);
        let end = Utc::now() + chrono::Duration::hours(1);
        let buckets = store
            .get_time_bucket_stats(start, end, "1 hour".to_string(), None)
            .await
            .expect("get_time_bucket_stats");
        let total_reqs: i64 = buckets.iter().map(|b| b.request_count).sum();
        assert_eq!(total_reqs, 3);
    }
}
