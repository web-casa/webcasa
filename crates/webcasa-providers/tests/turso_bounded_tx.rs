// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::time::Duration;
use sea_orm::TransactionTrait;
use webcasa_migrations::{Migrator, MigratorTrait};
use webcasa_providers::services::{begin_bounded_transaction, ExternalServiceError};

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn bounded_transaction_commits_on_embedded_turso_without_set_local() {
    let dir = tempfile::tempdir().expect("tempdir");
    let url = webcasa_database::default_database_url(dir.path());
    let db = webcasa_database::connect_pooled(&url)
        .await
        .expect("open embedded Turso db");
    Migrator::up(&db, None).await.expect("run migrations");

    let txn = begin_bounded_transaction(&db, 7, "store_inferred_parameters", Duration::from_secs(2))
        .await
        .expect("bounded transaction must open cleanly on Turso");
    txn.commit()
        .await
        .expect("bounded transaction must commit cleanly");

    webcasa_database::shutdown_database(&db)
        .await
        .expect("shutdown db");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn bounded_transaction_returns_lock_timeout_when_write_lock_is_held() {
    let dir = tempfile::tempdir().expect("tempdir");
    let url = webcasa_database::default_database_url(dir.path());
    let db = webcasa_database::connect_pooled(&url)
        .await
        .expect("open embedded Turso db");
    Migrator::up(&db, None).await.expect("run migrations");

    // Hold the exclusive embedded Turso write transaction so a second bounded
    // transaction times out cleanly instead of hanging or failing on SET LOCAL.
    let holder = db.begin().await.expect("holder transaction");

    let err = begin_bounded_transaction(&db, 99, "update_config", Duration::from_millis(50))
        .await
        .expect_err("second transaction must time out while write lock is held");
    match err {
        ExternalServiceError::LockTimeout {
            service_id,
            operation,
            timeout_secs,
        } => {
            assert_eq!(service_id, 99);
            assert_eq!(operation, "update_config");
            assert_eq!(timeout_secs, 1);
        }
        other => panic!("expected ExternalServiceError::LockTimeout, got {other:?}"),
    }

    holder.rollback().await.expect("release holder");
    webcasa_database::shutdown_database(&db)
        .await
        .expect("shutdown db");
}
