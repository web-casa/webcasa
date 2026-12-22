// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Hourly batched retention cleanup for `proxy_logs` on embedded Turso/SQLite.
//!
//! PostgreSQL/TimescaleDB deployments enforce `observability_retention.proxy_logs_days`
//! with TimescaleDB retention policies; embedded Turso/SQLite has no automatic
//! chunk drop, so this worker deletes expired rows in small, yielding transactions
//! to keep single-process write latency bounded on 1 vCPU / 2 GB hosts.

use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use sea_orm::{ConnectionTrait, DatabaseBackend, DbErr, Statement, TransactionTrait};
use tracing::{debug, info, warn};
use webcasa_config::ConfigService;
use webcasa_core::ObservabilityRetentionSettings;
use webcasa_database::DbConnection;

/// Default interval between retention pruning passes (1 hour).
pub const DEFAULT_RETENTION_INTERVAL: Duration = Duration::from_secs(3600);

/// Default startup delay before the first pruning pass so boot is unaffected.
pub const DEFAULT_INITIAL_DELAY: Duration = Duration::from_secs(60);

/// Default number of rows deleted per short transaction.
pub const DEFAULT_BATCH_SIZE: u64 = 2_000;

/// Default maximum number of batches per tick (200,000 rows/hour cap).
pub const DEFAULT_MAX_BATCHES_PER_TICK: usize = 100;

/// Yield between full delete batches so live proxy writes are not starved.
const BATCH_YIELD_INTERVAL: Duration = Duration::from_millis(50);

/// Upper bound on a single pruning pass.
const PRUNE_TIMEOUT: Duration = Duration::from_secs(300);

/// Upper bound matching `ObservabilityRetentionSettings::proxy_logs_days` schema.
const MAX_RETENTION_DAYS: u32 = 3650;

/// Process-wide advisory lock name preventing overlapping retention passes.
const PRUNE_LOCK: &str = "proxy_log_retention_prune";

/// Background worker that periodically prunes expired `proxy_logs` rows from
/// embedded Turso/SQLite in bounded batches.
pub struct ProxyLogRetentionWorker {
    db: Arc<DbConnection>,
    config_service: Option<Arc<ConfigService>>,
    interval: Duration,
    initial_delay: Duration,
    batch_size: u64,
    max_batches_per_tick: usize,
}

impl ProxyLogRetentionWorker {
    /// Create a worker with default hourly schedule and batching limits.
    pub fn new(db: Arc<DbConnection>) -> Self {
        Self {
            db,
            config_service: None,
            interval: DEFAULT_RETENTION_INTERVAL,
            initial_delay: DEFAULT_INITIAL_DELAY,
            batch_size: DEFAULT_BATCH_SIZE,
            max_batches_per_tick: DEFAULT_MAX_BATCHES_PER_TICK,
        }
    }

    /// Read `observability_retention.proxy_logs_days` dynamically from `config_service`.
    pub fn with_config(mut self, config_service: Arc<ConfigService>) -> Self {
        self.config_service = Some(config_service);
        self
    }

    /// Override the interval between pruning passes.
    pub fn with_interval(mut self, interval: Duration) -> Self {
        self.interval = interval;
        self
    }

    /// Override the initial delay before the first pruning pass.
    pub fn with_initial_delay(mut self, initial_delay: Duration) -> Self {
        self.initial_delay = initial_delay;
        self
    }

    /// Override the number of rows deleted per batch transaction.
    pub fn with_batch_size(mut self, batch_size: u64) -> Self {
        self.batch_size = batch_size;
        self
    }

    /// Override the maximum number of batches deleted in a single tick.
    pub fn with_max_batches_per_tick(mut self, max_batches_per_tick: usize) -> Self {
        self.max_batches_per_tick = max_batches_per_tick;
        self
    }

    /// Resolve `observability_retention.proxy_logs_days` from `config_service`.
    ///
    /// Fails closed when a `ConfigService` is attached: if the authoritative
    /// retention policy cannot be read or decoded safely, returns `None` so
    /// the caller skips this tick rather than deleting rows under an invented
    /// default cutoff.
    async fn resolve_retention_days(&self) -> Option<u32> {
        let Some(config_service) = &self.config_service else {
            return Some(ObservabilityRetentionSettings::default().proxy_logs_days);
        };
        match config_service.get_retention_policy().await {
            Ok(policy) => Some(policy.proxy_logs_days),
            Err(err) => {
                warn!(
                    error = %err,
                    "Skipping proxy_logs retention prune because retention policy could not be read safely"
                );
                None
            }
        }
    }

    /// Execute a single bounded pruning pass for rows older than the configured
    /// retention window. Returns the total number of rows deleted.
    pub async fn prune_once(&self) -> Result<u64, DbErr> {
        if self.db.get_database_backend() != DatabaseBackend::Sqlite {
            debug!("Skipping proxy_logs SQLite retention prune on non-SQLite backend");
            return Ok(0);
        }

        let Some(_lock_guard) = webcasa_database::try_acquire_named_lock(PRUNE_LOCK) else {
            debug!("Skipping proxy_logs retention prune because another pass is already running");
            return Ok(0);
        };

        let Some(retention_days) = self.resolve_retention_days().await else {
            return Ok(0);
        };
        if retention_days == 0 {
            debug!("proxy_logs retention pruning disabled (proxy_logs_days == 0)");
            return Ok(0);
        }

        let clamped_days = retention_days.min(MAX_RETENTION_DAYS);
        let Some(window) = chrono::TimeDelta::try_days(i64::from(clamped_days)) else {
            return Ok(0);
        };
        let Some(cutoff) = Utc::now().checked_sub_signed(window) else {
            return Ok(0);
        };

        let deleted = prune_proxy_logs_older_than(
            self.db.as_ref(),
            cutoff,
            self.batch_size,
            self.max_batches_per_tick,
        )
        .await?;

        if deleted > 0 {
            info!(
                deleted,
                retention_days = clamped_days,
                cutoff = %cutoff.to_rfc3339(),
                "Pruned expired proxy_logs rows"
            );
        }

        Ok(deleted)
    }

    /// Spawn the hourly retention loop on the current Tokio runtime.
    pub fn spawn(self: Arc<Self>) -> tokio::task::JoinHandle<()> {
        tokio::spawn(async move {
            let start = tokio::time::Instant::now() + self.initial_delay;
            let mut ticker = tokio::time::interval_at(start, self.interval);
            ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                ticker.tick().await;
                match tokio::time::timeout(PRUNE_TIMEOUT, self.prune_once()).await {
                    Ok(Ok(_)) => {}
                    Ok(Err(err)) => {
                        warn!(
                            error = %err,
                            "proxy_logs retention prune failed; retrying on next interval"
                        );
                    }
                    Err(_) => {
                        warn!(
                            timeout_secs = PRUNE_TIMEOUT.as_secs(),
                            "proxy_logs retention prune timed out; retrying on next interval"
                        );
                    }
                }
            }
        })
    }
}

/// Delete up to `batch_size * max_batches` rows from `proxy_logs` whose
/// `timestamp` is strictly older than `cutoff`.
///
/// Each batch runs inside its own short transaction and yields briefly between
/// full batches so embedded Turso/SQLite stays responsive to live proxy traffic.
/// Stops early as soon as a batch deletes fewer than `batch_size` rows.
pub async fn prune_proxy_logs_older_than(
    db: &DbConnection,
    cutoff: DateTime<Utc>,
    batch_size: u64,
    max_batches: usize,
) -> Result<u64, DbErr> {
    if db.get_database_backend() != DatabaseBackend::Sqlite {
        return Ok(0);
    }
    if batch_size == 0 || max_batches == 0 {
        return Ok(0);
    }

    let batch_limit = i64::try_from(batch_size).unwrap_or(i64::MAX);
    let mut total_deleted: u64 = 0;

    for batch_index in 0..max_batches {
        let txn = db.begin().await?;
        let deleted = txn
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "DELETE FROM proxy_logs WHERE id IN \
                 (SELECT id FROM proxy_logs WHERE timestamp < ?1 LIMIT ?2)",
                [cutoff.into(), batch_limit.into()],
            ))
            .await?
            .rows_affected();
        txn.commit().await?;

        total_deleted = total_deleted.saturating_add(deleted);
        if deleted < batch_size {
            break;
        }
        if batch_index + 1 < max_batches {
            tokio::time::sleep(BATCH_YIELD_INTERVAL).await;
        }
    }

    Ok(total_deleted)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set};
    use webcasa_entities::proxy_logs;

    const CREATE_PROXY_LOGS_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS "proxy_logs" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "timestamp" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "query_string" TEXT,
    "host" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL,
    "response_time_ms" INTEGER,
    "request_source" TEXT NOT NULL,
    "is_system_request" INTEGER NOT NULL,
    "routing_status" TEXT NOT NULL,
    "project_id" INTEGER,
    "environment_id" INTEGER,
    "deployment_id" INTEGER,
    "container_id" TEXT,
    "upstream_host" TEXT,
    "error_message" TEXT,
    "client_ip" TEXT,
    "user_agent" TEXT,
    "referrer" TEXT,
    "request_id" TEXT NOT NULL,
    "ip_geolocation_id" INTEGER,
    "browser" TEXT,
    "browser_version" TEXT,
    "operating_system" TEXT,
    "device_type" TEXT,
    "is_bot" INTEGER,
    "bot_name" TEXT,
    "request_size_bytes" INTEGER,
    "response_size_bytes" INTEGER,
    "cache_status" TEXT,
    "request_headers" TEXT,
    "response_headers" TEXT,
    "created_date" TEXT NOT NULL,
    "session_id" INTEGER,
    "visitor_id" INTEGER,
    "trace_id" TEXT,
    "error_group_id" INTEGER,
    "shield_verdict" TEXT,
    "shield_reasons" TEXT,
    "ja4" TEXT,
    "ja4_source" TEXT
);
"#;

    async fn setup_db() -> Arc<DbConnection> {
        let db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open in-memory Turso database");
        db.execute_unprepared(CREATE_PROXY_LOGS_SQL)
            .await
            .expect("create proxy_logs table");
        db.execute_unprepared(
            "CREATE INDEX IF NOT EXISTS idx_proxy_logs_timestamp ON proxy_logs (timestamp);",
        )
        .await
        .expect("create idx_proxy_logs_timestamp");
        db
    }

    async fn create_settings_table(db: &DbConnection) {
        db.execute_unprepared(
            r#"
            CREATE TABLE IF NOT EXISTS "settings" (
                "id" INTEGER PRIMARY KEY NOT NULL,
                "data" TEXT NOT NULL,
                "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            "#,
        )
        .await
        .expect("create settings table");
    }

    fn test_config_service(db: Arc<DbConnection>) -> Arc<ConfigService> {
        let server_config = Arc::new(
            webcasa_config::ServerConfig::new(
                "127.0.0.1:0".to_string(),
                ":memory:".to_string(),
                None,
                None,
            )
            .expect("create test server config"),
        );
        Arc::new(ConfigService::new(server_config, db))
    }

    async fn insert_log(db: &DbConnection, request_id: &str, timestamp: DateTime<Utc>) {
        proxy_logs::ActiveModel {
            timestamp: Set(timestamp),
            method: Set("GET".to_string()),
            path: Set("/health".to_string()),
            host: Set("app.example.test".to_string()),
            status_code: Set(200),
            request_source: Set("proxy".to_string()),
            is_system_request: Set(false),
            routing_status: Set("routed".to_string()),
            request_id: Set(request_id.to_string()),
            created_date: Set(timestamp.date_naive()),
            ..Default::default()
        }
        .insert(db)
        .await
        .expect("insert proxy_logs row");
    }

    async fn remaining_ids(db: &DbConnection) -> Vec<String> {
        proxy_logs::Entity::find()
            .order_by_asc(proxy_logs::Column::RequestId)
            .all(db)
            .await
            .expect("query remaining proxy_logs")
            .into_iter()
            .map(|row| row.request_id)
            .collect()
    }

    #[tokio::test]
    async fn prunes_only_rows_older_than_cutoff_across_batches() {
        let db = setup_db().await;
        let now = Utc::now();
        let cutoff = now - chrono::Duration::days(30);

        for idx in 1..=5 {
            insert_log(
                db.as_ref(),
                &format!("old-{idx}"),
                cutoff - chrono::Duration::minutes(idx),
            )
            .await;
        }
        for idx in 0..3 {
            insert_log(
                db.as_ref(),
                &format!("new-{idx}"),
                cutoff + chrono::Duration::minutes(idx),
            )
            .await;
        }

        let deleted = prune_proxy_logs_older_than(db.as_ref(), cutoff, 2, 10)
            .await
            .expect("prune should succeed");

        assert_eq!(deleted, 5);
        assert_eq!(
            remaining_ids(db.as_ref()).await,
            vec!["new-0", "new-1", "new-2"]
        );
    }

    #[tokio::test]
    async fn respects_max_batches_cap_and_resumes_next_tick() {
        let db = setup_db().await;
        let now = Utc::now();
        let cutoff = now - chrono::Duration::days(30);

        for idx in 1..=5 {
            insert_log(
                db.as_ref(),
                &format!("old-{idx}"),
                cutoff - chrono::Duration::hours(idx),
            )
            .await;
        }
        insert_log(db.as_ref(), "new-1", now).await;

        let first_tick = prune_proxy_logs_older_than(db.as_ref(), cutoff, 2, 2)
            .await
            .expect("first tick should succeed");
        assert_eq!(first_tick, 4);
        assert_eq!(remaining_ids(db.as_ref()).await.len(), 2);

        let second_tick = prune_proxy_logs_older_than(db.as_ref(), cutoff, 2, 2)
            .await
            .expect("second tick should succeed");
        assert_eq!(second_tick, 1);
        assert_eq!(remaining_ids(db.as_ref()).await, vec!["new-1"]);
    }

    #[tokio::test]
    async fn zero_old_rows_is_noop() {
        let db = setup_db().await;
        let now = Utc::now();
        let cutoff = now - chrono::Duration::days(30);

        insert_log(db.as_ref(), "fresh-1", now - chrono::Duration::days(1)).await;
        insert_log(db.as_ref(), "fresh-2", now).await;

        let deleted = prune_proxy_logs_older_than(db.as_ref(), cutoff, 2, 10)
            .await
            .expect("prune with no old rows should succeed");

        assert_eq!(deleted, 0);
        assert_eq!(remaining_ids(db.as_ref()).await, vec!["fresh-1", "fresh-2"]);
    }

    /// Process-wide lock shared by `prune_once()` means tests that invoke it
    /// must serialize so one test never skips because another holds the lock.
    static PRUNE_ONCE_TEST_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

    #[tokio::test]
    async fn worker_prune_once_uses_default_retention_without_config_service() {
        let _guard = PRUNE_ONCE_TEST_LOCK.lock().await;
        let db = setup_db().await;
        let now = Utc::now();
        let default_days = i64::from(ObservabilityRetentionSettings::default().proxy_logs_days);

        insert_log(
            db.as_ref(),
            "expired",
            now - chrono::Duration::days(default_days + 1),
        )
        .await;
        insert_log(
            db.as_ref(),
            "recent",
            now - chrono::Duration::days(default_days - 1),
        )
        .await;

        let worker = ProxyLogRetentionWorker::new(db.clone())
            .with_batch_size(1)
            .with_max_batches_per_tick(5);

        let deleted = worker.prune_once().await.expect("worker prune_once");
        assert_eq!(deleted, 1);
        assert_eq!(remaining_ids(db.as_ref()).await, vec!["recent"]);
    }

    #[tokio::test]
    async fn worker_prune_once_fails_closed_on_malformed_retention_policy() {
        let _guard = PRUNE_ONCE_TEST_LOCK.lock().await;
        let db = setup_db().await;
        create_settings_table(db.as_ref()).await;

        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "INSERT INTO settings (id, data) VALUES (1, ?1)",
            [r#"{"observability_retention":{"proxy_logs_days":"not-a-number"}}"#.into()],
        ))
        .await
        .expect("insert malformed retention policy");

        let now = Utc::now();
        insert_log(db.as_ref(), "very-old", now - chrono::Duration::days(3650))
            .await;

        let config_service = test_config_service(db.clone());
        let worker = ProxyLogRetentionWorker::new(db.clone())
            .with_config(config_service)
            .with_batch_size(10)
            .with_max_batches_per_tick(5);

        assert_eq!(worker.resolve_retention_days().await, None);
        let deleted = worker
            .prune_once()
            .await
            .expect("malformed policy should skip tick without error");
        assert_eq!(deleted, 0);
        assert_eq!(remaining_ids(db.as_ref()).await, vec!["very-old"]);
    }

    #[tokio::test]
    async fn worker_prune_once_uses_configured_policy_despite_unrelated_malformed_section() {
        let _guard = PRUNE_ONCE_TEST_LOCK.lock().await;
        let db = setup_db().await;
        create_settings_table(db.as_ref()).await;

        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "INSERT INTO settings (id, data) VALUES (1, ?1)",
            [r#"{"observability_retention":{"proxy_logs_days":90},"unrelated_section":"broken"}"#
                .into()],
        ))
        .await
        .expect("insert settings with 90-day retention and unrelated bad section");

        let now = Utc::now();
        insert_log(db.as_ref(), "60-days", now - chrono::Duration::days(60)).await;
        insert_log(db.as_ref(), "100-days", now - chrono::Duration::days(100)).await;

        let config_service = test_config_service(db.clone());
        let worker = ProxyLogRetentionWorker::new(db.clone())
            .with_config(config_service)
            .with_batch_size(10)
            .with_max_batches_per_tick(5);

        assert_eq!(worker.resolve_retention_days().await, Some(90));
        let deleted = worker.prune_once().await.expect("prune should succeed");
        assert_eq!(deleted, 1);
        assert_eq!(remaining_ids(db.as_ref()).await, vec!["60-days"]);
    }

    #[tokio::test]
    async fn retention_select_subquery_uses_timestamp_index() {
        let db = setup_db().await;
        let cutoff = Utc::now() - chrono::Duration::days(30);

        let rows = db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "EXPLAIN QUERY PLAN SELECT id FROM proxy_logs WHERE timestamp < ?1 LIMIT ?2",
                [cutoff.into(), (DEFAULT_BATCH_SIZE as i64).into()],
            ))
            .await
            .expect("explain query plan");

        let details: Vec<String> = rows
            .into_iter()
            .map(|row| row.try_get::<String>("", "detail").expect("detail column"))
            .collect();
        let joined = details.join(" | ");
        assert!(
            joined.contains("idx_proxy_logs_timestamp"),
            "expected idx_proxy_logs_timestamp in EXPLAIN QUERY PLAN, got: {joined}"
        );
    }
}
