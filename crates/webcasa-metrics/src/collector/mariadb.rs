// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! MariaDB and MySQL metric collectors (plus shared helpers for MySQL-protocol
//! family collectors such as [`super::wodenbase::WodenBaseCollector`]).
//!
//! Opens one short-lived `sqlx::mysql::MySqlConnection` per scrape (no pool,
//! no exporter sidecar) and reads everything over plain SQL:
//!
//! 1. `SHOW GLOBAL STATUS` — connections and threads, statement and row
//!    throughput, commits and rollbacks, locks and deadlocks, temporary tables
//!    and full scans, network traffic, the InnoDB buffer pool, redo log and
//!    data I/O, table and file handles, uptime. Only the variables this
//!    collector uses are requested.
//! 2. `SHOW GLOBAL VARIABLES` — the configured limits those values are
//!    measured against (`max_connections`, buffer pool size, table cache, open
//!    files limit, redo log size).
//! 3. `information_schema.SCHEMATA` / `TABLES` — size, table count and
//!    estimated row count per schema. Labels are per schema, never per table,
//!    and capped at [`MAX_SCHEMA_SERIES`] so a server with many schemas cannot
//!    blow up label cardinality.
//! 4. `information_schema.PROCESSLIST` / `INNODB_TRX` — active and idle
//!    connections, long-running queries and open transactions. Read only with
//!    the `PROCESS` privilege: without it the server lists the user's own
//!    threads, which would silently under-report.
//! 5. `SHOW ALL REPLICAS STATUS` (MariaDB, falling back through older and
//!    standard spellings) or `SHOW REPLICA STATUS` (MySQL, falling back to
//!    `SHOW SLAVE STATUS`) — replication lag and thread state, only when the
//!    server is a replica. A server replicating from several primaries reports
//!    its worst connection.
//!
//! The global status read is the only mandatory step. Every other step is
//! skipped on its own when it fails — typically a missing privilege, e.g. the
//! application user may not run `SHOW REPLICA STATUS`, or a variable absent on
//! MySQL 8.4+ — so one denied or unsupported query never empties the whole
//! batch.
//!
//! Limitation: the processlist and transaction metrics are gated on the
//! `PROCESS` privilege read from `information_schema.USER_PRIVILEGES`, which
//! lists privileges granted to the user directly. A `PROCESS` grant obtained
//! only through a role is not seen, so those metrics are omitted rather than
//! reported partially.
//!
//! Connection and query failures are logged (never with credentials or raw
//! connection strings) and produce an empty batch, so a slow or unreachable
//! server never blocks the scraper loop.

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use sqlx::mysql::{MySqlConnectOptions, MySqlConnection, MySqlRow, MySqlSslMode};
use sqlx::{Column, Connection, Row, TypeInfo, ValueRef};
use std::collections::HashMap;
use std::time::{Duration, Instant};
use tracing::{debug, warn};

use super::{Collector, CollectorConfig};
use crate::error::MetricsError;
use crate::store::{MetricKind, MetricPoint};

/// Engine identifier and metric namespace for MySQL-protocol collectors.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum MySqlMetricEngine {
    MariaDb,
    MySql,
    WodenBase,
}

impl MySqlMetricEngine {
    pub(crate) const fn engine(self) -> &'static str {
        match self {
            Self::MariaDb => "mariadb",
            Self::MySql => "mysql",
            Self::WodenBase => "wodenbase",
        }
    }

    pub(crate) const fn prefix(self) -> &'static str {
        self.engine()
    }
}

/// Upper bound on schemas with their own labelled series. The largest schemas
/// are kept; the unlabelled instance totals still cover every schema.
pub(crate) const MAX_SCHEMA_SERIES: usize = 100;

/// Cumulative `SHOW GLOBAL STATUS` counters → metric suffix. The scraper turns
/// them into per-interval deltas.
///
/// `Questions` counts statements sent by clients, which includes the handful
/// this collector issues per scrape — a constant offset of a few per interval.
///
/// Row operations come from the storage-engine-agnostic `Handler_*` counters:
/// current MariaDB releases no longer have MySQL's `Innodb_rows_*` status
/// variables, while `Handler_*` exist on every MariaDB and MySQL version.
/// Internal temporary tables are counted separately (`Handler_tmp_*`), so these
/// reflect rows of real tables. `Handler_commit`/`Handler_rollback` likewise
/// count transaction ends across storage engines.
const STATUS_COUNTERS: &[(&str, &str)] = &[
    // Statements
    ("questions", "queries_total"),
    ("slow_queries", "slow_queries_total"),
    ("com_select", "statements_select_total"),
    ("com_insert", "statements_insert_total"),
    ("com_update", "statements_update_total"),
    ("com_delete", "statements_delete_total"),
    ("max_statement_time_exceeded", "statements_timed_out_total"),
    // Transactions
    ("handler_commit", "commits_total"),
    ("handler_rollback", "rollbacks_total"),
    // Connections
    ("connections", "connections_created_total"),
    ("threads_created", "threads_created_total"),
    ("aborted_connects", "aborted_connects_total"),
    ("aborted_clients", "aborted_clients_total"),
    ("access_denied_errors", "access_denied_errors_total"),
    (
        "connection_errors_max_connections",
        "connections_refused_total",
    ),
    // Rows (reads are summed from HANDLER_READS)
    ("handler_write", "rows_inserted_total"),
    ("handler_update", "rows_updated_total"),
    ("handler_delete", "rows_deleted_total"),
    // Locks
    ("innodb_deadlocks", "deadlocks_total"),
    ("innodb_row_lock_waits", "row_lock_waits_total"),
    ("innodb_row_lock_time", "row_lock_wait_ms_total"),
    ("table_locks_waited", "table_locks_waited_total"),
    // Query plans
    ("created_tmp_tables", "tmp_tables_total"),
    ("created_tmp_disk_tables", "tmp_disk_tables_total"),
    ("select_scan", "full_scans_total"),
    ("select_full_join", "full_joins_total"),
    ("sort_merge_passes", "sort_merge_passes_total"),
    ("opened_tables", "tables_opened_total"),
    // I/O
    ("bytes_received", "network_received_bytes_total"),
    ("bytes_sent", "network_sent_bytes_total"),
    ("innodb_data_read", "innodb_data_read_bytes_total"),
    ("innodb_data_written", "innodb_data_written_bytes_total"),
    ("innodb_os_log_written", "redo_log_written_bytes_total"),
    ("innodb_log_waits", "redo_log_waits_total"),
    (
        "innodb_buffer_pool_wait_free",
        "buffer_pool_wait_free_total",
    ),
    ("binlog_bytes_written", "binlog_written_bytes_total"),
];

/// Row read requests by access path, summed into `<prefix>.rows_read_total`.
pub(crate) const HANDLER_READS: &[&str] = &[
    "handler_read_first",
    "handler_read_key",
    "handler_read_last",
    "handler_read_next",
    "handler_read_prev",
    "handler_read_rnd",
    "handler_read_rnd_next",
];

/// Point-in-time `SHOW GLOBAL STATUS` values → metric suffix.
///
/// None of these may end in `_total`/`_count`: the query layer charts such
/// names as monotonic counters, which would flatten a steady gauge to 0.
const STATUS_GAUGES: &[(&str, &str)] = &[
    ("threads_connected", "connections"),
    ("threads_running", "threads_running"),
    ("threads_cached", "threads_cached"),
    ("max_used_connections", "max_used_connections"),
    ("uptime", "uptime_seconds"),
    ("innodb_row_lock_current_waits", "row_lock_waits_current"),
    ("innodb_buffer_pool_bytes_data", "buffer_pool_data_bytes"),
    ("innodb_buffer_pool_bytes_dirty", "buffer_pool_dirty_bytes"),
    ("innodb_checkpoint_age", "checkpoint_age_bytes"),
    ("innodb_history_list_length", "history_list_length"),
    ("memory_used", "memory_used_bytes"),
    ("open_tables", "open_tables"),
    ("open_files", "open_files"),
];

/// Status variables read only to derive buffer pool ratios.
const BUFFER_POOL_READ_REQUESTS: &str = "innodb_buffer_pool_read_requests";
const BUFFER_POOL_READS: &str = "innodb_buffer_pool_reads";
const BUFFER_POOL_PAGES_TOTAL: &str = "innodb_buffer_pool_pages_total";
const BUFFER_POOL_PAGES_FREE: &str = "innodb_buffer_pool_pages_free";
const BUFFER_POOL_PAGES_DIRTY: &str = "innodb_buffer_pool_pages_dirty";
const DERIVED_ONLY_STATUS: &[&str] = &[
    BUFFER_POOL_READ_REQUESTS,
    BUFFER_POOL_READS,
    BUFFER_POOL_PAGES_TOTAL,
    BUFFER_POOL_PAGES_FREE,
    BUFFER_POOL_PAGES_DIRTY,
];

/// `SHOW GLOBAL VARIABLES` limits → metric suffix.
const VARIABLE_GAUGES: &[(&str, &str)] = &[
    ("max_connections", "max_connections"),
    ("innodb_buffer_pool_size", "buffer_pool_size_bytes"),
    ("table_open_cache", "table_open_cache"),
    ("open_files_limit", "open_files_limit"),
    ("innodb_log_file_size", "redo_log_size_bytes"),
];

/// `(status gauge, variable limiting it, ratio suffix)`: how close a resource
/// is to its configured limit. Withheld when the limit is 0 or unknown.
const USAGE_RATIOS: &[(&str, &str, &str)] = &[
    ("threads_connected", "max_connections", "connections_used_ratio"),
    (
        "open_tables",
        "table_open_cache",
        "table_open_cache_usage_ratio",
    ),
    ("open_files", "open_files_limit", "open_files_usage_ratio"),
    // InnoDB starts flushing aggressively — stalling writes — as the
    // checkpoint age approaches the redo log capacity.
    (
        "innodb_checkpoint_age",
        "innodb_log_file_size",
        "checkpoint_age_ratio",
    ),
];

/// Queries tried in order for MariaDB replication status.
const MARIADB_REPLICA_STATUS_QUERIES: &[&str] = &[
    "SHOW ALL REPLICAS STATUS",
    "SHOW ALL SLAVES STATUS",
    "SHOW REPLICA STATUS",
    "SHOW SLAVE STATUS",
];

/// Queries tried in order for MySQL replication status (skips MariaDB-only
/// `SHOW ALL REPLICAS STATUS` / `SHOW ALL SLAVES STATUS`).
const MYSQL_REPLICA_STATUS_QUERIES: &[&str] = &["SHOW REPLICA STATUS", "SHOW SLAVE STATUS"];

/// MariaDB metric collector (`engine = "mariadb"`, prefix `mariadb.*`).
pub struct MariaDbCollector {
    fallback_connection_string: Option<String>,
    require_tls: bool,
}

impl MariaDbCollector {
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

impl Default for MariaDbCollector {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl Collector for MariaDbCollector {
    fn engine(&self) -> &'static str {
        MySqlMetricEngine::MariaDb.engine()
    }

    async fn collect(&self, config: &CollectorConfig) -> Result<Vec<MetricPoint>, MetricsError> {
        Ok(collect_mysql_or_mariadb(
            MySqlMetricEngine::MariaDb,
            config,
            self.fallback_connection_string.as_deref(),
            self.require_tls,
        )
        .await)
    }
}

/// MySQL metric collector (`engine = "mysql"`, prefix `mysql.*`).
pub struct MySqlCollector {
    fallback_connection_string: Option<String>,
    require_tls: bool,
}

impl MySqlCollector {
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

impl Default for MySqlCollector {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl Collector for MySqlCollector {
    fn engine(&self) -> &'static str {
        MySqlMetricEngine::MySql.engine()
    }

    async fn collect(&self, config: &CollectorConfig) -> Result<Vec<MetricPoint>, MetricsError> {
        Ok(collect_mysql_or_mariadb(
            MySqlMetricEngine::MySql,
            config,
            self.fallback_connection_string.as_deref(),
            self.require_tls,
        )
        .await)
    }
}

/// Parsed MySQL-family connection URL components.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ParsedMySqlUrl {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
}

/// Parse `mysql://[user[:password]@]host[:port][/...]` into typed options.
///
/// Errors are `&'static str` so credentials can never leak into error paths.
pub(crate) fn parse_mysql_url(raw: &str) -> Result<ParsedMySqlUrl, &'static str> {
    let trimmed = raw.trim();
    let rest = if trimmed
        .get(..8)
        .is_some_and(|prefix| prefix.eq_ignore_ascii_case("mysql://"))
    {
        &trimmed[8..]
    } else if trimmed
        .get(..10)
        .is_some_and(|prefix| prefix.eq_ignore_ascii_case("mariadb://"))
    {
        &trimmed[10..]
    } else {
        return Err("connection string must start with mysql:// or mariadb://");
    };

    let authority_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = &rest[..authority_end];
    if authority.is_empty() {
        return Err("connection string is missing host");
    }

    let (userinfo, hostport) = match authority.rsplit_once('@') {
        Some((user, hp)) => (Some(user), hp),
        None => (None, authority),
    };

    let (username, password) = match userinfo {
        Some(info) => match info.split_once(':') {
            Some((u, p)) => (percent_decode(u)?, percent_decode(p)?),
            None => (percent_decode(info)?, String::new()),
        },
        None => (String::new(), String::new()),
    };

    let (host, port) = parse_host_port(hostport)?;
    Ok(ParsedMySqlUrl {
        host,
        port,
        username,
        password,
    })
}

fn parse_host_port(hostport: &str) -> Result<(String, u16), &'static str> {
    let (host, port_str) = if let Some(after_open) = hostport.strip_prefix('[') {
        let (addr, remainder) = after_open
            .split_once(']')
            .ok_or("invalid IPv6 host brackets in connection string")?;
        let port_str = if remainder.is_empty() {
            None
        } else {
            Some(
                remainder
                    .strip_prefix(':')
                    .ok_or("invalid port separator after IPv6 host")?,
            )
        };
        (addr, port_str)
    } else {
        match hostport.rsplit_once(':') {
            Some((addr, p)) => (addr, Some(p)),
            None => (hostport, None),
        }
    };

    if host.is_empty() {
        return Err("connection string host is empty");
    }

    let port = match port_str {
        None | Some("") => 3306,
        Some(p) => p
            .parse::<u16>()
            .map_err(|_| "connection string port is invalid")?,
    };
    Ok((host.to_string(), port))
}

fn percent_decode(input: &str) -> Result<String, &'static str> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 >= bytes.len() {
                return Err("truncated percent escape in connection string");
            }
            let hi = hex_digit(bytes[i + 1])
                .ok_or("invalid hex digit in connection string percent escape")?;
            let lo = hex_digit(bytes[i + 2])
                .ok_or("invalid hex digit in connection string percent escape")?;
            out.push((hi << 4) | lo);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|_| "connection string credentials are not valid UTF-8")
}

fn hex_digit(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

fn is_auth_error(err: &sqlx::Error) -> bool {
    match err {
        sqlx::Error::Database(db_err) => {
            let code_match = matches!(db_err.code().as_deref(), Some("28000" | "1045" | "1698"));
            let num_match = db_err
                .try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>()
                .is_some_and(|e| matches!(e.number(), 1044 | 1045 | 1698));
            code_match || num_match
        }
        _ => false,
    }
}

/// Sanitized error metadata safe to emit in structured logs without leaking
/// credentials or connection strings.
fn sanitized_sqlx_error(err: &sqlx::Error) -> (&'static str, Option<u16>, Option<String>) {
    match err {
        sqlx::Error::Database(db_err) => {
            let number = db_err
                .try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>()
                .map(sqlx::mysql::MySqlDatabaseError::number);
            let sql_state = db_err.code().map(|c| c.into_owned());
            ("database_error", number, sql_state)
        }
        sqlx::Error::Io(_) => ("io_error", None, None),
        sqlx::Error::Tls(_) => ("tls_error", None, None),
        sqlx::Error::Protocol(_) => ("protocol_error", None, None),
        sqlx::Error::PoolTimedOut => ("timeout", None, None),
        _ => ("connection_error", None, None),
    }
}

/// Sanitized query failure metadata safe to emit in structured logs without
/// leaking credentials or raw SQL error text.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct QueryFailure {
    pub kind: &'static str,
    pub error_number: Option<u16>,
    pub sql_state: Option<String>,
    pub is_process_privilege_error: bool,
}

pub(crate) fn is_missing_process_privilege(error_number: Option<u16>, message: &str) -> bool {
    error_number == Some(1227)
        || message.contains("1227")
        || message.to_ascii_uppercase().contains("PROCESS")
}

fn query_failure_from_sqlx(err: &sqlx::Error) -> QueryFailure {
    let (kind, error_number, sql_state) = sanitized_sqlx_error(err);
    let is_process_privilege_error = match err {
        sqlx::Error::Database(db_err) => {
            is_missing_process_privilege(error_number, db_err.message())
        }
        _ => false,
    };
    QueryFailure {
        kind,
        error_number,
        sql_state,
        is_process_privilege_error,
    }
}

pub(crate) fn mysql_ssl_mode(require_tls: bool) -> MySqlSslMode {
    if require_tls {
        MySqlSslMode::Required
    } else {
        MySqlSslMode::Preferred
    }
}

pub(crate) fn build_mysql_connect_options(
    parsed: &ParsedMySqlUrl,
    engine: MySqlMetricEngine,
    require_tls: bool,
) -> MySqlConnectOptions {
    let opts = MySqlConnectOptions::new()
        .host(&parsed.host)
        .port(parsed.port)
        .username(&parsed.username)
        .password(&parsed.password)
        .ssl_mode(mysql_ssl_mode(require_tls));
    if engine == MySqlMetricEngine::WodenBase {
        // WodenBase 1.1.3 rejects sqlx-mysql's default compound init SQL
        // (`SET sql_mode=..., time_zone='+00:00', NAMES utf8mb4`) with ERROR 1064.
        opts.pipes_as_concat(false)
            .no_engine_substitution(false)
            .timezone(None)
            .set_names(false)
    } else {
        opts
    }
}

fn remaining_timeout(deadline: Instant) -> Option<Duration> {
    let rem = deadline.saturating_duration_since(Instant::now());
    (!rem.is_zero()).then_some(rem)
}

async fn connect_once(
    url: &str,
    deadline: Instant,
    source_id: i32,
    engine: MySqlMetricEngine,
    require_tls: bool,
    role: &'static str,
) -> Result<MySqlConnection, Option<sqlx::Error>> {
    let parsed = match parse_mysql_url(url) {
        Ok(p) => p,
        Err(reason) => {
            warn!(
                source_id,
                engine = engine.engine(),
                credential_role = role,
                reason,
                "invalid MySQL-family connection string; skipping scrape"
            );
            return Err(None);
        }
    };
    let Some(timeout) = remaining_timeout(deadline) else {
        return Err(None);
    };
    let opts = build_mysql_connect_options(&parsed, engine, require_tls);

    match tokio::time::timeout(timeout, MySqlConnection::connect_with(&opts)).await {
        Ok(Ok(conn)) => Ok(conn),
        Ok(Err(err)) => {
            let (kind, error_number, sql_state) = sanitized_sqlx_error(&err);
            warn!(
                source_id,
                engine = engine.engine(),
                credential_role = role,
                require_tls,
                error_kind = kind,
                error_number = ?error_number,
                sql_state = ?sql_state,
                "failed to connect to database for metrics collection"
            );
            Err(Some(err))
        }
        Err(_elapsed) => {
            warn!(
                source_id,
                engine = engine.engine(),
                credential_role = role,
                "timed out connecting to database for metrics collection"
            );
            Err(None)
        }
    }
}

/// Connect using `config.connection_string`, falling back to `fallback_url`
/// only when the primary login is rejected with an authentication error.
pub(crate) async fn connect_with_fallback(
    engine: MySqlMetricEngine,
    config: &CollectorConfig,
    fallback_url: Option<&str>,
    require_tls: bool,
    deadline: Instant,
) -> Option<MySqlConnection> {
    match connect_once(
        &config.connection_string,
        deadline,
        config.source_id,
        engine,
        require_tls,
        "primary",
    )
    .await
    {
        Ok(conn) => Some(conn),
        Err(Some(err)) if is_auth_error(&err) => {
            let fallback = fallback_url?;
            debug!(
                source_id = config.source_id,
                engine = engine.engine(),
                "primary credentials rejected; retrying metrics connection with fallback user"
            );
            connect_once(
                fallback,
                deadline,
                config.source_id,
                engine,
                require_tls,
                "fallback",
            )
            .await
            .ok()
        }
        Err(_) => None,
    }
}

/// Close a short-lived connection cleanly so the server does not increment
/// `Aborted_clients`.
pub(crate) async fn close_quietly(conn: MySqlConnection) {
    let _ = tokio::time::timeout(Duration::from_millis(250), conn.close()).await;
}

async fn collect_mysql_or_mariadb(
    engine: MySqlMetricEngine,
    config: &CollectorConfig,
    fallback_url: Option<&str>,
    require_tls: bool,
) -> Vec<MetricPoint> {
    let deadline = Instant::now() + config.timeout;
    let Some(mut conn) =
        connect_with_fallback(engine, config, fallback_url, require_tls, deadline).await
    else {
        return vec![];
    };

    let status = match fetch_name_value_map(
        &mut conn,
        &status_query(),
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
                "failed to read SHOW GLOBAL STATUS; skipping scrape"
            );
            close_quietly(conn).await;
            return vec![];
        }
    };

    let variables = fetch_name_value_map(
        &mut conn,
        &variables_query(),
        Some("SHOW GLOBAL VARIABLES"),
        deadline,
    )
    .await
    .unwrap_or_else(|err_kind| {
        debug!(
            source_id = config.source_id,
            engine = engine.engine(),
            error_kind = err_kind,
            "SHOW GLOBAL VARIABLES unavailable; skipping variable-derived metrics"
        );
        HashMap::new()
    });

    let (schemas, schema_totals) =
        fetch_schema_stats(&mut conn, false, deadline, config.source_id, engine).await;
    let activity = fetch_activity_stats(&mut conn, deadline, config.source_id, engine).await;
    let replica = fetch_replica_status(&mut conn, engine, deadline, config.source_id).await;

    close_quietly(conn).await;

    let snapshot = MariaDbSnapshot {
        status,
        variables,
        schemas,
        schema_totals,
        activity,
        replica,
    };
    build_mysql_family_points(engine, &snapshot, config)
}

/// Run a `SHOW ...` query returning `(name, value)` rows, falling back to a
/// broader query when the filtered form is rejected by the server.
pub(crate) async fn fetch_name_value_map(
    conn: &mut MySqlConnection,
    query: &str,
    fallback_query: Option<&str>,
    deadline: Instant,
) -> Result<HashMap<String, f64>, &'static str> {
    let rows = match run_query_rows(conn, query, deadline).await {
        Ok(rows) => rows,
        Err("timeout") => return Err("timeout"),
        Err(first_err) => match fallback_query {
            Some(fb) => run_query_rows(conn, fb, deadline).await.map_err(|_| first_err)?,
            None => return Err(first_err),
        },
    };
    let pairs = rows.iter().filter_map(|row| {
        let name = row_string(row, 0)?;
        let value = row_string(row, 1)?;
        Some((name, value))
    });
    Ok(parse_name_value_rows(pairs))
}

pub(crate) async fn run_query_rows(
    conn: &mut MySqlConnection,
    query: &str,
    deadline: Instant,
) -> Result<Vec<MySqlRow>, &'static str> {
    run_query_rows_detailed(conn, query, deadline)
        .await
        .map_err(|failure| failure.kind)
}

pub(crate) async fn run_query_rows_detailed(
    conn: &mut MySqlConnection,
    query: &str,
    deadline: Instant,
) -> Result<Vec<MySqlRow>, QueryFailure> {
    let timeout = remaining_timeout(deadline).ok_or(QueryFailure {
        kind: "timeout",
        error_number: None,
        sql_state: None,
        is_process_privilege_error: false,
    })?;
    match tokio::time::timeout(timeout, sqlx::query(query).fetch_all(&mut *conn)).await {
        Ok(Ok(rows)) => Ok(rows),
        Ok(Err(err)) => Err(query_failure_from_sqlx(&err)),
        Err(_elapsed) => Err(QueryFailure {
            kind: "timeout",
            error_number: None,
            sql_state: None,
            is_process_privilege_error: false,
        }),
    }
}

pub(crate) fn row_col_index(row: &MySqlRow, target: &str) -> Option<usize> {
    row.columns()
        .iter()
        .position(|col| col.name().eq_ignore_ascii_case(target))
}

fn row_decimal_bytes<'a>(row: &'a MySqlRow, index: usize) -> Option<&'a [u8]> {
    let raw = row.try_get_raw(index).ok()?;
    if raw.is_null() {
        return None;
    }
    let type_info = raw.type_info();
    let type_name = type_info.name();
    if !(type_name.eq_ignore_ascii_case("DECIMAL") || type_name.eq_ignore_ascii_case("NEWDECIMAL"))
    {
        return None;
    }
    // `MySqlValueRef::as_bytes` is crate-private in sqlx-mysql 0.8.
    // MySQL sends DECIMAL/NEWDECIMAL as ASCII text bytes in both text and binary protocols.
    row.try_get_unchecked::<&[u8], _>(index).ok()
}

pub(crate) fn parse_f64_bytes(bytes: &[u8]) -> Option<f64> {
    std::str::from_utf8(bytes)
        .ok()?
        .trim()
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite())
}

pub(crate) fn row_string(row: &MySqlRow, index: usize) -> Option<String> {
    if index >= row.len() {
        return None;
    }
    if let Ok(val) = row.try_get::<Option<String>, _>(index) {
        return val;
    }
    if let Ok(val) = row.try_get::<Option<Vec<u8>>, _>(index) {
        return val.and_then(|bytes| String::from_utf8(bytes).ok());
    }
    if let Ok(val) = row.try_get::<Option<u64>, _>(index) {
        return val.map(|n| n.to_string());
    }
    if let Ok(val) = row.try_get::<Option<i64>, _>(index) {
        return val.map(|n| n.to_string());
    }
    if let Ok(val) = row.try_get::<Option<f64>, _>(index) {
        return val.map(|n| n.to_string());
    }
    row_decimal_bytes(row, index)
        .and_then(|bytes| std::str::from_utf8(bytes).ok())
        .map(str::to_owned)
}

pub(crate) fn row_f64(row: &MySqlRow, index: usize) -> Option<f64> {
    if index >= row.len() {
        return None;
    }
    if let Ok(val) = row.try_get::<Option<f64>, _>(index) {
        return val.filter(|v| v.is_finite());
    }
    if let Ok(val) = row.try_get::<Option<f32>, _>(index) {
        return val.map(f64::from).filter(|v| v.is_finite());
    }
    if let Ok(val) = row.try_get::<Option<u64>, _>(index) {
        return val.map(|v| v as f64);
    }
    if let Ok(val) = row.try_get::<Option<i64>, _>(index) {
        return val.map(|v| v as f64);
    }
    if let Ok(val) = row.try_get::<Option<u32>, _>(index) {
        return val.map(f64::from);
    }
    if let Ok(val) = row.try_get::<Option<i32>, _>(index) {
        return val.map(f64::from);
    }
    row_decimal_bytes(row, index)
        .and_then(parse_f64_bytes)
        .or_else(|| row_string(row, index).and_then(|s| parse_f64_bytes(s.as_bytes())))
}

fn row_u64_by_name(row: &MySqlRow, name: &str) -> u64 {
    row_col_index(row, name)
        .and_then(|idx| row_f64(row, idx))
        .filter(|v| *v >= 0.0)
        .map(|v| v as u64)
        .unwrap_or(0)
}

fn row_string_by_name(row: &MySqlRow, name: &str) -> Option<String> {
    let idx = row_col_index(row, name)?;
    row_string(row, idx)
}

fn row_f64_by_name(row: &MySqlRow, name: &str) -> Option<f64> {
    let idx = row_col_index(row, name)?;
    row_f64(row, idx)
}

pub(crate) fn schema_names_query(exclude_recyclebin: bool) -> &'static str {
    if exclude_recyclebin {
        "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA \
         WHERE SCHEMA_NAME NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys', '__wb_recyclebin__') \
         ORDER BY SCHEMA_NAME ASC \
         LIMIT 100"
    } else {
        "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA \
         WHERE SCHEMA_NAME NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys') \
         ORDER BY SCHEMA_NAME ASC \
         LIMIT 100"
    }
}

pub(crate) fn schema_totals_query(exclude_recyclebin: bool) -> &'static str {
    if exclude_recyclebin {
        "SELECT \
                CAST(COALESCE(SUM(DATA_LENGTH), 0) AS UNSIGNED) AS data_bytes, \
                CAST(COALESCE(SUM(INDEX_LENGTH), 0) AS UNSIGNED) AS index_bytes, \
                CAST(COALESCE(SUM(DATA_FREE), 0) AS UNSIGNED) AS free_bytes, \
                CAST(COUNT(*) AS UNSIGNED) AS table_count, \
                CAST(COALESCE(SUM(TABLE_ROWS), 0) AS UNSIGNED) AS rows_estimated \
         FROM information_schema.TABLES \
         WHERE TABLE_TYPE = 'BASE TABLE' \
           AND TABLE_SCHEMA NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys', '__wb_recyclebin__')"
    } else {
        "SELECT \
                CAST(COALESCE(SUM(DATA_LENGTH), 0) AS UNSIGNED) AS data_bytes, \
                CAST(COALESCE(SUM(INDEX_LENGTH), 0) AS UNSIGNED) AS index_bytes, \
                CAST(COALESCE(SUM(DATA_FREE), 0) AS UNSIGNED) AS free_bytes, \
                CAST(COUNT(*) AS UNSIGNED) AS table_count, \
                CAST(COALESCE(SUM(TABLE_ROWS), 0) AS UNSIGNED) AS rows_estimated \
         FROM information_schema.TABLES \
         WHERE TABLE_TYPE = 'BASE TABLE' \
           AND TABLE_SCHEMA NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys')"
    }
}

pub(crate) fn schema_stats_query(exclude_recyclebin: bool) -> &'static str {
    if exclude_recyclebin {
        "SELECT TABLE_SCHEMA, \
                CAST(COALESCE(SUM(DATA_LENGTH), 0) AS UNSIGNED) AS data_bytes, \
                CAST(COALESCE(SUM(INDEX_LENGTH), 0) AS UNSIGNED) AS index_bytes, \
                CAST(COALESCE(SUM(DATA_FREE), 0) AS UNSIGNED) AS free_bytes, \
                CAST(COUNT(*) AS UNSIGNED) AS table_count, \
                CAST(COALESCE(SUM(TABLE_ROWS), 0) AS UNSIGNED) AS rows_estimated \
         FROM information_schema.TABLES \
         WHERE TABLE_TYPE = 'BASE TABLE' \
           AND TABLE_SCHEMA NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys', '__wb_recyclebin__') \
         GROUP BY TABLE_SCHEMA \
         ORDER BY (COALESCE(SUM(DATA_LENGTH), 0) + COALESCE(SUM(INDEX_LENGTH), 0)) DESC, TABLE_SCHEMA ASC \
         LIMIT 100"
    } else {
        "SELECT TABLE_SCHEMA, \
                CAST(COALESCE(SUM(DATA_LENGTH), 0) AS UNSIGNED) AS data_bytes, \
                CAST(COALESCE(SUM(INDEX_LENGTH), 0) AS UNSIGNED) AS index_bytes, \
                CAST(COALESCE(SUM(DATA_FREE), 0) AS UNSIGNED) AS free_bytes, \
                CAST(COUNT(*) AS UNSIGNED) AS table_count, \
                CAST(COALESCE(SUM(TABLE_ROWS), 0) AS UNSIGNED) AS rows_estimated \
         FROM information_schema.TABLES \
         WHERE TABLE_TYPE = 'BASE TABLE' \
           AND TABLE_SCHEMA NOT IN ('information_schema', 'mysql', 'performance_schema', 'sys') \
         GROUP BY TABLE_SCHEMA \
         ORDER BY (COALESCE(SUM(DATA_LENGTH), 0) + COALESCE(SUM(INDEX_LENGTH), 0)) DESC, TABLE_SCHEMA ASC \
         LIMIT 100"
    }
}

pub(crate) async fn fetch_schema_stats(
    conn: &mut MySqlConnection,
    exclude_recyclebin: bool,
    deadline: Instant,
    source_id: i32,
    engine: MySqlMetricEngine,
) -> (Vec<SchemaStats>, Option<SchemaStats>) {
    let table_rows = match run_query_rows(conn, schema_stats_query(exclude_recyclebin), deadline).await
    {
        Ok(rows) => rows,
        Err(err_kind) => {
            debug!(
                source_id,
                engine = engine.engine(),
                error_kind = err_kind,
                "failed to query information_schema.TABLES; skipping schema metrics"
            );
            return (vec![], None);
        }
    };

    let measured: Vec<SchemaStats> = table_rows
        .iter()
        .filter_map(|row| {
            let name = row_string_by_name(row, "TABLE_SCHEMA")?;
            Some(SchemaStats {
                name,
                data_bytes: row_u64_by_name(row, "data_bytes"),
                index_bytes: row_u64_by_name(row, "index_bytes"),
                free_bytes: row_u64_by_name(row, "free_bytes"),
                tables: row_u64_by_name(row, "table_count"),
                rows_estimated: row_u64_by_name(row, "rows_estimated"),
            })
        })
        .collect();

    let totals_row = match run_query_rows(conn, schema_totals_query(exclude_recyclebin), deadline).await
    {
        Ok(rows) => rows.into_iter().next().map(|row| SchemaStats {
            name: String::new(),
            data_bytes: row_u64_by_name(&row, "data_bytes"),
            index_bytes: row_u64_by_name(&row, "index_bytes"),
            free_bytes: row_u64_by_name(&row, "free_bytes"),
            tables: row_u64_by_name(&row, "table_count"),
            rows_estimated: row_u64_by_name(&row, "rows_estimated"),
        }),
        Err(err_kind) => {
            debug!(
                source_id,
                engine = engine.engine(),
                error_kind = err_kind,
                "failed to aggregate information_schema.TABLES totals; falling back to top-K sum"
            );
            None
        }
    };

    let names = match run_query_rows(conn, schema_names_query(exclude_recyclebin), deadline).await {
        Ok(rows) => rows
            .iter()
            .filter_map(|row| row_string_by_name(row, "SCHEMA_NAME"))
            .collect(),
        Err(_) => vec![],
    };

    let schemas = with_empty_schemas(measured, names);
    let schema_totals = if schemas.is_empty() {
        None
    } else {
        totals_row
    };
    (schemas, schema_totals)
}

async fn has_direct_process_privilege(conn: &mut MySqlConnection, deadline: Instant) -> bool {
    let current_user = match run_query_rows(conn, "SELECT CURRENT_USER()", deadline).await {
        Ok(rows) => rows.first().and_then(|row| row_string(row, 0)),
        Err(_) => return false,
    };
    let Some(current_user) = current_user else {
        return false;
    };
    let Some((user, host)) = current_user.rsplit_once('@') else {
        return false;
    };
    let expected_grantee = format!("'{user}'@'{host}'");

    let rows = match run_query_rows(
        conn,
        "SELECT GRANTEE FROM information_schema.USER_PRIVILEGES WHERE PRIVILEGE_TYPE = 'PROCESS'",
        deadline,
    )
    .await
    {
        Ok(rows) => rows,
        Err(_) => return false,
    };
    rows.iter()
        .filter_map(|row| row_string(row, 0))
        .any(|grantee| grantee == expected_grantee)
}

async fn fetch_activity_stats(
    conn: &mut MySqlConnection,
    deadline: Instant,
    source_id: i32,
    engine: MySqlMetricEngine,
) -> Option<ActivityStats> {
    if !has_direct_process_privilege(conn, deadline).await {
        debug!(
            source_id,
            engine = engine.engine(),
            "PROCESS privilege not granted directly; skipping processlist and transaction metrics"
        );
        return None;
    }

    let process_query = "\
        SELECT \
            CAST(COALESCE(SUM(CASE WHEN COMMAND <> 'Sleep' THEN 1 ELSE 0 END), 0) AS UNSIGNED) AS active_count, \
            CAST(COALESCE(SUM(CASE WHEN COMMAND = 'Sleep' THEN 1 ELSE 0 END), 0) AS UNSIGNED) AS idle_count, \
            CAST(COALESCE(SUM(CASE WHEN COMMAND <> 'Sleep' AND TIME >= 30 THEN 1 ELSE 0 END), 0) AS UNSIGNED) AS long_running, \
            CAST(COALESCE(MAX(CASE WHEN COMMAND <> 'Sleep' THEN TIME ELSE 0 END), 0) AS UNSIGNED) AS oldest_query \
        FROM information_schema.PROCESSLIST \
        WHERE ID <> CONNECTION_ID() \
          AND COMMAND NOT IN ('Daemon', 'Binlog Dump', 'Binlog Dump GTID', 'Connect', 'Replication') \
          AND USER NOT IN ('system user', 'event_scheduler')";

    let rows = run_query_rows(conn, process_query, deadline).await.ok()?;
    let row = rows.first()?;

    let transactions = run_query_rows(
        conn,
        "SELECT \
             CAST(COUNT(*) AS UNSIGNED) AS open_trx, \
             CAST(COALESCE(MAX(TIMESTAMPDIFF(SECOND, trx_started, NOW())), 0) AS SIGNED) AS oldest_seconds \
         FROM information_schema.INNODB_TRX",
        deadline,
    )
    .await
    .ok()
    .and_then(|trx_rows| {
        let trx_row = trx_rows.first()?;
        Some(TransactionStats {
            open: row_f64_by_name(trx_row, "open_trx").unwrap_or(0.0),
            oldest_seconds: row_f64_by_name(trx_row, "oldest_seconds")
                .unwrap_or(0.0)
                .max(0.0),
        })
    });

    Some(ActivityStats {
        connections_active: row_f64_by_name(row, "active_count").unwrap_or(0.0),
        connections_idle: row_f64_by_name(row, "idle_count").unwrap_or(0.0),
        queries_long_running: row_f64_by_name(row, "long_running").unwrap_or(0.0),
        oldest_query_seconds: row_f64_by_name(row, "oldest_query").unwrap_or(0.0),
        transactions,
    })
}

async fn fetch_replica_status(
    conn: &mut MySqlConnection,
    engine: MySqlMetricEngine,
    deadline: Instant,
    source_id: i32,
) -> Option<ReplicaStatus> {
    let queries = match engine {
        MySqlMetricEngine::MariaDb => MARIADB_REPLICA_STATUS_QUERIES,
        MySqlMetricEngine::MySql => MYSQL_REPLICA_STATUS_QUERIES,
        MySqlMetricEngine::WodenBase => return None,
    };
    for query in queries {
        match run_query_rows(conn, query, deadline).await {
            Ok(rows) => {
                let parsed: Vec<ReplicaStatus> = rows
                    .iter()
                    .map(|row| {
                        let lag_seconds = row_f64_by_name(row, "Seconds_Behind_Source")
                            .or_else(|| row_f64_by_name(row, "Seconds_Behind_Master"));
                        let io_running = row_string_by_name(row, "Replica_IO_Running")
                            .or_else(|| row_string_by_name(row, "Slave_IO_Running"))
                            .is_some_and(|v| v.eq_ignore_ascii_case("Yes"));
                        let sql_running = row_string_by_name(row, "Replica_SQL_Running")
                            .or_else(|| row_string_by_name(row, "Slave_SQL_Running"))
                            .is_some_and(|v| v.eq_ignore_ascii_case("Yes"));
                        ReplicaStatus {
                            lag_seconds,
                            io_running,
                            sql_running,
                        }
                    })
                    .collect();
                return aggregate_replicas(&parsed);
            }
            Err("timeout") => {
                debug!(
                    source_id,
                    engine = engine.engine(),
                    "timed out querying replication status"
                );
                return None;
            }
            Err(_) => continue,
        }
    }
    None
}

/// Everything one scrape reads from the server, before it becomes points.
#[derive(Debug, Default, Clone)]
pub(crate) struct MariaDbSnapshot {
    /// Numeric `SHOW GLOBAL STATUS` values keyed by lowercase variable name.
    pub status: HashMap<String, f64>,
    /// Numeric `SHOW GLOBAL VARIABLES` values keyed by lowercase name.
    pub variables: HashMap<String, f64>,
    /// Per-schema storage (bounded top-K); empty when the schema query failed.
    pub schemas: Vec<SchemaStats>,
    /// Exact instance-wide totals across every schema, independent of the
    /// top-K limit on `schemas`.
    pub schema_totals: Option<SchemaStats>,
    /// Client thread and transaction activity; `None` without the `PROCESS`
    /// privilege.
    pub activity: Option<ActivityStats>,
    /// `None` when this server is not a replica or the status could not be
    /// read.
    pub replica: Option<ReplicaStatus>,
}

/// Storage of one schema, summed over its base tables. Sizes and row counts
/// come from table statistics: exact for sizes, an estimate for InnoDB rows.
#[derive(Debug, Default, Clone, PartialEq)]
pub(crate) struct SchemaStats {
    pub name: String,
    pub data_bytes: u64,
    pub index_bytes: u64,
    /// Allocated but unused space, reclaimable with `OPTIMIZE TABLE`.
    pub free_bytes: u64,
    pub tables: u64,
    pub rows_estimated: u64,
}

impl SchemaStats {
    fn size_bytes(&self) -> u64 {
        self.data_bytes.saturating_add(self.index_bytes)
    }
}

/// Reads one per-schema value.
type SchemaValue = fn(&SchemaStats) -> u64;

/// Per-schema gauges: one series per schema (label `schema`) plus an
/// unlabelled instance total over every schema.
pub(crate) const SCHEMA_METRICS: &[(&str, SchemaValue)] = &[
    ("database_size_bytes", SchemaStats::size_bytes),
    ("data_size_bytes", |s| s.data_bytes),
    ("index_size_bytes", |s| s.index_bytes),
    ("data_free_bytes", |s| s.free_bytes),
    ("tables", |s| s.tables),
    ("rows_estimated", |s| s.rows_estimated),
];

#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub(crate) struct ActivityStats {
    /// Client threads executing a statement.
    pub connections_active: f64,
    /// Client threads connected but idle.
    pub connections_idle: f64,
    /// Statements running for 30 s or more.
    pub queries_long_running: f64,
    /// Age of the longest-running statement; 0 when none runs.
    pub oldest_query_seconds: f64,
    /// `None` when `INNODB_TRX` could not be read.
    pub transactions: Option<TransactionStats>,
}

#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub(crate) struct TransactionStats {
    pub open: f64,
    /// Age of the oldest open transaction; 0 when none is open.
    pub oldest_seconds: f64,
}

#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub(crate) struct ReplicaStatus {
    /// Seconds behind the primary; `None` while replication is stopped.
    pub lag_seconds: Option<f64>,
    /// The I/O thread is connected to the primary (`Yes`, not `Connecting`).
    pub io_running: bool,
    pub sql_running: bool,
}

/// Add a zeroed entry for every name in `names` that `measured` lacks.
pub(crate) fn with_empty_schemas(
    mut measured: Vec<SchemaStats>,
    names: impl IntoIterator<Item = String>,
) -> Vec<SchemaStats> {
    let mut known: std::collections::HashSet<String> =
        measured.iter().map(|schema| schema.name.clone()).collect();
    for name in names {
        if known.insert(name.clone()) {
            measured.push(SchemaStats {
                name,
                ..Default::default()
            });
        }
    }
    measured
}

/// One status for a server replicating from several primaries: it is only as
/// healthy as its worst connection, so the lag is the largest known lag and a
/// thread counts as running only if it runs on every connection. `None` when
/// the server is not a replica.
fn aggregate_replicas(sources: &[ReplicaStatus]) -> Option<ReplicaStatus> {
    if sources.is_empty() {
        return None;
    }
    Some(ReplicaStatus {
        lag_seconds: sources
            .iter()
            .filter_map(|source| source.lag_seconds)
            .reduce(f64::max),
        io_running: sources.iter().all(|source| source.io_running),
        sql_running: sources.iter().all(|source| source.sql_running),
    })
}

/// `SHOW GLOBAL STATUS` restricted to the variables this collector reads, so
/// the server does not serialise its ~500 status variables every scrape.
fn status_query() -> String {
    let names = STATUS_COUNTERS
        .iter()
        .chain(STATUS_GAUGES)
        .map(|(variable, _)| *variable)
        .chain(HANDLER_READS.iter().copied())
        .chain(DERIVED_ONLY_STATUS.iter().copied());
    format!(
        "SHOW GLOBAL STATUS WHERE Variable_name IN ({})",
        quoted(names)
    )
}

/// `SHOW GLOBAL VARIABLES` restricted to the limits this collector reports.
fn variables_query() -> String {
    let names = VARIABLE_GAUGES.iter().map(|(variable, _)| *variable);
    format!(
        "SHOW GLOBAL VARIABLES WHERE Variable_name IN ({})",
        quoted(names)
    )
}

/// `'a', 'b'` for an `IN` list of the compile-time variable names above.
pub(crate) fn quoted<'a>(names: impl Iterator<Item = &'a str>) -> String {
    names
        .map(|name| format!("'{name}'"))
        .collect::<Vec<_>>()
        .join(", ")
}

/// Keep the numeric values of `SHOW STATUS`-style rows, keyed by lowercase
/// name. Non-numeric values (`ON`, `OFF`, version strings) are dropped.
pub(crate) fn parse_name_value_rows(
    rows: impl IntoIterator<Item = (String, String)>,
) -> HashMap<String, f64> {
    rows.into_iter()
        .filter_map(|(name, value)| {
            let number = value.trim().parse::<f64>().ok().filter(|v| v.is_finite())?;
            Some((name.to_ascii_lowercase(), number))
        })
        .collect()
}

/// Accumulates the points of one scrape with shared timestamp and labels.
pub(crate) struct Points<'a> {
    engine: MySqlMetricEngine,
    config: &'a CollectorConfig,
    time: DateTime<Utc>,
    base_labels: HashMap<String, String>,
    pub(crate) points: Vec<MetricPoint>,
}

impl<'a> Points<'a> {
    pub(crate) fn new(
        engine: MySqlMetricEngine,
        config: &'a CollectorConfig,
        capacity: usize,
    ) -> Self {
        let mut base_labels: HashMap<String, String> = HashMap::new();
        base_labels.insert("engine".into(), engine.engine().into());
        if let Some(env) = &config.environment {
            base_labels.insert("environment".into(), env.clone());
        }
        Self {
            engine,
            config,
            time: Utc::now(),
            base_labels,
            points: Vec::with_capacity(capacity),
        }
    }

    pub(crate) fn push(&mut self, suffix: &str, value: f64, kind: MetricKind, schema: Option<&str>) {
        let mut labels = self.base_labels.clone();
        if let Some(schema) = schema {
            labels.insert("schema".into(), schema.to_owned());
        }
        self.points.push(MetricPoint {
            time: self.time,
            source_kind: self.config.source_kind.clone(),
            source_id: self.config.source_id,
            name: format!("{}.{suffix}", self.engine.prefix()),
            value,
            kind,
            engine: Some(self.engine.engine().into()),
            environment: self.config.environment.clone(),
            node_id: self.config.node_id,
            labels,
        });
    }

    pub(crate) fn gauge(&mut self, suffix: &str, value: f64) {
        self.push(suffix, value, MetricKind::Gauge, None);
    }

    pub(crate) fn counter(&mut self, suffix: &str, value: f64) {
        self.push(suffix, value, MetricKind::Counter, None);
    }
}

/// Turn a MariaDB snapshot into `mariadb.*` metric points.
#[cfg(test)]
pub(crate) fn build_points(
    snapshot: &MariaDbSnapshot,
    config: &CollectorConfig,
) -> Vec<MetricPoint> {
    build_mysql_family_points(MySqlMetricEngine::MariaDb, snapshot, config)
}

/// Turn a snapshot into metric points for `mariadb` or `mysql`. A variable
/// missing from the snapshot skips the metrics that need it; it never fails
/// the batch.
pub(crate) fn build_mysql_family_points(
    engine: MySqlMetricEngine,
    snapshot: &MariaDbSnapshot,
    config: &CollectorConfig,
) -> Vec<MetricPoint> {
    let schema_series = snapshot.schemas.len().min(MAX_SCHEMA_SERIES) + 1;
    let mut out = Points::new(engine, config, 96 + SCHEMA_METRICS.len() * schema_series);

    let status = |name: &str| snapshot.status.get(name).copied();
    let variable = |name: &str| snapshot.variables.get(name).copied();

    for (name, suffix) in STATUS_GAUGES {
        if let Some(value) = status(name) {
            out.gauge(suffix, value);
        }
    }
    for (name, suffix) in STATUS_COUNTERS {
        if let Some(value) = status(name) {
            out.counter(suffix, value);
        }
    }
    let reads: Vec<f64> = HANDLER_READS.iter().filter_map(|v| status(v)).collect();
    if !reads.is_empty() {
        out.counter("rows_read_total", reads.iter().sum());
    }

    for (name, suffix) in VARIABLE_GAUGES {
        if let Some(value) = variable(name) {
            out.gauge(suffix, value);
        }
    }
    for (used, limit, suffix) in USAGE_RATIOS {
        if let (Some(used), Some(limit)) = (status(used), variable(limit)) {
            if limit > 0.0 {
                out.gauge(suffix, used / limit);
            }
        }
    }

    push_buffer_pool_ratios(&mut out, &status);

    if let Some(activity) = &snapshot.activity {
        out.gauge("connections_active", activity.connections_active);
        out.gauge("connections_idle", activity.connections_idle);
        out.gauge("queries_long_running", activity.queries_long_running);
        out.gauge("oldest_query_seconds", activity.oldest_query_seconds);
        if let Some(transactions) = &activity.transactions {
            out.gauge("transactions_open", transactions.open);
            out.gauge("oldest_transaction_seconds", transactions.oldest_seconds);
        }
    }

    if let Some(replica) = &snapshot.replica {
        if let Some(lag) = replica.lag_seconds {
            out.gauge("replication_lag_seconds", lag);
        }
        out.gauge("replica_io_running", flag(replica.io_running));
        out.gauge("replica_sql_running", flag(replica.sql_running));
    }

    push_schema_points(&mut out, &snapshot.schemas, snapshot.schema_totals.as_ref());

    out.points
}

fn flag(value: bool) -> f64 {
    if value {
        1.0
    } else {
        0.0
    }
}

/// Buffer pool hit ratio, fill and dirty share.
fn push_buffer_pool_ratios(out: &mut Points<'_>, status: &impl Fn(&str) -> Option<f64>) {
    if let (Some(requests), Some(disk_reads)) =
        (status(BUFFER_POOL_READ_REQUESTS), status(BUFFER_POOL_READS))
    {
        let ratio = if requests == 0.0 && disk_reads == 0.0 {
            Some(1.0)
        } else if disk_reads <= requests {
            Some(1.0 - disk_reads / requests)
        } else {
            None
        };
        if let Some(ratio) = ratio {
            out.gauge("buffer_pool_hit_ratio", ratio);
        }
        out.gauge("buffer_pool_read_requests", requests);
    }

    if let Some(total) = status(BUFFER_POOL_PAGES_TOTAL).filter(|t| *t > 0.0) {
        if let Some(free) = status(BUFFER_POOL_PAGES_FREE) {
            out.gauge(
                "buffer_pool_usage_ratio",
                ((total - free) / total).clamp(0.0, 1.0),
            );
        }
        if let Some(dirty) = status(BUFFER_POOL_PAGES_DIRTY) {
            out.gauge("buffer_pool_dirty_ratio", (dirty / total).clamp(0.0, 1.0));
        }
    }
}

/// One series per schema (largest first, capped) plus an unlabelled instance
/// total over every schema for the stat tiles. When `schema_totals` is given
/// it is used verbatim so top-K capping on `schemas` never under-reports the
/// instance total.
pub(crate) fn push_schema_points(
    out: &mut Points<'_>,
    schemas: &[SchemaStats],
    schema_totals: Option<&SchemaStats>,
) {
    if schemas.is_empty() && schema_totals.is_none() {
        return;
    }
    let mut largest: Vec<&SchemaStats> = schemas.iter().collect();
    largest.sort_by(|a, b| {
        b.size_bytes()
            .cmp(&a.size_bytes())
            .then_with(|| a.name.cmp(&b.name))
    });
    for schema in largest.into_iter().take(MAX_SCHEMA_SERIES) {
        for (suffix, value) in SCHEMA_METRICS {
            out.push(
                suffix,
                value(schema) as f64,
                MetricKind::Gauge,
                Some(&schema.name),
            );
        }
    }
    for (suffix, value) in SCHEMA_METRICS {
        let total = match schema_totals {
            Some(totals) => value(totals),
            None => schemas
                .iter()
                .fold(0u64, |acc, schema| acc.saturating_add(value(schema))),
        };
        out.gauge(suffix, total as f64);
    }
}

#[cfg(test)]
mod tests;
