// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use async_trait::async_trait;
use chrono::{DateTime, Duration, SecondsFormat, Utc};
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, Statement, Value};
use std::collections::{BTreeMap, HashMap};
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::Arc;
use tracing::warn;

use crate::error::MetricsError;
use crate::store::{
    LabelledMetric, LatestByLabelQuery, LatestQuery, MetricKind, MetricPoint, MetricsStore,
    RangeQuery, SourceKind,
};

/// Maximum rows per multi-row INSERT statement for `container_metric_points`.
/// Each row binds 12 parameters, so 50 rows = 600 parameters, safely below
/// SQLite's bind-parameter limit.
const BATCH_SIZE: usize = 50;

/// Maximum rows per multi-row INSERT statement for `metric_points`.
/// Each row binds 6 parameters, so 100 rows = 600 parameters.
const GENERIC_BATCH_SIZE: usize = 100;

/// Retention period enforced by automatic pruning on `container_metric_points`.
const RETENTION_DAYS: i64 = 7;

/// Minimum interval between automatic 7-day retention sweeps triggered from
/// `write_batch`, in seconds (1 hour).
const AUTO_PRUNE_INTERVAL_SECS: i64 = 3_600;

/// Turso/SQLite-backed implementation of [`MetricsStore`] storing container and
/// node resource metrics in the lightweight `container_metric_points` table.
///
/// The type retains the `TimescaleMetricsStore` name so downstream crates
/// (`temps-monitoring`, `temps-cli`, `temps-providers`) keep compiling without
/// signature changes.
///
/// - Uses `DatabaseBackend::Sqlite` exclusively.
/// - Buckets range queries with SQLite `strftime` (no TimescaleDB `time_bucket`).
/// - Automatically prunes points older than 7 days via
///   `DELETE FROM container_metric_points WHERE recorded_at < ?1`.
pub struct TimescaleMetricsStore {
    db: Arc<DatabaseConnection>,
    last_auto_prune_epoch_secs: AtomicI64,
}

/// Build a SQLite statement with positional `?N` bind values.
fn sqlite_statement(sql: impl Into<String>, values: Vec<Value>) -> Statement {
    Statement::from_sql_and_values(DatabaseBackend::Sqlite, sql, values)
}

/// Canonical `container_id` key stored in `container_metric_points`.
///
/// Container metrics use the plain decimal `source_id` (`"42"`), matching
/// `deployment_containers.id`. Non-container sources are prefixed with their
/// kind (`"node:0"`, `"database:7"`, `"deployment:3"`) so IDs never collide.
pub(crate) fn container_id_key(source_kind: &SourceKind, source_id: i32) -> String {
    match source_kind {
        SourceKind::Container => source_id.to_string(),
        other => format!("{}:{}", other.as_str(), source_id),
    }
}

/// Format a UTC timestamp as microsecond-precision RFC3339 with a trailing `Z`,
/// ensuring lexicographical ordering in SQLite `TEXT` columns matches
/// chronological order.
fn format_ts(ts: DateTime<Utc>) -> String {
    ts.to_rfc3339_opts(SecondsFormat::Micros, true)
}

/// Parse an ISO-8601 / RFC3339 timestamp returned by SQLite / Turso.
fn parse_ts(raw: &str) -> Result<DateTime<Utc>, MetricsError> {
    DateTime::parse_from_rfc3339(raw)
        .map(|dt| dt.with_timezone(&Utc))
        .map_err(|e| {
            MetricsError::DatabaseError(sea_orm::DbErr::Type(format!(
                "invalid RFC3339 timestamp '{raw}': {e}"
            )))
        })
}

/// Row buffer aggregating sibling [`MetricPoint`] observations that belong to
/// the same `(container_id, recorded_at, project_id, environment_id, deployment_id)`
/// scrape snapshot into one `container_metric_points` row.
#[derive(Debug, Clone)]
struct ContainerMetricRow {
    recorded_at: String,
    container_id: String,
    project_id: i32,
    environment_id: i32,
    deployment_id: Option<i32>,
    cpu_percent: f64,
    cpu_percent_explicit: bool,
    memory_bytes: i64,
    memory_limit_bytes: i64,
    memory_percent_hint: Option<f64>,
    network_rx_bytes: i64,
    network_tx_bytes: i64,
    disk_read_bytes: i64,
    disk_write_bytes: i64,
    has_mapped_metric: bool,
}

impl ContainerMetricRow {
    fn new(
        recorded_at: String,
        container_id: String,
        project_id: i32,
        environment_id: i32,
        deployment_id: Option<i32>,
    ) -> Self {
        Self {
            recorded_at,
            container_id,
            project_id,
            environment_id,
            deployment_id,
            cpu_percent: 0.0,
            cpu_percent_explicit: false,
            memory_bytes: 0,
            memory_limit_bytes: 0,
            memory_percent_hint: None,
            network_rx_bytes: 0,
            network_tx_bytes: 0,
            disk_read_bytes: 0,
            disk_write_bytes: 0,
            has_mapped_metric: false,
        }
    }

    fn apply_metric(&mut self, name: &str, value: f64) {
        let non_neg_i64 = |v: f64| v.max(0.0).round() as i64;
        match name {
            "container.cpu_percent" | "node.cpu_percent" => {
                self.cpu_percent = value;
                self.cpu_percent_explicit = true;
                self.has_mapped_metric = true;
            }
            "container.cpu_utilization_percent" => {
                if !self.cpu_percent_explicit {
                    self.cpu_percent = value;
                }
                self.has_mapped_metric = true;
            }
            "container.memory_used_bytes"
            | "container.memory_bytes"
            | "node.memory_used_bytes" => {
                self.memory_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            "container.memory_limit_bytes" | "node.memory_total_bytes" => {
                self.memory_limit_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            "container.memory_percent" | "node.memory_percent" => {
                self.memory_percent_hint = Some(value);
                self.has_mapped_metric = true;
            }
            "container.network_rx_bytes_delta"
            | "container.network_rx_bytes"
            | "node.network_rx_bytes"
            | "node.network_rx_bytes_total" => {
                self.network_rx_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            "container.network_tx_bytes_delta"
            | "container.network_tx_bytes"
            | "node.network_tx_bytes"
            | "node.network_tx_bytes_total" => {
                self.network_tx_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            "container.block_read_bytes_delta"
            | "container.disk_read_bytes"
            | "node.disk_read_bytes" => {
                self.disk_read_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            "container.block_write_bytes_delta"
            | "container.disk_write_bytes"
            | "node.disk_write_bytes" => {
                self.disk_write_bytes = non_neg_i64(value);
                self.has_mapped_metric = true;
            }
            _ => {}
        }
    }

    fn finalize(&mut self) {
        if self.memory_limit_bytes == 0 {
            if let Some(pct) = self.memory_percent_hint {
                if pct > 0.0 && self.memory_bytes > 0 {
                    self.memory_limit_bytes = ((self.memory_bytes as f64) * 100.0 / pct).round() as i64;
                }
            }
        }
    }
}

/// Group valid points into `container_metric_points` rows.
///
/// Points whose metric name fails [`validate_metric_name`] or whose value is
/// non-finite are skipped with a warning rather than aborting the batch.
fn group_points_into_rows(points: &[MetricPoint]) -> Vec<ContainerMetricRow> {
    type RowKey = (String, String, i32, i32, Option<i32>);
    let mut grouped: BTreeMap<RowKey, ContainerMetricRow> = BTreeMap::new();

    for p in points {
        if validate_metric_name(&p.name).is_err() {
            warn!(
                metric = %p.name,
                source_id = p.source_id,
                "Skipping metric point: name contains characters outside the \
                 [a-zA-Z0-9_.:-] allowlist"
            );
            continue;
        }

        debug_assert!(
            p.kind != MetricKind::Counter || p.value >= 0.0,
            "Counter MetricPoint must carry a non-negative delta (got {})",
            p.value
        );

        if !p.value.is_finite() {
            warn!(
                metric = %p.name,
                value = %p.value,
                "Skipping metric point with non-finite value"
            );
            continue;
        }

        let cid = container_id_key(&p.source_kind, p.source_id);
        let recorded_at = format_ts(p.time);
        let project_id = p
            .labels
            .get("project_id")
            .and_then(|v| v.parse::<i32>().ok())
            .unwrap_or(0);
        let environment_id = p
            .labels
            .get("environment_id")
            .and_then(|v| v.parse::<i32>().ok())
            .unwrap_or(0);
        let deployment_id = p
            .labels
            .get("deployment_id")
            .and_then(|v| v.parse::<i32>().ok());

        let key: RowKey = (
            cid.clone(),
            recorded_at.clone(),
            project_id,
            environment_id,
            deployment_id,
        );
        let entry = grouped.entry(key).or_insert_with(|| {
            ContainerMetricRow::new(recorded_at, cid, project_id, environment_id, deployment_id)
        });
        entry.apply_metric(&p.name, p.value);
    }

    let mut rows: Vec<ContainerMetricRow> = grouped
        .into_values()
        .filter(|row| row.has_mapped_metric)
        .collect();
    for row in &mut rows {
        row.finalize();
    }
    rows
}

/// Generic metric row stored in `metric_points` for metrics that do not map
/// onto the fixed columns of `container_metric_points` or that carry extra
/// breakdown labels (e.g. `node.load_avg_1m`, `node.fd_allocated`,
/// `pg.database_size_bytes` with `datname`, `proxy.requests`).
#[derive(Debug, Clone)]
struct GenericMetricRow {
    recorded_at: String,
    source_kind: String,
    source_id: i32,
    name: String,
    labels_json: String,
    value: f64,
}

fn has_breakdown_labels(labels: &HashMap<String, String>) -> bool {
    labels
        .keys()
        .any(|k| !matches!(k.as_str(), "project_id" | "environment_id" | "deployment_id"))
}

/// Collect valid points that should be stored in the generic `metric_points`
/// table (all metrics outside the fixed `container_metric_points` schema, plus
/// any metric carrying extra breakdown labels for `query_latest_by_label`).
fn collect_generic_rows(points: &[MetricPoint]) -> Vec<GenericMetricRow> {
    let mut rows = Vec::new();
    for p in points {
        if validate_metric_name(&p.name).is_err() || !p.value.is_finite() {
            continue;
        }
        let is_mapped = metric_column_expression(&p.name).is_some();
        if is_mapped && !has_breakdown_labels(&p.labels) {
            continue;
        }
        let labels_json = if p.labels.is_empty() {
            "{}".to_string()
        } else {
            serde_json::to_string(&p.labels).unwrap_or_else(|_| "{}".to_string())
        };
        rows.push(GenericMetricRow {
            recorded_at: format_ts(p.time),
            source_kind: p.source_kind.as_str().to_string(),
            source_id: p.source_id,
            name: p.name.clone(),
            labels_json,
            value: p.value,
        });
    }
    rows
}

/// Build a parameterised multi-row SQLite `INSERT` statement for a chunk of
/// `metric_points` rows.
fn build_generic_insert_statement(rows: &[GenericMetricRow]) -> Option<Statement> {
    if rows.is_empty() {
        return None;
    }

    let mut values: Vec<Value> = Vec::with_capacity(rows.len() * 6);
    let mut tuples: Vec<String> = Vec::with_capacity(rows.len());

    for row in rows {
        let base = values.len() + 1;
        tuples.push(format!(
            "(?{}, ?{}, ?{}, ?{}, ?{}, ?{})",
            base,
            base + 1,
            base + 2,
            base + 3,
            base + 4,
            base + 5,
        ));
        values.push(row.recorded_at.clone().into());
        values.push(row.source_kind.clone().into());
        values.push(row.source_id.into());
        values.push(row.name.clone().into());
        values.push(row.labels_json.clone().into());
        values.push(row.value.into());
    }

    let sql = format!(
        "INSERT INTO metric_points \
         (recorded_at, source_kind, source_id, name, labels_json, value) \
         VALUES {}",
        tuples.join(", ")
    );

    Some(sqlite_statement(sql, values))
}

/// Build a parameterised multi-row SQLite `INSERT` statement for a chunk of
/// `container_metric_points` rows.
fn build_insert_statement(rows: &[ContainerMetricRow]) -> Option<Statement> {
    if rows.is_empty() {
        return None;
    }

    let mut values: Vec<Value> = Vec::with_capacity(rows.len() * 12);
    let mut tuples: Vec<String> = Vec::with_capacity(rows.len());

    for row in rows {
        let base = values.len() + 1;
        tuples.push(format!(
            "(?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{}, ?{})",
            base,
            base + 1,
            base + 2,
            base + 3,
            base + 4,
            base + 5,
            base + 6,
            base + 7,
            base + 8,
            base + 9,
            base + 10,
            base + 11,
        ));
        values.push(row.recorded_at.clone().into());
        values.push(row.container_id.clone().into());
        values.push(row.project_id.into());
        values.push(row.environment_id.into());
        values.push(row.deployment_id.into());
        values.push(row.cpu_percent.into());
        values.push(row.memory_bytes.into());
        values.push(row.memory_limit_bytes.into());
        values.push(row.network_rx_bytes.into());
        values.push(row.network_tx_bytes.into());
        values.push(row.disk_read_bytes.into());
        values.push(row.disk_write_bytes.into());
    }

    let sql = format!(
        "INSERT INTO container_metric_points \
         (recorded_at, container_id, project_id, environment_id, deployment_id, \
          cpu_percent, memory_bytes, memory_limit_bytes, \
          network_rx_bytes, network_tx_bytes, disk_read_bytes, disk_write_bytes) \
         VALUES {}",
        tuples.join(", ")
    );

    Some(sqlite_statement(sql, values))
}

/// Map a metric name to its SQLite column expression on `container_metric_points`,
/// plus the SQL aggregate function (`AVG` or `SUM`) for non-monotonic queries.
///
/// Returns `None` for metric names not stored in `container_metric_points`.
fn metric_column_expression(metric_name: &str) -> Option<(&'static str, &'static str)> {
    match metric_name {
        "container.cpu_percent" | "container.cpu_utilization_percent" | "node.cpu_percent" => {
            Some(("cpu_percent", "AVG"))
        }
        "container.memory_used_bytes"
        | "container.memory_bytes"
        | "node.memory_used_bytes" => Some(("CAST(memory_bytes AS REAL)", "AVG")),
        "container.memory_limit_bytes" | "node.memory_total_bytes" => {
            Some(("CAST(memory_limit_bytes AS REAL)", "AVG"))
        }
        "container.memory_percent" | "node.memory_percent" => Some((
            "CASE WHEN memory_limit_bytes > 0 \
             THEN (CAST(memory_bytes AS REAL) * 100.0 / CAST(memory_limit_bytes AS REAL)) \
             ELSE 0.0 END",
            "AVG",
        )),
        "container.network_rx_bytes_delta" => Some(("CAST(network_rx_bytes AS REAL)", "SUM")),
        "container.network_rx_bytes"
        | "node.network_rx_bytes"
        | "node.network_rx_bytes_total" => Some(("CAST(network_rx_bytes AS REAL)", "AVG")),
        "container.network_tx_bytes_delta" => Some(("CAST(network_tx_bytes AS REAL)", "SUM")),
        "container.network_tx_bytes"
        | "node.network_tx_bytes"
        | "node.network_tx_bytes_total" => Some(("CAST(network_tx_bytes AS REAL)", "AVG")),
        "container.block_read_bytes_delta" => Some(("CAST(disk_read_bytes AS REAL)", "SUM")),
        "container.disk_read_bytes" | "node.disk_read_bytes" => {
            Some(("CAST(disk_read_bytes AS REAL)", "AVG"))
        }
        "container.block_write_bytes_delta" => Some(("CAST(disk_write_bytes AS REAL)", "SUM")),
        "container.disk_write_bytes" | "node.disk_write_bytes" => {
            Some(("CAST(disk_write_bytes AS REAL)", "AVG"))
        }
        _ => None,
    }
}

/// Build a SQLite `strftime`-based bucket expression for `recorded_at` with
/// width `step_secs` (a positive integer, already clamped by [`super::clamp_step`]).
pub(crate) fn sqlite_strftime_bucket_expr(column: &str, step_secs: i64) -> String {
    let step = step_secs.max(1);
    match step {
        60 => format!("strftime('%Y-%m-%dT%H:%M:00Z', {column})"),
        3_600 => format!("strftime('%Y-%m-%dT%H:00:00Z', {column})"),
        86_400 => format!("strftime('%Y-%m-%dT00:00:00Z', {column})"),
        _ => format!(
            "strftime('%Y-%m-%dT%H:%M:%SZ', \
             (CAST(strftime('%s', {column}) AS INTEGER) / {step}) * {step}, 'unixepoch')"
        ),
    }
}

/// Build the SQLite `strftime`-bucketed range query on `container_metric_points`
/// (for mapped resource metrics) or `metric_points` (for all other metrics).
fn build_range_statement(filter: &RangeQuery) -> Statement {
    let range_duration = filter.to - filter.from;
    let step_secs = super::clamp_step(range_duration, filter.step)
        .num_seconds()
        .max(1);
    let bucket_expr = sqlite_strftime_bucket_expr("recorded_at", step_secs);

    if let Some((col_expr, default_agg)) = metric_column_expression(&filter.name) {
        let agg = if filter.monotonic {
            "MAX"
        } else if super::is_delta_counter(&filter.name) {
            "SUM"
        } else {
            default_agg
        };

        let sql = format!(
            "SELECT {bucket_expr} AS bucket, {agg}({col_expr}) AS avg_value \
             FROM container_metric_points \
             WHERE container_id = ?1 \
               AND recorded_at >= ?2 \
               AND recorded_at <= ?3 \
             GROUP BY bucket \
             ORDER BY bucket ASC"
        );

        let values = vec![
            container_id_key(&filter.source_kind, filter.source_id).into(),
            format_ts(filter.from).into(),
            format_ts(filter.to).into(),
        ];

        return sqlite_statement(sql, values);
    }

    let agg = if filter.monotonic {
        "MAX"
    } else if super::is_delta_counter(&filter.name) {
        "SUM"
    } else {
        "AVG"
    };

    let sql = format!(
        "SELECT {bucket_expr} AS bucket, {agg}(value) AS avg_value \
         FROM metric_points \
         WHERE source_kind = ?1 \
           AND source_id = ?2 \
           AND name = ?3 \
           AND recorded_at >= ?4 \
           AND recorded_at <= ?5 \
         GROUP BY bucket \
         ORDER BY bucket ASC"
    );

    let values = vec![
        filter.source_kind.as_str().into(),
        filter.source_id.into(),
        filter.name.clone().into(),
        format_ts(filter.from).into(),
        format_ts(filter.to).into(),
    ];

    sqlite_statement(sql, values)
}

/// Keep only the names that pass [`validate_metric_name`], logging the rest.
fn valid_metric_names<'a>(names: &'a [String], caller: &str) -> Vec<&'a str> {
    names
        .iter()
        .filter_map(|n| match validate_metric_name(n) {
            Ok(()) => Some(n.as_str()),
            Err(_) => {
                warn!(
                    metric_name = %n,
                    caller,
                    "metric name contains characters outside the [a-zA-Z0-9_.:-] \
                     allowlist; excluding from query"
                );
                None
            }
        })
        .collect()
}

impl TimescaleMetricsStore {
    pub fn new(db: Arc<DatabaseConnection>) -> Self {
        Self {
            db,
            last_auto_prune_epoch_secs: AtomicI64::new(0),
        }
    }

    /// Delete rows from `container_metric_points` older than 7 days.
    pub async fn prune_older_than_7_days(&self) -> Result<u64, MetricsError> {
        let cutoff = Utc::now() - Duration::days(RETENTION_DAYS);
        self.prune(cutoff).await
    }

    /// Trigger a best-effort 7-day retention sweep at most once per hour.
    async fn maybe_auto_prune(&self) {
        let now_secs = Utc::now().timestamp();
        let last = self.last_auto_prune_epoch_secs.load(Ordering::Relaxed);
        if now_secs.saturating_sub(last) < AUTO_PRUNE_INTERVAL_SECS {
            return;
        }
        if self
            .last_auto_prune_epoch_secs
            .compare_exchange(last, now_secs, Ordering::SeqCst, Ordering::Relaxed)
            .is_err()
        {
            return;
        }
        if let Err(e) = self.prune_older_than_7_days().await {
            warn!(error = %e, "Automatic 7-day container_metric_points retention prune failed (non-fatal)");
        }
    }
}

/// Validate that a metric name contains only safe characters.
///
/// Allowed: ASCII alphanumeric, underscore `_`, dot `.`, hyphen `-`, colon `:`.
///
/// Returns `Err(metric_name)` when the name contains forbidden characters.
pub fn validate_metric_name(name: &str) -> Result<(), &str> {
    if name.is_empty() {
        return Err(name);
    }
    for ch in name.chars() {
        if !matches!(ch, 'a'..='z' | 'A'..='Z' | '0'..='9' | '_' | '.' | '-' | ':') {
            return Err(name);
        }
    }
    Ok(())
}

#[async_trait]
impl MetricsStore for TimescaleMetricsStore {
    async fn write_batch(&self, points: Vec<MetricPoint>) -> Result<(), MetricsError> {
        if points.is_empty() {
            return Ok(());
        }

        let rows = group_points_into_rows(&points);
        let generic_rows = collect_generic_rows(&points);
        if rows.is_empty() && generic_rows.is_empty() {
            return Ok(());
        }

        for chunk in rows.chunks(BATCH_SIZE) {
            let Some(stmt) = build_insert_statement(chunk) else {
                continue;
            };
            self.db
                .execute_raw(stmt)
                .await
                .map_err(MetricsError::DatabaseError)?;
        }

        for chunk in generic_rows.chunks(GENERIC_BATCH_SIZE) {
            let Some(stmt) = build_generic_insert_statement(chunk) else {
                continue;
            };
            self.db
                .execute_raw(stmt)
                .await
                .map_err(MetricsError::DatabaseError)?;
        }

        self.maybe_auto_prune().await;
        Ok(())
    }

    async fn query_range(
        &self,
        filter: RangeQuery,
    ) -> Result<Vec<(DateTime<Utc>, f64)>, MetricsError> {
        if validate_metric_name(&filter.name).is_err() {
            warn!(
                metric_name = %filter.name,
                "query_range: metric name contains invalid characters; returning empty result"
            );
            return Ok(vec![]);
        }

        let stmt = build_range_statement(&filter);

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(MetricsError::DatabaseError)?;

        let mut raw_points: Vec<(DateTime<Utc>, f64)> = Vec::with_capacity(rows.len());
        for row in rows {
            let bucket_raw: String = row
                .try_get("", "bucket")
                .map_err(MetricsError::DatabaseError)?;
            let bucket = parse_ts(&bucket_raw)?;
            let avg_value: f64 = row
                .try_get("", "avg_value")
                .map_err(MetricsError::DatabaseError)?;
            raw_points.push((bucket, avg_value));
        }

        if !filter.monotonic {
            return Ok(raw_points);
        }

        // For cumulative monotonic counters, return non-negative per-bucket
        // increases (resets floor at 0.0).
        let mut deltas = Vec::with_capacity(raw_points.len());
        let mut prev: Option<f64> = None;
        for (bucket, value) in raw_points {
            let delta = match prev {
                Some(p) => (value - p).max(0.0),
                None => 0.0,
            };
            prev = Some(value);
            deltas.push((bucket, delta));
        }
        Ok(deltas)
    }

    async fn query_latest(
        &self,
        filter: LatestQuery,
    ) -> Result<HashMap<String, f64>, MetricsError> {
        let names = valid_metric_names(&filter.names, "query_latest");
        if !filter.names.is_empty() && names.is_empty() {
            return Ok(HashMap::new());
        }

        let mut result = HashMap::new();

        let stmt = sqlite_statement(
            "SELECT cpu_percent, memory_bytes, memory_limit_bytes, \
                    network_rx_bytes, network_tx_bytes, disk_read_bytes, disk_write_bytes \
             FROM container_metric_points \
             WHERE container_id = ?1 \
             ORDER BY recorded_at DESC \
             LIMIT 1",
            vec![container_id_key(&filter.source_kind, filter.source_id).into()],
        );

        if let Some(row) = self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(MetricsError::DatabaseError)?
        {
            let cpu_percent: f64 = row
                .try_get("", "cpu_percent")
                .map_err(MetricsError::DatabaseError)?;
            let memory_bytes: i64 = row
                .try_get("", "memory_bytes")
                .map_err(MetricsError::DatabaseError)?;
            let memory_limit_bytes: i64 = row
                .try_get("", "memory_limit_bytes")
                .map_err(MetricsError::DatabaseError)?;
            let network_rx_bytes: i64 = row
                .try_get("", "network_rx_bytes")
                .map_err(MetricsError::DatabaseError)?;
            let network_tx_bytes: i64 = row
                .try_get("", "network_tx_bytes")
                .map_err(MetricsError::DatabaseError)?;
            let disk_read_bytes: i64 = row
                .try_get("", "disk_read_bytes")
                .map_err(MetricsError::DatabaseError)?;
            let disk_write_bytes: i64 = row
                .try_get("", "disk_write_bytes")
                .map_err(MetricsError::DatabaseError)?;

            let memory_percent = if memory_limit_bytes > 0 {
                (memory_bytes as f64) * 100.0 / (memory_limit_bytes as f64)
            } else {
                0.0
            };

            let resolve = |metric: &str| -> Option<f64> {
                match metric {
                    "container.cpu_percent"
                    | "container.cpu_utilization_percent"
                    | "node.cpu_percent" => Some(cpu_percent),
                    "container.memory_used_bytes"
                    | "container.memory_bytes"
                    | "node.memory_used_bytes" => Some(memory_bytes as f64),
                    "container.memory_limit_bytes" | "node.memory_total_bytes" => {
                        Some(memory_limit_bytes as f64)
                    }
                    "container.memory_percent" | "node.memory_percent" => Some(memory_percent),
                    "container.network_rx_bytes_delta"
                    | "container.network_rx_bytes"
                    | "node.network_rx_bytes"
                    | "node.network_rx_bytes_total" => Some(network_rx_bytes as f64),
                    "container.network_tx_bytes_delta"
                    | "container.network_tx_bytes"
                    | "node.network_tx_bytes"
                    | "node.network_tx_bytes_total" => Some(network_tx_bytes as f64),
                    "container.block_read_bytes_delta"
                    | "container.disk_read_bytes"
                    | "node.disk_read_bytes" => Some(disk_read_bytes as f64),
                    "container.block_write_bytes_delta"
                    | "container.disk_write_bytes"
                    | "node.disk_write_bytes" => Some(disk_write_bytes as f64),
                    _ => None,
                }
            };

            if names.is_empty() {
                let defaults: &[&str] = match filter.source_kind {
                    SourceKind::Node => &[
                        "node.cpu_percent",
                        "node.memory_used_bytes",
                        "node.memory_total_bytes",
                        "node.memory_percent",
                        "node.network_rx_bytes",
                        "node.network_tx_bytes",
                        "node.disk_read_bytes",
                        "node.disk_write_bytes",
                    ],
                    _ => &[
                        "container.cpu_percent",
                        "container.memory_used_bytes",
                        "container.memory_limit_bytes",
                        "container.memory_percent",
                        "container.network_rx_bytes_delta",
                        "container.network_tx_bytes_delta",
                        "container.block_read_bytes_delta",
                        "container.block_write_bytes_delta",
                    ],
                };
                for name in defaults {
                    if let Some(val) = resolve(name) {
                        result.insert((*name).to_string(), val);
                    }
                }
            } else {
                for name in &names {
                    if let Some(val) = resolve(name) {
                        result.insert((*name).to_string(), val);
                    }
                }
            }
        }

        // Query generic `metric_points` for either all unmapped names (when
        // `names` is empty) or any requested names not already resolved above.
        let remaining_names: Vec<&str> = names
            .iter()
            .copied()
            .filter(|name| !result.contains_key(*name))
            .collect();
        if names.is_empty() || !remaining_names.is_empty() {
            let mut values: Vec<Value> =
                vec![filter.source_kind.as_str().into(), filter.source_id.into()];
            let name_filter = if remaining_names.is_empty() {
                String::new()
            } else {
                let placeholders: Vec<String> = remaining_names
                    .iter()
                    .enumerate()
                    .map(|(idx, name)| {
                        values.push((*name).to_string().into());
                        format!("?{}", idx + 3)
                    })
                    .collect();
                format!(" AND name IN ({})", placeholders.join(", "))
            };

            let generic_sql = format!(
                "SELECT m.name, m.value \
                 FROM metric_points m \
                 INNER JOIN ( \
                     SELECT name, MAX(recorded_at) AS max_ts \
                     FROM metric_points \
                     WHERE source_kind = ?1 AND source_id = ?2{name_filter} \
                     GROUP BY name \
                 ) latest \
                   ON m.source_kind = ?1 \
                  AND m.source_id = ?2 \
                  AND m.name = latest.name \
                  AND m.recorded_at = latest.max_ts \
                 ORDER BY m.id DESC"
            );

            let generic_rows = self
                .db
                .query_all_raw(sqlite_statement(generic_sql, values))
                .await
                .map_err(MetricsError::DatabaseError)?;
            for row in generic_rows {
                let name: String = row
                    .try_get("", "name")
                    .map_err(MetricsError::DatabaseError)?;
                let value: f64 = row
                    .try_get("", "value")
                    .map_err(MetricsError::DatabaseError)?;
                result.entry(name).or_insert(value);
            }
        }

        Ok(result)
    }

    async fn query_latest_by_label(
        &self,
        filter: LatestByLabelQuery,
    ) -> Result<Vec<LabelledMetric>, MetricsError> {
        if validate_metric_name(&filter.label_key).is_err() {
            warn!(
                label_key = %filter.label_key,
                "query_latest_by_label: label key contains invalid characters; returning empty"
            );
            return Ok(Vec::new());
        }

        let names = valid_metric_names(&filter.names, "query_latest_by_label");
        if names.is_empty() {
            return Ok(Vec::new());
        }

        let json_path = format!("$.\"{}\"", filter.label_key);
        let mut values: Vec<Value> = vec![
            filter.source_kind.as_str().into(),
            filter.source_id.into(),
            json_path.into(),
        ];
        let placeholders: Vec<String> = names
            .iter()
            .enumerate()
            .map(|(idx, name)| {
                values.push((*name).to_string().into());
                format!("?{}", idx + 4)
            })
            .collect();

        let sql = format!(
            "SELECT m.name, \
                    CAST(json_extract(m.labels_json, ?3) AS TEXT) AS label_value, \
                    m.value \
             FROM metric_points m \
             INNER JOIN ( \
                 SELECT name, \
                        CAST(json_extract(labels_json, ?3) AS TEXT) AS label_value, \
                        MAX(recorded_at) AS max_ts \
                 FROM metric_points \
                 WHERE source_kind = ?1 \
                   AND source_id = ?2 \
                   AND name IN ({}) \
                   AND json_extract(labels_json, ?3) IS NOT NULL \
                 GROUP BY name, CAST(json_extract(labels_json, ?3) AS TEXT) \
             ) latest \
               ON m.source_kind = ?1 \
              AND m.source_id = ?2 \
              AND m.name = latest.name \
              AND CAST(json_extract(m.labels_json, ?3) AS TEXT) = latest.label_value \
              AND m.recorded_at = latest.max_ts \
             ORDER BY m.id DESC",
            placeholders.join(", ")
        );

        let rows = self
            .db
            .query_all_raw(sqlite_statement(sql, values))
            .await
            .map_err(MetricsError::DatabaseError)?;

        let mut seen = std::collections::HashSet::new();
        let mut results = Vec::with_capacity(rows.len());
        for row in rows {
            let name: String = row
                .try_get("", "name")
                .map_err(MetricsError::DatabaseError)?;
            let label_value: String = row
                .try_get("", "label_value")
                .map_err(MetricsError::DatabaseError)?;
            let value: f64 = row
                .try_get("", "value")
                .map_err(MetricsError::DatabaseError)?;
            if seen.insert((name.clone(), label_value.clone())) {
                results.push(LabelledMetric {
                    label_value,
                    name,
                    value,
                });
            }
        }

        Ok(results)
    }

    async fn latest_timestamp(
        &self,
        source_kind: SourceKind,
        source_id: i32,
    ) -> Result<Option<DateTime<Utc>>, MetricsError> {
        let stmt = sqlite_statement(
            "SELECT MAX(ts) AS last_received_at FROM ( \
                 SELECT MAX(recorded_at) AS ts \
                 FROM container_metric_points \
                 WHERE container_id = ?1 \
                 UNION ALL \
                 SELECT MAX(recorded_at) AS ts \
                 FROM metric_points \
                 WHERE source_kind = ?2 AND source_id = ?3 \
             )",
            vec![
                container_id_key(&source_kind, source_id).into(),
                source_kind.as_str().into(),
                source_id.into(),
            ],
        );

        let row = self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(MetricsError::DatabaseError)?;

        match row {
            Some(r) => {
                let raw: Option<String> = r
                    .try_get("", "last_received_at")
                    .map_err(MetricsError::DatabaseError)?;
                match raw {
                    Some(ts) => Ok(Some(parse_ts(&ts)?)),
                    None => Ok(None),
                }
            }
            None => Ok(None),
        }
    }

    /// Delete metric rows older than `older_than` from both
    /// `container_metric_points` and `metric_points`.
    async fn prune(&self, older_than: DateTime<Utc>) -> Result<u64, MetricsError> {
        let cutoff = format_ts(older_than);
        let container_res = self
            .db
            .execute_raw(sqlite_statement(
                "DELETE FROM container_metric_points WHERE recorded_at < ?1",
                vec![cutoff.clone().into()],
            ))
            .await
            .map_err(MetricsError::DatabaseError)?;

        let generic_res = self
            .db
            .execute_raw(sqlite_statement(
                "DELETE FROM metric_points WHERE recorded_at < ?1",
                vec![cutoff.into()],
            ))
            .await
            .map_err(MetricsError::DatabaseError)?;

        Ok(container_res.rows_affected() + generic_res.rows_affected())
    }
}

// ---------------------------------------------------------------------------
// Unit tests
// ---------------------------------------------------------------------------
#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::{MetricKind, SourceKind};
    use chrono::{Duration, Utc};

    const CREATE_CONTAINER_METRIC_POINTS_SQL: &str = r#"
        CREATE TABLE IF NOT EXISTS "container_metric_points" (
            "id" INTEGER PRIMARY KEY AUTOINCREMENT,
            "recorded_at" TEXT NOT NULL,
            "container_id" TEXT NOT NULL,
            "project_id" INTEGER NOT NULL,
            "environment_id" INTEGER NOT NULL,
            "deployment_id" INTEGER,
            "cpu_percent" REAL NOT NULL DEFAULT 0.0,
            "memory_bytes" INTEGER NOT NULL DEFAULT 0,
            "memory_limit_bytes" INTEGER NOT NULL DEFAULT 0,
            "network_rx_bytes" INTEGER NOT NULL DEFAULT 0,
            "network_tx_bytes" INTEGER NOT NULL DEFAULT 0,
            "disk_read_bytes" INTEGER NOT NULL DEFAULT 0,
            "disk_write_bytes" INTEGER NOT NULL DEFAULT 0
        )
    "#;

    const CREATE_METRIC_POINTS_SQL: &str = r#"
        CREATE TABLE IF NOT EXISTS "metric_points" (
            "id" INTEGER PRIMARY KEY AUTOINCREMENT,
            "recorded_at" TEXT NOT NULL,
            "source_kind" TEXT NOT NULL,
            "source_id" INTEGER NOT NULL,
            "name" TEXT NOT NULL,
            "labels_json" TEXT NOT NULL DEFAULT '{}',
            "value" REAL NOT NULL DEFAULT 0.0
        )
    "#;

    fn make_container_point(
        time: DateTime<Utc>,
        container_id: i32,
        name: &str,
        value: f64,
    ) -> MetricPoint {
        let mut labels = HashMap::new();
        labels.insert("project_id".to_string(), "10".to_string());
        labels.insert("environment_id".to_string(), "20".to_string());
        labels.insert("deployment_id".to_string(), "30".to_string());
        MetricPoint {
            time,
            source_kind: SourceKind::Container,
            source_id: container_id,
            name: name.to_string(),
            value,
            kind: MetricKind::Gauge,
            engine: None,
            environment: Some("production".to_string()),
            node_id: None,
            labels,
        }
    }

    #[test]
    fn test_source_kind_as_str() {
        assert_eq!(SourceKind::Database.as_str(), "database");
        assert_eq!(SourceKind::Deployment.as_str(), "deployment");
        assert_eq!(SourceKind::Container.as_str(), "container");
        assert_eq!(SourceKind::Node.as_str(), "node");
    }

    #[test]
    fn test_validate_metric_name() {
        assert!(validate_metric_name("container.cpu_percent").is_ok());
        assert!(validate_metric_name("node.memory_used_bytes").is_ok());
        assert!(validate_metric_name("A-Z_0.9:metric").is_ok());
        assert!(validate_metric_name("").is_err());
        assert!(validate_metric_name("'; DROP TABLE container_metric_points; --").is_err());
        assert!(validate_metric_name("name with space").is_err());
    }

    #[test]
    fn test_group_points_drops_invalid_and_non_finite() {
        let now = Utc::now();
        let rows = group_points_into_rows(&[
            make_container_point(now, 1, "'; DROP TABLE container_metric_points; --", 1.0),
            make_container_point(now, 1, "container.cpu_percent", f64::NAN),
            make_container_point(now, 1, "container.cpu_percent", f64::INFINITY),
        ]);
        assert!(rows.is_empty());

        let valid = group_points_into_rows(&[
            make_container_point(now, 7, "container.cpu_percent", 42.5),
            make_container_point(now, 7, "container.memory_used_bytes", 1024.0),
            make_container_point(now, 7, "container.memory_percent", 50.0),
        ]);
        assert_eq!(valid.len(), 1);
        assert_eq!(valid[0].container_id, "7");
        assert_eq!(valid[0].project_id, 10);
        assert_eq!(valid[0].environment_id, 20);
        assert_eq!(valid[0].deployment_id, Some(30));
        assert_eq!(valid[0].cpu_percent, 42.5);
        assert_eq!(valid[0].memory_bytes, 1024);
        assert_eq!(valid[0].memory_limit_bytes, 2048);
    }

    #[test]
    fn test_sqlite_strftime_bucket_expr() {
        assert_eq!(
            sqlite_strftime_bucket_expr("recorded_at", 60),
            "strftime('%Y-%m-%dT%H:%M:00Z', recorded_at)"
        );
        assert_eq!(
            sqlite_strftime_bucket_expr("recorded_at", 3_600),
            "strftime('%Y-%m-%dT%H:00:00Z', recorded_at)"
        );
        assert!(sqlite_strftime_bucket_expr("recorded_at", 300).contains("strftime('%s'"));
    }

    #[tokio::test]
    async fn turso_container_metrics_insert_bucket_query_and_7d_prune() {
        let db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open in-memory Turso");
        db.execute_unprepared(CREATE_CONTAINER_METRIC_POINTS_SQL)
            .await
            .expect("create container_metric_points");
        db.execute_unprepared(CREATE_METRIC_POINTS_SQL)
            .await
            .expect("create metric_points");

        let store = TimescaleMetricsStore::new(db.clone());
        let now = Utc::now();
        // Align to a 5-minute boundary 30 minutes ago so all 3 samples land in
        // the same 5-minute bucket and across 3 separate 1-minute buckets.
        let base_ts = {
            let t = (now - Duration::minutes(30)).timestamp();
            DateTime::<Utc>::from_timestamp(t - t.rem_euclid(300), 0).expect("valid ts")
        };

        let mut points = Vec::new();
        for (i, (cpu, mem, net_rx)) in [(20.0, 1000.0, 100.0), (40.0, 2000.0, 200.0), (60.0, 3000.0, 300.0)]
            .into_iter()
            .enumerate()
        {
            let ts = base_ts + Duration::seconds(10 + 60 * i as i64);
            points.push(make_container_point(ts, 42, "container.cpu_percent", cpu));
            points.push(make_container_point(
                ts,
                42,
                "container.memory_used_bytes",
                mem,
            ));
            points.push(make_container_point(
                ts,
                42,
                "container.memory_limit_bytes",
                4000.0,
            ));
            points.push(make_container_point(
                ts,
                42,
                "container.network_rx_bytes_delta",
                net_rx,
            ));
        }

        // Also write a stale 10-day-old point for container 42 to verify pruning.
        let old_ts = now - Duration::days(10);
        points.push(make_container_point(old_ts, 42, "container.cpu_percent", 99.0));

        // Prevent automatic prune from deleting the old point before our explicit prune test.
        store
            .last_auto_prune_epoch_secs
            .store(now.timestamp(), Ordering::SeqCst);

        store.write_batch(points).await.expect("write_batch");

        // 1. 5-minute strftime bucket query: averages CPU (40.0) and sums network_rx_bytes_delta (600.0).
        let cpu_5m = store
            .query_range(RangeQuery {
                source_kind: SourceKind::Container,
                source_id: 42,
                name: "container.cpu_percent".to_string(),
                from: base_ts - Duration::minutes(1),
                to: base_ts + Duration::minutes(10),
                step: Duration::minutes(5),
                monotonic: false,
            })
            .await
            .expect("query 5m cpu");
        assert_eq!(cpu_5m.len(), 1, "all 3 samples fall into one 5m bucket");
        assert!((cpu_5m[0].1 - 40.0).abs() < 1e-6);

        let rx_5m = store
            .query_range(RangeQuery {
                source_kind: SourceKind::Container,
                source_id: 42,
                name: "container.network_rx_bytes_delta".to_string(),
                from: base_ts - Duration::minutes(1),
                to: base_ts + Duration::minutes(10),
                step: Duration::minutes(5),
                monotonic: false,
            })
            .await
            .expect("query 5m network_rx_bytes_delta");
        assert_eq!(rx_5m.len(), 1);
        assert!((rx_5m[0].1 - 600.0).abs() < 1e-6);

        // 2. 1-minute strftime bucket query produces 3 distinct buckets.
        let cpu_1m = store
            .query_range(RangeQuery {
                source_kind: SourceKind::Container,
                source_id: 42,
                name: "container.cpu_percent".to_string(),
                from: base_ts - Duration::minutes(1),
                to: base_ts + Duration::minutes(10),
                step: Duration::minutes(1),
                monotonic: false,
            })
            .await
            .expect("query 1m cpu");
        assert_eq!(cpu_1m.len(), 3);

        // 3. query_latest returns the newest observation (cpu=60, mem=3000, mem_pct=75%).
        let latest = store
            .query_latest(LatestQuery {
                source_kind: SourceKind::Container,
                source_id: 42,
                names: vec![
                    "container.cpu_percent".to_string(),
                    "container.memory_used_bytes".to_string(),
                    "container.memory_percent".to_string(),
                ],
            })
            .await
            .expect("query_latest");
        assert_eq!(latest.get("container.cpu_percent"), Some(&60.0));
        assert_eq!(latest.get("container.memory_used_bytes"), Some(&3000.0));
        assert_eq!(latest.get("container.memory_percent"), Some(&75.0));

        // 4. latest_timestamp returns the newest sample timestamp.
        let ts = store
            .latest_timestamp(SourceKind::Container, 42)
            .await
            .expect("latest_timestamp")
            .expect("some timestamp");
        assert_eq!(
            ts.timestamp_micros(),
            (base_ts + Duration::seconds(130)).timestamp_micros()
        );

        // 5. 7-day retention pruning deletes ONLY the 10-day-old row.
        let pruned = store
            .prune(now - Duration::days(7))
            .await
            .expect("prune older than 7 days");
        assert_eq!(pruned, 1, "exactly one 10-day-old row should be pruned");

        let remaining: i64 = db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM container_metric_points".to_string(),
            ))
            .await
            .expect("count remaining")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(remaining, 3, "the 3 recent rows must remain");
    }

    #[tokio::test]
    async fn turso_generic_metrics_roundtrip_labels_and_prune() {
        let db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open in-memory Turso");
        db.execute_unprepared(CREATE_CONTAINER_METRIC_POINTS_SQL)
            .await
            .expect("create container_metric_points");
        db.execute_unprepared(CREATE_METRIC_POINTS_SQL)
            .await
            .expect("create metric_points");

        let store = TimescaleMetricsStore::new(db.clone());
        let now = Utc::now();
        let base_ts = {
            let t = (now - Duration::minutes(20)).timestamp();
            DateTime::<Utc>::from_timestamp(t - t.rem_euclid(300), 0).expect("valid ts")
        };
        store
            .last_auto_prune_epoch_secs
            .store(now.timestamp(), Ordering::SeqCst);

        let mut pg_app_labels = HashMap::new();
        pg_app_labels.insert("datname".to_string(), "app".to_string());
        let mut pg_analytics_labels = HashMap::new();
        pg_analytics_labels.insert("datname".to_string(), "analytics".to_string());

        let points = vec![
            MetricPoint {
                time: base_ts + Duration::seconds(10),
                source_kind: SourceKind::Node,
                source_id: 1,
                name: "node.load_avg_1m".to_string(),
                value: 1.5,
                kind: MetricKind::Gauge,
                engine: None,
                environment: None,
                node_id: Some(1),
                labels: HashMap::new(),
            },
            MetricPoint {
                time: base_ts + Duration::seconds(70),
                source_kind: SourceKind::Node,
                source_id: 1,
                name: "node.load_avg_1m".to_string(),
                value: 2.5,
                kind: MetricKind::Gauge,
                engine: None,
                environment: None,
                node_id: Some(1),
                labels: HashMap::new(),
            },
            MetricPoint {
                time: base_ts + Duration::seconds(70),
                source_kind: SourceKind::Node,
                source_id: 1,
                name: "node.fd_allocated".to_string(),
                value: 512.0,
                kind: MetricKind::Gauge,
                engine: None,
                environment: None,
                node_id: Some(1),
                labels: HashMap::new(),
            },
            MetricPoint {
                time: now - Duration::days(9),
                source_kind: SourceKind::Node,
                source_id: 1,
                name: "node.load_avg_1m".to_string(),
                value: 9.0,
                kind: MetricKind::Gauge,
                engine: None,
                environment: None,
                node_id: Some(1),
                labels: HashMap::new(),
            },
            MetricPoint {
                time: base_ts + Duration::seconds(10),
                source_kind: SourceKind::Database,
                source_id: 7,
                name: "pg.database_size_bytes".to_string(),
                value: 100_000.0,
                kind: MetricKind::Gauge,
                engine: Some("postgres".to_string()),
                environment: None,
                node_id: None,
                labels: pg_app_labels.clone(),
            },
            MetricPoint {
                time: base_ts + Duration::seconds(70),
                source_kind: SourceKind::Database,
                source_id: 7,
                name: "pg.database_size_bytes".to_string(),
                value: 250_000.0,
                kind: MetricKind::Gauge,
                engine: Some("postgres".to_string()),
                environment: None,
                node_id: None,
                labels: pg_app_labels,
            },
            MetricPoint {
                time: base_ts + Duration::seconds(70),
                source_kind: SourceKind::Database,
                source_id: 7,
                name: "pg.database_size_bytes".to_string(),
                value: 800_000.0,
                kind: MetricKind::Gauge,
                engine: Some("postgres".to_string()),
                environment: None,
                node_id: None,
                labels: pg_analytics_labels,
            },
        ];

        store.write_batch(points).await.expect("write_batch");

        // Range query for unmapped node metric averages 1.5 and 2.5 -> 2.0 in a 5m bucket.
        let load_5m = store
            .query_range(RangeQuery {
                source_kind: SourceKind::Node,
                source_id: 1,
                name: "node.load_avg_1m".to_string(),
                from: base_ts - Duration::minutes(1),
                to: base_ts + Duration::minutes(10),
                step: Duration::minutes(5),
                monotonic: false,
            })
            .await
            .expect("query_range node.load_avg_1m");
        assert_eq!(load_5m.len(), 1);
        assert!((load_5m[0].1 - 2.0).abs() < 1e-6);

        // Latest query returns newest values for unmapped node metrics.
        let latest = store
            .query_latest(LatestQuery {
                source_kind: SourceKind::Node,
                source_id: 1,
                names: vec![
                    "node.load_avg_1m".to_string(),
                    "node.fd_allocated".to_string(),
                ],
            })
            .await
            .expect("query_latest node");
        assert_eq!(latest.get("node.load_avg_1m"), Some(&2.5));
        assert_eq!(latest.get("node.fd_allocated"), Some(&512.0));

        // Latest-by-label returns distinct latest rows per datname.
        let by_db = store
            .query_latest_by_label(LatestByLabelQuery {
                source_kind: SourceKind::Database,
                source_id: 7,
                names: vec!["pg.database_size_bytes".to_string()],
                label_key: "datname".to_string(),
            })
            .await
            .expect("query_latest_by_label");
        assert_eq!(by_db.len(), 2);
        let by_db_map: HashMap<String, f64> = by_db
            .into_iter()
            .map(|m| (m.label_value, m.value))
            .collect();
        assert_eq!(by_db_map.get("app"), Some(&250_000.0));
        assert_eq!(by_db_map.get("analytics"), Some(&800_000.0));

        // latest_timestamp includes generic metric_points.
        let latest_ts = store
            .latest_timestamp(SourceKind::Node, 1)
            .await
            .expect("latest_timestamp")
            .expect("some timestamp");
        assert_eq!(
            latest_ts.timestamp_micros(),
            (base_ts + Duration::seconds(70)).timestamp_micros()
        );

        // Pruning removes the 9-day-old generic metric row.
        let pruned = store
            .prune(now - Duration::days(7))
            .await
            .expect("prune generic metrics");
        assert_eq!(pruned, 1);
    }
}
