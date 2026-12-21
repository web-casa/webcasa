// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso test database harness and runtime helpers for workspace tests.
//!
//! Every [`TestDatabase`] runs in its own temporary directory backed by embedded
//! Turso (SQLite-compatible), requiring zero external PostgreSQL servers or Docker
//! containers and cleaning up automatically on drop.

use sea_orm::{
    ConnectionTrait, DatabaseBackend, DatabaseConnection, DbErr, QueryResult, Statement,
    TransactionTrait,
};
use sea_orm_migration::MigratorTrait;
use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::sync::Arc;
use std::time::Duration;
use tempfile::TempDir;

/// Errors returned while creating or operating an embedded Turso [`TestDatabase`].
#[derive(Debug, thiserror::Error)]
pub enum TestDatabaseError {
    #[error("failed to create temporary directory for test database: {0}")]
    TempDir(#[from] std::io::Error),
    #[error("test database path is not valid UTF-8")]
    InvalidPath,
    #[error("failed to connect embedded Turso test database at '{path}': {source}")]
    Connect {
        path: String,
        #[source]
        source: Box<dyn std::error::Error + Send + Sync>,
    },
    #[error("failed to run migrations on test database '{path}': {source}")]
    Migrate { path: String, source: DbErr },
    #[error("test database operation '{operation}' failed: {source}")]
    Query {
        operation: &'static str,
        source: DbErr,
    },
}

/// Isolated embedded Turso database instance backed by a temporary directory.
pub struct TestDatabase {
    /// Shared Sea-ORM connection to the isolated Turso database.
    pub db: Arc<DatabaseConnection>,
    /// Connection URI / file path of this isolated test database.
    pub database_url: String,
    _temp_dir: TempDir,
}

impl TestDatabase {
    /// Create a fresh, empty embedded Turso database without running migrations.
    pub async fn new() -> anyhow::Result<Self> {
        let temp_dir = TempDir::new().map_err(TestDatabaseError::TempDir)?;
        let db_file = temp_dir.path().join("webcasa_test.db");
        let path = db_file
            .to_str()
            .ok_or(TestDatabaseError::InvalidPath)?
            .to_string();
        let db = webcasa_database::connect_without_migrations(&path)
            .await
            .map_err(|source| TestDatabaseError::Connect {
                path: path.clone(),
                source: Box::new(source),
            })?;
        Ok(Self {
            db,
            database_url: path,
            _temp_dir: temp_dir,
        })
    }

    /// Create an isolated embedded Turso database (alias for [`Self::new`]).
    pub async fn new_isolated() -> anyhow::Result<Self> {
        Self::new().await
    }

    /// Create an isolated embedded Turso database and run all workspace migrations.
    pub async fn with_migrations() -> anyhow::Result<Self> {
        let instance = Self::new().await?;
        webcasa_migrations::Migrator::up(instance.db.as_ref(), None)
            .await
            .map_err(|source| TestDatabaseError::Migrate {
                path: instance.database_url.clone(),
                source,
            })?;
        Ok(instance)
    }

    /// Borrow the underlying Sea-ORM connection.
    pub fn connection(&self) -> &DatabaseConnection {
        self.db.as_ref()
    }

    /// Clone the shared `Arc<DatabaseConnection>`.
    pub fn connection_arc(&self) -> Arc<DatabaseConnection> {
        Arc::clone(&self.db)
    }

    /// Return the underlying database path/URL.
    pub fn database_url(&self) -> &str {
        &self.database_url
    }

    /// No-op explicit cleanup hook (temporary directory is removed on drop).
    pub async fn cleanup(&self) {}

    /// Delete rows from every user table atomically inside a single transaction,
    /// ordering child tables before referenced parent tables so `ON DELETE RESTRICT`
    /// constraints never fail cleanup, while preserving `seaql_migrations`.
    pub async fn cleanup_all_tables(&self) -> anyhow::Result<()> {
        let txn = self
            .db
            .begin()
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "begin cleanup_all_tables transaction",
                source,
            })?;
        let rows = txn
            .query_all_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT name FROM sqlite_master WHERE type = 'table' \
                 AND name NOT LIKE 'sqlite_%' \
                 AND name NOT LIKE '__turso_internal_%' \
                 AND name != 'seaql_migrations'",
            ))
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "list tables for cleanup",
                source,
            })?;

        let mut tables = Vec::with_capacity(rows.len());
        for row in rows {
            let table: String =
                row.try_get("", "name")
                    .map_err(|source| TestDatabaseError::Query {
                        operation: "decode table name",
                        source,
                    })?;
            tables.push(table);
        }

        let table_set: HashSet<String> = tables.iter().cloned().collect();
        // child -> set of parent tables it references via FK.
        let mut parents_of: HashMap<String, HashSet<String>> = HashMap::new();
        for table in &tables {
            let escaped = table.replace('"', "\"\"");
            let fk_rows = txn
                .query_all_raw(Statement::from_string(
                    DatabaseBackend::Sqlite,
                    format!("PRAGMA foreign_key_list(\"{escaped}\")"),
                ))
                .await
                .unwrap_or_default();
            let mut parents = HashSet::new();
            for fk in fk_rows {
                if let Ok(parent) = fk.try_get::<String>("", "table") {
                    if parent != *table && table_set.contains(&parent) {
                        parents.insert(parent);
                    }
                }
            }
            parents_of.insert(table.clone(), parents);
        }

        // Delete child tables before parent tables (topological order: a table can be
        // cleared once no remaining table references it as a parent).
        let mut remaining: HashSet<String> = table_set;
        let mut ordered = Vec::with_capacity(tables.len());
        while !remaining.is_empty() {
            let mut referenced: HashSet<&str> = HashSet::new();
            for t in &remaining {
                if let Some(parents) = parents_of.get(t) {
                    for p in parents {
                        if remaining.contains(p) {
                            referenced.insert(p.as_str());
                        }
                    }
                }
            }
            let mut leaves: Vec<String> = remaining
                .iter()
                .filter(|t| !referenced.contains(t.as_str()))
                .cloned()
                .collect();
            leaves.sort();
            if leaves.is_empty() {
                // Break any mutual-FK cycle deterministically.
                let mut rest: Vec<String> = remaining.into_iter().collect();
                rest.sort();
                ordered.extend(rest);
                break;
            }
            for leaf in leaves {
                remaining.remove(&leaf);
                ordered.push(leaf);
            }
        }

        for table in ordered {
            let escaped = table.replace('"', "\"\"");
            txn.execute_unprepared(&format!("DELETE FROM \"{escaped}\";"))
                .await
                .map_err(|source| TestDatabaseError::Query {
                    operation: "clear table",
                    source,
                })?;
        }
        txn.commit()
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "commit cleanup_all_tables transaction",
                source,
            })?;
        Ok(())
    }

    /// Execute an unprepared SQL statement and return affected rows.
    pub async fn execute_sql(&self, sql: &str) -> anyhow::Result<u64> {
        let res = self
            .db
            .execute_unprepared(sql)
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "execute_sql",
                source,
            })?;
        Ok(res.rows_affected())
    }

    /// Execute a raw SQL query and return all resulting rows.
    pub async fn query_sql(&self, sql: &str) -> anyhow::Result<Vec<QueryResult>> {
        let rows = self
            .db
            .query_all_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                sql.to_string(),
            ))
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "query_sql",
                source,
            })?;
        Ok(rows)
    }
}

/// Returns `true` only when an explicit external PostgreSQL test database URL is
/// configured via `TEMPS_TEST_DATABASE_URL`, preventing PG-only tests (such as
/// `DROP INDEX CONCURRENTLY` or PL/pgSQL fixtures) from running against Turso.
#[allow(
    clippy::disallowed_methods,
    reason = "test-support: opt-in gate for external PostgreSQL-only tests"
)]
pub fn external_database_configured() -> bool {
    std::env::var_os("TEMPS_TEST_DATABASE_URL")
        .is_some_and(|value| !value.is_empty())
}

/// Probe whether a local Docker daemon is reachable within a short timeout.
pub async fn docker_available() -> bool {
    let Ok(docker) = bollard::Docker::connect_with_local_defaults() else {
        return false;
    };
    matches!(
        tokio::time::timeout(Duration::from_secs(2), docker.ping()).await,
        Ok(Ok(_))
    )
}

/// Return `true` if `message` indicates Docker/container runtime is unavailable.
pub fn is_container_runtime_unavailable(message: &str) -> bool {
    let lower = message.to_ascii_lowercase();
    lower.contains("docker")
        || lower.contains("container runtime")
        || lower.contains("no such file or directory")
        || lower.contains("connection refused")
        || lower.contains("socket")
}

/// Drive a host-claim future concurrently with a console `external_url` update
/// onto `host` so tests exercise the concurrent hostname-reservation invariant.
pub async fn claim_while_console_moves_to<F, T>(
    db: &DatabaseConnection,
    host: &str,
    claim: F,
) -> anyhow::Result<T>
where
    F: Future<Output = T>,
{
    let guard = webcasa_entities::status_page_domains::lock_hostname_claim(db, host).await?;
    let external_url = format!("https://{host}");
    let settings_json = format!(r#"{{"external_url":"{external_url}"}}"#);
    let move_console = async {
        // Give `claim` time to run its initial cached check and block on the
        // hostname-claim lock before the console hostname update commits.
        tokio::time::sleep(Duration::from_millis(10)).await;
        let result = db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "INSERT INTO settings (id, data) VALUES (1, $1) \
                 ON CONFLICT(id) DO UPDATE SET data = $1",
                [settings_json.into()],
            ))
            .await
            .map_err(|source| TestDatabaseError::Query {
                operation: "update console external_url for claim test",
                source,
            });
        drop(guard);
        result
    };
    let (claim_result, move_result) = tokio::join!(claim, move_console);
    move_result?;
    Ok(claim_result)
}

/// Extension trait for tagging `testcontainers` images and container requests
/// with standard Web.Casa test labels for identification and cleanup.
pub trait TestContainerExt<I: testcontainers::Image> {
    fn with_test_labels(self) -> testcontainers::ContainerRequest<I>;
}

impl<I, T> TestContainerExt<I> for T
where
    I: testcontainers::Image,
    T: testcontainers::ImageExt<I>,
{
    fn with_test_labels(self) -> testcontainers::ContainerRequest<I> {
        self.with_label("org.webcasa.test", "true")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn embedded_turso_test_database_runs_migrations_and_cleans_fk_children_before_parents() {
        let test_db = TestDatabase::with_migrations()
            .await
            .expect("embedded Turso TestDatabase with migrations");
        let rows = test_db
            .query_sql("SELECT COUNT(*) AS cnt FROM seaql_migrations")
            .await
            .expect("query migrations");
        let count: i64 = rows[0].try_get("", "cnt").expect("decode count");
        assert!(
            count >= 6,
            "expected at least 6 baseline+v2 migrations, got {count}"
        );

        // Populate parent + child rows with a RESTRICT FK to verify atomic child-first cleanup.
        test_db
            .execute_sql(
                "CREATE TABLE test_fk_parent (id INTEGER PRIMARY KEY); \
                 CREATE TABLE test_fk_child (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES test_fk_parent(id) ON DELETE RESTRICT); \
                 INSERT INTO test_fk_parent (id) VALUES (1); \
                 INSERT INTO test_fk_child (id, parent_id) VALUES (10, 1);",
            )
            .await
            .expect("seed FK parent and child");

        test_db
            .cleanup_all_tables()
            .await
            .expect("cleanup_all_tables must clear child before parent atomically");

        let parent_left: i64 = test_db
            .query_sql("SELECT COUNT(*) AS cnt FROM test_fk_parent")
            .await
            .expect("query parent")[0]
            .try_get("", "cnt")
            .expect("decode parent count");
        let child_left: i64 = test_db
            .query_sql("SELECT COUNT(*) AS cnt FROM test_fk_child")
            .await
            .expect("query child")[0]
            .try_get("", "cnt")
            .expect("decode child count");
        assert_eq!(parent_left, 0);
        assert_eq!(child_left, 0);
    }

    #[test]
    fn external_database_configured_is_false_without_env_var() {
        assert!(!external_database_configured());
    }
}
