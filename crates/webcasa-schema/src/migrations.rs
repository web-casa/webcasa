// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso migration runner.

use crate::error::{SchemaError, SchemaResult};
use crate::lock_capacity::LockSlotsExhausted;
use crate::schema_guard::{check_schema_compatibility, SchemaStatus};
use sea_orm_migration::MigratorTrait;
use std::sync::Arc;
use std::time::{Duration, Instant};
use webcasa_core::{ServiceError, ServiceResult};
use webcasa_database::{connect_pooled, DbConnection};
use webcasa_migrations::Migrator;
use tracing::{debug, info};

#[derive(Debug, Clone)]
pub struct MigrationStepResult {
    pub name: String,
    pub success: bool,
    pub elapsed: Duration,
    pub error: Option<String>,
    pub lock_exhaustion: Option<LockSlotsExhausted>,
}

#[derive(Debug, Clone)]
pub struct MigrationRunReport {
    pub planned: Vec<String>,
    pub results: Vec<MigrationStepResult>,
}

impl MigrationRunReport {
    pub fn all_succeeded(&self) -> bool {
        self.results.len() == self.planned.len() && self.results.iter().all(|r| r.success)
    }

    pub fn failed_step(&self) -> Option<&MigrationStepResult> {
        self.results.iter().find(|r| !r.success)
    }

    pub fn failed(&self) -> Option<&MigrationStepResult> {
        self.failed_step()
    }

    pub fn unattempted(&self) -> &[String] {
        &self.planned[self.results.len()..]
    }
}

#[derive(Debug, Clone)]
pub enum MigrationProgress<'a> {
    Started {
        index: usize,
        total: usize,
        name: &'a str,
    },
    Finished {
        index: usize,
        total: usize,
        result: &'a MigrationStepResult,
    },
}

pub fn defined_migration_count() -> usize {
    Migrator::migrations().len()
}

pub async fn get_pending_migration_names(db: &DbConnection) -> ServiceResult<Vec<String>> {
    let status = check_schema_compatibility(db)
        .await
        .map_err(|e| ServiceError::Database(e.to_string()))?;
    match status {
        SchemaStatus::Fresh => Ok(Migrator::migrations()
            .into_iter()
            .map(|m| m.name().to_string())
            .collect()),
        SchemaStatus::UpToDate { .. } => Ok(Vec::new()),
        SchemaStatus::PendingUpgrade { pending, .. }
        | SchemaStatus::NewerThanBinary { pending, .. } => Ok(pending),
    }
}

pub async fn ensure_no_unprotected_upgrade(_db: &DbConnection) -> SchemaResult<()> {
    Ok(())
}

/// Apply all pending embedded Turso migrations.
pub async fn run_migrations(db: &DbConnection) -> SchemaResult<()> {
    let report = run_migrations_streaming(db, |_| {}).await?;
    if let Some(failed) = report.failed_step() {
        return Err(SchemaError::Service(ServiceError::Database(format!(
            "Migration '{}' failed: {}",
            failed.name,
            failed.error.as_deref().unwrap_or("unknown error")
        ))));
    }
    Ok(())
}

pub async fn run_migrations_reported(db: &DbConnection) -> SchemaResult<MigrationRunReport> {
    run_migrations_streaming(db, |_| {}).await
}

pub async fn run_migrations_streaming<F>(
    db: &DbConnection,
    mut on_progress: F,
) -> SchemaResult<MigrationRunReport>
where
    F: FnMut(MigrationProgress<'_>),
{
    let status = check_schema_compatibility(db)
        .await
        .map_err(|e| SchemaError::Service(ServiceError::Database(e.to_string())))?;
    status.log_if_newer();

    let planned = get_pending_migration_names(db)
        .await
        .map_err(SchemaError::Service)?;
    if planned.is_empty() {
        debug!("Embedded Turso schema is already up to date");
        return Ok(MigrationRunReport {
            planned,
            results: Vec::new(),
        });
    }

    let total = planned.len();
    info!(pending = total, "Applying embedded Turso migrations");
    let mut results = Vec::with_capacity(total);

    for (idx, name) in planned.iter().enumerate() {
        let index = idx + 1;
        on_progress(MigrationProgress::Started { index, total, name });
        let started = Instant::now();
        match Migrator::up(db, Some(1)).await {
            Ok(()) => {
                let step = MigrationStepResult {
                    name: name.clone(),
                    success: true,
                    elapsed: started.elapsed(),
                    error: None,
                    lock_exhaustion: None,
                };
                on_progress(MigrationProgress::Finished {
                    index,
                    total,
                    result: &step,
                });
                results.push(step);
            }
            Err(err) => {
                let step = MigrationStepResult {
                    name: name.clone(),
                    success: false,
                    elapsed: started.elapsed(),
                    error: Some(err.to_string()),
                    lock_exhaustion: None,
                };
                on_progress(MigrationProgress::Finished {
                    index,
                    total,
                    result: &step,
                });
                results.push(step);
                break;
            }
        }
    }

    Ok(MigrationRunReport { planned, results })
}

/// Open the embedded Turso database and run pending migrations.
pub async fn establish_connection(database_url: &str) -> ServiceResult<Arc<DbConnection>> {
    let db = connect_pooled(database_url).await?;
    run_migrations(&db).await.map_err(ServiceError::from)?;
    Ok(Arc::new(db))
}
