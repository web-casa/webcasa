// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Post-migration maintenance hooks (lightweight no-ops on embedded Turso; all
//! baseline indexes are created during the initial Turso migration).

use crate::error::SchemaResult;
use sea_orm::DatabaseConnection;
use std::time::Duration;

pub const DETACH_TELEMETRY_FOREIGN_KEYS_STEP: &str = "detach_telemetry_foreign_keys";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TelemetryForeignKey {
    pub table: String,
    pub constraint: String,
    pub parent: String,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct VaultAuditBackfillSummary {
    pub batches: u64,
    pub attributed: u64,
}

#[derive(Debug, Clone)]
pub enum MaintenanceProgress<'a> {
    PhaseBackend { pid: i32 },
    IndexStarted { name: &'a str },
    IndexFinished { name: &'a str, elapsed: Duration },
    ForeignKeyDetachStarted {
        table: &'a str,
        constraint: &'a str,
        chunks: usize,
    },
    ForeignKeyDetachFinished {
        table: &'a str,
        constraint: &'a str,
        chunks: usize,
        per_chunk: bool,
        elapsed: Duration,
    },
    AggregateStarted { view: &'a str, windows: usize },
    AggregateWindow {
        view: &'a str,
        index: usize,
        total: usize,
        elapsed: Duration,
        error: Option<String>,
    },
    AggregateFinished {
        view: &'a str,
        windows: usize,
        failed: usize,
        elapsed: Duration,
    },
}

pub async fn remaining_telemetry_foreign_keys(
    _db: &DatabaseConnection,
) -> Result<Vec<TelemetryForeignKey>, sea_orm::DbErr> {
    Ok(Vec::new())
}

pub async fn detach_telemetry_foreign_keys(_db: &DatabaseConnection) -> SchemaResult<()> {
    Ok(())
}

pub async fn reconcile_otel_trace_summaries(_db: &DatabaseConnection) -> SchemaResult<()> {
    Ok(())
}

pub async fn run_post_migration_indexes(db: &DatabaseConnection) -> SchemaResult<()> {
    run_post_migration_indexes_streaming(db, |_| {}).await
}

pub async fn run_post_migration_indexes_streaming<F>(
    db: &DatabaseConnection,
    mut on_progress: F,
) -> SchemaResult<()>
where
    F: FnMut(MaintenanceProgress<'_>),
{
    use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
    use std::time::Instant;

    if matches!(db.get_database_backend(), DatabaseBackend::Postgres) {
        const INDEX_NAME: &str = "idx_deployments_pinned_project";
        on_progress(MaintenanceProgress::IndexStarted { name: INDEX_NAME });
        let started = Instant::now();
        db.execute_raw(Statement::from_string(
            DatabaseBackend::Postgres,
            "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deployments_pinned_project \
             ON deployments (project_id) WHERE pinned = TRUE"
                .to_string(),
        ))
        .await
        .map_err(|err| {
            crate::error::SchemaError::Service(webcasa_core::ServiceError::Database(format!(
                "Failed to create post-migration index '{INDEX_NAME}': {err}"
            )))
        })?;
        on_progress(MaintenanceProgress::IndexFinished {
            name: INDEX_NAME,
            elapsed: started.elapsed(),
        });
    }
    Ok(())
}

pub async fn run_post_migration_backfill(db: &DatabaseConnection) -> SchemaResult<()> {
    run_post_migration_backfill_streaming(db, |_| {}).await
}

pub async fn run_post_migration_backfill_streaming<F>(
    _db: &DatabaseConnection,
    _on_progress: F,
) -> SchemaResult<()>
where
    F: FnMut(MaintenanceProgress<'_>),
{
    Ok(())
}

pub async fn run_vault_audit_backfill(
    _db: &DatabaseConnection,
) -> SchemaResult<VaultAuditBackfillSummary> {
    Ok(VaultAuditBackfillSummary::default())
}
