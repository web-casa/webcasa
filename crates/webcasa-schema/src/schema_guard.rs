// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Startup schema compatibility guard for embedded Turso.

use sea_orm::{ConnectionTrait, DbBackend, DbErr, Statement};
use sea_orm_migration::MigratorTrait;
use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use webcasa_database::DbConnection;
use webcasa_migrations::Migrator;
use tracing::warn;

const BINARY_VERSION: &str = env!("CARGO_PKG_VERSION");
const MAX_LISTED_UNKNOWN: usize = 10;

pub const UPGRADE_ROLLBACK_DOCS_URL: &str =
    "https://docs.web.casa/upgrade#roll-back-an-upgrade";

static NEWER_SCHEMA_WARNED: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SchemaStatus {
    Fresh,
    UpToDate {
        applied: usize,
    },
    PendingUpgrade {
        applied: usize,
        pending: Vec<String>,
    },
    NewerThanBinary {
        applied: usize,
        unknown: Vec<String>,
        pending: Vec<String>,
    },
}

impl SchemaStatus {
    pub fn is_up_to_date(&self) -> bool {
        matches!(self, Self::UpToDate { .. })
    }

    pub fn pending(&self) -> &[String] {
        match self {
            Self::PendingUpgrade { pending, .. } | Self::NewerThanBinary { pending, .. } => pending,
            Self::Fresh | Self::UpToDate { .. } => &[],
        }
    }

    pub fn applied(&self) -> usize {
        match self {
            Self::Fresh => 0,
            Self::UpToDate { applied }
            | Self::PendingUpgrade { applied, .. }
            | Self::NewerThanBinary { applied, .. } => *applied,
        }
    }

    pub fn newer_schema_warning(&self) -> Option<String> {
        match self {
            Self::NewerThanBinary { unknown, .. } => Some(newer_schema_message(BINARY_VERSION, unknown)),
            _ => None,
        }
    }

    pub fn log_if_newer(&self) {
        if let Some(message) = self.newer_schema_warning() {
            if !NEWER_SCHEMA_WARNED.swap(true, Ordering::Relaxed) {
                warn!("{message}");
            }
        }
    }
}

#[derive(Debug, thiserror::Error)]
pub enum SchemaGuardError {
    #[error("Startup schema check failed while {operation}: {source}")]
    ReadLedger {
        operation: &'static str,
        #[source]
        source: DbErr,
    },
}

fn newer_schema_message(binary_version: &str, unknown: &[String]) -> String {
    let listed: Vec<&str> = unknown
        .iter()
        .take(MAX_LISTED_UNKNOWN)
        .map(String::as_str)
        .collect();
    let suffix = if unknown.len() > MAX_LISTED_UNKNOWN {
        format!(" (+{} more)", unknown.len() - MAX_LISTED_UNKNOWN)
    } else {
        String::new()
    };
    format!(
        "Database schema contains {} migration(s) newer than this Web.Casa binary ({binary_version}): {}{suffix}. \
         Continuing with known migrations only; see {UPGRADE_ROLLBACK_DOCS_URL}",
        unknown.len(),
        listed.join(", ")
    )
}

async fn ledger_exists(db: &DbConnection) -> Result<bool, SchemaGuardError> {
    let row = db
        .query_one_raw(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'seaql_migrations'"
                .to_string(),
        ))
        .await
        .map_err(|source| SchemaGuardError::ReadLedger {
            operation: "checking whether seaql_migrations exists",
            source,
        })?;
    Ok(row.is_some())
}

async fn read_applied_migrations(db: &DbConnection) -> Result<Vec<String>, SchemaGuardError> {
    let rows = db
        .query_all_raw(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT version FROM seaql_migrations ORDER BY version".to_string(),
        ))
        .await
        .map_err(|source| SchemaGuardError::ReadLedger {
            operation: "reading applied versions from seaql_migrations",
            source,
        })?;

    let mut applied = Vec::with_capacity(rows.len());
    for row in rows {
        let version = row
            .try_get::<String>("", "version")
            .map_err(|source| SchemaGuardError::ReadLedger {
                operation: "decoding version from seaql_migrations",
                source,
            })?;
        applied.push(version);
    }
    Ok(applied)
}

/// Inspect `seaql_migrations` without modifying the database.
pub async fn check_schema_compatibility(
    db: &DbConnection,
) -> Result<SchemaStatus, SchemaGuardError> {
    if !ledger_exists(db).await? {
        return Ok(SchemaStatus::Fresh);
    }
    let applied_list = read_applied_migrations(db).await?;
    if applied_list.is_empty() {
        return Ok(SchemaStatus::Fresh);
    }

    let defined: Vec<String> = Migrator::migrations()
        .into_iter()
        .map(|m| m.name().to_string())
        .collect();
    let defined_set: HashSet<&str> = defined.iter().map(String::as_str).collect();
    let applied_set: HashSet<&str> = applied_list.iter().map(String::as_str).collect();

    let unknown: Vec<String> = applied_list
        .iter()
        .filter(|name| !defined_set.contains(name.as_str()))
        .cloned()
        .collect();
    let pending: Vec<String> = defined
        .iter()
        .filter(|name| !applied_set.contains(name.as_str()))
        .cloned()
        .collect();

    if !unknown.is_empty() {
        return Ok(SchemaStatus::NewerThanBinary {
            applied: applied_list.len(),
            unknown,
            pending,
        });
    }
    if pending.is_empty() {
        Ok(SchemaStatus::UpToDate {
            applied: applied_list.len(),
        })
    } else {
        Ok(SchemaStatus::PendingUpgrade {
            applied: applied_list.len(),
            pending,
        })
    }
}
