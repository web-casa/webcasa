// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Incremental migration adding Web.Casa agentless SSH server management,
//! independent human-approval queue for high-risk remote actions, external
//! embedding settings, and vector-space/ownership columns on `ai_ops_memory`.

use sea_orm::{ConnectionTrait, DbBackend, Statement};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

async fn column_exists(
    db: &SchemaManagerConnection<'_>,
    table: &str,
    column: &str,
) -> Result<bool, DbErr> {
    let rows = db
        .query_all_raw(Statement::from_string(
            DbBackend::Sqlite,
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

        let ddl_statements = [
            r#"CREATE TABLE IF NOT EXISTS ssh_servers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                host TEXT NOT NULL,
                port INTEGER NOT NULL DEFAULT 22 CHECK (port >= 1 AND port <= 65535),
                username TEXT NOT NULL,
                auth_type TEXT NOT NULL CHECK (auth_type IN ('private_key', 'password')),
                encrypted_credential TEXT NOT NULL,
                encrypted_passphrase TEXT,
                host_key_algorithm TEXT,
                host_key_fingerprint TEXT,
                host_key_verified_at TEXT,
                config_version INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
                    status IN (
                        'pending_verification',
                        'online',
                        'offline',
                        'auth_failed',
                        'host_key_mismatch',
                        'unknown'
                    )
                ),
                last_error TEXT,
                last_inspected_at TEXT,
                inspection_json TEXT,
                tags_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(host, port)
            )"#,
            r#"CREATE INDEX IF NOT EXISTS idx_ssh_servers_status ON ssh_servers (status)"#,
            r#"CREATE TABLE IF NOT EXISTS ssh_action_approvals (
                id TEXT PRIMARY KEY,
                server_id INTEGER NOT NULL REFERENCES ssh_servers(id) ON DELETE CASCADE,
                action_type TEXT NOT NULL CHECK (
                    action_type IN (
                        'container_restart',
                        'container_logs',
                        'compose_up',
                        'compose_down',
                        'compose_pull'
                    )
                ),
                payload_sha256 TEXT NOT NULL,
                encrypted_payload TEXT,
                summary_json TEXT NOT NULL,
                requested_by_user_id INTEGER NOT NULL,
                requested_via TEXT NOT NULL CHECK (requested_via IN ('mcp', 'api')),
                status TEXT NOT NULL DEFAULT 'pending' CHECK (
                    status IN ('pending', 'approved', 'rejected', 'executed', 'failed', 'expired')
                ),
                approved_by_user_id INTEGER,
                approved_at TEXT,
                result_json TEXT,
                error_message TEXT,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )"#,
            r#"CREATE INDEX IF NOT EXISTS idx_ssh_approvals_status_expires
               ON ssh_action_approvals (status, expires_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_ssh_approvals_server
               ON ssh_action_approvals (server_id, created_at)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_ssh_approvals_pending_dedup
               ON ssh_action_approvals (server_id, action_type, payload_sha256)
               WHERE status = 'pending'"#,
            r#"CREATE TABLE IF NOT EXISTS ai_ops_embedding_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
                provider_base_url TEXT,
                model TEXT,
                encrypted_api_key TEXT,
                dimensions INTEGER NOT NULL DEFAULT 384 CHECK (dimensions = 384),
                consent_acknowledged INTEGER NOT NULL DEFAULT 0 CHECK (consent_acknowledged IN (0, 1)),
                consent_target_hash TEXT,
                updated_at TEXT NOT NULL
            )"#,
        ];

        for sql in ddl_statements {
            db.execute_raw(Statement::from_string(DbBackend::Sqlite, sql.to_string()))
                .await?;
        }

        // Idempotent upgrade for existing `ai_ops_memory` table created by v0.1 baseline.
        if !column_exists(db, "ai_ops_memory", "embedding_space").await? {
            db.execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                "ALTER TABLE ai_ops_memory ADD COLUMN embedding_space TEXT NOT NULL DEFAULT 'local_hash_v1'"
                    .to_string(),
            ))
            .await?;
        }
        if !column_exists(db, "ai_ops_memory", "created_by_user_id").await? {
            db.execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                "ALTER TABLE ai_ops_memory ADD COLUMN created_by_user_id INTEGER".to_string(),
            ))
            .await?;
        }

        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "CREATE INDEX IF NOT EXISTS idx_ai_ops_memory_project_space \
             ON ai_ops_memory (project_id, embedding_space, created_at)"
                .to_string(),
        ))
        .await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        for sql in [
            "DROP INDEX IF EXISTS idx_ai_ops_memory_project_space",
            "DROP TABLE IF EXISTS ai_ops_embedding_settings",
            "DROP TABLE IF EXISTS ssh_action_approvals",
            "DROP TABLE IF EXISTS ssh_servers",
        ] {
            db.execute_raw(Statement::from_string(DbBackend::Sqlite, sql.to_string()))
                .await?;
        }
        Ok(())
    }
}
