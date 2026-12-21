// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Embedded Turso database connection, WAL lifecycle, advisory locks,
//! in-process control-plane event bus, and batch insert utilities.

#![cfg_attr(
    test,
    allow(
        clippy::disallowed_methods,
        reason = "tests read fixture configuration from the environment"
    )
)]

pub use sea_orm;
pub use turso;

pub mod advisory_lock;
pub mod approx_count;
mod connection;
pub mod events;
pub mod json_rows_insert;

pub use advisory_lock::{
    acquire_advisory_lock, acquire_named_lock, global_advisory_locks, try_acquire_advisory_lock,
    try_acquire_named_lock, AdvisoryLockGuard, AdvisoryLockRegistry,
};
pub use approx_count::{approximate_row_count, count_for_pagination, CountKind};
pub use connection::{
    cancel_migration_backend, checkpoint_wal, connect_for_migrate, connect_options, connect_pooled,
    connect_without_migrations, default_database_path, default_database_url, normalize_turso_url,
    raw_turso_database, retry_database_startup, shutdown_database, wait_for_database, DbConnection,
    PoolSettings, StartupAttemptFailure, DEFAULT_DATABASE_STARTUP_WAIT, DEFAULT_MAX_CONNECTIONS,
    DEFAULT_MIN_CONNECTIONS,
};
pub use events::{
    control_plane_events, notify_channel, ControlPlaneEventBus, ControlPlaneNotification,
};
pub use json_rows_insert::{
    json_date, json_float, json_timestamp, serialize_timestamp, value_to_json, JsonRowsInsert,
    JsonRowsInsertError,
};
