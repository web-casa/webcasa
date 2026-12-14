// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Built-in self-hosted ALTCHA v1 Proof-of-Work (PoW) verification for public
//! console authentication endpoints (`/api/auth/login` and
//! `/api/auth/password-reset/request`).
//!
//! Security properties:
//! - **Zero external dependencies**: challenges are generated and verified
//!   locally with SHA-256 + HMAC-SHA256.
//! - **Process-ephemeral HMAC key**: a 32-byte CSPRNG key is generated at
//!   startup, aligned with the in-memory replay cache so a restart fails
//!   closed (old payloads are rejected instead of becoming replayable).
//! - **Client IP binding**: the HMAC covers `challenge|ip_tag|expires`, where
//!   `ip_tag` is an HMAC of the normalized client IP. This binds every solved
//!   challenge to the client address that requested it without leaking the
//!   client IP in the challenge payload.
//! - **Atomic single-lock replay prevention**: expiration eviction, lookup,
//!   and insertion execute inside a single synchronous `std::sync::Mutex`
//!   critical section with no `.await` points.
//! - **Fail-closed failure tracker**: in `AfterFailures` mode, if the bounded
//!   per-IP table reaches capacity after eviction, untracked IPs are treated as
//!   requiring verification rather than failing open.

use base64::Engine as _;
use chrono::{DateTime, Duration, Utc};
use hmac::{Hmac, KeyInit, Mac};
use rand::RngExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use subtle::ConstantTimeEq;
use thiserror::Error;
use tracing::warn;
use utoipa::ToSchema;
use webcasa_config::{AuthCaptchaMode, AuthCaptchaSettings, ConfigService};

type HmacSha256 = Hmac<Sha256>;

/// ALTCHA v1 algorithm identifier.
pub const ALTCHA_ALGORITHM_SHA256: &str = "SHA-256";
/// Challenge lifetime in seconds (Unix epoch seconds in `salt?expires=<ts>`).
pub const CAPTCHA_TTL_SECONDS: i64 = 120;
/// Maximum acceptable future skew for `expires` in seconds.
const MAX_FUTURE_EXPIRES_SECONDS: i64 = 300;
/// Maximum encoded payload length in bytes (prevents memory/base64 DoS).
pub const MAX_CAPTCHA_PAYLOAD_BYTES: usize = 2048;
/// Maximum entries kept in the replay cache before evicting earliest expiry.
const MAX_REPLAY_CACHE_ENTRIES: usize = 10_000;
/// Sliding window duration for `AfterFailures` mode (15 minutes).
const FAILURE_WINDOW_SECONDS: i64 = 15 * 60;
/// Maximum tracked client IPs in `AfterFailures` mode.
const MAX_FAILURE_TRACKED_IPS: usize = 10_000;

/// Typed errors returned by [`AuthCaptchaService`].
#[derive(Debug, Error, PartialEq, Eq)]
pub enum CaptchaError {
    #[error("Security verification is required before submitting this request.")]
    MissingPayload,
    #[error("Security verification payload exceeds maximum allowed size ({max_bytes} bytes).")]
    PayloadTooLarge { max_bytes: usize },
    #[error("Security verification payload is malformed: {reason}")]
    MalformedPayload { reason: &'static str },
    #[error("Unsupported verification algorithm '{algorithm}'; expected '{expected}'.")]
    UnsupportedAlgorithm {
        algorithm: String,
        expected: &'static str,
    },
    #[error("Security verification challenge has expired. Please retry.")]
    Expired,
    #[error("Security verification signature is invalid or does not match this client.")]
    InvalidSignature,
    #[error("Security verification proof-of-work solution is invalid.")]
    InvalidSolution,
    #[error("Security verification challenge has already been used. Please retry.")]
    AlreadyUsed,
    #[error("Unable to verify security settings: {reason}")]
    ConfigurationUnavailable { reason: String },
}

impl CaptchaError {
    /// Stable machine-readable code surfaced in Problem Details `type` / metadata.
    pub fn code(&self) -> &'static str {
        match self {
            Self::MissingPayload => "captcha_required",
            Self::PayloadTooLarge { .. } | Self::MalformedPayload { .. } => "captcha_malformed",
            Self::UnsupportedAlgorithm { .. } => "captcha_unsupported_algorithm",
            Self::Expired => "captcha_expired",
            Self::InvalidSignature | Self::InvalidSolution => "captcha_invalid",
            Self::AlreadyUsed => "captcha_already_used",
            Self::ConfigurationUnavailable { .. } => "captcha_unavailable",
        }
    }
}

/// Public challenge response returned by `GET /api/auth/captcha/challenge`.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct CaptchaChallengeResponse {
    /// Whether the caller must complete a PoW challenge before submitting.
    pub required: bool,
    /// Hash algorithm (`SHA-256`) when `required == true`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub algorithm: Option<String>,
    /// Hex-encoded target digest `SHA256(salt || number)`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub challenge: Option<String>,
    /// Upper bound for the solution search space.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub maxnumber: Option<u64>,
    /// Random salt carrying `?expires=<unix_seconds>`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub salt: Option<String>,
    /// Server HMAC-SHA256 signature binding challenge, expiry, and client IP.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub signature: Option<String>,
    /// ISO 8601 UTC expiration timestamp.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expires_at: Option<DateTime<Utc>>,
}

impl CaptchaChallengeResponse {
    fn not_required() -> Self {
        Self {
            required: false,
            algorithm: None,
            challenge: None,
            maxnumber: None,
            salt: None,
            signature: None,
            expires_at: None,
        }
    }
}

/// Decoded ALTCHA v1 client submission payload (Base64-encoded JSON).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AltchaPayload {
    pub algorithm: String,
    pub challenge: String,
    pub number: u64,
    pub salt: String,
    pub signature: String,
}

enum SettingsSource {
    Live(Arc<ConfigService>),
    Static(AuthCaptchaSettings),
}

#[derive(Debug, Default)]
struct ReplayCache {
    /// Maps normalized `(challenge_hex, ip_tag)` -> `expires_at_unix_secs`.
    used: HashMap<(String, String), i64>,
}

impl ReplayCache {
    fn evict_expired(&mut self, now_secs: i64) {
        self.used.retain(|_, exp| *exp >= now_secs);
    }

    fn consume(
        &mut self,
        key: (String, String),
        expires_at: i64,
        now_secs: i64,
        max_entries: usize,
    ) -> bool {
        self.evict_expired(now_secs);
        if self.used.contains_key(&key) {
            return false;
        }
        if self.used.len() >= max_entries {
            // Evict the entry closest to expiring so capacity stays bounded.
            if let Some(oldest_key) = self
                .used
                .iter()
                .min_by_key(|(_, exp)| **exp)
                .map(|(k, _)| k.clone())
            {
                self.used.remove(&oldest_key);
            }
        }
        self.used.insert(key, expires_at);
        true
    }
}

#[derive(Debug, Clone)]
struct FailureEntry {
    count: u32,
    window_start: i64,
}

#[derive(Debug, Default)]
struct FailureTracker {
    entries: HashMap<String, FailureEntry>,
}

impl FailureTracker {
    fn evict_expired(&mut self, now_secs: i64) {
        self.entries
            .retain(|_, entry| now_secs.saturating_sub(entry.window_start) < FAILURE_WINDOW_SECONDS);
    }

    /// Returns `true` if `ip` has reached or exceeded `threshold`, OR if the
    /// tracker is at capacity and `ip` is untracked (fail-closed).
    fn requires_captcha(
        &mut self,
        ip: &str,
        threshold: u32,
        now_secs: i64,
        max_entries: usize,
    ) -> bool {
        self.evict_expired(now_secs);
        if let Some(entry) = self.entries.get(ip) {
            return entry.count >= threshold;
        }
        // Fail-closed when the table is saturated by distinct IPs.
        self.entries.len() >= max_entries
    }

    fn record_failure(&mut self, ip: &str, now_secs: i64, max_entries: usize) {
        self.evict_expired(now_secs);
        if let Some(entry) = self.entries.get_mut(ip) {
            entry.count = entry.count.saturating_add(1);
            return;
        }
        if self.entries.len() >= max_entries {
            // Do not evict active offenders; untracked IPs fail closed while saturated.
            return;
        }
        self.entries.insert(
            ip.to_string(),
            FailureEntry {
                count: 1,
                window_start: now_secs,
            },
        );
    }
}

/// Service issuing and verifying self-hosted ALTCHA v1 PoW challenges.
pub struct AuthCaptchaService {
    settings_source: SettingsSource,
    hmac_key: [u8; 32],
    replay_cache: Mutex<ReplayCache>,
    failure_tracker: Mutex<FailureTracker>,
    max_replay_entries: usize,
    max_failure_entries: usize,
}

impl AuthCaptchaService {
    /// Construct a production service backed by `ConfigService` with a fresh
    /// process-ephemeral 32-byte CSPRNG HMAC key.
    pub fn new(config_service: Arc<ConfigService>) -> Self {
        let mut hmac_key = [0u8; 32];
        rand::rng().fill(&mut hmac_key);
        Self {
            settings_source: SettingsSource::Live(config_service),
            hmac_key,
            replay_cache: Mutex::new(ReplayCache::default()),
            failure_tracker: Mutex::new(FailureTracker::default()),
            max_replay_entries: MAX_REPLAY_CACHE_ENTRIES,
            max_failure_entries: MAX_FAILURE_TRACKED_IPS,
        }
    }

    /// Construct a service with fixed static settings (for unit/handler tests).
    pub fn with_static_settings(settings: AuthCaptchaSettings) -> Self {
        let mut hmac_key = [0u8; 32];
        rand::rng().fill(&mut hmac_key);
        Self {
            settings_source: SettingsSource::Static(settings),
            hmac_key,
            replay_cache: Mutex::new(ReplayCache::default()),
            failure_tracker: Mutex::new(FailureTracker::default()),
            max_replay_entries: MAX_REPLAY_CACHE_ENTRIES,
            max_failure_entries: MAX_FAILURE_TRACKED_IPS,
        }
    }

    /// Construct a disabled service for legacy tests that do not exercise PoW.
    pub fn disabled_for_tests() -> Self {
        Self::with_static_settings(AuthCaptchaSettings {
            enabled: false,
            ..AuthCaptchaSettings::default()
        })
    }

    async fn load_settings(&self) -> Result<AuthCaptchaSettings, CaptchaError> {
        match &self.settings_source {
            SettingsSource::Static(s) => Ok(s.clone()),
            SettingsSource::Live(config_service) => config_service
                .get_settings()
                .await
                .map(|app| app.auth_captcha())
                .map_err(|e| {
                    warn!(error = %e, "Failed to load auth_captcha settings; failing closed");
                    CaptchaError::ConfigurationUnavailable {
                        reason: e.to_string(),
                    }
                }),
        }
    }

    fn normalize_ip(ip: &str) -> String {
        let trimmed = ip.trim();
        if trimmed.is_empty() {
            "unknown".to_string()
        } else {
            trimmed.to_ascii_lowercase()
        }
    }

    fn is_required_for_ip(&self, settings: &AuthCaptchaSettings, normalized_ip: &str) -> bool {
        if !settings.enabled {
            return false;
        }
        match settings.mode {
            AuthCaptchaMode::Always => true,
            AuthCaptchaMode::AfterFailures => {
                // Unknown peer addresses cannot be distinguished safely; fail closed.
                if normalized_ip == "unknown" {
                    return true;
                }
                let now_secs = Utc::now().timestamp();
                let mut tracker = self
                    .failure_tracker
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                tracker.requires_captcha(
                    normalized_ip,
                    settings.failure_threshold,
                    now_secs,
                    self.max_failure_entries,
                )
            }
        }
    }

    /// Record an authentication failure for `client_ip` (used in `AfterFailures` mode).
    /// Note: successful logins deliberately do NOT clear the IP bucket so a low-privilege
    /// account cannot reset a brute-forcing IP's counter.
    pub fn record_auth_failure(&self, client_ip: &str) {
        let normalized_ip = Self::normalize_ip(client_ip);
        if normalized_ip == "unknown" {
            return;
        }
        let now_secs = Utc::now().timestamp();
        let mut tracker = self
            .failure_tracker
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        tracker.record_failure(&normalized_ip, now_secs, self.max_failure_entries);
    }

    /// Issue a fresh ALTCHA v1 challenge bound to `client_ip`.
    pub async fn issue_challenge(
        &self,
        client_ip: &str,
    ) -> Result<CaptchaChallengeResponse, CaptchaError> {
        let settings = self.load_settings().await?;
        let normalized_ip = Self::normalize_ip(client_ip);

        if !self.is_required_for_ip(&settings, &normalized_ip) {
            return Ok(CaptchaChallengeResponse::not_required());
        }

        let now = Utc::now();
        let expires_at = now + Duration::seconds(CAPTCHA_TTL_SECONDS);
        let expires_ts = expires_at.timestamp();
        let maxnumber = settings.difficulty.max_number();
        let min_number = (maxnumber / 5).max(1);
        let secret_number: u64 = rand::rng().random_range(min_number..=maxnumber);

        let mut salt_bytes = [0u8; 12];
        rand::rng().fill(&mut salt_bytes);
        let salt = format!("{}?expires={}", hex::encode(salt_bytes), expires_ts);

        let challenge = compute_challenge_hex(&salt, secret_number);
        let ip_tag = self.compute_ip_tag(&normalized_ip);
        let signature = self.compute_signature_hex(&challenge, &ip_tag, expires_ts);

        Ok(CaptchaChallengeResponse {
            required: true,
            algorithm: Some(ALTCHA_ALGORITHM_SHA256.to_string()),
            challenge: Some(challenge),
            maxnumber: Some(maxnumber),
            salt: Some(salt),
            signature: Some(signature),
            expires_at: Some(expires_at),
        })
    }

    /// Verify a Base64-encoded ALTCHA v1 payload for `client_ip`.
    pub async fn verify_payload(
        &self,
        client_ip: &str,
        encoded_payload: Option<&str>,
    ) -> Result<(), CaptchaError> {
        let settings = self.load_settings().await?;
        let normalized_ip = Self::normalize_ip(client_ip);

        // When disabled or below AfterFailures threshold, ignore any stale
        // client payload so disabling the setting never breaks open tabs.
        if !self.is_required_for_ip(&settings, &normalized_ip) {
            return Ok(());
        }

        let raw = encoded_payload
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or(CaptchaError::MissingPayload)?;

        if raw.len() > MAX_CAPTCHA_PAYLOAD_BYTES {
            return Err(CaptchaError::PayloadTooLarge {
                max_bytes: MAX_CAPTCHA_PAYLOAD_BYTES,
            });
        }

        let decoded_bytes = decode_base64_payload(raw)?;
        let payload: AltchaPayload =
            serde_json::from_slice(&decoded_bytes).map_err(|_| CaptchaError::MalformedPayload {
                reason: "invalid JSON structure",
            })?;

        if payload.algorithm != ALTCHA_ALGORITHM_SHA256 {
            return Err(CaptchaError::UnsupportedAlgorithm {
                algorithm: payload.algorithm,
                expected: ALTCHA_ALGORITHM_SHA256,
            });
        }

        let now_secs = Utc::now().timestamp();
        let expires_ts = parse_salt_expires(&payload.salt)?;
        if now_secs > expires_ts {
            return Err(CaptchaError::Expired);
        }
        if expires_ts > now_secs.saturating_add(MAX_FUTURE_EXPIRES_SECONDS) {
            return Err(CaptchaError::MalformedPayload {
                reason: "expiration timestamp exceeds allowed window",
            });
        }

        let challenge_hex = normalize_hex_32(&payload.challenge, "challenge")?;
        let signature_bytes = decode_hex_32(&payload.signature, "signature")?;
        let ip_tag = self.compute_ip_tag(&normalized_ip);

        // Constant-time HMAC verification via hmac::Mac::verify_slice.
        let mut mac = self.new_hmac();
        mac.update(signature_input(&challenge_hex, &ip_tag, expires_ts).as_bytes());
        mac.verify_slice(&signature_bytes)
            .map_err(|_| CaptchaError::InvalidSignature)?;

        // Constant-time SHA-256 verification on decoded 32-byte digests.
        let expected_digest = compute_challenge_bytes(&payload.salt, payload.number);
        let claimed_digest = decode_hex_32(&challenge_hex, "challenge")?;
        if !bool::from(expected_digest.ct_eq(&claimed_digest)) {
            return Err(CaptchaError::InvalidSolution);
        }

        // Single synchronous lock critical section (no .await inside).
        let replay_key = (challenge_hex, ip_tag);
        let consumed = {
            let mut cache = self.replay_cache.lock().unwrap_or_else(|e| e.into_inner());
            cache.consume(replay_key, expires_ts, now_secs, self.max_replay_entries)
        };
        if !consumed {
            return Err(CaptchaError::AlreadyUsed);
        }

        Ok(())
    }

    fn new_hmac(&self) -> HmacSha256 {
        #[allow(
            clippy::expect_used,
            reason = "HMAC-SHA256 accepts keys of any length; 32-byte key is infallible"
        )]
        HmacSha256::new_from_slice(&self.hmac_key).expect("HMAC-SHA256 accepts 32-byte key")
    }

    fn compute_ip_tag(&self, normalized_ip: &str) -> String {
        let mut mac = self.new_hmac();
        mac.update(b"ip:");
        mac.update(normalized_ip.as_bytes());
        hex::encode(mac.finalize().into_bytes())
    }

    fn compute_signature_hex(&self, challenge_hex: &str, ip_tag: &str, expires_ts: i64) -> String {
        let mut mac = self.new_hmac();
        mac.update(signature_input(challenge_hex, ip_tag, expires_ts).as_bytes());
        hex::encode(mac.finalize().into_bytes())
    }
}

fn signature_input(challenge_hex: &str, ip_tag: &str, expires_ts: i64) -> String {
    format!("{challenge_hex}|{ip_tag}|{expires_ts}")
}

fn compute_challenge_bytes(salt: &str, number: u64) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(number.to_string().as_bytes());
    hasher.finalize().into()
}

fn compute_challenge_hex(salt: &str, number: u64) -> String {
    hex::encode(compute_challenge_bytes(salt, number))
}

fn decode_base64_payload(raw: &str) -> Result<Vec<u8>, CaptchaError> {
    base64::engine::general_purpose::STANDARD
        .decode(raw)
        .or_else(|_| base64::engine::general_purpose::STANDARD_NO_PAD.decode(raw))
        .map_err(|_| CaptchaError::MalformedPayload {
            reason: "invalid base64 encoding",
        })
}

fn parse_salt_expires(salt: &str) -> Result<i64, CaptchaError> {
    let (_, query) = salt
        .split_once('?')
        .ok_or(CaptchaError::MalformedPayload {
            reason: "salt missing expires parameter",
        })?;

    let mut found: Option<i64> = None;
    for pair in query.split('&') {
        if let Some(value) = pair.strip_prefix("expires=") {
            if found.is_some() {
                return Err(CaptchaError::MalformedPayload {
                    reason: "duplicate expires parameter in salt",
                });
            }
            let ts = value
                .parse::<i64>()
                .map_err(|_| CaptchaError::MalformedPayload {
                    reason: "invalid expires timestamp in salt",
                })?;
            if ts <= 0 {
                return Err(CaptchaError::MalformedPayload {
                    reason: "non-positive expires timestamp in salt",
                });
            }
            found = Some(ts);
        }
    }

    found.ok_or(CaptchaError::MalformedPayload {
        reason: "salt missing expires parameter",
    })
}

fn normalize_hex_32(input: &str, field: &'static str) -> Result<String, CaptchaError> {
    if input.len() != 64 || !input.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(CaptchaError::MalformedPayload {
            reason: if field == "challenge" {
                "challenge must be 64 hex characters"
            } else {
                "signature must be 64 hex characters"
            },
        });
    }
    Ok(input.to_ascii_lowercase())
}

fn decode_hex_32(input: &str, field: &'static str) -> Result<[u8; 32], CaptchaError> {
    let normalized = normalize_hex_32(input, field)?;
    let bytes = hex::decode(normalized).map_err(|_| CaptchaError::MalformedPayload {
        reason: "invalid hex encoding",
    })?;
    bytes
        .try_into()
        .map_err(|_| CaptchaError::MalformedPayload {
            reason: "expected 32-byte hex digest",
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use webcasa_config::AuthCaptchaDifficulty;

    fn solve_challenge(resp: &CaptchaChallengeResponse) -> String {
        let salt = resp.salt.as_deref().expect("salt");
        let target = resp.challenge.as_deref().expect("challenge");
        let maxnumber = resp.maxnumber.expect("maxnumber");
        let mut found = None;
        for n in 0..=maxnumber {
            if compute_challenge_hex(salt, n) == target {
                found = Some(n);
                break;
            }
        }
        let number = found.expect("solution must exist within maxnumber");
        let payload = AltchaPayload {
            algorithm: resp.algorithm.clone().expect("algorithm"),
            challenge: target.to_string(),
            number,
            salt: salt.to_string(),
            signature: resp.signature.clone().expect("signature"),
        };
        let json = serde_json::to_vec(&payload).expect("serialize payload");
        base64::engine::general_purpose::STANDARD.encode(json)
    }

    #[tokio::test]
    async fn valid_challenge_solves_and_verifies_once() {
        let svc = AuthCaptchaService::with_static_settings(AuthCaptchaSettings {
            enabled: true,
            mode: AuthCaptchaMode::Always,
            difficulty: AuthCaptchaDifficulty::Low,
            failure_threshold: 3,
        });

        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        assert!(challenge.required);
        let encoded = solve_challenge(&challenge);

        svc.verify_payload("203.0.113.10", Some(&encoded))
            .await
            .expect("first verify must succeed");

        // Replay must be rejected
        let err = svc
            .verify_payload("203.0.113.10", Some(&encoded))
            .await
            .expect_err("replay must fail");
        assert_eq!(err, CaptchaError::AlreadyUsed);
    }

    #[tokio::test]
    async fn payload_is_bound_to_client_ip() {
        let svc = AuthCaptchaService::with_static_settings(AuthCaptchaSettings {
            enabled: true,
            mode: AuthCaptchaMode::Always,
            difficulty: AuthCaptchaDifficulty::Low,
            failure_threshold: 3,
        });

        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        let encoded = solve_challenge(&challenge);

        let err = svc
            .verify_payload("198.51.100.22", Some(&encoded))
            .await
            .expect_err("different IP must be rejected");
        assert_eq!(err, CaptchaError::InvalidSignature);
    }

    #[tokio::test]
    async fn concurrent_replay_allows_exactly_one_request() {
        let svc = Arc::new(AuthCaptchaService::with_static_settings(
            AuthCaptchaSettings {
                enabled: true,
                mode: AuthCaptchaMode::Always,
                difficulty: AuthCaptchaDifficulty::Low,
                failure_threshold: 3,
            },
        ));

        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        let encoded = solve_challenge(&challenge);

        let (r1, r2) = tokio::join!(
            svc.verify_payload("203.0.113.10", Some(&encoded)),
            svc.verify_payload("203.0.113.10", Some(&encoded)),
        );

        let successes = [r1.is_ok(), r2.is_ok()].into_iter().filter(|ok| *ok).count();
        assert_eq!(successes, 1, "exactly one concurrent request may succeed");
        let err = r1.err().or_else(|| r2.err()).expect("one must fail");
        assert_eq!(err, CaptchaError::AlreadyUsed);
    }

    #[tokio::test]
    async fn rejects_tampered_number_signature_and_expired_challenge() {
        let svc = AuthCaptchaService::with_static_settings(AuthCaptchaSettings {
            enabled: true,
            mode: AuthCaptchaMode::Always,
            difficulty: AuthCaptchaDifficulty::Low,
            failure_threshold: 3,
        });

        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        let decoded: AltchaPayload = serde_json::from_slice(
            &base64::engine::general_purpose::STANDARD
                .decode(solve_challenge(&challenge))
                .expect("b64"),
        )
        .expect("json");

        // Wrong number
        let mut wrong_num = decoded.clone();
        wrong_num.number = wrong_num.number.wrapping_add(1);
        let raw_wrong_num = base64::engine::general_purpose::STANDARD
            .encode(serde_json::to_vec(&wrong_num).expect("json"));
        assert_eq!(
            svc.verify_payload("203.0.113.10", Some(&raw_wrong_num))
                .await
                .unwrap_err(),
            CaptchaError::InvalidSolution
        );

        // Wrong signature
        let mut wrong_sig = decoded.clone();
        wrong_sig.signature = "0".repeat(64);
        let raw_wrong_sig = base64::engine::general_purpose::STANDARD
            .encode(serde_json::to_vec(&wrong_sig).expect("json"));
        assert_eq!(
            svc.verify_payload("203.0.113.10", Some(&raw_wrong_sig))
                .await
                .unwrap_err(),
            CaptchaError::InvalidSignature
        );

        // Expired challenge
        let past_ts = Utc::now().timestamp() - 10;
        let expired_salt = format!("abcdef1234567890abcdef12?expires={past_ts}");
        let expired_challenge = compute_challenge_hex(&expired_salt, 42);
        let ip_tag = svc.compute_ip_tag("203.0.113.10");
        let expired_sig = svc.compute_signature_hex(&expired_challenge, &ip_tag, past_ts);
        let expired_payload = AltchaPayload {
            algorithm: ALTCHA_ALGORITHM_SHA256.to_string(),
            challenge: expired_challenge,
            number: 42,
            salt: expired_salt,
            signature: expired_sig,
        };
        let raw_expired = base64::engine::general_purpose::STANDARD
            .encode(serde_json::to_vec(&expired_payload).expect("json"));
        assert_eq!(
            svc.verify_payload("203.0.113.10", Some(&raw_expired))
                .await
                .unwrap_err(),
            CaptchaError::Expired
        );
    }

    #[tokio::test]
    async fn accepts_uppercase_hex_and_rejects_oversized_or_duplicate_expires() {
        let svc = AuthCaptchaService::with_static_settings(AuthCaptchaSettings {
            enabled: true,
            mode: AuthCaptchaMode::Always,
            difficulty: AuthCaptchaDifficulty::Low,
            failure_threshold: 3,
        });

        let oversized = "a".repeat(MAX_CAPTCHA_PAYLOAD_BYTES + 1);
        assert!(matches!(
            svc.verify_payload("203.0.113.10", Some(&oversized))
                .await
                .unwrap_err(),
            CaptchaError::PayloadTooLarge { .. }
        ));

        let dup_salt = format!(
            "abcdef1234567890abcdef12?expires={}&expires={}",
            Utc::now().timestamp() + 60,
            Utc::now().timestamp() + 60
        );
        let dup_payload = AltchaPayload {
            algorithm: ALTCHA_ALGORITHM_SHA256.to_string(),
            challenge: "a".repeat(64),
            number: 1,
            salt: dup_salt,
            signature: "b".repeat(64),
        };
        let raw_dup = base64::engine::general_purpose::STANDARD
            .encode(serde_json::to_vec(&dup_payload).expect("json"));
        assert!(matches!(
            svc.verify_payload("203.0.113.10", Some(&raw_dup))
                .await
                .unwrap_err(),
            CaptchaError::MalformedPayload { .. }
        ));

        // Uppercase hex is normalized and accepted
        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        let mut decoded: AltchaPayload = serde_json::from_slice(
            &base64::engine::general_purpose::STANDARD
                .decode(solve_challenge(&challenge))
                .expect("b64"),
        )
        .expect("json");
        decoded.challenge = decoded.challenge.to_ascii_uppercase();
        decoded.signature = decoded.signature.to_ascii_uppercase();
        let raw_upper = base64::engine::general_purpose::STANDARD
            .encode(serde_json::to_vec(&decoded).expect("json"));
        svc.verify_payload("203.0.113.10", Some(&raw_upper))
            .await
            .expect("uppercase hex should normalize and verify");
    }

    #[tokio::test]
    async fn after_failures_mode_triggers_at_threshold_and_fails_closed_at_capacity() {
        let mut svc = AuthCaptchaService::with_static_settings(AuthCaptchaSettings {
            enabled: true,
            mode: AuthCaptchaMode::AfterFailures,
            difficulty: AuthCaptchaDifficulty::Low,
            failure_threshold: 2,
        });
        svc.max_failure_entries = 2;

        // First two failures not yet reached before threshold
        assert!(!svc.issue_challenge("10.0.0.1").await.expect("issue").required);
        svc.record_auth_failure("10.0.0.1");
        assert!(!svc.issue_challenge("10.0.0.1").await.expect("issue").required);
        svc.record_auth_failure("10.0.0.1");
        assert!(svc.issue_challenge("10.0.0.1").await.expect("issue").required);

        // Fill table to cap (2 entries)
        svc.record_auth_failure("10.0.0.2");
        // Untracked IP must fail closed when table is saturated
        assert!(svc.issue_challenge("10.0.0.3").await.expect("issue").required);
        // Unknown IP always fails closed in AfterFailures mode
        assert!(svc.issue_challenge("unknown").await.expect("issue").required);
    }

    #[tokio::test]
    async fn disabled_mode_ignores_stale_or_missing_payload() {
        let svc = AuthCaptchaService::disabled_for_tests();
        let challenge = svc.issue_challenge("203.0.113.10").await.expect("issue");
        assert!(!challenge.required);
        svc.verify_payload("203.0.113.10", None)
            .await
            .expect("disabled allows missing payload");
        svc.verify_payload("203.0.113.10", Some("stale-garbage"))
            .await
            .expect("disabled ignores stale payload");
    }
}
