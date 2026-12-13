// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Phase 3 Invisible Secure-by-Default migration:
//! - `resource_deletion_locks`: lightweight deletion protection lock for
//!   projects and managed databases (1C2G friendly, zero soft-delete bloat).
//! - `config_change_leases`: persistent confirm-or-rollback leases with
//!   single-active-lease uniqueness per resource.

use sea_orm::{ConnectionTrait, DbBackend, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let ddl_statements = [
            r#"CREATE TABLE IF NOT EXISTS resource_deletion_locks (
                resource_type TEXT NOT NULL CHECK (resource_type IN ('project', 'external_service')),
                resource_id INTEGER NOT NULL,
                locked_by_user_id INTEGER NOT NULL,
                reason TEXT,
                created_at TEXT NOT NULL,
                PRIMARY KEY (resource_type, resource_id)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS config_change_leases (
                id TEXT PRIMARY KEY,
                resource_key TEXT NOT NULL,
                previous_snapshot_json TEXT NOT NULL,
                applied_revision INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'active' CHECK (
                    status IN ('active', 'confirmed', 'rolled_back', 'expired')
                ),
                created_by_user_id INTEGER NOT NULL,
                expires_at TEXT NOT NULL,
                decided_at TEXT,
                created_at TEXT NOT NULL
            )"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_config_change_leases_active_resource
               ON config_change_leases (resource_key)
               WHERE status = 'active'"#,
            r#"CREATE INDEX IF NOT EXISTS idx_config_change_leases_status_expires
               ON config_change_leases (status, expires_at)"#,
        ];

        for sql in ddl_statements {
            db.execute_raw(Statement::from_string(DbBackend::Sqlite, sql.to_string()))
                .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        for sql in [
            "DROP INDEX IF EXISTS idx_config_change_leases_status_expires",
            "DROP INDEX IF EXISTS idx_config_change_leases_active_resource",
            "DROP TABLE IF EXISTS config_change_leases",
            "DROP TABLE IF EXISTS resource_deletion_locks",
        ] {
            db.execute_raw(Statement::from_string(DbBackend::Sqlite, sql.to_string()))
                .await?;
        }
        Ok(())
    }
}
