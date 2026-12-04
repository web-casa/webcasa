// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Incremental schema hardening for existing Web.Casa v0.1 Turso databases:
//! - Adds `required_healthy` and `eligible_since` columns to
//!   `runtime_health_environments` when missing.
//! - Ensures `dns_generation` singleton table exists.
//! - Ensures `identical_builds` unique indexes required for `ON CONFLICT`
//!   registration and single-leader `queue_key` admission exist.

use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

async fn has_column(
    db: &SchemaManagerConnection<'_>,
    table: &str,
    column: &str,
) -> Result<bool, DbErr> {
    let rows = db
        .query_all_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            format!("PRAGMA table_info({table})"),
        ))
        .await?;
    for row in rows {
        if let Ok(name) = row.try_get::<String>("", "name") {
            if name == column {
                return Ok(true);
            }
        }
    }
    Ok(false)
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();

        if !has_column(db, "runtime_health_environments", "required_healthy").await? {
            db.execute_unprepared(
                "ALTER TABLE runtime_health_environments ADD COLUMN required_healthy INTEGER",
            )
            .await?;
        }
        if !has_column(db, "runtime_health_environments", "eligible_since").await? {
            db.execute_unprepared(
                "ALTER TABLE runtime_health_environments ADD COLUMN eligible_since TEXT",
            )
            .await?;
        }

        let ddl = [
            r#"CREATE TABLE IF NOT EXISTS dns_generation (
                id INTEGER PRIMARY KEY,
                current INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"INSERT INTO dns_generation (id, current, updated_at) VALUES (1, 0, CURRENT_TIMESTAMP) ON CONFLICT (id) DO NOTHING"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_identical_builds_dep_job ON identical_builds (deployment_id, job_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_identical_builds_active_queue_key ON identical_builds (queue_key) WHERE state = 'building'"#,
        ];

        for stmt in ddl {
            db.execute_unprepared(stmt).await?;
        }

        Ok(())
    }

    async fn down(&self, _manager: &SchemaManager) -> Result<(), DbErr> {
        Ok(())
    }
}
