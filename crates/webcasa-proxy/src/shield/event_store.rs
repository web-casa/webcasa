// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Where the control plane keeps Shield events (ADR 066, D9, D11 and I8).
//!
//! The request path hands events to [`ShieldEventStore`], the
//! [`EventSink`] of this process: a `try_send` into a bounded channel, so a
//! store that falls behind drops events and never slows a request. One
//! [`ShieldEventWriter`] task drains the channel and writes batches of up to
//! [`MAX_BATCH`] events, or whatever arrived within [`FLUSH_INTERVAL`], to
//! the Postgres `shield_events` table. A batch that fails to write is
//! logged and dropped, like the request log's.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

use sea_orm::{ConnectionTrait, DatabaseConnection};
use serde::Serialize;
use std::sync::LazyLock;
use webcasa_database::{JsonRowsInsert, JsonRowsInsertError};
use webcasa_shield::{EventSink, ShieldEvent};
use tokio::sync::mpsc;
use tracing::{debug, warn};

/// Events buffered before new ones are dropped. An event is well under
/// 2 KB (path and User-Agent are bounded), so the buffer stays under 8 MB.
pub const CHANNEL_CAPACITY: usize = 4096;

/// Events written in one insert.
pub const MAX_BATCH: usize = 500;

/// Longest an event waits in a partial batch.
pub const FLUSH_INTERVAL: Duration = Duration::from_secs(2);

/// Log a shed warning once per this many dropped events.
const DROP_LOG_EVERY: u64 = 10_000;

#[derive(Debug, thiserror::Error)]
pub enum ShieldEventStoreError {
    #[error("writing {count} Shield events to Postgres failed: {source}")]
    Postgres {
        count: usize,
        #[source]
        source: sea_orm::DbErr,
    },
}

/// Where the writer stores events.
#[derive(Clone)]
pub enum EventBackend {
    Postgres(Arc<DatabaseConnection>),
}

impl EventBackend {
    /// Returns the Postgres event backend.
    pub fn from_config(db: Arc<DatabaseConnection>) -> Self {
        Self::Postgres(db)
    }

    fn name(&self) -> &'static str {
        match self {
            Self::Postgres(_) => "postgres",
        }
    }

    async fn write(&self, events: &[ShieldEvent]) -> Result<(), ShieldEventStoreError> {
        if events.is_empty() {
            return Ok(());
        }
        match self {
            Self::Postgres(db) => write_postgres(db, events).await,
        }
    }
}

/// The control plane's [`EventSink`].
pub struct ShieldEventStore {
    sender: mpsc::Sender<ShieldEvent>,
    dropped: AtomicU64,
}

impl ShieldEventStore {
    /// The sink and the task that writes what it receives; the caller runs
    /// [`ShieldEventWriter::run`] on a runtime of its choosing.
    pub fn new(backend: EventBackend) -> (Arc<Self>, ShieldEventWriter) {
        let (sender, receiver) = mpsc::channel(CHANNEL_CAPACITY);
        (
            Arc::new(Self {
                sender,
                dropped: AtomicU64::new(0),
            }),
            ShieldEventWriter { receiver, backend },
        )
    }

    /// Events dropped since startup because the buffer was full.
    pub fn dropped_total(&self) -> u64 {
        self.dropped.load(Ordering::Relaxed)
    }
}

impl EventSink for ShieldEventStore {
    fn submit(&self, events: Vec<ShieldEvent>) {
        for event in events {
            if self.sender.try_send(event).is_err() {
                let total = self.dropped.fetch_add(1, Ordering::Relaxed) + 1;
                if total == 1 || total.is_multiple_of(DROP_LOG_EVERY) {
                    warn!(
                        dropped_total = total,
                        capacity = CHANNEL_CAPACITY,
                        "Shield event buffer full; dropping events"
                    );
                }
            }
        }
    }
}

pub struct ShieldEventWriter {
    receiver: mpsc::Receiver<ShieldEvent>,
    backend: EventBackend,
}

impl ShieldEventWriter {
    /// Write batches until every sender is gone, then flush what is left.
    pub async fn run(mut self) {
        debug!(backend = self.backend.name(), "Shield event writer started");
        let mut batch = Vec::with_capacity(MAX_BATCH);
        loop {
            // Idle until the first event; then at most FLUSH_INTERVAL until
            // the batch is written.
            if self.receiver.recv_many(&mut batch, MAX_BATCH).await == 0 {
                return;
            }
            let deadline = tokio::time::Instant::now() + FLUSH_INTERVAL;
            while batch.len() < MAX_BATCH {
                let room = MAX_BATCH - batch.len();
                match tokio::time::timeout_at(deadline, self.receiver.recv_many(&mut batch, room))
                    .await
                {
                    Ok(0) => {
                        self.flush(&mut batch).await;
                        return;
                    }
                    Ok(_) => {}
                    Err(_) => break,
                }
            }
            self.flush(&mut batch).await;
        }
    }

    async fn flush(&self, batch: &mut Vec<ShieldEvent>) {
        if batch.is_empty() {
            return;
        }
        if let Err(error) = self.backend.write(batch).await {
            warn!(%error, "Dropping a batch of Shield events");
        }
        batch.clear();
    }
}

/// The `shield_events` columns a batch writes, in order.
const SHIELD_EVENT_COLUMNS: [&str; 17] = [
    "timestamp",
    "project_id",
    "environment_id",
    "node_id",
    "request_id",
    "kind",
    "ip",
    "ja4",
    "verdict",
    "mode",
    "reasons",
    "signature",
    "host",
    "path",
    "user_agent",
    "difficulty",
    "solve_ms",
];

/// One SQL text for every batch size, so each pooled connection prepares and
/// caches it once (see [`JsonRowsInsert`]); a multi-row `VALUES` list was a
/// new cached statement for every batch size from 1 to [`MAX_BATCH`].
static SHIELD_EVENT_INSERT: LazyLock<Result<JsonRowsInsert, JsonRowsInsertError>> =
    LazyLock::new(|| JsonRowsInsert::new("shield_events", &[], &SHIELD_EVENT_COLUMNS));

/// A `shield_events` row as sent to PostgreSQL, keyed by column name.
#[derive(Serialize)]
struct PgShieldEventRow<'a> {
    #[serde(serialize_with = "webcasa_database::serialize_timestamp")]
    timestamp: chrono::DateTime<chrono::Utc>,
    project_id: i32,
    environment_id: i32,
    node_id: Option<i32>,
    request_id: &'a str,
    kind: &'static str,
    ip: &'a str,
    ja4: Option<&'a str>,
    verdict: &'a str,
    mode: &'a str,
    reasons: &'a [String],
    signature: Option<&'a str>,
    host: &'a str,
    path: &'a str,
    user_agent: &'a str,
    difficulty: Option<i16>,
    solve_ms: Option<i32>,
}

impl<'a> From<&'a ShieldEvent> for PgShieldEventRow<'a> {
    fn from(event: &'a ShieldEvent) -> Self {
        Self {
            timestamp: chrono::DateTime::from_timestamp_millis(event.timestamp_ms)
                .unwrap_or_else(chrono::Utc::now),
            project_id: event.project_id,
            environment_id: event.environment_id,
            node_id: event.node_id,
            request_id: &event.request_id,
            kind: event.kind.as_str(),
            ip: &event.ip,
            ja4: event.ja4.as_deref(),
            verdict: &event.verdict,
            mode: &event.mode,
            reasons: &event.reasons,
            signature: event.signature.as_deref(),
            host: &event.host,
            path: &event.path,
            user_agent: &event.user_agent,
            difficulty: event.difficulty.map(i16::from),
            solve_ms: event
                .solve_ms
                .map(|ms| i32::try_from(ms).unwrap_or(i32::MAX)),
        }
    }
}

async fn write_postgres(
    db: &DatabaseConnection,
    events: &[ShieldEvent],
) -> Result<(), ShieldEventStoreError> {
    let encode = |detail: String| ShieldEventStoreError::Postgres {
        count: events.len(),
        source: sea_orm::DbErr::Custom(detail),
    };
    let insert = SHIELD_EVENT_INSERT
        .as_ref()
        .map_err(|error| encode(format!("Shield event INSERT could not be built: {error}")))?;
    let rows: Vec<PgShieldEventRow<'_>> = events.iter().map(PgShieldEventRow::from).collect();
    let statement = insert
        .statement(Vec::new(), &rows)
        .map_err(|error| encode(error.to_string()))?;
    db.execute_raw(statement)
        .await
        .map(|_| ())
        .map_err(|source| ShieldEventStoreError::Postgres {
            count: events.len(),
            source,
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::EntityTrait;
    use sea_orm::{ColumnTrait, QueryFilter, QueryOrder};
    use webcasa_entities::shield_events;
    use webcasa_shield::EventKind;

    fn event(request_id: &str, ip: &str, kind: EventKind) -> ShieldEvent {
        ShieldEvent {
            timestamp_ms: 1_800_000_000_123,
            project_id: 7,
            environment_id: 3,
            node_id: None,
            request_id: request_id.to_string(),
            kind,
            ip: ip.to_string(),
            ja4: Some("t13d1516h2_8daaf6152771_02713d6af862".to_string()),
            verdict: "block".to_string(),
            mode: "selective".to_string(),
            reasons: vec!["spamhaus_drop (185.93.89.0/24)".to_string()],
            signature: None,
            host: "app.example.com".to_string(),
            path: "/".to_string(),
            user_agent: "Mozilla/5.0".to_string(),
            difficulty: None,
            solve_ms: Some(840),
        }
    }

    /// A serialized Postgres row carries exactly the inserted columns, and
    /// the SQL text is the same for every batch size.
    #[test]
    fn postgres_rows_match_the_insert_columns() {
        let event = event("req-cols", "203.0.113.9", EventKind::ChallengeSolved);
        let row = serde_json::to_value(PgShieldEventRow::from(&event)).unwrap();
        let mut keys: Vec<&str> = row
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        let mut expected = SHIELD_EVENT_COLUMNS.to_vec();
        expected.sort_unstable();
        assert_eq!(keys, expected);
        let insert = SHIELD_EVENT_INSERT.as_ref().expect("shield insert builds");
        assert!(
            !insert.sql().contains("$2"),
            "one parameter: {}",
            insert.sql()
        );
    }

    /// A full buffer drops events instead of blocking the request path.
    #[tokio::test]
    async fn a_full_buffer_drops_instead_of_blocking() {
        let db = Arc::new(
            sea_orm::MockDatabase::new(sea_orm::DatabaseBackend::Postgres).into_connection(),
        );
        let (store, writer) = ShieldEventStore::new(EventBackend::Postgres(db));
        let events = (0..CHANNEL_CAPACITY + 3)
            .map(|i| event(&format!("r{i}"), "203.0.113.9", EventKind::Verdict))
            .collect();
        store.submit(events);
        assert_eq!(store.dropped_total(), 3);
        drop(writer);
    }

    #[tokio::test]
    async fn events_reach_postgres_in_batches() {
        let db = match webcasa_test_utils::TestDatabase::with_migrations().await {
            Ok(db) => db,
            Err(error)
                if webcasa_test_utils::is_container_runtime_unavailable(&error.to_string()) =>
            {
                eprintln!("Skipping Shield event store test: Docker runtime unavailable");
                return;
            }
            Err(error) => panic!("test database: {error}"),
        };
        let (store, writer) =
            ShieldEventStore::new(EventBackend::Postgres(db.connection_arc().clone()));
        let task = tokio::spawn(writer.run());
        store.submit(vec![
            event("r1", "185.93.89.7", EventKind::Verdict),
            event("r2", "203.0.113.9", EventKind::ChallengeSolved),
        ]);
        // Closing the channel flushes what is buffered.
        drop(store);
        task.await.unwrap();

        let rows = shield_events::Entity::find()
            .filter(shield_events::Column::EnvironmentId.eq(3))
            .order_by_asc(shield_events::Column::RequestId)
            .all(db.connection())
            .await
            .unwrap();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].kind, "verdict");
        assert_eq!(rows[0].ip, "185.93.89.7");
        assert_eq!(
            rows[0].reasons,
            serde_json::json!(["spamhaus_drop (185.93.89.0/24)"])
        );
        assert_eq!(rows[0].timestamp.timestamp_millis(), 1_800_000_000_123);
        assert_eq!(rows[1].kind, "challenge_solved");
        assert_eq!(rows[1].solve_ms, Some(840));
    }
}
