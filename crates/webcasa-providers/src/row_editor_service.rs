// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Studio Lite Controlled Row Editor for PostgreSQL (DBaaS Phase 3B).
//!
//! Security & integrity guarantees:
//! - Interactive console only (never exposed to MCP).
//! - Resolves target relation by `pg_class.oid` inside the transaction; only
//!   ordinary/partitioned tables (`relkind IN ('r', 'p')`) in non-system
//!   schemas are editable.
//! - Introspects columns & primary key from `pg_attribute` / `pg_index` inside
//!   the same transaction (preventing DDL races and PK spoofing); rejects
//!   generated columns, `ALWAYS` identity columns, unknown columns, and
//!   incomplete/extra/null primary key sets.
//! - Quotes every catalog-verified identifier with `quote_pg_ident` and binds
//!   every value (including PKs and typed NULLs) via PostgreSQL Extended Query
//!   Protocol (`tx.prepare` + `ToSql`).
//! - Bounds request size (`256 KiB`), max columns (`100`), per-value size
//!   (`64 KiB`), `statement_timeout = 5000ms`, and `lock_timeout = 2000ms`.
//! - Asserts `affected_rows == 1` for UPDATE and DELETE; rolls back immediately
//!   and returns 404 (0 rows) or 409 (>1 rows) otherwise.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use sea_orm::{DatabaseConnection, EntityTrait};
use serde::{Deserialize, Serialize};
use tokio::task::JoinHandle;
use tokio::time::timeout;
use tokio_postgres::types::{ToSql, Type};
use tokio_postgres::{CancelToken, NoTls};
use utoipa::ToSchema;
use webcasa_core::EncryptionService;
use webcasa_entities::external_services;

use crate::pg_advisor_service::quote_pg_ident;

pub const ROW_EDITOR_MAX_BODY_BYTES: usize = 256 * 1024;
const MAX_COLUMNS_PER_MUTATION: usize = 100;
const MAX_SINGLE_VALUE_BYTES: usize = 64 * 1024;
const ROW_EDITOR_OUTER_TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Debug, thiserror::Error)]
pub enum RowEditorError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("Studio Lite row editor is not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Invalid row edit request: {0}")]
    Validation(String),
    #[error("Target row not found in {schema}.{table}")]
    RowNotFound { schema: String, table: String },
    #[error("Row mutation conflict in {schema}.{table}: {reason}")]
    Conflict {
        schema: String,
        table: String,
        reason: String,
    },
    #[error("Row editor timed out after {secs}s for service {service_id}")]
    Timeout { service_id: i32, secs: u64 },
    #[error("PostgreSQL row mutation failed for service {service_id}: {reason}")]
    Engine { service_id: i32, reason: String },
    #[error("Database error for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct InsertRowRequest {
    /// Column name -> JSON value map to insert.
    pub values: BTreeMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct UpdateRowRequest {
    /// Exact primary key column -> value map identifying the single target row.
    pub primary_key: BTreeMap<String, serde_json::Value>,
    /// Non-empty column -> new value map to update.
    pub values: BTreeMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct DeleteRowRequest {
    /// Exact primary key column -> value map identifying the single target row.
    pub primary_key: BTreeMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct RowMutationResult {
    pub service_id: i32,
    pub schema: String,
    pub table: String,
    pub action: String,
    pub affected_rows: u64,
}

enum EditorParam {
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

impl EditorParam {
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

fn bind_editor_param(
    col_name: &str,
    val: &serde_json::Value,
    pg_type: &Type,
) -> Result<EditorParam, RowEditorError> {
    if val.is_null() {
        return match *pg_type {
            Type::BOOL => Ok(EditorParam::Bool(None)),
            Type::INT2 => Ok(EditorParam::I16(None)),
            Type::INT4 => Ok(EditorParam::I32(None)),
            Type::INT8 => Ok(EditorParam::I64(None)),
            Type::FLOAT4 => Ok(EditorParam::F32(None)),
            Type::FLOAT8 => Ok(EditorParam::F64(None)),
            Type::TEXT | Type::VARCHAR | Type::BPCHAR | Type::NAME | Type::UNKNOWN => {
                Ok(EditorParam::Text(None))
            }
            Type::JSON | Type::JSONB => Ok(EditorParam::Json(None)),
            Type::UUID => Ok(EditorParam::Uuid(None)),
            Type::TIMESTAMPTZ => Ok(EditorParam::Timestamptz(None)),
            Type::TIMESTAMP => Ok(EditorParam::Timestamp(None)),
            Type::DATE => Ok(EditorParam::Date(None)),
            _ => Err(RowEditorError::Validation(format!(
                "Column '{col_name}' has unsupported PostgreSQL type '{}' for NULL binding",
                pg_type.name()
            ))),
        };
    }

    match *pg_type {
        Type::BOOL => val
            .as_bool()
            .map(|v| EditorParam::Bool(Some(v)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects boolean"))),
        Type::INT2 => val
            .as_i64()
            .and_then(|n| i16::try_from(n).ok())
            .map(|v| EditorParam::I16(Some(v)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects int2"))),
        Type::INT4 => val
            .as_i64()
            .and_then(|n| i32::try_from(n).ok())
            .map(|v| EditorParam::I32(Some(v)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects int4"))),
        Type::INT8 => val
            .as_i64()
            .map(|v| EditorParam::I64(Some(v)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects int8"))),
        Type::FLOAT4 => val
            .as_f64()
            .map(|n| EditorParam::F32(Some(n as f32)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects float4"))),
        Type::FLOAT8 => val
            .as_f64()
            .map(|n| EditorParam::F64(Some(n)))
            .ok_or_else(|| RowEditorError::Validation(format!("Column '{col_name}' expects float8"))),
        Type::TEXT | Type::VARCHAR | Type::BPCHAR | Type::NAME | Type::UNKNOWN => {
            let s = val.as_str().ok_or_else(|| {
                RowEditorError::Validation(format!("Column '{col_name}' expects string"))
            })?;
            Ok(EditorParam::Text(Some(s.to_string())))
        }
        Type::JSON | Type::JSONB => Ok(EditorParam::Json(Some(val.clone()))),
        Type::UUID => {
            let s = val.as_str().ok_or_else(|| {
                RowEditorError::Validation(format!("Column '{col_name}' expects UUID string"))
            })?;
            let u = uuid::Uuid::parse_str(s).map_err(|e| {
                RowEditorError::Validation(format!("Column '{col_name}' invalid UUID: {e}"))
            })?;
            Ok(EditorParam::Uuid(Some(u)))
        }
        Type::TIMESTAMPTZ => {
            let s = val.as_str().ok_or_else(|| {
                RowEditorError::Validation(format!(
                    "Column '{col_name}' expects RFC 3339 timestamptz string"
                ))
            })?;
            let dt = DateTime::parse_from_rfc3339(s)
                .map(|d| d.with_timezone(&Utc))
                .map_err(|e| {
                    RowEditorError::Validation(format!(
                        "Column '{col_name}' invalid timestamptz: {e}"
                    ))
                })?;
            Ok(EditorParam::Timestamptz(Some(dt)))
        }
        Type::TIMESTAMP => {
            let s = val.as_str().ok_or_else(|| {
                RowEditorError::Validation(format!("Column '{col_name}' expects timestamp string"))
            })?;
            let dt = NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S%.f")
                .or_else(|_| NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S%.f"))
                .map_err(|e| {
                    RowEditorError::Validation(format!("Column '{col_name}' invalid timestamp: {e}"))
                })?;
            Ok(EditorParam::Timestamp(Some(dt)))
        }
        Type::DATE => {
            let s = val.as_str().ok_or_else(|| {
                RowEditorError::Validation(format!("Column '{col_name}' expects YYYY-MM-DD date"))
            })?;
            let d = NaiveDate::parse_from_str(s, "%Y-%m-%d").map_err(|e| {
                RowEditorError::Validation(format!("Column '{col_name}' invalid date: {e}"))
            })?;
            Ok(EditorParam::Date(Some(d)))
        }
        _ => Err(RowEditorError::Validation(format!(
            "Column '{col_name}' has unsupported PostgreSQL type '{}'",
            pg_type.name()
        ))),
    }
}

pub fn validate_editable_schema_and_table(schema: &str, table: &str) -> Result<(), RowEditorError> {
    if schema.is_empty() || schema.len() > 63 || table.is_empty() || table.len() > 63 {
        return Err(RowEditorError::Validation(
            "Schema and table names must be 1..=63 bytes".to_string(),
        ));
    }
    if schema.starts_with("pg_") || schema == "information_schema" {
        return Err(RowEditorError::Validation(format!(
            "System schema '{schema}' cannot be edited"
        )));
    }
    if schema.bytes().any(|b| b == 0) || table.bytes().any(|b| b == 0) {
        return Err(RowEditorError::Validation(
            "Schema and table names cannot contain NUL bytes".to_string(),
        ));
    }
    Ok(())
}

fn validate_value_map(
    label: &str,
    map: &BTreeMap<String, serde_json::Value>,
    allow_empty: bool,
) -> Result<(), RowEditorError> {
    if !allow_empty && map.is_empty() {
        return Err(RowEditorError::Validation(format!(
            "'{label}' cannot be empty"
        )));
    }
    if map.len() > MAX_COLUMNS_PER_MUTATION {
        return Err(RowEditorError::Validation(format!(
            "'{label}' exceeds maximum of {MAX_COLUMNS_PER_MUTATION} columns"
        )));
    }
    for (k, v) in map {
        if k.is_empty() || k.len() > 63 || k.bytes().any(|b| b == 0) {
            return Err(RowEditorError::Validation(format!(
                "Invalid column name in '{label}'"
            )));
        }
        let encoded_len = serde_json::to_vec(v).map(|b| b.len()).unwrap_or(0);
        if encoded_len > MAX_SINGLE_VALUE_BYTES {
            return Err(RowEditorError::Validation(format!(
                "Value for column '{k}' exceeds {MAX_SINGLE_VALUE_BYTES} bytes"
            )));
        }
    }
    Ok(())
}

struct TableCatalogMeta {
    schema_exact: String,
    table_exact: String,
    is_partitioned: bool,
    editable_columns: HashSet<String>,
    pk_columns: Vec<String>,
}

async fn introspect_editable_table(
    tx: &tokio_postgres::Transaction<'_>,
    schema: &str,
    table: &str,
) -> Result<TableCatalogMeta, RowEditorError> {
    // Acquire ROW EXCLUSIVE lock on the target relation before introspecting
    // its catalog metadata so concurrent DDL (ALTER/DROP TABLE) cannot race
    // between inspection and the subsequent DML statement.
    let lock_sql = format!(
        "LOCK TABLE {}.{} IN ROW EXCLUSIVE MODE",
        quote_pg_ident(schema),
        quote_pg_ident(table)
    );
    tx.batch_execute(&lock_sql).await.map_err(|e| {
        RowEditorError::Validation(format!(
            "Editable table '{schema}.{table}' does not exist or cannot be locked: {e}"
        ))
    })?;

    // Resolve exact relation OID and ensure it is an ordinary or partitioned table.
    let rel_row = tx
        .query_opt(
            "SELECT c.oid, n.nspname, c.relname, c.relkind::text \
             FROM pg_class c \
             JOIN pg_namespace n ON n.oid = c.relnamespace \
             WHERE n.nspname = $1 AND c.relname = $2 AND c.relkind IN ('r', 'p')",
            &[&schema, &table],
        )
        .await
        .map_err(|e| RowEditorError::Validation(format!("Table lookup failed: {e}")))?
        .ok_or_else(|| {
            RowEditorError::Validation(format!(
                "Editable table '{schema}.{table}' does not exist (only ordinary and partitioned tables are supported)"
            ))
        })?;

    let rel_oid: u32 = rel_row.try_get(0).map_err(|e| {
        RowEditorError::Validation(format!("Failed reading table OID: {e}"))
    })?;
    let schema_exact: String = rel_row.try_get(1).unwrap_or_else(|_| schema.to_string());
    let table_exact: String = rel_row.try_get(2).unwrap_or_else(|_| table.to_string());
    let relkind: String = rel_row.try_get(3).unwrap_or_else(|_| "r".to_string());
    let is_partitioned = relkind == "p";

    // Introspect editable columns (reject generated columns and ALWAYS identity columns).
    let col_rows = tx
        .query(
            "SELECT attname, attgenerated::text, attidentity::text \
             FROM pg_attribute \
             WHERE attrelid = $1 AND attnum > 0 AND NOT attisdropped",
            &[&rel_oid],
        )
        .await
        .map_err(|e| RowEditorError::Validation(format!("Column lookup failed: {e}")))?;

    let mut editable_columns = HashSet::new();
    for r in col_rows {
        let name: String = r.try_get(0).unwrap_or_default();
        let generated: String = r.try_get(1).unwrap_or_default();
        let identity: String = r.try_get(2).unwrap_or_default();
        if generated.is_empty() && identity != "a" {
            editable_columns.insert(name);
        }
    }

    // Introspect primary key columns in exact key order (excluding INCLUDE columns via indnkeyatts).
    let pk_rows = tx
        .query(
            "SELECT a.attname \
             FROM pg_index i \
             JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, ord) ON k.ord <= i.indnkeyatts \
             JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum \
             WHERE i.indrelid = $1 AND i.indisprimary \
             ORDER BY k.ord",
            &[&rel_oid],
        )
        .await
        .map_err(|e| RowEditorError::Validation(format!("Primary key lookup failed: {e}")))?;

    let mut pk_columns = Vec::with_capacity(pk_rows.len());
    for r in pk_rows {
        let name: String = r.try_get(0).unwrap_or_default();
        if !name.is_empty() {
            pk_columns.push(name);
        }
    }

    Ok(TableCatalogMeta {
        schema_exact,
        table_exact,
        is_partitioned,
        editable_columns,
        pk_columns,
    })
}

fn validate_exact_pk(
    meta: &TableCatalogMeta,
    provided_pk: &BTreeMap<String, serde_json::Value>,
) -> Result<(), RowEditorError> {
    if meta.pk_columns.is_empty() {
        return Err(RowEditorError::Validation(format!(
            "Table '{}.{}' has no primary key; row update/delete requires a primary key",
            meta.schema_exact, meta.table_exact
        )));
    }
    if provided_pk.len() != meta.pk_columns.len() {
        return Err(RowEditorError::Validation(format!(
            "Primary key must contain exact columns {:?} (got {} keys)",
            meta.pk_columns,
            provided_pk.len()
        )));
    }
    for pk_col in &meta.pk_columns {
        match provided_pk.get(pk_col) {
            None => {
                return Err(RowEditorError::Validation(format!(
                    "Missing primary key column '{pk_col}'"
                )));
            }
            Some(v) if v.is_null() => {
                return Err(RowEditorError::Validation(format!(
                    "Primary key column '{pk_col}' cannot be null"
                )));
            }
            Some(_) => {}
        }
    }
    Ok(())
}

pub struct RowEditorService {
    db: Arc<DatabaseConnection>,
    encryption_service: Arc<EncryptionService>,
    local_workloads_enabled: bool,
}

impl RowEditorService {
    pub fn new(
        db: Arc<DatabaseConnection>,
        encryption_service: Arc<EncryptionService>,
        local_workloads_enabled: bool,
    ) -> Self {
        Self {
            db,
            encryption_service,
            local_workloads_enabled,
        }
    }

    pub async fn insert_row(
        &self,
        service_id: i32,
        schema: &str,
        table: &str,
        req: &InsertRowRequest,
    ) -> Result<RowMutationResult, RowEditorError> {
        validate_editable_schema_and_table(schema, table)?;
        validate_value_map("values", &req.values, false)?;
        let pg = self.load_pg_conn(service_id).await?;
        timeout(
            ROW_EDITOR_OUTER_TIMEOUT,
            execute_insert(&pg, schema, table, &req.values),
        )
        .await
        .map_err(|_| RowEditorError::Timeout {
            service_id,
            secs: ROW_EDITOR_OUTER_TIMEOUT.as_secs(),
        })?
    }

    pub async fn update_row(
        &self,
        service_id: i32,
        schema: &str,
        table: &str,
        req: &UpdateRowRequest,
    ) -> Result<RowMutationResult, RowEditorError> {
        validate_editable_schema_and_table(schema, table)?;
        validate_value_map("primary_key", &req.primary_key, false)?;
        validate_value_map("values", &req.values, false)?;
        let pg = self.load_pg_conn(service_id).await?;
        timeout(
            ROW_EDITOR_OUTER_TIMEOUT,
            execute_update(&pg, schema, table, &req.primary_key, &req.values),
        )
        .await
        .map_err(|_| RowEditorError::Timeout {
            service_id,
            secs: ROW_EDITOR_OUTER_TIMEOUT.as_secs(),
        })?
    }

    pub async fn delete_row(
        &self,
        service_id: i32,
        schema: &str,
        table: &str,
        req: &DeleteRowRequest,
    ) -> Result<RowMutationResult, RowEditorError> {
        validate_editable_schema_and_table(schema, table)?;
        validate_value_map("primary_key", &req.primary_key, false)?;
        let pg = self.load_pg_conn(service_id).await?;
        timeout(
            ROW_EDITOR_OUTER_TIMEOUT,
            execute_delete(&pg, schema, table, &req.primary_key),
        )
        .await
        .map_err(|_| RowEditorError::Timeout {
            service_id,
            secs: ROW_EDITOR_OUTER_TIMEOUT.as_secs(),
        })?
    }

    async fn load_pg_conn(&self, service_id: i32) -> Result<PgConnInfo, RowEditorError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| RowEditorError::Database { service_id, source })?
            .ok_or(RowEditorError::ServiceNotFound { service_id })?;

        if !self.local_workloads_enabled || service.node_id.is_some() {
            return Err(RowEditorError::Unsupported {
                service_id,
                name: service.name,
                reason: "Row editor currently supports local PostgreSQL services only.".to_string(),
            });
        }
        if service.service_type != "postgres" {
            return Err(RowEditorError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Row editor supports PostgreSQL services only (got '{}').",
                    service.service_type
                ),
            });
        }
        if service.status != "running" {
            return Err(RowEditorError::Validation(format!(
                "Service '{}' must be running to edit rows.",
                service.name
            )));
        }

        let encrypted = service
            .config
            .as_deref()
            .ok_or_else(|| RowEditorError::Engine {
                service_id,
                reason: "Service configuration is missing.".to_string(),
            })?;
        let plaintext = self
            .encryption_service
            .decrypt_string(encrypted)
            .map_err(|e| RowEditorError::Engine {
                service_id,
                reason: format!("Failed decrypting service config: {e}"),
            })?;
        let params: HashMap<String, serde_json::Value> =
            serde_json::from_str(&plaintext).map_err(|e| RowEditorError::Engine {
                service_id,
                reason: format!("Invalid service config JSON: {e}"),
            })?;

        let port = params
            .get("port")
            .and_then(|v| {
                v.as_u64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
            })
            .and_then(|p| u16::try_from(p).ok())
            .ok_or_else(|| RowEditorError::Engine {
                service_id,
                reason: "PostgreSQL local port missing.".to_string(),
            })?;
        let database = params
            .get("database")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("postgres")
            .to_string();
        let username = params
            .get("username")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("postgres")
            .to_string();
        let password = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        Ok(PgConnInfo {
            service_id,
            port,
            database,
            username,
            password,
        })
    }
}

struct PgConnInfo {
    service_id: i32,
    port: u16,
    database: String,
    username: String,
    password: String,
}

struct EditorConnGuard {
    conn_task: JoinHandle<()>,
    cancel_token: Option<CancelToken>,
}

impl Drop for EditorConnGuard {
    fn drop(&mut self) {
        if let Some(cancel) = self.cancel_token.take() {
            tokio::spawn(async move {
                let _ = cancel.cancel_query(NoTls).await;
            });
        }
        self.conn_task.abort();
    }
}

fn map_pg_exec_error(
    service_id: i32,
    schema: &str,
    table: &str,
    op: &str,
    err: tokio_postgres::Error,
) -> RowEditorError {
    if let Some(code) = err.code().map(|c| c.code()) {
        return match code {
            // unique_violation, foreign_key_violation, exclusion_violation
            "23505" | "23503" | "23P01" => RowEditorError::Conflict {
                schema: schema.to_string(),
                table: table.to_string(),
                reason: format!("{op} violated constraint ({code}): {err}"),
            },
            // not_null_violation, check_violation, data_exception (22*)
            "23502" | "23514" => RowEditorError::Validation(format!("{op} failed ({code}): {err}")),
            c if c.starts_with("22") => {
                RowEditorError::Validation(format!("{op} invalid value ({code}): {err}"))
            }
            // query_canceled (statement_timeout / lock_timeout)
            "57014" | "55P03" => RowEditorError::Timeout {
                service_id,
                secs: ROW_EDITOR_OUTER_TIMEOUT.as_secs(),
            },
            _ => RowEditorError::Engine {
                service_id,
                reason: format!("{op} failed ({code}): {err}"),
            },
        };
    }
    RowEditorError::Engine {
        service_id,
        reason: format!("{op} failed: {err}"),
    }
}

async fn connect_pg(
    pg: &PgConnInfo,
) -> Result<(tokio_postgres::Client, EditorConnGuard), RowEditorError> {
    let mut cfg = tokio_postgres::Config::new();
    cfg.host("127.0.0.1")
        .port(pg.port)
        .dbname(&pg.database)
        .user(&pg.username)
        .password(&pg.password)
        .connect_timeout(Duration::from_secs(4));
    let (client, conn) = cfg.connect(NoTls).await.map_err(|e| RowEditorError::Engine {
        service_id: pg.service_id,
        reason: format!("Could not connect to PostgreSQL: {e}"),
    })?;
    let handle = tokio::spawn(async move {
        let _ = conn.await;
    });
    let guard = EditorConnGuard {
        conn_task: handle,
        cancel_token: Some(client.cancel_token()),
    };
    Ok((client, guard))
}

async fn execute_insert(
    pg: &PgConnInfo,
    schema: &str,
    table: &str,
    values: &BTreeMap<String, serde_json::Value>,
) -> Result<RowMutationResult, RowEditorError> {
    let (mut client, mut guard) = connect_pg(pg).await?;
    let res = async {
        let tx = client
            .transaction()
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;
        tx.batch_execute("SET LOCAL statement_timeout = '5000ms'; SET LOCAL lock_timeout = '2000ms';")
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;

        let meta = introspect_editable_table(&tx, schema, table).await?;
        let mut cols = Vec::with_capacity(values.len());
        let mut placeholders = Vec::with_capacity(values.len());
        let mut ordered_vals: Vec<(&str, &serde_json::Value)> = Vec::with_capacity(values.len());

        for (idx, (col, val)) in values.iter().enumerate() {
            if !meta.editable_columns.contains(col) {
                return Err(RowEditorError::Validation(format!(
                    "Column '{col}' does not exist or is not editable in '{}.{}'",
                    meta.schema_exact, meta.table_exact
                )));
            }
            cols.push(quote_pg_ident(col));
            placeholders.push(format!("${}", idx + 1));
            ordered_vals.push((col.as_str(), val));
        }

        let sql = format!(
            "INSERT INTO {}.{} ({}) VALUES ({})",
            quote_pg_ident(&meta.schema_exact),
            quote_pg_ident(&meta.table_exact),
            cols.join(", "),
            placeholders.join(", ")
        );
        let prepared = tx.prepare(&sql).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Prepare", e)
        })?;

        let mut bound = Vec::with_capacity(ordered_vals.len());
        for ((col, val), ty) in ordered_vals.iter().zip(prepared.params().iter()) {
            bound.push(bind_editor_param(col, val, ty)?);
        }
        let refs: Vec<&(dyn ToSql + Sync)> = bound.iter().map(EditorParam::as_to_sql).collect();
        let affected = tx.execute(&prepared, &refs).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Insert", e)
        })?;
        tx.commit().await.map_err(|e| RowEditorError::Engine {
            service_id: pg.service_id,
            reason: e.to_string(),
        })?;

        Ok(RowMutationResult {
            service_id: pg.service_id,
            schema: meta.schema_exact,
            table: meta.table_exact,
            action: "insert".to_string(),
            affected_rows: affected,
        })
    }
    .await;
    guard.cancel_token = None;
    drop(guard);
    res
}

async fn execute_update(
    pg: &PgConnInfo,
    schema: &str,
    table: &str,
    primary_key: &BTreeMap<String, serde_json::Value>,
    values: &BTreeMap<String, serde_json::Value>,
) -> Result<RowMutationResult, RowEditorError> {
    let (mut client, mut guard) = connect_pg(pg).await?;
    let res = async {
        let tx = client
            .transaction()
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;
        tx.batch_execute("SET LOCAL statement_timeout = '5000ms'; SET LOCAL lock_timeout = '2000ms';")
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;

        let meta = introspect_editable_table(&tx, schema, table).await?;
        validate_exact_pk(&meta, primary_key)?;

        let mut set_clauses = Vec::with_capacity(values.len());
        let mut where_clauses = Vec::with_capacity(meta.pk_columns.len());
        let mut ordered_vals: Vec<(&str, &serde_json::Value)> =
            Vec::with_capacity(values.len() + meta.pk_columns.len());

        let mut param_idx = 1usize;
        for (col, val) in values {
            if !meta.editable_columns.contains(col) {
                return Err(RowEditorError::Validation(format!(
                    "Column '{col}' does not exist or is not editable in '{}.{}'",
                    meta.schema_exact, meta.table_exact
                )));
            }
            set_clauses.push(format!("{} = ${param_idx}", quote_pg_ident(col)));
            ordered_vals.push((col.as_str(), val));
            param_idx += 1;
        }
        for pk_col in &meta.pk_columns {
            if let Some(pk_val) = primary_key.get(pk_col) {
                where_clauses.push(format!("{} = ${param_idx}", quote_pg_ident(pk_col)));
                ordered_vals.push((pk_col.as_str(), pk_val));
                param_idx += 1;
            }
        }

        let only_kw = if meta.is_partitioned { "" } else { "ONLY " };
        let sql = format!(
            "UPDATE {only_kw}{}.{} SET {} WHERE {}",
            quote_pg_ident(&meta.schema_exact),
            quote_pg_ident(&meta.table_exact),
            set_clauses.join(", "),
            where_clauses.join(" AND ")
        );
        let prepared = tx.prepare(&sql).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Prepare", e)
        })?;

        let mut bound = Vec::with_capacity(ordered_vals.len());
        for ((col, val), ty) in ordered_vals.iter().zip(prepared.params().iter()) {
            bound.push(bind_editor_param(col, val, ty)?);
        }
        let refs: Vec<&(dyn ToSql + Sync)> = bound.iter().map(EditorParam::as_to_sql).collect();
        let affected = tx.execute(&prepared, &refs).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Update", e)
        })?;

        if affected == 0 {
            let _ = tx.rollback().await;
            return Err(RowEditorError::RowNotFound {
                schema: meta.schema_exact,
                table: meta.table_exact,
            });
        }
        if affected > 1 {
            let _ = tx.rollback().await;
            return Err(RowEditorError::Conflict {
                schema: meta.schema_exact,
                table: meta.table_exact,
                reason: format!("Expected 1 affected row, got {affected}; rolled back"),
            });
        }

        tx.commit().await.map_err(|e| RowEditorError::Engine {
            service_id: pg.service_id,
            reason: e.to_string(),
        })?;

        Ok(RowMutationResult {
            service_id: pg.service_id,
            schema: meta.schema_exact,
            table: meta.table_exact,
            action: "update".to_string(),
            affected_rows: affected,
        })
    }
    .await;
    guard.cancel_token = None;
    drop(guard);
    res
}

async fn execute_delete(
    pg: &PgConnInfo,
    schema: &str,
    table: &str,
    primary_key: &BTreeMap<String, serde_json::Value>,
) -> Result<RowMutationResult, RowEditorError> {
    let (mut client, mut guard) = connect_pg(pg).await?;
    let res = async {
        let tx = client
            .transaction()
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;
        tx.batch_execute("SET LOCAL statement_timeout = '5000ms'; SET LOCAL lock_timeout = '2000ms';")
            .await
            .map_err(|e| RowEditorError::Engine {
                service_id: pg.service_id,
                reason: e.to_string(),
            })?;

        let meta = introspect_editable_table(&tx, schema, table).await?;
        validate_exact_pk(&meta, primary_key)?;

        let mut where_clauses = Vec::with_capacity(meta.pk_columns.len());
        let mut ordered_vals: Vec<(&str, &serde_json::Value)> =
            Vec::with_capacity(meta.pk_columns.len());
        for (idx, pk_col) in meta.pk_columns.iter().enumerate() {
            if let Some(pk_val) = primary_key.get(pk_col) {
                where_clauses.push(format!("{} = ${}", quote_pg_ident(pk_col), idx + 1));
                ordered_vals.push((pk_col.as_str(), pk_val));
            }
        }

        let only_kw = if meta.is_partitioned { "" } else { "ONLY " };
        let sql = format!(
            "DELETE FROM {only_kw}{}.{} WHERE {}",
            quote_pg_ident(&meta.schema_exact),
            quote_pg_ident(&meta.table_exact),
            where_clauses.join(" AND ")
        );
        let prepared = tx.prepare(&sql).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Prepare", e)
        })?;

        let mut bound = Vec::with_capacity(ordered_vals.len());
        for ((col, val), ty) in ordered_vals.iter().zip(prepared.params().iter()) {
            bound.push(bind_editor_param(col, val, ty)?);
        }
        let refs: Vec<&(dyn ToSql + Sync)> = bound.iter().map(EditorParam::as_to_sql).collect();
        let affected = tx.execute(&prepared, &refs).await.map_err(|e| {
            map_pg_exec_error(pg.service_id, &meta.schema_exact, &meta.table_exact, "Delete", e)
        })?;

        if affected == 0 {
            let _ = tx.rollback().await;
            return Err(RowEditorError::RowNotFound {
                schema: meta.schema_exact,
                table: meta.table_exact,
            });
        }
        if affected > 1 {
            let _ = tx.rollback().await;
            return Err(RowEditorError::Conflict {
                schema: meta.schema_exact,
                table: meta.table_exact,
                reason: format!("Expected 1 deleted row, got {affected}; rolled back"),
            });
        }

        tx.commit().await.map_err(|e| RowEditorError::Engine {
            service_id: pg.service_id,
            reason: e.to_string(),
        })?;

        Ok(RowMutationResult {
            service_id: pg.service_id,
            schema: meta.schema_exact,
            table: meta.table_exact,
            action: "delete".to_string(),
            affected_rows: affected,
        })
    }
    .await;
    guard.cancel_token = None;
    drop(guard);
    res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_system_schemas_and_null_pk() {
        assert!(validate_editable_schema_and_table("pg_catalog", "pg_class").is_err());
        assert!(validate_editable_schema_and_table("information_schema", "tables").is_err());
        assert!(validate_editable_schema_and_table("public", "items").is_ok());

        let meta = TableCatalogMeta {
            schema_exact: "public".to_string(),
            table_exact: "items".to_string(),
            is_partitioned: false,
            editable_columns: HashSet::from(["id".to_string(), "label".to_string()]),
            pk_columns: vec!["id".to_string()],
        };
        let mut null_pk = BTreeMap::new();
        null_pk.insert("id".to_string(), serde_json::Value::Null);
        assert!(validate_exact_pk(&meta, &null_pk).is_err());

        let mut extra_pk = BTreeMap::new();
        extra_pk.insert("id".to_string(), serde_json::json!(1));
        extra_pk.insert("label".to_string(), serde_json::json!("x"));
        assert!(validate_exact_pk(&meta, &extra_pk).is_err());

        let mut exact_pk = BTreeMap::new();
        exact_pk.insert("id".to_string(), serde_json::json!(1));
        assert!(validate_exact_pk(&meta, &exact_pk).is_ok());
    }

    #[test]
    fn bind_editor_param_enforces_strict_types_and_typed_nulls() {
        // Text column rejects non-strings instead of coercing numbers/booleans
        assert!(bind_editor_param("email", &serde_json::json!(123), &Type::TEXT).is_err());
        assert!(bind_editor_param("email", &serde_json::json!(true), &Type::VARCHAR).is_err());
        assert!(bind_editor_param("email", &serde_json::json!("a@b.com"), &Type::TEXT).is_ok());

        // Typed NULLs are accepted across supported types
        assert!(matches!(
            bind_editor_param("id", &serde_json::Value::Null, &Type::INT4),
            Ok(EditorParam::I32(None))
        ));
        assert!(matches!(
            bind_editor_param("bio", &serde_json::Value::Null, &Type::TEXT),
            Ok(EditorParam::Text(None))
        ));
        assert!(matches!(
            bind_editor_param("meta", &serde_json::Value::Null, &Type::JSONB),
            Ok(EditorParam::Json(None))
        ));

        // Integer overflow rejected cleanly
        assert!(bind_editor_param("tiny", &serde_json::json!(999_999), &Type::INT2).is_err());
        assert!(bind_editor_param("ok", &serde_json::json!(42), &Type::INT4).is_ok());

        // UUID & RFC3339 timestamptz validation
        assert!(bind_editor_param("u", &serde_json::json!("not-a-uuid"), &Type::UUID).is_err());
        assert!(bind_editor_param(
            "u",
            &serde_json::json!("550e8400-e29b-41d4-a716-446655440000"),
            &Type::UUID
        )
        .is_ok());
        assert!(bind_editor_param("ts", &serde_json::json!("bad-ts"), &Type::TIMESTAMPTZ).is_err());
        assert!(bind_editor_param(
            "ts",
            &serde_json::json!("2026-12-15T00:00:00Z"),
            &Type::TIMESTAMPTZ
        )
        .is_ok());
    }
}
