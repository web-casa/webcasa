// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Incremental idempotent migration adding `pinned` to `deployments` so
//! operators can protect stable deployments from automatic image GC up to
//! bounded per-project and instance-wide quotas.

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
                     WHERE table_name = $1 AND column_name = $2 LIMIT 1",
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

        if !column_exists(db, "deployments", "pinned").await? {
            let alter_sql = match backend {
                DatabaseBackend::Postgres => {
                    "ALTER TABLE deployments ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT FALSE"
                }
                _ => "ALTER TABLE deployments ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0",
            };
            db.execute_raw(Statement::from_string(backend, alter_sql.to_string()))
                .await?;
        }

        // On SQLite/Turso create a compact partial index on pinned rows only
        // (at most 50 rows instance-wide). On PostgreSQL, ordinary `CREATE INDEX`
        // inside a migration transaction blocks writes on `deployments`; the
        // concurrent partial index is built outside the transaction by
        // `temps_schema::run_post_migration_indexes`.
        if !matches!(backend, DatabaseBackend::Postgres) {
            db.execute_raw(Statement::from_string(
                backend,
                "CREATE INDEX IF NOT EXISTS idx_deployments_pinned_project \
                 ON deployments (project_id) WHERE pinned != 0"
                    .to_string(),
            ))
            .await?;
        }

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let backend = db.get_database_backend();
        db.execute_raw(Statement::from_string(
            backend,
            "DROP INDEX IF EXISTS idx_deployments_pinned_project".to_string(),
        ))
        .await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm_migration::MigratorTrait;

    #[tokio::test]
    async fn migration_is_idempotent_on_fresh_and_legacy_databases() {
        // 1. Fresh DB via full Migrator (baseline already created `deployments.pinned` from entity)
        let fresh_db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open fresh memory db");
        crate::migration::Migrator::up(fresh_db.as_ref(), None)
            .await
            .expect("fresh migrator up");
        // Running our migration a second time directly must also be a safe no-op.
        let manager = SchemaManager::new(fresh_db.as_ref());
        Migration.up(&manager).await.expect("re-run up on fresh db");
        assert!(column_exists(manager.get_connection(), "deployments", "pinned")
            .await
            .expect("check column"));

        // 2. Legacy DB whose `deployments` table predates `pinned` and already
        //    holds historical rows.
        let legacy_db = webcasa_database::connect_without_migrations(":memory:")
            .await
            .expect("open legacy memory db");
        legacy_db
            .execute_unprepared(
                r#"CREATE TABLE "deployments" (
                    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                    "project_id" INTEGER NOT NULL,
                    "state" TEXT NOT NULL
                );"#,
            )
            .await
            .expect("create legacy deployments table");
        legacy_db
            .execute_unprepared(
                r#"INSERT INTO "deployments" ("project_id", "state") VALUES (1, 'completed'), (2, 'stopped');"#,
            )
            .await
            .expect("seed legacy deployments rows");
        let legacy_mgr = SchemaManager::new(legacy_db.as_ref());
        assert!(!column_exists(legacy_mgr.get_connection(), "deployments", "pinned")
            .await
            .expect("check missing column"));
        Migration
            .up(&legacy_mgr)
            .await
            .expect("upgrade legacy db with pinned");
        assert!(column_exists(legacy_mgr.get_connection(), "deployments", "pinned")
            .await
            .expect("check upgraded column"));
        let default_count: i64 = legacy_db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS cnt FROM deployments WHERE pinned = 0".to_string(),
            ))
            .await
            .expect("query migrated default rows")
            .expect("count row")
            .try_get("", "cnt")
            .expect("cnt");
        assert_eq!(default_count, 2);
        // Repeat run on upgraded DB stays idempotent.
        Migration
            .up(&legacy_mgr)
            .await
            .expect("re-run up on legacy db");
    }
}
