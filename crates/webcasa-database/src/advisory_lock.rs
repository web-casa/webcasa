// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! In-process advisory lock registry replacing PostgreSQL `pg_advisory_lock` /
//! `pg_try_advisory_lock` in the single-process embedded Turso control plane.

use dashmap::DashMap;
use std::sync::{Arc, LazyLock, Weak};
use tokio::sync::{Mutex, OwnedMutexGuard};

/// Guard returned when an in-process advisory lock is acquired. Dropping it
/// releases the mutex and immediately removes the registry entry when no other
/// waiter still holds a strong reference to it.
#[derive(Debug)]
pub struct AdvisoryLockGuard {
    guard: Option<OwnedMutexGuard<()>>,
    locks: Arc<DashMap<i64, Weak<Mutex<()>>>>,
    key: i64,
}

impl Drop for AdvisoryLockGuard {
    fn drop(&mut self) {
        // Drop the `OwnedMutexGuard` first so its strong `Arc` count decrements
        // before checking whether the map entry can be reclaimed.
        drop(self.guard.take());
        self.locks
            .remove_if(&self.key, |_, weak| weak.strong_count() == 0);
    }
}

/// Keyed in-process mutual exclusion registry.
///
/// Replaces PostgreSQL session/transaction advisory locks (`pg_try_advisory_lock`,
/// `pg_advisory_lock`) without touching the database or risking `SQLITE_BUSY`.
/// Entries are stored as `Weak<Mutex<()>>` and reclaimed as soon as the last
/// holder and waiter drop.
#[derive(Debug, Default)]
pub struct AdvisoryLockRegistry {
    locks: Arc<DashMap<i64, Weak<Mutex<()>>>>,
}

impl AdvisoryLockRegistry {
    pub fn new() -> Self {
        Self {
            locks: Arc::new(DashMap::new()),
        }
    }

    fn entry(&self, key: i64) -> Arc<Mutex<()>> {
        use dashmap::mapref::entry::Entry;

        match self.locks.entry(key) {
            Entry::Occupied(mut occupied) => {
                if let Some(arc) = occupied.get().upgrade() {
                    return arc;
                }
                let arc = Arc::new(Mutex::new(()));
                occupied.insert(Arc::downgrade(&arc));
                arc
            }
            Entry::Vacant(vacant) => {
                let arc = Arc::new(Mutex::new(()));
                vacant.insert(Arc::downgrade(&arc));
                arc
            }
        }
    }

    /// Number of lock keys currently tracked in the registry.
    pub fn len(&self) -> usize {
        self.locks.len()
    }

    /// Whether no lock keys are currently tracked in the registry.
    pub fn is_empty(&self) -> bool {
        self.locks.is_empty()
    }

    /// Non-blocking lock acquisition (equivalent to `pg_try_advisory_lock`).
    /// Returns `Some(guard)` if acquired, or `None` if another task currently holds `key`.
    pub fn try_acquire(&self, key: i64) -> Option<AdvisoryLockGuard> {
        let mutex = self.entry(key);
        match mutex.try_lock_owned() {
            Ok(guard) => Some(AdvisoryLockGuard {
                guard: Some(guard),
                locks: Arc::clone(&self.locks),
                key,
            }),
            Err(_) => {
                // `try_lock_owned` already dropped our `Arc` on failure.
                self.locks
                    .remove_if(&key, |_, weak| weak.strong_count() == 0);
                None
            }
        }
    }

    /// Blocking (async) lock acquisition (equivalent to `pg_advisory_lock`).
    pub async fn acquire(&self, key: i64) -> AdvisoryLockGuard {
        struct WaitCleanup {
            locks: Arc<DashMap<i64, Weak<Mutex<()>>>>,
            key: i64,
            armed: bool,
        }

        impl Drop for WaitCleanup {
            fn drop(&mut self) {
                if self.armed {
                    self.locks
                        .remove_if(&self.key, |_, weak| weak.strong_count() == 0);
                }
            }
        }

        // Declared before `mutex` so if this future is cancelled before
        // `lock_owned()` finishes, `mutex` drops first and `WaitCleanup`
        // reclaims the entry if no other strong reference remains.
        let mut cleanup = WaitCleanup {
            locks: Arc::clone(&self.locks),
            key,
            armed: true,
        };
        let mutex = self.entry(key);
        let guard = mutex.lock_owned().await;
        cleanup.armed = false;
        AdvisoryLockGuard {
            guard: Some(guard),
            locks: Arc::clone(&self.locks),
            key,
        }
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
pub fn try_acquire_advisory_lock(key: i64) -> Option<AdvisoryLockGuard> {
    global_advisory_locks().try_acquire(key)
}

/// Non-blocking acquisition by symbolic lock name.
pub fn try_acquire_named_lock(name: &str) -> Option<AdvisoryLockGuard> {
    let key = AdvisoryLockRegistry::key_for_name(name);
    global_advisory_locks().try_acquire(key)
}

/// Async acquisition on the process-wide advisory lock registry.
pub async fn acquire_advisory_lock(key: i64) -> AdvisoryLockGuard {
    global_advisory_locks().acquire(key).await
}

/// Async acquisition by symbolic lock name.
pub async fn acquire_named_lock(name: &str) -> AdvisoryLockGuard {
    let key = AdvisoryLockRegistry::key_for_name(name);
    global_advisory_locks().acquire(key).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::Duration;

    #[test]
    fn try_acquire_is_exclusive_until_guard_drops() {
        let registry = AdvisoryLockRegistry::new();
        let guard = registry.try_acquire(42);
        assert!(guard.is_some());
        assert_eq!(registry.len(), 1);
        assert!(registry.try_acquire(42).is_none());
        drop(guard);
        assert!(registry.is_empty());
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

    #[tokio::test]
    async fn reclaims_ten_thousand_distinct_named_keys() {
        let registry = AdvisoryLockRegistry::new();
        for i in 0..10_000 {
            let key = AdvisoryLockRegistry::key_for_name(&format!("ephemeral-lock-{i}"));
            let guard = registry.acquire(key).await;
            drop(guard);
        }
        assert!(
            registry.is_empty(),
            "expected registry to be empty after releasing 10,000 keys, got {}",
            registry.len()
        );
    }

    #[tokio::test]
    async fn concurrent_waiter_reuses_same_mutex_and_cleans_up_after_release() {
        let registry = Arc::new(AdvisoryLockRegistry::new());
        let key = AdvisoryLockRegistry::key_for_name("contended-key");

        let guard1 = registry.acquire(key).await;
        assert_eq!(registry.len(), 1);

        let acquired = Arc::new(AtomicBool::new(false));
        let registry2 = Arc::clone(&registry);
        let acquired2 = Arc::clone(&acquired);
        let task2 = tokio::spawn(async move {
            let guard2 = registry2.acquire(key).await;
            acquired2.store(true, Ordering::SeqCst);
            assert!(
                registry2.try_acquire(key).is_none(),
                "third acquisition must stay blocked while waiter holds the lock"
            );
            drop(guard2);
        });

        tokio::time::sleep(Duration::from_millis(30)).await;
        assert!(
            !acquired.load(Ordering::SeqCst),
            "second task must wait while first task holds the lock"
        );
        assert_eq!(registry.len(), 1);

        drop(guard1);
        tokio::time::timeout(Duration::from_secs(2), task2)
            .await
            .expect("second task must acquire promptly after first guard drops")
            .expect("second task must not panic");

        assert!(acquired.load(Ordering::SeqCst));
        assert!(
            registry.is_empty(),
            "registry must be empty once all holders and waiters drop, got {}",
            registry.len()
        );
    }

    #[tokio::test]
    async fn cancelled_waiter_does_not_leak_entry_after_holder_drops() {
        let registry = Arc::new(AdvisoryLockRegistry::new());
        let key = AdvisoryLockRegistry::key_for_name("cancel-waiter");

        let guard = registry.acquire(key).await;
        let reg = Arc::clone(&registry);
        let wait_res = tokio::time::timeout(Duration::from_millis(25), reg.acquire(key)).await;
        assert!(wait_res.is_err(), "waiter should time out while lock held");
        assert_eq!(registry.len(), 1);

        drop(guard);
        assert!(registry.is_empty());
    }
}
