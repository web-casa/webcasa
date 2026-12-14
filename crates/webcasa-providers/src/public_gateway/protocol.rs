// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Protocol handlers and IP allowlist enforcement for the public database
//! TLS gateway (DBaaS Phase 1A).
//!
//! Security guarantees:
//! - **Fail-closed IP allowlist**: an empty CIDR list denies every peer.
//!   IPv4-mapped IPv6 addresses (`::ffff:a.b.c.d`) and CIDRs (`::ffff:a.b.c.0/120`)
//!   are canonicalized to IPv4 before matching; list size is capped at
//!   [`MAX_ALLOWED_CIDRS`].
//! - **Strict PostgreSQL STARTTLS**: shares a single bounded handshake deadline
//!   across pre-TLS negotiation and TLS upgrade, and responds immediately to
//!   cancellation. Only `SSLRequest` (and `GSSENCRequest`, refused with `'N'`)
//!   is accepted; plaintext `StartupMessage` is rejected immediately.
//! - **Strict Redis Implicit TLS**: TLS handshake begins on byte 0 under a
//!   bounded deadline and cancellation token.

use ipnet::{IpNet, Ipv4Net};
use std::io;
use std::net::IpAddr;
use std::sync::Arc;
use std::time::Duration;
use thiserror::Error;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::time::{timeout_at, Instant};
use tokio_rustls::server::TlsStream;
use tokio_rustls::TlsAcceptor;
use tokio_util::sync::CancellationToken;

/// PostgreSQL `SSLRequest` message: length = 8, code = 80877103 (0x04d2162f).
pub const PG_SSL_REQUEST_CODE: u32 = 80_877_103;
/// PostgreSQL `GSSENCRequest` message: length = 8, code = 80877104 (0x04d21630).
pub const PG_GSSENC_REQUEST_CODE: u32 = 80_877_104;
/// Maximum negotiation rounds before TLS upgrade (e.g. GSSENC -> SSLRequest).
const MAX_PG_PRE_TLS_ROUNDS: usize = 2;
/// Hard combined deadline for pre-TLS negotiation + TLS handshake.
pub const HANDSHAKE_TIMEOUT: Duration = Duration::from_secs(5);
/// Maximum CIDR entries permitted per service allowlist (bounds accept CPU).
pub const MAX_ALLOWED_CIDRS: usize = 256;

#[derive(Debug, Error)]
pub enum ProtocolError {
    #[error("Invalid CIDR entry '{entry}': {reason}")]
    InvalidCidr { entry: String, reason: String },
    #[error("Too many CIDR entries ({count}); maximum allowed is {max}")]
    TooManyCidrs { count: usize, max: usize },
    #[error("Public endpoint requires at least one allowed CIDR entry")]
    EmptyAllowlist,
    #[error("Client handshake timed out after {secs}s")]
    HandshakeTimeout { secs: u64 },
    #[error("Connection cancelled while handshaking")]
    Cancelled,
    #[error("Plaintext PostgreSQL connection refused; TLS (sslmode=require or verify-full) is mandatory")]
    PlaintextRefused,
    #[error("Malformed PostgreSQL startup header (length={length}, code={code:#x})")]
    MalformedPgStartup { length: u32, code: u32 },
    #[error("TLS handshake failed: {source}")]
    TlsHandshake {
        #[source]
        source: io::Error,
    },
    #[error("I/O error during protocol negotiation: {source}")]
    Io {
        #[source]
        source: io::Error,
    },
}

/// Validated, normalized IPv4/IPv6 CIDR allowlist.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct IpAllowlist {
    nets: Vec<IpNet>,
}

impl IpAllowlist {
    /// Parse and normalize a list of CIDR strings (or bare IP addresses, which
    /// become `/32` or `/128`). Canonicalizes IPv4-mapped IPv6 CIDRs
    /// (`::ffff:0:0/96` with prefix >= 96) to IPv4 CIDRs and enforces
    /// [`MAX_ALLOWED_CIDRS`].
    pub fn parse(entries: &[String]) -> Result<Self, ProtocolError> {
        let non_empty_count = entries.iter().filter(|s| !s.trim().is_empty()).count();
        if non_empty_count > MAX_ALLOWED_CIDRS {
            return Err(ProtocolError::TooManyCidrs {
                count: non_empty_count,
                max: MAX_ALLOWED_CIDRS,
            });
        }
        let mut nets = Vec::with_capacity(non_empty_count);
        for raw in entries {
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                continue;
            }
            let net = if let Ok(parsed) = trimmed.parse::<IpNet>() {
                canonicalize_net(parsed.trunc())
            } else if let Ok(ip) = trimmed.parse::<IpAddr>() {
                IpNet::from(canonicalize_ip(ip))
            } else {
                return Err(ProtocolError::InvalidCidr {
                    entry: trimmed.to_string(),
                    reason: "expected valid IPv4/IPv6 CIDR (e.g. 203.0.113.10/32)".to_string(),
                });
            };
            if !nets.contains(&net) {
                nets.push(net);
            }
        }
        Ok(Self { nets })
    }

    pub fn is_empty(&self) -> bool {
        self.nets.is_empty()
    }

    /// Returns `true` if `peer` is allowed. An empty allowlist always fails closed.
    pub fn allows(&self, peer: IpAddr) -> bool {
        if self.nets.is_empty() {
            return false;
        }
        let ip = canonicalize_ip(peer);
        self.nets.iter().any(|net| net.contains(&ip))
    }

    /// Returns normalized canonical CIDR strings for persistence.
    pub fn to_strings(&self) -> Vec<String> {
        self.nets.iter().map(ToString::to_string).collect()
    }

    /// True if IPv4 wildcard (`0.0.0.0/0`) is present.
    pub fn allows_all_ipv4(&self) -> bool {
        self.nets
            .iter()
            .any(|n| matches!(n, IpNet::V4(v4) if v4.prefix_len() == 0))
    }

    /// True if IPv6 wildcard (`::/0`) is present.
    pub fn allows_all_ipv6(&self) -> bool {
        self.nets
            .iter()
            .any(|n| matches!(n, IpNet::V6(v6) if v6.prefix_len() == 0))
    }

    /// True if `self` admits any address that `previous` did not (used for
    /// privilege checks when widening public exposure).
    pub fn is_wider_than(&self, previous: &Self) -> bool {
        self.nets.iter().any(|next_net| {
            !previous
                .nets
                .iter()
                .any(|prev_net| prev_net.contains(next_net))
        })
    }
}

/// Convert IPv4-mapped IPv6 (`::ffff:192.0.2.1`) to plain IPv4 so CIDR checks
/// behave consistently on dual-stack sockets.
pub fn canonicalize_ip(ip: IpAddr) -> IpAddr {
    match ip {
        IpAddr::V6(v6) => v6
            .to_ipv4_mapped()
            .map(IpAddr::V4)
            .unwrap_or(IpAddr::V6(v6)),
        IpAddr::V4(v4) => IpAddr::V4(v4),
    }
}

/// Convert IPv4-mapped IPv6 CIDRs (`::ffff:a.b.c.d/96..=128`) into plain IPv4
/// CIDRs so `allows()` matches consistently after peer IP canonicalization.
fn canonicalize_net(net: IpNet) -> IpNet {
    match net {
        IpNet::V6(v6) if v6.prefix_len() >= 96 => {
            if let Some(v4_addr) = v6.network().to_ipv4_mapped() {
                let v4_prefix = v6.prefix_len() - 96;
                if let Ok(v4_net) = Ipv4Net::new(v4_addr, v4_prefix) {
                    return IpNet::V4(v4_net.trunc());
                }
            }
            IpNet::V6(v6)
        }
        other => other,
    }
}

/// Upgrade an incoming PostgreSQL TCP connection using mandatory STARTTLS,
/// sharing one combined deadline across pre-TLS negotiation and TLS handshake.
pub async fn accept_postgres_starttls<S>(
    mut stream: S,
    acceptor: Arc<TlsAcceptor>,
    cancel: &CancellationToken,
) -> Result<TlsStream<S>, ProtocolError>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let deadline = Instant::now() + HANDSHAKE_TIMEOUT;

    let negotiated = tokio::select! {
        _ = cancel.cancelled() => return Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, async {
            for _ in 0..MAX_PG_PRE_TLS_ROUNDS {
                let mut header = [0u8; 8];
                stream
                    .read_exact(&mut header)
                    .await
                    .map_err(|source| ProtocolError::Io { source })?;

                let length = u32::from_be_bytes([header[0], header[1], header[2], header[3]]);
                let code = u32::from_be_bytes([header[4], header[5], header[6], header[7]]);

                if length == 8 && code == PG_SSL_REQUEST_CODE {
                    stream
                        .write_all(b"S")
                        .await
                        .map_err(|source| ProtocolError::Io { source })?;
                    stream
                        .flush()
                        .await
                        .map_err(|source| ProtocolError::Io { source })?;
                    return Ok(stream);
                }

                if length == 8 && code == PG_GSSENC_REQUEST_CODE {
                    stream
                        .write_all(b"N")
                        .await
                        .map_err(|source| ProtocolError::Io { source })?;
                    stream
                        .flush()
                        .await
                        .map_err(|source| ProtocolError::Io { source })?;
                    continue;
                }

                if code == 0x0003_0000 {
                    return Err(ProtocolError::PlaintextRefused);
                }
                return Err(ProtocolError::MalformedPgStartup { length, code });
            }
            Err(ProtocolError::PlaintextRefused)
        }) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })??
        }
    };

    tokio::select! {
        _ = cancel.cancelled() => Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, acceptor.accept(negotiated)) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })?
            .map_err(|source| ProtocolError::TlsHandshake { source })
        }
    }
}

/// Upgrade an incoming Redis TCP connection using mandatory Implicit TLS.
pub async fn accept_implicit_tls<S>(
    stream: S,
    acceptor: Arc<TlsAcceptor>,
    cancel: &CancellationToken,
) -> Result<TlsStream<S>, ProtocolError>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let deadline = Instant::now() + HANDSHAKE_TIMEOUT;
    tokio::select! {
        _ = cancel.cancelled() => Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, acceptor.accept(stream)) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })?
            .map_err(|source| ProtocolError::TlsHandshake { source })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::{Ipv4Addr, Ipv6Addr};
    use tokio::io::{duplex, AsyncReadExt, AsyncWriteExt};

    #[test]
    fn allowlist_fails_closed_when_empty_and_normalizes_ipv4_mapped_ipv6_cidrs() {
        let empty = IpAllowlist::parse(&[]).expect("parse empty");
        assert!(empty.is_empty());
        assert!(!empty.allows(IpAddr::V4(Ipv4Addr::new(203, 0, 113, 5))));

        let list = IpAllowlist::parse(&[
            "203.0.113.10".to_string(),
            "::ffff:198.51.100.0/120".to_string(),
            "2001:db8::/32".to_string(),
        ])
        .expect("parse valid cidrs");

        assert!(list.allows(IpAddr::V4(Ipv4Addr::new(203, 0, 113, 10))));
        // Both plain IPv4 and IPv4-mapped IPv6 match the normalized ::ffff:/120 rule
        assert!(list.allows(IpAddr::V4(Ipv4Addr::new(198, 51, 100, 42))));
        let mapped = Ipv4Addr::new(198, 51, 100, 42).to_ipv6_mapped();
        assert!(list.allows(IpAddr::V6(mapped)));
        assert!(list.allows(IpAddr::V6("2001:db8::1".parse::<Ipv6Addr>().unwrap())));
        assert!(!list.allows(IpAddr::V4(Ipv4Addr::new(192, 0, 2, 1))));
    }

    #[test]
    fn allowlist_rejects_excessive_entries() {
        let too_many: Vec<String> = (0..=MAX_ALLOWED_CIDRS)
            .map(|i| format!("10.0.{}.{}/32", (i / 256) % 256, i % 256))
            .collect();
        let err = IpAllowlist::parse(&too_many).unwrap_err();
        assert!(matches!(err, ProtocolError::TooManyCidrs { .. }));
    }

    #[test]
    fn wildcard_ipv4_does_not_imply_ipv6_and_widening_is_detected() {
        let v4_all = IpAllowlist::parse(&["0.0.0.0/0".to_string()]).unwrap();
        assert!(v4_all.allows_all_ipv4());
        assert!(!v4_all.allows_all_ipv6());
        assert!(!v4_all.allows(IpAddr::V6("2001:db8::1".parse().unwrap())));

        let single = IpAllowlist::parse(&["203.0.113.10/32".to_string()]).unwrap();
        assert!(v4_all.is_wider_than(&single));
        assert!(!single.is_wider_than(&v4_all));
    }

    #[tokio::test]
    async fn postgres_starttls_rejects_plaintext_startup_message() {
        let (mut client, server) = duplex(1024);
        let dummy_acceptor = dummy_tls_acceptor();
        let cancel = CancellationToken::new();

        client.write_all(&16u32.to_be_bytes()).await.unwrap();
        client
            .write_all(&0x0003_0000u32.to_be_bytes())
            .await
            .unwrap();
        client.flush().await.unwrap();

        let err = accept_postgres_starttls(server, dummy_acceptor, &cancel)
            .await
            .unwrap_err();
        assert!(matches!(err, ProtocolError::PlaintextRefused));
    }

    #[tokio::test]
    async fn postgres_starttls_declines_gssenc_then_replies_s_to_ssl_request() {
        let (mut client, server) = duplex(1024);
        let dummy_acceptor = dummy_tls_acceptor();
        let cancel = CancellationToken::new();

        let server_task = tokio::spawn(async move {
            accept_postgres_starttls(server, dummy_acceptor, &cancel).await
        });

        client.write_all(&8u32.to_be_bytes()).await.unwrap();
        client
            .write_all(&PG_GSSENC_REQUEST_CODE.to_be_bytes())
            .await
            .unwrap();
        let mut resp = [0u8; 1];
        client.read_exact(&mut resp).await.unwrap();
        assert_eq!(&resp, b"N");

        client.write_all(&8u32.to_be_bytes()).await.unwrap();
        client
            .write_all(&PG_SSL_REQUEST_CODE.to_be_bytes())
            .await
            .unwrap();
        client.read_exact(&mut resp).await.unwrap();
        assert_eq!(&resp, b"S");

        drop(client);
        let err = server_task.await.unwrap().unwrap_err();
        assert!(matches!(err, ProtocolError::TlsHandshake { .. }));
    }

    fn dummy_tls_acceptor() -> Arc<TlsAcceptor> {
        let cert = rcgen::generate_simple_self_signed(vec!["localhost".to_string()]).unwrap();
        let cert_der = rustls::pki_types::CertificateDer::from(cert.cert.der().to_vec());
        let key_der = rustls::pki_types::PrivateKeyDer::Pkcs8(
            rustls::pki_types::PrivatePkcs8KeyDer::from(cert.signing_key.serialize_der()),
        );
        let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
        let cfg = rustls::ServerConfig::builder_with_provider(provider)
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_no_client_auth()
            .with_single_cert(vec![cert_der], key_der)
            .unwrap();
        Arc::new(TlsAcceptor::from(Arc::new(cfg)))
    }
}
