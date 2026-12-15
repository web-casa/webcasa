// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Edge / Serverless HTTP SQL execution engine for DBaaS Phase 3A.
//!
//! Security properties:
//! - Connects using a dedicated non-superuser PostgreSQL role (`wc_sql_<id>`,
//!   `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT`).
//! - Defaults to `read_only` mode (`BEGIN TRANSACTION READ ONLY` + SELECT-only
//!   privileges). `read_write` grants only DML (`SELECT/INSERT/UPDATE/DELETE`)
//!   on `public` tables — never DDL or schema ownership.
//! - Uses PostgreSQL Extended Query Protocol (`tx.prepare` + typed parameter
//!   binding against `stmt.params()` OIDs, including typed SQL NULLs).
//! - Strips leading SQL comments before blocking session/transaction-control
//!   statements (`BEGIN`/`COMMIT`/`ROLLBACK`/`SET`/`RESET`/`DISCARD`) and
//!   `set_config(...)` calls.
//! - Enforces both `SET LOCAL statement_timeout` AND a Rust wall-clock deadline
//!   plus a `Drop` cleanup guard that actively cancels running PostgreSQL work
//!   and aborts the connection driver if the HTTP client disconnects.

use std::time::{Duration, Instant};

use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use futures::StreamExt;
use serde::{Deserialize, Serialize};
use tokio::task::JoinHandle;
use tokio_postgres::types::{ToSql, Type};
use tokio_postgres::{CancelToken, NoTls, Row};
use utoipa::ToSchema;

pub const HTTP_SQL_MAX_BODY_BYTES: usize = 256 * 1024;
pub const HTTP_SQL_MAX_RESPONSE_BYTES: usize = 2 * 1024 * 1024;
pub const HTTP_SQL_MAX_BATCH_STATEMENTS: usize = 20;
pub const HTTP_SQL_MAX_QUERY_CHARS: usize = 32 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum HttpSqlMode {
    ReadOnly,
    ReadWrite,
}

impl HttpSqlMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::ReadOnly => "read_only",
            Self::ReadWrite => "read_write",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, String> {
        match raw.trim() {
            "read_only" => Ok(Self::ReadOnly),
            "read_write" => Ok(Self::ReadWrite),
            other => Err(format!(
                "Invalid http_sql_mode '{other}': expected 'read_only' or 'read_write'"
            )),
        }
    }
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct HttpSqlStatementInput {
    pub query: String,
    #[serde(default)]
    pub params: Vec<serde_json::Value>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct HttpSqlRequest {
    /// Single parameterized SQL statement (mutually exclusive with `transaction`).
    #[serde(default)]
    pub query: Option<String>,
    /// Positional parameters (`$1`, `$2`, ...) for `query`.
    #[serde(default)]
    pub params: Vec<serde_json::Value>,
    /// Atomic transaction batch (max 20 statements, mutually exclusive with `query`).
    #[serde(default)]
    pub transaction: Option<Vec<HttpSqlStatementInput>>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct HttpSqlQueryResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<serde_json::Value>>,
    pub row_count: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub affected_rows: Option<u64>,
    pub truncated: bool,
    pub duration_ms: u64,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct HttpSqlResponse {
    pub mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub result: Option<HttpSqlQueryResult>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub results: Option<Vec<HttpSqlQueryResult>>,
    pub total_duration_ms: u64,
}

#[derive(Debug, thiserror::Error)]
pub enum HttpSqlExecError {
    #[error("Invalid HTTP SQL request: {0}")]
    Validation(String),
    #[error("SQL execution failed: {0}")]
    QueryFailed(String),
    #[error("SQL execution timed out after {timeout_ms}ms")]
    Timeout { timeout_ms: u64 },
    #[error("Failed to connect to target PostgreSQL service {service_id}: {reason}")]
    Connection { service_id: i32, reason: String },
}

/// Typed parameter wrapper preserving exact PostgreSQL type even for SQL NULL.
enum BoundParam {
    Bool(Option<bool>),
    I16(Option<i16>),
    I32(Option<i32>),
    I64(Option<i64>),
    F32(Option<f32>),
    F64(Option<f64>),
    Text(Option<String>),
    Json(Option<serde_json::Value>),
    Uuid(Option<uuid::Uuid>),
    Timestamptz(Option<DateTime<Utc>>),
    Timestamp(Option<NaiveDateTime>),
    Date(Option<NaiveDate>),
}

impl BoundParam {
    fn as_to_sql(&self) -> &(dyn ToSql + Sync) {
        match self {
            Self::Bool(v) => v,
            Self::I16(v) => v,
            Self::I32(v) => v,
            Self::I64(v) => v,
            Self::F32(v) => v,
            Self::F64(v) => v,
            Self::Text(v) => v,
            Self::Json(v) => v,
            Self::Uuid(v) => v,
            Self::Timestamptz(v) => v,
            Self::Timestamp(v) => v,
            Self::Date(v) => v,
        }
    }
}

fn bind_json_param(
    index: usize,
    val: &serde_json::Value,
    pg_type: &Type,
) -> Result<BoundParam, HttpSqlExecError> {
    if val.is_null() {
        return match *pg_type {
            Type::BOOL => Ok(BoundParam::Bool(None)),
            Type::INT2 => Ok(BoundParam::I16(None)),
            Type::INT4 => Ok(BoundParam::I32(None)),
            Type::INT8 => Ok(BoundParam::I64(None)),
            Type::FLOAT4 => Ok(BoundParam::F32(None)),
            Type::FLOAT8 => Ok(BoundParam::F64(None)),
            Type::TEXT | Type::VARCHAR | Type::BPCHAR | Type::NAME | Type::UNKNOWN => {
                Ok(BoundParam::Text(None))
            }
            Type::JSON | Type::JSONB => Ok(BoundParam::Json(None)),
            Type::UUID => Ok(BoundParam::Uuid(None)),
            Type::TIMESTAMPTZ => Ok(BoundParam::Timestamptz(None)),
            Type::TIMESTAMP => Ok(BoundParam::Timestamp(None)),
            Type::DATE => Ok(BoundParam::Date(None)),
            _ => Err(HttpSqlExecError::Validation(format!(
                "NULL parameter ${index} has unsupported PostgreSQL type '{}'; cast explicitly in SQL",
                pg_type.name()
            ))),
        };
    }

    match *pg_type {
        Type::BOOL => val
            .as_bool()
            .map(|v| BoundParam::Bool(Some(v)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects boolean"))),
        Type::INT2 => val
            .as_i64()
            .and_then(|n| i16::try_from(n).ok())
            .map(|v| BoundParam::I16(Some(v)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects int2"))),
        Type::INT4 => val
            .as_i64()
            .and_then(|n| i32::try_from(n).ok())
            .map(|v| BoundParam::I32(Some(v)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects int4"))),
        Type::INT8 => val
            .as_i64()
            .map(|v| BoundParam::I64(Some(v)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects int8"))),
        Type::FLOAT4 => val
            .as_f64()
            .map(|n| BoundParam::F32(Some(n as f32)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects float4"))),
        Type::FLOAT8 => val
            .as_f64()
            .map(|n| BoundParam::F64(Some(n)))
            .ok_or_else(|| HttpSqlExecError::Validation(format!("Parameter ${index} expects float8"))),
        Type::TEXT | Type::VARCHAR | Type::BPCHAR | Type::NAME | Type::UNKNOWN => match val {
            serde_json::Value::String(s) => Ok(BoundParam::Text(Some(s.clone()))),
            other => Ok(BoundParam::Text(Some(other.to_string()))),
        },
        Type::JSON | Type::JSONB => Ok(BoundParam::Json(Some(val.clone()))),
        Type::UUID => {
            let s = val.as_str().ok_or_else(|| {
                HttpSqlExecError::Validation(format!("Parameter ${index} expects UUID string"))
            })?;
            let u = uuid::Uuid::parse_str(s).map_err(|e| {
                HttpSqlExecError::Validation(format!("Parameter ${index} invalid UUID: {e}"))
            })?;
            Ok(BoundParam::Uuid(Some(u)))
        }
        Type::TIMESTAMPTZ => {
            let s = val.as_str().ok_or_else(|| {
                HttpSqlExecError::Validation(format!(
                    "Parameter ${index} expects RFC 3339 timestamptz string"
                ))
            })?;
            let dt = DateTime::parse_from_rfc3339(s)
                .map(|d| d.with_timezone(&Utc))
                .map_err(|e| {
                    HttpSqlExecError::Validation(format!(
                        "Parameter ${index} invalid RFC 3339 timestamptz: {e}"
                    ))
                })?;
            Ok(BoundParam::Timestamptz(Some(dt)))
        }
        Type::TIMESTAMP => {
            let s = val.as_str().ok_or_else(|| {
                HttpSqlExecError::Validation(format!("Parameter ${index} expects timestamp string"))
            })?;
            let dt = NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S%.f")
                .or_else(|_| NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S%.f"))
                .map_err(|e| {
                    HttpSqlExecError::Validation(format!(
                        "Parameter ${index} invalid timestamp: {e}"
                    ))
                })?;
            Ok(BoundParam::Timestamp(Some(dt)))
        }
        Type::DATE => {
            let s = val.as_str().ok_or_else(|| {
                HttpSqlExecError::Validation(format!("Parameter ${index} expects YYYY-MM-DD date"))
            })?;
            let d = NaiveDate::parse_from_str(s, "%Y-%m-%d").map_err(|e| {
                HttpSqlExecError::Validation(format!("Parameter ${index} invalid date: {e}"))
            })?;
            Ok(BoundParam::Date(Some(d)))
        }
        _ => Err(HttpSqlExecError::Validation(format!(
            "Parameter ${index} has unsupported PostgreSQL type '{}'; cast explicitly in SQL (e.g. $1::text::numeric)",
            pg_type.name()
        ))),
    }
}

/// Strip leading whitespace, `-- ...` line comments, and nested `/* ... */`
/// block comments so session-control statements cannot hide behind comments.
fn strip_leading_sql_comments(mut sql: &str) -> Result<&str, HttpSqlExecError> {
    loop {
        sql = sql.trim_start();
        if let Some(rest) = sql.strip_prefix("--") {
            match rest.find('\n') {
                Some(idx) => sql = &rest[idx + 1..],
                None => return Ok(""),
            }
            continue;
        }
        if sql.starts_with("/*") {
            let bytes = sql.as_bytes();
            let mut depth: usize = 0;
            let mut i = 0;
            let mut closed = false;
            while i + 1 < bytes.len() {
                if bytes[i] == b'/' && bytes[i + 1] == b'*' {
                    depth += 1;
                    i += 2;
                } else if bytes[i] == b'*' && bytes[i + 1] == b'/' {
                    depth = depth.saturating_sub(1);
                    i += 2;
                    if depth == 0 {
                        sql = &sql[i..];
                        closed = true;
                        break;
                    }
                } else {
                    i += 1;
                }
            }
            if !closed {
                return Err(HttpSqlExecError::Validation(
                    "Unterminated SQL block comment".to_string(),
                ));
            }
            continue;
        }
        return Ok(sql);
    }
}

/// Validate request structure before opening a DB connection.
pub fn validate_http_sql_request(
    req: &HttpSqlRequest,
    mode: HttpSqlMode,
) -> Result<Vec<HttpSqlStatementInput>, HttpSqlExecError> {
    match (&req.query, &req.transaction) {
        (Some(_), Some(_)) => Err(HttpSqlExecError::Validation(
            "Specify either 'query' or 'transaction', not both".to_string(),
        )),
        (None, None) => Err(HttpSqlExecError::Validation(
            "Request must specify 'query' or 'transaction'".to_string(),
        )),
        (Some(q), None) => {
            validate_single_sql_text(q, mode)?;
            Ok(vec![HttpSqlStatementInput {
                query: q.clone(),
                params: req.params.clone(),
            }])
        }
        (None, Some(batch)) => {
            if batch.is_empty() {
                return Err(HttpSqlExecError::Validation(
                    "Transaction batch cannot be empty".to_string(),
                ));
            }
            if batch.len() > HTTP_SQL_MAX_BATCH_STATEMENTS {
                return Err(HttpSqlExecError::Validation(format!(
                    "Transaction batch exceeds maximum of {HTTP_SQL_MAX_BATCH_STATEMENTS} statements"
                )));
            }
            for stmt in batch {
                validate_single_sql_text(&stmt.query, mode)?;
            }
            Ok(batch.clone())
        }
    }
}

fn validate_single_sql_text(q: &str, mode: HttpSqlMode) -> Result<(), HttpSqlExecError> {
    let trimmed = q.trim();
    if trimmed.is_empty() {
        return Err(HttpSqlExecError::Validation(
            "SQL query cannot be empty".to_string(),
        ));
    }
    if trimmed.len() > HTTP_SQL_MAX_QUERY_CHARS {
        return Err(HttpSqlExecError::Validation(format!(
            "SQL query exceeds {HTTP_SQL_MAX_QUERY_CHARS} bytes"
        )));
    }
    let effective = strip_leading_sql_comments(trimmed)?;
    if effective.is_empty() {
        return Err(HttpSqlExecError::Validation(
            "SQL query cannot contain only comments".to_string(),
        ));
    }
    let first_word: String = effective
        .chars()
        .take_while(|c| c.is_ascii_alphabetic() || *c == '_')
        .collect::<String>()
        .to_ascii_uppercase();
    // Strict first-word ALLOWLIST (blocks DO, CALL, COPY, SET, COMMIT, ROLLBACK, etc.)
    let allowed = match mode {
        HttpSqlMode::ReadOnly => matches!(
            first_word.as_str(),
            "SELECT" | "WITH" | "VALUES" | "TABLE"
        ),
        HttpSqlMode::ReadWrite => matches!(
            first_word.as_str(),
            "SELECT" | "WITH" | "VALUES" | "TABLE" | "INSERT" | "UPDATE" | "DELETE"
        ),
    };
    if !allowed {
        return Err(HttpSqlExecError::Validation(format!(
            "Statement starting with '{first_word}' is not permitted in {} mode",
            mode.as_str()
        )));
    }
    // Strip double-quotes before checking for `set_config` so identifier
    // quoting tricks like `"set""_config"(...)` are also rejected.
    let dequoted_lower: String = trimmed
        .chars()
        .filter(|c| *c != '"')
        .collect::<String>()
        .to_ascii_lowercase();
    if dequoted_lower.contains("set_config") {
        return Err(HttpSqlExecError::Validation(
            "Calling set_config() is not permitted through the HTTP SQL gateway".to_string(),
        ));
    }
    Ok(())
}

/// Convert a single PostgreSQL row into JSON values faithfully, returning an
/// explicit error on unsupported non-null column types instead of silently
/// emitting JSON `null`.
fn row_to_json(row: &Row) -> Result<Vec<serde_json::Value>, HttpSqlExecError> {
    let mut out = Vec::with_capacity(row.len());
    for (idx, col) in row.columns().iter().enumerate() {
        let val = match *col.type_() {
            Type::BOOL => decode_col::<bool>(row, idx, col.name())?
                .map(serde_json::Value::Bool)
                .unwrap_or(serde_json::Value::Null),
            Type::INT2 => decode_col::<i16>(row, idx, col.name())?
                .map(|v| serde_json::Value::Number(v.into()))
                .unwrap_or(serde_json::Value::Null),
            Type::INT4 => decode_col::<i32>(row, idx, col.name())?
                .map(|v| serde_json::Value::Number(v.into()))
                .unwrap_or(serde_json::Value::Null),
            Type::INT8 => decode_col::<i64>(row, idx, col.name())?
                .map(|v| serde_json::Value::Number(v.into()))
                .unwrap_or(serde_json::Value::Null),
            Type::FLOAT4 => decode_col::<f32>(row, idx, col.name())?
                .and_then(|v| serde_json::Number::from_f64(f64::from(v)))
                .map(serde_json::Value::Number)
                .unwrap_or(serde_json::Value::Null),
            Type::FLOAT8 => decode_col::<f64>(row, idx, col.name())?
                .and_then(serde_json::Number::from_f64)
                .map(serde_json::Value::Number)
                .unwrap_or(serde_json::Value::Null),
            Type::JSON | Type::JSONB => {
                decode_col::<serde_json::Value>(row, idx, col.name())?
                    .unwrap_or(serde_json::Value::Null)
            }
            Type::UUID => decode_col::<uuid::Uuid>(row, idx, col.name())?
                .map(|u| serde_json::Value::String(u.to_string()))
                .unwrap_or(serde_json::Value::Null),
            Type::TIMESTAMPTZ => decode_col::<DateTime<Utc>>(row, idx, col.name())?
                .map(|d| serde_json::Value::String(d.to_rfc3339()))
                .unwrap_or(serde_json::Value::Null),
            Type::TIMESTAMP => decode_col::<NaiveDateTime>(row, idx, col.name())?
                .map(|d| serde_json::Value::String(d.format("%Y-%m-%dT%H:%M:%S%.f").to_string()))
                .unwrap_or(serde_json::Value::Null),
            Type::DATE => decode_col::<NaiveDate>(row, idx, col.name())?
                .map(|d| serde_json::Value::String(d.format("%Y-%m-%d").to_string()))
                .unwrap_or(serde_json::Value::Null),
            Type::TIME => decode_col::<NaiveTime>(row, idx, col.name())?
                .map(|t| serde_json::Value::String(t.format("%H:%M:%S%.f").to_string()))
                .unwrap_or(serde_json::Value::Null),
            Type::BYTEA => decode_col::<Vec<u8>>(row, idx, col.name())?
                .map(|b| serde_json::Value::String(format!("\\x{}", hex::encode(b))))
                .unwrap_or(serde_json::Value::Null),
            Type::TEXT | Type::VARCHAR | Type::BPCHAR | Type::NAME | Type::UNKNOWN => {
                decode_col::<String>(row, idx, col.name())?
                    .map(serde_json::Value::String)
                    .unwrap_or(serde_json::Value::Null)
            }
            Type::TEXT_ARRAY | Type::VARCHAR_ARRAY => {
                decode_col::<Vec<Option<String>>>(row, idx, col.name())?
                    .map(|arr| {
                        serde_json::Value::Array(
                            arr.into_iter()
                                .map(|s| s.map(serde_json::Value::String).unwrap_or(serde_json::Value::Null))
                                .collect(),
                        )
                    })
                    .unwrap_or(serde_json::Value::Null)
            }
            Type::INT4_ARRAY => decode_col::<Vec<Option<i32>>>(row, idx, col.name())?
                .map(|arr| {
                    serde_json::Value::Array(
                        arr.into_iter()
                            .map(|n| n.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null))
                            .collect(),
                    )
                })
                .unwrap_or(serde_json::Value::Null),
            Type::INT8_ARRAY => decode_col::<Vec<Option<i64>>>(row, idx, col.name())?
                .map(|arr| {
                    serde_json::Value::Array(
                        arr.into_iter()
                            .map(|n| n.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null))
                            .collect(),
                    )
                })
                .unwrap_or(serde_json::Value::Null),
            _ => match row.try_get::<_, Option<String>>(idx) {
                Ok(opt) => opt
                    .map(serde_json::Value::String)
                    .unwrap_or(serde_json::Value::Null),
                Err(_) => {
                    return Err(HttpSqlExecError::QueryFailed(format!(
                        "Column '{}' has unsupported PostgreSQL result type '{}'; cast it to text (e.g. col::text) in your SQL query",
                        col.name(),
                        col.type_().name()
                    )));
                }
            },
        };
        out.push(val);
    }
    Ok(out)
}

fn decode_col<'a, T: tokio_postgres::types::FromSql<'a>>(
    row: &'a Row,
    idx: usize,
    col_name: &str,
) -> Result<Option<T>, HttpSqlExecError> {
    row.try_get::<_, Option<T>>(idx).map_err(|e| {
        HttpSqlExecError::QueryFailed(format!("Failed decoding column '{col_name}': {e}"))
    })
}

/// Ensures the background PostgreSQL connection driver is aborted AND any
/// in-flight query is actively cancelled if the HTTP request future is dropped
/// (e.g. client disconnect) or times out.
struct PgConnectionGuard {
    conn_task: JoinHandle<()>,
    cancel_token: Option<CancelToken>,
}

impl PgConnectionGuard {
    fn disarm_cancel(&mut self) {
        self.cancel_token = None;
    }
}

impl Drop for PgConnectionGuard {
    fn drop(&mut self) {
        if let Some(cancel) = self.cancel_token.take() {
            tokio::spawn(async move {
                let _ = cancel.cancel_query(NoTls).await;
            });
        }
        self.conn_task.abort();
    }
}

pub struct PgHttpSqlTarget {
    pub service_id: i32,
    pub host: String,
    pub port: u16,
    pub database: String,
    pub role_name: String,
    pub role_password: String,
    pub mode: HttpSqlMode,
    pub statement_timeout_ms: u64,
    pub max_rows: usize,
}

/// Execute a validated single query or atomic transaction batch against the
/// target PostgreSQL database with wall-clock timeout and disconnect-safe cancel.
pub async fn execute_http_sql(
    target: &PgHttpSqlTarget,
    req: &HttpSqlRequest,
) -> Result<HttpSqlResponse, HttpSqlExecError> {
    let statements = validate_http_sql_request(req, target.mode)?;
    let is_batch = req.transaction.is_some();
    let total_start = Instant::now();

    let mut cfg = tokio_postgres::Config::new();
    cfg.host(&target.host)
        .port(target.port)
        .dbname(&target.database)
        .user(&target.role_name)
        .password(&target.role_password)
        .connect_timeout(Duration::from_secs(5));

    let (mut client, connection) = cfg.connect(NoTls).await.map_err(|e| {
        HttpSqlExecError::Connection {
            service_id: target.service_id,
            reason: e.to_string(),
        }
    })?;

    let conn_task = tokio::spawn(async move {
        let _ = connection.await;
    });
    let cancel_token = client.cancel_token();
    let mut guard = PgConnectionGuard {
        conn_task,
        cancel_token: Some(cancel_token.clone()),
    };

    let deadline_ms = target.statement_timeout_ms.clamp(500, 30_000);
    let wall_budget = Duration::from_millis(deadline_ms.saturating_add(1500));

    let exec_future = async {
        let tx = client
            .build_transaction()
            .read_only(target.mode == HttpSqlMode::ReadOnly)
            .start()
            .await
            .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;

        tx.batch_execute(&format!("SET LOCAL statement_timeout = '{deadline_ms}ms';"))
            .await
            .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;

        let mut remaining_bytes = HTTP_SQL_MAX_RESPONSE_BYTES;
        let mut results = Vec::with_capacity(statements.len());

        for stmt_input in &statements {
            let stmt_start = Instant::now();
            let prepared = tx
                .prepare(stmt_input.query.trim())
                .await
                .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;

            let expected_types = prepared.params();
            if stmt_input.params.len() != expected_types.len() {
                return Err(HttpSqlExecError::Validation(format!(
                    "Statement expects {} parameters, got {}",
                    expected_types.len(),
                    stmt_input.params.len()
                )));
            }

            let mut bound = Vec::with_capacity(expected_types.len());
            for (idx, (val, pg_ty)) in stmt_input
                .params
                .iter()
                .zip(expected_types.iter())
                .enumerate()
            {
                bound.push(bind_json_param(idx + 1, val, pg_ty)?);
            }
            let param_refs: Vec<&(dyn ToSql + Sync)> =
                bound.iter().map(BoundParam::as_to_sql).collect();

            let columns: Vec<String> = prepared
                .columns()
                .iter()
                .map(|c| c.name().to_string())
                .collect();

            if columns.is_empty() {
                let affected = tx
                    .execute(&prepared, &param_refs)
                    .await
                    .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;
                results.push(HttpSqlQueryResult {
                    columns: Vec::new(),
                    rows: Vec::new(),
                    row_count: 0,
                    affected_rows: Some(affected),
                    truncated: false,
                    duration_ms: stmt_start.elapsed().as_millis() as u64,
                });
            } else {
                let row_stream = tx
                    .query_raw(&prepared, param_refs)
                    .await
                    .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;
                futures::pin_mut!(row_stream);

                let max_rows = target.max_rows.clamp(1, 5000);
                let mut rows = Vec::new();
                let mut truncated = false;

                while let Some(item) = row_stream.next().await {
                    let row = item.map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;
                    if truncated {
                        // Keep draining the cursor (without buffering or
                        // serializing) so any trailing SQL runtime error
                        // aborts and rolls back the transaction instead of
                        // committing silently.
                        continue;
                    }
                    if rows.len() >= max_rows {
                        truncated = true;
                        continue;
                    }
                    let json_row = row_to_json(&row)?;
                    let row_size = serde_json::to_vec(&json_row)
                        .map(|b| b.len())
                        .unwrap_or(64);
                    if row_size > remaining_bytes {
                        truncated = true;
                        continue;
                    }
                    remaining_bytes = remaining_bytes.saturating_sub(row_size);
                    rows.push(json_row);
                }
                let row_count = rows.len();
                results.push(HttpSqlQueryResult {
                    columns,
                    rows,
                    row_count,
                    affected_rows: None,
                    truncated,
                    duration_ms: stmt_start.elapsed().as_millis() as u64,
                });
            }
        }

        tx.commit()
            .await
            .map_err(|e| HttpSqlExecError::QueryFailed(e.to_string()))?;

        Ok::<Vec<HttpSqlQueryResult>, HttpSqlExecError>(results)
    };

    let outcome = match tokio::time::timeout(wall_budget, exec_future).await {
        Ok(res) => {
            guard.disarm_cancel();
            res
        }
        Err(_) => {
            let _ = cancel_token.cancel_query(NoTls).await;
            guard.disarm_cancel();
            Err(HttpSqlExecError::Timeout {
                timeout_ms: deadline_ms,
            })
        }
    };

    drop(guard);
    let results = outcome?;
    let total_duration_ms = total_start.elapsed().as_millis() as u64;

    if is_batch {
        Ok(HttpSqlResponse {
            mode: target.mode.as_str().to_string(),
            result: None,
            results: Some(results),
            total_duration_ms,
        })
    } else {
        Ok(HttpSqlResponse {
            mode: target.mode.as_str().to_string(),
            result: results.into_iter().next(),
            results: None,
            total_duration_ms,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_http_sql_request_shapes_and_blocks_comment_smuggled_tx_control() {
        let ok = HttpSqlRequest {
            query: Some("/* note */ SELECT id FROM items WHERE id = $1".to_string()),
            params: vec![serde_json::json!(1)],
            transaction: None,
        };
        assert!(validate_http_sql_request(&ok, HttpSqlMode::ReadOnly).is_ok());

        for blocked in [
            "SET statement_timeout = 0",
            "/* comment */ COMMIT",
            "-- line comment\nROLLBACK",
            "/* nested /* comment */ */ BEGIN",
            "DO $$ BEGIN SET LOCAL statement_timeout = 0; END $$;",
            "SELECT set_config('statement_timeout', '0', true)",
            r#"SELECT "set""_config"('statement_timeout', '0', true)"#,
            "CREATE TABLE evil (id int)",
        ] {
            let req = HttpSqlRequest {
                query: Some(blocked.to_string()),
                params: vec![],
                transaction: None,
            };
            assert!(
                validate_http_sql_request(&req, HttpSqlMode::ReadWrite).is_err(),
                "expected '{blocked}' to be rejected"
            );
        }
    }

    #[test]
    fn binds_typed_nulls_and_rejects_unsupported_types() {
        assert!(matches!(
            bind_json_param(1, &serde_json::Value::Null, &Type::INT4),
            Ok(BoundParam::I32(None))
        ));
        assert!(matches!(
            bind_json_param(1, &serde_json::Value::Null, &Type::UUID),
            Ok(BoundParam::Uuid(None))
        ));
        assert!(bind_json_param(1, &serde_json::json!(true), &Type::BOOL).is_ok());
        assert!(bind_json_param(1, &serde_json::json!(42), &Type::INT4).is_ok());
        assert!(bind_json_param(1, &serde_json::json!("abc"), &Type::INT4).is_err());
        assert!(bind_json_param(1, &serde_json::json!("123.45"), &Type::NUMERIC).is_err());
        assert!(bind_json_param(1, &serde_json::Value::Null, &Type::NUMERIC).is_err());
    }
}
