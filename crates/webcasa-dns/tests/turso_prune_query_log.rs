// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::collections::HashMap;
use std::sync::Arc;

use async_trait::async_trait;
use chrono::{DateTime, Duration, Utc};
use sea_orm::{
    ActiveModelTrait, ActiveValue::Set, ConnectionTrait, DatabaseBackend, Schema, Statement,
};
use webcasa_dns::services::observability::DnsObservabilityService;
use webcasa_entities::dns_query_log;
use webcasa_metrics::{
    LabelledMetric, LatestByLabelQuery, LatestQuery, MetricPoint, MetricsError, MetricsStore,
    RangeQuery, SourceKind,
};

struct NoopMetricsStore;

#[async_trait]
impl MetricsStore for NoopMetricsStore {
    async fn write_batch(&self, _points: Vec<MetricPoint>) -> Result<(), MetricsError> {
        Ok(())
    }
    async fn query_range(
        &self,
        _filter: RangeQuery,
    ) -> Result<Vec<(DateTime<Utc>, f64)>, MetricsError> {
        Ok(Vec::new())
    }
    async fn query_range_filled(
        &self,
        _filter: RangeQuery,
    ) -> Result<Vec<(DateTime<Utc>, Option<f64>)>, MetricsError> {
        Ok(Vec::new())
    }
    async fn query_latest(
        &self,
        _filter: LatestQuery,
    ) -> Result<HashMap<String, f64>, MetricsError> {
        Ok(HashMap::new())
    }
    async fn query_latest_by_label(
        &self,
        _filter: LatestByLabelQuery,
    ) -> Result<Vec<LabelledMetric>, MetricsError> {
        Ok(Vec::new())
    }
    async fn latest_timestamp(
        &self,
        _source_kind: SourceKind,
        _source_id: i32,
    ) -> Result<Option<DateTime<Utc>>, MetricsError> {
        Ok(None)
    }
    async fn prune(&self, _older_than: DateTime<Utc>) -> Result<u64, MetricsError> {
        Ok(0)
    }
}

#[tokio::test]
async fn prune_query_log_executes_limit_offset_and_retention_on_turso() {
    let db = webcasa_database::connect_without_migrations(":memory:")
        .await
        .expect("open in-memory Turso");
    let schema = Schema::new(DatabaseBackend::Sqlite);
    let create_stmt = schema.create_table_from_entity(dns_query_log::Entity);
    db.execute(&create_stmt)
        .await
        .expect("create dns_query_log table");

    let service = DnsObservabilityService::new(db.clone(), Arc::new(NoopMetricsStore));

    // Empty table must succeed cleanly (LIMIT 1 OFFSET $1 returns NULL -> deletes 0 rows).
    assert_eq!(
        service
            .prune_query_log()
            .await
            .expect("prune empty dns_query_log"),
        0
    );

    let now = Utc::now();
    // Insert one aged row (>24h retention) and one recent row.
    dns_query_log::ActiveModel {
        node_id: Set(0),
        observed_at: Set(now - Duration::hours(30)),
        qname: Set(Some("aged.example.local".into())),
        qtype: Set("A".into()),
        zone: Set("internal".into()),
        outcome: Set("noerror".into()),
        latency_us: Set(100),
        answer_count: Set(1),
        source_ip: Set("10.0.0.1".into()),
        created_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert aged row");

    dns_query_log::ActiveModel {
        node_id: Set(0),
        observed_at: Set(now),
        qname: Set(Some("fresh.example.local".into())),
        qtype: Set("A".into()),
        zone: Set("internal".into()),
        outcome: Set("noerror".into()),
        latency_us: Set(50),
        answer_count: Set(1),
        source_ip: Set("10.0.0.2".into()),
        created_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert fresh row");

    let pruned = service
        .prune_query_log()
        .await
        .expect("prune dns_query_log on Turso");
    assert_eq!(pruned, 1, "only the aged row should be pruned");

    let remaining: i64 = db
        .query_one_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            "SELECT COUNT(*) AS n FROM dns_query_log".to_string(),
        ))
        .await
        .expect("count remaining")
        .expect("row")
        .try_get("", "n")
        .expect("n");
    assert_eq!(remaining, 1);
}
