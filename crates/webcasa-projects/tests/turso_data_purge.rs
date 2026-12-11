// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::time::Duration;

use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
use webcasa_projects::services::data_purge::{
    PassOutcome, ProjectDataPurgeConfig, ProjectDataPurger,
};

#[tokio::test]
async fn data_purge_executes_exists_queries_and_purges_rows_on_turso() {
    let db = webcasa_database::connect_without_migrations(":memory:")
        .await
        .expect("open in-memory Turso");
    db.execute_unprepared(
        r#"
        CREATE TABLE "projects" (
            "id" INTEGER PRIMARY KEY
        );
        CREATE TABLE "project_data_purges" (
            "project_id" INTEGER PRIMARY KEY,
            "project_name" TEXT NOT NULL,
            "requested_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "next_attempt_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "lease_until" TEXT,
            "passes" INTEGER NOT NULL DEFAULT 0,
            "rows_deleted" INTEGER NOT NULL DEFAULT 0,
            "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
            "last_error" TEXT,
            "completed_at" TEXT
        );
        CREATE TABLE "proxy_logs" (
            "id" INTEGER PRIMARY KEY AUTOINCREMENT,
            "project_id" INTEGER NOT NULL
        );
        INSERT INTO "projects" ("id") VALUES (42);
        INSERT INTO "proxy_logs" ("project_id") VALUES (77), (77), (42);
        "#,
    )
    .await
    .expect("create minimal Turso purge schema");

    // Enqueue a deleted project (77) and an active project (42).
    ProjectDataPurger::enqueue(db.as_ref(), 77, "deleted-app")
        .await
        .expect("enqueue deleted project");
    ProjectDataPurger::enqueue(db.as_ref(), 42, "active-app")
        .await
        .expect("enqueue active project");

    // Backdate requested_at/next_attempt_at so both rows are immediately due.
    db.execute_unprepared(
        "UPDATE project_data_purges SET requested_at = '2020-01-01T00:00:00Z', next_attempt_at = '2020-01-01T00:00:00Z'",
    )
    .await
    .expect("backdate purge rows");

    let purger = ProjectDataPurger::new(
        db.clone(),
        ProjectDataPurgeConfig {
            batch_size: 10,
            batch_pause: Duration::ZERO,
            settle: Duration::ZERO,
            lease: Duration::from_secs(60),
            poll_interval: Duration::from_secs(60),
            retry_base: Duration::from_secs(1),
            retry_max: Duration::from_secs(10),
            ..ProjectDataPurgeConfig::default()
        },
    );

    // Project 42 exists -> cancelled without touching its proxy_logs row.
    let first = purger.run_once().await.expect("first purge pass");
    assert_eq!(first, PassOutcome::Cancelled);

    // Project 77 does not exist -> its 2 proxy_logs rows are removed.
    let second = purger.run_once().await.expect("second purge pass");
    assert_eq!(second, PassOutcome::Removed(2));

    // Next pass sees 0 remaining rows and marks project 77 completed.
    let third = purger.run_once().await.expect("third purge pass");
    assert_eq!(third, PassOutcome::Completed);

    let remaining_deleted: i64 = db
        .query_one_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            "SELECT COUNT(*) AS n FROM proxy_logs WHERE project_id = 77".to_string(),
        ))
        .await
        .expect("count deleted project logs")
        .expect("row")
        .try_get("", "n")
        .expect("n");
    assert_eq!(remaining_deleted, 0);

    let remaining_active: i64 = db
        .query_one_raw(Statement::from_string(
            DatabaseBackend::Sqlite,
            "SELECT COUNT(*) AS n FROM proxy_logs WHERE project_id = 42".to_string(),
        ))
        .await
        .expect("count active project logs")
        .expect("row")
        .try_get("", "n")
        .expect("n");
    assert_eq!(remaining_active, 1);
}
