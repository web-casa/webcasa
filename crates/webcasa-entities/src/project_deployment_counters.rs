// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Per-project deployment counter: the numbers in deployment slugs.
//!
//! A deployment slug (`<project>-<n>`) is also the deployment's container name
//! and hostname, so two deployments must never share one. Every path that
//! numbers a deployment allocates through [`allocate_deployment_slug`], which
//! bumps this row atomically instead of counting the project's deployments.

use async_trait::async_trait;
use sea_orm::entity::prelude::*;
use sea_orm::{ActiveValue::Set, ConnectionTrait, DatabaseBackend, DbErr, Statement};
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "project_deployment_counters")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub project_id: i32,
    /// The last deployment number handed out for the project.
    pub last_number: i64,
    pub created_at: DBDateTime,
    pub updated_at: DBDateTime,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {
    #[sea_orm(
        belongs_to = "super::projects::Entity",
        from = "Column::ProjectId",
        to = "super::projects::Column::Id",
        on_update = "NoAction",
        on_delete = "Cascade"
    )]
    Project,
}

impl Related<super::projects::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::Project.def()
    }
}

#[async_trait]
impl ActiveModelBehavior for ActiveModel {
    async fn before_save<C>(mut self, _db: &C, insert: bool) -> Result<Self, DbErr>
    where
        C: ConnectionTrait,
    {
        let now = chrono::Utc::now();

        if insert {
            if self.created_at.is_not_set() {
                self.created_at = Set(now);
            }
            if self.updated_at.is_not_set() {
                self.updated_at = Set(now);
            }
        } else {
            self.updated_at = Set(now);
        }

        Ok(self)
    }
}

/// Bump an existing counter atomically.
const BUMP_SQL: &str = "UPDATE project_deployment_counters \
     SET last_number = last_number + 1, updated_at = $2 \
     WHERE project_id = $1 \
     RETURNING last_number";

/// Create the counter on a project's first allocation with a precomputed seed.
const SEED_UPSERT_SQL: &str = "INSERT INTO project_deployment_counters \
     (project_id, last_number, created_at, updated_at) \
     VALUES ($1, $2, $3, $3) \
     ON CONFLICT (project_id) DO UPDATE \
     SET last_number = project_deployment_counters.last_number + 1, updated_at = $3 \
     RETURNING last_number";

/// Parse a trailing `-[0-9]{1,9}` numeric suffix from a deployment slug.
fn trailing_deployment_number(slug: &str) -> Option<i64> {
    let (_, suffix) = slug.rsplit_once('-')?;
    if suffix.is_empty() || suffix.len() > 9 || !suffix.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    suffix.parse::<i64>().ok()
}

/// Allocate the next deployment number for `project_id`. Distinct for every
/// call, including concurrent ones; numbers left unused by a deployment that
/// later fails to insert are simply skipped.
pub async fn next_deployment_number<C>(db: &C, project_id: i32) -> Result<i64, DbErr>
where
    C: ConnectionTrait,
{
    let now = chrono::Utc::now();
    if let Some(row) = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            BUMP_SQL,
            [project_id.into(), now.into()],
        ))
        .await?
    {
        return row.try_get::<i64>("", "last_number");
    }

    // Seed above both the project's existing deployment count and the highest
    // trailing numeric suffix (`-[0-9]{1,9}`), matching legacy behavior.
    let existing = db
        .query_all_raw(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            "SELECT slug FROM deployments WHERE project_id = $1",
            [project_id.into()],
        ))
        .await?;
    let count = i64::try_from(existing.len()).unwrap_or(0);
    let mut max_suffix: i64 = 0;
    for row in existing {
        if let Ok(slug) = row.try_get::<String>("", "slug") {
            if let Some(num) = trailing_deployment_number(&slug) {
                if num > max_suffix {
                    max_suffix = num;
                }
            }
        }
    }
    let seed = count.max(max_suffix) + 1;

    if let Some(row) = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            SEED_UPSERT_SQL,
            [project_id.into(), seed.into(), now.into()],
        ))
        .await?
    {
        return row.try_get::<i64>("", "last_number");
    }

    Err(DbErr::RecordNotFound(format!(
        "allocating a deployment number for project {project_id} returned no row"
    )))
}

/// Allocate a unique deployment slug, `<prefix>-<n>`, where `prefix` is the
/// project slug (or, for a preview, the project slug and the branch).
pub async fn allocate_deployment_slug<C>(
    db: &C,
    project_id: i32,
    prefix: &str,
) -> Result<String, DbErr>
where
    C: ConnectionTrait,
{
    let number = next_deployment_number(db, project_id).await?;
    Ok(format!("{prefix}-{number}"))
}
