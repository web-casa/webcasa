// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Engine-enforced read-only SQL query and schema inspection service for AI
//! agents (MCP) and operators (DBaaS Phase 2).
//!
//! Defense-in-depth security guarantees (hardened via Codex P0/P1 review):
//! - **Least-privilege database roles (never admin/root for user SQL)**:
//!   - PostgreSQL provisions and connects as dedicated `wc_ro_<service_id>`
//!     (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`, `SELECT`-only) AND
//!     executes exclusively via PostgreSQL Extended Query Protocol (`prepare`
//!     + streaming `query_raw`) inside `BEGIN TRANSACTION READ ONLY` +
//!     `SET LOCAL statement_timeout = '5000ms'`. Extended Query Protocol
//!     rejects multi-statement strings at the PostgreSQL wire level, immune to
//!     quote/backslash parser differentials (`standard_conforming_strings=on`).
//!   - MariaDB provisions and connects as dedicated `'wc_ro'@'localhost'`
//!     (`SELECT`-only on the target database, never `root`), executes inside
//!     `SET SESSION TRANSACTION READ ONLY; SET SESSION max_statement_time = 5;
//!     START TRANSACTION READ ONLY;`, and rejects non-read prefixes, semicolons,
//!     and executable comments (`/*!`).
//! - **Streaming memory & payload bounds**: rows and serialized bytes are
//!   enforced incrementally while reading (`MAX_READONLY_ROWS = 200`,
//!   `MAX_READONLY_PAYLOAD_BYTES = 64 KiB`, `MAX_CELL_CHARS = 2048`), stopping
//!   the stream immediately upon reaching any cap.

use std::sync::Arc;
use std::time::{Duration, Instant};

use bollard::exec::{CreateExecOptions, StartExecOptions, StartExecResults};
use futures::{pin_mut, StreamExt};
use sea_orm::{DatabaseConnection, EntityTrait};
use serde::Serialize;
use sha2::{Digest, Sha256};
use thiserror::Error;
use tokio::io::AsyncWriteExt;
use tokio::time::timeout;
use tokio_postgres::types::Type as PgType;
use utoipa::ToSchema;
use webcasa_core::{DockerHandle, EncryptionService};
use webcasa_entities::external_services;
use webcasa_providers_core::externalsvc::naming::{
    mariadb_container_name, mysql_container_name, wodenbase_container_name,
};
use webcasa_providers_core::externalsvc::server_tls::ServerTlsMode;
use webcasa_providers_mariadb::query::MySqlFamilyDialect;

/// Maximum concurrent read-only SQL queries allowed across the control plane.
const MAX_CONCURRENT_READONLY_QUERIES: usize = 4;
/// Maximum raw wire byte length decoded for a single MySQL-family cell before
/// emitting a bounded placeholder without allocating the full value.
const MAX_RAW_CELL_BYTES: usize = MAX_READONLY_PAYLOAD_BYTES;

/// Effective `MySqlSslMode` under the 2A policy: require TLS whenever the
/// service configures `available`/`required` and the live container serves it;
/// otherwise fall back to `Preferred`.
pub fn effective_mysql_ssl_mode(
    tls_mode: ServerTlsMode,
    live_tls_enabled: bool,
) -> sqlx::mysql::MySqlSslMode {
    if matches!(tls_mode, ServerTlsMode::Available | ServerTlsMode::Required) && live_tls_enabled {
        sqlx::mysql::MySqlSslMode::Required
    } else {
        sqlx::mysql::MySqlSslMode::Preferred
    }
}

/// Produce an actionable operator message when MySQL refuses an unencrypted
/// `caching_sha2_password` handshake.
pub(crate) fn format_mysql_family_connect_error(
    dialect: MySqlFamilyDialect,
    raw_error: &str,
    ssl_mode: sqlx::mysql::MySqlSslMode,
) -> String {
    let lower = raw_error.to_ascii_lowercase();
    if dialect == MySqlFamilyDialect::MySql
        && !matches!(ssl_mode, sqlx::mysql::MySqlSslMode::Required)
        && (lower.contains("caching_sha2_password")
            || lower.contains("public key retrieval")
            || lower.contains("rsa public key"))
    {
        return format!(
            "Could not connect to MySQL as read-only user 'wc_ro': {raw_error}. Enable managed Server TLS ('available' or 'required') on this MySQL service so caching_sha2_password authenticates over TLS."
        );
    }
    format!(
        "Could not connect to {} as read-only user 'wc_ro': {raw_error}",
        dialect.display_name()
    )
}

fn mysql_family_container_name(
    dialect: MySqlFamilyDialect,
    service_name: &str,
    params: &serde_json::Map<String, serde_json::Value>,
) -> String {
    if let Some(imported) = params
        .get("container_name")
        .and_then(|v| v.as_str())
        .filter(|v| !v.is_empty())
    {
        return imported.to_string();
    }
    match dialect {
        MySqlFamilyDialect::MariaDb => mariadb_container_name(service_name),
        MySqlFamilyDialect::MySql => mysql_container_name(service_name),
        MySqlFamilyDialect::WodenBase => wodenbase_container_name(service_name),
    }
}

fn mysql_family_setup_shell(dialect: MySqlFamilyDialect, live_tls_enabled: bool) -> &'static str {
    match (dialect, live_tls_enabled) {
        (MySqlFamilyDialect::MariaDb, _) => {
            "if command -v mariadb >/dev/null 2>&1; then c=mariadb; else c=mysql; fi; exec \"$c\" -uroot"
        }
        (MySqlFamilyDialect::MySql, _) => "exec mysql -uroot",
        (MySqlFamilyDialect::WodenBase, true) => {
            "exec mysql -h 127.0.0.1 -P 8738 -uroot --ssl"
        }
        (MySqlFamilyDialect::WodenBase, false) => "exec mysql -h 127.0.0.1 -P 8738 -uroot",
    }
}

fn mysql_family_enforcement_label(dialect: MySqlFamilyDialect) -> &'static str {
    match dialect {
        MySqlFamilyDialect::MariaDb => {
            "mariadb_select_only_user+session_read_only+transaction_read_only+5s_timeout"
        }
        MySqlFamilyDialect::MySql => {
            "mysql_select_only_user+session_read_only+transaction_read_only+5s_timeout"
        }
        MySqlFamilyDialect::WodenBase => {
            "wodenbase_select_only_user+session_read_only+transaction_read_only+5s_timeout+kill_query"
        }
    }
}

/// Hard upper bound on rows returned by a single read-only query.
pub const MAX_READONLY_ROWS: usize = 200;
/// Hard upper bound on serialized cell bytes returned to callers/MCP.
pub const MAX_READONLY_PAYLOAD_BYTES: usize = 64 * 1024;
/// Maximum accepted SQL text length.
pub const MAX_SQL_LENGTH: usize = 16 * 1024;
/// Maximum single cell text length before truncation.
const MAX_CELL_CHARS: usize = 2048;
/// Outer wall-clock timeout wrapping engine-side statement timeout (5s).
const OUTER_QUERY_TIMEOUT: Duration = Duration::from_secs(7);

#[derive(Debug, Error)]
pub enum ReadonlyQueryError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("Engine-enforced read-only queries are not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Invalid read-only SQL query: {reason}")]
    Validation { reason: String },
    #[error("Read-only query timed out after {secs}s")]
    Timeout { secs: u64 },
    #[error("Database engine rejected read-only query for service {service_id}: {reason}")]
    EngineError { service_id: i32, reason: String },
    #[error("Database metadata lookup failed for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
}

/// Structured result of an engine-enforced read-only query.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct ReadonlyQueryResult {
    pub service_id: i32,
    pub service_type: String,
    pub database: String,
    pub columns: Vec<String>,
    pub rows: Vec<Vec<Option<String>>>,
    pub row_count: usize,
    pub truncated: bool,
    pub duration_ms: u64,
    pub enforcement: String,
}

/// Column description inside [`SchemaTableInfo`].
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct SchemaColumnInfo {
    pub name: String,
    pub data_type: String,
    pub nullable: bool,
}

/// Table description inside [`SchemaTableInfo`].
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct SchemaTableInfo {
    pub schema: String,
    pub name: String,
    pub columns: Vec<SchemaColumnInfo>,
}

/// Read-only schema overview designed for AI/MCP introspection.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct SchemaOverview {
    pub service_id: i32,
    pub service_type: String,
    pub database: String,
    pub tables: Vec<SchemaTableInfo>,
    pub truncated: bool,
}

/// Service executing engine-enforced read-only queries and schema inspection.
pub struct ReadonlyQueryService {
    db: Arc<DatabaseConnection>,
    encryption_service: Arc<EncryptionService>,
    docker_handle: Arc<DockerHandle>,
    local_workloads_enabled: bool,
    query_semaphore: Arc<tokio::sync::Semaphore>,
}

impl ReadonlyQueryService {
    pub fn new(
        db: Arc<DatabaseConnection>,
        encryption_service: Arc<EncryptionService>,
        docker_handle: Arc<DockerHandle>,
        local_workloads_enabled: bool,
    ) -> Self {
        Self {
            db,
            encryption_service,
            docker_handle,
            local_workloads_enabled,
            query_semaphore: Arc::new(tokio::sync::Semaphore::new(MAX_CONCURRENT_READONLY_QUERIES)),
        }
    }

    /// Execute a single read-only SQL statement enforced by the database engine
    /// and a least-privilege read-only database role.
    pub async fn execute_readonly_query(
        &self,
        service_id: i32,
        sql: &str,
        limit_rows: Option<usize>,
    ) -> Result<ReadonlyQueryResult, ReadonlyQueryError> {
        let _permit = self
            .query_semaphore
            .clone()
            .try_acquire_owned()
            .map_err(|_| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!(
                    "Read-only query concurrency limit ({MAX_CONCURRENT_READONLY_QUERIES}) reached; retry shortly."
                ),
            })?;
        let cleaned_sql = validate_single_readonly_sql(sql)?;
        let max_rows = limit_rows
            .unwrap_or(MAX_READONLY_ROWS)
            .clamp(1, MAX_READONLY_ROWS);

        let (service, params) = self.load_eligible_service(service_id).await?;
        let started = Instant::now();

        match service.service_type.as_str() {
            "postgres" => {
                self.run_postgres_readonly(&service, &params, &cleaned_sql, max_rows, started)
                    .await
            }
            "mariadb" => {
                validate_mysql_family_readonly_prefix(MySqlFamilyDialect::MariaDb, &cleaned_sql)?;
                self.run_mysql_family_readonly(
                    MySqlFamilyDialect::MariaDb,
                    &service,
                    &params,
                    &cleaned_sql,
                    max_rows,
                    started,
                )
                .await
            }
            "mysql" => {
                validate_mysql_family_readonly_prefix(MySqlFamilyDialect::MySql, &cleaned_sql)?;
                self.run_mysql_family_readonly(
                    MySqlFamilyDialect::MySql,
                    &service,
                    &params,
                    &cleaned_sql,
                    max_rows,
                    started,
                )
                .await
            }
            "wodenbase" => {
                validate_mysql_family_readonly_prefix(MySqlFamilyDialect::WodenBase, &cleaned_sql)?;
                self.run_mysql_family_readonly(
                    MySqlFamilyDialect::WodenBase,
                    &service,
                    &params,
                    &cleaned_sql,
                    max_rows,
                    started,
                )
                .await
            }
            other => Err(ReadonlyQueryError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Engine-enforced read-only SQL supports PostgreSQL, MariaDB, MySQL, and WodenBase (got '{other}')."
                ),
            }),
        }
    }

    /// Return a bounded, read-only schema overview (tables + columns) for AI/MCP.
    pub async fn get_schema_overview(
        &self,
        service_id: i32,
    ) -> Result<SchemaOverview, ReadonlyQueryError> {
        let (service, params) = self.load_eligible_service(service_id).await?;
        let db_name = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or(if service.service_type == "postgres" {
                "postgres"
            } else {
                "app"
            })
            .to_string();

        let sql = match service.service_type.as_str() {
            "postgres" => {
                "SELECT table_schema::text, table_name::text, column_name::text, data_type::text, is_nullable::text \
                 FROM information_schema.columns \
                 WHERE table_schema NOT IN ('pg_catalog', 'information_schema') \
                 ORDER BY table_schema, table_name, ordinal_position \
                 LIMIT 201"
            }
            "mariadb" | "mysql" | "wodenbase" => {
                "SELECT table_schema, table_name, column_name, data_type, is_nullable \
                 FROM information_schema.columns \
                 WHERE table_schema = DATABASE() \
                 ORDER BY table_name, ordinal_position \
                 LIMIT 201"
            }
            other => {
                return Err(ReadonlyQueryError::Unsupported {
                    service_id,
                    name: service.name,
                    reason: format!(
                        "Schema overview supports PostgreSQL, MariaDB, MySQL, and WodenBase (got '{other}')."
                    ),
                });
            }
        };

        let result = self
            .execute_readonly_query(service_id, sql, Some(MAX_READONLY_ROWS))
            .await?;

        let mut tables: Vec<SchemaTableInfo> = Vec::new();
        for row in &result.rows {
            if row.len() < 5 {
                continue;
            }
            let schema = row[0].clone().unwrap_or_default();
            let table = row[1].clone().unwrap_or_default();
            let col = SchemaColumnInfo {
                name: row[2].clone().unwrap_or_default(),
                data_type: row[3].clone().unwrap_or_default(),
                nullable: row[4]
                    .as_deref()
                    .is_some_and(|v| v.eq_ignore_ascii_case("YES")),
            };
            if let Some(existing) = tables
                .iter_mut()
                .find(|t| t.schema == schema && t.name == table)
            {
                existing.columns.push(col);
            } else {
                tables.push(SchemaTableInfo {
                    schema,
                    name: table,
                    columns: vec![col],
                });
            }
        }

        Ok(SchemaOverview {
            service_id,
            service_type: service.service_type,
            database: db_name,
            tables,
            truncated: result.truncated,
        })
    }

    async fn load_eligible_service(
        &self,
        service_id: i32,
    ) -> Result<
        (
            external_services::Model,
            serde_json::Map<String, serde_json::Value>,
        ),
        ReadonlyQueryError,
    > {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| ReadonlyQueryError::Database { service_id, source })?
            .ok_or(ReadonlyQueryError::ServiceNotFound { service_id })?;

        if !self.local_workloads_enabled || service.node_id.is_some() {
            return Err(ReadonlyQueryError::Unsupported {
                service_id,
                name: service.name,
                reason: "Read-only query endpoint currently supports control-plane local services only.".to_string(),
            });
        }
        if !matches!(
            service.service_type.as_str(),
            "postgres" | "mariadb" | "mysql" | "wodenbase"
        ) {
            return Err(ReadonlyQueryError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Engine-enforced read-only queries support PostgreSQL, MariaDB, MySQL, and WodenBase (got '{}').",
                    service.service_type
                ),
            });
        }
        if service.status != "running" {
            return Err(ReadonlyQueryError::Validation {
                reason: format!("Service '{}' is not running.", service.name),
            });
        }

        let encrypted = service
            .config
            .as_deref()
            .ok_or_else(|| ReadonlyQueryError::EngineError {
                service_id,
                reason: "Service configuration is missing.".to_string(),
            })?;
        let plaintext = self
            .encryption_service
            .decrypt_string(encrypted)
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed decrypting service configuration: {e}"),
            })?;
        let map = serde_json::from_str::<serde_json::Value>(&plaintext)
            .ok()
            .and_then(|v| v.as_object().cloned())
            .ok_or_else(|| ReadonlyQueryError::EngineError {
                service_id,
                reason: "Malformed service configuration JSON.".to_string(),
            })?;
        Ok((service, map))
    }

    /// Ensure a dedicated SELECT-only PostgreSQL role `wc_ro_<id>` exists so
    /// user queries NEVER run under the service's admin/superuser account.
    async fn ensure_pg_readonly_role(
        &self,
        service_id: i32,
        port: u16,
        admin_user: &str,
        admin_pass: &str,
        database: &str,
    ) -> Result<(String, String), ReadonlyQueryError> {
        let ro_user = format!("wc_ro_{service_id}");
        let ro_pass = derive_readonly_password(service_id, "postgres", admin_pass);

        let mut cfg = tokio_postgres::Config::new();
        cfg.host("127.0.0.1")
            .port(port)
            .user(admin_user)
            .password(admin_pass)
            .dbname(database)
            .connect_timeout(Duration::from_secs(5));

        let (client, conn) = timeout(OUTER_QUERY_TIMEOUT, cfg.connect(tokio_postgres::NoTls))
            .await
            .map_err(|_| ReadonlyQueryError::Timeout {
                secs: OUTER_QUERY_TIMEOUT.as_secs(),
            })?
            .map_err(|_| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Could not connect to local PostgreSQL on port {port}."),
            })?;
        tokio::spawn(async move {
            let _ = conn.await;
        });

        let escaped_pw = ro_pass.replace('\'', "''");
        let quoted_db = format!("\"{}\"", database.replace('"', "\"\""));
        let sql = format!(
            "DO $$ BEGIN \
               IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ro_user}') THEN \
                 CREATE ROLE {ro_user} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '{escaped_pw}'; \
               ELSE \
                 ALTER ROLE {ro_user} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '{escaped_pw}'; \
               END IF; \
             END $$; \
             REVOKE CREATE ON SCHEMA public FROM {ro_user}; \
             GRANT CONNECT ON DATABASE {quoted_db} TO {ro_user}; \
             DO $$ DECLARE s record; BEGIN \
               FOR s IN SELECT nspname FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema' LOOP \
                 EXECUTE format('GRANT USAGE ON SCHEMA %I TO {ro_user}', s.nspname); \
                 EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO {ro_user}', s.nspname); \
               END LOOP; \
             END $$;"
        );

        timeout(OUTER_QUERY_TIMEOUT, client.batch_execute(&sql))
            .await
            .map_err(|_| ReadonlyQueryError::Timeout {
                secs: OUTER_QUERY_TIMEOUT.as_secs(),
            })?
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed provisioning PostgreSQL read-only role: {}", format_pg_error(&e)),
            })?;

        Ok((ro_user, ro_pass))
    }

    async fn run_postgres_readonly(
        &self,
        service: &external_services::Model,
        params: &serde_json::Map<String, serde_json::Value>,
        sql: &str,
        max_rows: usize,
        started: Instant,
    ) -> Result<ReadonlyQueryResult, ReadonlyQueryError> {
        let port = extract_port(service.id, params)?;
        let admin_user = params
            .get("username")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");
        let admin_pass = params
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or_default();
        let database = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");

        let (ro_user, ro_pass) = self
            .ensure_pg_readonly_role(service.id, port, admin_user, admin_pass, database)
            .await?;

        let mut pg_cfg = tokio_postgres::Config::new();
        pg_cfg
            .host("127.0.0.1")
            .port(port)
            .user(&ro_user)
            .password(&ro_pass)
            .dbname(database)
            .connect_timeout(Duration::from_secs(5));

        let (mut client, connection) =
            timeout(OUTER_QUERY_TIMEOUT, pg_cfg.connect(tokio_postgres::NoTls))
                .await
                .map_err(|_| ReadonlyQueryError::Timeout {
                    secs: OUTER_QUERY_TIMEOUT.as_secs(),
                })?
                .map_err(|_| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Could not connect to PostgreSQL as read-only role '{ro_user}'."),
                })?;

        tokio::spawn(async move {
            let _ = connection.await;
        });

        let exec_fut = async {
            let tx = client
                .build_transaction()
                .read_only(true)
                .start()
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed starting READ ONLY transaction: {e}"),
                })?;

            tx.batch_execute("SET LOCAL statement_timeout = '5000ms';")
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed setting statement_timeout: {e}"),
                })?;

            // Extended Query Protocol `prepare` rejects multi-statement SQL at the
            // PostgreSQL wire protocol level (SQLSTATE 42601), eliminating any
            // backslash/quote/dollar-quote parser differential.
            let stmt = tx
                .prepare(sql)
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format_pg_error(&e),
                })?;

            let columns: Vec<String> = stmt
                .columns()
                .iter()
                .map(|c| c.name().to_string())
                .collect();

            let row_stream = tx
                .query_raw(&stmt, std::iter::empty::<&(dyn tokio_postgres::types::ToSql + Sync)>())
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format_pg_error(&e),
                })?;

            let mut rows: Vec<Vec<Option<String>>> = Vec::new();
            let mut truncated = false;
            let mut payload_bytes = columns.iter().map(String::len).sum::<usize>();

            pin_mut!(row_stream);
            while let Some(item) = row_stream.next().await {
                let row = item.map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format_pg_error(&e),
                })?;
                if rows.len() >= max_rows || payload_bytes >= MAX_READONLY_PAYLOAD_BYTES {
                    truncated = true;
                    break;
                }
                let mut out_row = Vec::with_capacity(row.len());
                for i in 0..row.len() {
                    let cell = format_pg_cell(&row, i).map(|s| truncate_cell(&s));
                    if let Some(s) = &cell {
                        payload_bytes = payload_bytes.saturating_add(s.len());
                    }
                    out_row.push(cell);
                    if payload_bytes >= MAX_READONLY_PAYLOAD_BYTES {
                        truncated = true;
                        break;
                    }
                }
                rows.push(out_row);
                if truncated {
                    break;
                }
            }
            drop(row_stream);
            let _ = tx.rollback().await;

            Ok::<_, ReadonlyQueryError>((columns, rows, truncated))
        };

        let (columns, rows, truncated) = timeout(OUTER_QUERY_TIMEOUT, exec_fut)
            .await
            .map_err(|_| ReadonlyQueryError::Timeout {
                secs: OUTER_QUERY_TIMEOUT.as_secs(),
            })??;

        let row_count = rows.len();
        Ok(ReadonlyQueryResult {
            service_id: service.id,
            service_type: "postgres".to_string(),
            database: database.to_string(),
            columns,
            rows,
            row_count,
            truncated,
            duration_ms: started.elapsed().as_millis() as u64,
            enforcement: "postgres_ro_role+extended_single_stmt+transaction_read_only+5s_timeout"
                .to_string(),
        })
    }

    async fn ensure_mysql_family_readonly_user(
        &self,
        docker: &bollard::Docker,
        dialect: MySqlFamilyDialect,
        service_id: i32,
        container_name: &str,
        database: &str,
        root_pass: &str,
        ro_pass: &str,
        live_tls_enabled: bool,
    ) -> Result<(), ReadonlyQueryError> {
        let engine = dialect.display_name();
        if root_pass.is_empty() {
            return Err(ReadonlyQueryError::EngineError {
                service_id,
                reason: format!(
                    "Missing stored root_password required to provision {engine} read-only user 'wc_ro'."
                ),
            });
        }
        let init_sql = build_mysql_family_readonly_init_sql(dialect, database, ro_pass);
        let mysql_pwd = format!("MYSQL_PWD={root_pass}");

        let exec = docker
            .create_exec(
                container_name,
                CreateExecOptions {
                    attach_stdin: Some(true),
                    attach_stdout: Some(true),
                    attach_stderr: Some(true),
                    env: Some(vec![mysql_pwd.as_str()]),
                    cmd: Some(vec!["sh", "-c", mysql_family_setup_shell(dialect, live_tls_enabled)]),
                    ..Default::default()
                },
            )
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed creating {engine} read-only user setup exec: {e}"),
            })?;

        let StartExecResults::Attached {
            mut output,
            mut input,
        } = docker
            .start_exec(&exec.id, None::<StartExecOptions>)
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed starting {engine} read-only user setup exec: {e}"),
            })?
        else {
            return Err(ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("{engine} setup exec did not attach streams."),
            });
        };

        input
            .write_all(init_sql.as_bytes())
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed writing {engine} setup SQL: {e}"),
            })?;
        let _ = input.shutdown().await;
        drop(input);
        while output.next().await.is_some() {}

        let st = docker
            .inspect_exec(&exec.id)
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed inspecting {engine} setup exec: {e}"),
            })?;
        if st.exit_code.unwrap_or(-1) != 0 {
            return Err(ReadonlyQueryError::EngineError {
                service_id,
                reason: format!(
                    "Failed provisioning {engine} SELECT-only user 'wc_ro' (exit {:?}).",
                    st.exit_code
                ),
            });
        }
        Ok(())
    }

    async fn run_mysql_family_readonly(
        &self,
        dialect: MySqlFamilyDialect,
        service: &external_services::Model,
        params: &serde_json::Map<String, serde_json::Value>,
        sql: &str,
        max_rows: usize,
        started: Instant,
    ) -> Result<ReadonlyQueryResult, ReadonlyQueryError> {
        let engine = dialect.display_name();
        let docker = self
            .docker_handle
            .cloned()
            .ok_or_else(|| ReadonlyQueryError::EngineError {
                service_id: service.id,
                reason: "Docker runtime is unavailable on this node.".to_string(),
            })?;

        let database = params
            .get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("app");
        let root_pass = params
            .get("root_password")
            .and_then(|v| v.as_str())
            .unwrap_or_default();
        let ro_pass = derive_readonly_password(service.id, dialect.as_str(), root_pass);
        let container_name = mysql_family_container_name(dialect, &service.name, params);

        let port = if dialect == MySqlFamilyDialect::WodenBase && !params.contains_key("port") {
            8738
        } else {
            extract_port(service.id, params)?
        };

        let tls_row = {
            use sea_orm::ColumnTrait;
            use sea_orm::QueryFilter;
            webcasa_entities::external_service_tls::Entity::find()
                .filter(webcasa_entities::external_service_tls::Column::ServiceId.eq(service.id))
                .one(self.db.as_ref())
                .await
                .ok()
                .flatten()
        };
        let tls_mode = match tls_row.as_ref().map(|r| r.mode.as_str()) {
            Some("required") => ServerTlsMode::Required,
            Some("available") => ServerTlsMode::Available,
            _ => ServerTlsMode::Off,
        };
        let live_tls_enabled = docker
            .inspect_container(
                &container_name,
                None::<bollard::query_parameters::InspectContainerOptions>,
            )
            .await
            .ok()
            .and_then(|info| info.config)
            .is_some_and(|cfg| {
                matches!(
                    crate::services::manager::server_tls::container_tls_state(
                        cfg.cmd.as_deref().unwrap_or_default(),
                        cfg.env.as_deref().unwrap_or_default(),
                        cfg.labels.as_ref(),
                    ),
                    crate::managed_tls::ContainerTlsState::On { .. }
                )
            });
        let ssl_mode = effective_mysql_ssl_mode(tls_mode, live_tls_enabled);

        self.ensure_mysql_family_readonly_user(
            &docker,
            dialect,
            service.id,
            &container_name,
            database,
            root_pass,
            &ro_pass,
            live_tls_enabled,
        )
        .await?;

        // Execute strictly over the MySQL/MariaDB wire protocol via `sqlx`
        // (never invoking the CLI client), issuing each guard statement
        // individually with no semicolon chaining.
        // Keep `conn` owned outside the query timeout so a WodenBase timeout
        // issues `KILL QUERY <conn_id>` while the TCP socket is still open
        // (preventing `conn_id` reuse before the kill lands).
        let (mut conn, conn_id) = {
            use sqlx::{Connection, Executor, Row};

            let opts = build_mysql_family_readonly_connect_options(
                dialect, port, &ro_pass, database, ssl_mode,
            );

            let mut conn = timeout(
                Duration::from_secs(5),
                sqlx::mysql::MySqlConnection::connect_with(&opts),
            )
            .await
            .map_err(|_| ReadonlyQueryError::EngineError {
                service_id: service.id,
                reason: format!("Timed out connecting to {engine} as read-only user 'wc_ro'."),
            })?
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id: service.id,
                reason: format_mysql_family_connect_error(dialect, &e.to_string(), ssl_mode),
            })?;

            let setup_res: Result<u64, ReadonlyQueryError> = async {
                conn.execute("SET SESSION TRANSACTION READ ONLY")
                    .await
                    .map_err(|e| ReadonlyQueryError::EngineError {
                        service_id: service.id,
                        reason: format!("Failed setting {engine} READ ONLY session: {e}"),
                    })?;
                conn.execute("START TRANSACTION READ ONLY")
                    .await
                    .map_err(|e| ReadonlyQueryError::EngineError {
                        service_id: service.id,
                        reason: format!("Failed starting {engine} READ ONLY transaction: {e}"),
                    })?;
                let timeout_sql = dialect.statement_timeout_sql(5000);
                conn.execute(timeout_sql.as_str())
                    .await
                    .map_err(|e| ReadonlyQueryError::EngineError {
                        service_id: service.id,
                        reason: format!("Failed setting {engine} statement timeout: {e}"),
                    })?;
                conn.execute("SET SESSION group_concat_max_len = 65536")
                    .await
                    .map_err(|e| ReadonlyQueryError::EngineError {
                        service_id: service.id,
                        reason: format!("Failed setting {engine} group_concat_max_len: {e}"),
                    })?;
                // Cap un-LIMITed SELECT/WITH statements inside the engine without
                // wrapping in a subquery (which would break duplicate column names
                // in JOINs as well as SHOW/DESCRIBE/EXPLAIN).
                // Boundary: MySQL/MariaDB ignore `sql_select_limit` when a query
                // specifies an explicit LIMIT clause, and `max_allowed_packet` is
                // read-only per session in MySQL 8.4+; oversized responses remain
                // bounded by the streaming `MAX_RAW_CELL_BYTES` /
                // `MAX_READONLY_PAYLOAD_BYTES` / `max_rows` cutoffs below plus the
                // global `Semaphore(4)` concurrency cap.
                let select_limit_sql = format!("SET SESSION sql_select_limit = {}", max_rows + 1);
                conn.execute(select_limit_sql.as_str())
                    .await
                    .map_err(|e| ReadonlyQueryError::EngineError {
                        service_id: service.id,
                        reason: format!("Failed setting {engine} sql_select_limit: {e}"),
                    })?;

                if dialect == MySqlFamilyDialect::WodenBase {
                    let cid_res = sqlx::query("SELECT CONNECTION_ID()")
                        .fetch_one(&mut conn)
                        .await
                        .map_err(|e| e.to_string())
                        .and_then(|row| {
                            row.try_get::<u64, _>(0)
                                .or_else(|_| row.try_get::<i64, _>(0).map(|v| v.max(0) as u64))
                                .map_err(|e| e.to_string())
                        });
                    validate_wodenbase_connection_id(service.id, cid_res)
                } else {
                    Ok(0)
                }
            }
            .await;

            match setup_res {
                Ok(cid) => (conn, cid),
                Err(err) => {
                    let _ = conn.close().await;
                    return Err(err);
                }
            }
        };

        let query_res = timeout(OUTER_QUERY_TIMEOUT, async {
            use sqlx::{Column, Row, ValueRef};

            let mut stream = sqlx::raw_sql(sql).fetch(&mut conn);
            let mut columns: Vec<String> = Vec::new();
            let mut rows: Vec<Vec<Option<String>>> = Vec::new();
            let mut truncated = false;
            let mut approx_bytes = 0usize;

            while let Some(item) = stream.next().await {
                let row = item.map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("{engine} query failed: {e}"),
                })?;
                if columns.is_empty() {
                    columns = row.columns().iter().map(|c| c.name().to_string()).collect();
                }
                if rows.len() >= max_rows || approx_bytes >= MAX_READONLY_PAYLOAD_BYTES {
                    truncated = true;
                    break;
                }
                let mut out_row: Vec<Option<String>> = Vec::with_capacity(columns.len());
                for idx in 0..columns.len() {
                    let val: Option<String> = match row.try_get_raw(idx) {
                        Ok(raw) if raw.is_null() => None,
                        Ok(_) => {
                            // Borrow `&str` / `&[u8]` directly from the wire buffer
                            // before allocating so oversized cells never allocate unbounded Strings.
                            if let Ok(s) = row.try_get::<&str, _>(idx) {
                                if s.len() > MAX_RAW_CELL_BYTES {
                                    truncated = true;
                                    Some(format!(
                                        "<truncated: {} bytes exceeds cell budget>",
                                        s.len()
                                    ))
                                } else {
                                    Some(truncate_cell(s))
                                }
                            } else if let Ok(i) = row.try_get::<i64, _>(idx) {
                                Some(i.to_string())
                            } else if let Ok(u) = row.try_get::<u64, _>(idx) {
                                Some(u.to_string())
                            } else if let Ok(f) = row.try_get::<f64, _>(idx) {
                                Some(f.to_string())
                            } else if let Ok(b) = row.try_get::<&[u8], _>(idx) {
                                if b.len() > MAX_RAW_CELL_BYTES {
                                    truncated = true;
                                    Some(format!(
                                        "<truncated: {} bytes exceeds cell budget>",
                                        b.len()
                                    ))
                                } else {
                                    Some(truncate_cell(&String::from_utf8_lossy(b)))
                                }
                            } else {
                                None
                            }
                        }
                        Err(_) => None,
                    };
                    if let Some(ref s) = val {
                        approx_bytes = approx_bytes.saturating_add(s.len());
                    }
                    out_row.push(val);
                    if approx_bytes >= MAX_READONLY_PAYLOAD_BYTES {
                        truncated = true;
                        break;
                    }
                }
                rows.push(out_row);
                if truncated {
                    break;
                }
            }
            drop(stream);
            Ok::<_, ReadonlyQueryError>((columns, rows, truncated))
        })
        .await;

        let (columns, rows, truncated) = match query_res {
            Ok(inner) => {
                use sqlx::{Connection, Executor};
                let _ = conn.execute("ROLLBACK").await;
                let _ = conn.close().await;
                inner?
            }
            Err(_) => {
                use sqlx::Connection;
                if dialect == MySqlFamilyDialect::WodenBase && !root_pass.is_empty() {
                    kill_wodenbase_query(
                        &docker,
                        service.id,
                        &service.name,
                        &container_name,
                        root_pass,
                        live_tls_enabled,
                        conn_id,
                    )
                    .await;
                }
                let _ = conn.close().await;
                return Err(ReadonlyQueryError::Timeout {
                    secs: OUTER_QUERY_TIMEOUT.as_secs(),
                });
            }
        };

        let row_count = rows.len();
        Ok(ReadonlyQueryResult {
            service_id: service.id,
            service_type: dialect.as_str().to_string(),
            database: database.to_string(),
            columns,
            rows,
            row_count,
            truncated,
            duration_ms: started.elapsed().as_millis() as u64,
            enforcement: mysql_family_enforcement_label(dialect).to_string(),
        })
    }
}

fn validate_wodenbase_connection_id(
    service_id: i32,
    result: Result<u64, String>,
) -> Result<u64, ReadonlyQueryError> {
    match result {
        Ok(cid) if cid > 0 => Ok(cid),
        Ok(_) => Err(ReadonlyQueryError::EngineError {
            service_id,
            reason: "WodenBase SELECT CONNECTION_ID() returned 0; refusing to run query without a killable connection ID.".to_string(),
        }),
        Err(err) => Err(ReadonlyQueryError::EngineError {
            service_id,
            reason: format!("Failed reading WodenBase CONNECTION_ID(): {err}"),
        }),
    }
}

fn build_mysql_family_readonly_init_sql(
    dialect: MySqlFamilyDialect,
    database: &str,
    ro_pass: &str,
) -> String {
    let escaped_pw = ro_pass.replace('\'', "''");
    let escaped_db = database.replace('`', "``");
    let auth_clause = if dialect == MySqlFamilyDialect::WodenBase {
        format!(
            "IDENTIFIED WITH {} BY '{escaped_pw}'",
            crate::externalsvc::wodenbase::WODENBASE_DEFAULT_AUTH_PLUGIN
        )
    } else {
        format!("IDENTIFIED BY '{escaped_pw}'")
    };
    format!(
        "CREATE USER IF NOT EXISTS 'wc_ro'@'%' {auth_clause};\n\
         ALTER USER 'wc_ro'@'%' {auth_clause};\n\
         REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'wc_ro'@'%';\n\
         GRANT SELECT ON `{escaped_db}`.* TO 'wc_ro'@'%';\n\
         FLUSH PRIVILEGES;\n"
    )
}

fn build_mysql_family_readonly_connect_options(
    dialect: MySqlFamilyDialect,
    port: u16,
    ro_pass: &str,
    database: &str,
    ssl_mode: sqlx::mysql::MySqlSslMode,
) -> sqlx::mysql::MySqlConnectOptions {
    let mut opts = sqlx::mysql::MySqlConnectOptions::new()
        .host("127.0.0.1")
        .port(port)
        .username("wc_ro")
        .password(ro_pass)
        .database(database)
        .ssl_mode(ssl_mode);
    if dialect == MySqlFamilyDialect::WodenBase {
        // WodenBase 1.1.3 rejects sqlx-mysql 0.8.6's compound SET
        // sql_mode/time_zone/NAMES handshake statement with error 1064.
        opts = opts
            .pipes_as_concat(false)
            .no_engine_substitution(false)
            .timezone(None::<String>)
            .set_names(false);
    }
    opts
}

/// Best-effort `KILL QUERY <conn_id>` executed inside the WodenBase container
/// against `127.0.0.1:8738` so `'root'@'localhost'` matches without crossing
/// the Docker bridge (Wave 3A Probe 3 confirmed 37ms interruption with ERROR 1317).
async fn kill_wodenbase_query(
    docker: &bollard::Docker,
    service_id: i32,
    service_name: &str,
    container_name: &str,
    root_pass: &str,
    use_ssl: bool,
    conn_id: u64,
) {
    let kill_sql = format!("KILL QUERY {conn_id};\n");
    let res = timeout(
        Duration::from_secs(3),
        crate::externalsvc::wodenbase::exec_wodenbase_root_sql(
            docker,
            service_name,
            container_name,
            root_pass,
            use_ssl,
            false,
            &kill_sql,
        ),
    )
    .await;
    match res {
        Ok(Ok((0, _, _))) => {}
        Ok(Ok((exit_code, _, stderr))) => {
            tracing::warn!(
                service_id,
                conn_id,
                exit_code,
                stderr = %stderr.trim(),
                "KILL QUERY returned non-zero exit status after WodenBase read-only query timeout"
            );
        }
        Ok(Err(error)) => {
            tracing::warn!(
                service_id,
                conn_id,
                error = %error,
                "Failed to execute KILL QUERY via docker exec after WodenBase read-only query timeout"
            );
        }
        Err(_) => {
            tracing::warn!(
                service_id,
                conn_id,
                "Timed out executing KILL QUERY via docker exec after WodenBase read-only query timeout"
            );
        }
    }
}

/// Derive a deterministic 32-hex-char password for the per-service read-only
/// database role using SHA-256 keyed with the service's admin secret.
fn derive_readonly_password(service_id: i32, engine: &str, admin_secret: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"webcasa-readonly-v1:");
    hasher.update(engine.as_bytes());
    hasher.update(b":");
    hasher.update(service_id.to_be_bytes());
    hasher.update(b":");
    hasher.update(admin_secret.as_bytes());
    let out = hasher.finalize();
    hex::encode(&out[..16])
}

/// Format a PostgreSQL extended-protocol cell into a display string across
/// common column types without requiring binary codecs for exotic types.
fn format_pg_cell(row: &tokio_postgres::Row, idx: usize) -> Option<String> {
    let col_type = row.columns().get(idx)?.type_();
    match *col_type {
        PgType::BOOL => row.try_get::<_, Option<bool>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::INT2 => row.try_get::<_, Option<i16>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::INT4 => row.try_get::<_, Option<i32>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::INT8 => row.try_get::<_, Option<i64>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::FLOAT4 => row.try_get::<_, Option<f32>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::FLOAT8 => row.try_get::<_, Option<f64>>(idx).ok().flatten().map(|v| v.to_string()),
        PgType::JSON | PgType::JSONB => row
            .try_get::<_, Option<serde_json::Value>>(idx)
            .ok()
            .flatten()
            .map(|v| v.to_string()),
        PgType::UUID => row
            .try_get::<_, Option<uuid::Uuid>>(idx)
            .ok()
            .flatten()
            .map(|v| v.to_string()),
        PgType::TIMESTAMPTZ => row
            .try_get::<_, Option<chrono::DateTime<chrono::Utc>>>(idx)
            .ok()
            .flatten()
            .map(|v| v.to_rfc3339()),
        PgType::TIMESTAMP => row
            .try_get::<_, Option<chrono::NaiveDateTime>>(idx)
            .ok()
            .flatten()
            .map(|v| v.to_string()),
        PgType::DATE => row
            .try_get::<_, Option<chrono::NaiveDate>>(idx)
            .ok()
            .flatten()
            .map(|v| v.to_string()),
        PgType::BYTEA => row
            .try_get::<_, Option<Vec<u8>>>(idx)
            .ok()
            .flatten()
            .map(|b| format!("\\x{}", hex::encode(&b[..b.len().min(64)]))),
        _ => row
            .try_get::<_, Option<String>>(idx)
            .ok()
            .flatten()
            .or_else(|| Some(format!("<{}>", col_type.name()))),
    }
}

/// Validate that `sql` is a non-empty single SQL statement (no semicolons
/// outside standard SQL literals, and never trusting backslash escapes in
/// standard SQL strings so `SELECT '\'; ...` is always caught).
pub fn validate_single_readonly_sql(raw: &str) -> Result<String, ReadonlyQueryError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(ReadonlyQueryError::Validation {
            reason: "SQL query must not be empty.".to_string(),
        });
    }
    if trimmed.len() > MAX_SQL_LENGTH {
        return Err(ReadonlyQueryError::Validation {
            reason: format!("SQL query exceeds maximum length of {MAX_SQL_LENGTH} bytes."),
        });
    }
    if contains_chained_statements(trimmed) {
        return Err(ReadonlyQueryError::Validation {
            reason: "Multiple SQL statements (semicolon chaining) are not permitted in read-only query mode.".to_string(),
        });
    }
    let stripped = trimmed.trim_end_matches(';').trim();
    if stripped.is_empty() {
        return Err(ReadonlyQueryError::Validation {
            reason: "SQL query must not be empty.".to_string(),
        });
    }
    Ok(stripped.to_string())
}

/// Additional MariaDB/MySQL-specific guard: only allow read-only query
/// prefixes and forbid executable comments (`/*! ... */`, `/*M! ... */`),
/// semicolons, and MySQL non-whitespace `--` pseudo-comments (e.g.
/// `SELECT 1--1;DROP TABLE t`).
pub fn validate_mysql_family_readonly_prefix(
    dialect: MySqlFamilyDialect,
    sql: &str,
) -> Result<(), ReadonlyQueryError> {
    let engine = dialect.display_name();
    let lower = sql.to_ascii_lowercase();
    if lower.contains("/*!") || lower.contains("/*m!") || sql.contains(';') {
        return Err(ReadonlyQueryError::Validation {
            reason: format!(
                "Executable comments and semicolons are not permitted in {engine} read-only query mode."
            ),
        });
    }
    if has_mysql_non_whitespace_double_dash(sql) {
        return Err(ReadonlyQueryError::Validation {
            reason: format!(
                "Non-whitespace '--' sequences outside string literals are not permitted in {engine} read-only query mode."
            ),
        });
    }
    let first_word = sql
        .split_whitespace()
        .next()
        .unwrap_or_default()
        .to_ascii_uppercase();
    if !matches!(
        first_word.as_str(),
        "SELECT" | "WITH" | "SHOW" | "DESCRIBE" | "DESC" | "EXPLAIN"
    ) {
        return Err(ReadonlyQueryError::Validation {
            reason: format!(
                "{engine} read-only mode only permits SELECT, WITH, SHOW, DESCRIBE, or EXPLAIN (got '{first_word}')."
            ),
        });
    }
    Ok(())
}

/// MariaDB wrapper preserved for backwards compatibility.
pub fn validate_mariadb_readonly_prefix(sql: &str) -> Result<(), ReadonlyQueryError> {
    validate_mysql_family_readonly_prefix(MySqlFamilyDialect::MariaDb, sql)
}

/// Detect MySQL pseudo-comments (`--` not followed by ASCII whitespace or EOF)
/// outside quoted string literals (`'...'`, `"..."` with both doubled-quote
/// and `\` escapes), backtick identifiers (`` `...` `` with `` `` `` escapes),
/// and standard block comments (`/* ... */`).
fn has_mysql_non_whitespace_double_dash(sql: &str) -> bool {
    let bytes = sql.as_bytes();
    let mut i = 0usize;
    let mut in_single = false;
    let mut in_double = false;
    let mut in_backtick = false;
    let mut in_block_comment = false;
    while i < bytes.len() {
        let b = bytes[i];
        let next = bytes.get(i + 1).copied();
        if in_block_comment {
            if b == b'*' && next == Some(b'/') {
                in_block_comment = false;
                i += 2;
                continue;
            }
            i += 1;
            continue;
        }
        if in_single {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == b'\'' {
                if next == Some(b'\'') {
                    i += 2;
                    continue;
                }
                in_single = false;
            }
            i += 1;
            continue;
        }
        if in_double {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == b'"' {
                if next == Some(b'"') {
                    i += 2;
                    continue;
                }
                in_double = false;
            }
            i += 1;
            continue;
        }
        if in_backtick {
            if b == b'`' {
                if next == Some(b'`') {
                    i += 2;
                    continue;
                }
                in_backtick = false;
            }
            i += 1;
            continue;
        }
        if b == b'/' && next == Some(b'*') {
            in_block_comment = true;
            i += 2;
            continue;
        }
        if b == b'\'' {
            in_single = true;
            i += 1;
            continue;
        }
        if b == b'"' {
            in_double = true;
            i += 1;
            continue;
        }
        if b == b'`' {
            in_backtick = true;
            i += 1;
            continue;
        }
        if b == b'-' && next == Some(b'-') {
            match bytes.get(i + 2).copied() {
                None => {}
                Some(after) if after.is_ascii_whitespace() => {
                    while i < bytes.len() && bytes[i] != b'\n' {
                        i += 1;
                    }
                    continue;
                }
                Some(_) => return true,
            }
        }
        i += 1;
    }
    false
}

/// Standard-SQL lexical scanner (treats `''` as escaped quote, NEVER `\'`, so
/// PostgreSQL `standard_conforming_strings=on` payloads like `SELECT '\'; DROP`
/// are strictly caught as multi-statement).
fn contains_chained_statements(sql: &str) -> bool {
    let bytes = sql.as_bytes();
    let mut i = 0usize;
    let mut in_single = false;
    let mut in_double = false;
    let mut in_line_comment = false;
    let mut block_comment_depth = 0usize;
    let mut seen_semicolon = false;

    while i < bytes.len() {
        let b = bytes[i];
        let next = bytes.get(i + 1).copied();

        if in_line_comment {
            if b == b'\n' {
                in_line_comment = false;
            }
            i += 1;
            continue;
        }
        if block_comment_depth > 0 {
            if b == b'/' && next == Some(b'*') {
                block_comment_depth += 1;
                i += 2;
                continue;
            }
            if b == b'*' && next == Some(b'/') {
                block_comment_depth -= 1;
                i += 2;
                continue;
            }
            i += 1;
            continue;
        }
        if in_single {
            if b == b'\'' {
                if next == Some(b'\'') {
                    i += 2;
                    continue;
                }
                in_single = false;
            }
            i += 1;
            continue;
        }
        if in_double {
            if b == b'"' {
                if next == Some(b'"') {
                    i += 2;
                    continue;
                }
                in_double = false;
            }
            i += 1;
            continue;
        }

        if b == b'-' && next == Some(b'-') {
            // In MySQL, `--` starts a line comment only when followed by
            // whitespace or EOF. Treating `--1` as a comment would hide a
            // trailing `; DROP TABLE ...` payload.
            let is_line_comment = matches!(
                bytes.get(i + 2).copied(),
                None | Some(b' ' | b'\t' | b'\r' | b'\n')
            );
            if is_line_comment {
                in_line_comment = true;
                i += 2;
                continue;
            }
        }
        if b == b'/' && next == Some(b'*') {
            block_comment_depth = 1;
            i += 2;
            continue;
        }
        if b == b'\'' {
            if seen_semicolon {
                return true;
            }
            in_single = true;
            i += 1;
            continue;
        }
        if b == b'"' {
            if seen_semicolon {
                return true;
            }
            in_double = true;
            i += 1;
            continue;
        }
        if b == b';' {
            if seen_semicolon {
                return true;
            }
            seen_semicolon = true;
            i += 1;
            continue;
        }
        if !b.is_ascii_whitespace() && seen_semicolon {
            return true;
        }
        i += 1;
    }
    false
}

fn parse_mariadb_tsv(text: &str, max_rows: usize) -> (Vec<String>, Vec<Vec<Option<String>>>, bool) {
    let mut lines = text.lines();
    let Some(header_line) = lines.next() else {
        return (Vec::new(), Vec::new(), false);
    };
    let columns: Vec<String> = header_line.split('\t').map(ToString::to_string).collect();
    let mut rows = Vec::new();
    let mut truncated = false;
    let mut payload_bytes = columns.iter().map(String::len).sum::<usize>();

    for line in lines {
        if rows.len() >= max_rows || payload_bytes >= MAX_READONLY_PAYLOAD_BYTES {
            truncated = true;
            break;
        }
        let row: Vec<Option<String>> = line
            .split('\t')
            .map(|cell| {
                if cell == "NULL" {
                    None
                } else {
                    let t = truncate_cell(cell);
                    payload_bytes = payload_bytes.saturating_add(t.len());
                    Some(t)
                }
            })
            .collect();
        rows.push(row);
    }
    (columns, rows, truncated)
}

fn truncate_cell(s: &str) -> String {
    if s.chars().count() <= MAX_CELL_CHARS {
        s.to_string()
    } else {
        let mut out: String = s.chars().take(MAX_CELL_CHARS).collect();
        out.push_str("...[truncated]");
        out
    }
}

fn extract_port(
    service_id: i32,
    params: &serde_json::Map<String, serde_json::Value>,
) -> Result<u16, ReadonlyQueryError> {
    let val = params
        .get("port")
        .ok_or_else(|| ReadonlyQueryError::EngineError {
            service_id,
            reason: "Service has no local port configured.".to_string(),
        })?;
    let parsed = val
        .as_str()
        .and_then(|s| s.parse::<u16>().ok())
        .or_else(|| val.as_u64().and_then(|n| u16::try_from(n).ok()));
    parsed.ok_or_else(|| ReadonlyQueryError::EngineError {
        service_id,
        reason: "Invalid service local port.".to_string(),
    })
}

fn format_pg_error(err: &tokio_postgres::Error) -> String {
    if let Some(db_err) = err.as_db_error() {
        format!("{} (SQLSTATE {})", db_err.message(), db_err.code().code())
    } else {
        err.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn single_statement_guard_blocks_backslash_quote_escape_bypass() {
        // Codex P0-1 regression: standard_conforming_strings=on payload MUST be rejected!
        assert!(validate_single_readonly_sql(r"SELECT '\'; COMMIT; DROP TABLE t; --").is_err());
        assert_eq!(
            validate_single_readonly_sql("SELECT 'a;b' AS x;").unwrap(),
            "SELECT 'a;b' AS x"
        );
        assert!(validate_single_readonly_sql("SELECT 1; COMMIT; DROP TABLE users").is_err());
        assert!(validate_single_readonly_sql("SELECT 1; SELECT 2").is_err());
        assert!(validate_single_readonly_sql("   ").is_err());
    }

    #[test]
    fn mariadb_prefix_guard_blocks_ddl_and_executable_comments() {
        assert!(validate_mariadb_readonly_prefix("SELECT 1").is_ok());
        assert!(validate_mariadb_readonly_prefix("SHOW TABLES").is_ok());
        assert!(validate_mariadb_readonly_prefix("DROP TABLE users").is_err());
        assert!(validate_mariadb_readonly_prefix("SELECT /*!50000 1 */").is_err());
        assert!(validate_mariadb_readonly_prefix("SELECT /*M!100500 1 */").is_err());
        assert!(validate_mariadb_readonly_prefix("SELECT /*m!100500 1 */").is_err());
        assert!(validate_mysql_family_readonly_prefix(
            MySqlFamilyDialect::MySql,
            "SELECT 1--1;DROP TABLE t"
        )
        .is_err());
        assert!(validate_single_readonly_sql("SELECT 1--1;DROP TABLE t").is_err());
        assert!(validate_mysql_family_readonly_prefix(
            MySqlFamilyDialect::MySql,
            "SELECT 'a--1' AS s"
        )
        .is_ok());
        assert!(validate_mysql_family_readonly_prefix(
            MySqlFamilyDialect::MySql,
            "SELECT 1 -- valid comment"
        )
        .is_ok());
        assert!(validate_mysql_family_readonly_prefix(
            MySqlFamilyDialect::MySql,
            "SELECT `a--b`, 'x\\'--y', \"m\\\"--n\" FROM `t`"
        )
        .is_ok());
    }

    #[test]
    fn mysql_readonly_ssl_policy_and_caching_sha2_hint() {
        assert!(matches!(
            effective_mysql_ssl_mode(ServerTlsMode::Available, true),
            sqlx::mysql::MySqlSslMode::Required
        ));
        assert!(matches!(
            effective_mysql_ssl_mode(ServerTlsMode::Required, true),
            sqlx::mysql::MySqlSslMode::Required
        ));
        assert!(matches!(
            effective_mysql_ssl_mode(ServerTlsMode::Available, false),
            sqlx::mysql::MySqlSslMode::Preferred
        ));
        assert!(matches!(
            effective_mysql_ssl_mode(ServerTlsMode::Off, false),
            sqlx::mysql::MySqlSslMode::Preferred
        ));
        let hint = format_mysql_family_connect_error(
            MySqlFamilyDialect::MySql,
            "Public Key Retrieval is not allowed (caching_sha2_password)",
            sqlx::mysql::MySqlSslMode::Preferred,
        );
        assert!(hint.contains("Server TLS"), "{hint}");
    }

    #[test]
    fn mariadb_tsv_parser_handles_nulls_and_row_cap() {
        let tsv = "id\tname\n1\talice\n2\tNULL\n3\tbob\n";
        let (cols, rows, truncated) = parse_mariadb_tsv(tsv, 2);
        assert_eq!(cols, vec!["id", "name"]);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[1], vec![Some("2".to_string()), None]);
        assert!(truncated);
    }

    #[test]
    fn wodenbase_connection_id_validation_fails_closed() {
        assert_eq!(validate_wodenbase_connection_id(7, Ok(42)).unwrap(), 42);
        assert!(matches!(
            validate_wodenbase_connection_id(7, Ok(0)),
            Err(ReadonlyQueryError::EngineError { service_id: 7, .. })
        ));
        assert!(matches!(
            validate_wodenbase_connection_id(7, Err("boom".to_string())),
            Err(ReadonlyQueryError::EngineError { service_id: 7, .. })
        ));
    }

    #[test]
    fn wodenbase_readonly_init_sql_uses_mysql_native_password() {
        let wb_sql = build_mysql_family_readonly_init_sql(
            MySqlFamilyDialect::WodenBase,
            "shop",
            "ro'pw",
        );
        assert!(wb_sql.contains(
            "CREATE USER IF NOT EXISTS 'wc_ro'@'%' IDENTIFIED WITH mysql_native_password BY 'ro''pw';"
        ));
        assert!(wb_sql.contains(
            "ALTER USER 'wc_ro'@'%' IDENTIFIED WITH mysql_native_password BY 'ro''pw';"
        ));
        assert!(wb_sql.contains("GRANT SELECT ON `shop`.* TO 'wc_ro'@'%';"));

        let mariadb_sql = build_mysql_family_readonly_init_sql(
            MySqlFamilyDialect::MariaDb,
            "shop",
            "ro-pw",
        );
        assert!(mariadb_sql.contains("CREATE USER IF NOT EXISTS 'wc_ro'@'%' IDENTIFIED BY 'ro-pw';"));
        assert!(!mariadb_sql.contains("mysql_native_password"));

        let _wb_opts = build_mysql_family_readonly_connect_options(
            MySqlFamilyDialect::WodenBase,
            8738,
            "ro-pw",
            "shop",
            sqlx::mysql::MySqlSslMode::Required,
        );
    }
}
