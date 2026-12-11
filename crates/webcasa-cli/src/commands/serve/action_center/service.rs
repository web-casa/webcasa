// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Application-layer orchestration for the Global Action Center.
//!
//! Enforces per-source authorization, project-access checks, and API-key
//! resource scoping BEFORE counting or sorting items, with strict per-source
//! query budgets and server-generated allowlisted in-app routes.

use std::collections::{BTreeMap, HashSet};
use std::sync::Arc;

use chrono::{DateTime, Duration, Utc};
use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
use serde::{Deserialize, Serialize};
use webcasa_auth::{ApiKeyScope, AuthContext, Permission};
use webcasa_core::ProjectAccessChecker;
use webcasa_database::DbConnection;
use thiserror::Error;
use utoipa::ToSchema;

/// Maximum items retained per independent source before merging.
pub const PER_SOURCE_LIMIT: usize = 20;

/// Bounded scan window for project-scoped sources when team-based project
/// access filtering may discard unauthorized projects.
const PROJECT_SCAN_LIMIT: i64 = 100;

/// Maximum response items returned to the caller.
pub const MAX_RESPONSE_LIMIT: usize = 100;

/// Default response items returned when `limit` is omitted.
pub const DEFAULT_RESPONSE_LIMIT: usize = 20;

/// Maximum safe description characters returned in an action item summary.
const MAX_DESCRIPTION_CHARS: usize = 160;

/// Lookback window for failed deployments.
const FAILED_DEPLOYMENT_WINDOW_HOURS: i64 = 24;

/// Lookahead window for expiring certificates.
const CERT_EXPIRING_WINDOW_DAYS: i64 = 14;

/// Typed errors for Action Center queries.
#[derive(Debug, Error)]
pub enum ActionCenterError {
    #[error("Failed to query action center source '{source_name}': {source}")]
    Database {
        source_name: &'static str,
        #[source]
        source: sea_orm::DbErr,
    },

    #[error("Failed to verify project access for user {user_id}: {reason}")]
    ProjectAccessCheck { user_id: i32, reason: String },
}

/// Source kind of an action item.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum ActionItemKind {
    SshApproval,
    SystemAlarm,
    ProjectAlarm,
    FailedDeployment,
    CertificateIssue,
}

/// Action urgency classification.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum ActionItemSeverity {
    Critical,
    Warning,
    Info,
}

impl ActionItemSeverity {
    fn rank(self) -> u8 {
        match self {
            Self::Critical => 0,
            Self::Warning => 1,
            Self::Info => 2,
        }
    }
}

/// One actionable item returned by `GET /system/action-items`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ActionItem {
    pub id: String,
    pub kind: ActionItemKind,
    pub severity: ActionItemSeverity,
    pub title: String,
    pub description: String,
    /// Server-generated allowlisted in-app console path (never arbitrary external URLs).
    pub action_href: String,
    pub project_id: Option<i32>,
    pub project_slug: Option<String>,
    pub created_at: DateTime<Utc>,
}

/// Aggregated response for `GET /system/action-items`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ActionItemsResponse {
    pub items: Vec<ActionItem>,
    pub total_visible: u64,
    pub critical_count: u64,
    pub warning_count: u64,
    pub info_count: u64,
    /// True when at least one underlying source hit its per-source cap (20)
    /// or the total exceeded the requested page limit.
    pub counts_capped: bool,
    pub checked_at: DateTime<Utc>,
}

#[derive(Clone)]
pub struct ActionItemsService {
    db: Arc<DbConnection>,
    project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
}

impl ActionItemsService {
    pub fn new(
        db: Arc<DbConnection>,
        project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
    ) -> Self {
        Self {
            db,
            project_access_checker,
        }
    }

    pub async fn list_for_caller(
        &self,
        auth: &AuthContext,
        limit: Option<usize>,
    ) -> Result<ActionItemsResponse, ActionCenterError> {
        let checked_at = Utc::now();
        let page_limit = limit
            .unwrap_or(DEFAULT_RESPONSE_LIMIT)
            .clamp(1, MAX_RESPONSE_LIMIT);
        let api_scope = auth.api_key_scope().copied();

        let mut items: Vec<ActionItem> = Vec::new();
        let mut counts_capped = false;

        // 1. Pending SSH approvals: SystemAdmin + non-project-scoped credentials only.
        if api_scope.is_none() && auth.has_permission(&Permission::SystemAdmin) {
            let (src_items, capped) = self.fetch_pending_ssh_approvals(checked_at).await?;
            counts_capped |= capped;
            items.extend(src_items);
        }

        // 2. System-wide active alarms (project_id IS NULL): SystemAdmin + non-project-scoped only
        //    (matches `GET /system/alarms` in `temps-monitoring`).
        if api_scope.is_none() && auth.has_permission(&Permission::SystemAdmin) {
            let (src_items, capped) = self.fetch_system_alarms(checked_at).await?;
            counts_capped |= capped;
            items.extend(src_items);
        }

        // 3. Project-scoped active alarms: DeploymentsRead + project scope / team access
        //    (matches `GET /projects/{project_id}/alarms` in `temps-monitoring`).
        if auth.has_permission(&Permission::DeploymentsRead) {
            let (src_items, capped) = self
                .fetch_project_alarms(auth, api_scope, checked_at)
                .await?;
            counts_capped |= capped;
            items.extend(src_items);
        }

        // 4. Recent 24h failed deployments (deduped to latest deployment per environment):
        //    DeploymentsRead + project scope / team access.
        if auth.has_permission(&Permission::DeploymentsRead) {
            let (src_items, capped) = self
                .fetch_failed_deployments(auth, api_scope, checked_at)
                .await?;
            counts_capped |= capped;
            items.extend(src_items);
        }

        // 5. Certificates failing or expiring within 14 days: DomainsRead + non-project-scoped only.
        if api_scope.is_none() && auth.has_permission(&Permission::DomainsRead) {
            let (src_items, capped) = self.fetch_certificate_issues(checked_at).await?;
            counts_capped |= capped;
            items.extend(src_items);
        }

        // Stable deterministic ordering: severity ASC, created_at DESC, id ASC.
        items.sort_by(|a, b| {
            a.severity
                .rank()
                .cmp(&b.severity.rank())
                .then_with(|| b.created_at.cmp(&a.created_at))
                .then_with(|| a.id.cmp(&b.id))
        });

        let total_visible = items.len() as u64;
        let critical_count = items
            .iter()
            .filter(|i| i.severity == ActionItemSeverity::Critical)
            .count() as u64;
        let warning_count = items
            .iter()
            .filter(|i| i.severity == ActionItemSeverity::Warning)
            .count() as u64;
        let info_count = items
            .iter()
            .filter(|i| i.severity == ActionItemSeverity::Info)
            .count() as u64;

        if items.len() > page_limit {
            counts_capped = true;
            items.truncate(page_limit);
        }

        Ok(ActionItemsResponse {
            items,
            total_visible,
            critical_count,
            warning_count,
            info_count,
            counts_capped,
            checked_at,
        })
    }

    async fn allowed_project_ids(
        &self,
        auth: &AuthContext,
        required_permission: &Permission,
        candidate_ids: &[i32],
    ) -> Result<HashSet<i32>, ActionCenterError> {
        if candidate_ids.is_empty() || !auth.has_permission(required_permission) {
            return Ok(HashSet::new());
        }
        if auth.is_instance_admin() {
            return Ok(candidate_ids.iter().copied().collect());
        }
        let Some(checker) = self.project_access_checker.as_ref() else {
            return Ok(candidate_ids.iter().copied().collect());
        };
        let Some(user_id) = auth.user_id_opt() else {
            // Fail-closed if a non-admin caller has no user identity.
            return Ok(HashSet::new());
        };

        // Match `project_permission_guard!` semantics:
        // 1. Consult `effective_project_permissions_batch(user_id, candidate_ids)`.
        // 2. `Some(perms)` grants access ONLY if `required_permission` is present.
        // 3. `None` falls back to coarse team membership (`user_can_access_projects`).
        // 4. Any error fails closed (500).
        let effective_map = checker
            .effective_project_permissions_batch(user_id, candidate_ids)
            .await
            .map_err(|err| ActionCenterError::ProjectAccessCheck {
                user_id,
                reason: err.to_string(),
            })?;

        let required_str = required_permission.to_string();
        let mut allowed = HashSet::new();
        let mut fallback_ids = Vec::new();
        for (project_id, effective) in effective_map {
            match effective {
                Some(perms) => {
                    if perms.iter().any(|p| p == &required_str) {
                        allowed.insert(project_id);
                    }
                }
                None => fallback_ids.push(project_id),
            }
        }

        if !fallback_ids.is_empty() {
            let coarse_map: BTreeMap<i32, bool> = checker
                .user_can_access_projects(user_id, &fallback_ids)
                .await
                .map_err(|err| ActionCenterError::ProjectAccessCheck {
                    user_id,
                    reason: err.to_string(),
                })?;
            for (project_id, ok) in coarse_map {
                if ok {
                    allowed.insert(project_id);
                }
            }
        }

        Ok(allowed)
    }

    async fn hidden_project_ids_for_sql(
        &self,
        auth: &AuthContext,
        api_scope: Option<ApiKeyScope>,
    ) -> Result<Vec<i32>, ActionCenterError> {
        if api_scope.is_some() || auth.is_instance_admin() {
            return Ok(Vec::new());
        }
        let Some(checker) = self.project_access_checker.as_ref() else {
            return Ok(Vec::new());
        };
        let Some(user_id) = auth.user_id_opt() else {
            return Ok(Vec::new());
        };
        let hidden = checker
            .hidden_project_ids(user_id)
            .await
            .map_err(|err| ActionCenterError::ProjectAccessCheck {
                user_id,
                reason: err.to_string(),
            })?;
        // Keep SQL bind list bounded; any overflow is still filtered by
        // `allowed_project_ids` during bounded pagination.
        let mut ids = hidden.unwrap_or_default();
        ids.sort_unstable();
        ids.dedup();
        if ids.len() > 500 {
            ids.truncate(500);
        }
        Ok(ids)
    }

    async fn fetch_pending_ssh_approvals(
        &self,
        now: DateTime<Utc>,
    ) -> Result<(Vec<ActionItem>, bool), ActionCenterError> {
        let backend = self.db.get_database_backend();
        let limit = (PER_SOURCE_LIMIT + 1) as i64;
        let sql = if matches!(backend, DatabaseBackend::Postgres) {
            "SELECT a.id, a.server_id, a.action_type, a.requested_via, a.created_at, s.name AS server_name \
             FROM ssh_action_approvals a \
             LEFT JOIN ssh_servers s ON s.id = a.server_id \
             WHERE a.status = 'pending' AND a.expires_at > $1 \
             ORDER BY a.created_at DESC \
             LIMIT $2"
        } else {
            "SELECT a.id, a.server_id, a.action_type, a.requested_via, a.created_at, s.name AS server_name \
             FROM ssh_action_approvals a \
             LEFT JOIN ssh_servers s ON s.id = a.server_id \
             WHERE a.status = 'pending' AND a.expires_at > ?1 \
             ORDER BY a.created_at DESC \
             LIMIT ?2"
        };
        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                backend,
                sql,
                [now.to_rfc3339().into(), limit.into()],
            ))
            .await
            .map_err(|source| ActionCenterError::Database {
                source_name: "ssh_action_approvals",
                source,
            })?;

        let capped = rows.len() > PER_SOURCE_LIMIT;
        let mut items = Vec::new();
        for row in rows.into_iter().take(PER_SOURCE_LIMIT) {
            let approval_id: String = row.try_get("", "id").unwrap_or_default();
            let server_id: i32 = row.try_get("", "server_id").unwrap_or_default();
            let action_type: String = row.try_get("", "action_type").unwrap_or_default();
            let requested_via: String = row.try_get("", "requested_via").unwrap_or_default();
            let server_name: Option<String> = row.try_get("", "server_name").ok();
            let created_raw: String = row.try_get("", "created_at").unwrap_or_default();
            let created_at = parse_timestamp(&created_raw).unwrap_or(now);

            let host_label = server_name
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| format!("SSH #{server_id}"));
            let safe_action = sanitize_summary(&action_type);
            let safe_via = sanitize_summary(&requested_via);

            items.push(ActionItem {
                id: format!("ssh_approval:{approval_id}"),
                kind: ActionItemKind::SshApproval,
                severity: ActionItemSeverity::Critical,
                title: sanitize_summary(&format!(
                    "SSH approval required: {safe_action} on {host_label}"
                )),
                description: sanitize_summary(&format!(
                    "Requested via {safe_via}; review and approve in SSH Servers."
                )),
                action_href: build_ssh_approval_href(&approval_id),
                project_id: None,
                project_slug: None,
                created_at,
            });
        }
        Ok((items, capped))
    }

    async fn fetch_system_alarms(
        &self,
        now: DateTime<Utc>,
    ) -> Result<(Vec<ActionItem>, bool), ActionCenterError> {
        let backend = self.db.get_database_backend();
        let limit = (PER_SOURCE_LIMIT + 1) as i64;
        let sql = if matches!(backend, DatabaseBackend::Postgres) {
            "SELECT id, severity, title, message, fired_at \
             FROM alarms \
             WHERE project_id IS NULL \
               AND status = 'firing' \
               AND acknowledged_at IS NULL \
               AND resolved_at IS NULL \
               AND (silenced_until IS NULL OR silenced_until <= $1) \
             ORDER BY fired_at DESC \
             LIMIT $2"
        } else {
            "SELECT id, severity, title, message, fired_at \
             FROM alarms \
             WHERE project_id IS NULL \
               AND status = 'firing' \
               AND acknowledged_at IS NULL \
               AND resolved_at IS NULL \
               AND (silenced_until IS NULL OR silenced_until <= ?1) \
             ORDER BY fired_at DESC \
             LIMIT ?2"
        };
        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                backend,
                sql,
                [now.into(), limit.into()],
            ))
            .await
            .map_err(|source| ActionCenterError::Database {
                source_name: "system_alarms",
                source,
            })?;

        let capped = rows.len() > PER_SOURCE_LIMIT;
        let mut items = Vec::new();
        for row in rows.into_iter().take(PER_SOURCE_LIMIT) {
            let alarm_id: i32 = row.try_get("", "id").unwrap_or_default();
            let severity_raw: String = row.try_get("", "severity").unwrap_or_default();
            let title: String = row.try_get("", "title").unwrap_or_default();
            let message: Option<String> = row.try_get("", "message").ok();
            let created_at = row
                .try_get::<DateTime<Utc>>("", "fired_at")
                .ok()
                .or_else(|| {
                    row.try_get::<String>("", "fired_at")
                        .ok()
                        .and_then(|s| parse_timestamp(&s))
                })
                .unwrap_or(now);

            items.push(ActionItem {
                id: format!("system_alarm:{alarm_id}"),
                kind: ActionItemKind::SystemAlarm,
                severity: map_alarm_severity(&severity_raw),
                title: sanitize_summary(&title),
                description: sanitize_summary(message.as_deref().unwrap_or("Active system alarm.")),
                action_href: "/monitoring/alarms".to_string(),
                project_id: None,
                project_slug: None,
                created_at,
            });
        }
        Ok((items, capped))
    }

    async fn fetch_project_alarms(
        &self,
        auth: &AuthContext,
        api_scope: Option<ApiKeyScope>,
        now: DateTime<Utc>,
    ) -> Result<(Vec<ActionItem>, bool), ActionCenterError> {
        const MAX_SCAN_PAGES: usize = 5;
        let backend = self.db.get_database_backend();
        let is_pg = matches!(backend, DatabaseBackend::Postgres);
        let hidden_ids = self.hidden_project_ids_for_sql(auth, api_scope).await?;
        let ph = |idx: usize| -> String {
            if is_pg {
                format!("${idx}")
            } else {
                format!("?{idx}")
            }
        };

        let mut items = Vec::new();
        let mut authorized_total: usize = 0;
        let mut scan_incomplete = false;

        for page in 0..MAX_SCAN_PAGES {
            let offset = (page as i64) * PROJECT_SCAN_LIMIT;
            let mut vals: Vec<sea_orm::Value> = Vec::new();
            let mut conditions: Vec<String> = vec![
                if is_pg {
                    "p.is_deleted = FALSE".to_string()
                } else {
                    "p.is_deleted = 0".to_string()
                },
                "a.status = 'firing'".to_string(),
                "a.acknowledged_at IS NULL".to_string(),
                "a.resolved_at IS NULL".to_string(),
            ];

            if let Some(scope) = api_scope {
                vals.push(scope.project_id.into());
                conditions.push(format!("a.project_id = {}", ph(vals.len())));
                if let Some(env_id) = scope.environment_id {
                    vals.push(env_id.into());
                    conditions.push(format!("a.environment_id = {}", ph(vals.len())));
                }
            } else {
                conditions.push("a.project_id IS NOT NULL".to_string());
                if !hidden_ids.is_empty() {
                    let mut placeholders = Vec::with_capacity(hidden_ids.len());
                    for hid in &hidden_ids {
                        vals.push((*hid).into());
                        placeholders.push(ph(vals.len()));
                    }
                    conditions.push(format!("a.project_id NOT IN ({})", placeholders.join(", ")));
                }
            }

            vals.push(now.into());
            let now_ph = ph(vals.len());
            conditions.push(format!(
                "(a.silenced_until IS NULL OR a.silenced_until <= {now_ph})"
            ));

            vals.push(PROJECT_SCAN_LIMIT.into());
            let limit_ph = ph(vals.len());
            vals.push(offset.into());
            let offset_ph = ph(vals.len());

            let sql = format!(
                "SELECT a.id, a.project_id, p.slug AS project_slug, a.severity, a.title, a.message, a.fired_at \
                 FROM alarms a \
                 INNER JOIN projects p ON p.id = a.project_id \
                 WHERE {} \
                 ORDER BY a.fired_at DESC, a.id DESC \
                 LIMIT {limit_ph} OFFSET {offset_ph}",
                conditions.join(" AND ")
            );

            let rows = self
                .db
                .query_all_raw(Statement::from_sql_and_values(backend, sql, vals))
                .await
                .map_err(|source| ActionCenterError::Database {
                    source_name: "project_alarms",
                    source,
                })?;

            let page_full = (rows.len() as i64) >= PROJECT_SCAN_LIMIT;
            if rows.is_empty() {
                break;
            }

            let candidate_project_ids: Vec<i32> = rows
                .iter()
                .filter_map(|r| r.try_get::<Option<i32>>("", "project_id").ok().flatten())
                .collect();
            let allowed = self
                .allowed_project_ids(auth, &Permission::DeploymentsRead, &candidate_project_ids)
                .await?;

            for row in rows {
                let Some(project_id) = row.try_get::<Option<i32>>("", "project_id").ok().flatten()
                else {
                    continue;
                };
                if !allowed.contains(&project_id) {
                    continue;
                }
                authorized_total += 1;
                if items.len() >= PER_SOURCE_LIMIT {
                    continue;
                }
                let alarm_id: i32 = row.try_get("", "id").unwrap_or_default();
                let slug: String = row.try_get("", "project_slug").unwrap_or_default();
                let severity_raw: String = row.try_get("", "severity").unwrap_or_default();
                let title: String = row.try_get("", "title").unwrap_or_default();
                let message: Option<String> = row.try_get("", "message").ok();
                let created_at = row
                    .try_get::<DateTime<Utc>>("", "fired_at")
                    .ok()
                    .or_else(|| {
                        row.try_get::<String>("", "fired_at")
                            .ok()
                            .and_then(|s| parse_timestamp(&s))
                    })
                    .unwrap_or(now);

                items.push(ActionItem {
                    id: format!("project_alarm:{alarm_id}"),
                    kind: ActionItemKind::ProjectAlarm,
                    severity: map_alarm_severity(&severity_raw),
                    title: sanitize_summary(&title),
                    description: sanitize_summary(
                        message.as_deref().unwrap_or("Active project alarm."),
                    ),
                    action_href: build_project_href(&slug),
                    project_id: Some(project_id),
                    project_slug: Some(slug),
                    created_at,
                });
            }

            if authorized_total > PER_SOURCE_LIMIT {
                break;
            }
            if !page_full {
                break;
            }
            if page + 1 == MAX_SCAN_PAGES {
                scan_incomplete = true;
            }
        }

        Ok((items, authorized_total > PER_SOURCE_LIMIT || scan_incomplete))
    }

    async fn fetch_failed_deployments(
        &self,
        auth: &AuthContext,
        api_scope: Option<ApiKeyScope>,
        now: DateTime<Utc>,
    ) -> Result<(Vec<ActionItem>, bool), ActionCenterError> {
        const MAX_SCAN_PAGES: usize = 5;
        let backend = self.db.get_database_backend();
        let is_pg = matches!(backend, DatabaseBackend::Postgres);
        let cutoff = now - Duration::hours(FAILED_DEPLOYMENT_WINDOW_HOURS);
        let hidden_ids = self.hidden_project_ids_for_sql(auth, api_scope).await?;
        let ph = |idx: usize| -> String {
            if is_pg {
                format!("${idx}")
            } else {
                format!("?{idx}")
            }
        };

        let mut items = Vec::new();
        let mut authorized_total: usize = 0;
        let mut scan_incomplete = false;

        for page in 0..MAX_SCAN_PAGES {
            let offset = (page as i64) * PROJECT_SCAN_LIMIT;
            let mut vals: Vec<sea_orm::Value> = Vec::new();
            let mut conditions: Vec<String> = vec![
                if is_pg {
                    "p.is_deleted = FALSE".to_string()
                } else {
                    "p.is_deleted = 0".to_string()
                },
                "e.deleted_at IS NULL".to_string(),
                "d.state = 'failed'".to_string(),
                "d.id = (SELECT MAX(d2.id) FROM deployments d2 WHERE d2.environment_id = d.environment_id)"
                    .to_string(),
            ];

            if let Some(scope) = api_scope {
                vals.push(scope.project_id.into());
                conditions.push(format!("d.project_id = {}", ph(vals.len())));
                if let Some(env_id) = scope.environment_id {
                    vals.push(env_id.into());
                    conditions.push(format!("d.environment_id = {}", ph(vals.len())));
                }
            } else if !hidden_ids.is_empty() {
                let mut placeholders = Vec::with_capacity(hidden_ids.len());
                for hid in &hidden_ids {
                    vals.push((*hid).into());
                    placeholders.push(ph(vals.len()));
                }
                conditions.push(format!("d.project_id NOT IN ({})", placeholders.join(", ")));
            }

            vals.push(cutoff.into());
            conditions.push(format!("d.created_at >= {}", ph(vals.len())));

            vals.push(PROJECT_SCAN_LIMIT.into());
            let limit_ph = ph(vals.len());
            vals.push(offset.into());
            let offset_ph = ph(vals.len());

            let sql = format!(
                "SELECT d.id, d.project_id, p.name AS project_name, p.slug AS project_slug, \
                        e.name AS env_name, d.cancelled_reason, d.created_at \
                 FROM deployments d \
                 INNER JOIN environments e ON e.id = d.environment_id \
                 INNER JOIN projects p ON p.id = d.project_id \
                 WHERE {} \
                 ORDER BY d.created_at DESC, d.id DESC \
                 LIMIT {limit_ph} OFFSET {offset_ph}",
                conditions.join(" AND ")
            );

            let rows = self
                .db
                .query_all_raw(Statement::from_sql_and_values(backend, sql, vals))
                .await
                .map_err(|source| ActionCenterError::Database {
                    source_name: "failed_deployments",
                    source,
                })?;

            let page_full = (rows.len() as i64) >= PROJECT_SCAN_LIMIT;
            if rows.is_empty() {
                break;
            }

            let candidate_project_ids: Vec<i32> = rows
                .iter()
                .filter_map(|r| r.try_get::<i32>("", "project_id").ok())
                .collect();
            let allowed = self
                .allowed_project_ids(auth, &Permission::DeploymentsRead, &candidate_project_ids)
                .await?;

            for row in rows {
                let project_id: i32 = row.try_get("", "project_id").unwrap_or_default();
                if !allowed.contains(&project_id) {
                    continue;
                }
                authorized_total += 1;
                if items.len() >= PER_SOURCE_LIMIT {
                    continue;
                }
                let deployment_id: i32 = row.try_get("", "id").unwrap_or_default();
                let project_name: String = row.try_get("", "project_name").unwrap_or_default();
                let project_slug: String = row.try_get("", "project_slug").unwrap_or_default();
                let env_name: String = row.try_get("", "env_name").unwrap_or_default();
                let reason: Option<String> = row.try_get("", "cancelled_reason").ok();
                let created_at = row
                    .try_get::<DateTime<Utc>>("", "created_at")
                    .ok()
                    .or_else(|| {
                        row.try_get::<String>("", "created_at")
                            .ok()
                            .and_then(|s| parse_timestamp(&s))
                    })
                    .unwrap_or(now);

                let failure_summary = webcasa_deployments::services::describe_failure(
                    reason.as_deref(),
                    Some(project_id),
                )
                .map(|info| info.title)
                .unwrap_or_else(|| {
                    "Latest deployment failed; inspect build or runtime logs for details."
                        .to_string()
                });

                items.push(ActionItem {
                    id: format!("failed_deployment:{deployment_id}"),
                    kind: ActionItemKind::FailedDeployment,
                    severity: ActionItemSeverity::Warning,
                    title: sanitize_summary(&format!(
                        "Deployment failed: {project_name} ({env_name})"
                    )),
                    description: sanitize_summary(&failure_summary),
                    action_href: build_deployment_href(&project_slug, deployment_id),
                    project_id: Some(project_id),
                    project_slug: Some(project_slug),
                    created_at,
                });
            }

            if authorized_total > PER_SOURCE_LIMIT {
                break;
            }
            if !page_full {
                break;
            }
            if page + 1 == MAX_SCAN_PAGES {
                scan_incomplete = true;
            }
        }

        Ok((items, authorized_total > PER_SOURCE_LIMIT || scan_incomplete))
    }

    async fn fetch_certificate_issues(
        &self,
        now: DateTime<Utc>,
    ) -> Result<(Vec<ActionItem>, bool), ActionCenterError> {
        let backend = self.db.get_database_backend();
        let limit = (PER_SOURCE_LIMIT + 1) as i64;
        let expiry_cutoff = now + Duration::days(CERT_EXPIRING_WINDOW_DAYS);
        // Project minimal non-secret columns only (never load private_key or ACME challenge tokens).
        let sql = if matches!(backend, DatabaseBackend::Postgres) {
            "SELECT id, domain, status, expiration_time, failure_cause, updated_at \
             FROM domains \
             WHERE status IN ('failed', 'active_renewal_failed', 'error') \
                OR (expiration_time IS NOT NULL AND expiration_time <= $1) \
             ORDER BY updated_at DESC \
             LIMIT $2"
        } else {
            "SELECT id, domain, status, expiration_time, failure_cause, updated_at \
             FROM domains \
             WHERE status IN ('failed', 'active_renewal_failed', 'error') \
                OR (expiration_time IS NOT NULL AND expiration_time <= ?1) \
             ORDER BY updated_at DESC \
             LIMIT ?2"
        };
        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                backend,
                sql,
                [expiry_cutoff.into(), limit.into()],
            ))
            .await
            .map_err(|source| ActionCenterError::Database {
                source_name: "domains",
                source,
            })?;

        let capped = rows.len() > PER_SOURCE_LIMIT;
        let mut items = Vec::new();
        for row in rows.into_iter().take(PER_SOURCE_LIMIT) {
            let domain_id: i32 = row.try_get("", "id").unwrap_or_default();
            let domain_name: String = row.try_get("", "domain").unwrap_or_default();
            let status: String = row.try_get("", "status").unwrap_or_default();
            let failure_cause: Option<String> = row.try_get("", "failure_cause").ok();
            let expiration_time: Option<DateTime<Utc>> = row
                .try_get::<Option<DateTime<Utc>>>("", "expiration_time")
                .ok()
                .flatten()
                .or_else(|| {
                    row.try_get::<Option<String>>("", "expiration_time")
                        .ok()
                        .flatten()
                        .and_then(|s| parse_timestamp(&s))
                });
            let updated_at = row
                .try_get::<DateTime<Utc>>("", "updated_at")
                .ok()
                .or_else(|| {
                    row.try_get::<String>("", "updated_at")
                        .ok()
                        .and_then(|s| parse_timestamp(&s))
                })
                .unwrap_or(now);

            let is_failed = matches!(
                status.as_str(),
                "failed" | "active_renewal_failed" | "error"
            );
            let (severity, title, description) = if is_failed {
                let cause_note = failure_cause
                    .as_deref()
                    .filter(|c| !c.trim().is_empty())
                    .map(|c| format!("Cause: {}.", sanitize_summary(c)))
                    .unwrap_or_else(|| "Inspect certificate status and DNS/HTTP challenge setup.".to_string());
                (
                    ActionItemSeverity::Critical,
                    format!("TLS certificate error: {domain_name}"),
                    cause_note,
                )
            } else if let Some(exp) = expiration_time {
                let remaining = exp.signed_duration_since(now);
                if remaining <= Duration::zero() {
                    (
                        ActionItemSeverity::Critical,
                        format!("TLS certificate expired: {domain_name}"),
                        "Certificate has expired; renew it in Domains.".to_string(),
                    )
                } else {
                    let days = remaining.num_days().max(1);
                    let sev = if days <= 3 {
                        ActionItemSeverity::Critical
                    } else {
                        ActionItemSeverity::Warning
                    };
                    (
                        sev,
                        format!("TLS certificate expiring soon: {domain_name}"),
                        format!("Expires in {days} day(s); verify automatic renewal."),
                    )
                }
            } else {
                continue;
            };

            items.push(ActionItem {
                id: format!("certificate_issue:{domain_id}"),
                kind: ActionItemKind::CertificateIssue,
                severity,
                title: sanitize_summary(&title),
                description: sanitize_summary(&description),
                action_href: format!("/domains/{domain_id}"),
                project_id: None,
                project_slug: None,
                created_at: updated_at,
            });
        }
        Ok((items, capped))
    }
}

fn map_alarm_severity(raw: &str) -> ActionItemSeverity {
    match raw.trim().to_ascii_lowercase().as_str() {
        "critical" | "fatal" | "error" | "high" => ActionItemSeverity::Critical,
        "warning" | "warn" | "medium" => ActionItemSeverity::Warning,
        _ => ActionItemSeverity::Info,
    }
}

fn sanitize_summary(raw: &str) -> String {
    let collapsed: String = raw
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .collect();
    let trimmed = collapsed.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut out = String::new();
    for (idx, ch) in trimmed.chars().enumerate() {
        if idx >= MAX_DESCRIPTION_CHARS {
            out.push('…');
            break;
        }
        out.push(ch);
    }
    out
}

fn parse_timestamp(raw: &str) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(raw)
        .ok()
        .map(|dt| dt.with_timezone(&Utc))
        .or_else(|| {
            chrono::NaiveDateTime::parse_from_str(raw, "%Y-%m-%d %H:%M:%S")
                .ok()
                .map(|ndt| ndt.and_utc())
        })
}

fn is_safe_segment(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 128
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !s.contains("..")
}

fn build_ssh_approval_href(approval_id: &str) -> String {
    if is_safe_segment(approval_id) {
        format!("/servers/ssh?approval={approval_id}")
    } else {
        "/servers/ssh".to_string()
    }
}

fn build_project_href(slug: &str) -> String {
    if is_safe_segment(slug) {
        format!("/projects/{slug}")
    } else {
        "/projects".to_string()
    }
}

fn build_deployment_href(slug: &str, deployment_id: i32) -> String {
    if is_safe_segment(slug) && deployment_id > 0 {
        format!("/projects/{slug}/deployments/{deployment_id}")
    } else {
        build_project_href(slug)
    }
}
