// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! A custom hostname attached to a status page. See
//! `m20261012_000002_create_status_page_domains` for the schema rationale.

use async_trait::async_trait;
use sea_orm::entity::prelude::*;
use sea_orm::{ActiveValue::Set, ConnectionTrait, DbErr};
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "status_page_domains")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    /// The page the hostname serves. `None` for a tombstone: a hostname that
    /// was removed, or whose page or project was deleted, and that keeps
    /// answering 404 until it is attached again.
    pub status_page_id: Option<i32>,
    /// Normalized hostname: lowercase ASCII (IDNA punycode), no trailing dot.
    pub hostname: String,
    /// `http-01` or `dns-01`: how ownership is proven through ACME.
    pub verification_method: String,
    /// The `domains` row holding the ACME order and, once ownership is
    /// proven, the certificate. Owned exclusively by this binding.
    pub domain_id: Option<i32>,
    /// When the binding became a tombstone.
    pub detached_at: Option<DBDateTime>,
    /// Lease held by a verify or renew in progress, so two certificate
    /// operations on one hostname never overlap. Expired leases are free.
    pub certificate_operation_until: Option<DBDateTime>,
    pub created_at: DBDateTime,
    pub updated_at: DBDateTime,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {
    #[sea_orm(
        belongs_to = "super::status_pages::Entity",
        from = "Column::StatusPageId",
        to = "super::status_pages::Column::Id"
    )]
    StatusPage,
    #[sea_orm(
        belongs_to = "super::domains::Entity",
        from = "Column::DomainId",
        to = "super::domains::Column::Id"
    )]
    Domain,
}

impl Related<super::status_pages::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::StatusPage.def()
    }
}

impl Related<super::domains::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::Domain.def()
    }
}

#[async_trait]
impl ActiveModelBehavior for ActiveModel {
    async fn before_save<C>(mut self, _db: &C, insert: bool) -> Result<Self, DbErr>
    where
        C: ConnectionTrait,
    {
        let now = chrono::Utc::now();
        if insert && self.created_at.is_not_set() {
            self.created_at = Set(now);
        }
        self.updated_at = Set(now);
        Ok(self)
    }
}

/// Lowercase, trim and drop a trailing dot: the stored form of `hostname`.
fn stored_form(hostname: &str) -> String {
    hostname.trim().trim_end_matches('.').to_ascii_lowercase()
}

/// RAII guard holding the per-hostname advisory lock(s) until the enclosing
/// transaction commits or rolls back.
#[must_use = "hold the guard until the transaction commits"]
pub struct HostnameClaimGuard {
    _guards: Vec<webcasa_database::AdvisoryLockGuard>,
}

/// Canonical advisory lock keys for `hostname`, sorted and deduplicated so
/// every caller acquires multiple locks in the same global order.
/// Wildcards lock their parent, and non-wildcard hostnames lock themselves plus
/// every dotted ancestor suffix (skipping single-label TLDs such as `com`), so
/// `*.example.com`, `*.b.example.com`, and `a.b.example.com` all serialize with
/// each other without contending across unrelated domains like `foo.com` and
/// `bar.com`.
fn hostname_lock_keys(hostname: &str) -> Vec<String> {
    let host = stored_form(hostname);
    if host.is_empty() {
        return Vec::new();
    }
    let mut keys = Vec::new();
    if let Some(parent) = host.strip_prefix("*.") {
        if !parent.is_empty() {
            keys.push(format!("hostname_claim:{parent}"));
        }
    } else {
        keys.push(format!("hostname_claim:{host}"));
        let mut rest = host.as_str();
        while let Some((_, parent)) = rest.split_once('.') {
            if parent.contains('.') {
                keys.push(format!("hostname_claim:{parent}"));
            }
            rest = parent;
        }
    }
    keys.sort();
    keys.dedup();
    keys
}

/// Serialize every claim of `hostname` (status page, project or environment
/// domain, custom route) until the returned guard is dropped, so two claims of
/// the same name cannot both pass their availability checks. Wildcards lock
/// their parent, so `*.example.com` and `a.example.com` serialize with each
/// other.
///
/// Lock-ordering invariant: callers MUST acquire this guard **before** calling
/// `db.begin()` / `db.transaction()` so the lock order is always
/// `hostname_claim -> db_connection`, preventing AB-BA deadlocks on single-writer
/// embedded Turso. Hold the guard until after commit or rollback.
pub async fn lock_hostname_claim<C: ConnectionTrait>(
    conn: &C,
    hostname: &str,
) -> Result<HostnameClaimGuard, DbErr> {
    lock_hostname_claims(conn, &[hostname]).await
}

/// Serialize claims for multiple hostnames atomically under one globally sorted,
/// deduplicated set of advisory lock keys (preventing self-deadlock when two
/// hostnames share a parent such as `a.example.com` and `b.example.com`).
///
/// Callers MUST acquire this guard **before** opening a database transaction.
pub async fn lock_hostname_claims<C: ConnectionTrait>(
    _conn: &C,
    hostnames: &[&str],
) -> Result<HostnameClaimGuard, DbErr> {
    let mut keys: Vec<String> = hostnames
        .iter()
        .flat_map(|hostname| hostname_lock_keys(hostname))
        .collect();
    keys.sort();
    keys.dedup();
    let mut guards = Vec::with_capacity(keys.len());
    for key in keys {
        guards.push(webcasa_database::acquire_named_lock(&key).await);
    }
    Ok(HostnameClaimGuard { _guards: guards })
}

/// Whether `hostname` (or, for `*.parent`, any single-label name under
/// `parent`) is attached to a status page. Tombstones do not count.
pub async fn attached_hostname_conflict<C: ConnectionTrait>(
    conn: &C,
    hostname: &str,
) -> Result<bool, DbErr> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let host = stored_form(hostname);
    match host.strip_prefix("*.") {
        None => Ok(Entity::find()
            .filter(Column::Hostname.eq(host.as_str()))
            .filter(Column::StatusPageId.is_not_null())
            .one(conn)
            .await?
            .is_some()),
        Some(parent) => {
            let suffix = format!(".{parent}");
            let candidates = Entity::find()
                .filter(Column::Hostname.ends_with(suffix.as_str()))
                .filter(Column::StatusPageId.is_not_null())
                .all(conn)
                .await?;
            Ok(candidates.iter().any(|binding| {
                binding
                    .hostname
                    .strip_suffix(suffix.as_str())
                    .is_some_and(|label| !label.is_empty() && !label.contains('.'))
            }))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{DatabaseBackend, MockDatabase};
    use std::time::Duration;

    #[test]
    fn hostname_lock_keys_are_sorted_and_overlap_for_wildcards() {
        assert_eq!(hostname_lock_keys("   "), Vec::<String>::new());
        assert_eq!(
            hostname_lock_keys("*.EXAMPLE.COM."),
            vec!["hostname_claim:example.com"]
        );
        assert_eq!(
            hostname_lock_keys("a.example.com"),
            vec![
                "hostname_claim:a.example.com",
                "hostname_claim:example.com",
            ]
        );
        assert_eq!(
            hostname_lock_keys("a.b.example.com"),
            vec![
                "hostname_claim:a.b.example.com",
                "hostname_claim:b.example.com",
                "hostname_claim:example.com",
            ]
        );
        assert_eq!(
            hostname_lock_keys("foo.com"),
            vec!["hostname_claim:foo.com"]
        );
        assert_eq!(
            hostname_lock_keys("bar.com"),
            vec!["hostname_claim:bar.com"]
        );
        assert_eq!(
            hostname_lock_keys("a.localhost"),
            vec!["hostname_claim:a.localhost"]
        );
        assert_eq!(
            hostname_lock_keys("localhost"),
            vec!["hostname_claim:localhost"]
        );
    }

    #[tokio::test]
    async fn deep_subdomain_and_root_wildcard_locks_serialize() {
        let db = MockDatabase::new(DatabaseBackend::Sqlite).into_connection();
        let wc = lock_hostname_claim(&db, "*.deep-wc.example")
            .await
            .expect("acquire wildcard lock");
        let blocked = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "a.b.deep-wc.example"),
        )
        .await;
        assert!(
            blocked.is_err(),
            "multi-level child must block while ancestor wildcard lock is held"
        );
        drop(wc);

        let child = lock_hostname_claim(&db, "a.b.deep-wc.example")
            .await
            .expect("acquire deep child lock");
        let blocked_parent = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "*.deep-wc.example"),
        )
        .await;
        assert!(
            blocked_parent.is_err(),
            "ancestor wildcard must block while deep child lock is held"
        );
        let blocked_mid = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "*.b.deep-wc.example"),
        )
        .await;
        assert!(
            blocked_mid.is_err(),
            "intermediate wildcard must block while deep child lock is held"
        );
        drop(child);
    }

    #[tokio::test]
    async fn sibling_apex_domains_do_not_lock_shared_tld() {
        let db = MockDatabase::new(DatabaseBackend::Sqlite).into_connection();
        let _foo = lock_hostname_claim(&db, "foo-tld-test.com")
            .await
            .expect("acquire foo lock");
        let _bar = tokio::time::timeout(
            Duration::from_millis(100),
            lock_hostname_claim(&db, "bar-tld-test.com"),
        )
        .await
        .expect("sibling apex domains sharing only a TLD must not contend")
        .expect("acquire bar lock");
    }

    #[tokio::test]
    async fn same_hostname_lock_is_mutually_exclusive_until_drop() {
        let db = MockDatabase::new(DatabaseBackend::Sqlite).into_connection();
        let guard = lock_hostname_claim(&db, "excl-same.example.test")
            .await
            .expect("acquire first lock");

        let blocked = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "EXCL-SAME.example.test."),
        )
        .await;
        assert!(blocked.is_err(), "second lock for same hostname must block");

        let db_clone = db.clone();
        let waiter = tokio::spawn(async move {
            lock_hostname_claim(&db_clone, "excl-same.example.test")
                .await
                .expect("acquire after drop")
        });
        tokio::task::yield_now().await;
        drop(guard);

        let second = tokio::time::timeout(Duration::from_secs(1), waiter)
            .await
            .expect("waiter must acquire lock after drop")
            .expect("waiter task succeeded");
        drop(second);
    }

    #[tokio::test]
    async fn wildcard_and_child_hostname_locks_serialize() {
        let db = MockDatabase::new(DatabaseBackend::Sqlite).into_connection();
        let wildcard_guard = lock_hostname_claim(&db, "*.wc-overlap.test")
            .await
            .expect("acquire wildcard lock");

        let blocked = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "app.wc-overlap.test"),
        )
        .await;
        assert!(
            blocked.is_err(),
            "child hostname lock must block while wildcard parent lock is held"
        );
        drop(wildcard_guard);

        let child_guard = lock_hostname_claim(&db, "app.wc-overlap.test")
            .await
            .expect("acquire child lock");
        let blocked_wc = tokio::time::timeout(
            Duration::from_millis(40),
            lock_hostname_claim(&db, "*.wc-overlap.test"),
        )
        .await;
        assert!(
            blocked_wc.is_err(),
            "wildcard lock must block while child hostname lock is held"
        );
        drop(child_guard);
    }

    #[tokio::test]
    async fn disjoint_hostnames_acquire_concurrently() {
        let db = MockDatabase::new(DatabaseBackend::Sqlite).into_connection();
        let _first = lock_hostname_claim(&db, "a.one.test")
            .await
            .expect("acquire first disjoint lock");
        let _second = tokio::time::timeout(
            Duration::from_millis(100),
            lock_hostname_claim(&db, "b.two.test"),
        )
        .await
        .expect("disjoint hostname lock must not block")
        .expect("acquire second disjoint lock");
    }
}
