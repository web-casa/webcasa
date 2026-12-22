// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! WodenBase metric collector (`engine = "wodenbase"`, prefix `wodenbase.*`).
//!
//! Opens one short-lived `sqlx::mysql::MySqlConnection` per scrape (reusing the
//! shared MySQL-protocol helpers in [`super::mariadb`]) and collects:
//!
//! 1. `SHOW GLOBAL STATUS` — connections, threads, statement/transaction/row
//!    throughput, errors, network traffic, uptime (mandatory step).
//! 2. `SHOW GLOBAL VARIABLES` — `max_connections` for `connections_used_ratio`.
//! 3. `SHOW WB MEMORY` — controlled memory, process RSS, buffer pool sizing,
//!    hit ratio and read request volume, raw component footprints, and query
//!    execution memory.
//! 4. `information_schema.SCHEMATA` / `TABLES` — per-schema and instance-wide
//!    storage metrics, excluding `__wb_recyclebin__` and system schemas.

use async_trait::async_trait;
use sqlx::mysql::MySqlRow;
use std::collections::HashMap;
use std::time::Instant;
use tracing::{debug, warn};

use super::mariadb::{
    close_quietly, connect_with_fallback, fetch_name_value_map, fetch_schema_stats,
    push_schema_points, quoted, row_col_index, row_f64, row_string, run_query_rows_detailed,
    MySqlMetricEngine, Points, SchemaStats, HANDLER_READS, MAX_SCHEMA_SERIES, SCHEMA_METRICS,
};
use super::{Collector, CollectorConfig};
use crate::error::MetricsError;
use crate::store::MetricPoint;

const WB_STATUS_COUNTERS: &[(&str, &str)] = &[
    ("connections", "connections_created_total"),
    ("aborted_connects", "aborted_connects_total"),
    ("aborted_clients", "aborted_clients_total"),
    ("access_denied_errors", "access_denied_errors_total"),
    (
        "connection_errors_max_connections",
        "connections_refused_total",
    ),
    ("questions", "queries_total"),
    ("com_select", "statements_select_total"),
    ("com_insert", "statements_insert_total"),
    ("com_update", "statements_update_total"),
    ("com_delete", "statements_delete_total"),
    ("slow_queries", "slow_queries_total"),
    ("handler_commit", "commits_total"),
    ("handler_rollback", "rollbacks_total"),
    ("handler_write", "rows_inserted_total"),
    ("handler_update", "rows_updated_total"),
    ("handler_delete", "rows_deleted_total"),
    ("bytes_received", "network_received_bytes_total"),
    ("bytes_sent", "network_sent_bytes_total"),
];

const WB_STATUS_GAUGES: &[(&str, &str)] = &[
    ("threads_connected", "connections"),
    ("threads_running", "threads_running"),
    ("threads_cached", "threads_cached"),
    ("max_used_connections", "max_used_connections"),
    ("uptime", "uptime_seconds"),
];

const WB_VARIABLE_GAUGES: &[(&str, &str)] = &[("max_connections", "max_connections")];

/// WodenBase metric collector (`engine = "wodenbase"`, prefix `wodenbase.*`).
pub struct WodenBaseCollector {
    fallback_connection_string: Option<String>,
    require_tls: bool,
}

impl WodenBaseCollector {
    pub fn new() -> Self {
        Self {
            fallback_connection_string: None,
            require_tls: false,
        }
    }

    /// Credentials to try when the primary connection string is rejected.
    pub fn with_fallback_connection_string(mut self, connection_string: impl Into<String>) -> Self {
        self.fallback_connection_string = Some(connection_string.into());
        self
    }

    /// Require TLS (`MySqlSslMode::Required`) instead of preferring it.
    pub fn with_require_tls(mut self, require_tls: bool) -> Self {
        self.require_tls = require_tls;
        self
    }
}

impl Default for WodenBaseCollector {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl Collector for WodenBaseCollector {
    fn engine(&self) -> &'static str {
        MySqlMetricEngine::WodenBase.engine()
    }

    async fn collect(&self, config: &CollectorConfig) -> Result<Vec<MetricPoint>, MetricsError> {
        let engine = MySqlMetricEngine::WodenBase;
        let deadline = Instant::now() + config.timeout;
        let Some(mut conn) = connect_with_fallback(
            engine,
            config,
            self.fallback_connection_string.as_deref(),
            self.require_tls,
            deadline,
        )
        .await
        else {
            return Ok(vec![]);
        };

        let status = match fetch_name_value_map(
            &mut conn,
            &wb_status_query(),
            Some("SHOW GLOBAL STATUS"),
            deadline,
        )
        .await
        {
            Ok(map) => map,
            Err(err_kind) => {
                warn!(
                    source_id = config.source_id,
                    engine = engine.engine(),
                    error_kind = err_kind,
                    "failed to read SHOW GLOBAL STATUS from wodenbase; skipping scrape"
                );
                close_quietly(conn).await;
                return Ok(vec![]);
            }
        };

        let variables = fetch_name_value_map(
            &mut conn,
            &wb_variables_query(),
            Some("SHOW GLOBAL VARIABLES"),
            deadline,
        )
        .await
        .unwrap_or_else(|err_kind| {
            debug!(
                source_id = config.source_id,
                engine = engine.engine(),
                error_kind = err_kind,
                "SHOW GLOBAL VARIABLES unavailable on wodenbase; skipping variable metrics"
            );
            HashMap::new()
        });

        let memory = match run_query_rows_detailed(&mut conn, "SHOW WB MEMORY", deadline).await {
            Ok(rows) => parse_wb_memory_sqlx_rows(&rows),
            Err(failure) if failure.is_process_privilege_error => {
                warn!(
                    source_id = config.source_id,
                    engine = engine.engine(),
                    error_kind = failure.kind,
                    error_number = ?failure.error_number,
                    sql_state = ?failure.sql_state,
                    "SHOW WB MEMORY denied (missing PROCESS privilege); skipping WodenBase memory metrics"
                );
                vec![]
            }
            Err(failure) => {
                debug!(
                    source_id = config.source_id,
                    engine = engine.engine(),
                    error_kind = failure.kind,
                    error_number = ?failure.error_number,
                    sql_state = ?failure.sql_state,
                    "SHOW WB MEMORY unavailable on wodenbase; skipping memory metrics"
                );
                vec![]
            }
        };

        let (schemas, schema_totals) =
            fetch_schema_stats(&mut conn, true, deadline, config.source_id, engine).await;

        close_quietly(conn).await;

        let snapshot = WodenBaseSnapshot {
            status,
            variables,
            memory,
            schemas,
            schema_totals,
        };
        Ok(build_wodenbase_points(&snapshot, config))
    }
}

/// One row from `SHOW WB MEMORY` (17 columns on WodenBase 1.1.3; only the
/// verified metric columns are retained).
#[derive(Debug, Default, Clone, PartialEq)]
pub(crate) struct WodenBaseMemoryRow {
    pub category: String,
    pub component: String,
    pub current_bytes: Option<f64>,
    pub limit_bytes: Option<f64>,
    pub hits: Option<f64>,
    pub misses: Option<f64>,
}

/// Everything one WodenBase scrape reads before turning it into metric points.
#[derive(Debug, Default, Clone)]
pub(crate) struct WodenBaseSnapshot {
    pub status: HashMap<String, f64>,
    pub variables: HashMap<String, f64>,
    pub memory: Vec<WodenBaseMemoryRow>,
    pub schemas: Vec<SchemaStats>,
    pub schema_totals: Option<SchemaStats>,
}

fn wb_status_query() -> String {
    let names = WB_STATUS_COUNTERS
        .iter()
        .chain(WB_STATUS_GAUGES)
        .map(|(variable, _)| *variable)
        .chain(HANDLER_READS.iter().copied());
    format!(
        "SHOW GLOBAL STATUS WHERE Variable_name IN ({})",
        quoted(names)
    )
}

fn wb_variables_query() -> String {
    let names = WB_VARIABLE_GAUGES.iter().map(|(variable, _)| *variable);
    format!(
        "SHOW GLOBAL VARIABLES WHERE Variable_name IN ({})",
        quoted(names)
    )
}

fn parse_wb_memory_sqlx_rows(rows: &[MySqlRow]) -> Vec<WodenBaseMemoryRow> {
    rows.iter()
        .filter_map(|row| {
            let category = row_col_index(row, "CATEGORY").and_then(|i| row_string(row, i))?;
            let component = row_col_index(row, "COMPONENT").and_then(|i| row_string(row, i))?;
            Some(WodenBaseMemoryRow {
                category: category.trim().to_ascii_lowercase(),
                component: component.trim().to_ascii_lowercase(),
                current_bytes: row_col_index(row, "CURRENT_BYTES").and_then(|i| row_f64(row, i)),
                limit_bytes: row_col_index(row, "LIMIT_BYTES").and_then(|i| row_f64(row, i)),
                hits: row_col_index(row, "HITS").and_then(|i| row_f64(row, i)),
                misses: row_col_index(row, "MISSES").and_then(|i| row_f64(row, i)),
            })
        })
        .collect()
}

/// Parse `SHOW WB MEMORY` rows represented as `(column_name, optional_value)`
/// maps (case-insensitive column lookup), gracefully skipping missing columns
/// or non-numeric cells.
#[cfg(test)]
pub(crate) fn parse_wb_memory_maps(
    rows: &[HashMap<String, Option<String>>],
) -> Vec<WodenBaseMemoryRow> {
    fn lookup<'a>(row: &'a HashMap<String, Option<String>>, target: &str) -> Option<&'a str> {
        row.iter()
            .find(|(k, _)| k.eq_ignore_ascii_case(target))
            .and_then(|(_, v)| v.as_deref())
    }
    let lookup_f64 = |row: &HashMap<String, Option<String>>, target: &str| -> Option<f64> {
        lookup(row, target)?
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|v| v.is_finite())
    };
    rows.iter()
        .filter_map(|row| {
            let category = lookup(row, "CATEGORY")?.trim().to_ascii_lowercase();
            let component = lookup(row, "COMPONENT")?.trim().to_ascii_lowercase();
            Some(WodenBaseMemoryRow {
                category,
                component,
                current_bytes: lookup_f64(row, "CURRENT_BYTES"),
                limit_bytes: lookup_f64(row, "LIMIT_BYTES"),
                hits: lookup_f64(row, "HITS"),
                misses: lookup_f64(row, "MISSES"),
            })
        })
        .collect()
}

pub(crate) fn build_wodenbase_points(
    snapshot: &WodenBaseSnapshot,
    config: &CollectorConfig,
) -> Vec<MetricPoint> {
    let schema_series = snapshot.schemas.len().min(MAX_SCHEMA_SERIES) + 1;
    let mut out = Points::new(
        MySqlMetricEngine::WodenBase,
        config,
        64 + SCHEMA_METRICS.len() * schema_series,
    );

    let status = |name: &str| snapshot.status.get(name).copied();
    let variable = |name: &str| snapshot.variables.get(name).copied();

    for (name, suffix) in WB_STATUS_GAUGES {
        if let Some(value) = status(name) {
            out.gauge(suffix, value);
        }
    }
    for (name, suffix) in WB_STATUS_COUNTERS {
        if let Some(value) = status(name) {
            out.counter(suffix, value);
        }
    }
    let reads: Vec<f64> = HANDLER_READS.iter().filter_map(|v| status(v)).collect();
    if !reads.is_empty() {
        out.counter("rows_read_total", reads.iter().sum());
    }

    for (name, suffix) in WB_VARIABLE_GAUGES {
        if let Some(value) = variable(name) {
            out.gauge(suffix, value);
        }
    }
    if let (Some(connected), Some(max_conn)) =
        (status("threads_connected"), variable("max_connections"))
    {
        if max_conn > 0.0 {
            out.gauge("connections_used_ratio", connected / max_conn);
        }
    }

    push_wb_memory_points(&mut out, &snapshot.memory);
    push_schema_points(&mut out, &snapshot.schemas, snapshot.schema_totals.as_ref());

    out.points
}

fn push_wb_memory_points(out: &mut Points<'_>, rows: &[WodenBaseMemoryRow]) {
    for row in rows {
        match (row.category.as_str(), row.component.as_str()) {
            ("system", "controlled_memory") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("controlled_memory_bytes", cur);
                }
                if let Some(limit) = row.limit_bytes {
                    out.gauge("controlled_memory_limit_bytes", limit);
                    if let Some(cur) = row.current_bytes {
                        if limit > 0.0 {
                            out.gauge("controlled_memory_usage_ratio", (cur / limit).clamp(0.0, 1.0));
                        }
                    }
                }
            }
            ("system", "process_rss") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("process_rss_bytes", cur);
                }
            }
            ("buffer_pool", "raw_total") => {
                if let Some(limit) = row.limit_bytes {
                    out.gauge("buffer_pool_size_bytes", limit);
                }
                if let Some(cur) = row.current_bytes {
                    out.gauge("buffer_pool_used_bytes", cur);
                }
                if let (Some(cur), Some(limit)) = (row.current_bytes, row.limit_bytes) {
                    if limit > 0.0 {
                        out.gauge("buffer_pool_usage_ratio", (cur / limit).clamp(0.0, 1.0));
                    }
                }
                if let (Some(hits), Some(misses)) = (row.hits, row.misses) {
                    if hits >= 0.0 && misses >= 0.0 {
                        let requests = hits + misses;
                        let ratio = if requests > 0.0 { hits / requests } else { 1.0 };
                        out.gauge("buffer_pool_hit_ratio", ratio);
                        out.gauge("buffer_pool_read_requests", requests);
                    }
                }
            }
            ("buffer_pool", "data_raw") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("buffer_pool_data_bytes", cur);
                }
            }
            ("buffer_pool", "index_raw") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("buffer_pool_index_bytes", cur);
                }
            }
            ("buffer_pool", "vector_raw") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("buffer_pool_vector_bytes", cur);
                }
            }
            ("buffer_pool", "zone_map_raw") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("buffer_pool_zone_map_bytes", cur);
                }
            }
            ("executor", "query_execution") => {
                if let Some(cur) = row.current_bytes {
                    out.gauge("query_execution_memory_bytes", cur);
                }
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::collector::mariadb::parse_name_value_rows;
    use crate::store::{MetricKind, SourceKind};
    use std::time::Duration;

    fn config() -> CollectorConfig {
        CollectorConfig::new(21, SourceKind::Database, "mysql://unused")
            .with_environment("staging")
            .with_node_id(5)
    }

    fn point<'a>(points: &'a [MetricPoint], name: &str) -> Option<&'a MetricPoint> {
        points
            .iter()
            .find(|p| p.name == name && !p.labels.contains_key("schema"))
    }

    fn wb_mem_row_17(
        category: &str,
        component: &str,
        current: &str,
        peak: &str,
        limit: &str,
        used_pct: &str,
        hits: &str,
        misses: &str,
        hit_pct: &str,
    ) -> HashMap<String, Option<String>> {
        let mut map = HashMap::from([
            ("CATEGORY".into(), Some(category.into())),
            ("COMPONENT".into(), Some(component.into())),
            ("CURRENT_BYTES".into(), Some(current.into())),
            ("PEAK_BYTES".into(), Some(peak.into())),
            ("LIMIT_BYTES".into(), Some(limit.into())),
            ("USED_PCT".into(), Some(used_pct.into())),
            ("HITS".into(), Some(hits.into())),
            ("MISSES".into(), Some(misses.into())),
            ("HIT_PCT".into(), Some(hit_pct.into())),
        ]);
        // Pad to 17 columns mirroring real WodenBase 1.1.3 output shape.
        for idx in 10..=17 {
            map.insert(format!("EXTRA_COL_{idx}"), Some("0".into()));
        }
        map
    }

    #[test]
    fn engine_name() {
        assert_eq!(WodenBaseCollector::new().engine(), "wodenbase");
    }

    #[test]
    fn builds_full_wodenbase_status_memory_and_schema_metrics() {
        let status = parse_name_value_rows(
            [
                ("Threads_connected", "10"),
                ("Threads_running", "2"),
                ("Threads_cached", "8"),
                ("Max_used_connections", "15"),
                ("Connections", "500"),
                ("Aborted_connects", "3"),
                ("Aborted_clients", "4"),
                ("Access_denied_errors", "2"),
                ("Connection_errors_max_connections", "1"),
                ("Questions", "12000"),
                ("Com_select", "8000"),
                ("Com_insert", "1500"),
                ("Com_update", "500"),
                ("Com_delete", "200"),
                ("Slow_queries", "6"),
                ("Handler_commit", "900"),
                ("Handler_rollback", "7"),
                ("Handler_read_first", "10"),
                ("Handler_read_key", "40"),
                ("Handler_read_last", "5"),
                ("Handler_read_next", "30"),
                ("Handler_read_prev", "2"),
                ("Handler_read_rnd", "3"),
                ("Handler_read_rnd_next", "10"),
                ("Handler_write", "150"),
                ("Handler_update", "60"),
                ("Handler_delete", "12"),
                ("Bytes_received", "2048"),
                ("Bytes_sent", "8192"),
                ("Uptime", "3600"),
            ]
            .into_iter()
            .map(|(k, v)| (k.to_string(), v.to_string())),
        );
        let variables = HashMap::from([("max_connections".to_string(), 100.0)]);
        let mem_maps = vec![
            wb_mem_row_17(
                "system",
                "controlled_memory",
                "400",
                "500",
                "1000",
                "40.0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "system",
                "process_rss",
                "900",
                "950",
                "0",
                "0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "raw_total",
                "250",
                "300",
                "500",
                "50.0",
                "900",
                "100",
                "90.0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "data_raw",
                "100",
                "120",
                "500",
                "20.0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "index_raw",
                "80",
                "90",
                "500",
                "16.0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "vector_raw",
                "50",
                "60",
                "500",
                "10.0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "zone_map_raw",
                "20",
                "25",
                "500",
                "4.0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "executor",
                "query_execution",
                "64",
                "128",
                "256",
                "25.0",
                "0",
                "0",
                "0",
            ),
        ];
        let memory = parse_wb_memory_maps(&mem_maps);
        let snapshot = WodenBaseSnapshot {
            status,
            variables,
            memory,
            schemas: vec![SchemaStats {
                name: "app".into(),
                data_bytes: 1000,
                index_bytes: 500,
                free_bytes: 100,
                tables: 4,
                rows_estimated: 250,
            }],
            schema_totals: None,
        };

        let points = build_wodenbase_points(&snapshot, &config());
        for p in &points {
            assert!(p.name.starts_with("wodenbase."), "unexpected name {}", p.name);
            assert_eq!(p.engine.as_deref(), Some("wodenbase"));
            assert_eq!(p.labels.get("engine").map(String::as_str), Some("wodenbase"));
            assert_eq!(
                crate::store::is_monotonic_counter(&p.name),
                p.kind == MetricKind::Counter,
                "{} naming must match its kind",
                p.name
            );
        }

        for (name, expected, expected_kind) in [
            ("wodenbase.connections", 10.0, MetricKind::Gauge),
            ("wodenbase.threads_running", 2.0, MetricKind::Gauge),
            ("wodenbase.threads_cached", 8.0, MetricKind::Gauge),
            ("wodenbase.max_used_connections", 15.0, MetricKind::Gauge),
            ("wodenbase.max_connections", 100.0, MetricKind::Gauge),
            ("wodenbase.connections_used_ratio", 0.1, MetricKind::Gauge),
            ("wodenbase.uptime_seconds", 3600.0, MetricKind::Gauge),
            ("wodenbase.connections_created_total", 500.0, MetricKind::Counter),
            ("wodenbase.aborted_connects_total", 3.0, MetricKind::Counter),
            ("wodenbase.aborted_clients_total", 4.0, MetricKind::Counter),
            ("wodenbase.access_denied_errors_total", 2.0, MetricKind::Counter),
            ("wodenbase.connections_refused_total", 1.0, MetricKind::Counter),
            ("wodenbase.queries_total", 12000.0, MetricKind::Counter),
            ("wodenbase.statements_select_total", 8000.0, MetricKind::Counter),
            ("wodenbase.statements_insert_total", 1500.0, MetricKind::Counter),
            ("wodenbase.statements_update_total", 500.0, MetricKind::Counter),
            ("wodenbase.statements_delete_total", 200.0, MetricKind::Counter),
            ("wodenbase.slow_queries_total", 6.0, MetricKind::Counter),
            ("wodenbase.commits_total", 900.0, MetricKind::Counter),
            ("wodenbase.rollbacks_total", 7.0, MetricKind::Counter),
            ("wodenbase.rows_read_total", 100.0, MetricKind::Counter),
            ("wodenbase.rows_inserted_total", 150.0, MetricKind::Counter),
            ("wodenbase.rows_updated_total", 60.0, MetricKind::Counter),
            ("wodenbase.rows_deleted_total", 12.0, MetricKind::Counter),
            ("wodenbase.network_received_bytes_total", 2048.0, MetricKind::Counter),
            ("wodenbase.network_sent_bytes_total", 8192.0, MetricKind::Counter),
            ("wodenbase.controlled_memory_bytes", 400.0, MetricKind::Gauge),
            ("wodenbase.controlled_memory_limit_bytes", 1000.0, MetricKind::Gauge),
            ("wodenbase.controlled_memory_usage_ratio", 0.4, MetricKind::Gauge),
            ("wodenbase.process_rss_bytes", 900.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_size_bytes", 500.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_used_bytes", 250.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_usage_ratio", 0.5, MetricKind::Gauge),
            ("wodenbase.buffer_pool_hit_ratio", 0.9, MetricKind::Gauge),
            ("wodenbase.buffer_pool_read_requests", 1000.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_data_bytes", 100.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_index_bytes", 80.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_vector_bytes", 50.0, MetricKind::Gauge),
            ("wodenbase.buffer_pool_zone_map_bytes", 20.0, MetricKind::Gauge),
            ("wodenbase.query_execution_memory_bytes", 64.0, MetricKind::Gauge),
            ("wodenbase.database_size_bytes", 1500.0, MetricKind::Gauge),
            ("wodenbase.data_size_bytes", 1000.0, MetricKind::Gauge),
            ("wodenbase.index_size_bytes", 500.0, MetricKind::Gauge),
            ("wodenbase.data_free_bytes", 100.0, MetricKind::Gauge),
            ("wodenbase.tables", 4.0, MetricKind::Gauge),
            ("wodenbase.rows_estimated", 250.0, MetricKind::Gauge),
        ] {
            let p = point(&points, name).unwrap_or_else(|| panic!("missing metric {name}"));
            assert_eq!(p.value, expected, "{name}");
            assert_eq!(p.kind, expected_kind, "{name}");
        }
    }

    #[test]
    fn missing_wb_memory_columns_and_zero_hits_degrade_gracefully() {
        let partial = parse_wb_memory_maps(&[
            HashMap::from([
                ("CATEGORY".into(), Some("buffer_pool".into())),
                ("COMPONENT".into(), Some("raw_total".into())),
                ("CURRENT_BYTES".into(), Some("100".into())),
                ("LIMIT_BYTES".into(), Some("0".into())),
                ("HITS".into(), Some("0".into())),
                ("MISSES".into(), Some("0".into())),
            ]),
            HashMap::from([
                ("CATEGORY".into(), Some("system".into())),
                ("COMPONENT".into(), Some("controlled_memory".into())),
                ("CURRENT_BYTES".into(), Some("250".into())),
            ]),
            HashMap::from([("CATEGORY".into(), Some("incomplete".into()))]),
        ]);
        assert_eq!(partial.len(), 2);

        let points = build_wodenbase_points(
            &WodenBaseSnapshot {
                memory: partial,
                ..Default::default()
            },
            &config(),
        );
        assert_eq!(
            point(&points, "wodenbase.buffer_pool_hit_ratio").map(|p| p.value),
            Some(1.0)
        );
        assert_eq!(
            point(&points, "wodenbase.buffer_pool_read_requests").map(|p| p.value),
            Some(0.0)
        );
        assert!(point(&points, "wodenbase.buffer_pool_usage_ratio").is_none());
        assert_eq!(
            point(&points, "wodenbase.controlled_memory_bytes").map(|p| p.value),
            Some(250.0)
        );
        assert!(point(&points, "wodenbase.controlled_memory_limit_bytes").is_none());
        assert!(point(&points, "wodenbase.controlled_memory_usage_ratio").is_none());
    }

    #[test]
    fn wb_memory_parses_all_eight_groups_with_decimal_and_scientific_values() {
        let mem_maps = vec![
            wb_mem_row_17(
                "system",
                "controlled_memory",
                " 1024.50 ",
                "2048.00",
                "4098.00",
                "25.00",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "system",
                "process_rss",
                "1.5e6",
                "2.0e6",
                "0",
                "0",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "raw_total",
                "512.25",
                "768.00",
                "1024.50",
                "50.00",
                "750.00",
                "250.00",
                "75.00",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "data_raw",
                "200.50",
                "250.00",
                "1024.50",
                "19.57",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "index_raw",
                "120.75",
                "140.00",
                "1024.50",
                "11.79",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "vector_raw",
                "90.25",
                "100.00",
                "1024.50",
                "8.81",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "buffer_pool",
                "zone_map_raw",
                "100.75",
                "110.00",
                "1024.50",
                "9.83",
                "0",
                "0",
                "0",
            ),
            wb_mem_row_17(
                "executor",
                "query_execution",
                "2.5E+3",
                "4.0E+3",
                "8.0E+3",
                "31.25",
                "0",
                "0",
                "0",
            ),
        ];
        let memory = parse_wb_memory_maps(&mem_maps);
        assert_eq!(memory.len(), 8);
        let points = build_wodenbase_points(
            &WodenBaseSnapshot {
                memory,
                ..Default::default()
            },
            &config(),
        );
        for (name, expected) in [
            ("wodenbase.controlled_memory_bytes", 1024.5),
            ("wodenbase.controlled_memory_limit_bytes", 4098.0),
            ("wodenbase.controlled_memory_usage_ratio", 0.25),
            ("wodenbase.process_rss_bytes", 1_500_000.0),
            ("wodenbase.buffer_pool_size_bytes", 1024.5),
            ("wodenbase.buffer_pool_used_bytes", 512.25),
            ("wodenbase.buffer_pool_usage_ratio", 0.5),
            ("wodenbase.buffer_pool_hit_ratio", 0.75),
            ("wodenbase.buffer_pool_read_requests", 1000.0),
            ("wodenbase.buffer_pool_data_bytes", 200.5),
            ("wodenbase.buffer_pool_index_bytes", 120.75),
            ("wodenbase.buffer_pool_vector_bytes", 90.25),
            ("wodenbase.buffer_pool_zone_map_bytes", 100.75),
            ("wodenbase.query_execution_memory_bytes", 2500.0),
        ] {
            assert_eq!(
                point(&points, name).map(|p| p.value),
                Some(expected),
                "{name}"
            );
        }
    }

    #[tokio::test]
    async fn returns_empty_on_refused_connection() {
        let config = CollectorConfig::new(
            1,
            SourceKind::Database,
            "mysql://nobody:secret@127.0.0.1:19997/",
        )
        .with_timeout(Duration::from_secs(3));
        let result = WodenBaseCollector::new().collect(&config).await;
        assert!(matches!(result, Ok(points) if points.is_empty()));
    }
}
