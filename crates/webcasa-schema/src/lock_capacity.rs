// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Lock-capacity compatibility types (no-op on embedded Turso; PostgreSQL lock
//! slot exhaustion does not apply to Turso).

use webcasa_database::DbConnection;

const LOCKS_PER_CHUNK: i64 = 2;
const DEFAULT_MAX_LOCKS_PER_TRANSACTION: i64 = 64;
const SUGGESTION_STEP: i64 = 64;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HypertableChunks {
    pub hypertable: String,
    pub chunks: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LockCapacity {
    pub max_locks_per_transaction: i64,
    pub max_connections: i64,
    pub max_prepared_transactions: i64,
    pub timescaledb: bool,
    pub hypertables: Vec<HypertableChunks>,
}

impl LockCapacity {
    fn lock_table_backends(&self) -> i64 {
        (self.max_connections + self.max_prepared_transactions).max(1)
    }

    pub fn lock_slots(&self) -> i64 {
        self.max_locks_per_transaction
            .saturating_mul(self.lock_table_backends())
    }

    pub fn total_chunks(&self) -> i64 {
        self.hypertables.iter().map(|table| table.chunks).sum()
    }

    pub fn largest_hypertable(&self) -> Option<&HypertableChunks> {
        self.hypertables.first()
    }

    pub fn chunks_of(&self, table: &str) -> i64 {
        self.hypertables
            .iter()
            .find(|candidate| candidate.hypertable == table)
            .map_or(0, |candidate| candidate.chunks)
    }

    pub fn locks_needed(&self) -> i64 {
        self.total_chunks().saturating_mul(LOCKS_PER_CHUNK)
    }

    pub fn at_risk(&self) -> bool {
        self.locks_needed() > self.lock_slots()
    }

    pub fn suggested_max_locks_per_transaction(&self) -> i64 {
        let needed = self.locks_needed().saturating_mul(2);
        let per_backend = ceil_div(needed, self.lock_table_backends());
        round_up(per_backend, SUGGESTION_STEP)
            .max(self.max_locks_per_transaction)
            .max(DEFAULT_MAX_LOCKS_PER_TRANSACTION)
    }

    pub fn describe(&self) -> String {
        format!(
            "Embedded Turso database ({} chunk(s), no PostgreSQL lock-slot limit)",
            self.total_chunks()
        )
    }

    pub fn remedy(&self) -> String {
        format!(
            "No lock tuning required for embedded Turso (suggested {})",
            self.suggested_max_locks_per_transaction()
        )
    }
}

fn ceil_div(value: i64, divisor: i64) -> i64 {
    if value <= 0 {
        0
    } else {
        (value + divisor - 1) / divisor
    }
}

fn round_up(value: i64, step: i64) -> i64 {
    ceil_div(value, step).saturating_mul(step)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SchemaStep {
    Migration(String),
    PostMigration(&'static str),
}

impl std::fmt::Display for SchemaStep {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Migration(name) => write!(f, "Migration {name}"),
            Self::PostMigration(name) => write!(f, "Post-migration step {name}"),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LockedTable {
    Changed(String),
    LargestHypertable(String),
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[error("{step} ran out of lock slots: {reason}")]
pub struct LockSlotsExhausted {
    pub step: SchemaStep,
    pub table: LockedTable,
    pub capacity: Option<LockCapacity>,
    pub capacity_error: Option<String>,
    pub reason: String,
}

/// Embedded Turso has no TimescaleDB hypertables or PostgreSQL lock-slot table.
pub async fn read_lock_capacity(_db: &DbConnection) -> Result<LockCapacity, sea_orm::DbErr> {
    Ok(LockCapacity {
        max_locks_per_transaction: 1024,
        max_connections: 100,
        max_prepared_transactions: 0,
        timescaledb: false,
        hypertables: Vec::new(),
    })
}
