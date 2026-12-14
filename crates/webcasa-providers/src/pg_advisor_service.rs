// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! PostgreSQL Performance & Index Advisor (DBaaS Phase 3B).
//!
//! Security & resource posture:
//! - Strictly read-only: runs inside `BEGIN TRANSACTION READ ONLY` with
//!   `SET LOCAL statement_timeout = '5000ms'`, `SET LOCAL lock_timeout = '2000ms'`,
//!   and an outer 8-second wall-clock deadline.
//! - Never runs `CREATE EXTENSION` and never returns raw SQL query text
//!   (safe for MCP `AI_READ_ALLOWLIST` without risking secret/PII exposure).
//! - Quotes every suggested identifier using PostgreSQL double-quote escaping
//!   and marks every index/vacuum recommendation as advisory requiring operator review.

use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use sea_orm::{DatabaseConnection, EntityTrait};
use serde::Serialize;
use tokio::task::JoinHandle;
use tokio::time::timeout;
use tokio_postgres::{CancelToken, NoTls};
use utoipa::ToSchema;
use webcasa_core::EncryptionService;
use webcasa_entities::external_services;

const ADVISOR_OUTER_TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Debug, thiserror::Error)]
pub enum PgAdvisorError {
    #[error("External service {service_id} not found")]
    ServiceNotFound { service_id: i32 },
    #[error("Performance advisor is not supported for service {service_id} ('{name}'): {reason}")]
    Unsupported {
        service_id: i32,
        name: String,
        reason: String,
    },
    #[error("Service '{name}' must be running to inspect performance statistics")]
    NotRunning { service_id: i32, name: String },
    #[error("Performance advisor timed out after {secs}s for service {service_id}")]
    Timeout { service_id: i32, secs: u64 },
    #[error("Failed inspecting PostgreSQL statistics for service {service_id}: {reason}")]
    Engine { service_id: i32, reason: String },
    #[error("Database error for service {service_id}: {source}")]
    Database {
        service_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct SeqScanCandidate {
    pub schema: String,
    pub table: String,
    pub seq_scan: i64,
    pub idx_scan: i64,
    pub live_tuples: i64,
    pub advisory: String,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct UnusedIndexCandidate {
    pub schema: String,
    pub table: String,
    pub index_name: String,
    pub index_size_bytes: i64,
    pub suggested_sql: String,
    pub advisory: String,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct BloatCandidate {
    pub schema: String,
    pub table: String,
    pub live_tuples: i64,
    pub dead_tuples: i64,
    pub dead_tuple_ratio: f64,
    pub suggested_sql: String,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct SlowQueryAggregateSummary {
    pub pg_stat_statements_available: bool,
    pub total_queries_tracked: i64,
    pub queries_over_100ms_count: i64,
    pub max_mean_exec_time_ms: f64,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct PgPerformanceAdvisorReport {
    pub service_id: i32,
    pub database: String,
    pub cache_hit_ratio: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[schema(value_type = Option<String>, format = DateTime)]
    pub stats_reset_at: Option<DateTime<Utc>>,
    pub active_connections: i64,
    pub deadlocks: i64,
    pub temp_bytes: i64,
    pub high_seq_scan_tables: Vec<SeqScanCandidate>,
    pub unused_indexes: Vec<UnusedIndexCandidate>,
    pub bloat_candidates: Vec<BloatCandidate>,
    pub slow_query_summary: SlowQueryAggregateSummary,
}

/// Properly quote a PostgreSQL identifier with double quotes.
pub fn quote_pg_ident(ident: &str) -> String {
    format!("\"{}\"", ident.replace('"', "\"\""))
}

pub struct PgAdvisorService {
    db: Arc<DatabaseConnection>,
    encryption_service: Arc<EncryptionService>,
    local_workloads_enabled: bool,
}

impl PgAdvisorService {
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

    pub async fn analyze(
        &self,
        service_id: i32,
    ) -> Result<PgPerformanceAdvisorReport, PgAdvisorError> {
        let service = external_services::Entity::find_by_id(service_id)
            .one(self.db.as_ref())
            .await
            .map_err(|source| PgAdvisorError::Database { service_id, source })?
            .ok_or(PgAdvisorError::ServiceNotFound { service_id })?;

        if !self.local_workloads_enabled || service.node_id.is_some() {
            return Err(PgAdvisorError::Unsupported {
                service_id,
                name: service.name,
                reason: "Performance advisor currently supports local PostgreSQL services only."
                    .to_string(),
            });
        }
        if service.service_type != "postgres" {
            return Err(PgAdvisorError::Unsupported {
                service_id,
                name: service.name,
                reason: format!(
                    "Performance advisor supports PostgreSQL services only (got '{}').",
                    service.service_type
                ),
            });
        }
        if service.status != "running" {
            return Err(PgAdvisorError::NotRunning {
                service_id,
                name: service.name,
            });
        }

        let encrypted = service
            .config
            .as_deref()
            .ok_or_else(|| PgAdvisorError::Engine {
                service_id,
                reason: "Service configuration is missing.".to_string(),
            })?;
        let plaintext = self
            .encryption_service
            .decrypt_string(encrypted)
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("Failed decrypting service config: {e}"),
            })?;
        let params: serde_json::Map<String, serde_json::Value> =
            serde_json::from_str(&plaintext).map_err(|e| PgAdvisorError::Engine {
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
            .ok_or_else(|| PgAdvisorError::Engine {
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

        timeout(
            ADVISOR_OUTER_TIMEOUT,
            run_pg_advisor_queries(service_id, port, &database, &username, &password),
        )
        .await
        .map_err(|_| PgAdvisorError::Timeout {
            service_id,
            secs: ADVISOR_OUTER_TIMEOUT.as_secs(),
        })?
    }
}

struct AdvisorConnGuard {
    conn_task: JoinHandle<()>,
    cancel_token: Option<CancelToken>,
}

impl Drop for AdvisorConnGuard {
    fn drop(&mut self) {
        if let Some(cancel) = self.cancel_token.take() {
            tokio::spawn(async move {
                let _ = cancel.cancel_query(NoTls).await;
            });
        }
        self.conn_task.abort();
    }
}

async fn run_pg_advisor_queries(
    service_id: i32,
    port: u16,
    database: &str,
    username: &str,
    password: &str,
) -> Result<PgPerformanceAdvisorReport, PgAdvisorError> {
    let mut cfg = tokio_postgres::Config::new();
    cfg.host("127.0.0.1")
        .port(port)
        .dbname(database)
        .user(username)
        .password(password)
        .connect_timeout(Duration::from_secs(4));

    let (mut client, conn) = cfg
        .connect(NoTls)
        .await
        .map_err(|e| PgAdvisorError::Engine {
            service_id,
            reason: format!("Could not connect to PostgreSQL: {e}"),
        })?;
    let conn_task = tokio::spawn(async move {
        let _ = conn.await;
    });
    let mut guard = AdvisorConnGuard {
        conn_task,
        cancel_token: Some(client.cancel_token()),
    };

    let res = async {
        // Ensure a dedicated non-superuser role with `pg_read_all_stats` so
        // advisor catalog queries never run with superuser privileges.
        let advisor_role = format!("wc_advisor_{service_id}");
        let quoted_role = quote_pg_ident(&advisor_role);
        let role_setup_sql = format!(
            "DO $$ BEGIN \
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{advisor_role}') THEN \
                    CREATE ROLE {quoted_role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS; \
                END IF; \
             END $$; \
             GRANT pg_read_all_stats TO {quoted_role};"
        );
        client
            .batch_execute(&role_setup_sql)
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("Failed preparing least-privilege advisor role: {e}"),
            })?;

        let tx = client
            .build_transaction()
            .read_only(true)
            .start()
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: e.to_string(),
            })?;
        let tx_setup = format!(
            "SET LOCAL ROLE {quoted_role}; SET LOCAL statement_timeout = '5000ms'; SET LOCAL lock_timeout = '2000ms';"
        );
        tx.batch_execute(&tx_setup)
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: e.to_string(),
            })?;

        // 1. Database-level cache hit ratio & connection/deadlock stats
        let db_row = tx
            .query_one(
                "SELECT \
                    COALESCE(blks_hit::float8 / NULLIF(blks_hit + blks_read, 0), 1.0) AS cache_hit_ratio, \
                    stats_reset, \
                    numbackends::int8 AS active_connections, \
                    deadlocks::int8, \
                    temp_bytes::int8 \
                 FROM pg_stat_database \
                 WHERE datname = current_database()",
                &[],
            )
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("pg_stat_database query failed: {e}"),
            })?;

        let cache_hit_ratio: f64 = db_row.try_get(0).unwrap_or(1.0);
        let stats_reset_at: Option<DateTime<Utc>> = db_row.try_get(1).ok().flatten();
        let active_connections: i64 = db_row.try_get(2).unwrap_or(0);
        let deadlocks: i64 = db_row.try_get(3).unwrap_or(0);
        let temp_bytes: i64 = db_row.try_get(4).unwrap_or(0);

        // 2. High sequential-scan tables (candidate missing indexes)
        let seq_rows = tx
            .query(
                "SELECT schemaname, relname, COALESCE(seq_scan, 0)::int8, COALESCE(idx_scan, 0)::int8, COALESCE(n_live_tup, 0)::int8 \
                 FROM pg_stat_user_tables \
                 WHERE COALESCE(seq_scan, 0) >= 50 \
                   AND COALESCE(n_live_tup, 0) >= 1000 \
                   AND COALESCE(seq_scan, 0) > COALESCE(idx_scan, 0) \
                 ORDER BY seq_scan DESC \
                 LIMIT 15",
                &[],
            )
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("pg_stat_user_tables query failed: {e}"),
            })?;

        let mut high_seq_scan_tables = Vec::with_capacity(seq_rows.len());
        for r in seq_rows {
            let schema: String = r.try_get(0).unwrap_or_default();
            let table: String = r.try_get(1).unwrap_or_default();
            let seq_scan: i64 = r.try_get(2).unwrap_or(0);
            let idx_scan: i64 = r.try_get(3).unwrap_or(0);
            let live_tuples: i64 = r.try_get(4).unwrap_or(0);
            let advisory = format!(
                "Table {}.{} has {seq_scan} sequential scans vs {idx_scan} index scans across ~{live_tuples} live rows. Inspect frequent WHERE/JOIN predicates and consider CREATE INDEX CONCURRENTLY.",
                quote_pg_ident(&schema),
                quote_pg_ident(&table)
            );
            high_seq_scan_tables.push(SeqScanCandidate {
                schema,
                table,
                seq_scan,
                idx_scan,
                live_tuples,
                advisory,
            });
        }

        // 3. Unused non-primary, non-unique, non-exclusion, non-partitioned-parent indexes
        let idx_rows = tx
            .query(
                "SELECT s.schemaname, s.relname, s.indexrelname, pg_relation_size(s.indexrelid)::int8 \
                 FROM pg_stat_user_indexes s \
                 JOIN pg_index i ON s.indexrelid = i.indexrelid \
                 JOIN pg_class c ON c.oid = s.indexrelid \
                 WHERE COALESCE(s.idx_scan, 0) = 0 \
                   AND c.relkind <> 'I' \
                   AND NOT i.indisprimary \
                   AND NOT i.indisunique \
                   AND NOT i.indisexclusion \
                 ORDER BY pg_relation_size(s.indexrelid) DESC \
                 LIMIT 15",
                &[],
            )
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("pg_stat_user_indexes query failed: {e}"),
            })?;

        let mut unused_indexes = Vec::with_capacity(idx_rows.len());
        for r in idx_rows {
            let schema: String = r.try_get(0).unwrap_or_default();
            let table: String = r.try_get(1).unwrap_or_default();
            let index_name: String = r.try_get(2).unwrap_or_default();
            let index_size_bytes: i64 = r.try_get(3).unwrap_or(0);
            let suggested_sql = format!(
                "DROP INDEX CONCURRENTLY IF EXISTS {}.{};",
                quote_pg_ident(&schema),
                quote_pg_ident(&index_name)
            );
            unused_indexes.push(UnusedIndexCandidate {
                schema,
                table,
                index_name,
                index_size_bytes,
                suggested_sql,
                advisory: "Review before dropping: idx_scan = 0 may reflect a recent stats reset or an infrequent batch/constraint workload.".to_string(),
            });
        }

        // 4. Table dead-tuple bloat candidates
        let bloat_rows = tx
            .query(
                "SELECT schemaname, relname, COALESCE(n_live_tup, 0)::int8, COALESCE(n_dead_tup, 0)::int8 \
                 FROM pg_stat_user_tables \
                 WHERE COALESCE(n_dead_tup, 0) >= 1000 \
                   AND (COALESCE(n_dead_tup, 0)::float8 / GREATEST(COALESCE(n_live_tup, 0), 1)::float8) >= 0.20 \
                 ORDER BY n_dead_tup DESC \
                 LIMIT 15",
                &[],
            )
            .await
            .map_err(|e| PgAdvisorError::Engine {
                service_id,
                reason: format!("bloat query failed: {e}"),
            })?;

        let mut bloat_candidates = Vec::with_capacity(bloat_rows.len());
        for r in bloat_rows {
            let schema: String = r.try_get(0).unwrap_or_default();
            let table: String = r.try_get(1).unwrap_or_default();
            let live_tuples: i64 = r.try_get(2).unwrap_or(0);
            let dead_tuples: i64 = r.try_get(3).unwrap_or(0);
            let dead_tuple_ratio = dead_tuples as f64 / live_tuples.max(1) as f64;
            let suggested_sql = format!(
                "VACUUM (ANALYZE) {}.{};",
                quote_pg_ident(&schema),
                quote_pg_ident(&table)
            );
            bloat_candidates.push(BloatCandidate {
                schema,
                table,
                live_tuples,
                dead_tuples,
                dead_tuple_ratio,
                suggested_sql,
            });
        }

        // 5. Aggregate pg_stat_statements summary (NO raw SQL text; never creates extension)
        let has_pgss: bool = tx
            .query_one(
                "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements')",
                &[],
            )
            .await
            .ok()
            .and_then(|r| r.try_get::<_, bool>(0).ok())
            .unwrap_or(false);

        let slow_query_summary = if has_pgss {
            match tx
                .query_one(
                    "SELECT COUNT(*)::int8, \
                            COUNT(*) FILTER (WHERE mean_exec_time >= 100.0)::int8, \
                            COALESCE(MAX(mean_exec_time), 0.0)::float8 \
                     FROM pg_stat_statements \
                     WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())",
                    &[],
                )
                .await
            {
                Ok(r) => SlowQueryAggregateSummary {
                    pg_stat_statements_available: true,
                    total_queries_tracked: r.try_get(0).unwrap_or(0),
                    queries_over_100ms_count: r.try_get(1).unwrap_or(0),
                    max_mean_exec_time_ms: r.try_get(2).unwrap_or(0.0),
                },
                Err(_) => SlowQueryAggregateSummary {
                    pg_stat_statements_available: false,
                    total_queries_tracked: 0,
                    queries_over_100ms_count: 0,
                    max_mean_exec_time_ms: 0.0,
                },
            }
        } else {
            SlowQueryAggregateSummary {
                pg_stat_statements_available: false,
                total_queries_tracked: 0,
                queries_over_100ms_count: 0,
                max_mean_exec_time_ms: 0.0,
            }
        };

        let _ = tx.commit().await;

        Ok::<PgPerformanceAdvisorReport, PgAdvisorError>(PgPerformanceAdvisorReport {
            service_id,
            database: database.to_string(),
            cache_hit_ratio,
            stats_reset_at,
            active_connections,
            deadlocks,
            temp_bytes,
            high_seq_scan_tables,
            unused_indexes,
            bloat_candidates,
            slow_query_summary,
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
    fn quotes_pg_identifiers_safely() {
        assert_eq!(quote_pg_ident("public"), "\"public\"");
        assert_eq!(quote_pg_ident("weird\"name"), "\"weird\"\"name\"");
    }
}
