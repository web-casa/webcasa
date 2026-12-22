// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds an index on `proxy_logs (timestamp)` so batched retention pruning
//! (`DELETE ... WHERE id IN (SELECT id FROM proxy_logs WHERE timestamp < ? LIMIT ?)`)
//! uses an index scan instead of scanning the full table on embedded Turso/SQLite.

use sea_orm_migration::prelude::*;
use sea_orm_migration::sea_orm::DatabaseBackend;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();

        match manager.get_database_backend() {
            DatabaseBackend::Sqlite => {
                db.execute_unprepared(
                    "CREATE INDEX IF NOT EXISTS idx_proxy_logs_timestamp \
                     ON proxy_logs (timestamp);",
                )
                .await?;
            }
            _ => {
                // Non-SQLite backends (PostgreSQL/TimescaleDB) manage proxy_logs
                // retention and time indexing separately.
            }
        }

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();

        match manager.get_database_backend() {
            DatabaseBackend::Sqlite => {
                db.execute_unprepared("DROP INDEX IF EXISTS idx_proxy_logs_timestamp;")
                    .await?;
            }
            _ => {}
        }

        Ok(())
    }
}
