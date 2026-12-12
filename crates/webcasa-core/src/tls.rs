// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! TLS configuration helpers shared across server-side HTTP clients.
//!
//! Temps defaults to strict TLS verification on every outbound HTTP client.
//! Operators running self-signed certs on a fully trusted internal network
//! can opt in to skipping verification by toggling `insecure_tls` in the
//! application settings (stored in the database).
//!
//! Settings are loaded at server startup and cached in a process-wide
//! `AtomicBool` so that the sync `make_client()` callsites scattered
//! across the codebase don't have to await a DB lookup. The settings UI
//! re-publishes the value via `set_insecure_tls()` whenever it changes.
//!
//! Worker→control-plane traffic that traverses the public internet
//! (e.g. relay-mode `temps join`) MUST run with strict verification —
//! a MitM there would steal the join token and let an attacker register
//! a malicious worker. The opt-in flag is intended only for lab/internal
//! deployments and only applies to *server-side* clients that read this
//! cache. CLI binaries do not consult it.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Once, RwLock};
use utoipa::ToSchema;

/// Observation status for the Pingora HTTPS proxy listener's runtime TLS state.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProxyTlsRuntimeStatus {
    /// Observed directly in the same process as the console.
    ObservedInProcess,
    /// Console is running in split-process mode; proxy TLS runtime cannot be
    /// assumed to match this process's linked OpenSSL library.
    UnknownSplitTopology,
    /// No HTTPS/TLS listener is configured on this instance.
    TlsListenerDisabled,
}

/// Runtime snapshot of the Pingora HTTPS listener's OpenSSL & PQC posture.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct ProxyTlsRuntimeSnapshot {
    pub status: ProxyTlsRuntimeStatus,
    pub openssl_version: Option<String>,
    pub openssl_supports_mlkem: Option<bool>,
    pub effective_policy: Option<String>,
    pub effective_groups: Option<String>,
    pub tls_listener_enabled: bool,
    pub observed_at: Option<DateTime<Utc>>,
}

impl Default for ProxyTlsRuntimeSnapshot {
    fn default() -> Self {
        Self {
            status: ProxyTlsRuntimeStatus::TlsListenerDisabled,
            openssl_version: None,
            openssl_supports_mlkem: None,
            effective_policy: None,
            effective_groups: None,
            tls_listener_enabled: false,
            observed_at: None,
        }
    }
}

/// Shared slot registered in the plugin DI container so `webcasa-config-handlers`
/// can read the proxy TLS runtime snapshot without depending on `webcasa-proxy`.
#[derive(Debug, Default)]
pub struct ProxyTlsRuntimeSlot {
    inner: RwLock<ProxyTlsRuntimeSnapshot>,
}

impl ProxyTlsRuntimeSlot {
    pub fn new(initial: ProxyTlsRuntimeSnapshot) -> Self {
        Self {
            inner: RwLock::new(initial),
        }
    }

    pub fn get(&self) -> ProxyTlsRuntimeSnapshot {
        self.inner
            .read()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    pub fn set(&self, snapshot: ProxyTlsRuntimeSnapshot) {
        if let Ok(mut guard) = self.inner.write() {
            *guard = snapshot;
        }
    }
}

/// Outcome category for an on-demand loopback TLS 1.3 PQC handshake probe.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LocalTlsProbeStatus {
    /// Completed a TLS handshake against the local Pingora listener.
    Ok,
    /// Domain has no active, unexpired certificate stored; probe was skipped so
    /// it never triggers on-demand ACME issuance.
    CertificateUnavailable,
    /// Instance has no local TLS listener enabled.
    ListenerDisabled,
    /// Console is running in split-process topology without a local proxy listener.
    UnsupportedTopology,
    /// Handshake failed before completion (e.g. SNI rejected, protocol mismatch).
    HandshakeFailed,
    /// Handshake did not finish within the hard deadline.
    Timeout,
    /// Too many concurrent probes are already in flight.
    RateLimited,
}

/// Three-state classification of the negotiated TLS key-exchange group.
/// Never collapses an unreadable/unknown group into `classical_only`.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PqcNegotiationState {
    HybridPqc,
    ClassicalOnly,
    Unknown,
}

/// Typed result returned by a loopback TLS 1.3 PQC handshake probe.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct LocalTlsProbeOutcome {
    pub domain: String,
    pub status: LocalTlsProbeStatus,
    pub pqc_status: PqcNegotiationState,
    pub protocol: Option<String>,
    pub cipher: Option<String>,
    pub negotiated_group: Option<String>,
    /// Always `false` for loopback probes that bypass public PKI verification;
    /// confirms only that this listener negotiated the reported protocol/group.
    pub peer_trust_verified: bool,
    pub detail: Option<String>,
    pub probed_at: DateTime<Utc>,
}

/// Narrow diagnostic port implemented by `webcasa-proxy` (using its linked
/// OpenSSL 4.1.1 library) and injected into `webcasa-domains` by `webcasa-cli`.
#[async_trait::async_trait]
pub trait LocalTlsProber: Send + Sync {
    async fn probe_domain(&self, domain: &str) -> LocalTlsProbeOutcome;
}

static INSECURE_TLS: AtomicBool = AtomicBool::new(false);
static WARN_ONCE: Once = Once::new();

/// Returns `true` when the server has been configured to skip TLS
/// certificate verification on outbound HTTP clients.
///
/// Logs a single warning the first time this returns `true` per process
/// so the operator is reminded their traffic is unauthenticated.
pub fn insecure_tls_enabled() -> bool {
    let enabled = INSECURE_TLS.load(Ordering::Relaxed);
    if enabled {
        WARN_ONCE.call_once(|| {
            tracing::warn!(
                "AppSettings.insecure_tls = true — TLS certificate verification is DISABLED \
                 for server-side HTTP clients. This is unsafe on untrusted networks. \
                 Disable it from the settings UI to restore strict verification."
            );
        });
    }
    enabled
}

/// Update the cached opt-in flag from the loaded `AppSettings`.
///
/// Called once at server startup with the persisted value, and again from
/// the settings update handler whenever the operator toggles it.
pub fn set_insecure_tls(enabled: bool) {
    INSECURE_TLS.store(enabled, Ordering::Relaxed);
}

/// Returns the workspace-standard rustls `CryptoProvider` backed by `aws-lc-rs`,
/// which supports hybrid post-quantum TLS 1.3 key exchange (`X25519MLKEM768`)
/// by default while seamlessly falling back to classical curves (`X25519`,
/// `secp256r1`, `secp384r1`).
pub fn default_crypto_provider() -> rustls::crypto::CryptoProvider {
    rustls::crypto::aws_lc_rs::default_provider()
}

/// Returns `true` when the given `CryptoProvider` advertises hybrid
/// post-quantum key exchange (`X25519MLKEM768`).
pub fn provider_supports_pqc_kex(provider: &rustls::crypto::CryptoProvider) -> bool {
    provider
        .kx_groups
        .iter()
        .any(|group| group.name() == rustls::NamedGroup::X25519MLKEM768)
}

/// Install the `aws-lc-rs` `CryptoProvider` as the process-wide rustls default.
///
/// Safe to call multiple times: if another caller already installed a default
/// provider, this verifies whether the installed provider supports
/// `X25519MLKEM768` and logs an `error!` if a non-PQC provider won the race.
pub fn install_default_crypto_provider() {
    if rustls::crypto::CryptoProvider::install_default(default_crypto_provider()).is_err() {
        if let Some(existing) = rustls::crypto::CryptoProvider::get_default() {
            if !provider_supports_pqc_kex(existing) {
                tracing::error!(
                    "Process-default rustls CryptoProvider was already installed without \
                     X25519MLKEM768 hybrid post-quantum key exchange support; explicit \
                     TLS builders still use aws-lc-rs"
                );
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_crypto_provider_prefers_x25519_mlkem768() {
        let provider = default_crypto_provider();
        assert!(
            provider_supports_pqc_kex(&provider),
            "aws-lc-rs provider must advertise X25519MLKEM768"
        );
        assert_eq!(
            provider.kx_groups.first().map(|g| g.name()),
            Some(rustls::NamedGroup::X25519MLKEM768),
            "X25519MLKEM768 should be the highest-priority key exchange group"
        );
    }

    #[test]
    fn install_default_crypto_provider_is_idempotent() {
        install_default_crypto_provider();
        install_default_crypto_provider();
        let active = rustls::crypto::CryptoProvider::get_default()
            .expect("default crypto provider must be installed");
        assert!(provider_supports_pqc_kex(active));
    }
}
