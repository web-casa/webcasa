// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Pluggable storage backend for proxy / request logs.
//!
//! Proxy logs are one row per HTTP request flowing through the Pingora reverse
//! proxy. Historically the write path (batch INSERT) and read path (list +
//! aggregations) were hard-wired to the `proxy_logs` TimescaleDB hypertable.
//!
//! This module introduces a [`ProxyLogStorage`] trait backed by
//! [`TimescaleDbProxyLogStore`].
//!
//! ## Layering
//!
//! - The HTTP handlers continue to talk to [`crate::service::proxy_log_service::ProxyLogService`].
//! - `ProxyLogService` (and the background batch writer) dispatch to an
//!   `Arc<dyn ProxyLogStorage>` chosen at construction time.
//! - The trait method signatures intentionally mirror the existing
//!   `ProxyLogService` methods one-to-one and reuse the SAME request/response
//!   DTOs (`ProxyLogResponse`, `TimeBucketStats`, `ProjectHealthSummary`,
//!   `AiAgentBreakdownRow`, etc.) so no DTO is redesigned.
//!
//! ## Hot-path safety
//!
//! [`ProxyLogStorage::write_batch`] is only ever invoked from the background
//! `ProxyLogBatchWriter` task — never from the Pingora request hot path. The
//! hot path only ever does a non-blocking `try_send` into an mpsc channel.
//! `write_batch` must fail open: on backend error it returns an `Err` which the
//! caller logs and drops (the batch is lost, live traffic is never blocked).

pub mod shield_stats;
pub mod timescaledb;

pub use timescaledb::{DailyJsonlAccessLogWriter, TimescaleDbProxyLogStore};

use std::sync::Arc;

use async_trait::async_trait;
use sea_orm::DatabaseConnection;
use webcasa_core::UtcDateTime;
use webcasa_entities::proxy_logs;

use crate::handler::proxy_logs::ProxyLogsQuery;
use crate::service::proxy_log_service::{
    AiAgentBreakdownRow, AiAgentTimelineRow, AiPageBreakdownRow, AiStatusBreakdownRow,
    AiTimelineGroupBy, CreateProxyLogRequest, ProjectHealthSummary, ProxyLogServiceError,
    StatsFilters, TimeBucketStats,
};
use crate::traffic_aggregation::{TrafficAggregationRequest, TrafficAggregationResponse};

/// Backend-neutral storage interface for proxy / request logs.
///
/// Every method maps one-to-one onto an existing `ProxyLogService` operation and
/// returns the existing DTOs, so swapping implementations never changes the
/// Outcome of persisting one proxy-log batch.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteBatchOutcome {
    /// Number of entries written to the database.
    pub persisted: usize,
    /// Number of stale entries skipped because a referenced parent row
    /// (project, environment, deployment, visitor, or session) was deleted
    /// before the batch flushed.
    pub skipped_stale_fk: usize,
}

/// HTTP-visible result shape. All errors surface as [`ProxyLogServiceError`] so
/// the handler error-mapping flow is unchanged.
#[async_trait]
pub trait ProxyLogStorage: Send + Sync {
    /// Persist a batch of already-enriched log entries.
    ///
    /// Called ONLY from the background batch-writer task (never the Pingora hot
    /// path). Entries arrive fully enriched (UA parsed, bot/AI detection done,
    /// geo resolved) — implementations must not re-enrich, only persist. Must
    /// fail open: returning `Err` causes the caller to log-and-drop the batch;
    /// it never blocks live traffic and never panics.
    ///
    /// Takes the batch by reference so the caller keeps ownership and can
    /// retry a transient failure (a Postgres deadlock or serialization
    /// failure) without cloning every batch up front. The caller only retries
    /// errors that Postgres reports for a rolled-back statement
    /// ([`ProxyLogServiceError::is_transient_write_conflict`]), so a backend
    /// that cannot make a batch atomic (ClickHouse writes in chunks) is never
    /// retried and cannot produce duplicate rows.
    async fn write_batch(
        &self,
        entries: &[CreateProxyLogRequest],
    ) -> Result<WriteBatchOutcome, ProxyLogServiceError>;

    /// Generic, client-shaped traffic aggregation. Implementations must keep
    /// dimension/filter identifiers on a static allowlist and return an
    /// identical response for equivalent TimescaleDB and ClickHouse data.
    async fn aggregate_traffic(
        &self,
        project_id: i32,
        request: TrafficAggregationRequest,
    ) -> Result<TrafficAggregationResponse, ProxyLogServiceError>;

    /// Paginated, filtered, sorted list of proxy logs.
    ///
    /// Returns `(rows, total)` where `total` powers `total_pages` computation in
    /// the handler. Mirrors `ProxyLogService::list_with_filters`.
    async fn list_with_filters(
        &self,
        start_date: Option<UtcDateTime>,
        end_date: Option<UtcDateTime>,
        filters: ProxyLogsQuery,
        page: u64,
        page_size: u64,
    ) -> Result<(Vec<proxy_logs::Model>, u64), ProxyLogServiceError>;

    /// Newest-first page of proxy logs WITHOUT the pagination total.
    ///
    /// The unified Observe feed fetches a merged page on every load/poll and
    /// never renders a total; `list_with_filters`' COUNT (exact on the
    /// TimescaleDB hypertable, `FINAL` merge-on-read on ClickHouse) would be
    /// pure waste there — and unbounded when the caller sends no time range.
    /// Mirrors `ProxyLogService::list_page`.
    async fn list_page(
        &self,
        start_date: Option<UtcDateTime>,
        end_date: Option<UtcDateTime>,
        filters: ProxyLogsQuery,
        limit: u64,
    ) -> Result<Vec<proxy_logs::Model>, ProxyLogServiceError>;

    /// Fetch a single proxy log by its serial id.
    ///
    /// `timestamp` is the row's known event time (the list endpoint returns it
    /// per row). On the TimescaleDB hypertable it bounds the lookup to the
    /// chunks around that instant instead of scanning — and decompressing —
    /// the entire retention window.
    async fn get_by_id(
        &self,
        id: i32,
        timestamp: Option<UtcDateTime>,
    ) -> Result<Option<proxy_logs::Model>, ProxyLogServiceError>;

    /// Fetch a single proxy log by its (unique) request id, for tracing joins.
    ///
    /// `timestamp` is the row's known event time (the list endpoint returns it
    /// per row). It bounds the lookup the same way as [`Self::get_by_id`]:
    /// chunk exclusion on the TimescaleDB hypertable, partition pruning on the
    /// ClickHouse table.
    async fn get_by_request_id(
        &self,
        request_id: &str,
        timestamp: Option<UtcDateTime>,
    ) -> Result<Option<proxy_logs::Model>, ProxyLogServiceError>;

    /// `stats/today` — total request count since UTC midnight.
    async fn get_today_count(
        &self,
        filters: Option<StatsFilters>,
    ) -> Result<i64, ProxyLogServiceError>;

    /// `stats/time-buckets` — gapfilled time-series of request volume / latency /
    /// errors / bytes.
    async fn get_time_bucket_stats(
        &self,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        bucket_interval: String,
        filters: Option<StatsFilters>,
    ) -> Result<Vec<TimeBucketStats>, ProxyLogServiceError>;

    /// `stats/projects-health` — per-project user-traffic request/error/latency
    /// rollup with a derived health status, including projects with no data as
    /// `unknown`. Temps' own status-monitor requests are excluded.
    async fn get_projects_health_summary(
        &self,
        project_ids: &[i32],
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        is_bot: Option<bool>,
    ) -> Result<Vec<ProjectHealthSummary>, ProxyLogServiceError>;

    /// `stats/ai-agents` — per-agent request counts / unique IPs / last seen.
    async fn get_ai_agent_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        path: Option<String>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        limit: u64,
    ) -> Result<Vec<AiAgentBreakdownRow>, ProxyLogServiceError>;

    /// `stats/ai-pages` — per-path request counts and distinct-agent counts for
    /// AI-crawler traffic.
    async fn get_ai_page_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        path: Option<String>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        limit: u64,
    ) -> Result<Vec<AiPageBreakdownRow>, ProxyLogServiceError>;

    /// `stats/ai-agents/timeline` — time-bucketed AI-agent request counts split
    /// by provider or agent, with a continuous bucket spine.
    async fn get_ai_agent_timeline(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
        bucket_interval: String,
        group_by: AiTimelineGroupBy,
    ) -> Result<Vec<AiAgentTimelineRow>, ProxyLogServiceError>;

    /// `stats/ai-status` — HTTP status-class breakdown for AI-agent traffic.
    async fn get_ai_status_breakdown(
        &self,
        project_id: Option<i32>,
        environment_id: Option<i32>,
        start_time: UtcDateTime,
        end_time: UtcDateTime,
    ) -> Result<Vec<AiStatusBreakdownRow>, ProxyLogServiceError>;
}

/// Build the proxy-log storage backend for the running server.
///
/// Both the HTTP handler path (via `ProxyLogService::with_storage`) and the
/// background batch-writer path call this so they share one backend selection.
/// Construction does no blocking I/O.
pub fn build_proxy_log_storage(db: Arc<DatabaseConnection>) -> Arc<dyn ProxyLogStorage> {
    tracing::debug!("Proxy/request logs: embedded Turso + daily JSONL backend");
    Arc::new(TimescaleDbProxyLogStore::new(db))
}

/// Build the proxy-log storage backend writing daily-rolling JSONL access logs
/// under `<data_dir>/logs/proxy/`.
pub fn build_proxy_log_storage_with_data_dir(
    db: Arc<DatabaseConnection>,
    data_dir: &std::path::Path,
) -> Arc<dyn ProxyLogStorage> {
    let log_dir = data_dir.join("logs").join("proxy");
    tracing::debug!(log_dir = %log_dir.display(), "Proxy/request logs: embedded Turso + daily JSONL backend");
    Arc::new(TimescaleDbProxyLogStore::with_log_dir(db, log_dir))
}
