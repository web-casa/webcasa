// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso database migrations for Web.Casa 2.0.

pub use sea_orm_migration::prelude::*;

mod migration;
pub use migration::Migrator;

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{ConnectionTrait, DbBackend, Statement};
    use tempfile::TempDir;

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn baseline_migration_creates_all_tables_and_is_idempotent_on_turso() {
        let dir = TempDir::new().expect("tempdir");
        let url = temps_database::default_database_url(dir.path());
        let db = temps_database::connect_pooled(&url)
            .await
            .expect("open embedded Turso");

        // First run: creates all 213 entity tables + 3 Web.Casa tables + seaql_migrations
        Migrator::up(&db, None)
            .await
            .expect("baseline migration up succeeds");

        let count_row = db
            .query_one(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'".to_string(),
            ))
            .await
            .expect("query sqlite_master")
            .expect("count row");
        let table_count = count_row.try_get::<i64>("", "n").expect("table count");
        assert!(
            table_count >= 210,
            "expected at least 210 tables in sqlite_master, got {table_count}"
        );

        // Verify native Turso F32_BLOB vector table & lightweight tables exist
        for required in [
            "users",
            "projects",
            "environments",
            "deployments",
            "domains",
            "external_services",
            "proxy_log_summaries",
            "container_metric_points",
            "metric_points",
            "ai_ops_memory",
        ] {
            let exists = db
                .query_one(Statement::from_sql_and_values(
                    DbBackend::Sqlite,
                    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?1",
                    [required.into()],
                ))
                .await
                .expect("check table")
                .is_some();
            assert!(exists, "required table '{required}' missing after migration");
        }

        // Second run: must be completely idempotent
        Migrator::up(&db, None)
            .await
            .expect("second migration up is idempotent");

        // Verify foreign keys were preserved on migrated tables (e.g. environments -> projects)
        let fk_rows = db
            .query_all(Statement::from_string(
                DbBackend::Sqlite,
                "PRAGMA foreign_key_list(environments)".to_string(),
            ))
            .await
            .expect("PRAGMA foreign_key_list(environments)");
        assert!(
            !fk_rows.is_empty(),
            "environments must retain foreign keys referencing projects"
        );

        // Verify orphan insert fails under PRAGMA foreign_keys = ON
        let orphan_env = db
            .execute(Statement::from_string(
                DbBackend::Sqlite,
                "INSERT INTO environments (name, slug, subdomain, project_id, branch) \
                 VALUES ('prod', 'prod', 'prod', 999999, 'main')"
                    .to_string(),
            ))
            .await;
        assert!(
            orphan_env.is_err(),
            "inserting environment with non-existent project_id must violate FK"
        );

        // Insert a project + child environment, verify ON CONFLICT unique indexes
        // (visitor(visitor_id, project_id)) and ON DELETE CASCADE on project delete.
        db.execute(Statement::from_string(
            DbBackend::Sqlite,
            "INSERT INTO projects (name, slug, preset) VALUES ('demo', 'demo', 'dockerfile')"
                .to_string(),
        ))
        .await
        .expect("insert project");
        let project_id: i32 = db
            .query_one(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT id FROM projects WHERE slug = 'demo'".to_string(),
            ))
            .await
            .expect("select project")
            .expect("row")
            .try_get("", "id")
            .expect("id");

        db.execute(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO environments (name, slug, subdomain, project_id, branch) \
             VALUES ('prod', 'prod', 'demo-prod', ?1, 'main')",
            [project_id.into()],
        ))
        .await
        .expect("insert valid environment");

        // Visitor ON CONFLICT (visitor_id, project_id) DO UPDATE must work via explicit UNIQUE index.
        for ts in ["2026-12-04T00:00:00Z", "2026-12-04T01:00:00Z"] {
            db.execute(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO visitor (visitor_id, project_id, first_seen, last_seen) \
                 VALUES ('vis-1', ?1, ?2, ?2) \
                 ON CONFLICT (visitor_id, project_id) DO UPDATE SET last_seen = excluded.last_seen",
                [project_id.into(), ts.into()],
            ))
            .await
            .expect("visitor ON CONFLICT upsert must succeed");
        }
        let visitor_last_seen: String = db
            .query_one(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT last_seen FROM visitor WHERE visitor_id = 'vis-1' AND project_id = ?1",
                [project_id.into()],
            ))
            .await
            .expect("select visitor")
            .expect("visitor row")
            .try_get("", "last_seen")
            .expect("last_seen");
        assert_eq!(visitor_last_seen, "2026-12-04T01:00:00Z");

        // Deleting the project must cascade-delete its environment row.
        db.execute(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "DELETE FROM projects WHERE id = ?1",
            [project_id.into()],
        ))
        .await
        .expect("delete project");
        let env_count: i64 = db
            .query_one(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM environments WHERE project_id = ?1",
                [project_id.into()],
            ))
            .await
            .expect("count environments")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(env_count, 0, "deleting project must cascade to environments");

        temps_database::shutdown_database(&db)
            .await
            .expect("graceful shutdown truncates WAL");
    }
}
