// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Bounded, loopback-only TLS 1.3 hybrid PQC handshake probe.
//!
//! Uses the exact same statically linked OpenSSL library as Pingora
//! (`pingora_openssl`) to perform a real TLS 1.3 ClientHello against this
//! instance's own local HTTPS listener and reads the negotiated key-exchange
//! group via OpenSSL's `SSL_CTRL_GET_NEGOTIATED_GROUP` + `SSL_group_to_name`.

use chrono::Utc;
use pingora_openssl::ssl::{SslConnector, SslMethod, SslRef, SslVerifyMode, SslVersion};
use std::ffi::CStr;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, TcpStream};
use std::os::raw::{c_char, c_int};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Semaphore;
use webcasa_core::tls::{
    LocalTlsProbeOutcome, LocalTlsProbeStatus, LocalTlsProber, PqcNegotiationState,
};

/// OpenSSL `SSL_CTRL_GET_NEGOTIATED_GROUP` control command ID (OpenSSL 3.0+).
const SSL_CTRL_GET_NEGOTIATED_GROUP: c_int = 134;

/// Maximum concurrent loopback TLS probes permitted across the process.
const MAX_CONCURRENT_PROBES: usize = 4;

/// Hard deadline for a single loopback TLS probe (TCP connect + TLS handshake).
const PROBE_TIMEOUT: Duration = Duration::from_secs(5);

extern "C" {
    fn SSL_group_to_name(s: *mut pingora_openssl::ssl_sys::SSL, id: c_int) -> *const c_char;
}

/// Normalize a listener bind address (such as `0.0.0.0:8443` or `[::]:8443`)
/// into a safe loopback connect target (`127.0.0.1:8443` or `[::1]:8443`).
/// Non-loopback concrete IPs are rejected so the prober strictly honors its
/// loopback-only contract.
pub fn normalize_loopback_target(listen_addr: &str) -> Option<SocketAddr> {
    let parsed: SocketAddr = listen_addr.parse().ok()?;
    let ip = match parsed.ip() {
        IpAddr::V4(v4) if v4.is_unspecified() => IpAddr::V4(Ipv4Addr::LOCALHOST),
        IpAddr::V6(v6) if v6.is_unspecified() => IpAddr::V6(Ipv6Addr::LOCALHOST),
        other if other.is_loopback() => other,
        _ => return None,
    };
    Some(SocketAddr::new(ip, parsed.port()))
}

/// Classify a negotiated TLS key-exchange group string into three states.
/// Never turns an unknown/missing group into `ClassicalOnly`.
pub fn classify_negotiated_group(group: Option<&str>) -> PqcNegotiationState {
    let Some(name) = group.map(str::trim).filter(|s| !s.is_empty()) else {
        return PqcNegotiationState::Unknown;
    };
    let lower = name.to_ascii_lowercase();
    if lower.contains("mlkem") || lower.contains("kyber") {
        PqcNegotiationState::HybridPqc
    } else {
        PqcNegotiationState::ClassicalOnly
    }
}

/// Read the negotiated TLS key-exchange group from a completed OpenSSL handshake.
fn read_negotiated_group(ssl: &SslRef) -> Option<String> {
    let (_, version_num) = crate::server::linked_openssl_version();
    if version_num < 0x3000_0000 {
        return None;
    }
    // `SslRef` is a `foreign_types` transparent wrapper around `ssl_sys::SSL`,
    // so casting `&SslRef` yields the underlying live `SSL*` pointer.
    let ssl_ptr = std::ptr::from_ref(ssl)
        .cast::<pingora_openssl::ssl_sys::SSL>()
        .cast_mut();
    // SAFETY: `ssl_ptr` is a valid live `SSL*` borrowed from `SslRef`;
    // `SSL_CTRL_GET_NEGOTIATED_GROUP` returns the negotiated group NID (> 0)
    // or 0 if unavailable, and `SSL_group_to_name` returns a static NUL-terminated
    // string or NULL.
    unsafe {
        let group_id = pingora_openssl::ssl_sys::SSL_ctrl(
            ssl_ptr,
            SSL_CTRL_GET_NEGOTIATED_GROUP,
            0,
            std::ptr::null_mut(),
        ) as c_int;
        if group_id <= 0 {
            return None;
        }
        let name_ptr = SSL_group_to_name(ssl_ptr, group_id);
        if name_ptr.is_null() {
            return None;
        }
        CStr::from_ptr(name_ptr)
            .to_str()
            .ok()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    }
}

/// Local loopback TLS 1.3 PQC prober bound to this instance's trusted TLS listener.
pub struct OpenSslLocalTlsProber {
    target: Option<SocketAddr>,
    is_split_topology: bool,
    semaphore: Arc<Semaphore>,
}

impl OpenSslLocalTlsProber {
    /// Construct a prober for a single-process instance with an optional local TLS listener.
    pub fn for_local_listener(tls_address: Option<&str>) -> Self {
        let target = tls_address.and_then(normalize_loopback_target);
        Self {
            target,
            is_split_topology: false,
            semaphore: Arc::new(Semaphore::new(MAX_CONCURRENT_PROBES)),
        }
    }

    /// Construct a prober for split-process console mode where the proxy runs separately.
    pub fn for_split_topology() -> Self {
        Self {
            target: None,
            is_split_topology: true,
            semaphore: Arc::new(Semaphore::new(MAX_CONCURRENT_PROBES)),
        }
    }

    /// Construct a prober directly targeting a known loopback `SocketAddr` (for tests).
    #[cfg(test)]
    pub(crate) fn for_test_addr(target: SocketAddr) -> Self {
        Self {
            target: Some(target),
            is_split_topology: false,
            semaphore: Arc::new(Semaphore::new(MAX_CONCURRENT_PROBES)),
        }
    }
}

#[async_trait::async_trait]
impl LocalTlsProber for OpenSslLocalTlsProber {
    async fn probe_domain(&self, domain: &str) -> LocalTlsProbeOutcome {
        let now = Utc::now();
        if self.is_split_topology {
            return LocalTlsProbeOutcome {
                domain: domain.to_string(),
                status: LocalTlsProbeStatus::UnsupportedTopology,
                pqc_status: PqcNegotiationState::Unknown,
                protocol: None,
                cipher: None,
                negotiated_group: None,
                peer_trust_verified: false,
                detail: Some(
                    "Console is running in split-process mode; loopback proxy probe is unavailable"
                        .to_string(),
                ),
                probed_at: now,
            };
        }

        let Some(target) = self.target else {
            return LocalTlsProbeOutcome {
                domain: domain.to_string(),
                status: LocalTlsProbeStatus::ListenerDisabled,
                pqc_status: PqcNegotiationState::Unknown,
                protocol: None,
                cipher: None,
                negotiated_group: None,
                peer_trust_verified: false,
                detail: Some("HTTPS/TLS listener is not enabled on this instance".to_string()),
                probed_at: now,
            };
        };

        let Ok(permit) = self.semaphore.clone().try_acquire_owned() else {
            return LocalTlsProbeOutcome {
                domain: domain.to_string(),
                status: LocalTlsProbeStatus::RateLimited,
                pqc_status: PqcNegotiationState::Unknown,
                protocol: None,
                cipher: None,
                negotiated_group: None,
                peer_trust_verified: false,
                detail: Some("Too many concurrent TLS probes in progress; retry shortly".to_string()),
                probed_at: now,
            };
        };

        let domain_owned = domain.to_string();
        // Move `permit` into the blocking task so that timeouts or client
        // disconnects cannot release concurrency slots while the blocking
        // socket/handshake thread is still unwinding.
        let join = tokio::task::spawn_blocking(move || {
            let _permit = permit;
            probe_blocking(target, &domain_owned)
        });
        match tokio::time::timeout(PROBE_TIMEOUT, join).await {
            Ok(Ok(outcome)) => outcome,
            Ok(Err(e)) => LocalTlsProbeOutcome {
                domain: domain.to_string(),
                status: LocalTlsProbeStatus::HandshakeFailed,
                pqc_status: PqcNegotiationState::Unknown,
                protocol: None,
                cipher: None,
                negotiated_group: None,
                peer_trust_verified: false,
                detail: Some(format!("Probe worker failed: {}", e)),
                probed_at: Utc::now(),
            },
            Err(_) => LocalTlsProbeOutcome {
                domain: domain.to_string(),
                status: LocalTlsProbeStatus::Timeout,
                pqc_status: PqcNegotiationState::Unknown,
                protocol: None,
                cipher: None,
                negotiated_group: None,
                peer_trust_verified: false,
                detail: Some(format!(
                    "Loopback TLS probe timed out after {}s",
                    PROBE_TIMEOUT.as_secs()
                )),
                probed_at: Utc::now(),
            },
        }
    }
}

fn probe_blocking(target: SocketAddr, domain: &str) -> LocalTlsProbeOutcome {
    let now = Utc::now();
    let fail = |detail: String| LocalTlsProbeOutcome {
        domain: domain.to_string(),
        status: LocalTlsProbeStatus::HandshakeFailed,
        pqc_status: PqcNegotiationState::Unknown,
        protocol: None,
        cipher: None,
        negotiated_group: None,
        peer_trust_verified: false,
        detail: Some(detail),
        probed_at: now,
    };

    let mut builder = match SslConnector::builder(SslMethod::tls_client()) {
        Ok(b) => b,
        Err(e) => return fail(format!("Failed to initialize OpenSSL client: {}", e)),
    };
    builder.set_verify(SslVerifyMode::NONE);
    let _ = builder.set_min_proto_version(Some(SslVersion::TLS1_2));

    let (_, openssl_num) = crate::server::linked_openssl_version();
    let offered_groups = if openssl_num >= 0x3050_0000 {
        webcasa_config::TlsPqcPolicy::PqcPreferred.openssl_groups_list()
    } else {
        webcasa_config::TlsPqcPolicy::ClassicalOnly.openssl_groups_list()
    };
    if let Err(e) = builder.set_groups_list(offered_groups) {
        return fail(format!(
            "Failed to configure probe key-exchange groups '{}': {}",
            offered_groups, e
        ));
    }

    let connector = builder.build();
    let stream = match TcpStream::connect_timeout(&target, PROBE_TIMEOUT) {
        Ok(s) => s,
        Err(e) => return fail(format!("Failed to connect to local TLS listener: {}", e)),
    };
    let _ = stream.set_read_timeout(Some(PROBE_TIMEOUT));
    let _ = stream.set_write_timeout(Some(PROBE_TIMEOUT));

    let mut cfg = match connector.configure() {
        Ok(c) => c,
        Err(e) => return fail(format!("Failed to configure TLS connection: {}", e)),
    };
    cfg.set_verify_hostname(false);

    let tls_stream = match cfg.connect(domain, stream) {
        Ok(s) => s,
        Err(e) => return fail(format!("TLS handshake failed: {}", e)),
    };

    let ssl = tls_stream.ssl();
    let protocol = Some(ssl.version_str().to_string());
    let cipher = ssl.current_cipher().map(|c| c.name().to_string());
    let negotiated_group = read_negotiated_group(ssl);
    let pqc_status = classify_negotiated_group(negotiated_group.as_deref());

    LocalTlsProbeOutcome {
        domain: domain.to_string(),
        status: LocalTlsProbeStatus::Ok,
        pqc_status,
        protocol,
        cipher,
        negotiated_group,
        peer_trust_verified: false,
        detail: None,
        probed_at: Utc::now(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use pingora_openssl::pkey::PKey;
    use pingora_openssl::ssl::{SslAcceptor, SslMethod};
    use pingora_openssl::x509::X509;
    use std::net::TcpListener;

    fn spawn_test_tls_server(groups: &str) -> (SocketAddr, std::thread::JoinHandle<()>) {
        let rcgen::CertifiedKey { cert, signing_key } =
            rcgen::generate_simple_self_signed(vec!["probe.example.test".to_string()]).unwrap();
        let pkey = PKey::private_key_from_pem(signing_key.serialize_pem().as_bytes()).unwrap();
        let cert = X509::from_pem(cert.pem().as_bytes()).unwrap();

        let mut acceptor = SslAcceptor::mozilla_modern_v5(SslMethod::tls_server()).unwrap();
        acceptor.set_private_key(&pkey).unwrap();
        acceptor.set_certificate(&cert).unwrap();
        acceptor.set_groups_list(groups).unwrap();
        let acceptor = acceptor.build();

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = std::thread::spawn(move || {
            if let Ok((stream, _)) = listener.accept() {
                let _ = acceptor.accept(stream);
            }
        });
        (addr, handle)
    }

    #[test]
    fn classify_negotiated_group_uses_three_states() {
        assert_eq!(
            classify_negotiated_group(Some("X25519MLKEM768")),
            PqcNegotiationState::HybridPqc
        );
        assert_eq!(
            classify_negotiated_group(Some("SecP256r1MLKEM768")),
            PqcNegotiationState::HybridPqc
        );
        assert_eq!(
            classify_negotiated_group(Some("X25519")),
            PqcNegotiationState::ClassicalOnly
        );
        assert_eq!(classify_negotiated_group(None), PqcNegotiationState::Unknown);
        assert_eq!(
            classify_negotiated_group(Some("")),
            PqcNegotiationState::Unknown
        );
    }

    #[test]
    fn normalize_loopback_maps_wildcard_binds() {
        assert_eq!(
            normalize_loopback_target("0.0.0.0:8443"),
            Some("127.0.0.1:8443".parse().unwrap())
        );
        assert_eq!(
            normalize_loopback_target("[::]:8443"),
            Some("[::1]:8443".parse().unwrap())
        );
        assert_eq!(normalize_loopback_target("not-an-addr"), None);
    }

    #[tokio::test]
    async fn loopback_probe_detects_hybrid_pqc_and_classical_negotiation() {
        let (_, openssl_num) = crate::server::linked_openssl_version();

        // Classical-only server
        let (classical_addr, classical_handle) = spawn_test_tls_server("X25519:P-256");
        let classical_prober = OpenSslLocalTlsProber::for_test_addr(classical_addr);
        let classical_outcome = classical_prober.probe_domain("probe.example.test").await;
        let _ = classical_handle.join();
        assert_eq!(classical_outcome.status, LocalTlsProbeStatus::Ok);
        assert_eq!(classical_outcome.protocol.as_deref(), Some("TLSv1.3"));
        assert!(!classical_outcome.peer_trust_verified);
        assert_eq!(classical_outcome.pqc_status, PqcNegotiationState::ClassicalOnly);

        // Hybrid PQC server (requires OpenSSL >= 3.5.0, e.g. statically linked OpenSSL 4.1.1)
        if openssl_num >= 0x3050_0000 {
            let (pqc_addr, pqc_handle) = spawn_test_tls_server("X25519MLKEM768:X25519");
            let pqc_prober = OpenSslLocalTlsProber::for_test_addr(pqc_addr);
            let pqc_outcome = pqc_prober.probe_domain("probe.example.test").await;
            let _ = pqc_handle.join();
            assert_eq!(pqc_outcome.status, LocalTlsProbeStatus::Ok);
            assert_eq!(pqc_outcome.protocol.as_deref(), Some("TLSv1.3"));
            assert_eq!(
                pqc_outcome.negotiated_group.as_deref(),
                Some("X25519MLKEM768")
            );
            assert_eq!(pqc_outcome.pqc_status, PqcNegotiationState::HybridPqc);
        }
    }

    #[tokio::test]
    async fn split_and_disabled_topologies_return_typed_statuses() {
        let split = OpenSslLocalTlsProber::for_split_topology();
        let outcome = split.probe_domain("example.test").await;
        assert_eq!(outcome.status, LocalTlsProbeStatus::UnsupportedTopology);
        assert_eq!(outcome.pqc_status, PqcNegotiationState::Unknown);

        let disabled = OpenSslLocalTlsProber::for_local_listener(None);
        let outcome = disabled.probe_domain("example.test").await;
        assert_eq!(outcome.status, LocalTlsProbeStatus::ListenerDisabled);
        assert_eq!(outcome.pqc_status, PqcNegotiationState::Unknown);
    }
}
