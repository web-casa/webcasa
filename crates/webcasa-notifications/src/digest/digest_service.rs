// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Weekly digest service for aggregating data and sending weekly emails

use super::digest_data::*;
use crate::error::{NotificationError, Result};
use crate::services::{Delivery, NotificationService};
use crate::types::{Notification, NotificationPriority, NotificationType};
use chrono::{DateTime, Duration, NaiveDate, NaiveDateTime, Utc};
use sea_orm::{
    ColumnTrait, ConnectionTrait, DatabaseBackend, DatabaseConnection, EntityTrait,
    PaginatorTrait, QueryFilter, QueryOrder, QueryResult, QuerySelect, Statement, Value,
};
use std::sync::Arc;
use tracing::{error, info, warn};
use webcasa_entities::{
    deployments, error_events, events, funnel_steps, funnels, projects,
};

/// Result of generating and attempting to deliver the weekly digest.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DigestDeliveryResult {
    pub has_data: bool,
    pub delivered_channels: usize,
    pub skipped_reason: Option<String>,
    pub failed_sections: Vec<String>,
}

fn digest_statement(
    backend: DatabaseBackend,
    postgres_sql: &'static str,
    sqlite_sql: &'static str,
    values: impl IntoIterator<Item = Value>,
) -> Statement {
    let sql = match backend {
        DatabaseBackend::Sqlite => sqlite_sql,
        _ => postgres_sql,
    };
    Statement::from_sql_and_values(backend, sql, values)
}

fn record_section_result<T>(
    result: Result<T>,
    section: &str,
    failed_sections: &mut Vec<String>,
) -> Option<T> {
    match result {
        Ok(value) => Some(value),
        Err(err) => {
            warn!(
                error = %err,
                section = section,
                "Failed to aggregate weekly digest section"
            );
            failed_sections.push(section.to_string());
            None
        }
    }
}

fn parse_digest_datetime(raw: &str) -> Option<DateTime<Utc>> {
    let trimmed = raw.trim();
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return Some(dt.with_timezone(&Utc));
    }
    for fmt in [
        "%Y-%m-%d %H:%M:%S%.f %:z",
        "%Y-%m-%d %H:%M:%S %:z",
        "%Y-%m-%d %H:%M:%S%.f%:z",
        "%Y-%m-%d %H:%M:%S%:z",
        "%Y-%m-%d %H:%M:%S%.f%#z",
        "%Y-%m-%d %H:%M:%S%#z",
    ] {
        if let Ok(dt) = DateTime::parse_from_str(trimmed, fmt) {
            return Some(dt.with_timezone(&Utc));
        }
    }
    for fmt in ["%Y-%m-%d %H:%M:%S%.f", "%Y-%m-%d %H:%M:%S"] {
        if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, fmt) {
            return Some(naive.and_utc());
        }
    }
    NaiveDate::parse_from_str(trimmed, "%Y-%m-%d")
        .ok()
        .and_then(|date| date.and_hms_opt(0, 0, 0))
        .map(|naive| naive.and_utc())
}

fn get_digest_datetime(
    row: &QueryResult,
    column: &'static str,
    operation: &'static str,
) -> Result<DateTime<Utc>> {
    if let Ok(dt) = row.try_get::<DateTime<Utc>>("", column) {
        return Ok(dt);
    }
    let raw: String = row
        .try_get("", column)
        .map_err(NotificationError::database(operation))?;
    parse_digest_datetime(&raw).ok_or_else(|| NotificationError::Database {
        operation,
        source: sea_orm::DbErr::Type(format!(
            "invalid timestamp '{raw}' in digest column '{column}'"
        )),
    })
}

/// Ids of projects that are not deleted.
///
/// A deleted project's `events` and `error_events` rows stay on disk until the
/// background purge removes them, and a project being torn down is fenced
/// (`is_deleted`) before its rows go. Every digest figure is scoped to this
/// set so neither ever shows up in an email.
fn live_project_ids() -> sea_orm::sea_query::SelectStatement {
    sea_orm::sea_query::Query::select()
        .column(projects::Column::Id)
        .from(projects::Entity)
        .and_where(projects::Column::IsDeleted.eq(false))
        .to_owned()
}

pub struct DigestService {
    db: Arc<DatabaseConnection>,
    notification_service: Arc<NotificationService>,
}

impl DigestService {
    pub fn new(
        db: Arc<DatabaseConnection>,
        notification_service: Arc<NotificationService>,
    ) -> Self {
        Self {
            db,
            notification_service,
        }
    }

    /// Generate and send weekly digest for the previous week
    pub async fn generate_and_send_weekly_digest(
        &self,
        sections: DigestSections,
    ) -> Result<DigestDeliveryResult> {
        let now = Utc::now();
        let week_end = now;
        let week_start = now - Duration::days(7);

        info!(
            "Generating weekly digest for {} to {}",
            week_start.format("%Y-%m-%d"),
            week_end.format("%Y-%m-%d")
        );

        let (digest_data, failed_sections) = self
            .aggregate_digest_data(week_start, week_end, sections)
            .await?;

        // Only send if there's meaningful activity data
        if !digest_data.has_data() {
            if !failed_sections.is_empty() {
                warn!(
                    failed_sections = ?failed_sections,
                    "Weekly digest aggregation failed and produced no data; skipping send"
                );
                return Ok(DigestDeliveryResult {
                    has_data: false,
                    delivered_channels: 0,
                    skipped_reason: Some("aggregation_failed".to_string()),
                    failed_sections,
                });
            }
            info!("No data available for weekly digest, skipping send");
            return Ok(DigestDeliveryResult {
                has_data: false,
                delivered_channels: 0,
                skipped_reason: Some("no_data".to_string()),
                failed_sections,
            });
        }

        let (delivered_channels, skipped_reason) = self.send_digest_email(digest_data).await?;

        Ok(DigestDeliveryResult {
            has_data: true,
            delivered_channels,
            skipped_reason,
            failed_sections,
        })
    }

    /// Aggregate all digest data from various services, recording any failed
    /// section or metric names instead of silently dropping errors.
    async fn aggregate_digest_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
        sections: DigestSections,
    ) -> Result<(WeeklyDigestData, Vec<String>)> {
        let mut digest = WeeklyDigestData::new(week_start, week_end);
        let mut failed_sections = Vec::new();

        // Get project name (if available)
        digest.project_name =
            record_section_result(self.get_project_name().await, "project_name", &mut failed_sections);

        // Aggregate data for each enabled section
        if sections.performance {
            digest.performance = record_section_result(
                self.aggregate_performance_data(week_start, week_end, &mut failed_sections)
                    .await,
                "performance",
                &mut failed_sections,
            );
        }

        if sections.deployments {
            digest.deployments = record_section_result(
                self.aggregate_deployment_data(week_start, week_end).await,
                "deployments",
                &mut failed_sections,
            );
        }

        if sections.errors {
            digest.errors = record_section_result(
                self.aggregate_error_data(week_start, week_end, &mut failed_sections)
                    .await,
                "errors",
                &mut failed_sections,
            );
        }

        if sections.funnels {
            digest.funnels = record_section_result(
                self.aggregate_funnel_data(week_start, week_end, &mut failed_sections)
                    .await,
                "funnels",
                &mut failed_sections,
            );
        }

        if sections.projects {
            digest.projects = record_section_result(
                self.aggregate_project_data(week_start, week_end).await,
                "projects",
                &mut failed_sections,
            )
            .unwrap_or_default();
        }

        // Build executive summary
        digest.executive_summary = self.build_executive_summary(&digest).await?;

        Ok((digest, failed_sections))
    }

    /// Get project name (first project if available)
    async fn get_project_name(&self) -> Result<String> {
        let project = projects::Entity::find()
            .filter(projects::Column::IsDeleted.eq(false))
            .order_by_asc(projects::Column::Id)
            .one(self.db.as_ref())
            .await
            .map_err(NotificationError::database("load the digest project name"))?;

        Ok(project
            .map(|p| p.name)
            .unwrap_or_else(|| "Web.Casa".to_string()))
    }

    /// Aggregate performance and analytics data
    async fn aggregate_performance_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
        failed_sections: &mut Vec<String>,
    ) -> Result<PerformanceData> {
        // Count unique sessions this week (distinct session_id in events)
        let total_visitors = events::Entity::find()
            .filter(events::Column::ProjectId.in_subquery(live_project_ids()))
            .filter(events::Column::Timestamp.between(week_start, week_end))
            .filter(events::Column::SessionId.is_not_null())
            .filter(events::Column::IsCrawler.eq(false))
            .select_only()
            .column(events::Column::SessionId)
            .distinct()
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database("count digest visitors"))?
            as i64;

        // Count page views (events)
        let page_views = events::Entity::find()
            .filter(events::Column::ProjectId.in_subquery(live_project_ids()))
            .filter(events::Column::Timestamp.between(week_start, week_end))
            .filter(events::Column::IsCrawler.eq(false))
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database("count digest page views"))?
            as i64;

        // Calculate previous week for comparison
        let prev_week_start = week_start - Duration::days(7);
        let prev_week_end = week_start;

        let prev_visitors = events::Entity::find()
            .filter(events::Column::ProjectId.in_subquery(live_project_ids()))
            .filter(events::Column::Timestamp.between(prev_week_start, prev_week_end))
            .filter(events::Column::SessionId.is_not_null())
            .filter(events::Column::IsCrawler.eq(false))
            .select_only()
            .column(events::Column::SessionId)
            .distinct()
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database(
                "count digest visitors for the previous week",
            ))? as i64;

        let week_over_week_change = if prev_visitors > 0 {
            ((total_visitors - prev_visitors) as f64 / prev_visitors as f64) * 100.0
        } else {
            0.0
        };

        let average_session_duration = record_section_result(
            self.query_average_session_duration(week_start, week_end)
                .await,
            "performance.average_session_duration",
            failed_sections,
        )
        .unwrap_or(0.0);
        let bounce_rate = record_section_result(
            self.query_bounce_rate(week_start, week_end).await,
            "performance.bounce_rate",
            failed_sections,
        )
        .unwrap_or(0.0);
        let top_pages = record_section_result(
            self.query_top_pages(week_start, week_end).await,
            "performance.top_pages",
            failed_sections,
        )
        .unwrap_or_default();
        let geographic_distribution = record_section_result(
            self.query_geographic_distribution(week_start, week_end, total_visitors)
                .await,
            "performance.geographic_distribution",
            failed_sections,
        )
        .unwrap_or_default();
        let visitor_trend = record_section_result(
            self.query_visitor_trend(week_start, week_end).await,
            "performance.visitor_trend",
            failed_sections,
        )
        .unwrap_or_default();

        Ok(PerformanceData {
            total_visitors,
            unique_sessions: total_visitors,
            page_views,
            average_session_duration,
            bounce_rate,
            top_pages,
            geographic_distribution,
            visitor_trend,
            week_over_week_change,
        })
    }

    /// Average session duration in minutes. A session's duration is the span
    /// from its first to its last event; sessions are then averaged.
    async fn query_average_session_duration(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<f64> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT COALESCE(AVG(session_seconds), 0)::float8 AS avg_seconds
            FROM (
                SELECT EXTRACT(EPOCH FROM (MAX(timestamp) - MIN(timestamp))) AS session_seconds
                FROM events
                WHERE timestamp BETWEEN $1 AND $2
                  AND session_id IS NOT NULL
                  AND is_crawler = false
                  AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
                GROUP BY session_id
            ) s
            "#,
            r#"
            SELECT CAST(COALESCE(AVG(session_seconds), 0.0) AS REAL) AS avg_seconds
            FROM (
                SELECT (julianday(MAX(timestamp)) - julianday(MIN(timestamp))) * 86400.0 AS session_seconds
                FROM events
                WHERE timestamp BETWEEN ?1 AND ?2
                  AND session_id IS NOT NULL
                  AND is_crawler = 0
                  AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
                GROUP BY session_id
            ) s
            "#,
            [week_start.into(), week_end.into()],
        );

        let avg_seconds: f64 = match self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(NotificationError::database(
                "query the digest session duration",
            ))? {
            Some(row) => row
                .try_get("", "avg_seconds")
                .map_err(NotificationError::database(
                    "decode the digest session duration",
                ))?,
            None => 0.0,
        };

        Ok(avg_seconds / 60.0)
    }

    /// Bounce rate: percentage of sessions whose entry event is flagged as a
    /// bounce (single-interaction session).
    async fn query_bounce_rate(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<f64> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                COUNT(*) FILTER (WHERE bounced)::float8 AS bounced,
                COUNT(*)::float8 AS total
            FROM (
                SELECT bool_or(is_bounce) AS bounced
                FROM events
                WHERE timestamp BETWEEN $1 AND $2
                  AND session_id IS NOT NULL
                  AND is_crawler = false
                  AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
                GROUP BY session_id
            ) s
            "#,
            r#"
            SELECT
                CAST(COALESCE(SUM(CASE WHEN bounced = 1 THEN 1 ELSE 0 END), 0) AS REAL) AS bounced,
                CAST(COUNT(*) AS REAL) AS total
            FROM (
                SELECT MAX(CASE WHEN is_bounce = 1 THEN 1 ELSE 0 END) AS bounced
                FROM events
                WHERE timestamp BETWEEN ?1 AND ?2
                  AND session_id IS NOT NULL
                  AND is_crawler = 0
                  AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
                GROUP BY session_id
            ) s
            "#,
            [week_start.into(), week_end.into()],
        );

        if let Some(row) = self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(NotificationError::database("query the digest bounce rate"))?
        {
            let bounced: f64 = row
                .try_get("", "bounced")
                .map_err(NotificationError::database("decode the digest bounced count"))?;
            let total: f64 = row
                .try_get("", "total")
                .map_err(NotificationError::database("decode the digest session count"))?;
            if total > 0.0 {
                return Ok((bounced / total) * 100.0);
            }
        }
        Ok(0.0)
    }

    /// Top pages by view count for the week (max 5).
    async fn query_top_pages(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<Vec<TopPage>> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                page_path,
                COUNT(*)::bigint AS views,
                COUNT(DISTINCT session_id)::bigint AS unique_visitors
            FROM events
            WHERE timestamp BETWEEN $1 AND $2
              AND is_crawler = false
              AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            GROUP BY page_path
            ORDER BY views DESC
            LIMIT 5
            "#,
            r#"
            SELECT
                page_path,
                COUNT(*) AS views,
                COUNT(DISTINCT session_id) AS unique_visitors
            FROM events
            WHERE timestamp BETWEEN ?1 AND ?2
              AND is_crawler = 0
              AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            GROUP BY page_path
            ORDER BY views DESC
            LIMIT 5
            "#,
            [week_start.into(), week_end.into()],
        );

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(NotificationError::database("query the digest top pages"))?;
        let mut pages = Vec::with_capacity(rows.len());
        for row in rows {
            pages.push(TopPage {
                path: row
                    .try_get("", "page_path")
                    .map_err(NotificationError::database("decode digest top page path"))?,
                views: row
                    .try_get("", "views")
                    .map_err(NotificationError::database("decode digest top page views"))?,
                unique_visitors: row
                    .try_get("", "unique_visitors")
                    .map_err(NotificationError::database("decode digest top page visitors"))?,
            });
        }
        Ok(pages)
    }

    /// Top countries by visitor count for the week (max 5), with each
    /// country's share of `total_visitors`.
    async fn query_geographic_distribution(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
        total_visitors: i64,
    ) -> Result<Vec<GeographicData>> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                g.country AS country,
                COUNT(DISTINCT e.session_id)::bigint AS visitors
            FROM events e
            JOIN ip_geolocations g ON g.id = e.ip_geolocation_id
            WHERE e.timestamp BETWEEN $1 AND $2
              AND e.session_id IS NOT NULL
              AND e.is_crawler = false
              AND e.project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            GROUP BY g.country
            ORDER BY visitors DESC
            LIMIT 5
            "#,
            r#"
            SELECT
                g.country AS country,
                COUNT(DISTINCT e.session_id) AS visitors
            FROM events e
            JOIN ip_geolocations g ON g.id = e.ip_geolocation_id
            WHERE e.timestamp BETWEEN ?1 AND ?2
              AND e.session_id IS NOT NULL
              AND e.is_crawler = 0
              AND e.project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            GROUP BY g.country
            ORDER BY visitors DESC
            LIMIT 5
            "#,
            [week_start.into(), week_end.into()],
        );

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(NotificationError::database("query the digest geography"))?;
        let mut countries = Vec::with_capacity(rows.len());
        for row in rows {
            let visitors: i64 = row
                .try_get("", "visitors")
                .map_err(NotificationError::database("decode digest country visitors"))?;
            let percentage = if total_visitors > 0 {
                (visitors as f64 / total_visitors as f64) * 100.0
            } else {
                0.0
            };
            countries.push(GeographicData {
                country: row
                    .try_get("", "country")
                    .map_err(NotificationError::database("decode digest country name"))?,
                visitors,
                percentage,
            });
        }
        Ok(countries)
    }

    /// Daily unique-session counts across the digest window, for the trend
    /// sparkline.
    async fn query_visitor_trend(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<Vec<TrendPoint>> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                date_trunc('day', timestamp) AS day,
                COUNT(DISTINCT session_id)::bigint AS visitors
            FROM events
            WHERE timestamp BETWEEN $1 AND $2
              AND session_id IS NOT NULL
              AND is_crawler = false
              AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            GROUP BY day
            ORDER BY day ASC
            "#,
            r#"
            SELECT
                strftime('%Y-%m-%d', timestamp) AS day,
                COUNT(DISTINCT session_id) AS visitors
            FROM events
            WHERE timestamp BETWEEN ?1 AND ?2
              AND session_id IS NOT NULL
              AND is_crawler = 0
              AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            GROUP BY day
            ORDER BY day ASC
            "#,
            [week_start.into(), week_end.into()],
        );

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(NotificationError::database(
                "query the digest visitor trend",
            ))?;
        let mut points = Vec::with_capacity(rows.len());
        for row in rows {
            points.push(TrendPoint {
                date: get_digest_datetime(&row, "day", "decode digest visitor trend day")?,
                value: row
                    .try_get("", "visitors")
                    .map_err(NotificationError::database(
                        "decode digest visitor trend count",
                    ))?,
            });
        }
        Ok(points)
    }

    /// Aggregate deployment and infrastructure data
    async fn aggregate_deployment_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<DeploymentData> {
        // Count total deployments
        let total_deployments = deployments::Entity::find()
            .filter(deployments::Column::CreatedAt.between(week_start, week_end))
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database("count digest deployments"))?
            as i64;

        // Count successful vs failed deployments
        let successful_deployments = deployments::Entity::find()
            .filter(deployments::Column::CreatedAt.between(week_start, week_end))
            .filter(deployments::Column::State.eq("completed"))
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database(
                "count successful digest deployments",
            ))? as i64;

        let failed_deployments = deployments::Entity::find()
            .filter(deployments::Column::CreatedAt.between(week_start, week_end))
            .filter(deployments::Column::State.eq("failed"))
            .count(self.db.as_ref())
            .await
            .map_err(NotificationError::database(
                "count failed digest deployments",
            ))? as i64;

        let success_rate = if total_deployments > 0 {
            (successful_deployments as f64 / total_deployments as f64) * 100.0
        } else {
            0.0
        };

        Ok(DeploymentData {
            total_deployments,
            successful_deployments,
            failed_deployments,
            success_rate,
            average_duration: 0.0,
            preview_environments_created: 0,
            preview_environments_destroyed: 0,
            most_active_projects: vec![],
            deployment_trend: vec![],
        })
    }

    /// Aggregate error and reliability data from `error_events`,
    /// `error_groups`, and `external_service_health_checks`.
    async fn aggregate_error_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
        failed_sections: &mut Vec<String>,
    ) -> Result<ErrorData> {
        // Total error events captured in the window.
        let total_errors = record_section_result(
            error_events::Entity::find()
                .filter(error_events::Column::ProjectId.in_subquery(live_project_ids()))
                .filter(error_events::Column::Timestamp.between(week_start, week_end))
                .count(self.db.as_ref())
                .await
                .map_err(NotificationError::database("count digest error events"))
                .map(|count| count as i64),
            "errors.total_errors",
            failed_sections,
        )
        .unwrap_or(0);

        // Error groups first seen this week — "new error types".
        // Query via raw SQL so Sea-ORM does not emit `select_as = "FLOAT4[]"`
        // for `error_groups.embedding`, which Turso/SQLite rejects.
        let new_error_types = record_section_result(
            self.query_new_error_types(week_start, week_end).await,
            "errors.new_error_types",
            failed_sections,
        )
        .unwrap_or(0);

        // Distinct visitors affected by errors this week.
        let affected_users = record_section_result(
            error_events::Entity::find()
                .filter(error_events::Column::ProjectId.in_subquery(live_project_ids()))
                .filter(error_events::Column::Timestamp.between(week_start, week_end))
                .filter(error_events::Column::VisitorId.is_not_null())
                .select_only()
                .column(error_events::Column::VisitorId)
                .distinct()
                .count(self.db.as_ref())
                .await
                .map_err(NotificationError::database(
                    "count users affected by digest errors",
                ))
                .map(|count| count as i64),
            "errors.affected_users",
            failed_sections,
        )
        .unwrap_or(0);

        // Most common errors this week, grouped by error group.
        let most_common_errors = record_section_result(
            self.query_most_common_errors(week_start, week_end).await,
            "errors.most_common_errors",
            failed_sections,
        )
        .unwrap_or_default();

        // Daily error counts for the trend sparkline.
        let error_trend = record_section_result(
            self.query_error_trend(week_start, week_end).await,
            "errors.error_trend",
            failed_sections,
        )
        .unwrap_or_default();

        // Health-check based uptime. `external_service_health_checks.status`
        // is "operational" | "degraded" | "down". Uptime = share of checks
        // that were operational; failed = degraded + down. A week with no
        // checks has no uptime figure: reporting 100% would claim the
        // services were verified up when nothing looked at them.
        let (uptime_percentage, failed_health_checks) = record_section_result(
            self.query_health_check_uptime(week_start, week_end).await,
            "errors.health_checks",
            failed_sections,
        )
        .unwrap_or((None, 0));

        // Error rate: errors per 1,000 non-crawler page views this week. Gives
        // the number meaning relative to traffic instead of a raw count.
        let page_views = record_section_result(
            events::Entity::find()
                .filter(events::Column::ProjectId.in_subquery(live_project_ids()))
                .filter(events::Column::Timestamp.between(week_start, week_end))
                .filter(events::Column::IsCrawler.eq(false))
                .count(self.db.as_ref())
                .await
                .map_err(NotificationError::database(
                    "count digest page views for the error rate",
                ))
                .map(|count| count as i64),
            "errors.page_views",
            failed_sections,
        )
        .unwrap_or(0);
        let error_rate = if page_views > 0 {
            (total_errors as f64 / page_views as f64) * 1000.0
        } else {
            0.0
        };

        Ok(ErrorData {
            total_errors,
            error_rate,
            new_error_types,
            most_common_errors,
            affected_users,
            error_trend,
            uptime_percentage,
            failed_health_checks,
        })
    }

    /// Count error groups first seen within the digest window across live projects.
    async fn query_new_error_types(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<i64> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT COUNT(*)::bigint AS count
            FROM error_groups
            WHERE first_seen BETWEEN $1 AND $2
              AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            "#,
            r#"
            SELECT COUNT(*) AS count
            FROM error_groups
            WHERE first_seen BETWEEN ?1 AND ?2
              AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            "#,
            [week_start.into(), week_end.into()],
        );
        match self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(NotificationError::database("count new digest error groups"))?
        {
            Some(row) => row
                .try_get("", "count")
                .map_err(NotificationError::database("decode new digest error groups")),
            None => Ok(0),
        }
    }

    /// Operational percentage and failed count from `external_service_health_checks`.
    async fn query_health_check_uptime(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<(Option<f64>, i64)> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                COUNT(*) FILTER (WHERE status = 'operational')::float8 AS operational,
                COUNT(*) FILTER (WHERE status <> 'operational')::bigint AS failed,
                COUNT(*)::float8 AS total
            FROM external_service_health_checks
            WHERE checked_at BETWEEN $1 AND $2
            "#,
            r#"
            SELECT
                CAST(COALESCE(SUM(CASE WHEN status = 'operational' THEN 1 ELSE 0 END), 0) AS REAL) AS operational,
                COALESCE(SUM(CASE WHEN status <> 'operational' THEN 1 ELSE 0 END), 0) AS failed,
                CAST(COUNT(*) AS REAL) AS total
            FROM external_service_health_checks
            WHERE checked_at BETWEEN ?1 AND ?2
            "#,
            [week_start.into(), week_end.into()],
        );
        match self
            .db
            .query_one_raw(stmt)
            .await
            .map_err(NotificationError::database("query digest health check uptime"))?
        {
            Some(row) => {
                let operational: f64 = row
                    .try_get("", "operational")
                    .map_err(NotificationError::database(
                        "decode digest operational health checks",
                    ))?;
                let failed: i64 = row
                    .try_get("", "failed")
                    .map_err(NotificationError::database(
                        "decode digest failed health checks",
                    ))?;
                let total: f64 = row
                    .try_get("", "total")
                    .map_err(NotificationError::database(
                        "decode digest total health checks",
                    ))?;
                if total > 0.0 {
                    Ok((Some((operational / total) * 100.0), failed))
                } else {
                    Ok((None, 0))
                }
            }
            None => Ok((None, 0)),
        }
    }

    /// Top error groups by event count this week (max 5).
    async fn query_most_common_errors(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<Vec<CommonError>> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                g.title AS error_type,
                COUNT(e.id)::bigint AS count,
                MIN(e.timestamp) AS first_occurrence,
                MAX(e.timestamp) AS last_occurrence,
                COUNT(DISTINCT e.visitor_id)::bigint AS affected_sessions
            FROM error_events e
            JOIN error_groups g ON g.id = e.error_group_id
            WHERE e.timestamp BETWEEN $1 AND $2
              AND e.project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            GROUP BY g.id, g.title
            ORDER BY count DESC
            LIMIT 5
            "#,
            r#"
            SELECT
                g.title AS error_type,
                COUNT(e.id) AS count,
                MIN(e.timestamp) AS first_occurrence,
                MAX(e.timestamp) AS last_occurrence,
                COUNT(DISTINCT e.visitor_id) AS affected_sessions
            FROM error_events e
            JOIN error_groups g ON g.id = e.error_group_id
            WHERE e.timestamp BETWEEN ?1 AND ?2
              AND e.project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            GROUP BY g.id, g.title
            ORDER BY count DESC
            LIMIT 5
            "#,
            [week_start.into(), week_end.into()],
        );

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(NotificationError::database(
                "query the most common digest errors",
            ))?;
        let mut errors = Vec::with_capacity(rows.len());
        for row in rows {
            errors.push(CommonError {
                error_type: row
                    .try_get("", "error_type")
                    .map_err(NotificationError::database("decode digest error type"))?,
                count: row
                    .try_get("", "count")
                    .map_err(NotificationError::database("decode digest error count"))?,
                first_occurrence: get_digest_datetime(
                    &row,
                    "first_occurrence",
                    "decode digest error first_occurrence",
                )?,
                last_occurrence: get_digest_datetime(
                    &row,
                    "last_occurrence",
                    "decode digest error last_occurrence",
                )?,
                affected_sessions: row
                    .try_get("", "affected_sessions")
                    .map_err(NotificationError::database(
                        "decode digest error affected_sessions",
                    ))?,
            });
        }
        Ok(errors)
    }

    /// Daily error-event counts across the digest window.
    async fn query_error_trend(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<Vec<TrendPoint>> {
        let stmt = digest_statement(
            self.db.get_database_backend(),
            r#"
            SELECT
                date_trunc('day', timestamp) AS day,
                COUNT(*)::bigint AS errors
            FROM error_events
            WHERE timestamp BETWEEN $1 AND $2
              AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
            GROUP BY day
            ORDER BY day ASC
            "#,
            r#"
            SELECT
                strftime('%Y-%m-%d', timestamp) AS day,
                COUNT(*) AS errors
            FROM error_events
            WHERE timestamp BETWEEN ?1 AND ?2
              AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
            GROUP BY day
            ORDER BY day ASC
            "#,
            [week_start.into(), week_end.into()],
        );

        let rows = self
            .db
            .query_all_raw(stmt)
            .await
            .map_err(NotificationError::database("query the digest error trend"))?;
        let mut points = Vec::with_capacity(rows.len());
        for row in rows {
            points.push(TrendPoint {
                date: get_digest_datetime(&row, "day", "decode digest error trend day")?,
                value: row
                    .try_get("", "errors")
                    .map_err(NotificationError::database("decode digest error trend count"))?,
            });
        }
        Ok(points)
    }

    /// Aggregate funnel and conversion data from `funnels` / `funnel_steps`.
    ///
    /// For each active funnel, a session "enters" if it fired the first step's
    /// event and "completes" if it also fired the last step's event within the
    /// window. Conversion is completions / entries, compared against the prior
    /// week for the trend.
    async fn aggregate_funnel_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
        failed_sections: &mut Vec<String>,
    ) -> Result<FunnelData> {
        let funnels = funnels::Entity::find()
            .filter(funnels::Column::IsActive.eq(true))
            .filter(funnels::Column::ProjectId.in_subquery(live_project_ids()))
            .all(self.db.as_ref())
            .await
            .map_err(NotificationError::database("load digest funnels"))?;

        let total_funnels = funnels.len() as i64;
        let prev_week_start = week_start - Duration::days(7);

        let mut funnel_stats = Vec::new();
        for funnel in funnels {
            let steps = funnel_steps::Entity::find()
                .filter(funnel_steps::Column::FunnelId.eq(funnel.id))
                .order_by_asc(funnel_steps::Column::StepOrder)
                .all(self.db.as_ref())
                .await
                .map_err(|source| NotificationError::DigestFunnelQuery {
                    funnel_id: funnel.id,
                    metric: "funnel steps",
                    source,
                })?;

            // A funnel needs at least one step to be measurable.
            let Some(first_step) = steps.first() else {
                continue;
            };
            let last_step = steps.last().unwrap_or(first_step);

            let (entries, completions) = record_section_result(
                self.funnel_entries_completions(
                    funnel.id,
                    funnel.project_id,
                    &first_step.event_name,
                    &last_step.event_name,
                    week_start,
                    week_end,
                )
                .await,
                "funnels.entries_completions",
                failed_sections,
            )
            .unwrap_or((0, 0));

            let (prev_entries, prev_completions) = record_section_result(
                self.funnel_entries_completions(
                    funnel.id,
                    funnel.project_id,
                    &first_step.event_name,
                    &last_step.event_name,
                    prev_week_start,
                    week_start,
                )
                .await,
                "funnels.previous_entries_completions",
                failed_sections,
            )
            .unwrap_or((0, 0));

            let completion_rate = if entries > 0 {
                (completions as f64 / entries as f64) * 100.0
            } else {
                0.0
            };
            let prev_rate = if prev_entries > 0 {
                (prev_completions as f64 / prev_entries as f64) * 100.0
            } else {
                0.0
            };
            let week_over_week_change = completion_rate - prev_rate;

            funnel_stats.push(FunnelStat {
                funnel_name: funnel.name,
                completion_rate,
                drop_off_rate: 100.0 - completion_rate,
                week_over_week_change,
                total_entries: entries,
                total_completions: completions,
            });
        }

        // Most-trafficked funnels first.
        funnel_stats.sort_by_key(|f| std::cmp::Reverse(f.total_entries));

        Ok(FunnelData {
            total_funnels,
            funnel_stats,
        })
    }

    /// Count sessions in `project_id` that entered (fired `first_event`) and
    /// completed (also fired `last_event`) a funnel within `[start, end)`.
    async fn funnel_entries_completions(
        &self,
        funnel_id: i32,
        project_id: i32,
        first_event: &str,
        last_event: &str,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<(i64, i64)> {
        // Single funnel-step funnels: entry == completion.
        let same_step = first_event == last_event;
        let backend = self.db.get_database_backend();
        let same_step_value: Value = match backend {
            DatabaseBackend::Sqlite => i64::from(same_step).into(),
            _ => same_step.into(),
        };

        let stmt = digest_statement(
            backend,
            r#"
            WITH entered AS (
                SELECT DISTINCT session_id
                FROM events
                WHERE timestamp >= $1 AND timestamp < $2
                  AND session_id IS NOT NULL
                  AND is_crawler = false
                  AND project_id = $6
                  AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
                  AND COALESCE(event_name, event_type) = $3
            ),
            completed AS (
                SELECT DISTINCT session_id
                FROM events
                WHERE timestamp >= $1 AND timestamp < $2
                  AND session_id IS NOT NULL
                  AND is_crawler = false
                  AND project_id = $6
                  AND project_id IN (SELECT id FROM projects WHERE NOT is_deleted)
                  AND COALESCE(event_name, event_type) = $4
            )
            SELECT
                (SELECT COUNT(*) FROM entered)::bigint AS entries,
                (SELECT COUNT(*) FROM entered e
                    WHERE $5 OR e.session_id IN (SELECT session_id FROM completed))::bigint
                    AS completions
            "#,
            r#"
            WITH entered AS (
                SELECT DISTINCT session_id
                FROM events
                WHERE timestamp >= ?1 AND timestamp < ?2
                  AND session_id IS NOT NULL
                  AND is_crawler = 0
                  AND project_id = ?6
                  AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
                  AND COALESCE(event_name, event_type) = ?3
            ),
            completed AS (
                SELECT DISTINCT session_id
                FROM events
                WHERE timestamp >= ?1 AND timestamp < ?2
                  AND session_id IS NOT NULL
                  AND is_crawler = 0
                  AND project_id = ?6
                  AND project_id IN (SELECT id FROM projects WHERE is_deleted = 0)
                  AND COALESCE(event_name, event_type) = ?4
            )
            SELECT
                (SELECT COUNT(*) FROM entered) AS entries,
                (SELECT COUNT(*) FROM entered e
                    WHERE ?5 = 1 OR e.session_id IN (SELECT session_id FROM completed))
                    AS completions
            "#,
            [
                start.into(),
                end.into(),
                first_event.into(),
                last_event.into(),
                same_step_value,
                project_id.into(),
            ],
        );

        if let Some(row) = self.db.query_one_raw(stmt).await.map_err(|source| {
            NotificationError::DigestFunnelQuery {
                funnel_id,
                metric: "entries and completions",
                source,
            }
        })? {
            let entries: i64 =
                row.try_get("", "entries")
                    .map_err(|source| NotificationError::DigestFunnelQuery {
                        funnel_id,
                        metric: "entries",
                        source,
                    })?;
            let completions: i64 =
                row.try_get("", "completions")
                    .map_err(|source| NotificationError::DigestFunnelQuery {
                        funnel_id,
                        metric: "completions",
                        source,
                    })?;
            return Ok((entries, completions));
        }
        Ok((0, 0))
    }

    /// Aggregate individual project statistics
    async fn aggregate_project_data(
        &self,
        week_start: DateTime<Utc>,
        week_end: DateTime<Utc>,
    ) -> Result<Vec<ProjectStats>> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        use webcasa_entities::{deployments, events, projects};

        // Live projects only: one being deleted is fenced first.
        let all_projects = projects::Entity::find()
            .filter(projects::Column::IsDeleted.eq(false))
            .all(self.db.as_ref())
            .await
            .map_err(NotificationError::database("load digest projects"))?;

        let mut project_stats = Vec::new();

        for project in all_projects {
            // Count unique sessions for this project
            let visitors = events::Entity::find()
                .filter(events::Column::ProjectId.eq(project.id))
                .filter(events::Column::Timestamp.between(week_start, week_end))
                .filter(events::Column::SessionId.is_not_null())
                .filter(events::Column::IsCrawler.eq(false))
                .select_only()
                .column(events::Column::SessionId)
                .distinct()
                .count(self.db.as_ref())
                .await
                .map_err(|source| NotificationError::DigestProjectQuery {
                    project_id: project.id,
                    metric: "unique sessions",
                    source,
                })? as i64;

            // Count page views for this project
            let page_views = events::Entity::find()
                .filter(events::Column::ProjectId.eq(project.id))
                .filter(events::Column::Timestamp.between(week_start, week_end))
                .filter(events::Column::IsCrawler.eq(false))
                .count(self.db.as_ref())
                .await
                .map_err(|source| NotificationError::DigestProjectQuery {
                    project_id: project.id,
                    metric: "page views",
                    source,
                })? as i64;

            // Count deployments for this project
            let deployment_count = deployments::Entity::find()
                .filter(deployments::Column::ProjectId.eq(project.id))
                .filter(deployments::Column::CreatedAt.between(week_start, week_end))
                .count(self.db.as_ref())
                .await
                .map_err(|source| NotificationError::DigestProjectQuery {
                    project_id: project.id,
                    metric: "deployments",
                    source,
                })? as i64;

            // Calculate previous week visitors for trend
            let prev_week_start = week_start - Duration::days(7);
            let prev_week_end = week_start;

            let prev_visitors = events::Entity::find()
                .filter(events::Column::ProjectId.eq(project.id))
                .filter(events::Column::Timestamp.between(prev_week_start, prev_week_end))
                .filter(events::Column::SessionId.is_not_null())
                .filter(events::Column::IsCrawler.eq(false))
                .select_only()
                .column(events::Column::SessionId)
                .distinct()
                .count(self.db.as_ref())
                .await
                .map_err(|source| NotificationError::DigestProjectQuery {
                    project_id: project.id,
                    metric: "previous week sessions",
                    source,
                })? as i64;

            let week_over_week_change = if prev_visitors > 0 {
                ((visitors - prev_visitors) as f64 / prev_visitors as f64) * 100.0
            } else if visitors > 0 {
                100.0 // If we had 0 before and now have some, that's 100% increase
            } else {
                0.0
            };

            // Only include projects that have activity
            if visitors > 0 || page_views > 0 || deployment_count > 0 {
                project_stats.push(ProjectStats {
                    project_id: project.id,
                    project_name: project.name.clone(),
                    project_slug: project.slug.clone(),
                    visitors,
                    page_views,
                    unique_sessions: visitors, // Same as visitors (unique sessions)
                    deployments: deployment_count,
                    week_over_week_change,
                });
            }
        }

        // Sort projects by visitors (most active first)
        project_stats.sort_by_key(|p| std::cmp::Reverse(p.visitors));

        Ok(project_stats)
    }

    /// Build executive summary from aggregated data
    async fn build_executive_summary(&self, digest: &WeeklyDigestData) -> Result<ExecutiveSummary> {
        let total_visitors = digest
            .performance
            .as_ref()
            .map(|p| p.total_visitors)
            .unwrap_or(0);

        let visitor_change_percent = digest
            .performance
            .as_ref()
            .map(|p| p.week_over_week_change)
            .unwrap_or(0.0);

        let total_deployments = digest
            .deployments
            .as_ref()
            .map(|d| d.total_deployments)
            .unwrap_or(0);

        let failed_deployments = digest
            .deployments
            .as_ref()
            .map(|d| d.failed_deployments)
            .unwrap_or(0);

        let new_errors = digest
            .errors
            .as_ref()
            .map(|e| e.new_error_types)
            .unwrap_or(0);

        let uptime_percent = digest.errors.as_ref().and_then(|e| e.uptime_percentage);

        Ok(ExecutiveSummary {
            total_visitors,
            visitor_change_percent,
            total_deployments,
            failed_deployments,
            new_errors,
            uptime_percent,
        })
    }

    /// Send digest email using notification service and report delivery count.
    async fn send_digest_email(&self, digest: WeeklyDigestData) -> Result<(usize, Option<String>)> {
        let subject = format!(
            "📊 Weekly Digest - {} to {}",
            digest.week_start.format("%b %d"),
            digest.week_end.format("%b %d, %Y")
        );

        let html_body = super::templates::render_html_template(&digest)?;
        let text_body = super::templates::render_text_template(&digest)?;

        // Create notification with HTML body (email provider will handle it)
        let notification = Notification {
            id: uuid::Uuid::new_v4().to_string(),
            title: subject,
            message: html_body,
            notification_type: NotificationType::Info,
            priority: NotificationPriority::Normal,
            severity: None,
            timestamp: Utc::now(),
            metadata: [("text_body".to_string(), text_body)].into_iter().collect(),
            bypass_throttling: true, // Weekly digest should always send
        };

        let delivery = self
            .notification_service
            .deliver_notification(notification)
            .await
            .map_err(|e| {
                error!("Failed to send weekly digest email: {}", e);
                NotificationError::DigestSend {
                    source: Box::new(e),
                }
            })?;

        match delivery {
            Delivery::Sent { accepted, .. } if accepted > 0 => {
                info!(
                    delivered_channels = accepted,
                    "Weekly digest email sent successfully"
                );
                Ok((accepted, None))
            }
            Delivery::Sent { attempted: 0, .. } => {
                warn!("Weekly digest was generated, but no notification channels are configured");
                Ok((0, Some("no_channels".to_string())))
            }
            Delivery::Sent { attempted, .. } => {
                warn!(
                    attempted_channels = attempted,
                    "Weekly digest was generated, but all configured notification channels failed to deliver"
                );
                Ok((0, Some("delivery_failed".to_string())))
            }
            Delivery::Batched => {
                warn!("Weekly digest delivery was suppressed by batching");
                Ok((0, Some("batched".to_string())))
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{ActiveModelTrait, Set};
    use webcasa_core::EncryptionService;
    use webcasa_entities::{deployments, environments, events, projects, users};
    use webcasa_test_utils::TestDatabase;

    async fn setup_test_service() -> Result<(DigestService, TestDatabase), String> {
        let test_db = TestDatabase::with_migrations()
            .await
            .map_err(|error| format!("Failed to create test database: {error}"))?;

        let encryption_key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        let encryption_service = Arc::new(
            EncryptionService::new(encryption_key).expect("Failed to create encryption service"),
        );

        let notification_service = Arc::new(NotificationService::new(
            test_db.connection_arc(),
            encryption_service,
        ));

        let digest_service = DigestService::new(test_db.connection_arc(), notification_service);

        Ok((digest_service, test_db))
    }

    macro_rules! setup_test_service_or_skip {
        () => {
            match setup_test_service().await {
                Ok(setup) => setup,
                Err(error) => {
                    if webcasa_test_utils::is_container_runtime_unavailable(&error) {
                        eprintln!("Skipping Docker-dependent digest test: {error}");
                        return;
                    }
                    panic!("Failed to set up digest test database: {error}");
                }
            }
        };
    }

    async fn insert_test_error_group(
        db: &DatabaseConnection,
        project_id: i32,
        title: &str,
        error_type: &str,
        first_seen: DateTime<Utc>,
        last_seen: DateTime<Utc>,
        total_count: i32,
    ) -> i32 {
        // Explicit column list avoids Sea-ORM's `select_as = "FLOAT4[]"` on
        // `error_groups.embedding`, which Turso/SQLite rejects on RETURNING *.
        let stmt = Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "INSERT INTO error_groups \
                 (title, error_type, first_seen, last_seen, total_count, status, \
                  ignore_user_count, ignore_forever, resolved_in_next_release, \
                  issue_type, project_id, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, 'unresolved', 0, 0, 0, 'error', ?6, ?7, ?8) \
             RETURNING id",
            [
                title.into(),
                error_type.into(),
                first_seen.into(),
                last_seen.into(),
                total_count.into(),
                project_id.into(),
                first_seen.into(),
                last_seen.into(),
            ],
        );
        db.query_one_raw(stmt)
            .await
            .expect("insert error group")
            .expect("error group id row")
            .try_get("", "id")
            .expect("decode error group id")
    }

    #[tokio::test]
    async fn test_generate_weekly_digest_empty_data() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);
        let sections = DigestSections::default();

        let (digest, failed_sections) = service
            .aggregate_digest_data(week_start, now, sections)
            .await
            .expect("Failed to aggregate digest data");

        // Should have basic structure even with no data
        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(digest.week_start, week_start);
        assert!(!digest.has_data());
        assert_eq!(digest.executive_summary.total_visitors, 0);
        assert_eq!(digest.executive_summary.total_deployments, 0);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_performance_data_empty() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);
        let mut failed_sections = Vec::new();

        let perf = service
            .aggregate_performance_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate performance data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(perf.total_visitors, 0);
        assert_eq!(perf.page_views, 0);
        assert_eq!(perf.average_session_duration, 0.0);
        assert_eq!(perf.bounce_rate, 0.0);
        assert!(perf.top_pages.is_empty());
        assert!(perf.geographic_distribution.is_empty());
        assert!(perf.visitor_trend.is_empty());
        assert_eq!(perf.week_over_week_change, 0.0);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_deployment_data_empty() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let deploy = service
            .aggregate_deployment_data(week_start, now)
            .await
            .expect("Failed to aggregate deployment data");

        assert_eq!(deploy.total_deployments, 0);
        assert_eq!(deploy.successful_deployments, 0);
        assert_eq!(deploy.failed_deployments, 0);
        assert_eq!(deploy.success_rate, 0.0);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_project_data_empty() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let projects = service
            .aggregate_project_data(week_start, now)
            .await
            .expect("Failed to aggregate project data");

        assert_eq!(projects.len(), 0);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_digest_has_data() {
        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Empty digest
        let empty_digest = WeeklyDigestData::new(week_start, now);
        assert!(!empty_digest.has_data());

        // Digest with performance data
        let mut digest_with_data = WeeklyDigestData::new(week_start, now);
        digest_with_data.performance = Some(PerformanceData {
            total_visitors: 100,
            unique_sessions: 100,
            page_views: 500,
            average_session_duration: 5.0,
            bounce_rate: 30.0,
            top_pages: vec![],
            geographic_distribution: vec![],
            visitor_trend: vec![],
            week_over_week_change: 10.0,
        });
        assert!(digest_with_data.has_data());
    }

    #[tokio::test]
    async fn test_executive_summary_calculation() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let mut digest = WeeklyDigestData::new(week_start, now);
        digest.performance = Some(PerformanceData {
            total_visitors: 1234,
            unique_sessions: 1234,
            page_views: 5678,
            average_session_duration: 5.5,
            bounce_rate: 25.0,
            top_pages: vec![],
            geographic_distribution: vec![],
            visitor_trend: vec![],
            week_over_week_change: 15.0,
        });

        digest.deployments = Some(DeploymentData {
            total_deployments: 45,
            successful_deployments: 42,
            failed_deployments: 3,
            success_rate: 93.3,
            average_duration: 2.5,
            preview_environments_created: 10,
            preview_environments_destroyed: 8,
            most_active_projects: vec![],
            deployment_trend: vec![],
        });

        let summary = service
            .build_executive_summary(&digest)
            .await
            .expect("Failed to build executive summary");

        assert_eq!(summary.total_visitors, 1234);
        assert_eq!(summary.visitor_change_percent, 15.0);
        assert_eq!(summary.total_deployments, 45);
        assert_eq!(summary.failed_deployments, 3);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    // Integration tests with real data
    #[tokio::test]
    async fn test_aggregate_performance_with_real_sessions() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Create test project first
        let project = projects::ActiveModel {
            name: Set("test-project".to_string()),
            slug: Set("test-project".to_string()),
            repo_name: Set("test-repo".to_string()),
            repo_owner: Set("test-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        // Create test environment
        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        // Create a deployment first for events to reference
        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("deployment-test".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let deployment = deployment.insert(test_db.connection()).await.unwrap();

        // Create test events with session_id in current week (5 unique sessions)
        for i in 0..5 {
            let event = events::ActiveModel {
                timestamp: Set(now - Duration::hours(i as i64)),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(format!("session_{}", i))),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                is_entry: Set(true),
                is_exit: Set(false),
                is_bounce: Set(false),
                event_type: Set("pageview".to_string()),
                is_crawler: Set(false),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        // Create test events in previous week (3 unique sessions)
        for i in 0..3 {
            let event = events::ActiveModel {
                timestamp: Set(week_start - Duration::hours((i + 1) as i64)),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(format!("prev_session_{}", i))),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                is_entry: Set(true),
                is_exit: Set(false),
                is_bounce: Set(false),
                event_type: Set("pageview".to_string()),
                is_crawler: Set(false),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        let mut failed_sections = Vec::new();
        let perf = service
            .aggregate_performance_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate performance data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(perf.total_visitors, 5);
        assert_eq!(perf.unique_sessions, 5);
        assert_eq!(perf.page_views, 5); // 5 events this week

        // Week over week change: (5 - 3) / 3 * 100 = 66.67%
        assert!((perf.week_over_week_change - 66.67).abs() < 0.1);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    /// A deleted project's telemetry stays on disk until the background
    /// purge removes it, and a project being torn down is fenced first:
    /// neither may show up in the digest.
    #[tokio::test]
    async fn test_digest_ignores_deleted_and_fenced_projects() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let insert_project = |slug: &'static str, is_deleted: bool| projects::ActiveModel {
            name: Set(slug.to_string()),
            slug: Set(slug.to_string()),
            repo_name: Set("test-repo".to_string()),
            repo_owner: Set("test-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            is_deleted: Set(is_deleted),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let live = insert_project("live-project", false)
            .insert(test_db.connection())
            .await
            .unwrap();
        let fenced = insert_project("fenced-project", true)
            .insert(test_db.connection())
            .await
            .unwrap();
        // Embedded Turso enforces `events.project_id -> projects.id` under
        // `PRAGMA foreign_keys = ON`, so test fenced projects directly (an
        // orphan row referencing a deleted project cannot be inserted there).
        let mut sessions = 0;
        for (project_id, count, path) in [(live.id, 2, "/live"), (fenced.id, 1, "/fenced")] {
            for _ in 0..count {
                sessions += 1;
                events::ActiveModel {
                    timestamp: Set(now - Duration::hours(1)),
                    project_id: Set(project_id),
                    session_id: Set(Some(format!("session_{sessions}"))),
                    hostname: Set("example.com".to_string()),
                    pathname: Set(path.to_string()),
                    page_path: Set(path.to_string()),
                    href: Set(format!("https://example.com{path}")),
                    is_entry: Set(true),
                    is_exit: Set(false),
                    is_bounce: Set(false),
                    event_type: Set("pageview".to_string()),
                    is_crawler: Set(false),
                    ..Default::default()
                }
                .insert(test_db.connection())
                .await
                .unwrap();
            }
        }

        let mut failed_sections = Vec::new();
        let perf = service
            .aggregate_performance_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate performance data");
        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(perf.total_visitors, 2);
        assert_eq!(perf.page_views, 2);
        assert_eq!(
            perf.top_pages
                .iter()
                .map(|p| p.path.as_str())
                .collect::<Vec<_>>(),
            vec!["/live"]
        );
        assert_eq!(perf.visitor_trend.iter().map(|p| p.value).sum::<i64>(), 2);

        let projects = service
            .aggregate_project_data(week_start, now)
            .await
            .expect("Failed to aggregate project data");
        assert_eq!(
            projects
                .iter()
                .map(|p| p.project_name.as_str())
                .collect::<Vec<_>>(),
            vec!["live-project"]
        );
        assert_eq!(service.get_project_name().await.unwrap(), "live-project");

        // A fenced project's funnel is not reported either.
        for (project_id, name) in [(live.id, "Live funnel"), (fenced.id, "Fenced funnel")] {
            funnels::ActiveModel {
                project_id: Set(project_id),
                name: Set(name.to_string()),
                description: Set(None),
                is_active: Set(true),
                created_at: Set(now),
                updated_at: Set(now),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .unwrap();
        }
        let funnels = service
            .aggregate_funnel_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate funnel data");
        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(funnels.total_funnels, 1);
        assert!(funnels
            .funnel_stats
            .iter()
            .all(|stat| stat.funnel_name != "Fenced funnel"));

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_deployment_with_real_data() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Create test project first
        let project = projects::ActiveModel {
            name: Set("test-project".to_string()),
            slug: Set("test-project".to_string()),
            repo_name: Set("test-repo".to_string()),
            repo_owner: Set("test-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        // Create test environment
        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        // Create successful deployments
        for i in 0..7 {
            let deployment = deployments::ActiveModel {
                project_id: Set(project.id),
                environment_id: Set(environment.id),
                slug: Set(format!("deployment-{}", i)),
                state: Set("completed".to_string()),
                metadata: Set(Some(Default::default())),
                created_at: Set(now - Duration::hours(i as i64)),
                updated_at: Set(now - Duration::hours(i as i64)),
                ..Default::default()
            };
            deployment.insert(test_db.connection()).await.unwrap();
        }

        // Create failed deployments
        for i in 0..2 {
            let deployment = deployments::ActiveModel {
                project_id: Set(project.id),
                environment_id: Set(environment.id),
                slug: Set(format!("deployment-failed-{}", i)),
                state: Set("failed".to_string()),
                metadata: Set(Some(Default::default())),
                created_at: Set(now - Duration::hours((i + 10) as i64)),
                updated_at: Set(now - Duration::hours((i + 10) as i64)),
                ..Default::default()
            };
            deployment.insert(test_db.connection()).await.unwrap();
        }

        let deploy_data = service
            .aggregate_deployment_data(week_start, now)
            .await
            .expect("Failed to aggregate deployment data");

        assert_eq!(deploy_data.total_deployments, 9);
        assert_eq!(deploy_data.successful_deployments, 7);
        assert_eq!(deploy_data.failed_deployments, 2);
        assert!((deploy_data.success_rate - 77.78).abs() < 0.1); // 7/9 * 100 = 77.78%

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_project_data_with_activity() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Create test project
        let project = projects::ActiveModel {
            name: Set("test-project".to_string()),
            slug: Set("test-project".to_string()),
            repo_name: Set("test-repo".to_string()),
            repo_owner: Set("test-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        // Create test environment
        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        // Create test deployment
        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("deploy-1".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(deployments::DeploymentMetadata::default())),
            commit_sha: Set(Some("abc123".to_string())),
            branch_ref: Set(Some("refs/heads/main".to_string())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let deployment = deployment.insert(test_db.connection()).await.unwrap();

        // Create test events (simulating visitors and page views)
        for i in 0..5 {
            let event = events::ActiveModel {
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(format!("session-{}", i))),
                event_type: Set("pageview".to_string()),
                timestamp: Set(now - Duration::hours(i as i64)),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        let projects_data = service
            .aggregate_project_data(week_start, now)
            .await
            .expect("Failed to aggregate project data");

        assert_eq!(projects_data.len(), 1);
        assert_eq!(projects_data[0].project_name, "test-project");
        assert!(projects_data[0].visitors > 0);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_full_digest_integration() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Create test data across multiple entities

        // Create project
        let project = projects::ActiveModel {
            name: Set("integration-test-project".to_string()),
            slug: Set("integration-test-project".to_string()),
            repo_name: Set("integration-test-repo".to_string()),
            repo_owner: Set("integration-test-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        // Create test environment
        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        // Create a deployment first for events to reference
        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("deployment-initial".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let deployment = deployment.insert(test_db.connection()).await.unwrap();

        // Create events for session tracking
        for i in 0..10 {
            let event = events::ActiveModel {
                timestamp: Set(now - Duration::hours(i as i64)),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(format!("int_session_{}", i))),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                is_entry: Set(true),
                is_exit: Set(false),
                is_bounce: Set(false),
                event_type: Set("pageview".to_string()),
                is_crawler: Set(false),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        // Create additional deployments
        for i in 0..5 {
            let deployment = deployments::ActiveModel {
                project_id: Set(project.id),
                environment_id: Set(environment.id),
                slug: Set(format!("deployment-additional-{}", i)),
                state: Set(if i < 4 { "completed" } else { "failed" }.to_string()),
                metadata: Set(Some(Default::default())),
                created_at: Set(now - Duration::hours(i as i64)),
                updated_at: Set(now - Duration::hours(i as i64)),
                ..Default::default()
            };
            deployment.insert(test_db.connection()).await.unwrap();
        }

        // Create users
        for i in 0..2 {
            let user = users::ActiveModel {
                name: Set(format!("Integration User {}", i)),
                email: Set(format!("int_user{}@example.com", i)),
                password_hash: Set(Some("hash".to_string())),
                created_at: Set(now - Duration::hours(i as i64)),
                updated_at: Set(now),
                ..Default::default()
            };
            user.insert(test_db.connection()).await.unwrap();
        }

        // Generate full digest
        let sections = DigestSections::default();
        let (digest, failed_sections) = service
            .aggregate_digest_data(week_start, now, sections)
            .await
            .expect("Failed to generate full digest");

        // Verify all sections succeeded without silent failures
        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert!(digest.has_data());
        assert!(digest.performance.is_some());
        assert!(digest.deployments.is_some());
        assert!(!digest.projects.is_empty());

        // Verify performance data
        let perf = digest.performance.unwrap();
        assert_eq!(perf.total_visitors, 10);

        // Verify deployment data
        let deploy = digest.deployments.unwrap();
        assert_eq!(deploy.total_deployments, 6); // 1 initial + 5 additional
        assert_eq!(deploy.successful_deployments, 5); // 1 initial + 4 from loop
        assert_eq!(deploy.failed_deployments, 1);

        // Verify project data
        assert_eq!(digest.projects.len(), 1);
        assert_eq!(digest.projects[0].project_name, "integration-test-project");

        // Verify executive summary
        assert_eq!(digest.executive_summary.total_visitors, 10);
        assert_eq!(digest.executive_summary.total_deployments, 6);
        assert_eq!(digest.executive_summary.failed_deployments, 1);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    // ── Error aggregation ───────────────────────────────────────────────

    #[tokio::test]
    async fn test_aggregate_error_data_empty() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let mut failed_sections = Vec::new();
        let errors = service
            .aggregate_error_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate error data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        // With no error events and no health checks, the digest must report
        // zeros and no uptime figure — neither the old fabricated 99.9% nor a
        // 100% that claims services were verified up when nothing checked.
        assert_eq!(errors.total_errors, 0);
        assert_eq!(errors.new_error_types, 0);
        assert_eq!(errors.affected_users, 0);
        assert_eq!(errors.failed_health_checks, 0);
        assert_eq!(errors.uptime_percentage, None);
        assert!(errors.most_common_errors.is_empty());

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_error_data_with_real_errors() {
        use webcasa_entities::{error_events, visitor};

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let project = projects::ActiveModel {
            name: Set("err-project".to_string()),
            slug: Set("err-project".to_string()),
            repo_name: Set("err-repo".to_string()),
            repo_owner: Set("err-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        // error_events.visitor_id has an FK to `visitor` — create two.
        let mut visitor_ids = Vec::new();
        for i in 0..2 {
            let v = visitor::ActiveModel {
                visitor_id: Set(format!("visitor-{}", i)),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                first_seen: Set(now - Duration::days(1)),
                last_seen: Set(now),
                is_crawler: Set(false),
                has_activity: Set(true),
                ..Default::default()
            };
            visitor_ids.push(v.insert(test_db.connection()).await.unwrap().id);
        }

        // An error group first seen this week → counts as a new error type.
        let group_id = insert_test_error_group(
            test_db.connection(),
            project.id,
            "TypeError: undefined is not a function",
            "TypeError",
            now - Duration::days(2),
            now,
            3,
        )
        .await;

        // Three error events this week, two distinct visitors.
        for i in 0..3 {
            let event = error_events::ActiveModel {
                error_group_id: Set(group_id),
                project_id: Set(project.id),
                fingerprint_hash: Set(format!("fp-{}", i)),
                timestamp: Set(now - Duration::hours((i + 1) as i64)),
                exception_type: Set("TypeError".to_string()),
                exception_value: Set(Some("undefined is not a function".to_string())),
                source: Set(Some("custom".to_string())),
                visitor_id: Set(Some(if i < 2 {
                    visitor_ids[0]
                } else {
                    visitor_ids[1]
                })),
                created_at: Set(now - Duration::hours((i + 1) as i64)),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        let mut failed_sections = Vec::new();
        let errors = service
            .aggregate_error_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate error data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(errors.total_errors, 3);
        assert_eq!(errors.new_error_types, 1);
        assert_eq!(errors.affected_users, 2);
        assert_eq!(errors.most_common_errors.len(), 1);
        assert_eq!(errors.most_common_errors[0].count, 3);
        // No health checks recorded → no uptime figure, not a fabricated one.
        assert_eq!(errors.uptime_percentage, None);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_error_data_uptime_from_health_checks() {
        use webcasa_entities::{external_service_health_checks as hc, external_services};

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        // Health checks have an FK to external_services — create one first.
        let svc = external_services::ActiveModel {
            name: Set("test-postgres".to_string()),
            service_type: Set("postgres".to_string()),
            status: Set("running".to_string()),
            topology: Set("standalone".to_string()),
            consecutive_health_failures: Set(0),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let svc = svc.insert(test_db.connection()).await.unwrap();

        // 8 operational + 2 down = 80% uptime, 2 failed checks.
        for i in 0..10 {
            let status = if i < 8 { "operational" } else { "down" };
            let check = hc::ActiveModel {
                service_id: Set(svc.id),
                checked_at: Set(now - Duration::hours((i + 1) as i64)),
                status: Set(status.to_string()),
                response_time_ms: Set(Some(100)),
                error_message: Set(None),
                ..Default::default()
            };
            check.insert(test_db.connection()).await.unwrap();
        }

        let mut failed_sections = Vec::new();
        let errors = service
            .aggregate_error_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate error data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        let uptime = errors.uptime_percentage.expect("health checks ran");
        assert!((uptime - 80.0).abs() < 0.01);
        assert_eq!(errors.failed_health_checks, 2);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    // ── Funnel aggregation ──────────────────────────────────────────────

    #[tokio::test]
    async fn test_aggregate_funnel_data_empty() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let mut failed_sections = Vec::new();
        let funnels = service
            .aggregate_funnel_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate funnel data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(funnels.total_funnels, 0);
        assert!(funnels.funnel_stats.is_empty());

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_aggregate_funnel_data_with_conversions() {
        use webcasa_entities::{funnel_steps, funnels};

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let project = projects::ActiveModel {
            name: Set("funnel-project".to_string()),
            slug: Set("funnel-project".to_string()),
            repo_name: Set("funnel-repo".to_string()),
            repo_owner: Set("funnel-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("deploy-funnel".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let deployment = deployment.insert(test_db.connection()).await.unwrap();

        // Funnel: signup_started → signup_completed.
        let funnel = funnels::ActiveModel {
            project_id: Set(project.id),
            name: Set("Signup".to_string()),
            description: Set(None),
            is_active: Set(true),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let funnel = funnel.insert(test_db.connection()).await.unwrap();

        for (order, event_name) in [(1, "signup_started"), (2, "signup_completed")] {
            let step = funnel_steps::ActiveModel {
                funnel_id: Set(funnel.id),
                step_order: Set(order),
                event_name: Set(event_name.to_string()),
                event_filter: Set(None),
                created_at: Set(now),
                ..Default::default()
            };
            step.insert(test_db.connection()).await.unwrap();
        }

        // Helper to insert a custom event for a session.
        let insert_event =
            |session: &str, event_name: &str, ts: DateTime<Utc>| events::ActiveModel {
                timestamp: Set(ts),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(session.to_string())),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                event_type: Set("custom".to_string()),
                event_name: Set(Some(event_name.to_string())),
                is_crawler: Set(false),
                ..Default::default()
            };

        // 4 sessions enter, 3 of them complete this week. Events are placed
        // strictly inside the window — funnel aggregation uses `< week_end`.
        for i in 0..4 {
            let sid = format!("s{}", i);
            let ts = now - Duration::hours((i + 1) as i64);
            insert_event(&sid, "signup_started", ts)
                .insert(test_db.connection())
                .await
                .unwrap();
            if i < 3 {
                insert_event(&sid, "signup_completed", ts)
                    .insert(test_db.connection())
                    .await
                    .unwrap();
            }
        }

        let mut failed_sections = Vec::new();
        let funnel_data = service
            .aggregate_funnel_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate funnel data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        assert_eq!(funnel_data.total_funnels, 1);
        assert_eq!(funnel_data.funnel_stats.len(), 1);
        let stat = &funnel_data.funnel_stats[0];
        assert_eq!(stat.funnel_name, "Signup");
        assert_eq!(stat.total_entries, 4);
        assert_eq!(stat.total_completions, 3);
        assert!((stat.completion_rate - 75.0).abs() < 0.01);
        assert!((stat.drop_off_rate - 25.0).abs() < 0.01);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    // ── Performance detail aggregation ──────────────────────────────────

    #[tokio::test]
    async fn test_aggregate_performance_top_pages_and_bounce() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let project = projects::ActiveModel {
            name: Set("perf-project".to_string()),
            slug: Set("perf-project".to_string()),
            repo_name: Set("perf-repo".to_string()),
            repo_owner: Set("perf-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project = project.insert(test_db.connection()).await.unwrap();

        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let environment = environment.insert(test_db.connection()).await.unwrap();

        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("deploy-perf".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let deployment = deployment.insert(test_db.connection()).await.unwrap();

        // 3 sessions: 2 land on /pricing (one bounces), 1 on /docs.
        let pages = [
            ("sess-a", "/pricing", true),
            ("sess-b", "/pricing", false),
            ("sess-c", "/docs", false),
        ];
        for (sid, path, bounce) in pages {
            let event = events::ActiveModel {
                timestamp: Set(now - Duration::hours(1)),
                project_id: Set(project.id),
                environment_id: Set(Some(environment.id)),
                deployment_id: Set(Some(deployment.id)),
                session_id: Set(Some(sid.to_string())),
                hostname: Set("example.com".to_string()),
                pathname: Set(path.to_string()),
                page_path: Set(path.to_string()),
                href: Set(format!("https://example.com{}", path)),
                is_entry: Set(true),
                is_bounce: Set(bounce),
                event_type: Set("pageview".to_string()),
                is_crawler: Set(false),
                ..Default::default()
            };
            event.insert(test_db.connection()).await.unwrap();
        }

        let mut failed_sections = Vec::new();
        let perf = service
            .aggregate_performance_data(week_start, now, &mut failed_sections)
            .await
            .expect("Failed to aggregate performance data");

        assert!(failed_sections.is_empty(), "unexpected failures: {failed_sections:?}");
        // Top pages: /pricing has 2 views, /docs has 1.
        assert_eq!(perf.top_pages.len(), 2);
        assert_eq!(perf.top_pages[0].path, "/pricing");
        assert_eq!(perf.top_pages[0].views, 2);
        // Bounce rate: 1 of 3 sessions bounced.
        assert!((perf.bounce_rate - 33.33).abs() < 0.1);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_all_nine_digest_queries_turso_end_to_end() {
        use webcasa_entities::{
            error_events, external_service_health_checks as hc, external_services,
            funnel_steps, funnels, ip_geolocations, visitor,
        };

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);
        let day_a = (now - Duration::days(2))
            .date_naive()
            .and_hms_opt(10, 0, 0)
            .expect("valid time")
            .and_utc();
        let day_b = (now - Duration::days(1))
            .date_naive()
            .and_hms_opt(12, 0, 0)
            .expect("valid time")
            .and_utc();

        let project = projects::ActiveModel {
            name: Set("turso-digest-project".to_string()),
            slug: Set("turso-digest-project".to_string()),
            repo_name: Set("turso-repo".to_string()),
            repo_owner: Set("turso-owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert project");

        let environment = environments::ActiveModel {
            project_id: Set(project.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("production".to_string()),
            host: Set("production.example.com".to_string()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::default()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert environment");

        let deployment = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("turso-deploy-ok".to_string()),
            state: Set("completed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(day_a),
            updated_at: Set(day_a),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert deployment");

        deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(environment.id),
            slug: Set("turso-deploy-failed".to_string()),
            state: Set("failed".to_string()),
            metadata: Set(Some(Default::default())),
            created_at: Set(day_b),
            updated_at: Set(day_b),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert failed deployment");

        let geo_us = ip_geolocations::ActiveModel {
            ip_address: Set("198.51.100.1".to_string()),
            country: Set("United States".to_string()),
            country_code: Set(Some("US".to_string())),
            is_eu: Set(false),
            created_at: Set(day_a),
            updated_at: Set(day_a),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert US geo");

        let geo_de = ip_geolocations::ActiveModel {
            ip_address: Set("198.51.100.2".to_string()),
            country: Set("Germany".to_string()),
            country_code: Set(Some("DE".to_string())),
            is_eu: Set(true),
            created_at: Set(day_b),
            updated_at: Set(day_b),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert DE geo");

        let insert_event = |sid: &str,
                            path: &str,
                            ts: DateTime<Utc>,
                            bounce: bool,
                            geo_id: i32,
                            event_name: Option<&str>| events::ActiveModel {
            timestamp: Set(ts),
            project_id: Set(project.id),
            environment_id: Set(Some(environment.id)),
            deployment_id: Set(Some(deployment.id)),
            session_id: Set(Some(sid.to_string())),
            hostname: Set("example.com".to_string()),
            pathname: Set(path.to_string()),
            page_path: Set(path.to_string()),
            href: Set(format!("https://example.com{path}")),
            is_entry: Set(true),
            is_exit: Set(false),
            is_bounce: Set(bounce),
            ip_geolocation_id: Set(Some(geo_id)),
            event_type: Set(if event_name.is_some() {
                "custom"
            } else {
                "pageview"
            }
            .to_string()),
            event_name: Set(event_name.map(str::to_string)),
            is_crawler: Set(false),
            ..Default::default()
        };

        // Session s1 (US, day_a): 10-minute session, NOT bounced, enters & completes funnel.
        insert_event("s1", "/home", day_a, false, geo_us.id, Some("signup_started"))
            .insert(test_db.connection())
            .await
            .expect("insert s1 start");
        insert_event(
            "s1",
            "/done",
            day_a + Duration::minutes(10),
            false,
            geo_us.id,
            Some("signup_completed"),
        )
        .insert(test_db.connection())
        .await
        .expect("insert s1 end");

        // Session s2 (DE, day_b): 2-minute session, bounced, enters funnel only.
        insert_event("s2", "/home", day_b, true, geo_de.id, Some("signup_started"))
            .insert(test_db.connection())
            .await
            .expect("insert s2 start");
        insert_event(
            "s2",
            "/home",
            day_b + Duration::minutes(2),
            false,
            geo_de.id,
            None,
        )
        .insert(test_db.connection())
        .await
        .expect("insert s2 end");

        // Crawler row must be excluded from raw SQL analytics metrics.
        let mut crawler = insert_event("bot", "/bot", day_b, true, geo_us.id, None);
        crawler.is_crawler = Set(true);
        crawler
            .insert(test_db.connection())
            .await
            .expect("insert crawler event");

        // Previous week funnel baseline: 1 entry, 0 completions (0% conversion).
        let prev_day = week_start - Duration::days(1);
        insert_event(
            "prev-s1",
            "/home",
            prev_day,
            false,
            geo_us.id,
            Some("signup_started"),
        )
        .insert(test_db.connection())
        .await
        .expect("insert prev funnel event");

        // Errors and error groups across day_a and day_b.
        let v1 = visitor::ActiveModel {
            visitor_id: Set("vis-1".to_string()),
            project_id: Set(project.id),
            environment_id: Set(Some(environment.id)),
            first_seen: Set(day_a),
            last_seen: Set(day_b),
            is_crawler: Set(false),
            has_activity: Set(true),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert visitor 1");
        let v2 = visitor::ActiveModel {
            visitor_id: Set("vis-2".to_string()),
            project_id: Set(project.id),
            environment_id: Set(Some(environment.id)),
            first_seen: Set(day_b),
            last_seen: Set(day_b),
            is_crawler: Set(false),
            has_activity: Set(true),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert visitor 2");

        let group_id = insert_test_error_group(
            test_db.connection(),
            project.id,
            "TimeoutError: upstream timed out",
            "TimeoutError",
            day_a,
            day_b,
            3,
        )
        .await;

        for (i, ts, vid) in [
            (0, day_a, v1.id),
            (1, day_a + Duration::minutes(5), v1.id),
            (2, day_b, v2.id),
        ] {
            error_events::ActiveModel {
                error_group_id: Set(group_id),
                project_id: Set(project.id),
                fingerprint_hash: Set(format!("turso-fp-{i}")),
                timestamp: Set(ts),
                exception_type: Set("TimeoutError".to_string()),
                exception_value: Set(Some("upstream timed out".to_string())),
                source: Set(Some("custom".to_string())),
                visitor_id: Set(Some(vid)),
                created_at: Set(ts),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .expect("insert error event");
        }

        // Health checks: 2 operational, 1 degraded, 1 down => 50% uptime, 2 failed.
        let svc = external_services::ActiveModel {
            name: Set("turso-valkey".to_string()),
            service_type: Set("valkey".to_string()),
            status: Set("running".to_string()),
            topology: Set("standalone".to_string()),
            consecutive_health_failures: Set(0),
            created_at: Set(day_a),
            updated_at: Set(day_b),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert external service");
        for (i, status) in ["operational", "operational", "degraded", "down"]
            .into_iter()
            .enumerate()
        {
            hc::ActiveModel {
                service_id: Set(svc.id),
                checked_at: Set(day_a + Duration::hours(i as i64)),
                status: Set(status.to_string()),
                response_time_ms: Set(Some(42)),
                error_message: Set(None),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .expect("insert health check");
        }

        // Active funnel: signup_started -> signup_completed.
        let funnel = funnels::ActiveModel {
            project_id: Set(project.id),
            name: Set("Turso Signup".to_string()),
            description: Set(None),
            is_active: Set(true),
            created_at: Set(day_a),
            updated_at: Set(day_b),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert funnel");
        for (order, event_name) in [(1, "signup_started"), (2, "signup_completed")] {
            funnel_steps::ActiveModel {
                funnel_id: Set(funnel.id),
                step_order: Set(order),
                event_name: Set(event_name.to_string()),
                event_filter: Set(None),
                created_at: Set(day_a),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .expect("insert funnel step");
        }

        let (digest, failed_sections) = service
            .aggregate_digest_data(week_start, now, DigestSections::default())
            .await
            .expect("aggregate full digest");
        assert!(
            failed_sections.is_empty(),
            "all 9 digest queries must succeed on Turso, failed: {failed_sections:?}"
        );
        assert!(digest.has_data());

        // 1-5: Performance queries (crawler event must be excluded from all counts)
        let perf = digest.performance.expect("performance section present");
        assert_eq!(perf.total_visitors, 2);
        assert_eq!(perf.page_views, 4);
        assert!((perf.average_session_duration - 6.0).abs() < 0.01); // avg(10m, 2m) = 6m
        assert!((perf.bounce_rate - 50.0).abs() < 0.01); // 1 of 2 sessions bounced
        assert_eq!(perf.top_pages[0].path, "/home");
        assert_eq!(perf.top_pages[0].views, 3);
        assert_eq!(perf.top_pages[0].unique_visitors, 2);
        assert_eq!(perf.top_pages[1].path, "/done");
        assert_eq!(perf.top_pages[1].views, 1);
        assert_eq!(perf.geographic_distribution.len(), 2);
        assert_eq!(perf.visitor_trend.len(), 2);
        assert_eq!(perf.visitor_trend[0].value, 1);
        assert_eq!(perf.visitor_trend[1].value, 1);
        assert_eq!(
            perf.visitor_trend[0].date.date_naive(),
            day_a.date_naive()
        );
        assert_eq!(
            perf.visitor_trend[1].date.date_naive(),
            day_b.date_naive()
        );

        // Project summary excludes crawler event as well.
        assert_eq!(digest.projects.len(), 1);
        assert_eq!(digest.projects[0].visitors, 2);
        assert_eq!(digest.projects[0].page_views, 4);

        // Deployments
        let deploy = digest.deployments.expect("deployments section present");
        assert_eq!(deploy.total_deployments, 2);
        assert_eq!(deploy.successful_deployments, 1);
        assert_eq!(deploy.failed_deployments, 1);

        // 6-8: Health checks, most common errors, error trend
        let errors = digest.errors.expect("errors section present");
        assert_eq!(errors.total_errors, 3);
        assert!((errors.error_rate - 750.0).abs() < 0.01); // 3 errors / 4 non-crawler views * 1000
        assert_eq!(errors.new_error_types, 1);
        assert_eq!(errors.affected_users, 2);
        assert_eq!(errors.uptime_percentage, Some(50.0));
        assert_eq!(errors.failed_health_checks, 2);
        assert_eq!(errors.most_common_errors.len(), 1);
        assert_eq!(
            errors.most_common_errors[0].error_type,
            "TimeoutError: upstream timed out"
        );
        assert_eq!(errors.most_common_errors[0].count, 3);
        assert_eq!(errors.most_common_errors[0].affected_sessions, 2);
        assert_eq!(errors.error_trend.len(), 2);
        assert_eq!(errors.error_trend[0].value, 2);
        assert_eq!(errors.error_trend[1].value, 1);

        // 9: Funnels
        let funnels = digest.funnels.expect("funnels section present");
        assert_eq!(funnels.total_funnels, 1);
        let stat = &funnels.funnel_stats[0];
        assert_eq!(stat.total_entries, 2);
        assert_eq!(stat.total_completions, 1);
        assert!((stat.completion_rate - 50.0).abs() < 0.01);
        assert!((stat.week_over_week_change - 50.0).abs() < 0.01);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_generate_and_send_weekly_digest_honest_results() {
        let (service, test_db) = setup_test_service_or_skip!();

        // Empty DB -> no_data, zero channels delivered, zero failed sections.
        let empty_result = service
            .generate_and_send_weekly_digest(DigestSections::default())
            .await
            .expect("empty digest should succeed without sending");
        assert_eq!(
            empty_result,
            DigestDeliveryResult {
                has_data: false,
                delivered_channels: 0,
                skipped_reason: Some("no_data".to_string()),
                failed_sections: vec![],
            }
        );

        // Populate activity data without configuring any notification provider.
        let now = Utc::now();
        let project = projects::ActiveModel {
            name: Set("honest-digest-project".to_string()),
            slug: Set("honest-digest-project".to_string()),
            repo_name: Set("repo".to_string()),
            repo_owner: Set("owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert project");
        events::ActiveModel {
            timestamp: Set(now - Duration::hours(2)),
            project_id: Set(project.id),
            session_id: Set(Some("sess-no-channel".to_string())),
            hostname: Set("example.com".to_string()),
            pathname: Set("/".to_string()),
            page_path: Set("/".to_string()),
            href: Set("https://example.com/".to_string()),
            is_entry: Set(true),
            is_exit: Set(false),
            is_bounce: Set(false),
            event_type: Set("pageview".to_string()),
            is_crawler: Set(false),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert event");

        let no_channels_result = service
            .generate_and_send_weekly_digest(DigestSections::default())
            .await
            .expect("digest without channels should report honestly");
        assert_eq!(
            no_channels_result,
            DigestDeliveryResult {
                has_data: true,
                delivered_channels: 0,
                skipped_reason: Some("no_channels".to_string()),
                failed_sections: vec![],
            }
        );

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_crawler_only_traffic_does_not_trigger_digest() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let project = projects::ActiveModel {
            name: Set("crawler-only-project".to_string()),
            slug: Set("crawler-only-project".to_string()),
            repo_name: Set("repo".to_string()),
            repo_owner: Set("owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert project");

        events::ActiveModel {
            timestamp: Set(now - Duration::hours(1)),
            project_id: Set(project.id),
            session_id: Set(Some("bot-session".to_string())),
            hostname: Set("example.com".to_string()),
            pathname: Set("/".to_string()),
            page_path: Set("/".to_string()),
            href: Set("https://example.com/".to_string()),
            is_entry: Set(true),
            is_exit: Set(true),
            is_bounce: Set(true),
            event_type: Set("pageview".to_string()),
            is_crawler: Set(true),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert crawler event");

        let result = service
            .generate_and_send_weekly_digest(DigestSections::default())
            .await
            .expect("crawler-only digest should skip");
        assert_eq!(
            result,
            DigestDeliveryResult {
                has_data: false,
                delivered_channels: 0,
                skipped_reason: Some("no_data".to_string()),
                failed_sections: vec![],
            }
        );

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_funnel_isolates_events_across_projects() {
        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);

        let insert_project = |slug: &'static str| projects::ActiveModel {
            name: Set(slug.to_string()),
            slug: Set(slug.to_string()),
            repo_name: Set("repo".to_string()),
            repo_owner: Set("owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let project_a = insert_project("project-a")
            .insert(test_db.connection())
            .await
            .expect("insert project A");
        let project_b = insert_project("project-b")
            .insert(test_db.connection())
            .await
            .expect("insert project B");

        let funnel = funnels::ActiveModel {
            project_id: Set(project_a.id),
            name: Set("Project A Signup".to_string()),
            description: Set(None),
            is_active: Set(true),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert funnel");
        for (order, event_name) in [(1, "signup_started"), (2, "signup_completed")] {
            funnel_steps::ActiveModel {
                funnel_id: Set(funnel.id),
                step_order: Set(order),
                event_name: Set(event_name.to_string()),
                event_filter: Set(None),
                created_at: Set(now),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .expect("insert funnel step");
        }

        let insert_event =
            |project_id: i32, session: &str, event_name: &str, ts: DateTime<Utc>| {
                events::ActiveModel {
                    timestamp: Set(ts),
                    project_id: Set(project_id),
                    session_id: Set(Some(session.to_string())),
                    hostname: Set("example.com".to_string()),
                    pathname: Set("/".to_string()),
                    page_path: Set("/".to_string()),
                    href: Set("https://example.com/".to_string()),
                    event_type: Set("custom".to_string()),
                    event_name: Set(Some(event_name.to_string())),
                    is_crawler: Set(false),
                    ..Default::default()
                }
            };

        let ts = now - Duration::hours(2);
        // Project A: session "shared-session" enters only; session "a-only" enters and completes.
        insert_event(project_a.id, "shared-session", "signup_started", ts)
            .insert(test_db.connection())
            .await
            .expect("insert A shared start");
        insert_event(project_a.id, "a-only", "signup_started", ts)
            .insert(test_db.connection())
            .await
            .expect("insert A start");
        insert_event(project_a.id, "a-only", "signup_completed", ts)
            .insert(test_db.connection())
            .await
            .expect("insert A complete");

        // Project B: same event names and matching "shared-session" completion MUST NOT leak into Project A.
        insert_event(project_b.id, "shared-session", "signup_completed", ts)
            .insert(test_db.connection())
            .await
            .expect("insert B shared complete");
        insert_event(project_b.id, "b-only", "signup_started", ts)
            .insert(test_db.connection())
            .await
            .expect("insert B start");
        insert_event(project_b.id, "b-only", "signup_completed", ts)
            .insert(test_db.connection())
            .await
            .expect("insert B complete");

        let mut failed_sections = Vec::new();
        let funnel_data = service
            .aggregate_funnel_data(week_start, now, &mut failed_sections)
            .await
            .expect("aggregate funnel data");

        assert!(
            failed_sections.is_empty(),
            "unexpected failures: {failed_sections:?}"
        );
        assert_eq!(funnel_data.funnel_stats.len(), 1);
        let stat = &funnel_data.funnel_stats[0];
        assert_eq!(stat.total_entries, 2);
        assert_eq!(stat.total_completions, 1);
        assert!((stat.completion_rate - 50.0).abs() < 0.01);

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_generate_and_send_reports_delivery_failed_when_provider_fails() {
        use webcasa_entities::{
            notification_providers, notification_route_providers, notification_routes,
        };

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let project = projects::ActiveModel {
            name: Set("delivery-fail-project".to_string()),
            slug: Set("delivery-fail-project".to_string()),
            repo_name: Set("repo".to_string()),
            repo_owner: Set("owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert project");
        events::ActiveModel {
            timestamp: Set(now - Duration::hours(1)),
            project_id: Set(project.id),
            session_id: Set(Some("sess-fail-channel".to_string())),
            hostname: Set("example.com".to_string()),
            pathname: Set("/".to_string()),
            page_path: Set("/".to_string()),
            href: Set("https://example.com/".to_string()),
            is_entry: Set(true),
            is_exit: Set(true),
            is_bounce: Set(true),
            event_type: Set("pageview".to_string()),
            is_crawler: Set(false),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert event");

        // Configure an enabled webhook pointing at loopback (SSRF check rejects
        // it immediately with no network call) and attach it to a catch-all route.
        let encryption_key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        let encryption = EncryptionService::new(encryption_key).expect("encryption");
        let encrypted_config = encryption
            .encrypt_string(r#"{"url":"http://127.0.0.1:1/hook","method":"POST","headers":{},"timeout_secs":1}"#)
            .expect("encrypt webhook config");

        let provider = notification_providers::ActiveModel {
            name: Set("Broken Webhook".to_string()),
            provider_type: Set("webhook".to_string()),
            config: Set(encrypted_config),
            enabled: Set(true),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert provider");

        let route = notification_routes::ActiveModel {
            name: Set("All Notifications".to_string()),
            enabled: Set(true),
            min_severity: Set("debug".to_string()),
            max_severity: Set("emergency".to_string()),
            catch_all_provider_id: Set(Some(provider.id)),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert route");

        notification_route_providers::ActiveModel {
            route_id: Set(route.id),
            provider_id: Set(provider.id),
            created_at: Set(now),
        }
        .insert(test_db.connection())
        .await
        .expect("link route provider");

        let result = service
            .generate_and_send_weekly_digest(DigestSections::default())
            .await
            .expect("delivery failure should report honestly instead of Err");
        assert_eq!(
            result,
            DigestDeliveryResult {
                has_data: true,
                delivered_channels: 0,
                skipped_reason: Some("delivery_failed".to_string()),
                failed_sections: vec![],
            }
        );

        test_db.cleanup_all_tables().await.expect("Cleanup failed");
    }

    #[tokio::test]
    async fn test_generate_and_send_reports_aggregation_failed_when_queries_fail() {
        let test_db = TestDatabase::new()
            .await
            .expect("open empty Turso test database");
        let db = test_db.connection_arc();
        let encryption_key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        let encryption_service =
            Arc::new(EncryptionService::new(encryption_key).expect("encryption"));
        let notification_service =
            Arc::new(NotificationService::new(db.clone(), encryption_service));
        let digest_service = DigestService::new(db, notification_service);

        let result = digest_service
            .generate_and_send_weekly_digest(DigestSections::default())
            .await
            .expect("missing tables should report aggregation_failed");
        assert!(!result.has_data);
        assert_eq!(result.delivered_channels, 0);
        assert_eq!(result.skipped_reason.as_deref(), Some("aggregation_failed"));
        assert!(!result.failed_sections.is_empty());
    }

    #[tokio::test]
    async fn test_aggregate_error_data_isolates_metric_failures() {
        use webcasa_entities::{error_events, external_service_health_checks as hc, external_services};

        let (service, test_db) = setup_test_service_or_skip!();

        let now = Utc::now();
        let week_start = now - Duration::days(7);
        let ts = now - Duration::hours(1);

        let project = projects::ActiveModel {
            name: Set("iso-project".to_string()),
            slug: Set("iso-project".to_string()),
            repo_name: Set("repo".to_string()),
            repo_owner: Set("owner".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Astro),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert project");

        for is_crawler in [false, false, true] {
            events::ActiveModel {
                timestamp: Set(ts),
                project_id: Set(project.id),
                hostname: Set("example.com".to_string()),
                pathname: Set("/".to_string()),
                page_path: Set("/".to_string()),
                href: Set("https://example.com/".to_string()),
                event_type: Set("pageview".to_string()),
                is_crawler: Set(is_crawler),
                ..Default::default()
            }
            .insert(test_db.connection())
            .await
            .expect("insert event");
        }

        let group_id = insert_test_error_group(
            test_db.connection(),
            project.id,
            "Isolated Error",
            "Error",
            ts,
            ts,
            1,
        )
        .await;
        error_events::ActiveModel {
            error_group_id: Set(group_id),
            project_id: Set(project.id),
            fingerprint_hash: Set("iso-fp".to_string()),
            timestamp: Set(ts),
            exception_type: Set("Error".to_string()),
            exception_value: Set(Some("boom".to_string())),
            source: Set(Some("custom".to_string())),
            created_at: Set(ts),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert error_event");

        let svc = external_services::ActiveModel {
            name: Set("iso-svc".to_string()),
            service_type: Set("postgres".to_string()),
            status: Set("running".to_string()),
            topology: Set("standalone".to_string()),
            consecutive_health_failures: Set(0),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert external service");
        hc::ActiveModel {
            service_id: Set(svc.id),
            checked_at: Set(ts),
            status: Set("operational".to_string()),
            response_time_ms: Set(Some(10)),
            error_message: Set(None),
            ..Default::default()
        }
        .insert(test_db.connection())
        .await
        .expect("insert health check");

        // Drop `error_groups` on this isolated test DB so `query_new_error_types`
        // and `query_most_common_errors` fail while independent metrics succeed.
        test_db
            .connection()
            .execute_unprepared("PRAGMA foreign_keys = OFF; DROP TABLE error_groups;")
            .await
            .expect("drop error_groups");

        let mut failed_sections = Vec::new();
        let errors = service
            .aggregate_error_data(week_start, now, &mut failed_sections)
            .await
            .expect("error aggregation should isolate failing sub-queries");

        assert_eq!(errors.total_errors, 1);
        assert!((errors.error_rate - 500.0).abs() < 0.01); // 1 error / 2 non-crawler events * 1000
        assert_eq!(errors.uptime_percentage, Some(100.0));
        assert_eq!(errors.failed_health_checks, 0);
        assert_eq!(errors.new_error_types, 0);
        assert!(errors.most_common_errors.is_empty());
        assert!(failed_sections.contains(&"errors.new_error_types".to_string()));
        assert!(failed_sections.contains(&"errors.most_common_errors".to_string()));
    }

    #[test]
    fn test_record_section_result_tracks_failures() {
        let mut failed = Vec::new();
        let err: Result<i32> = Err(NotificationError::AdminRoleNotFound);
        assert_eq!(record_section_result(err, "errors.health_checks", &mut failed), None);
        assert_eq!(failed, vec!["errors.health_checks".to_string()]);
    }
}
