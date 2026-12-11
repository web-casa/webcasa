// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso database schema guard and migration runner.

mod error;
pub mod lock_capacity;
mod maintenance;
mod migrations;
pub mod schema_guard;

pub use error::{SchemaError, SchemaResult};
pub use lock_capacity::{read_lock_capacity, LockCapacity, LockSlotsExhausted};
pub use maintenance::{
    detach_telemetry_foreign_keys, reconcile_otel_trace_summaries,
    remaining_telemetry_foreign_keys, run_post_migration_backfill,
    run_post_migration_backfill_streaming, run_post_migration_indexes,
    run_post_migration_indexes_streaming, run_vault_audit_backfill, MaintenanceProgress,
    TelemetryForeignKey, VaultAuditBackfillSummary, DETACH_TELEMETRY_FOREIGN_KEYS_STEP,
};
pub use migrations::{
    defined_migration_count, ensure_no_unprotected_upgrade, establish_connection,
    get_pending_migration_names, run_migrations, run_migrations_reported, run_migrations_streaming,
    MigrationProgress, MigrationRunReport, MigrationStepResult,
};
pub use schema_guard::{check_schema_compatibility, SchemaGuardError, SchemaStatus};

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn establish_connection_migrates_fresh_turso_db_and_reports_up_to_date() {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());

        let raw = webcasa_database::connect_without_migrations(&url)
            .await
            .expect("connect");
        assert_eq!(
            check_schema_compatibility(&raw).await.expect("check fresh"),
            SchemaStatus::Fresh
        );
        webcasa_database::shutdown_database(&raw)
            .await
            .expect("shutdown raw");

        let db = establish_connection(&url)
            .await
            .expect("establish_connection");
        assert!(matches!(
            check_schema_compatibility(&db)
                .await
                .expect("check migrated"),
            SchemaStatus::UpToDate { applied } if applied >= 1
        ));
        assert!(get_pending_migration_names(&db)
            .await
            .expect("pending")
            .is_empty());

        webcasa_database::shutdown_database(&db)
            .await
            .expect("shutdown");
    }
}
