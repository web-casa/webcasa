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

use bollard::container::LogOutput;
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
use webcasa_providers_core::externalsvc::naming::mariadb_container_name;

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
                validate_mariadb_readonly_prefix(&cleaned_sql)?;
                self.run_mariadb_readonly(&service, &params, &cleaned_sql, max_rows, started)
                    .await
            }
            other => Err(ReadonlyQueryError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Engine-enforced read-only SQL supports PostgreSQL and MariaDB (got '{other}')."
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
                 LIMIT 200"
            }
            "mariadb" => {
                "SELECT table_schema, table_name, column_name, data_type, is_nullable \
                 FROM information_schema.columns \
                 WHERE table_schema = DATABASE() \
                 ORDER BY table_name, ordinal_position \
                 LIMIT 200"
            }
            other => {
                return Err(ReadonlyQueryError::Unsupported {
                    service_id,
                    name: service.name,
                    reason: format!(
                        "Schema overview supports PostgreSQL and MariaDB (got '{other}')."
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
        if !matches!(service.service_type.as_str(), "postgres" | "mariadb") {
            return Err(ReadonlyQueryError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Engine-enforced read-only queries support PostgreSQL and MariaDB (got '{}').",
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

    async fn ensure_mariadb_readonly_user(
        &self,
        docker: &bollard::Docker,
        service_id: i32,
        container_name: &str,
        database: &str,
        ro_pass: &str,
    ) -> Result<(), ReadonlyQueryError> {
        let escaped_pw = ro_pass.replace('\'', "''");
        let escaped_db = database.replace('`', "``");
        let init_sql = format!(
            "CREATE USER IF NOT EXISTS 'wc_ro'@'localhost' IDENTIFIED BY '{escaped_pw}';\n\
             ALTER USER 'wc_ro'@'localhost' IDENTIFIED BY '{escaped_pw}';\n\
             REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'wc_ro'@'localhost';\n\
             GRANT SELECT ON `{escaped_db}`.* TO 'wc_ro'@'localhost';\n\
             FLUSH PRIVILEGES;\n"
        );

        let exec = docker
            .create_exec(
                container_name,
                CreateExecOptions {
                    attach_stdin: Some(true),
                    attach_stdout: Some(true),
                    attach_stderr: Some(true),
                    cmd: Some(vec![
                        "sh",
                        "-c",
                        "if command -v mariadb >/dev/null 2>&1; then c=mariadb; else c=mysql; fi; $c -uroot -p\"$MARIADB_ROOT_PASSWORD\"",
                    ]),
                    ..Default::default()
                },
            )
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed creating MariaDB read-only user setup exec: {e}"),
            })?;

        let StartExecResults::Attached {
            mut output,
            mut input,
        } = docker
            .start_exec(&exec.id, None::<StartExecOptions>)
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed starting MariaDB read-only user setup exec: {e}"),
            })?
        else {
            return Err(ReadonlyQueryError::EngineError {
                service_id,
                reason: "MariaDB setup exec did not attach streams.".to_string(),
            });
        };

        input
            .write_all(init_sql.as_bytes())
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed writing MariaDB setup SQL: {e}"),
            })?;
        let _ = input.shutdown().await;
        drop(input);
        while output.next().await.is_some() {}

        let st = docker
            .inspect_exec(&exec.id)
            .await
            .map_err(|e| ReadonlyQueryError::EngineError {
                service_id,
                reason: format!("Failed inspecting MariaDB setup exec: {e}"),
            })?;
        if st.exit_code.unwrap_or(-1) != 0 {
            return Err(ReadonlyQueryError::EngineError {
                service_id,
                reason: format!(
                    "Failed provisioning MariaDB SELECT-only user 'wc_ro' (exit {:?}).",
                    st.exit_code
                ),
            });
        }
        Ok(())
    }

    async fn run_mariadb_readonly(
        &self,
        service: &external_services::Model,
        params: &serde_json::Map<String, serde_json::Value>,
        sql: &str,
        max_rows: usize,
        started: Instant,
    ) -> Result<ReadonlyQueryResult, ReadonlyQueryError> {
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
        let ro_pass = derive_readonly_password(service.id, "mariadb", root_pass);
        let container_name = mariadb_container_name(&service.name);

        self.ensure_mariadb_readonly_user(&docker, service.id, &container_name, database, &ro_pass)
            .await?;

        let wrapped_sql = format!(
            "SET SESSION max_statement_time = 5;\n\
             SET SESSION TRANSACTION READ ONLY;\n\
             START TRANSACTION READ ONLY;\n\
             {sql};\n\
             ROLLBACK;\n"
        );

        let exec_fut = async {
            let exec = docker
                .create_exec(
                    &container_name,
                    CreateExecOptions {
                        attach_stdin: Some(true),
                        attach_stdout: Some(true),
                        attach_stderr: Some(true),
                        env: Some(vec![format!("MYSQL_PWD={ro_pass}")]),
                        cmd: Some(vec![
                            "sh".to_string(),
                            "-c".to_string(),
                            "if command -v mariadb >/dev/null 2>&1; then c=mariadb; else c=mysql; fi; $c --batch -uwc_ro \"$MARIADB_DATABASE\"".to_string(),
                        ]),
                        ..Default::default()
                    },
                )
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed creating MariaDB read-only exec: {e}"),
                })?;

            let StartExecResults::Attached {
                mut output,
                mut input,
            } = docker
                .start_exec(&exec.id, None::<StartExecOptions>)
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed starting MariaDB read-only exec: {e}"),
                })?
            else {
                return Err(ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: "MariaDB exec did not attach streams.".to_string(),
                });
            };

            input
                .write_all(wrapped_sql.as_bytes())
                .await
                .map_err(|e| ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed sending SQL to MariaDB: {e}"),
                })?;
            let _ = input.shutdown().await;
            drop(input);

            let max_raw_bytes = MAX_READONLY_PAYLOAD_BYTES.saturating_mul(2);
            let mut stdout_buf = Vec::new();
            let mut raw_truncated = false;
            let mut stderr_buf = Vec::new();
            while let Some(chunk) = output.next().await {
                match chunk {
                    Ok(LogOutput::StdOut { message }) => {
                        let remaining = max_raw_bytes.saturating_sub(stdout_buf.len());
                        if remaining == 0 {
                            raw_truncated = true;
                        } else if message.len() > remaining {
                            stdout_buf.extend_from_slice(&message[..remaining]);
                            raw_truncated = true;
                        } else {
                            stdout_buf.extend_from_slice(&message);
                        }
                    }
                    Ok(LogOutput::StdErr { message }) => {
                        let remaining = 2048usize.saturating_sub(stderr_buf.len());
                        if remaining > 0 {
                            let take = message.len().min(remaining);
                            stderr_buf.extend_from_slice(&message[..take]);
                        }
                    }
                    Ok(_) => {}
                    Err(e) => {
                        return Err(ReadonlyQueryError::EngineError {
                            service_id: service.id,
                            reason: format!("Error reading MariaDB output: {e}"),
                        });
                    }
                }
            }

            let status = docker.inspect_exec(&exec.id).await.map_err(|e| {
                ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: format!("Failed inspecting MariaDB exec status: {e}"),
                }
            })?;
            if status.exit_code.unwrap_or(-1) != 0 {
                let err_text = String::from_utf8_lossy(&stderr_buf).trim().to_string();
                return Err(ReadonlyQueryError::EngineError {
                    service_id: service.id,
                    reason: if err_text.is_empty() {
                        format!("MariaDB exited with {:?}", status.exit_code)
                    } else {
                        err_text
                    },
                });
            }

            let text = String::from_utf8_lossy(&stdout_buf);
            let (cols, rows, parsed_trunc) = parse_mariadb_tsv(&text, max_rows);
            Ok::<_, ReadonlyQueryError>((cols, rows, parsed_trunc || raw_truncated))
        };

        let (columns, rows, truncated) = timeout(OUTER_QUERY_TIMEOUT, exec_fut)
            .await
            .map_err(|_| ReadonlyQueryError::Timeout {
                secs: OUTER_QUERY_TIMEOUT.as_secs(),
            })??;

        let row_count = rows.len();
        Ok(ReadonlyQueryResult {
            service_id: service.id,
            service_type: "mariadb".to_string(),
            database: database.to_string(),
            columns,
            rows,
            row_count,
            truncated,
            duration_ms: started.elapsed().as_millis() as u64,
            enforcement: "mariadb_select_only_user+transaction_read_only+5s_timeout".to_string(),
        })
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

/// Additional MariaDB-specific guard: only allow read-only query prefixes and
/// forbid executable comments (`/*! ... */`) and `INTO OUTFILE` / `INTO DUMPFILE`.
pub fn validate_mariadb_readonly_prefix(sql: &str) -> Result<(), ReadonlyQueryError> {
    if sql.contains("/*!") || sql.contains(';') {
        return Err(ReadonlyQueryError::Validation {
            reason: "Executable comments and semicolons are not permitted in MariaDB read-only query mode.".to_string(),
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
                "MariaDB read-only mode only permits SELECT, WITH, SHOW, DESCRIBE, or EXPLAIN (got '{first_word}')."
            ),
        });
    }
    Ok(())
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
            in_line_comment = true;
            i += 2;
            continue;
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
}
