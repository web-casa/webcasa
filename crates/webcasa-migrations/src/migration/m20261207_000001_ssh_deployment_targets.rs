// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Incremental migration adding `ssh_server_id` to `deployment_containers` so
//! containers deployed to agentless SSH hosts are tracked as first-class
//! runtime targets alongside control-plane and worker-agent containers.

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

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();

        if !column_exists(db, "deployment_containers", "ssh_server_id").await? {
            db.execute_raw(Statement::from_string(
                backend,
                "ALTER TABLE deployment_containers ADD COLUMN ssh_server_id INTEGER".to_string(),
            ))
            .await?;
        }

        db.execute_raw(Statement::from_string(
            backend,
            "CREATE INDEX IF NOT EXISTS idx_deployment_containers_ssh_server_id \
             ON deployment_containers (ssh_server_id)"
                .to_string(),
        ))
        .await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();
        db.execute_raw(Statement::from_string(
            backend,
            "DROP INDEX IF EXISTS idx_deployment_containers_ssh_server_id".to_string(),
        ))
        .await?;
        Ok(())
    }
}
