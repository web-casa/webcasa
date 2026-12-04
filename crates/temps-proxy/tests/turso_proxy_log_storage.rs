// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use chrono::Utc;
use sea_orm::{ConnectionTrait, DatabaseBackend, DbErr, RuntimeErr, Statement};
use temps_proxy::service::proxy_log_service::{CreateProxyLogRequest, ProxyLogServiceError};
use temps_proxy::storage::{ProxyLogStorage, TimescaleDbProxyLogStore};
use temps_proxy::traffic_aggregation::{
    TrafficAggregationRequest, TrafficDimension, TrafficMetric, TrafficOrderBy, TrafficOrderField,
    TrafficSortDirection,
};

const CREATE_PROXY_TABLES_SQL: &str = r#"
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
    "session_id" INTEGER,
    "visitor_id" INTEGER,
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
    "trace_id" TEXT,
    "error_group_id" INTEGER,
    "shield_verdict" TEXT,
    "shield_reasons" TEXT,
    "ja4" TEXT,
    "ja4_source" TEXT
);
CREATE TABLE IF NOT EXISTS "proxy_log_summaries" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "bucket_start" TEXT NOT NULL,
    "project_id" INTEGER,
    "environment_id" INTEGER,
    "status_class" TEXT NOT NULL,
    "request_count" INTEGER NOT NULL DEFAULT 0,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "total_bytes" INTEGER NOT NULL DEFAULT 0,
    "avg_latency_ms" REAL NOT NULL DEFAULT 0.0,
    "updated_at" TEXT NOT NULL,
    UNIQUE("bucket_start", "project_id", "environment_id", "status_class")
);
"#;

fn sample_request(
    request_id: &str,
    path: &str,
    status_code: i16,
    response_time_ms: i32,
    response_size_bytes: i64,
) -> CreateProxyLogRequest {
    CreateProxyLogRequest {
        method: "GET".to_string(),
        path: path.to_string(),
        query_string: None,
        host: "app.example.test".to_string(),
        status_code,
        response_time_ms: Some(response_time_ms),
        request_source: "proxy".to_string(),
        is_system_request: false,
        routing_status: "routed".to_string(),
        project_id: Some(42),
        environment_id: Some(7),
        deployment_id: Some(1),
        session_id: None,
        visitor_id: None,
        visitor_uuid: None,
        session_uuid: None,
        container_id: None,
        upstream_host: None,
        error_message: None,
        client_ip: Some("203.0.113.10".to_string()),
        user_agent: Some("Mozilla/5.0".to_string()),
        referrer: None,
        request_id: request_id.to_string(),
        ip_geolocation_id: None,
        browser: None,
        browser_version: None,
        operating_system: None,
        device_type: None,
        is_bot: Some(false),
        bot_name: None,
        request_size_bytes: Some(0),
        response_size_bytes: Some(response_size_bytes),
        cache_status: None,
        request_headers: None,
        response_headers: None,
        trace_id: None,
        error_group_id: None,
        shield_verdict: None,
        shield_reasons: Vec::new(),
        ja4: None,
        ja4_source: None,
    }
}

#[tokio::test]
async fn daily_jsonl_writer_and_turso_proxy_log_summaries_rollup() {
    let db = temps_database::connect_without_migrations(":memory:")
        .await
        .expect("open in-memory Turso");
    db.execute_unprepared(CREATE_PROXY_TABLES_SQL)
        .await
        .expect("create proxy_logs + proxy_log_summaries");

    let tmp = temp_dir::TempDir::new().expect("create temp dir");
    let log_dir = tmp.path().join("logs").join("proxy");
    let store = TimescaleDbProxyLogStore::with_log_dir(db.clone(), log_dir);

    // Batch 1: one 200 OK (20ms, 512B) + one 502 error (100ms, 128B)
    store
        .write_batch(&[
            sample_request("req-1", "/api/items", 200, 20, 512),
            sample_request("req-2", "/api/items", 502, 100, 128),
        ])
        .await
        .expect("write batch 1");

    // Batch 2: another 200 OK (40ms, 488B) in the same UTC hour -> tests ON CONFLICT rollup
    store
        .write_batch(&[sample_request("req-3", "/api/items", 200, 40, 488)])
        .await
        .expect("write batch 2");

    // 1. Verify daily-rolling JSONL file exists and contains 3 valid JSON lines.
    let jsonl_path = store.jsonl_writer().file_path_for(Utc::now());
    let content = std::fs::read_to_string(&jsonl_path).expect("read daily JSONL log");
    let lines: Vec<&str> = content.lines().collect();
    assert_eq!(lines.len(), 3, "expected 3 JSONL lines in {jsonl_path:?}");
    let first: serde_json::Value = serde_json::from_str(lines[0]).expect("parse JSONL line 0");
    assert_eq!(first["request_id"], "req-1");
    assert_eq!(first["status_code"], 200);
    let second: serde_json::Value = serde_json::from_str(lines[1]).expect("parse JSONL line 1");
    assert_eq!(second["request_id"], "req-2");
    assert_eq!(second["status_code"], 502);

    // 2. Verify proxy_log_summaries rollup table in Turso.
    let rows = db
        .query_all_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            "SELECT status_class, request_count, error_count, total_bytes, avg_latency_ms \
             FROM proxy_log_summaries \
             WHERE project_id = 42 AND environment_id = 7 \
             ORDER BY status_class ASC"
                .to_string(),
        ))
        .await
        .expect("query proxy_log_summaries");
    assert_eq!(rows.len(), 2, "expected 2xx and 5xx summary buckets");

    assert_eq!(
        rows[0].try_get::<String>("", "status_class").unwrap(),
        "2xx"
    );
    assert_eq!(rows[0].try_get::<i64>("", "request_count").unwrap(), 2);
    assert_eq!(rows[0].try_get::<i64>("", "error_count").unwrap(), 0);
    assert_eq!(rows[0].try_get::<i64>("", "total_bytes").unwrap(), 1000);
    let avg_2xx: f64 = rows[0].try_get("", "avg_latency_ms").unwrap();
    assert!(
        (avg_2xx - 30.0).abs() < 1e-6,
        "weighted average of 20ms and 40ms must be 30ms, got {avg_2xx}"
    );

    assert_eq!(
        rows[1].try_get::<String>("", "status_class").unwrap(),
        "5xx"
    );
    assert_eq!(rows[1].try_get::<i64>("", "request_count").unwrap(), 1);
    assert_eq!(rows[1].try_get::<i64>("", "error_count").unwrap(), 1);
    assert_eq!(rows[1].try_get::<i64>("", "total_bytes").unwrap(), 128);
    let avg_5xx: f64 = rows[1].try_get("", "avg_latency_ms").unwrap();
    assert!((avg_5xx - 100.0).abs() < 1e-6);

    // 3. Verify time-bucket stats and traffic aggregation execute cleanly on Turso.
    let start = Utc::now() - chrono::Duration::hours(1);
    let end = Utc::now() + chrono::Duration::hours(1);
    let buckets = store
        .get_time_bucket_stats(start, end, "1 hour".to_string(), None)
        .await
        .expect("get_time_bucket_stats");
    let total_reqs: i64 = buckets.iter().map(|b| b.request_count).sum();
    assert_eq!(total_reqs, 3);

    let agg = store
        .aggregate_traffic(
            42,
            TrafficAggregationRequest {
                start_time: start,
                end_time: end,
                environment_id: Some(7),
                dimensions: vec![TrafficDimension::Path],
                metrics: vec![
                    TrafficMetric::Requests,
                    TrafficMetric::Errors,
                    TrafficMetric::LatencyAvg,
                ],
                filters: Vec::new(),
                order_by: vec![TrafficOrderBy {
                    field: TrafficOrderField::Metric(TrafficMetric::Requests),
                    direction: TrafficSortDirection::Desc,
                }],
                include_synthetic: false,
                page: 1,
                page_size: 20,
            },
        )
        .await
        .expect("aggregate_traffic");
    assert_eq!(agg.rows.len(), 1);
    assert_eq!(agg.rows[0].dimensions[0].value.as_deref(), Some("/api/items"));
    assert_eq!(agg.rows[0].metrics.requests, Some(3));
    assert_eq!(agg.rows[0].metrics.errors, Some(1));
}

#[test]
fn transient_write_conflict_detects_sqlite_busy_without_sqlx() {
    let locked = ProxyLogServiceError::DatabaseError(DbErr::Exec(RuntimeErr::Internal(
        "SQLITE_BUSY: database is locked".to_string(),
    )));
    assert!(locked.is_transient_write_conflict());

    let constraint = ProxyLogServiceError::DatabaseError(DbErr::Exec(RuntimeErr::Internal(
        "UNIQUE constraint failed".to_string(),
    )));
    assert!(!constraint.is_transient_write_conflict());
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn proxy_log_batch_writer_drains_on_shutdown_before_wal_checkpoint() {
    use std::path::PathBuf;
    use std::sync::Arc;
    use std::time::{Duration, Instant};
    use temps_proxy::service::proxy_log_batch_writer::ProxyLogBatchWriter;

    let tmp = temp_dir::TempDir::new().expect("create temp dir");
    let db_path = temps_database::default_database_path(tmp.path());
    let db_url = temps_database::default_database_url(tmp.path());
    let db = temps_database::connect_without_migrations(&db_url)
        .await
        .expect("open file-backed Turso");
    db.execute_unprepared(CREATE_PROXY_TABLES_SQL)
        .await
        .expect("create proxy tables");

    let log_dir = tmp.path().join("logs").join("proxy");
    let store = Arc::new(TimescaleDbProxyLogStore::with_log_dir(
        db.clone(),
        log_dir.clone(),
    ));

    let (log_handle, _tracking_handle, writer) =
        ProxyLogBatchWriter::new(db.clone(), store.clone());
    let (shutdown_tx, shutdown_rx) = tokio::sync::watch::channel(false);
    let writer = writer.with_shutdown(shutdown_rx);

    let writer_task = tokio::spawn(writer.run());

    // Enqueue 2 entries; FLUSH_INTERVAL is 5s, so without shutdown draining
    // these would still be sitting in memory.
    log_handle.send_or_drop(sample_request("drain-1", "/health", 200, 10, 64));
    log_handle.send_or_drop(sample_request("drain-2", "/api", 201, 30, 128));

    let started = Instant::now();
    shutdown_tx.send(true).expect("send shutdown signal");
    tokio::time::timeout(Duration::from_secs(2), writer_task)
        .await
        .expect("writer must exit well before 5s flush interval")
        .expect("writer task joined cleanly");
    assert!(
        started.elapsed() < Duration::from_secs(2),
        "shutdown drain must flush immediately instead of waiting for FLUSH_INTERVAL"
    );

    // Verify both entries were persisted to JSONL and Turso proxy_log_summaries.
    let jsonl_path = store.jsonl_writer().file_path_for(Utc::now());
    let content = std::fs::read_to_string(&jsonl_path).expect("read JSONL after drain");
    assert_eq!(content.lines().count(), 2);

    let summary_count: i64 = db
        .query_one_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            "SELECT SUM(request_count) AS n FROM proxy_log_summaries".to_string(),
        ))
        .await
        .expect("query summary count")
        .expect("row")
        .try_get("", "n")
        .expect("n");
    assert_eq!(summary_count, 2);

    // Now truncate WAL on shutdown and verify 0 bytes remain.
    temps_database::shutdown_database(db.as_ref())
        .await
        .expect("shutdown_database");
    let wal_path = PathBuf::from(format!("{}-wal", db_path.display()));
    if wal_path.exists() {
        assert_eq!(
            std::fs::metadata(&wal_path).expect("wal meta").len(),
            0,
            "WAL must be 0 bytes after writer drain + shutdown_database"
        );
    }
}
