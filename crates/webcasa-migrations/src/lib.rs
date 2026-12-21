// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso database migrations for Web.Casa 2.0.

pub use sea_orm_migration::prelude::*;

mod migration;
pub use migration::Migrator;

/// High-volume telemetry tables detached from `projects` foreign-key cascades
/// and purged asynchronously by `ProjectDataPurger`.
pub const PROJECT_DATA_PURGED_TABLES: [&str; 5] = [
    "proxy_logs",
    "events",
    "error_events",
    "request_logs",
    "performance_metrics",
];

/// Parent tables from which [`PROJECT_DATA_PURGED_TABLES`] are detached.
pub const PROJECT_DATA_DETACHED_PARENTS: [&str; 4] =
    ["projects", "environments", "deployments", "error_groups"];

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{ConnectionTrait, DbBackend, Statement};
    use tempfile::TempDir;

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn baseline_migration_creates_all_tables_and_is_idempotent_on_turso() {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = webcasa_database::connect_pooled(&url)
            .await
            .expect("open embedded Turso");

        // First run: creates all 213 entity tables + 3 Web.Casa tables + seaql_migrations
        Migrator::up(&db, None)
            .await
            .expect("baseline migration up succeeds");

        let count_row = db
            .query_one_raw(Statement::from_string(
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
                .query_one_raw(Statement::from_sql_and_values(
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
            .query_all_raw(Statement::from_string(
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
            .execute_raw(Statement::from_string(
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
        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "INSERT INTO projects (name, slug, preset) VALUES ('demo', 'demo', 'dockerfile')"
                .to_string(),
        ))
        .await
        .expect("insert project");
        let project_id: i32 = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT id FROM projects WHERE slug = 'demo'".to_string(),
            ))
            .await
            .expect("select project")
            .expect("row")
            .try_get("", "id")
            .expect("id");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO environments (name, slug, subdomain, project_id, branch) \
             VALUES ('prod', 'prod', 'demo-prod', ?1, 'main')",
            [project_id.into()],
        ))
        .await
        .expect("insert valid environment");

        // Visitor ON CONFLICT (visitor_id, project_id) DO UPDATE must work via explicit UNIQUE index.
        for ts in ["2026-12-04T00:00:00Z", "2026-12-04T01:00:00Z"] {
            db.execute_raw(Statement::from_sql_and_values(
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
            .query_one_raw(Statement::from_sql_and_values(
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

        // Verify runtime_health_environments includes required_healthy & eligible_since,
        // dns_generation singleton exists, and identical_builds unique indexes enforce
        // ON CONFLICT (deployment_id, job_id) and single active leader per queue_key.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO runtime_health_environments (environment_id, required_healthy, eligible_since) \
             VALUES (1, 2, '2026-12-04T00:00:00Z')",
            [],
        ))
        .await
        .expect("runtime_health_environments must have required_healthy and eligible_since");

        let dns_gen: i64 = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT current FROM dns_generation WHERE id = 1".to_string(),
            ))
            .await
            .expect("select dns_generation")
            .expect("dns_generation singleton row")
            .try_get("", "current")
            .expect("current");
        assert_eq!(dns_gen, 0);

        let env_id: i32 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT id FROM environments WHERE project_id = ?1",
                [project_id.into()],
            ))
            .await
            .expect("select env")
            .expect("env row")
            .try_get("", "id")
            .expect("env id");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO deployments (project_id, environment_id, slug, state, metadata) \
             VALUES (?1, ?2, 'dep-1', 'pending', '{}'), (?1, ?2, 'dep-2', 'pending', '{}')",
            [project_id.into(), env_id.into()],
        ))
        .await
        .expect("insert deployments");
        let dep_rows = db
            .query_all_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT id FROM deployments WHERE project_id = ?1 ORDER BY id ASC",
                [project_id.into()],
            ))
            .await
            .expect("select deployments");
        let dep1: i32 = dep_rows[0].try_get("", "id").expect("dep1");
        let dep2: i32 = dep_rows[1].try_get("", "id").expect("dep2");

        for state in ["waiting", "building"] {
            db.execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO identical_builds (deployment_id, project_id, job_id, mode, queue_key, fingerprint, access_boundary, state) \
                 VALUES (?1, ?2, 'build-job', 'share', 'qk-1', 'fp-1', 'unrestricted', ?3) \
                 ON CONFLICT (deployment_id, job_id) DO UPDATE SET state = excluded.state",
                [dep1.into(), project_id.into(), state.into()],
            ))
            .await
            .expect("identical_builds ON CONFLICT (deployment_id, job_id) must succeed");
        }
        let dup_leader = db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO identical_builds (deployment_id, project_id, job_id, mode, queue_key, fingerprint, access_boundary, state) \
                 VALUES (?1, ?2, 'build-job', 'share', 'qk-1', 'fp-1', 'unrestricted', 'building')",
                [dep2.into(), project_id.into()],
            ))
            .await;
        assert!(
            dup_leader.is_err(),
            "partial unique index must reject two concurrent building rows for the same queue_key"
        );

        // Deleting the project must cascade-delete its environment row.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "DELETE FROM projects WHERE id = ?1",
            [project_id.into()],
        ))
        .await
        .expect("delete project");
        let env_count: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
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

        webcasa_database::shutdown_database(&db)
            .await
            .expect("graceful shutdown truncates WAL");
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn incremental_migration_upgrades_legacy_runtime_health_table() {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = webcasa_database::connect_pooled(&url)
            .await
            .expect("open embedded Turso db");

        // Pre-create a legacy runtime_health_environments table missing
        // required_healthy and eligible_since to simulate an existing v0.1 DB.
        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "CREATE TABLE runtime_health_environments (
                environment_id INTEGER PRIMARY KEY,
                revision_id TEXT,
                state TEXT NOT NULL DEFAULT 'unknown',
                reason TEXT NOT NULL DEFAULT 'not_checked',
                valid_until TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                accounted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                enabled INTEGER NOT NULL DEFAULT 1,
                paused INTEGER NOT NULL DEFAULT 0,
                accounted_excluded INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"
            .to_string(),
        ))
        .await
        .expect("create legacy runtime_health_environments");

        Migrator::up(&db, None)
            .await
            .expect("migrations must upgrade legacy table");
        Migrator::up(&db, None)
            .await
            .expect("migrations must remain idempotent");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO runtime_health_environments (environment_id, required_healthy, eligible_since) \
             VALUES (42, 1, '2026-12-04T00:00:00Z')",
            [],
        ))
        .await
        .expect("upgraded table must accept required_healthy and eligible_since");

        // Regression: inserting & loading a real Sea-ORM entity with FromJsonQueryResult
        // columns (such as projects.deployment_config) must decode cleanly on Turso without
        // panicking in TryGetableFromJson.
        use sea_orm::{ActiveModelTrait, EntityTrait, Set};
        let now = sea_orm::prelude::DateTimeUtc::default();
        let inserted = webcasa_entities::projects::ActiveModel {
            name: Set("turso-json-demo".to_string()),
            repo_name: Set("".to_string()),
            repo_owner: Set("".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(webcasa_entities::preset::Preset::Dockerfile),
            slug: Set("turso-json-demo".to_string()),
            deployment_config: Set(Some(
                webcasa_entities::deployment_config::DeploymentConfig::default(),
            )),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(&db)
        .await
        .expect("insert project with FromJsonQueryResult column on Turso");
        assert!(inserted.deployment_config.is_some());
        let fetched = webcasa_entities::projects::Entity::find_by_id(inserted.id)
            .one(&db)
            .await
            .expect("select project")
            .expect("project row");
        assert!(fetched.deployment_config.is_some());

        // Regression: exercise exact create_environment + external_services insert paths
        use sea_orm::TransactionTrait;
        let txn = db.begin().await.expect("begin txn");
        let conflict = webcasa_entities::environments::claim_subdomain(&txn, "turso-json-demo-prod", &[])
            .await
            .expect("claim_subdomain");
        assert!(conflict.is_none());
        let env = webcasa_entities::environments::ActiveModel {
            project_id: Set(inserted.id),
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("turso-json-demo-prod".to_string()),
            host: Set(String::new()),
            upstreams: Set(webcasa_entities::upstream_config::UpstreamList::new()),
            created_at: Set(now),
            updated_at: Set(now),
            current_deployment_id: Set(None),
            deployment_config: Set(Some(
                webcasa_entities::deployment_config::DeploymentConfig::default(),
            )),
            branch: Set(Some("main".to_string())),
            ..Default::default()
        }
        .insert(&txn)
        .await
        .expect("insert environment");
        let dom = webcasa_entities::environment_domains::ActiveModel {
            environment_id: Set(env.id),
            domain: Set(env.subdomain.clone()),
            created_at: Set(now),
            ..Default::default()
        }
        .insert(&txn)
        .await
        .expect("insert environment_domain");
        assert_eq!(dom.audience, "public");
        txn.commit().await.expect("commit env txn");

        let svc = webcasa_entities::external_services::ActiveModel {
            name: Set("demo-redis".to_string()),
            service_type: Set("redis".to_string()),
            version: Set(Some("8-alpine".to_string())),
            config: Set(Some("{}".to_string())),
            status: Set("creating".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            slug: Set(Some("demo-redis".to_string())),
            ..Default::default()
        }
        .insert(&db)
        .await
        .expect("insert external_service");
        assert_eq!(
            svc.workload_mode,
            webcasa_entities::external_service_workload_mode::ServiceWorkloadMode::Legacy
        );

        // Regression: allocate_deployment_slug must allocate monotonic slugs on Turso without PG NOW()/SUBSTRING.
        let slug1 = webcasa_entities::project_deployment_counters::allocate_deployment_slug(
            &db,
            inserted.id,
            "turso-json-demo",
        )
        .await
        .expect("allocate first deployment slug");
        let slug2 = webcasa_entities::project_deployment_counters::allocate_deployment_slug(
            &db,
            inserted.id,
            "turso-json-demo",
        )
        .await
        .expect("allocate second deployment slug");
        assert_eq!(slug1, "turso-json-demo-1");
        assert_eq!(slug2, "turso-json-demo-2");

        // Regression (P0 #2): project_custom_domains.audience defaults to 'public'
        // and projects.shield_mode defaults to 'log' on embedded Turso.
        assert_eq!(inserted.shield_mode, "log");
        let custom_domain = webcasa_entities::project_custom_domains::ActiveModel {
            project_id: Set(inserted.id),
            environment_id: Set(env.id),
            domain: Set("app.example.test".to_string()),
            status: Set("pending".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(&db)
        .await
        .expect("insert project_custom_domains without explicit audience");
        assert_eq!(
            custom_domain.audience, "public",
            "project_custom_domains.audience must default to 'public' on embedded Turso"
        );

        // Regression (P0 #2 backfill): an empty legacy audience row is repaired by the migration.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "UPDATE project_custom_domains SET audience = '' WHERE id = ?1",
            [custom_domain.id.into()],
        ))
        .await
        .expect("simulate legacy empty audience");
        let manager = SchemaManager::new(&db);
        migration::m20261209_000002_backfill_custom_domain_audience::Migration
            .up(&manager)
            .await
            .expect("backfill migration succeeds");
        let repaired = webcasa_entities::project_custom_domains::Entity::find_by_id(custom_domain.id)
            .one(&db)
            .await
            .expect("reload custom domain")
            .expect("custom domain exists");
        assert_eq!(repaired.audience, "public");

        // Regression (P1 #3): SQLite/Turso event-trimming query with LIMIT -1 OFFSET $2 executes cleanly.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "DELETE FROM workload_events WHERE id IN ( \
                 SELECT id FROM workload_events WHERE workload_id = $1 \
                 ORDER BY last_seen_at DESC, id DESC LIMIT -1 OFFSET $2)",
            [1_i64.into(), 100_i64.into()],
        ))
        .await
        .expect("LIMIT -1 OFFSET $2 must execute cleanly on embedded Turso");

        webcasa_database::shutdown_database(&db)
            .await
            .expect("graceful shutdown");
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn ingress_endpoints_and_secret_history_migration_backfills_triggers_and_rolls_back() {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = webcasa_database::connect_pooled(&url)
            .await
            .expect("open embedded Turso db");

        Migrator::up(&db, None).await.expect("initial up");
        let manager = SchemaManager::new(&db);

        // Roll back the new migration so we can simulate an existing environment
        // without a default ingress_endpoints row.
        migration::m20261221_000001_ingress_endpoints_and_secret_history::Migration
            .down(&manager)
            .await
            .expect("down drops triggers");

        db.execute_raw(Statement::from_string(
            DbBackend::Sqlite,
            "INSERT INTO projects (name, slug, preset) VALUES ('mig-demo', 'mig-demo', 'dockerfile')"
                .to_string(),
        ))
        .await
        .expect("insert project");
        let project_id: i32 = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT id FROM projects WHERE slug = 'mig-demo'".to_string(),
            ))
            .await
            .expect("select project")
            .expect("project row")
            .try_get("", "id")
            .expect("project id");

        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO environments (name, slug, subdomain, project_id, branch) \
             VALUES ('legacy-prod', 'legacy-prod', 'mig-demo-legacy', ?1, 'main')",
            [project_id.into()],
        ))
        .await
        .expect("insert pre-migration environment");
        let legacy_env_id: i32 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT id FROM environments WHERE slug = 'legacy-prod' AND project_id = ?1",
                [project_id.into()],
            ))
            .await
            .expect("select legacy env")
            .expect("legacy env row")
            .try_get("", "id")
            .expect("legacy env id");

        // Re-apply migration (twice to verify idempotency) and check backfill.
        migration::m20261221_000001_ingress_endpoints_and_secret_history::Migration
            .up(&manager)
            .await
            .expect("up backfills and installs triggers");
        migration::m20261221_000001_ingress_endpoints_and_secret_history::Migration
            .up(&manager)
            .await
            .expect("second up is idempotent");

        let legacy_ep_count: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM ingress_endpoints \
                 WHERE owner_kind = 'environment' AND owner_id = ?1 AND environment_id = ?1 \
                 AND target = '{\"type\":\"product\"}' AND path_prefix IS NULL AND protocol = 'http'",
                [legacy_env_id.into()],
            ))
            .await
            .expect("count legacy ingress_endpoints")
            .expect("count row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(legacy_ep_count, 1, "legacy environment must be backfilled once");

        // Inserting a new environment must automatically create its default endpoint.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO environments (name, slug, subdomain, project_id, branch) \
             VALUES ('new-prod', 'new-prod', 'mig-demo-new', ?1, 'main')",
            [project_id.into()],
        ))
        .await
        .expect("insert post-migration environment");
        let new_env_id: i32 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT id FROM environments WHERE slug = 'new-prod' AND project_id = ?1",
                [project_id.into()],
            ))
            .await
            .expect("select new env")
            .expect("new env row")
            .try_get("", "id")
            .expect("new env id");
        let new_ep_count: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM ingress_endpoints \
                 WHERE owner_kind = 'environment' AND owner_id = ?1 AND environment_id = ?1 \
                 AND target = '{\"type\":\"product\"}' AND path_prefix IS NULL AND protocol = 'http'",
                [new_env_id.into()],
            ))
            .await
            .expect("count new ingress_endpoints")
            .expect("count row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(new_ep_count, 1, "trigger must create default ingress endpoint");

        // Partial unique index must reject a second default (path_prefix IS NULL)
        // endpoint for the same environment.
        let dup_default = db
            .execute_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "INSERT INTO ingress_endpoints \
                 (owner_kind, owner_id, environment_id, target, path_prefix, protocol, created_at, updated_at) \
                 VALUES ('environment', ?1, ?1, '{\"type\":\"product\"}', NULL, 'http', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                [new_env_id.into()],
            ))
            .await;
        assert!(
            dup_default.is_err(),
            "partial unique index must reject a second default ingress_endpoints row for the same environment"
        );

        // Deleting a secret must delete its secret_history rows via trigger.
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO secrets (project_id, key, value) VALUES (?1, 'API_TOKEN', 'enc')",
            [project_id.into()],
        ))
        .await
        .expect("insert secret");
        let secret_id: i32 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT id FROM secrets WHERE project_id = ?1 AND key = 'API_TOKEN'",
                [project_id.into()],
            ))
            .await
            .expect("select secret")
            .expect("secret row")
            .try_get("", "id")
            .expect("secret id");
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "INSERT INTO secret_history (project_id, secret_id, kind, details) \
             VALUES (?1, ?2, 'created', '{}')",
            [project_id.into(), secret_id.into()],
        ))
        .await
        .expect("insert secret_history");
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "DELETE FROM secrets WHERE id = ?1",
            [secret_id.into()],
        ))
        .await
        .expect("delete secret");
        let history_count: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM secret_history WHERE secret_id = ?1",
                [secret_id.into()],
            ))
            .await
            .expect("count secret_history")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(history_count, 0, "trigger must clean up secret_history on delete");

        // Rolling back removes both triggers without deleting backfilled rows.
        migration::m20261221_000001_ingress_endpoints_and_secret_history::Migration
            .down(&manager)
            .await
            .expect("down succeeds");
        let trigger_count: i64 = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'trigger' \
                 AND name IN ('trg_environments_insert_ingress_endpoint', 'trg_secrets_delete_cleanup_history')"
                    .to_string(),
            ))
            .await
            .expect("count triggers")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(trigger_count, 0, "down must drop both triggers");

        let preserved_ep_count: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
                DbBackend::Sqlite,
                "SELECT COUNT(*) AS n FROM ingress_endpoints WHERE environment_id = ?1",
                [legacy_env_id.into()],
            ))
            .await
            .expect("count preserved endpoints")
            .expect("row")
            .try_get("", "n")
            .expect("n");
        assert_eq!(preserved_ep_count, 1, "down must preserve existing data");

        webcasa_database::shutdown_database(&db)
            .await
            .expect("graceful shutdown");
    }
}
