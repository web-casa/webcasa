// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! In-process advisory lock registry replacing PostgreSQL `pg_advisory_lock` /
//! `pg_try_advisory_lock` in the single-process embedded Turso control plane.

use dashmap::DashMap;
use std::sync::{Arc, LazyLock};
use tokio::sync::{Mutex, OwnedMutexGuard};

/// Keyed in-process mutual exclusion registry.
///
/// Replaces PostgreSQL session/transaction advisory locks (`pg_try_advisory_lock`,
/// `pg_advisory_lock`) without touching the database or risking `SQLITE_BUSY`.
#[derive(Debug, Default)]
pub struct AdvisoryLockRegistry {
    locks: DashMap<i64, Arc<Mutex<()>>>,
}

impl AdvisoryLockRegistry {
    pub fn new() -> Self {
        Self {
            locks: DashMap::new(),
        }
    }

    fn entry(&self, key: i64) -> Arc<Mutex<()>> {
        self.locks
            .entry(key)
            .or_insert_with(|| Arc::new(Mutex::new(())))
            .clone()
    }

    /// Non-blocking lock acquisition (equivalent to `pg_try_advisory_lock`).
    /// Returns `Some(guard)` if acquired, or `None` if another task currently holds `key`.
    pub fn try_acquire(&self, key: i64) -> Option<OwnedMutexGuard<()>> {
        let mutex = self.entry(key);
        mutex.try_lock_owned().ok()
    }

    /// Blocking (async) lock acquisition (equivalent to `pg_advisory_lock`).
    pub async fn acquire(&self, key: i64) -> OwnedMutexGuard<()> {
        let mutex = self.entry(key);
        mutex.lock_owned().await
    }

    /// Derive a deterministic 64-bit lock key from a symbolic lock name (FNV-1a 64-bit).
    pub fn key_for_name(name: &str) -> i64 {
        let mut hash: u64 = 0xcbf29ce484222325;
        for byte in name.as_bytes() {
            hash ^= *byte as u64;
            hash = hash.wrapping_mul(0x100000001b3);
        }
        hash as i64
    }
}

static GLOBAL_ADVISORY_LOCKS: LazyLock<AdvisoryLockRegistry> =
    LazyLock::new(AdvisoryLockRegistry::new);

/// Access the process-wide advisory lock registry.
pub fn global_advisory_locks() -> &'static AdvisoryLockRegistry {
    &GLOBAL_ADVISORY_LOCKS
}

/// Non-blocking acquisition on the process-wide advisory lock registry.
pub fn try_acquire_advisory_lock(key: i64) -> Option<OwnedMutexGuard<()>> {
    global_advisory_locks().try_acquire(key)
}

/// Non-blocking acquisition by symbolic lock name.
pub fn try_acquire_named_lock(name: &str) -> Option<OwnedMutexGuard<()>> {
    let key = AdvisoryLockRegistry::key_for_name(name);
    global_advisory_locks().try_acquire(key)
}

/// Async acquisition on the process-wide advisory lock registry.
pub async fn acquire_advisory_lock(key: i64) -> OwnedMutexGuard<()> {
    global_advisory_locks().acquire(key).await
}

/// Async acquisition by symbolic lock name.
pub async fn acquire_named_lock(name: &str) -> OwnedMutexGuard<()> {
    let key = AdvisoryLockRegistry::key_for_name(name);
    global_advisory_locks().acquire(key).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn try_acquire_is_exclusive_until_guard_drops() {
        let registry = AdvisoryLockRegistry::new();
        let guard = registry.try_acquire(42);
        assert!(guard.is_some());
        assert!(registry.try_acquire(42).is_none());
        drop(guard);
        assert!(registry.try_acquire(42).is_some());
    }

    #[test]
    fn named_keys_are_deterministic_and_distinct() {
        let a = AdvisoryLockRegistry::key_for_name("temps_shield_promote");
        let b = AdvisoryLockRegistry::key_for_name("temps_shield_promote");
        let c = AdvisoryLockRegistry::key_for_name("temps_shield_prune");
        assert_eq!(a, b);
        assert_ne!(a, c);
    }
}
