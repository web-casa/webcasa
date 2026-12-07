// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Phase 5.4 incremental migration:
//! 1. Extends `compose_placements` with `ssh_server_id` and `vacate_ssh_server_id`
//!    so Docker Compose stacks can be durably pinned to, and safely migrated
//!    between, the control plane, worker nodes, and agentless SSH servers
//!    without risking dual-running stacks.
//! 2. Extends `ssh_servers` with per-server runtime configuration columns
//!    (`published_bind_ip`, `allow_public_port_bind`, `compose_root_dir`) so
//!    operators control remote port binding exposure and managed Compose root
//!    directories through the API/UI without process-wide environment variables.

use sea_orm::{ConnectionTrait, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

async fn column_exists(
    db: &SchemaManagerConnection<'_>,
    table: &str,
    column: &str,
) -> Result<bool, DbErr> {
    let backend = db.get_database_backend();
    let rows = db
        .query_all_raw(Statement::from_string(
            backend,
            format!("PRAGMA table_info(\"{table}\")"),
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

async fn add_column_if_missing(
    db: &SchemaManagerConnection<'_>,
    table: &str,
    column: &str,
    definition: &str,
) -> Result<(), DbErr> {
    if !column_exists(db, table, column).await? {
        let backend = db.get_database_backend();
        db.execute_raw(Statement::from_string(
            backend,
            format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"),
        ))
        .await?;
    }
    Ok(())
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();

        add_column_if_missing(db, "compose_placements", "ssh_server_id", "INTEGER").await?;
        add_column_if_missing(db, "compose_placements", "vacate_ssh_server_id", "INTEGER").await?;

        db.execute_raw(Statement::from_string(
            backend,
            "CREATE INDEX IF NOT EXISTS idx_compose_placements_ssh_server_id \
             ON compose_placements (ssh_server_id)"
                .to_string(),
        ))
        .await?;

        add_column_if_missing(db, "ssh_servers", "published_bind_ip", "TEXT").await?;
        add_column_if_missing(
            db,
            "ssh_servers",
            "allow_public_port_bind",
            "INTEGER NOT NULL DEFAULT 0",
        )
        .await?;
        add_column_if_missing(db, "ssh_servers", "compose_root_dir", "TEXT").await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();
        db.execute_raw(Statement::from_string(
            backend,
            "DROP INDEX IF EXISTS idx_compose_placements_ssh_server_id".to_string(),
        ))
        .await?;
        Ok(())
    }
}
