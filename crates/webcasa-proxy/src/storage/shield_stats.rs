// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! What the console's Shield tab reads (ADR 066, D11 and I10): verdict
//! counts from `proxy_logs`, and events from `shield_events`.
//!
//! Every query is scoped to one project and environment and a bounded time
//! window, and aggregates in the database: the console never pulls rows to
//! count them.

use std::sync::Arc;

use async_trait::async_trait;
use sea_orm::{
    ColumnTrait, ConnectionTrait, DatabaseBackend, DatabaseConnection, DbErr, EntityTrait,
    QueryFilter, QueryOrder, QuerySelect, Statement,
};
use webcasa_core::UtcDateTime;
use webcasa_entities::shield_events;

/// Most sources the summary names; the rest are left out, not summed.
pub const MAX_SOURCES: u64 = 20;

#[derive(Debug, thiserror::Error)]
pub enum ShieldStatsError {
    #[error("Shield statistics query failed in Postgres ({operation}): {source}")]
    Database {
        operation: &'static str,
        #[source]
        source: DbErr,
    },
}

/// A count keyed by one value.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KeyedCount {
    pub key: String,
    pub count: u64,
}

/// Events in a window, by what happened and in which mode.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EventCount {
    pub kind: String,
    pub verdict: String,
    pub mode: String,
    pub count: u64,
}

/// How long solved challenges took.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct SolveTimes {
    pub samples: u64,
    pub median_ms: Option<f64>,
    pub p90_ms: Option<f64>,
}

/// One stored event, as the console lists it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredShieldEvent {
    pub timestamp: UtcDateTime,
    pub node_id: Option<i32>,
    pub request_id: String,
    pub kind: String,
    pub ip: String,
    pub ja4: Option<String>,
    pub verdict: String,
    pub mode: String,
    pub reasons: Vec<String>,
    pub signature: Option<String>,
    pub host: String,
    pub path: String,
    pub user_agent: String,
    pub difficulty: Option<i16>,
    pub solve_ms: Option<i64>,
}

/// One environment and a window.
#[derive(Debug, Clone, Copy)]
pub struct StatsScope {
    pub project_id: i32,
    pub environment_id: i32,
    pub start: UtcDateTime,
    pub end: UtcDateTime,
}

#[async_trait]
pub trait ShieldStatsStorage: Send + Sync {
    /// Which backend answers, for the console to say so.
    fn backend(&self) -> &'static str;

    /// Requests by `proxy_logs.shield_verdict`, leaving out those with none.
    async fn verdict_counts(&self, scope: StatsScope) -> Result<Vec<KeyedCount>, ShieldStatsError>;

    /// Requests by the source each reason names (the list, or the
    /// signature), most first, at most [`MAX_SOURCES`]. A request counts
    /// once per source however many of its reasons name it.
    async fn source_counts(&self, scope: StatsScope) -> Result<Vec<KeyedCount>, ShieldStatsError>;

    /// `shield_events` by kind, verdict and mode.
    async fn event_counts(&self, scope: StatsScope) -> Result<Vec<EventCount>, ShieldStatsError>;

    /// The median and 90th percentile of `solve_ms` over solved challenges.
    async fn solve_times(&self, scope: StatsScope) -> Result<SolveTimes, ShieldStatsError>;

    /// The newest events before `before` that `filter` keeps, newest first.
    async fn recent_events(
        &self,
        project_id: i32,
        environment_id: i32,
        filter: &EventFilter,
        before: Option<UtcDateTime>,
        limit: u64,
    ) -> Result<Vec<StoredShieldEvent>, ShieldStatsError>;
}

/// Which events a list keeps; every field set must match.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct EventFilter {
    /// `verdict`, `challenge_issued`, `challenge_solved` or `challenge_failed`.
    pub kind: Option<String>,
    /// `block`, `challenge` or `log`.
    pub verdict: Option<String>,
    /// The client address; an IPv4-mapped IPv6 address is its IPv4 one.
    pub ip: Option<std::net::IpAddr>,
}

/// The source a stored reason names: `spamhaus_drop (185.93.89.0/24)` is
/// `spamhaus_drop`, `CVE-2021-41773 on /cgi-bin/x` is `CVE-2021-41773`.
/// The SQL in both backends does the same split; this is its reference.
pub fn reason_source(reason: &str) -> &str {
    let before_detail = reason.split(" (").next().unwrap_or(reason);
    before_detail.split(" on ").next().unwrap_or(before_detail)
}

/// Build the Postgres Shield statistics storage.
pub fn build_shield_stats_storage(db: Arc<DatabaseConnection>) -> Arc<dyn ShieldStatsStorage> {
    Arc::new(PostgresShieldStats { db })
}

// ── Postgres ────────────────────────────────────────────────────────────────

pub struct PostgresShieldStats {
    db: Arc<DatabaseConnection>,
}

impl PostgresShieldStats {
    pub fn new(db: Arc<DatabaseConnection>) -> Self {
        Self { db }
    }

    async fn rows(
        &self,
        operation: &'static str,
        sql: &str,
        scope: StatsScope,
    ) -> Result<Vec<sea_orm::QueryResult>, ShieldStatsError> {
        self.db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                sql,
                [
                    scope.project_id.into(),
                    scope.environment_id.into(),
                    scope.start.into(),
                    scope.end.into(),
                ],
            ))
            .await
            .map_err(|source| ShieldStatsError::Database { operation, source })
    }
}

fn pg_err(operation: &'static str) -> impl FnOnce(DbErr) -> ShieldStatsError {
    move |source| ShieldStatsError::Database { operation, source }
}

fn count(value: i64) -> u64 {
    u64::try_from(value).unwrap_or(0)
}

/// Rows of one environment in the window, `?1`–`?4`, in `proxy_logs` or
/// `shield_events`.
const SQLITE_SCOPE: &str = "project_id = ?1 AND environment_id = ?2 \
     AND timestamp >= ?3 AND timestamp < ?4";

fn percentile_sorted(sorted: &[f64], p: f64) -> Option<f64> {
    if sorted.is_empty() {
        return None;
    }
    if sorted.len() == 1 {
        return Some(sorted[0]);
    }
    let idx = p.clamp(0.0, 1.0) * ((sorted.len() - 1) as f64);
    let lo = idx.floor() as usize;
    let hi = idx.ceil() as usize;
    if lo == hi {
        Some(sorted[lo])
    } else {
        let frac = idx - (lo as f64);
        Some(sorted[lo] + (sorted[hi] - sorted[lo]) * frac)
    }
}

#[async_trait]
impl ShieldStatsStorage for PostgresShieldStats {
    fn backend(&self) -> &'static str {
        "sqlite"
    }

    async fn verdict_counts(&self, scope: StatsScope) -> Result<Vec<KeyedCount>, ShieldStatsError> {
        let sql = format!(
            "SELECT shield_verdict AS key, COUNT(*) AS count FROM proxy_logs \
             WHERE {SQLITE_SCOPE} AND shield_verdict IS NOT NULL AND shield_verdict <> '' \
             GROUP BY shield_verdict"
        );
        keyed(
            self.rows("verdict_counts", &sql, scope).await?,
            "verdict_counts",
        )
    }

    async fn source_counts(&self, scope: StatsScope) -> Result<Vec<KeyedCount>, ShieldStatsError> {
        let sql = format!(
            "SELECT id, shield_reasons FROM proxy_logs \
             WHERE {SQLITE_SCOPE} AND shield_verdict IS NOT NULL AND shield_verdict <> '' \
               AND shield_reasons IS NOT NULL"
        );
        let rows = self.rows("source_counts", &sql, scope).await?;
        let mut counts: std::collections::HashMap<String, u64> = std::collections::HashMap::new();
        for row in rows {
            let raw: Option<serde_json::Value> = row
                .try_get("", "shield_reasons")
                .or_else(|_| {
                    row.try_get::<Option<String>>("", "shield_reasons")
                        .map(|opt| opt.and_then(|s| serde_json::from_str(&s).ok()))
                })
                .map_err(pg_err("source_counts"))?;
            let Some(serde_json::Value::Array(items)) = raw else {
                continue;
            };
            let mut seen_for_row: std::collections::HashSet<String> =
                std::collections::HashSet::new();
            for item in items {
                let Some(reason) = item.as_str() else {
                    continue;
                };
                let label = reason
                    .split(" (")
                    .next()
                    .unwrap_or(reason)
                    .split(" on ")
                    .next()
                    .unwrap_or(reason)
                    .to_string();
                if seen_for_row.insert(label.clone()) {
                    *counts.entry(label).or_insert(0) += 1;
                }
            }
        }
        let mut out: Vec<KeyedCount> = counts
            .into_iter()
            .map(|(key, count)| KeyedCount { key, count })
            .collect();
        out.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.key.cmp(&b.key)));
        out.truncate(usize::try_from(MAX_SOURCES).unwrap_or(usize::MAX));
        Ok(out)
    }

    async fn event_counts(&self, scope: StatsScope) -> Result<Vec<EventCount>, ShieldStatsError> {
        let sql = format!(
            "SELECT kind, verdict, mode, COUNT(*) AS count FROM shield_events \
             WHERE {SQLITE_SCOPE} GROUP BY kind, verdict, mode"
        );
        self.rows("event_counts", &sql, scope)
            .await?
            .iter()
            .map(|row| {
                Ok(EventCount {
                    kind: row.try_get("", "kind")?,
                    verdict: row.try_get("", "verdict")?,
                    mode: row.try_get("", "mode")?,
                    count: count(row.try_get("", "count")?),
                })
            })
            .collect::<Result<_, DbErr>>()
            .map_err(pg_err("event_counts"))
    }

    async fn solve_times(&self, scope: StatsScope) -> Result<SolveTimes, ShieldStatsError> {
        let sql = format!(
            "SELECT solve_ms FROM shield_events \
             WHERE {SQLITE_SCOPE} AND kind = 'challenge_solved' AND solve_ms IS NOT NULL \
             ORDER BY solve_ms ASC"
        );
        let rows = self.rows("solve_times", &sql, scope).await?;
        let mut values: Vec<f64> = Vec::with_capacity(rows.len());
        for row in rows {
            let ms: i32 = row
                .try_get("", "solve_ms")
                .map_err(pg_err("solve_times"))?;
            values.push(f64::from(ms));
        }
        Ok(SolveTimes {
            samples: values.len() as u64,
            median_ms: percentile_sorted(&values, 0.5),
            p90_ms: percentile_sorted(&values, 0.9),
        })
    }

    async fn recent_events(
        &self,
        project_id: i32,
        environment_id: i32,
        filter: &EventFilter,
        before: Option<UtcDateTime>,
        limit: u64,
    ) -> Result<Vec<StoredShieldEvent>, ShieldStatsError> {
        let mut query = shield_events::Entity::find()
            .filter(shield_events::Column::ProjectId.eq(project_id))
            .filter(shield_events::Column::EnvironmentId.eq(environment_id));
        if let Some(kind) = &filter.kind {
            query = query.filter(shield_events::Column::Kind.eq(kind.as_str()));
        }
        if let Some(verdict) = &filter.verdict {
            query = query.filter(shield_events::Column::Verdict.eq(verdict.as_str()));
        }
        // The address is stored as the proxy wrote it, in canonical form.
        if let Some(ip) = filter.ip {
            query = query.filter(shield_events::Column::Ip.eq(ip.to_canonical().to_string()));
        }
        if let Some(before) = before {
            query = query.filter(shield_events::Column::Timestamp.lt(before));
        }
        let rows = query
            .order_by_desc(shield_events::Column::Timestamp)
            .order_by_desc(shield_events::Column::Id)
            .limit(limit)
            .all(self.db.as_ref())
            .await
            .map_err(pg_err("recent_events"))?;
        Ok(rows
            .into_iter()
            .map(|row| StoredShieldEvent {
                timestamp: row.timestamp,
                node_id: row.node_id,
                request_id: row.request_id,
                kind: row.kind,
                ip: row.ip,
                ja4: row.ja4.filter(|ja4| !ja4.is_empty()),
                verdict: row.verdict,
                mode: row.mode,
                reasons: serde_json::from_value(row.reasons).unwrap_or_default(),
                signature: row.signature.filter(|signature| !signature.is_empty()),
                host: row.host,
                path: row.path,
                user_agent: row.user_agent,
                difficulty: row.difficulty,
                solve_ms: row.solve_ms.map(i64::from),
            })
            .collect())
    }
}

fn keyed(
    rows: Vec<sea_orm::QueryResult>,
    operation: &'static str,
) -> Result<Vec<KeyedCount>, ShieldStatsError> {
    rows.iter()
        .map(|row| {
            Ok(KeyedCount {
                key: row.try_get("", "key")?,
                count: count(row.try_get("", "count")?),
            })
        })
        .collect::<Result<_, DbErr>>()
        .map_err(pg_err(operation))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_reason_names_its_source() {
        assert_eq!(
            reason_source("spamhaus_drop (185.93.89.0/24)"),
            "spamhaus_drop"
        );
        assert_eq!(
            reason_source("operator (ja4 t13d1516h2_8daaf6152771_02713d6af862, stale)"),
            "operator"
        );
        assert_eq!(
            reason_source("CVE-2021-41773 on /cgi-bin/.%2e/x"),
            "CVE-2021-41773"
        );
        assert_eq!(
            reason_source("browsers (claims Chrome, ja4 of curl)"),
            "browsers"
        );
        assert_eq!(reason_source("plain"), "plain");
    }
}
