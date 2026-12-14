// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds per-API-key MCP autonomy controls to `api_keys`:
//! - `mcp_autonomy_mode`: `'guarded'` (default), `'autonomous_no_delete'`, or
//!   `'autonomous_full'`. Existing rows default to `'guarded'` so behaviour is
//!   strictly preserved on upgrade.
//! - `mcp_autonomy_expires_at`: optional UTC timestamp after which an
//!   autonomous key automatically falls back to `'guarded'` without revoking
//!   the key itself.

use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

async fn column_exists(
    db: &SchemaManagerConnection<'_>,
    table: &str,
    column: &str,
) -> Result<bool, DbErr> {
    let backend = db.get_database_backend();
    match backend {
        DatabaseBackend::Postgres => {
            let row = db
                .query_one_raw(Statement::from_sql_and_values(
                    backend,
                    "SELECT 1 AS ok FROM information_schema.columns \
                     WHERE table_schema = current_schema() \
                       AND table_name = $1 AND column_name = $2 LIMIT 1",
                    [table.into(), column.into()],
                ))
                .await?;
            Ok(row.is_some())
        }
        _ => {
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
    }
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();

        if !column_exists(db, "api_keys", "mcp_autonomy_mode").await? {
            let sql = "ALTER TABLE api_keys ADD COLUMN mcp_autonomy_mode TEXT NOT NULL DEFAULT 'guarded'";
            db.execute_raw(Statement::from_string(backend, sql.to_string()))
                .await?;
        }

        if !column_exists(db, "api_keys", "mcp_autonomy_expires_at").await? {
            let sql = match backend {
                DatabaseBackend::Postgres => {
                    "ALTER TABLE api_keys ADD COLUMN mcp_autonomy_expires_at TIMESTAMPTZ"
                }
                _ => "ALTER TABLE api_keys ADD COLUMN mcp_autonomy_expires_at TEXT",
            };
            db.execute_raw(Statement::from_string(backend, sql.to_string()))
                .await?;
        }

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();
        if backend == DatabaseBackend::Postgres {
            for col in ["mcp_autonomy_expires_at", "mcp_autonomy_mode"] {
                if column_exists(db, "api_keys", col).await? {
                    db.execute_raw(Statement::from_string(
                        backend,
                        format!("ALTER TABLE api_keys DROP COLUMN IF EXISTS {col}"),
                    ))
                    .await?;
                }
            }
        }
        Ok(())
    }
}
