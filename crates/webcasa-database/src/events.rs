// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! In-process control-plane event bus replacing PostgreSQL `LISTEN` / `NOTIFY`
//! in the single-process Web.Casa 2.0 architecture (Console + Pingora Proxy).

use std::sync::LazyLock;
use tokio::sync::broadcast;

/// Bounded broadcast channel capacity. Slow receivers observe `RecvError::Lagged`
/// and perform a full table/config reload, bounding memory even under bursts.
const DEFAULT_CHANNEL_CAPACITY: usize = 256;

/// Event published across in-process control-plane subsystems.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ControlPlaneNotification {
    pub channel: String,
    pub payload: String,
}

/// Broadcast event bus replacing `pg_notify` / `PgListener`.
#[derive(Debug, Clone)]
pub struct ControlPlaneEventBus {
    tx: broadcast::Sender<ControlPlaneNotification>,
}

impl ControlPlaneEventBus {
    pub fn new(capacity: usize) -> Self {
        let (tx, _rx) = broadcast::channel(capacity.max(16));
        Self { tx }
    }

    /// Publish a notification on `channel` with `payload`.
    /// Never fails if there are zero active subscribers.
    pub fn notify(&self, channel: impl Into<String>, payload: impl Into<String>) {
        let _ = self.tx.send(ControlPlaneNotification {
            channel: channel.into(),
            payload: payload.into(),
        });
    }

    /// Subscribe to all notifications on the bus.
    pub fn subscribe(&self) -> broadcast::Receiver<ControlPlaneNotification> {
        self.tx.subscribe()
    }
}

impl Default for ControlPlaneEventBus {
    fn default() -> Self {
        Self::new(DEFAULT_CHANNEL_CAPACITY)
    }
}

static GLOBAL_EVENT_BUS: LazyLock<ControlPlaneEventBus> =
    LazyLock::new(ControlPlaneEventBus::default);

/// Access the process-wide control-plane event bus.
pub fn control_plane_events() -> &'static ControlPlaneEventBus {
    &GLOBAL_EVENT_BUS
}

/// Publish a control-plane notification on the process-wide bus.
pub fn notify_channel(channel: impl Into<String>, payload: impl Into<String>) {
    control_plane_events().notify(channel, payload);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn notifies_subscribers_in_order() {
        let bus = ControlPlaneEventBus::new(32);
        let mut rx = bus.subscribe();
        bus.notify("route_table_change", "reload");
        let msg = rx.recv().await.expect("event");
        assert_eq!(msg.channel, "route_table_change");
        assert_eq!(msg.payload, "reload");
    }
}
