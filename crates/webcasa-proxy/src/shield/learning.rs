// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Fleet learning (ADR 066, D9 and I9): what one ingress saw counts on every
//! ingress.
//!
//! Every [`PROMOTE_INTERVAL`], while `shield.share_observations` is on, one
//! control plane (a transaction-scoped advisory lock picks it) reads the
//! last [`WINDOW`] of `shield_events`, from ClickHouse when it is configured
//! and from Postgres otherwise, and upserts `shield_observed`:
//!
//! | Evidence in the last hour | Proposed | For |
//! |---|---|---|
//! | 1 or more exploit hits from an address | address → `block` | 7 days |
//! | 3 or more failed or abandoned challenges from an address | address → `challenge` | 24 hours |
//! | One JA4 with exploit hits from 20 or more addresses, not a browser's | fingerprint → `challenge` | 24 hours |
//!
//! Learning only proposes: a row is `pending` until an instance admin
//! approves or rejects it, and only approved rows go into a snapshot.
//!
//! An exploit hit is any event with a signature (D8), probes for leaked
//! secrets included. A challenge is abandoned when no solution followed it
//! from the same address within [`ABANDONED_AFTER`]. Only the address or
//! fingerprint and a short reason are stored, never a path or a host.
//!
//! The rules are [`promotions`], a pure function of per-subject aggregates;
//! the SQL only counts. Every pass then runs the compiler, which builds a new
//! snapshot revision if the approved rows or the operator's rules changed,
//! so an approved proposal applies on every ingress within about a minute.
//!
//! Every [`PRUNE_INTERVAL`], under its own lock, expired observed rows,
//! Postgres events older than [`EVENT_RETENTION`], snapshot revisions past
//! the [`KEEP_SNAPSHOTS`] newest and expired `challenge_sessions` are
//! deleted.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::net::IpAddr;
use std::sync::Arc;
use std::time::Duration;

use chrono::Utc;
use sea_orm::{
    ConnectionTrait, DatabaseBackend, DatabaseConnection, DatabaseTransaction, DbErr, Statement,
    TransactionTrait,
};
use webcasa_shield::{browsers, signatures, ListVerdict};
use tracing::{debug, info, warn};

use super::sources::{ShieldSources, SourceError, KEEP_SNAPSHOTS};

pub const PROMOTE_INTERVAL: Duration = Duration::from_secs(30);
pub const PRUNE_INTERVAL: Duration = Duration::from_secs(60 * 60);
/// How far back the evidence for a promotion reaches.
pub const WINDOW: Duration = Duration::from_secs(60 * 60);
/// A challenge with no solution from the same address this long after it
/// was served was abandoned.
pub const ABANDONED_AFTER: Duration = Duration::from_secs(5 * 60);
pub const EXPLOIT_BLOCK_FOR: Duration = Duration::from_secs(7 * 24 * 60 * 60);
pub const CHALLENGE_FAILURES: u64 = 3;
pub const CHALLENGE_FOR: Duration = Duration::from_secs(24 * 60 * 60);
pub const FINGERPRINT_ADDRESSES: u64 = 20;
pub const FINGERPRINT_FOR: Duration = Duration::from_secs(24 * 60 * 60);
/// How long the Postgres `shield_events` table keeps a row. ClickHouse
/// keeps its own for 30 days by TTL.
pub const EVENT_RETENTION: Duration = Duration::from_secs(7 * 24 * 60 * 60);
/// A promote pass, events query included, is abandoned after this, so the
/// lock and its connection are never held into the next pass.
const PASS_TIMEOUT: Duration = Duration::from_secs(25);
const PRUNE_TIMEOUT: Duration = Duration::from_secs(10 * 60);
/// Most addresses one pass promotes, the most exploit hits first.
const MAX_ADDRESSES: i64 = 10_000;
/// Most fingerprints one pass considers, the most addresses first.
const MAX_FINGERPRINTS: i64 = 100;
/// Most (fingerprint, address) pairs read for those fingerprints.
const MAX_SIGHTINGS: i64 = 50_000;
/// Most stored rows read to tell new evidence from what was counted.
const MAX_STORED: i64 = 200_000;
const UPSERT_CHUNK: usize = 500;
const PRUNE_BATCH: i64 = 5_000;
/// At most this many batches per prune, a million rows; the rest wait an
/// hour rather than keep the job running.
const MAX_PRUNE_BATCHES: usize = 200;
const PROMOTE_LOCK: &str = "temps_shield_promote";
const PRUNE_LOCK: &str = "temps_shield_prune";
/// `shield_observed.subject` is a `VARCHAR(64)`.
const MAX_SUBJECT_CHARS: usize = 64;
const MAX_REASON_CHARS: usize = 128;

#[derive(Debug, thiserror::Error)]
pub enum LearningError {
    #[error("database: {0}")]
    Database(#[from] DbErr),
    #[error("could not read the platform Shield settings: {0}")]
    Settings(String),
    #[error("compile: {0}")]
    Compile(#[from] SourceError),
    #[error("Shield {job} took longer than {secs} s and was abandoned")]
    Timeout { job: &'static str, secs: u64 },
}

/// Where the events are read from.
pub enum EvidenceStore {
    Postgres,
}

impl EvidenceStore {
    pub fn from_config() -> Self {
        Self::Postgres
    }
}

/// What `shield_observed.kind` holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum ObservedKind {
    Ip,
    Ja4,
}

impl ObservedKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Ip => "ip",
            Self::Ja4 => "ja4",
        }
    }

    fn parse(text: &str) -> Option<Self> {
        match text {
            "ip" => Some(Self::Ip),
            "ja4" => Some(Self::Ja4),
            _ => None,
        }
    }
}

/// What the window's events say about one address.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AddressEvidence {
    pub ip: IpAddr,
    pub exploits: u64,
    /// The newest exploit signature, as events record it (`CVE-…` or the
    /// signature id).
    pub signature: Option<String>,
    pub failed_challenges: u64,
    pub abandoned_challenges: u64,
    /// Evidence events newer than the stored row's `last_seen`: what this
    /// pass adds to `hits`.
    pub new_hits: u64,
    /// Unix milliseconds of the oldest and newest evidence event.
    pub first_seen_ms: i64,
    pub last_seen_ms: i64,
}

/// One address seen with one fingerprint in the window.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Sighting {
    pub ja4: String,
    pub ip: IpAddr,
    pub exploits: u64,
    /// Exploit events newer than the fingerprint row's `last_seen`.
    pub new_exploits: u64,
    /// The address solved a challenge with this fingerprint.
    pub solved: bool,
    /// A User-Agent the address sent with this fingerprint in a request
    /// that was not an exploit.
    pub user_agent: Option<String>,
    pub signature: Option<String>,
    /// Unix milliseconds of its oldest and newest exploit event.
    pub first_seen_ms: Option<i64>,
    pub last_seen_ms: Option<i64>,
}

/// What the window's events say about one fingerprint.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FingerprintEvidence {
    pub ja4: String,
    /// Addresses that sent an exploit with it.
    pub exploit_addresses: u64,
    /// Addresses with no exploit hit that sent it with a User-Agent that
    /// claims a browser.
    pub browser_addresses: u64,
    /// Addresses that solved a challenge with it: only a browser runs the
    /// challenge page.
    pub solvers: u64,
    pub signature: Option<String>,
    pub new_hits: u64,
    pub first_seen_ms: i64,
    pub last_seen_ms: i64,
}

/// Fold the sightings of each fingerprint into its evidence.
pub fn fingerprints(sightings: &[Sighting]) -> Vec<FingerprintEvidence> {
    let mut by_ja4: BTreeMap<&str, Vec<&Sighting>> = BTreeMap::new();
    for sighting in sightings {
        by_ja4.entry(&sighting.ja4).or_default().push(sighting);
    }
    by_ja4
        .into_iter()
        .map(|(ja4, sightings)| {
            let exploiting: Vec<&&Sighting> = sightings.iter().filter(|s| s.exploits > 0).collect();
            let exploit_ips: HashSet<IpAddr> = exploiting.iter().map(|s| s.ip).collect();
            let browser_ips: HashSet<IpAddr> = sightings
                .iter()
                .filter(|s| !exploit_ips.contains(&s.ip))
                .filter(|s| {
                    s.user_agent
                        .as_deref()
                        .is_some_and(|ua| browsers::claimed_browser(ua).is_some())
                })
                .map(|s| s.ip)
                .collect();
            let solver_ips: HashSet<IpAddr> = sightings
                .iter()
                .filter(|s| s.solved)
                .map(|s| s.ip)
                .collect();
            let newest = exploiting
                .iter()
                .filter(|s| s.signature.is_some())
                .max_by_key(|s| s.last_seen_ms);
            FingerprintEvidence {
                ja4: ja4.to_string(),
                exploit_addresses: exploit_ips.len() as u64,
                browser_addresses: browser_ips.len() as u64,
                solvers: solver_ips.len() as u64,
                signature: newest.and_then(|s| s.signature.clone()),
                new_hits: exploiting.iter().map(|s| s.new_exploits).sum(),
                first_seen_ms: exploiting
                    .iter()
                    .filter_map(|s| s.first_seen_ms)
                    .min()
                    .unwrap_or(0),
                last_seen_ms: exploiting
                    .iter()
                    .filter_map(|s| s.last_seen_ms)
                    .max()
                    .unwrap_or(0),
            }
        })
        .collect()
}

/// One row to upsert into `shield_observed`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Promotion {
    pub kind: ObservedKind,
    /// The address, exactly (no network), or the fingerprint.
    pub subject: String,
    /// `Block` or `Challenge`.
    pub verdict: ListVerdict,
    pub reason: String,
    pub hits: u64,
    pub first_seen_ms: i64,
    pub last_seen_ms: i64,
    /// The newest evidence plus the rule's duration, so a pass that finds
    /// nothing new leaves the row as it was.
    pub expires_at_ms: i64,
}

/// What D9 promotes from the window's evidence: one row per subject, the
/// strongest rule winning.
pub fn promotions(
    addresses: &[AddressEvidence],
    fingerprints: &[FingerprintEvidence],
) -> Vec<Promotion> {
    let mut promoted: BTreeMap<(ObservedKind, String), Promotion> = BTreeMap::new();
    let mut keep = |promotion: Promotion| {
        let key = (promotion.kind, promotion.subject.clone());
        match promoted.get_mut(&key) {
            // The same address written two ways by different ingresses.
            Some(existing) => {
                let hits = existing.hits + promotion.hits;
                if promotion.verdict > existing.verdict
                    || (promotion.verdict == existing.verdict
                        && promotion.expires_at_ms > existing.expires_at_ms)
                {
                    *existing = promotion;
                }
                existing.hits = hits;
            }
            None => {
                promoted.insert(key, promotion);
            }
        }
    };
    for evidence in addresses {
        let subject = evidence.ip.to_canonical().to_string();
        let promotion = |verdict, reason: String, ttl: Duration| Promotion {
            kind: ObservedKind::Ip,
            subject: subject.clone(),
            verdict,
            reason: bounded(&reason),
            hits: evidence.new_hits,
            first_seen_ms: evidence.first_seen_ms,
            last_seen_ms: evidence.last_seen_ms,
            expires_at_ms: expiry(evidence.last_seen_ms, ttl),
        };
        let challenges = evidence.failed_challenges + evidence.abandoned_challenges;
        if evidence.exploits > 0 {
            keep(promotion(
                ListVerdict::Block,
                signature_reason(evidence.signature.as_deref()),
                EXPLOIT_BLOCK_FOR,
            ));
        } else if challenges >= CHALLENGE_FAILURES {
            keep(promotion(
                ListVerdict::Challenge,
                format!("{challenges} failed challenges"),
                CHALLENGE_FOR,
            ));
        }
    }
    for evidence in fingerprints {
        let eligible = evidence.exploit_addresses >= FINGERPRINT_ADDRESSES
            && evidence.ja4.chars().count() <= MAX_SUBJECT_CHARS
            && !evidence.ja4.is_empty()
            && !is_browser(evidence);
        if !eligible {
            continue;
        }
        keep(Promotion {
            kind: ObservedKind::Ja4,
            subject: evidence.ja4.clone(),
            verdict: ListVerdict::Challenge,
            reason: bounded(&format!(
                "{} from {} addresses",
                signature_reason(evidence.signature.as_deref()),
                evidence.exploit_addresses
            )),
            hits: evidence.new_hits,
            first_seen_ms: evidence.first_seen_ms,
            last_seen_ms: evidence.last_seen_ms,
            expires_at_ms: expiry(evidence.last_seen_ms, FINGERPRINT_FOR),
        });
    }
    promoted.into_values().collect()
}

/// A fingerprint browsers use is never promoted, however many scanners
/// copy it. The crate's browser list is short, so this also refuses one
/// that any address without exploit hits sent with a User-Agent claiming
/// a browser, or that solved a challenge with, in the window.
fn is_browser(evidence: &FingerprintEvidence) -> bool {
    browsers::is_known_browser(&evidence.ja4)
        || evidence.browser_addresses > 0
        || evidence.solvers > 0
}

/// "exploit CVE-2021-41773", or "probe secrets-probe" for a signature that
/// only looks for something to exploit.
fn signature_reason(signature: Option<&str>) -> String {
    let Some(signature) = signature.filter(|s| !s.is_empty()) else {
        return "exploit".to_string();
    };
    let recon = signatures::SIGNATURES
        .iter()
        .find(|known| known.cve.unwrap_or(known.id) == signature)
        .is_some_and(|known| known.recon());
    if recon {
        format!("probe {signature}")
    } else {
        format!("exploit {signature}")
    }
}

fn bounded(text: &str) -> String {
    text.chars().take(MAX_REASON_CHARS).collect()
}

fn expiry(last_seen_ms: i64, ttl: Duration) -> i64 {
    last_seen_ms.saturating_add(i64::try_from(ttl.as_millis()).unwrap_or(i64::MAX))
}

/// A `shield_observed` row seen within the window.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Stored {
    pub verdict: ListVerdict,
    pub last_seen_ms: i64,
    pub expires_at_ms: i64,
}

/// Whether upserting `promotion` would change the row: something new was
/// seen, or the verdict or expiry grows. In the steady state of a long
/// attack every pass finds the same evidence, and writes nothing.
pub fn needs_write(promotion: &Promotion, stored: Option<&Stored>) -> bool {
    match stored {
        None => true,
        Some(stored) => {
            promotion.hits > 0
                || promotion.verdict > stored.verdict
                || promotion.expires_at_ms > stored.expires_at_ms
        }
    }
}

/// What one promote pass did.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Promoted {
    pub addresses: usize,
    pub fingerprints: usize,
    /// Rows inserted or updated.
    pub written: usize,
}

/// What one prune pass deleted.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Pruned {
    pub observed: u64,
    pub events: u64,
    pub snapshots: u64,
    pub challenge_sessions: u64,
}

pub struct ShieldLearning {
    db: Arc<DatabaseConnection>,
    events: EvidenceStore,
    sources: Arc<ShieldSources>,
    config: Option<Arc<webcasa_config::ConfigService>>,
}

impl ShieldLearning {
    pub fn new(
        db: Arc<DatabaseConnection>,
        events: EvidenceStore,
        sources: Arc<ShieldSources>,
    ) -> Self {
        Self {
            db,
            events,
            sources,
            config: None,
        }
    }

    /// Read `shield.share_observations` from `config`; without it the
    /// setting's default (on) applies.
    pub fn with_config(mut self, config: Arc<webcasa_config::ConfigService>) -> Self {
        self.config = Some(config);
        self
    }

    /// Promote every [`PROMOTE_INTERVAL`] and prune every
    /// [`PRUNE_INTERVAL`] on the current runtime, both first a minute after
    /// start. Like the source jobs, the task lives as long as the runtime.
    pub fn spawn(self: Arc<Self>) -> tokio::task::JoinHandle<()> {
        tokio::spawn(async move {
            let start = tokio::time::Instant::now() + Duration::from_secs(60);
            let mut promote = tokio::time::interval_at(start, PROMOTE_INTERVAL);
            promote.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            let mut prune = tokio::time::interval_at(start, PRUNE_INTERVAL);
            prune.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            let mut failures: u64 = 0;
            loop {
                tokio::select! {
                    _ = promote.tick() => {
                        match self.promote_and_compile().await {
                            Ok(()) => failures = 0,
                            Err(e) => {
                                failures += 1;
                                // First failure, then every ten minutes.
                                if failures == 1 || failures.is_multiple_of(20) {
                                    warn!(failed_passes = failures, error = %e, "Shield promotion failed; trying again");
                                }
                            }
                        }
                    }
                    _ = prune.tick() => {
                        match tokio::time::timeout(PRUNE_TIMEOUT, self.prune()).await {
                            Ok(Ok(Some(pruned))) => debug!(?pruned, "Shield tables pruned"),
                            Ok(Ok(None)) => {}
                            Ok(Err(e)) => warn!(error = %e, "Shield prune failed; trying again in an hour"),
                            Err(_) => warn!(secs = PRUNE_TIMEOUT.as_secs(), "Shield prune timed out; trying again in an hour"),
                        }
                    }
                }
            }
        })
    }

    /// One pass: promote if sharing is on, then compile, which picks up
    /// the operator's rule changes too.
    async fn promote_and_compile(&self) -> Result<(), LearningError> {
        if self.share_observations().await? {
            let promoted = tokio::time::timeout(PASS_TIMEOUT, self.promote())
                .await
                .map_err(|_| LearningError::Timeout {
                    job: "promotion",
                    secs: PASS_TIMEOUT.as_secs(),
                })??;
            if let Some(promoted) = promoted.filter(|p| p.written > 0) {
                info!(
                    addresses = promoted.addresses,
                    fingerprints = promoted.fingerprints,
                    written = promoted.written,
                    "Shield observations promoted"
                );
            }
        }
        if let Some(revision) = self.sources.compile().await? {
            info!(revision, "Shield snapshot compiled");
        }
        Ok(())
    }

    async fn share_observations(&self) -> Result<bool, LearningError> {
        match &self.config {
            Some(config) => Ok(config
                .get_settings()
                .await
                .map_err(|e| LearningError::Settings(e.to_string()))?
                .shield
                .share_observations),
            None => Ok(true),
        }
    }

    /// Read the window's evidence and upsert what it promotes. `None` when
    /// another control plane holds the lock.
    pub async fn promote(&self) -> Result<Option<Promoted>, LearningError> {
        let Some(_lock_guard) = webcasa_database::try_acquire_named_lock(PROMOTE_LOCK) else {
            return Ok(None);
        };
        let txn = self.db.begin().await?;
        let now_ms = Utc::now().timestamp_millis();
        let window = Window {
            start_ms: now_ms - millis(WINDOW),
            judged_before_ms: now_ms - millis(ABANDONED_AFTER),
        };
        let stored = stored_rows(&txn, window.start_ms).await?;
        let since = |kind| -> Vec<(String, i64)> {
            stored
                .iter()
                .filter(|((k, _), _)| *k == kind)
                .map(|((_, subject), row)| (subject.clone(), row.last_seen_ms))
                .collect()
        };
        let (addresses, sightings) = match &self.events {
            EvidenceStore::Postgres => (
                postgres::addresses(&txn, &since(ObservedKind::Ip), window).await?,
                postgres::sightings(&txn, &since(ObservedKind::Ja4), window).await?,
            ),
        };
        let fingerprints = fingerprints(&sightings);
        let promotions = promotions(&addresses, &fingerprints);
        let writes: Vec<&Promotion> = promotions
            .iter()
            .filter(|p| needs_write(p, stored.get(&(p.kind, p.subject.clone()))))
            .collect();
        for chunk in writes.chunks(UPSERT_CHUNK) {
            upsert(&txn, chunk).await?;
        }
        txn.commit().await?;
        Ok(Some(Promoted {
            addresses: promotions
                .iter()
                .filter(|p| p.kind == ObservedKind::Ip)
                .count(),
            fingerprints: promotions
                .iter()
                .filter(|p| p.kind == ObservedKind::Ja4)
                .count(),
            written: writes.len(),
        }))
    }

    /// Delete what is past its time. `None` when another control plane
    /// holds the lock.
    pub async fn prune(&self) -> Result<Option<Pruned>, LearningError> {
        let Some(_lock_guard) = webcasa_database::try_acquire_named_lock(PRUNE_LOCK) else {
            return Ok(None);
        };
        let now = Utc::now();
        let txn = self.db.begin().await?;
        let mut pruned = Pruned {
            observed: txn
                .execute_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "DELETE FROM shield_observed WHERE expires_at <= ?1",
                    [now.into()],
                ))
                .await?
                .rows_affected(),
            // The compiler keeps the same number; this catches revisions
            // left by a compile that failed between its insert and delete.
            snapshots: txn
                .execute_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "DELETE FROM shield_snapshots WHERE revision NOT IN \
                     (SELECT revision FROM shield_snapshots ORDER BY revision DESC LIMIT ?1)",
                    [KEEP_SNAPSHOTS.into()],
                ))
                .await?
                .rows_affected(),
            ..Pruned::default()
        };
        // Phase 1 retired the table; it stays until a migration drops it.
        let sessions = txn
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT 1 AS present FROM sqlite_master \
                 WHERE type = 'table' AND name = 'challenge_sessions'",
            ))
            .await?
            .is_some();
        if sessions {
            pruned.challenge_sessions = txn
                .execute_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "DELETE FROM challenge_sessions WHERE expires_at <= ?1",
                    [now.into()],
                ))
                .await?
                .rows_affected();
        }
        txn.commit().await?;

        // Old events in batches, each its own short transaction under the
        // lock, so a large backlog never becomes one long delete.
        let cutoff = now
            - chrono::Duration::from_std(EVENT_RETENTION).unwrap_or(chrono::Duration::days(30));
        for _ in 0..MAX_PRUNE_BATCHES {
            let txn = self.db.begin().await?;
            let deleted = txn
                .execute_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "DELETE FROM shield_events WHERE id IN (SELECT id FROM shield_events \
                     WHERE timestamp < ?1 LIMIT ?2)",
                    [cutoff.into(), PRUNE_BATCH.into()],
                ))
                .await?
                .rows_affected();
            txn.commit().await?;
            pruned.events += deleted;
            if deleted < PRUNE_BATCH as u64 {
                break;
            }
        }
        Ok(Some(pruned))
    }
}

/// The window a pass reads, in Unix milliseconds.
#[derive(Debug, Clone, Copy)]
struct Window {
    start_ms: i64,
    /// Challenges served after this are too recent to call abandoned.
    judged_before_ms: i64,
}

fn millis(duration: Duration) -> i64 {
    i64::try_from(duration.as_millis()).unwrap_or(i64::MAX)
}

fn dt_from_millis(ms: i64) -> chrono::DateTime<Utc> {
    chrono::DateTime::<Utc>::from_timestamp_millis(ms).unwrap_or_else(Utc::now)
}

/// Unexpired rows seen within the window: the ones whose `last_seen` tells
/// a new event from one already counted. Rows seen earlier than the window
/// predate every event in it.
async fn stored_rows(
    txn: &DatabaseTransaction,
    window_start_ms: i64,
) -> Result<HashMap<(ObservedKind, String), Stored>, DbErr> {
    let now = Utc::now();
    let window_start = dt_from_millis(window_start_ms);
    let rows = txn
        .query_all_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "SELECT kind, subject, verdict, last_seen, expires_at \
             FROM shield_observed \
             WHERE expires_at > ?1 \
               AND last_seen >= ?2 \
             ORDER BY last_seen DESC LIMIT ?3",
            [now.into(), window_start.into(), MAX_STORED.into()],
        ))
        .await?;
    let mut stored = HashMap::with_capacity(rows.len());
    for row in rows {
        let kind: String = row.try_get("", "kind")?;
        let verdict: String = row.try_get("", "verdict")?;
        let (Some(kind), Some(verdict)) =
            (ObservedKind::parse(&kind), ListVerdict::parse(&verdict))
        else {
            continue;
        };
        let last_seen: chrono::DateTime<Utc> = row.try_get("", "last_seen")?;
        let expires_at: chrono::DateTime<Utc> = row.try_get("", "expires_at")?;
        stored.insert(
            (kind, row.try_get::<String>("", "subject")?),
            Stored {
                verdict,
                last_seen_ms: last_seen.timestamp_millis(),
                expires_at_ms: expires_at.timestamp_millis(),
            },
        );
    }
    Ok(stored)
}

/// Insert or extend the rows. New rows are pending proposals. An unexpired
/// `block` is never turned into a `challenge`, and keeps its reason; a
/// decided row keeps its verdict and reason, so an approval or rejection is
/// never of something other than what the admin saw, and only its evidence
/// grows. An expired row starts over as a new pending proposal.
async fn upsert(txn: &DatabaseTransaction, promotions: &[&Promotion]) -> Result<(), DbErr> {
    let now = Utc::now();
    for p in promotions {
        let first_seen = dt_from_millis(p.first_seen_ms);
        let last_seen = dt_from_millis(p.last_seen_ms);
        let expires_at = dt_from_millis(p.expires_at_ms);
        let hits = i64::try_from(p.hits).unwrap_or(i64::MAX);
        txn.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "INSERT INTO shield_observed \
                 (kind, subject, verdict, reason, first_seen, last_seen, hits, expires_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) \
             ON CONFLICT (kind, subject) DO UPDATE SET \
                 verdict = CASE WHEN shield_observed.expires_at > ?9 \
                     AND (shield_observed.verdict = 'block' OR shield_observed.status <> 'pending') \
                     THEN shield_observed.verdict ELSE excluded.verdict END, \
                 reason = CASE WHEN shield_observed.expires_at > ?9 \
                     AND ((shield_observed.verdict = 'block' AND excluded.verdict <> 'block') \
                         OR shield_observed.status <> 'pending') \
                     THEN shield_observed.reason ELSE excluded.reason END, \
                 status = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN shield_observed.status ELSE 'pending' END, \
                 decided_at = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN shield_observed.decided_at ELSE NULL END, \
                 decided_by = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN shield_observed.decided_by ELSE NULL END, \
                 first_seen = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN MIN(shield_observed.first_seen, excluded.first_seen) \
                     ELSE excluded.first_seen END, \
                 last_seen = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN MAX(shield_observed.last_seen, excluded.last_seen) \
                     ELSE excluded.last_seen END, \
                 hits = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN shield_observed.hits + excluded.hits ELSE excluded.hits END, \
                 expires_at = CASE WHEN shield_observed.expires_at > ?9 \
                     THEN MAX(shield_observed.expires_at, excluded.expires_at) \
                     ELSE excluded.expires_at END",
            [
                p.kind.as_str().into(),
                p.subject.clone().into(),
                p.verdict.as_str().into(),
                p.reason.clone().into(),
                first_seen.into(),
                last_seen.into(),
                hits.into(),
                expires_at.into(),
                now.into(),
            ],
        ))
        .await?;
    }
    Ok(())
}

/// An address as an ingress wrote it, in canonical form.
fn parse_ip(text: &str) -> Option<IpAddr> {
    text.trim()
        .parse::<IpAddr>()
        .ok()
        .map(|ip| ip.to_canonical())
}

fn non_empty(text: Option<String>) -> Option<String> {
    text.filter(|t| !t.is_empty())
}

/// The evidence queries against embedded Turso (`shield_events`).
mod postgres {
    use super::*;

    pub(super) async fn addresses(
        txn: &DatabaseTransaction,
        since: &[(String, i64)],
        window: Window,
    ) -> Result<Vec<AddressEvidence>, DbErr> {
        let since_map: HashMap<&str, i64> = since.iter().map(|(s, at)| (s.as_str(), *at)).collect();
        let start_dt = dt_from_millis(window.start_ms);
        let rows = txn
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT ip, kind, signature, timestamp \
                 FROM shield_events \
                 WHERE timestamp > ?1 \
                   AND ((kind = 'verdict' AND COALESCE(signature, '') <> '') \
                        OR kind IN ('challenge_failed', 'challenge_issued', 'challenge_solved'))",
                [start_dt.into()],
            ))
            .await?;

        #[derive(Default)]
        struct RawIpEvents {
            solved_ms: Vec<i64>,
            items: Vec<(String, Option<String>, i64)>,
        }

        let mut by_ip: HashMap<String, RawIpEvents> = HashMap::new();
        for row in rows {
            let ip_str: String = row.try_get("", "ip")?;
            let kind: String = row.try_get("", "kind")?;
            let signature: Option<String> = non_empty(row.try_get("", "signature")?);
            let ts: chrono::DateTime<Utc> = row.try_get("", "timestamp")?;
            let ms = ts.timestamp_millis();
            let entry = by_ip.entry(ip_str).or_default();
            if kind == "challenge_solved" {
                entry.solved_ms.push(ms);
            } else {
                entry.items.push((kind, signature, ms));
            }
        }

        let five_min_ms: i64 = 5 * 60 * 1_000;
        let mut evidence: Vec<AddressEvidence> = Vec::new();
        for (ip_str, raw) in by_ip {
            let Some(ip) = parse_ip(&ip_str) else {
                continue;
            };
            let since_ms = since_map.get(ip_str.as_str()).copied().unwrap_or(-1);
            let mut exploits: u64 = 0;
            let mut failed: u64 = 0;
            let mut abandoned: u64 = 0;
            let mut new_hits: u64 = 0;
            let mut latest_exploit_sig: Option<(i64, String)> = None;
            let mut first_seen_ms: Option<i64> = None;
            let mut last_seen_ms: Option<i64> = None;

            for (kind, sig, ms) in raw.items {
                let is_exploit = kind == "verdict" && sig.is_some();
                let is_failed = kind == "challenge_failed";
                let is_abandoned = kind == "challenge_issued"
                    && ms <= window.judged_before_ms
                    && !raw
                        .solved_ms
                        .iter()
                        .any(|&s_ms| s_ms >= ms && s_ms <= ms.saturating_add(five_min_ms));

                if is_exploit {
                    exploits += 1;
                    if let Some(s) = sig {
                        if latest_exploit_sig
                            .as_ref()
                            .is_none_or(|(prev_ms, _)| ms > *prev_ms)
                        {
                            latest_exploit_sig = Some((ms, s));
                        }
                    }
                }
                if is_failed {
                    failed += 1;
                }
                if is_abandoned {
                    abandoned += 1;
                }
                if is_exploit || is_failed || is_abandoned {
                    if ms > since_ms {
                        new_hits += 1;
                    }
                    first_seen_ms = Some(first_seen_ms.map_or(ms, |cur| cur.min(ms)));
                    last_seen_ms = Some(last_seen_ms.map_or(ms, |cur| cur.max(ms)));
                }
            }

            if exploits > 0 || (failed + abandoned) >= CHALLENGE_FAILURES {
                evidence.push(AddressEvidence {
                    ip,
                    exploits,
                    signature: latest_exploit_sig.map(|(_, s)| s),
                    failed_challenges: failed,
                    abandoned_challenges: abandoned,
                    new_hits,
                    first_seen_ms: first_seen_ms.unwrap_or(0),
                    last_seen_ms: last_seen_ms.unwrap_or(0),
                });
            }
        }

        evidence.sort_by(|a, b| {
            b.exploits
                .cmp(&a.exploits)
                .then_with(|| a.ip.to_string().cmp(&b.ip.to_string()))
        });
        evidence.truncate(usize::try_from(MAX_ADDRESSES).unwrap_or(usize::MAX));
        Ok(evidence)
    }

    pub(super) async fn sightings(
        txn: &DatabaseTransaction,
        since: &[(String, i64)],
        window: Window,
    ) -> Result<Vec<Sighting>, DbErr> {
        let since_map: HashMap<&str, i64> = since.iter().map(|(s, at)| (s.as_str(), *at)).collect();
        let start_dt = dt_from_millis(window.start_ms);
        let rows = txn
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT ja4, ip, kind, user_agent, signature, timestamp \
                 FROM shield_events \
                 WHERE timestamp > ?1 AND COALESCE(ja4, '') <> ''",
                [start_dt.into()],
            ))
            .await?;

        struct RawEvent {
            ja4: String,
            ip: String,
            kind: String,
            user_agent: Option<String>,
            signature: Option<String>,
            ms: i64,
        }

        let mut events = Vec::with_capacity(rows.len());
        let mut exploit_ips_by_ja4: HashMap<String, std::collections::HashSet<String>> =
            HashMap::new();
        for row in rows {
            let ja4: String = row.try_get("", "ja4")?;
            let ip: String = row.try_get("", "ip")?;
            let kind: String = row.try_get("", "kind")?;
            let user_agent: Option<String> = non_empty(row.try_get("", "user_agent")?);
            let signature: Option<String> = non_empty(row.try_get("", "signature")?);
            let ts: chrono::DateTime<Utc> = row.try_get("", "timestamp")?;
            let ms = ts.timestamp_millis();
            if kind == "verdict" && signature.is_some() {
                exploit_ips_by_ja4
                    .entry(ja4.clone())
                    .or_default()
                    .insert(ip.clone());
            }
            events.push(RawEvent {
                ja4,
                ip,
                kind,
                user_agent,
                signature,
                ms,
            });
        }

        let mut candidate_list: Vec<(String, usize)> = exploit_ips_by_ja4
            .into_iter()
            .filter(|(_, ips)| (ips.len() as u64) >= FINGERPRINT_ADDRESSES)
            .map(|(ja4, ips)| (ja4, ips.len()))
            .collect();
        candidate_list.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        candidate_list.truncate(usize::try_from(MAX_FINGERPRINTS).unwrap_or(usize::MAX));
        let candidates: std::collections::HashSet<String> =
            candidate_list.into_iter().map(|(ja4, _)| ja4).collect();

        #[derive(Default)]
        struct Acc {
            exploits: u64,
            new_exploits: u64,
            solved: bool,
            user_agent: Option<String>,
            latest_sig: Option<(i64, String)>,
            first_seen_ms: Option<i64>,
            last_seen_ms: Option<i64>,
        }

        let mut grouped: std::collections::BTreeMap<(String, String), Acc> =
            std::collections::BTreeMap::new();
        for ev in events {
            if !candidates.contains(&ev.ja4) {
                continue;
            }
            let since_ms = since_map.get(ev.ja4.as_str()).copied().unwrap_or(-1);
            let is_exploit = ev.kind == "verdict" && ev.signature.is_some();
            let acc = grouped.entry((ev.ja4, ev.ip)).or_default();
            if ev.kind == "challenge_solved" {
                acc.solved = true;
            }
            if is_exploit {
                acc.exploits += 1;
                if ev.ms > since_ms {
                    acc.new_exploits += 1;
                }
                if let Some(sig) = ev.signature {
                    if acc
                        .latest_sig
                        .as_ref()
                        .is_none_or(|(prev_ms, _)| ev.ms > *prev_ms)
                    {
                        acc.latest_sig = Some((ev.ms, sig));
                    }
                }
                acc.first_seen_ms = Some(acc.first_seen_ms.map_or(ev.ms, |cur| cur.min(ev.ms)));
                acc.last_seen_ms = Some(acc.last_seen_ms.map_or(ev.ms, |cur| cur.max(ev.ms)));
            } else if acc.user_agent.is_none() {
                acc.user_agent = ev.user_agent;
            }
        }

        let mut sightings = Vec::new();
        for ((ja4, ip_str), acc) in grouped {
            let Some(ip) = parse_ip(&ip_str) else {
                continue;
            };
            sightings.push(Sighting {
                ja4,
                ip,
                exploits: acc.exploits,
                new_exploits: acc.new_exploits,
                solved: acc.solved,
                user_agent: acc.user_agent,
                signature: acc.latest_sig.map(|(_, s)| s),
                first_seen_ms: acc.first_seen_ms,
                last_seen_ms: acc.last_seen_ms,
            });
            if sightings.len() >= usize::try_from(MAX_SIGHTINGS).unwrap_or(usize::MAX) {
                break;
            }
        }
        Ok(sightings)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const T: i64 = 1_800_000_000_000;
    const HOUR_MS: i64 = 60 * 60 * 1000;
    const DAY_MS: i64 = 24 * HOUR_MS;
    const SCANNER_JA4: &str = "t13d1311h2_f57a46bbacb6_ab7e3b40a677";
    const CHROME: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
                          (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

    fn ip(text: &str) -> IpAddr {
        text.parse().unwrap()
    }

    fn address(text: &str) -> AddressEvidence {
        AddressEvidence {
            ip: ip(text),
            exploits: 0,
            signature: None,
            failed_challenges: 0,
            abandoned_challenges: 0,
            new_hits: 1,
            first_seen_ms: T - HOUR_MS / 2,
            last_seen_ms: T,
        }
    }

    fn exploiting(text: &str, signature: &str) -> AddressEvidence {
        AddressEvidence {
            exploits: 1,
            signature: Some(signature.to_string()),
            ..address(text)
        }
    }

    fn sighting(ja4: &str, n: u8) -> Sighting {
        Sighting {
            ja4: ja4.to_string(),
            ip: ip(&format!("203.0.113.{n}")),
            exploits: 2,
            new_exploits: 2,
            solved: false,
            user_agent: None,
            signature: Some("CVE-2021-41773".to_string()),
            first_seen_ms: Some(T - HOUR_MS / 2 + i64::from(n)),
            last_seen_ms: Some(T - 1000 + i64::from(n)),
        }
    }

    fn scanners(ja4: &str, count: u8) -> Vec<Sighting> {
        (1..=count).map(|n| sighting(ja4, n)).collect()
    }

    #[test]
    fn one_exploit_hit_blocks_the_address_for_a_week() {
        let promoted = promotions(&[exploiting("198.51.100.7", "CVE-2021-41773")], &[]);
        assert_eq!(
            promoted,
            [Promotion {
                kind: ObservedKind::Ip,
                subject: "198.51.100.7".to_string(),
                verdict: ListVerdict::Block,
                reason: "exploit CVE-2021-41773".to_string(),
                hits: 1,
                first_seen_ms: T - HOUR_MS / 2,
                last_seen_ms: T,
                expires_at_ms: T + 7 * DAY_MS,
            }]
        );
    }

    /// D8: a probe for leaked secrets is not an exploit, but it counts.
    #[test]
    fn a_secrets_probe_counts_and_says_it_was_a_probe() {
        let promoted = promotions(&[exploiting("198.51.100.7", "secrets-probe")], &[]);
        assert_eq!(promoted[0].verdict, ListVerdict::Block);
        assert_eq!(promoted[0].reason, "probe secrets-probe");
    }

    /// An address is stored exactly and in one form, however the ingress
    /// wrote it.
    #[test]
    fn addresses_are_stored_exactly_in_canonical_form() {
        let promoted = promotions(
            &[
                exploiting("::ffff:198.51.100.7", "CVE-2021-41773"),
                exploiting("198.51.100.7", "CVE-2021-44228"),
                exploiting("2001:db8::7", "CVE-2021-44228"),
            ],
            &[],
        );
        let subjects: Vec<&str> = promoted.iter().map(|p| p.subject.as_str()).collect();
        assert_eq!(subjects, ["198.51.100.7", "2001:db8::7"]);
        assert_eq!(promoted[0].hits, 2);
    }

    #[test]
    fn three_failed_or_abandoned_challenges_challenge_the_address_for_a_day() {
        let two = AddressEvidence {
            failed_challenges: 1,
            abandoned_challenges: 1,
            ..address("198.51.100.8")
        };
        assert!(promotions(std::slice::from_ref(&two), &[]).is_empty());
        let three = AddressEvidence {
            abandoned_challenges: 2,
            ..two
        };
        let promoted = promotions(&[three], &[]);
        assert_eq!(promoted.len(), 1);
        assert_eq!(promoted[0].verdict, ListVerdict::Challenge);
        assert_eq!(promoted[0].reason, "3 failed challenges");
        assert_eq!(promoted[0].expires_at_ms, T + DAY_MS);
    }

    /// One row per address: an exploit outweighs failed challenges.
    #[test]
    fn the_strongest_rule_wins_for_an_address() {
        let both = AddressEvidence {
            failed_challenges: 5,
            ..exploiting("198.51.100.9", "CVE-2021-41773")
        };
        let promoted = promotions(&[both], &[]);
        assert_eq!(promoted.len(), 1);
        assert_eq!(promoted[0].verdict, ListVerdict::Block);
    }

    #[test]
    fn a_fingerprint_is_promoted_from_twenty_exploiting_addresses() {
        let nineteen = fingerprints(&scanners(SCANNER_JA4, 19));
        assert_eq!(nineteen[0].exploit_addresses, 19);
        assert!(promotions(&[], &nineteen).is_empty());

        let twenty = fingerprints(&scanners(SCANNER_JA4, 20));
        assert_eq!(twenty[0].new_hits, 40);
        let promoted = promotions(&[], &twenty);
        assert_eq!(
            promoted,
            [Promotion {
                kind: ObservedKind::Ja4,
                subject: SCANNER_JA4.to_string(),
                verdict: ListVerdict::Challenge,
                reason: "exploit CVE-2021-41773 from 20 addresses".to_string(),
                hits: 40,
                first_seen_ms: T - HOUR_MS / 2 + 1,
                last_seen_ms: T - 1000 + 20,
                expires_at_ms: T - 1000 + 20 + DAY_MS,
            }]
        );
    }

    #[test]
    fn a_fingerprint_browsers_use_is_never_promoted() {
        // On the built-in list.
        let chrome = browsers::KNOWN_BROWSERS[0].0;
        assert!(promotions(&[], &fingerprints(&scanners(chrome, 40))).is_empty());

        // Sent with a browser's User-Agent by an address with no exploit.
        let mut seen = scanners(SCANNER_JA4, 25);
        seen.push(Sighting {
            exploits: 0,
            new_exploits: 0,
            user_agent: Some(CHROME.to_string()),
            first_seen_ms: None,
            last_seen_ms: None,
            ..sighting(SCANNER_JA4, 200)
        });
        let evidence = fingerprints(&seen);
        assert_eq!(evidence[0].browser_addresses, 1);
        assert!(promotions(&[], &evidence).is_empty());

        // Used to solve a challenge, which only a browser does.
        let mut seen = scanners(SCANNER_JA4, 25);
        seen[3].solved = true;
        assert!(promotions(&[], &fingerprints(&seen)).is_empty());
    }

    /// Scanners claim to be browsers too; what they send alongside their
    /// exploits does not make their fingerprint a browser's.
    #[test]
    fn a_scanner_that_claims_a_browser_is_still_promoted() {
        let seen: Vec<Sighting> = scanners(SCANNER_JA4, 20)
            .into_iter()
            .map(|s| Sighting {
                user_agent: Some(CHROME.to_string()),
                ..s
            })
            .collect();
        let promoted = promotions(&[], &fingerprints(&seen));
        assert_eq!(promoted.len(), 1);
        assert_eq!(promoted[0].kind, ObservedKind::Ja4);
    }

    #[test]
    fn a_pass_that_finds_nothing_new_writes_nothing() {
        let promotion = promotions(&[exploiting("198.51.100.7", "CVE-2021-41773")], &[])
            .pop()
            .unwrap();
        let stored = Stored {
            verdict: ListVerdict::Block,
            last_seen_ms: T,
            expires_at_ms: T + 7 * DAY_MS,
        };
        assert!(needs_write(&promotion, None));
        assert!(needs_write(&promotion, Some(&stored)));
        let unchanged = Promotion {
            hits: 0,
            ..promotion.clone()
        };
        assert!(!needs_write(&unchanged, Some(&stored)));
        // A stronger verdict is written even with nothing new counted.
        let was_challenged = Stored {
            verdict: ListVerdict::Challenge,
            expires_at_ms: T + DAY_MS,
            ..stored
        };
        assert!(needs_write(&unchanged, Some(&was_challenged)));
    }

    // ── Against the databases ───────────────────────────────────────────

    use crate::service::shield_console_service::{ShieldConsoleService, ShieldProposalStatus};
    use crate::shield::ShieldSources;
    use sea_orm::{EntityTrait, QueryOrder};
    use webcasa_entities::shield_snapshots;
    use webcasa_shield::{Action, Index, ShieldSnapshot};
    use webcasa_test_utils::{is_container_runtime_unavailable, TestDatabase};

    const BROWSER_LIKE_JA4: &str = "t13d1715h2_5b57614c22b0_3d5424432f57";

    /// One event, `secs_ago` before now.
    struct Event {
        secs_ago: i64,
        kind: &'static str,
        ip: String,
        ja4: Option<&'static str>,
        signature: Option<&'static str>,
        user_agent: &'static str,
    }

    fn event(secs_ago: i64, kind: &'static str, ip: &str) -> Event {
        Event {
            secs_ago,
            kind,
            ip: ip.to_string(),
            ja4: None,
            signature: None,
            user_agent: "scanner/1.0",
        }
    }

    fn exploit(secs_ago: i64, ip: &str, ja4: Option<&'static str>) -> Event {
        Event {
            ja4,
            signature: Some("CVE-2021-41773"),
            ..event(secs_ago, "verdict", ip)
        }
    }

    /// The window as every ingress would have reported it.
    fn scenario() -> Vec<Event> {
        let mut events = vec![
            // One exploit: blocked.
            exploit(600, "45.33.40.7", None),
            // Three failed challenges: challenged.
            event(600, "challenge_failed", "45.33.40.8"),
            event(540, "challenge_failed", "45.33.40.8"),
            event(480, "challenge_failed", "45.33.40.8"),
            // Three challenges never answered: challenged.
            event(1200, "challenge_issued", "45.33.40.9"),
            event(900, "challenge_issued", "45.33.40.9"),
            event(600, "challenge_issued", "45.33.40.9"),
            // An exploit from before the window: nothing.
            exploit(2 * 3600, "45.33.40.12", None),
        ];
        // Three challenges, each solved a minute later: nothing.
        for secs_ago in [1200, 900, 600] {
            events.push(event(secs_ago, "challenge_issued", "45.33.40.10"));
            events.push(event(secs_ago - 60, "challenge_solved", "45.33.40.10"));
        }
        // Three challenges served too recently to call abandoned: nothing.
        for secs_ago in [120, 60, 30] {
            events.push(event(secs_ago, "challenge_issued", "45.33.40.11"));
        }
        // Twenty addresses exploiting with one fingerprint: it is
        // challenged, and each address blocked.
        for n in 1..=20 {
            events.push(exploit(300, &format!("5.188.10.{n}"), Some(SCANNER_JA4)));
        }
        // The same with a fingerprint a browser-claiming visitor without
        // exploits also used: the addresses only.
        for n in 1..=20 {
            events.push(exploit(
                300,
                &format!("5.188.11.{n}"),
                Some(BROWSER_LIKE_JA4),
            ));
        }
        events.push(Event {
            ja4: Some(BROWSER_LIKE_JA4),
            user_agent: "Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/131.0",
            ..event(300, "verdict", "5.188.12.1")
        });
        events
    }

    /// What `scenario` promotes, as (kind, subject, verdict, reason).
    fn expected() -> Vec<(ObservedKind, String, ListVerdict, String)> {
        let mut expected = vec![
            (
                ObservedKind::Ip,
                "45.33.40.7".to_string(),
                ListVerdict::Block,
                "exploit CVE-2021-41773".to_string(),
            ),
            (
                ObservedKind::Ip,
                "45.33.40.8".to_string(),
                ListVerdict::Challenge,
                "3 failed challenges".to_string(),
            ),
            (
                ObservedKind::Ip,
                "45.33.40.9".to_string(),
                ListVerdict::Challenge,
                "3 failed challenges".to_string(),
            ),
            (
                ObservedKind::Ja4,
                SCANNER_JA4.to_string(),
                ListVerdict::Challenge,
                "exploit CVE-2021-41773 from 20 addresses".to_string(),
            ),
        ];
        for block in [10, 11] {
            for n in 1..=20 {
                expected.push((
                    ObservedKind::Ip,
                    format!("5.188.{block}.{n}"),
                    ListVerdict::Block,
                    "exploit CVE-2021-41773".to_string(),
                ));
            }
        }
        expected.sort();
        expected
    }

    fn summary(promotions: &[Promotion]) -> Vec<(ObservedKind, String, ListVerdict, String)> {
        let mut summary: Vec<_> = promotions
            .iter()
            .map(|p| (p.kind, p.subject.clone(), p.verdict, p.reason.clone()))
            .collect();
        summary.sort();
        summary
    }

    async fn insert_postgres(db: &DatabaseConnection, events: &[Event]) {
        for e in events {
            db.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "INSERT INTO shield_events (timestamp, project_id, environment_id, request_id, \
                     kind, ip, ja4, verdict, mode, reasons, signature, host, path, user_agent) \
                 VALUES (now() - make_interval(secs => $1), 1, 1, 'req', $2, $3, $4, \
                     CASE WHEN $2 = 'verdict' THEN 'block' ELSE 'challenge' END, 'selective', \
                     '[]'::jsonb, $5, 'app.example.test', '/x', $6)",
                [
                    (e.secs_ago as f64).into(),
                    e.kind.into(),
                    e.ip.clone().into(),
                    e.ja4.map(str::to_string).into(),
                    e.signature.map(str::to_string).into(),
                    e.user_agent.into(),
                ],
            ))
            .await
            .unwrap();
        }
    }

    async fn latest_index(db: &DatabaseConnection) -> Index {
        let row = shield_snapshots::Entity::find()
            .order_by_desc(shield_snapshots::Column::Revision)
            .one(db)
            .await
            .unwrap()
            .unwrap();
        Index::new(&ShieldSnapshot::decode(&row.body).unwrap())
    }

    fn action(index: &Index, ip: &str, ja4: Option<&str>) -> Action {
        index
            .evaluate_client(
                None,
                Some(ip.parse().unwrap()),
                ja4,
                1,
                Utc::now().timestamp(),
            )
            .verdict
            .action
    }

    async fn observed_row(
        db: &DatabaseConnection,
        subject: &str,
    ) -> Option<(String, String, i64, i64)> {
        db.query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            "SELECT verdict, reason, hits, \
                 floor(extract(epoch FROM expires_at - now()))::bigint AS expires_in \
             FROM shield_observed WHERE subject = $1",
            [subject.into()],
        ))
        .await
        .unwrap()
        .map(|row| {
            (
                row.try_get("", "verdict").unwrap(),
                row.try_get("", "reason").unwrap(),
                row.try_get("", "hits").unwrap(),
                row.try_get("", "expires_in").unwrap(),
            )
        })
    }

    /// Decides `subject`'s proposal the way the console does.
    async fn decide(db: &Arc<DatabaseConnection>, subject: &str, status: ShieldProposalStatus) {
        let id: i64 = db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "SELECT id FROM shield_observed WHERE subject = $1",
                [subject.into()],
            ))
            .await
            .unwrap()
            .unwrap_or_else(|| panic!("no proposal for {subject}"))
            .try_get("", "id")
            .unwrap();
        let console = ShieldConsoleService::new(
            db.clone(),
            Arc::new(crate::storage::shield_stats::PostgresShieldStats::new(
                db.clone(),
            )),
        );
        let decided = console.decide_proposal(id, status, None).await.unwrap();
        assert_eq!(decided.status, status, "{subject}");
    }

    async fn observed_status(db: &DatabaseConnection, subject: &str) -> String {
        db.query_one_raw(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            "SELECT status FROM shield_observed WHERE subject = $1",
            [subject.into()],
        ))
        .await
        .unwrap()
        .unwrap()
        .try_get("", "status")
        .unwrap()
    }

    /// Events become observed rows, the rows become a revision every
    /// ingress acts on, and operator rules, expiry, the sharing setting
    /// and pruning all reach it.
    #[tokio::test]
    async fn promoted_observations_reach_the_snapshot() -> anyhow::Result<()> {
        let database = match TestDatabase::with_migrations().await {
            Ok(database) => database,
            Err(error) if is_container_runtime_unavailable(&error.to_string()) => {
                eprintln!("Skipping Shield learning integration: Docker runtime unavailable");
                return Ok(());
            }
            Err(error) => return Err(error),
        };
        let db = database.connection_arc();
        insert_postgres(&db, &scenario()).await;
        let sources = Arc::new(ShieldSources::with_feeds(db.clone(), &[]).unwrap());
        let learning = ShieldLearning::new(db.clone(), EvidenceStore::Postgres, sources.clone());

        // The rules as the pure function applies them, on Postgres's counts.
        let now_ms = Utc::now().timestamp_millis();
        let window = Window {
            start_ms: now_ms - millis(WINDOW),
            judged_before_ms: now_ms - millis(ABANDONED_AFTER),
        };
        let txn = db.begin().await?;
        let addresses = postgres::addresses(&txn, &[], window).await?;
        let sightings = postgres::sightings(&txn, &[], window).await?;
        txn.commit().await?;
        let promoted = promotions(&addresses, &fingerprints(&sightings));
        assert_eq!(summary(&promoted), expected());

        let first = learning.promote().await?.unwrap();
        assert_eq!(first.written, expected().len());
        let (verdict, reason, hits, expires_in) = observed_row(&db, "45.33.40.7").await.unwrap();
        assert_eq!(
            (verdict.as_str(), reason.as_str(), hits),
            ("block", "exploit CVE-2021-41773", 1)
        );
        // Seven days from the hit, ten minutes ago.
        assert!(
            (7 * 86_400 - 700..7 * 86_400 - 500).contains(&expires_in),
            "{expires_in}"
        );
        let (verdict, _, hits, _) = observed_row(&db, SCANNER_JA4).await.unwrap();
        assert_eq!((verdict.as_str(), hits), ("challenge", 20));
        for absent in [
            "45.33.40.10",
            "45.33.40.11",
            "45.33.40.12",
            "5.188.12.1",
            BROWSER_LIKE_JA4,
        ] {
            assert_eq!(observed_row(&db, absent).await, None, "{absent}");
        }

        // The same evidence again changes nothing; a new hit adds one.
        assert_eq!(learning.promote().await?.unwrap().written, 0);
        insert_postgres(&db, &[exploit(5, "45.33.40.7", None)]).await;
        assert_eq!(learning.promote().await?.unwrap().written, 1);
        assert_eq!(observed_row(&db, "45.33.40.7").await.unwrap().2, 2);

        // A blocked address that then fails challenges stays blocked.
        db.execute_unprepared(
            "INSERT INTO shield_observed (kind, subject, verdict, reason, first_seen, last_seen, \
                 hits, expires_at) \
             VALUES ('ip', '45.33.40.20', 'block', 'exploit CVE-2021-44228', \
                 now() - interval '2 hours', now() - interval '2 hours', 1, now() + interval '6 days')",
        )
        .await?;
        insert_postgres(
            &db,
            &[
                event(300, "challenge_failed", "45.33.40.20"),
                event(200, "challenge_failed", "45.33.40.20"),
                event(100, "challenge_failed", "45.33.40.20"),
            ],
        )
        .await;
        assert_eq!(learning.promote().await?.unwrap().written, 1);
        let (verdict, reason, hits, expires_in) = observed_row(&db, "45.33.40.20").await.unwrap();
        assert_eq!(
            (verdict.as_str(), reason.as_str(), hits),
            ("block", "exploit CVE-2021-44228", 4)
        );
        assert!(expires_in > 5 * 86_400, "{expires_in}");

        // Learning only proposes: nothing applies while it waits for review.
        assert_eq!(observed_status(&db, "45.33.40.7").await, "pending");
        assert!(sources.compile_with(true).await?.is_some());
        let index = latest_index(&db).await;
        assert_eq!(action(&index, "45.33.40.7", None), Action::Pass);
        assert_eq!(action(&index, "8.8.4.4", Some(SCANNER_JA4)), Action::Pass);

        // Approved through the console, every ingress acts on them.
        let pending: Vec<String> = db
            .query_all_raw(Statement::from_string(
                DatabaseBackend::Postgres,
                "SELECT subject FROM shield_observed WHERE status = 'pending'",
            ))
            .await?
            .iter()
            .map(|row| row.try_get("", "subject"))
            .collect::<Result<_, _>>()?;
        assert!(pending.len() >= 3, "{pending:?}");
        for subject in &pending {
            decide(&db, subject, ShieldProposalStatus::Approved).await;
        }
        assert!(sources.compile_with(true).await?.is_some());
        let index = latest_index(&db).await;
        assert_eq!(action(&index, "45.33.40.7", None), Action::Block);
        assert_eq!(action(&index, "45.33.40.8", None), Action::Challenge);
        assert_eq!(
            action(&index, "8.8.4.4", Some(SCANNER_JA4)),
            Action::Challenge
        );
        assert_eq!(
            action(&index, "8.8.4.4", Some(BROWSER_LIKE_JA4)),
            Action::Pass
        );
        // Nothing new: no revision.
        assert_eq!(learning.promote().await?.unwrap().written, 0);
        assert_eq!(sources.compile_with(true).await?, None);

        // A rejection withdraws it, and new evidence keeps the decision.
        decide(&db, "45.33.40.7", ShieldProposalStatus::Rejected).await;
        assert!(sources.compile_with(true).await?.is_some());
        assert_eq!(
            action(&latest_index(&db).await, "45.33.40.7", None),
            Action::Pass
        );
        insert_postgres(&db, &[exploit(4, "45.33.40.7", None)]).await;
        assert_eq!(learning.promote().await?.unwrap().written, 1);
        assert_eq!(observed_status(&db, "45.33.40.7").await, "rejected");
        assert_eq!(sources.compile_with(true).await?, None);
        decide(&db, "45.33.40.7", ShieldProposalStatus::Approved).await;
        assert!(sources.compile_with(true).await?.is_some());

        // An operator allow, platform-wide, wins; removing it is a change.
        db.execute_unprepared(
            "INSERT INTO shield_operator_entries (scope, network, verdict) \
             VALUES ('platform', '45.33.40.7/32', 'allow')",
        )
        .await?;
        assert!(sources.compile_with(true).await?.is_some());
        assert_eq!(
            action(&latest_index(&db).await, "45.33.40.7", None),
            Action::Pass
        );
        db.execute_unprepared("DELETE FROM shield_operator_entries")
            .await?;
        assert!(sources.compile_with(true).await?.is_some());
        assert_eq!(
            action(&latest_index(&db).await, "45.33.40.7", None),
            Action::Block
        );

        // An expired row leaves the next revision.
        db.execute_unprepared(
            "UPDATE shield_observed SET expires_at = now() - interval '1 second' \
             WHERE subject = '45.33.40.8'",
        )
        .await?;
        assert!(sources.compile_with(true).await?.is_some());
        assert_eq!(
            action(&latest_index(&db).await, "45.33.40.8", None),
            Action::Pass
        );

        // With sharing off, nothing learned applies.
        assert!(sources.compile_with(false).await?.is_some());
        let index = latest_index(&db).await;
        assert_eq!(action(&index, "45.33.40.7", None), Action::Pass);
        assert_eq!(action(&index, "8.8.4.4", Some(SCANNER_JA4)), Action::Pass);

        // Pruning drops the expired row and the events past retention only.
        insert_postgres(&db, &[exploit(8 * 86_400, "45.33.40.30", None)]).await;
        let pruned = learning.prune().await?.unwrap();
        assert_eq!((pruned.observed, pruned.events), (1, 1));
        assert_eq!(observed_row(&db, "45.33.40.8").await, None);
        assert!(observed_row(&db, "45.33.40.7").await.is_some());
        let left: i64 = db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Postgres,
                "SELECT count(*) AS left FROM shield_events",
            ))
            .await?
            .unwrap()
            .try_get("", "left")?;
        assert_eq!(left, scenario().len() as i64 + 5);
        Ok(())
    }

    /// A decision lasts as long as its proposal: once it expires, new
    /// evidence proposes the subject again for review, without the old
    /// approval and without applying meanwhile.
    #[tokio::test]
    async fn an_expired_decision_is_proposed_again_for_review() -> anyhow::Result<()> {
        let database = match TestDatabase::with_migrations().await {
            Ok(database) => database,
            Err(error) if is_container_runtime_unavailable(&error.to_string()) => {
                eprintln!(
                    "Skipping Shield proposal expiry integration: Docker runtime unavailable"
                );
                return Ok(());
            }
            Err(error) => return Err(error),
        };
        let db = database.connection_arc();
        let sources = Arc::new(ShieldSources::with_feeds(db.clone(), &[]).unwrap());
        let learning = ShieldLearning::new(db.clone(), EvidenceStore::Postgres, sources.clone());
        db.execute_unprepared(
            "INSERT INTO users (id, name, email, created_at, updated_at) VALUES \
                 (1, 'Test User', 'user1@example.test', now(), now()); \
             INSERT INTO shield_observed (kind, subject, verdict, reason, first_seen, last_seen, \
                 hits, expires_at, status, decided_at, decided_by) \
             VALUES ('ip', '45.33.40.50', 'challenge', '3 failed or abandoned challenges', \
                 now() - interval '2 days', now() - interval '2 days', 3, \
                 now() - interval '1 second', 'approved', now() - interval '2 days', 1)",
        )
        .await?;

        insert_postgres(&db, &[exploit(5, "45.33.40.50", None)]).await;
        assert_eq!(learning.promote().await?.unwrap().written, 1);
        let row = db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Postgres,
                "SELECT status, verdict, decided_at IS NULL AS undecided, \
                     decided_by IS NULL AS no_decider, expires_at > now() AS live \
                 FROM shield_observed WHERE subject = '45.33.40.50'",
            ))
            .await?
            .unwrap();
        assert_eq!(row.try_get::<String>("", "status")?, "pending");
        // A pending proposal takes the new evidence's verdict.
        assert_eq!(row.try_get::<String>("", "verdict")?, "block");
        assert!(row.try_get::<bool>("", "undecided")?);
        assert!(row.try_get::<bool>("", "no_decider")?);
        assert!(row.try_get::<bool>("", "live")?);

        assert!(sources.compile_with(true).await?.is_some());
        assert_eq!(
            action(&latest_index(&db).await, "45.33.40.50", None),
            Action::Pass
        );
        Ok(())
    }
}
