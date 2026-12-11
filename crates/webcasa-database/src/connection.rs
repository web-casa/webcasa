// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso database connection management.
//!
//! Web.Casa 2.0 stores its entire control-plane state in a single embedded pure-Rust
//! Turso Database file (`<data_dir>/data/webcasa.db`) with WAL mode, `foreign_keys = ON`,
//! `busy_timeout = 0` + application-level write serialization, bounded WAL checkpoints,
//! and graceful 0-byte WAL truncation on shutdown.

use sea_orm::{ConnectOptions, Database, DatabaseConnection};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use webcasa_core::{ServiceError, ServiceResult};
use tokio::time::timeout;

pub type DbConnection = DatabaseConnection;

/// Default filename for the embedded Turso control-plane database inside `<data_dir>/data/`.
pub const DEFAULT_DATABASE_FILENAME: &str = "webcasa.db";
/// Legacy database filename preserved as a transparent fallback when upgrading an older data dir.
pub const LEGACY_DATABASE_FILENAME: &str = "temps.db";

/// Statements slower than this are logged at WARN.
const SLOW_STATEMENT_THRESHOLD: Duration = Duration::from_secs(1);

/// Default timeout for opening the embedded Turso database file.
const CONNECTION_TIMEOUT: Duration = Duration::from_secs(30);

/// Default startup wait budget (retained for CLI flag compatibility).
pub const DEFAULT_DATABASE_STARTUP_WAIT: Duration = Duration::from_secs(30);

/// Delay before the second startup attempt; doubled after every failure.
const STARTUP_RETRY_INITIAL_DELAY: Duration = Duration::from_secs(1);

/// Ceiling for the delay between two startup attempts.
const STARTUP_RETRY_MAX_DELAY: Duration = Duration::from_secs(30);

/// Default upper bound of the pool settings (retained for CLI/config compatibility).
pub const DEFAULT_MAX_CONNECTIONS: u32 = 30;

/// Default lower bound of the pool settings (retained for CLI/config compatibility).
pub const DEFAULT_MIN_CONNECTIONS: u32 = 5;

const DEFAULT_ACQUIRE_TIMEOUT_SECS: u64 = 30;
const DEFAULT_IDLE_TIMEOUT_SECS: u64 = 600;

/// Return the default embedded Turso database path (`<data_dir>/data/webcasa.db`),
/// falling back to legacy `<data_dir>/data/temps.db` when only the legacy file exists.
pub fn default_database_path(data_dir: &Path) -> PathBuf {
    let dir = data_dir.join("data");
    let primary = dir.join(DEFAULT_DATABASE_FILENAME);
    let legacy = dir.join(LEGACY_DATABASE_FILENAME);
    if !primary.exists() && legacy.exists() {
        return legacy;
    }
    primary
}

/// Return the default embedded Turso connection URL (`turso://<data_dir>/data/webcasa.db`).
pub fn default_database_url(data_dir: &Path) -> String {
    format!("turso://{}", default_database_path(data_dir).display())
}

/// Normalize a local Turso / SQLite URL or filesystem path into a canonical `turso://...` URL.
///
/// Rejects legacy PostgreSQL URLs with an actionable message pointing operators to
/// embedded Turso (`turso://<path>` or a plain filesystem path).
pub fn normalize_turso_url(database_url: &str) -> Result<String, String> {
    let trimmed = database_url.trim();
    if trimmed.is_empty() {
        return Err("Database URL must not be empty".to_string());
    }
    if trimmed.starts_with("postgres://") || trimmed.starts_with("postgresql://") {
        return Err(
            "Web.Casa 2.0 uses embedded Turso Database for its control plane and no longer accepts \
             postgres:// URLs. Omit --database-url to use <data_dir>/data/webcasa.db automatically, \
             or pass turso:///path/to/webcasa.db"
                .to_string(),
        );
    }
    if trimmed == ":memory:" {
        return Ok("turso::memory:".to_string());
    }
    if trimmed.starts_with("turso://")
        || trimmed.starts_with("turso:")
        || trimmed.starts_with("sqlite://")
        || trimmed.starts_with("sqlite:")
    {
        return Ok(trimmed.to_string());
    }
    if let Some(path) = trimmed.strip_prefix("file://") {
        return Ok(format!("turso://{path}"));
    }
    Ok(format!("turso://{trimmed}"))
}

/// Sea-ORM connect options carrying Web.Casa's SQL logging policy.
pub fn connect_options(database_url: impl Into<String>) -> ConnectOptions {
    let raw = database_url.into();
    let normalized = normalize_turso_url(&raw).unwrap_or(raw);
    let mut opt = ConnectOptions::new(normalized);
    opt.sqlx_logging(true)
        .sqlx_logging_level(log::LevelFilter::Trace)
        .sqlx_slow_statements_logging_settings(log::LevelFilter::Warn, SLOW_STATEMENT_THRESHOLD);
    opt
}

/// Why one attempt to open the database at startup failed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StartupAttemptFailure {
    /// Transient I/O or lock error worth retrying.
    Transient(String),
    /// Permanent configuration/path error that retrying cannot fix.
    Permanent(String),
}

fn startup_retry_delay(failed_attempts: u32) -> Duration {
    let exponent = failed_attempts.saturating_sub(1).min(16);
    STARTUP_RETRY_INITIAL_DELAY
        .saturating_mul(1u32 << exponent)
        .min(STARTUP_RETRY_MAX_DELAY)
}

/// Run `attempt` until it succeeds, fails permanently, or `max_wait` elapses.
pub async fn retry_database_startup<T, F, Fut>(
    target: &str,
    max_wait: Duration,
    mut attempt: F,
) -> ServiceResult<T>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = Result<T, StartupAttemptFailure>>,
{
    let started = tokio::time::Instant::now();
    let give_up = |attempts: u32, reason: &str| {
        ServiceError::Database(format!(
            "Embedded Turso database at {target} could not be opened after waiting {}s \
             ({attempts} attempt(s)); last error: {reason}",
            started.elapsed().as_secs()
        ))
    };
    let mut failed_attempts: u32 = 0;
    loop {
        let outcome = if max_wait.is_zero() {
            attempt().await
        } else {
            let remaining = max_wait.saturating_sub(started.elapsed());
            match tokio::time::timeout(remaining, attempt()).await {
                Ok(outcome) => outcome,
                Err(_) => Err(StartupAttemptFailure::Transient(format!(
                    "the attempt did not finish within the {}s left of the startup wait",
                    remaining.as_secs()
                ))),
            }
        };
        let reason = match outcome {
            Ok(value) => {
                if failed_attempts > 0 {
                    tracing::info!(
                        target_database = %target,
                        attempts = failed_attempts + 1,
                        waited_secs = started.elapsed().as_secs(),
                        "Embedded Turso database opened after retrying"
                    );
                }
                return Ok(value);
            }
            Err(StartupAttemptFailure::Permanent(reason)) => {
                return Err(ServiceError::Database(format!(
                    "Cannot use the embedded Turso database at {target}: {reason}"
                )));
            }
            Err(StartupAttemptFailure::Transient(reason)) => reason,
        };
        failed_attempts += 1;
        let elapsed = started.elapsed();
        let remaining = max_wait.saturating_sub(elapsed);
        if remaining.is_zero() {
            return Err(give_up(failed_attempts, &reason));
        }
        let delay = startup_retry_delay(failed_attempts);
        if delay >= remaining {
            tokio::time::sleep(remaining).await;
            return Err(give_up(failed_attempts, &reason));
        }
        tracing::warn!(
            target_database = %target,
            attempt = failed_attempts,
            waited_secs = elapsed.as_secs(),
            max_wait_secs = max_wait.as_secs(),
            retry_in_ms = delay.as_millis() as u64,
            reason = %reason,
            "Embedded Turso database not ready yet at startup; retrying"
        );
        tokio::time::sleep(delay).await;
    }
}

/// Pool sizing metadata retained for compatibility with CLI/config callers.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PoolSettings {
    pub max_connections: u32,
    pub min_connections: u32,
    pub acquire_timeout_secs: u64,
    pub idle_timeout_secs: u64,
}

impl PoolSettings {
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Self {
        fn parsed<T: std::str::FromStr>(
            lookup: &impl Fn(&str) -> Option<String>,
            name: &str,
        ) -> Option<T> {
            lookup(name).and_then(|value| value.trim().parse::<T>().ok())
        }
        let max_connections = parsed::<u32>(&lookup, "TEMPS_DB_MAX_CONNECTIONS")
            .filter(|max| *max > 0)
            .unwrap_or(DEFAULT_MAX_CONNECTIONS);
        let min_connections = parsed::<u32>(&lookup, "TEMPS_DB_MIN_CONNECTIONS")
            .unwrap_or(DEFAULT_MIN_CONNECTIONS)
            .min(max_connections);
        Self {
            max_connections,
            min_connections,
            acquire_timeout_secs: parsed(&lookup, "TEMPS_DB_ACQUIRE_TIMEOUT")
                .unwrap_or(DEFAULT_ACQUIRE_TIMEOUT_SECS),
            idle_timeout_secs: parsed(&lookup, "TEMPS_DB_IDLE_TIMEOUT")
                .unwrap_or(DEFAULT_IDLE_TIMEOUT_SECS),
        }
    }
}

/// Verify that the embedded Turso database URL is valid and can be opened cleanly.
pub async fn wait_for_database(database_url: &str, max_wait: Duration) -> ServiceResult<()> {
    let normalized = normalize_turso_url(database_url)
        .map_err(|e| ServiceError::Database(format!("Invalid database URL: {e}")))?;
    retry_database_startup(&normalized, max_wait, || async {
        let db = match timeout(CONNECTION_TIMEOUT, Database::connect(connect_options(&normalized)))
            .await
        {
            Ok(Ok(db)) => db,
            Ok(Err(err)) => return Err(StartupAttemptFailure::Permanent(err.to_string())),
            Err(_) => {
                return Err(StartupAttemptFailure::Transient(format!(
                    "opening embedded Turso database timed out after {} seconds",
                    CONNECTION_TIMEOUT.as_secs()
                )))
            }
        };
        let _ = db.close().await;
        Ok(())
    })
    .await
}

/// Open the embedded Turso database connection without running migrations.
pub async fn connect_pooled(database_url: &str) -> ServiceResult<DbConnection> {
    let normalized = normalize_turso_url(database_url)
        .map_err(|e| ServiceError::Database(format!("Invalid database URL: {e}")))?;
    let opt = connect_options(&normalized);

    match timeout(CONNECTION_TIMEOUT, Database::connect(opt)).await {
        Ok(Ok(db)) => {
            tracing::info!(database_url = %normalized, "Connected to embedded Turso database");
            Ok(db)
        }
        Ok(Err(e)) => Err(ServiceError::Database(format!(
            "Failed to open embedded Turso database at {normalized}: {e}"
        ))),
        Err(_) => Err(ServiceError::Database(format!(
            "Opening embedded Turso database at {normalized} timed out after {} seconds",
            CONNECTION_TIMEOUT.as_secs()
        ))),
    }
}

/// Open the embedded Turso database connection wrapped in `Arc` without running migrations.
pub async fn connect_without_migrations(database_url: &str) -> ServiceResult<Arc<DbConnection>> {
    let db = connect_pooled(database_url).await?;
    Ok(Arc::new(db))
}

/// Connect for standalone `temps migrate` (single embedded Turso handle + current process PID).
pub async fn connect_for_migrate(database_url: &str) -> ServiceResult<(Arc<DbConnection>, i32)> {
    let db = connect_without_migrations(database_url).await?;
    let pid = std::process::id() as i32;
    Ok((db, pid))
}

/// Cancellation hook retained for CLI compatibility.
/// In embedded Turso, migrations run inside the CLI process itself and roll back automatically
/// when the transaction drops.
pub async fn cancel_migration_backend(_database_url: &str, _pid: i32) -> ServiceResult<()> {
    Ok(())
}

/// Expose the underlying native `Arc<turso::Database>` for direct Vector / CDC / custom queries.
pub fn raw_turso_database(db: &DatabaseConnection) -> Option<Arc<turso::Database>> {
    db.as_turso_connection().map(|conn| conn.raw_database())
}

/// Trigger an explicit `PRAGMA wal_checkpoint(TRUNCATE)` via the Sea-ORM Turso driver's WalGate.
pub async fn checkpoint_wal(db: &DatabaseConnection) -> ServiceResult<()> {
    if let Some(conn) = db.as_turso_connection() {
        conn.checkpoint_truncate()
            .await
            .map_err(|e| ServiceError::Database(format!("Turso WAL checkpoint failed: {e}")))?;
    }
    Ok(())
}

/// Gracefully close the embedded Turso database and truncate `-wal` to 0 bytes.
/// Must be called during `SIGTERM` / `SIGINT` shutdown so no uncheckpointed WAL frames remain.
pub async fn shutdown_database(db: &DatabaseConnection) -> ServiceResult<()> {
    db.close_by_ref()
        .await
        .map_err(|e| ServiceError::Database(format!("Failed to shut down Turso database: {e}")))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};
    use tempfile::TempDir;

    #[test]
    fn normalizes_paths_and_rejects_postgres_urls() {
        assert_eq!(
            normalize_turso_url("/var/lib/webcasa/data/webcasa.db").expect("path"),
            "turso:///var/lib/webcasa/data/webcasa.db"
        );
        assert_eq!(
            normalize_turso_url("turso:///tmp/test.db").expect("turso"),
            "turso:///tmp/test.db"
        );
        assert_eq!(
            normalize_turso_url(":memory:").expect("memory"),
            "turso::memory:"
        );
        let err = normalize_turso_url("postgres://user:pass@localhost:5432/temps")
            .expect_err("postgres url must be rejected");
        assert!(err.contains("Turso"), "{err}");
    }

    #[test]
    fn startup_retry_backs_off_exponentially_up_to_a_ceiling() {
        let delays: Vec<u64> = (1..=8)
            .map(|attempt| startup_retry_delay(attempt).as_secs())
            .collect();
        assert_eq!(delays, vec![1, 2, 4, 8, 16, 30, 30, 30]);
        assert_eq!(startup_retry_delay(u32::MAX), STARTUP_RETRY_MAX_DELAY);
    }

    #[tokio::test(start_paused = true)]
    async fn startup_wait_retries_transient_failures_until_the_database_answers() {
        let attempts = AtomicU32::new(0);
        let result = retry_database_startup("webcasa.db", Duration::from_secs(60), || {
            let attempt = attempts.fetch_add(1, Ordering::SeqCst) + 1;
            async move {
                if attempt < 3 {
                    Err(StartupAttemptFailure::Transient("busy".to_string()))
                } else {
                    Ok(attempt)
                }
            }
        })
        .await;
        assert_eq!(result.expect("succeeds on 3rd attempt"), 3);
        assert_eq!(attempts.load(Ordering::SeqCst), 3);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn embedded_turso_opens_writes_and_truncates_wal_on_shutdown() {
        use sea_orm::{ConnectionTrait, DbBackend, Statement};

        let dir = TempDir::new().expect("tempdir");
        let db_path = default_database_path(dir.path());
        let url = default_database_url(dir.path());

        let db = connect_pooled(&url).await.expect("connect turso");
        assert!(raw_turso_database(&db).is_some());

        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "CREATE TABLE smoke (id INTEGER PRIMARY KEY, name TEXT NOT NULL)".to_string(),
        ))
        .await
        .expect("create table");
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO smoke (id, name) VALUES ($1, $2)",
            [1i64.into(), "webcasa".into()],
        ))
        .await
        .expect("insert with $1/$2 normalization");

        let row = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT name FROM smoke WHERE id = $1",
                [1i64.into()],
            ))
            .await
            .expect("query")
            .expect("row");
        assert_eq!(row.try_get::<String>("", "name").expect("name"), "webcasa");

        shutdown_database(&db).await.expect("graceful shutdown");

        let wal_path = PathBuf::from(format!("{}-wal", db_path.display()));
        if wal_path.exists() {
            let wal_len = std::fs::metadata(&wal_path).expect("wal meta").len();
            assert_eq!(wal_len, 0, "WAL must be truncated to 0 bytes on shutdown");
        }
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn turso_enforces_foreign_keys_pragma_and_tx_auto_checkpoint() {
        use sea_orm::{ConnectionTrait, DbBackend, Statement, TransactionTrait};

        let dir = TempDir::new().expect("tempdir");
        let db_path = default_database_path(dir.path());
        let url = default_database_url(dir.path());
        let db = connect_pooled(&url).await.expect("connect turso");

        // PRAGMA foreign_keys must be enabled on every operational connection.
        let fk_row = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "PRAGMA foreign_keys".to_string(),
            ))
            .await
            .expect("query PRAGMA foreign_keys")
            .expect("pragma row");
        assert_eq!(
            fk_row.try_get_by_index::<i64>(0).expect("fk value"),
            1,
            "PRAGMA foreign_keys must be ON for every Turso connection"
        );

        db.execute_unprepared(
            "CREATE TABLE fk_parent (id INTEGER PRIMARY KEY); \
             CREATE TABLE fk_child ( \
                 id INTEGER PRIMARY KEY, \
                 parent_id INTEGER NOT NULL REFERENCES fk_parent(id) ON DELETE CASCADE, \
                 payload TEXT NOT NULL \
             );",
        )
        .await
        .expect("create fk tables");

        // Orphan child insert must be rejected when foreign_keys = ON.
        let orphan_err = db
            .execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                "INSERT INTO fk_child (id, parent_id, payload) VALUES (1, 999, 'bad')".to_string(),
            ))
            .await;
        assert!(
            orphan_err.is_err(),
            "foreign key constraint must reject orphan child insert"
        );

        // Explicit begin/commit transactions must enforce FKs, never deadlock on
        // commit() -> maybe_auto_checkpoint(), and cascade deletes properly.
        let tx = db.begin().await.expect("begin tx");
        tx.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "INSERT INTO fk_parent (id) VALUES (1)".to_string(),
        ))
        .await
        .expect("insert parent in tx");
        let large_payload = "x".repeat(4096);
        for i in 1..=10 {
            tx.execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO fk_child (id, parent_id, payload) VALUES (?1, 1, ?2)",
                [i.into(), large_payload.clone().into()],
            ))
            .await
            .expect("insert child in tx");
        }
        tx.commit()
            .await
            .expect("explicit tx commit succeeds without WalGate deadlock");

        // Deleting parent must cascade to children.
        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "DELETE FROM fk_parent WHERE id = 1".to_string(),
        ))
        .await
        .expect("delete parent");
        let remaining: i64 = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM fk_child".to_string(),
            ))
            .await
            .expect("count children")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(remaining, 0, "ON DELETE CASCADE must remove child rows");

        shutdown_database(&db).await.expect("shutdown");
        let wal_path = PathBuf::from(format!("{}-wal", db_path.display()));
        if wal_path.exists() {
            assert_eq!(std::fs::metadata(&wal_path).expect("wal meta").len(), 0);
        }
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn turso_supports_f32_blob_vector32_and_vector_distance_cos() {
        use sea_orm::{ConnectionTrait, DbBackend, Statement};

        let dir = TempDir::new().expect("tempdir");
        let url = default_database_url(dir.path());
        let db = connect_pooled(&url).await.expect("connect turso");

        db.execute_unprepared(
            "CREATE TABLE vec_probe (
                id INTEGER PRIMARY KEY,
                label TEXT NOT NULL,
                embedding F32_BLOB(4)
            )",
        )
        .await
        .expect("create F32_BLOB table");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO vec_probe (id, label, embedding) VALUES (?1, ?2, vector32(?3))",
            [1i64.into(), "exact".into(), "[1.0, 0.0, 0.0, 0.0]".into()],
        ))
        .await
        .expect("insert exact vector");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO vec_probe (id, label, embedding) VALUES (?1, ?2, vector32(?3))",
            [2i64.into(), "orthogonal".into(), "[0.0, 1.0, 0.0, 0.0]".into()],
        ))
        .await
        .expect("insert orthogonal vector");

        let rows = db
            .query_all_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT label, vector_distance_cos(embedding, vector32(?1)) AS dist \
                 FROM vec_probe \
                 ORDER BY dist ASC",
                ["[1.0, 0.0, 0.0, 0.0]".into()],
            ))
            .await
            .expect("query vector_distance_cos");

        assert_eq!(rows.len(), 2);
        let first_label: String = rows[0].try_get("", "label").expect("label 0");
        let first_dist: f64 = rows[0].try_get("", "dist").expect("dist 0");
        let second_label: String = rows[1].try_get("", "label").expect("label 1");
        let second_dist: f64 = rows[1].try_get("", "dist").expect("dist 1");
        assert_eq!(first_label, "exact");
        assert!(first_dist.abs() < 1e-5, "expected ~0.0, got {first_dist}");
        assert_eq!(second_label, "orthogonal");
        assert!((second_dist - 1.0).abs() < 1e-5, "expected ~1.0, got {second_dist}");

        shutdown_database(&db).await.expect("shutdown");
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn dropped_nested_transaction_rolls_back_savepoint_and_outer_commit_persists() {
        use sea_orm::{ConnectionTrait, DbBackend, Statement, TransactionTrait};

        let dir = TempDir::new().expect("tempdir");
        let url = default_database_url(dir.path());
        let db = connect_pooled(&url).await.expect("connect turso");

        db.execute_unprepared("CREATE TABLE tx_nest (id INTEGER PRIMARY KEY, val TEXT NOT NULL)")
            .await
            .expect("create table");

        let outer = db.begin().await.expect("begin outer");
        outer
            .execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                "INSERT INTO tx_nest (id, val) VALUES (1, 'outer')".to_string(),
            ))
            .await
            .expect("insert outer");

        {
            let inner = outer.begin().await.expect("begin inner");
            inner
                .execute_raw(Statement::from_string(
                    DbBackend::Sqlite,
                    "INSERT INTO tx_nest (id, val) VALUES (2, 'dropped-inner')".to_string(),
                ))
                .await
                .expect("insert inner");
            // Drop `inner` without committing or rolling back.
        }

        // Outer commit must flush the dropped savepoint rollback AND commit the outer transaction.
        outer.commit().await.expect("commit outer");

        let rows = db
            .query_all_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT id, val FROM tx_nest ORDER BY id".to_string(),
            ))
            .await
            .expect("select after outer commit");
        assert_eq!(rows.len(), 1, "only outer row must persist after inner drop");
        assert_eq!(rows[0].try_get::<i64>("", "id").expect("id"), 1);
        assert_eq!(rows[0].try_get::<String>("", "val").expect("val"), "outer");

        // Verify non-integer float is rejected rather than silently truncated.
        let float_row = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT 1.9 AS v".to_string(),
            ))
            .await
            .expect("select 1.9")
            .expect("row");
        assert!(
            float_row.try_get::<i64>("", "v").is_err(),
            "fractional REAL must not be silently truncated to i64"
        );

        shutdown_database(&db).await.expect("shutdown");
    }
}
