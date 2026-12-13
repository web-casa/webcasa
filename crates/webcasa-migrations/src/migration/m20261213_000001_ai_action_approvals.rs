// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds the persistent `ai_action_approvals` table for out-of-band human
//! approval of guarded AI write operations (Phase 1 AI Safety Controls).

use sea_orm::{ConnectionTrait, DbBackend, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();

        let ddl_statements = [
            r#"CREATE TABLE IF NOT EXISTS ai_action_approvals (
                id TEXT PRIMARY KEY,
                action_kind TEXT NOT NULL,
                tool_name TEXT NOT NULL,
                risk_tier TEXT NOT NULL CHECK (risk_tier IN ('guarded_write')),
                project_id INTEGER,
                requested_by_user_id INTEGER NOT NULL,
                requested_by_key_id INTEGER,
                redacted_preview_json TEXT NOT NULL,
                encrypted_payload TEXT,
                payload_sha256 TEXT NOT NULL,
                plugin_revision TEXT,
                target_state_fingerprint TEXT,
                status TEXT NOT NULL DEFAULT 'pending' CHECK (
                    status IN (
                        'pending',
                        'approved',
                        'executing',
                        'executed',
                        'failed',
                        'rejected',
                        'expired',
                        'unknown'
                    )
                ),
                expires_at TEXT NOT NULL,
                decided_by_user_id INTEGER,
                decided_at TEXT,
                result_summary TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )"#,
            r#"CREATE INDEX IF NOT EXISTS idx_ai_action_approvals_status_expires
               ON ai_action_approvals (status, expires_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_ai_action_approvals_project_created
               ON ai_action_approvals (project_id, created_at)"#,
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
            "DROP INDEX IF EXISTS idx_ai_action_approvals_project_created",
            "DROP INDEX IF EXISTS idx_ai_action_approvals_status_expires",
            "DROP TABLE IF EXISTS ai_action_approvals",
        ] {
            db.execute_raw(Statement::from_string(DbBackend::Sqlite, sql.to_string()))
                .await?;
        }
        Ok(())
    }
}
