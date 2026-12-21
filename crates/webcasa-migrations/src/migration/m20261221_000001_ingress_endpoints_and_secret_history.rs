// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Backfills default `ingress_endpoints` rows for existing environments and
//! installs SQLite/Turso triggers and a partial unique index to keep a single
//! default `ingress_endpoints` row per environment and to clean up
//! `secret_history` when a `secrets` row is deleted.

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
                    "INSERT INTO ingress_endpoints \
                     (owner_kind, owner_id, environment_id, target, path_prefix, protocol, created_at, updated_at) \
                     SELECT 'environment', e.id, e.id, '{\"type\":\"product\"}', NULL, 'http', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP \
                     FROM environments e \
                     WHERE NOT EXISTS ( \
                         SELECT 1 FROM ingress_endpoints ie \
                         WHERE ie.environment_id = e.id AND ie.path_prefix IS NULL \
                     );",
                )
                .await?;

                db.execute_unprepared(
                    "CREATE UNIQUE INDEX IF NOT EXISTS idx_ingress_endpoints_env_default \
                     ON ingress_endpoints (environment_id) \
                     WHERE environment_id IS NOT NULL AND path_prefix IS NULL;",
                )
                .await?;

                db.execute_unprepared(
                    "CREATE TRIGGER IF NOT EXISTS trg_environments_insert_ingress_endpoint \
                     AFTER INSERT ON environments \
                     BEGIN \
                         INSERT INTO ingress_endpoints \
                             (owner_kind, owner_id, environment_id, target, path_prefix, protocol, created_at, updated_at) \
                         SELECT 'environment', NEW.id, NEW.id, '{\"type\":\"product\"}', NULL, 'http', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP \
                         WHERE NOT EXISTS ( \
                             SELECT 1 FROM ingress_endpoints \
                             WHERE environment_id = NEW.id AND path_prefix IS NULL \
                         ); \
                     END;",
                )
                .await?;

                db.execute_unprepared(
                    "CREATE TRIGGER IF NOT EXISTS trg_secrets_delete_cleanup_history \
                     AFTER DELETE ON secrets \
                     BEGIN \
                         DELETE FROM secret_history WHERE secret_id = OLD.id; \
                     END;",
                )
                .await?;
            }
            _ => {
                // SQLite/Turso-specific trigger and partial unique index DDL is
                // intentionally skipped on non-SQLite backends.
            }
        }

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();

        match manager.get_database_backend() {
            DatabaseBackend::Sqlite => {
                db.execute_unprepared(
                    "DROP TRIGGER IF EXISTS trg_environments_insert_ingress_endpoint;",
                )
                .await?;
                db.execute_unprepared(
                    "DROP TRIGGER IF EXISTS trg_secrets_delete_cleanup_history;",
                )
                .await?;
                db.execute_unprepared("DROP INDEX IF EXISTS idx_ingress_endpoints_env_default;")
                    .await?;
                // Backfilled `ingress_endpoints` rows are intentionally kept so
                // rolling back the triggers/index does not destroy live routing
                // records for existing environments.
            }
            _ => {
                // No SQLite/Turso trigger or index objects to drop on non-SQLite
                // backends.
            }
        }

        Ok(())
    }
}
