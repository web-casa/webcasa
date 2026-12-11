// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Cross-crate coordination lock shared between deployment pinning
//! (`temps-deployments`) and scheduled image cleanup (`temps-docker-housekeeping`).
//!
//! Holding this lock around pin quota updates and around the GC
//! re-check-then-remove critical section guarantees two invariants:
//! 1. Concurrent pin requests serialize on quota evaluation (together with
//!    `pg_advisory_xact_lock(DEPLOYMENT_PIN_GC_LOCK_KEY)` on PostgreSQL).
//! 2. A deployment that has successfully returned `pinned = true` cannot have
//!    its image deleted by an in-flight GC pass that already completed its
//!    pre-removal check.

use std::sync::OnceLock;
use tokio::sync::Mutex;

/// PostgreSQL transaction advisory lock key (`"TEMPSPIN"` in ASCII).
pub const DEPLOYMENT_PIN_GC_LOCK_KEY: i64 = 0x5445_4D50_5350_494E;

/// Process-wide async mutex coordinating deployment pinning and image GC.
pub fn deployment_pin_gc_mutex() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}
