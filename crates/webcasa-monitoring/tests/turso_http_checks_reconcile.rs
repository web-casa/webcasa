// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use async_trait::async_trait;
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, Statement};
use sea_orm_migration::MigratorTrait;
use std::sync::Arc;
use webcasa_core::notifications::{
    EmailMessage, NotificationData, NotificationError, NotificationService,
};
use webcasa_core::EncryptionService;
use webcasa_monitoring::http_checks::HttpChecksService;

struct NoopNotifications;

#[async_trait]
impl NotificationService for NoopNotifications {
    async fn send_email(&self, _: EmailMessage) -> Result<(), NotificationError> {
        Ok(())
    }
    async fn send_notification(&self, _: NotificationData) -> Result<(), NotificationError> {
        Ok(())
    }
    async fn is_configured(&self) -> Result<bool, NotificationError> {
        Ok(false)
    }
}

async fn setup_turso_service() -> (
    tempfile::TempDir,
    Arc<DatabaseConnection>,
    Arc<EncryptionService>,
    HttpChecksService,
) {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("http_checks_reconcile.db");
    let db = webcasa_database::connect_without_migrations(db_path.to_str().expect("utf8 path"))
        .await
        .expect("connect turso");
    webcasa_migrations::Migrator::up(db.as_ref(), None)
        .await
        .expect("migrate");
    let encryption = Arc::new(EncryptionService::new_from_password(
        "test-only-not-a-live-credential",
    ));
    let service = HttpChecksService::new(
        db.clone(),
        encryption.clone(),
        Arc::new(NoopNotifications),
    )
    .expect("init HttpChecksService");
    (dir, db, encryption, service)
}

async fn seed_project(db: &DatabaseConnection, project_id: i32, now: &str) {
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO projects (id, name, slug, repo_name, repo_owner, directory, main_branch, preset, created_at, updated_at, is_deleted) VALUES ($1, 'test-proj', 'test-proj', 'repo', 'owner', '.', 'main', 'docker', $2, $2, 0)",
        [project_id.into(), now.into()],
    ))
    .await
    .expect("seed project");
}

fn test_pem_cert(cn: &str) -> String {
    rcgen::generate_simple_self_signed(vec![cn.to_string()])
        .expect("generate test cert")
        .cert
        .pem()
}

#[tokio::test]
async fn reconcile_secrets_handles_rotation_suppression_and_corrupt_backoff() {
    let (_dir, db, encryption, service) = setup_turso_service().await;
    let t0 = "2026-12-07T10:00:00+00:00";
    let t1 = "2026-12-07T10:05:00+00:00";
    let t2 = "2026-12-07T10:10:00+00:00";
    let t3 = "2026-12-07T10:15:00+00:00";
    seed_project(&db, 1, t0).await;

    let plain_enc = encryption
        .encrypt_string("ordinary-non-credential-value")
        .expect("encrypt");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO secrets (id, project_id, key, value, include_in_preview, created_at, updated_at) VALUES (1, 1, 'APP_TLS_CERT', $1, 0, $2, $2)",
        [plain_enc.into(), t0.into()],
    ))
    .await
    .expect("seed secret");

    // 1. Initial scan records observed_updated_at without violating NOT NULL.
    service.reconcile_secrets().await.expect("first reconcile");
    let row = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT observed_updated_at, retry_after FROM secret_check_detection WHERE secret_id = 1",
            [],
        ))
        .await
        .expect("query detection")
        .expect("detection row exists");
    assert_eq!(row.try_get::<String>("", "observed_updated_at").unwrap(), t0);
    assert!(row
        .try_get::<Option<String>>("", "retry_after")
        .unwrap()
        .is_none());

    // 2. Rotating to a PEM certificate creates an enabled automatic check with 86400s interval.
    let cert1_enc = encryption
        .encrypt_string(&test_pem_cert("v1.example.invalid"))
        .expect("encrypt cert1");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE secrets SET value = $1, updated_at = $2 WHERE id = 1",
        [cert1_enc.into(), t1.into()],
    ))
    .await
    .expect("rotate to cert1");
    service
        .reconcile_secrets()
        .await
        .expect("reconcile cert1");

    let check_row = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT id, automatic_provider, enabled, interval_seconds FROM http_checks WHERE secret_id = 1",
            [],
        ))
        .await
        .expect("query http_checks")
        .expect("automatic http check created");
    let check_id: i32 = check_row.try_get("", "id").unwrap();
    let provider: String = check_row
        .try_get::<Option<String>>("", "automatic_provider")
        .unwrap()
        .expect("provider set");
    assert!(check_row.try_get::<bool>("", "enabled").unwrap());
    assert_eq!(
        check_row.try_get::<i32>("", "interval_seconds").unwrap(),
        86400
    );

    // 3. Same-provider rotation (cert1 -> cert2) must clear stale result and in-flight lease
    //    while keeping a user-paused check paused.
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE http_checks SET enabled = 0, last_result = '{\"status\":\"ok\"}', last_checked_at = $1, lease_token = 'tok-1', lease_until = $1 WHERE id = $2",
        [t1.into(), check_id.into()],
    ))
    .await
    .expect("seed stale check result and pause");

    let cert2_enc = encryption
        .encrypt_string(&test_pem_cert("v2.example.invalid"))
        .expect("encrypt cert2");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE secrets SET value = $1, updated_at = $2 WHERE id = 1",
        [cert2_enc.into(), t2.into()],
    ))
    .await
    .expect("rotate to cert2");
    service
        .reconcile_secrets()
        .await
        .expect("reconcile cert2");

    let rotated_row = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT enabled, last_result, last_checked_at, lease_token, lease_until FROM http_checks WHERE id = $1",
            [check_id.into()],
        ))
        .await
        .expect("query rotated check")
        .expect("check row exists");
    assert!(
        !rotated_row.try_get::<bool>("", "enabled").unwrap(),
        "paused automatic check must stay paused on rotation"
    );
    assert!(rotated_row
        .try_get::<Option<String>>("", "last_result")
        .unwrap()
        .is_none());
    assert!(rotated_row
        .try_get::<Option<String>>("", "last_checked_at")
        .unwrap()
        .is_none());
    assert!(rotated_row
        .try_get::<Option<String>>("", "lease_token")
        .unwrap()
        .is_none());
    assert!(rotated_row
        .try_get::<Option<String>>("", "lease_until")
        .unwrap()
        .is_none());

    // 4. Rotating into a suppressed provider must remove an obsolete automatic check
    //    from a previous provider while preserving manual checks.
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE http_checks SET automatic_provider = 'previous_provider' WHERE id = $1",
        [check_id.into()],
    ))
    .await
    .expect("simulate previous provider automatic check");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO secret_check_suppressions (secret_id, automatic_provider) VALUES (1, $1)",
        [provider.into()],
    ))
    .await
    .expect("suppress current provider");
    let cert3_enc = encryption
        .encrypt_string(&test_pem_cert("v3.example.invalid"))
        .expect("encrypt cert3");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE secrets SET value = $1, updated_at = $2 WHERE id = 1",
        [cert3_enc.into(), t3.into()],
    ))
    .await
    .expect("rotate into suppressed provider");
    service
        .reconcile_secrets()
        .await
        .expect("reconcile suppressed rotation");
    let remaining_auto = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT id FROM http_checks WHERE secret_id = 1 AND automatic_provider IS NOT NULL",
            [],
        ))
        .await
        .expect("query remaining auto checks");
    assert!(
        remaining_auto.is_none(),
        "obsolete automatic check must be removed when replacement provider is suppressed"
    );

    // 5. Corrupt ciphertext backs off (retry_after unchanged on immediate rescan)
    //    and advances retry_after once expired without duplicating history.
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO secrets (id, project_id, key, value, include_in_preview, created_at, updated_at) VALUES (2, 1, 'BROKEN_SECRET', 'not-valid-ciphertext', 0, $1, $1)",
        [t3.into()],
    ))
    .await
    .expect("seed corrupt secret");
    service
        .reconcile_secrets()
        .await
        .expect("reconcile corrupt #1");
    let retry_1: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM secret_check_detection WHERE secret_id = 2",
            [],
        ))
        .await
        .expect("query retry_1")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();

    // Immediate rescan must skip the backed-off secret (retry_after unchanged).
    service
        .reconcile_secrets()
        .await
        .expect("reconcile corrupt #2");
    let retry_2: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM secret_check_detection WHERE secret_id = 2",
            [],
        ))
        .await
        .expect("query retry_2")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();
    assert_eq!(retry_1, retry_2, "backed-off secret should not retry immediately");

    // Expire retry_after into the past and confirm reconciliation retries & advances it
    // without inserting a duplicate detection_unavailable history row.
    let expired = "2020-01-01T00:00:00+00:00";
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE secret_check_detection SET retry_after = $1 WHERE secret_id = 2",
        [expired.into()],
    ))
    .await
    .expect("expire retry_after");
    service
        .reconcile_secrets()
        .await
        .expect("reconcile corrupt after expiry");
    let retry_3: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM secret_check_detection WHERE secret_id = 2",
            [],
        ))
        .await
        .expect("query retry_3")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();
    assert!(
        retry_3.as_str() > expired,
        "expired corrupt secret must advance retry_after on retry"
    );

    let history_count: i64 = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT COUNT(*) AS cnt FROM secret_history WHERE secret_id = 2 AND kind = 'detection_unavailable'",
            [],
        ))
        .await
        .expect("count secret_history")
        .expect("row")
        .try_get("", "cnt")
        .unwrap();
    assert_eq!(history_count, 1);
}

#[tokio::test]
async fn reconcile_variables_rotates_and_backs_off_corrupt_ciphertext_on_turso() {
    let (_dir, db, encryption, service) = setup_turso_service().await;
    let t0 = "2026-12-07T11:00:00+00:00";
    let t1 = "2026-12-07T11:05:00+00:00";
    seed_project(&db, 1, t0).await;

    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO env_vars (id, project_id, key, value, is_encrypted, include_in_preview, created_at, updated_at) VALUES (1, 1, 'SERVICE_CERT', 'plain-placeholder', 0, 0, $1, $1)",
        [t0.into()],
    ))
    .await
    .expect("seed env_var");
    service
        .reconcile_variables()
        .await
        .expect("first var reconcile");

    let cert_enc = encryption
        .encrypt_string(&test_pem_cert("env.example.invalid"))
        .expect("encrypt cert");
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE env_vars SET value = $1, is_encrypted = 1, updated_at = $2 WHERE id = 1",
        [cert_enc.into(), t1.into()],
    ))
    .await
    .expect("rotate env_var");
    service
        .reconcile_variables()
        .await
        .expect("reconcile rotated env_var");

    let check_row = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT enabled, interval_seconds FROM http_checks WHERE env_var_id = 1 AND automatic_provider IS NOT NULL",
            [],
        ))
        .await
        .expect("query env http_checks")
        .expect("rotated env var should create automatic http check");
    assert!(check_row.try_get::<bool>("", "enabled").unwrap());
    assert_eq!(
        check_row.try_get::<i32>("", "interval_seconds").unwrap(),
        86400
    );

    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO env_vars (id, project_id, key, value, is_encrypted, include_in_preview, created_at, updated_at) VALUES (2, 1, 'BROKEN_VAR', 'corrupt-ciphertext', 1, 0, $1, $1)",
        [t1.into()],
    ))
    .await
    .expect("seed corrupt env_var");
    service.reconcile_variables().await.expect("corrupt var #1");
    let retry_1: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM env_check_detection WHERE env_var_id = 2",
            [],
        ))
        .await
        .expect("query var retry_1")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();
    service.reconcile_variables().await.expect("corrupt var #2");
    let retry_2: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM env_check_detection WHERE env_var_id = 2",
            [],
        ))
        .await
        .expect("query var retry_2")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();
    assert_eq!(retry_1, retry_2);

    let expired = "2020-01-01T00:00:00+00:00";
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "UPDATE env_check_detection SET retry_after = $1 WHERE env_var_id = 2",
        [expired.into()],
    ))
    .await
    .expect("expire var retry_after");
    service
        .reconcile_variables()
        .await
        .expect("corrupt var after expiry");
    let retry_3: String = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT retry_after FROM env_check_detection WHERE env_var_id = 2",
            [],
        ))
        .await
        .expect("query var retry_3")
        .expect("row")
        .try_get("", "retry_after")
        .unwrap();
    assert!(retry_3.as_str() > expired);

    let history_count: i64 = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT COUNT(*) AS cnt FROM env_var_history WHERE env_var_id = 2 AND kind = 'detection_unavailable'",
            [],
        ))
        .await
        .expect("count env_var_history")
        .expect("row")
        .try_get("", "cnt")
        .unwrap();
    assert_eq!(history_count, 1);
}

#[tokio::test]
async fn upgrade_migration_repairs_legacy_zero_interval_automatic_checks_without_unpausing_valid_checks()
{
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("http_checks_upgrade.db");
    let db = webcasa_database::connect_without_migrations(db_path.to_str().expect("utf8 path"))
        .await
        .expect("connect turso");

    // Apply only pre-repair migrations (5 migrations before m20261208_000001).
    webcasa_migrations::Migrator::up(db.as_ref(), Some(5))
        .await
        .expect("migrate up to pre-repair");
    let t0 = "2026-12-07T09:00:00+00:00";
    seed_project(&db, 1, t0).await;

    // Seed: (1) legacy automatic check with Turso fallback defaults (enabled=0, interval=0),
    //       (2) legitimately paused automatic check (enabled=0, interval=86400).
    db.execute_raw(Statement::from_sql_and_values(
        DatabaseBackend::Sqlite,
        "INSERT INTO http_checks (id, project_id, kind, name, automatic_provider, encrypted_spec, enabled, interval_seconds, next_check_at, last_notified_fingerprint, consecutive_unknowns, created_at, updated_at)
         VALUES (1, 1, 'local', 'Legacy auto', 'x509', 'enc', 0, 0, $1, '', 0, $1, $1),
                (2, 1, 'local', 'Paused auto', 'x509', 'enc', 0, 86400, $1, '', 0, $1, $1)",
        [t0.into()],
    ))
    .await
    .expect("seed legacy and paused automatic checks");

    // Apply remaining migrations including m20261208_000001_repair_legacy_automatic_http_checks.
    webcasa_migrations::Migrator::up(db.as_ref(), None)
        .await
        .expect("apply repair migration");

    let legacy = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT enabled, interval_seconds FROM http_checks WHERE id = 1",
            [],
        ))
        .await
        .expect("query legacy")
        .expect("row");
    assert!(legacy.try_get::<bool>("", "enabled").unwrap());
    assert_eq!(legacy.try_get::<i32>("", "interval_seconds").unwrap(), 86400);

    let paused = db
        .query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT enabled, interval_seconds FROM http_checks WHERE id = 2",
            [],
        ))
        .await
        .expect("query paused")
        .expect("row");
    assert!(
        !paused.try_get::<bool>("", "enabled").unwrap(),
        "user-paused automatic check with valid interval must stay paused"
    );
    assert_eq!(paused.try_get::<i32>("", "interval_seconds").unwrap(), 86400);
}
