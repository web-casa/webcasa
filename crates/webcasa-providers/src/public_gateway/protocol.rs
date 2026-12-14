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
use tokio_rustls::client::TlsStream as ClientTlsStream;
use tokio_rustls::server::TlsStream;
use tokio_rustls::{TlsAcceptor, TlsConnector};
use tokio_util::sync::CancellationToken;

/// PostgreSQL `SSLRequest` message: length = 8, code = 80877103 (0x04d2162f).
pub const PG_SSL_REQUEST_CODE: u32 = 80_877_103;
/// PostgreSQL `GSSENCRequest` message: length = 8, code = 80877104 (0x04d21630).
pub const PG_GSSENC_REQUEST_CODE: u32 = 80_877_104;
/// Maximum negotiation rounds before TLS upgrade (e.g. GSSENC -> SSLRequest).
const MAX_PG_PRE_TLS_ROUNDS: usize = 2;
/// Maximum size of a PostgreSQL `StartupMessage` inspected on pooled endpoints.
const MAX_PG_STARTUP_BYTES: usize = 64 * 1024;
/// MySQL/MariaDB capability flag indicating SSL/TLS support (`CLIENT_SSL`).
pub const MYSQL_CLIENT_SSL: u32 = 0x0000_0800;
/// Maximum size of a MySQL/MariaDB Initial Handshake packet.
const MAX_MYSQL_HANDSHAKE_BYTES: usize = 16 * 1024;
/// Exact payload length of a MySQL/MariaDB 4.1 `SSLRequest` packet.
const MYSQL_SSL_REQUEST_PAYLOAD_LEN: usize = 32;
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
    #[error("Plaintext database connection refused; TLS is mandatory on public endpoints")]
    PlaintextRefused,
    #[error("Public access to pooler admin database or admin user is forbidden")]
    PoolerAdminForbidden,
    #[error("Upstream MariaDB server did not advertise TLS support (CLIENT_SSL)")]
    UpstreamTlsUnavailable,
    #[error("Malformed PostgreSQL startup header (length={length}, code={code:#x})")]
    MalformedPgStartup { length: u32, code: u32 },
    #[error("Malformed MySQL/MariaDB handshake packet: {reason}")]
    MalformedMysqlHandshake { reason: String },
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

/// Read the first PostgreSQL `StartupMessage` after TLS upgrade on a pooled
/// endpoint and reject any attempt to reach PgDog's built-in `admin` / `pgdog`
/// control database or internal admin user. Returns the raw startup bytes to
/// replay to PgDog when permitted.
pub async fn inspect_and_filter_pg_startup<S>(
    stream: &mut S,
    cancel: &CancellationToken,
) -> Result<Vec<u8>, ProtocolError>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let deadline = Instant::now() + HANDSHAKE_TIMEOUT;
    let raw = tokio::select! {
        _ = cancel.cancelled() => return Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, async {
            let mut len_buf = [0u8; 4];
            stream
                .read_exact(&mut len_buf)
                .await
                .map_err(|source| ProtocolError::Io { source })?;
            let length = u32::from_be_bytes(len_buf) as usize;
            if !(8..=MAX_PG_STARTUP_BYTES).contains(&length) {
                return Err(ProtocolError::MalformedPgStartup {
                    length: length as u32,
                    code: 0,
                });
            }
            let mut buf = vec![0u8; length];
            buf[..4].copy_from_slice(&len_buf);
            stream
                .read_exact(&mut buf[4..])
                .await
                .map_err(|source| ProtocolError::Io { source })?;
            Ok(buf)
        }) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })??
        }
    };

    let code = u32::from_be_bytes([raw[4], raw[5], raw[6], raw[7]]);
    const PG_CANCEL_REQUEST_CODE: u32 = 80_877_102;
    if code == PG_CANCEL_REQUEST_CODE {
        if raw.len() == 16 {
            return Ok(raw);
        }
        return Err(ProtocolError::MalformedPgStartup {
            length: raw.len() as u32,
            code,
        });
    }
    if code != 0x0003_0000 {
        return Err(ProtocolError::MalformedPgStartup {
            length: raw.len() as u32,
            code,
        });
    }

    match validate_pooler_startup_params(&raw[8..]) {
        Ok(()) => Ok(raw),
        Err(ProtocolError::PoolerAdminForbidden) => {
            let _ = write_pg_fatal_error(
                stream,
                "28000",
                "public access to pooler admin database is forbidden",
            )
            .await;
            Err(ProtocolError::PoolerAdminForbidden)
        }
        Err(other) => Err(other),
    }
}

/// Strictly parse PostgreSQL v3 `StartupMessage` key/value pairs:
/// - Must terminate with a final NUL (`\0`) and have no trailing bytes after the empty key.
/// - Rejects duplicate `database` or `user` keys to avoid parser differential bypasses.
/// - Rejects `database=admin`/`pgdog` and `user=admin`/`webcasa_internal_admin` (trimmed, case-insensitive).
fn validate_pooler_startup_params(params: &[u8]) -> Result<(), ProtocolError> {
    if !params.ends_with(&[0]) {
        return Err(ProtocolError::MalformedPgStartup {
            length: params.len() as u32,
            code: 0x0003_0000,
        });
    }
    let mut cursor = 0usize;
    let mut seen_database = false;
    let mut seen_user = false;

    while cursor < params.len() {
        let Some(k_rel) = params[cursor..].iter().position(|&b| b == 0) else {
            return Err(ProtocolError::MalformedPgStartup {
                length: params.len() as u32,
                code: 0x0003_0000,
            });
        };
        let key_bytes = &params[cursor..cursor + k_rel];
        cursor += k_rel + 1;

        if key_bytes.is_empty() {
            // Empty key marks the end of parameters; reject any trailing bytes.
            if cursor != params.len() {
                return Err(ProtocolError::MalformedPgStartup {
                    length: params.len() as u32,
                    code: 0x0003_0000,
                });
            }
            return Ok(());
        }

        let Some(v_rel) = params[cursor..].iter().position(|&b| b == 0) else {
            return Err(ProtocolError::MalformedPgStartup {
                length: params.len() as u32,
                code: 0x0003_0000,
            });
        };
        let val_bytes = &params[cursor..cursor + v_rel];
        cursor += v_rel + 1;

        let key = std::str::from_utf8(key_bytes).map_err(|_| ProtocolError::MalformedPgStartup {
            length: params.len() as u32,
            code: 0x0003_0000,
        })?;
        let val = std::str::from_utf8(val_bytes).map_err(|_| ProtocolError::MalformedPgStartup {
            length: params.len() as u32,
            code: 0x0003_0000,
        })?;
        let trimmed_val = val.trim();

        if key.eq_ignore_ascii_case("database") {
            if seen_database {
                return Err(ProtocolError::MalformedPgStartup {
                    length: params.len() as u32,
                    code: 0x0003_0000,
                });
            }
            seen_database = true;
            if trimmed_val.eq_ignore_ascii_case("admin")
                || trimmed_val.eq_ignore_ascii_case("pgdog")
            {
                return Err(ProtocolError::PoolerAdminForbidden);
            }
        }
        if key.eq_ignore_ascii_case("user") {
            if seen_user {
                return Err(ProtocolError::MalformedPgStartup {
                    length: params.len() as u32,
                    code: 0x0003_0000,
                });
            }
            seen_user = true;
            if trimmed_val.eq_ignore_ascii_case("admin")
                || trimmed_val.eq_ignore_ascii_case("webcasa_internal_admin")
            {
                return Err(ProtocolError::PoolerAdminForbidden);
            }
        }
    }

    // Reached end without terminating empty key NUL.
    Err(ProtocolError::MalformedPgStartup {
        length: params.len() as u32,
        code: 0x0003_0000,
    })
}

async fn write_pg_fatal_error<S: AsyncWrite + Unpin>(
    stream: &mut S,
    sqlstate: &str,
    message: &str,
) -> io::Result<()> {
    let mut payload = Vec::with_capacity(64 + message.len());
    payload.push(b'S');
    payload.extend_from_slice(b"FATAL\0");
    payload.push(b'C');
    payload.extend_from_slice(sqlstate.as_bytes());
    payload.push(0);
    payload.push(b'M');
    payload.extend_from_slice(message.as_bytes());
    payload.push(0);
    payload.push(0);

    let len = (payload.len() + 4) as u32;
    let mut frame = Vec::with_capacity(1 + 4 + payload.len());
    frame.push(b'E');
    frame.extend_from_slice(&len.to_be_bytes());
    frame.extend_from_slice(&payload);
    stream.write_all(&frame).await?;
    stream.flush().await
}

/// Read a single MySQL/MariaDB framed packet (3-byte LE length + 1-byte seq + payload).
async fn read_mysql_packet<S: AsyncRead + Unpin>(
    stream: &mut S,
    max_payload: usize,
) -> Result<(u8, Vec<u8>), ProtocolError> {
    let mut hdr = [0u8; 4];
    stream
        .read_exact(&mut hdr)
        .await
        .map_err(|source| ProtocolError::Io { source })?;
    let payload_len = (hdr[0] as usize) | ((hdr[1] as usize) << 8) | ((hdr[2] as usize) << 16);
    let seq = hdr[3];
    if payload_len == 0 || payload_len > max_payload {
        return Err(ProtocolError::MalformedMysqlHandshake {
            reason: format!("packet length {payload_len} out of bounds (1..={max_payload})"),
        });
    }
    let mut payload = vec![0u8; payload_len];
    stream
        .read_exact(&mut payload)
        .await
        .map_err(|source| ProtocolError::Io { source })?;
    Ok((seq, payload))
}

async fn write_mysql_packet<S: AsyncWrite + Unpin>(
    stream: &mut S,
    seq: u8,
    payload: &[u8],
) -> Result<(), ProtocolError> {
    let len = payload.len();
    let hdr = [
        (len & 0xff) as u8,
        ((len >> 8) & 0xff) as u8,
        ((len >> 16) & 0xff) as u8,
        seq,
    ];
    stream
        .write_all(&hdr)
        .await
        .map_err(|source| ProtocolError::Io { source })?;
    stream
        .write_all(payload)
        .await
        .map_err(|source| ProtocolError::Io { source })?;
    stream
        .flush()
        .await
        .map_err(|source| ProtocolError::Io { source })
}

/// Extract server capability flags (lower 16 bits) from a MySQL/MariaDB v10
/// Initial Handshake packet to verify `CLIENT_SSL` is advertised.
pub fn mysql_handshake_has_ssl(payload: &[u8]) -> Result<bool, ProtocolError> {
    if payload.first().copied() != Some(10) {
        return Err(ProtocolError::MalformedMysqlHandshake {
            reason: format!("unsupported protocol version {:?}", payload.first()),
        });
    }
    // Skip protocol version (1 byte) + NUL-terminated server version string.
    let nul_pos = payload[1..]
        .iter()
        .position(|&b| b == 0)
        .ok_or_else(|| ProtocolError::MalformedMysqlHandshake {
            reason: "unterminated server version string".to_string(),
        })?;
    // After NUL: connection_id (4) + auth_plugin_data_part_1 (8) + filler (1) + capability_flags_1 (2).
    let cap_offset = 1 + nul_pos + 1 + 4 + 8 + 1;
    if payload.len() < cap_offset + 2 {
        return Err(ProtocolError::MalformedMysqlHandshake {
            reason: "initial handshake truncated before capability flags".to_string(),
        });
    }
    let lower_caps = u16::from_le_bytes([payload[cap_offset], payload[cap_offset + 1]]) as u32;
    Ok((lower_caps & MYSQL_CLIENT_SSL) != 0)
}

async fn write_mysql_tls_required_err<S: AsyncWrite + Unpin>(stream: &mut S, seq: u8) {
    let mut payload = Vec::with_capacity(64);
    payload.push(0xff); // ERR_Packet header
    payload.extend_from_slice(&1045u16.to_le_bytes()); // ER_ACCESS_DENIED_ERROR
    payload.push(b'#');
    payload.extend_from_slice(b"28000");
    payload.extend_from_slice(b"TLS is mandatory for public MariaDB connections");
    let _ = write_mysql_packet(stream, seq, &payload).await;
}

/// Enforce mandatory MariaDB/MySQL STARTTLS end-to-end:
/// 1. Read upstream MariaDB Initial Handshake (`seq=0`) and verify `CLIENT_SSL`.
/// 2. Relay Initial Handshake to the public client.
/// 3. Require the client's `seq=1` packet to be a valid 32-byte `SSLRequest`
///    with `CLIENT_SSL` set; reject plaintext `HandshakeResponse41` immediately.
/// 4. Upgrade both client (gateway cert) and upstream (managed CA) to TLS so
///    MySQL packet sequence numbers stay natively aligned (`seq=2` onwards).
pub async fn accept_mariadb_starttls<C, U>(
    mut client: C,
    mut upstream: U,
    acceptor: Arc<TlsAcceptor>,
    upstream_connector: TlsConnector,
    upstream_server_name: rustls::pki_types::ServerName<'static>,
    cancel: &CancellationToken,
) -> Result<(TlsStream<C>, ClientTlsStream<U>), ProtocolError>
where
    C: AsyncRead + AsyncWrite + Unpin,
    U: AsyncRead + AsyncWrite + Unpin,
{
    let deadline = Instant::now() + HANDSHAKE_TIMEOUT;

    let (client_stream, upstream_stream) = tokio::select! {
        _ = cancel.cancelled() => return Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, async {
            let (seq, handshake) = read_mysql_packet(&mut upstream, MAX_MYSQL_HANDSHAKE_BYTES).await?;
            if seq != 0 {
                return Err(ProtocolError::MalformedMysqlHandshake {
                    reason: format!("expected initial handshake seq=0, got {seq}"),
                });
            }
            if !mysql_handshake_has_ssl(&handshake)? {
                return Err(ProtocolError::UpstreamTlsUnavailable);
            }

            write_mysql_packet(&mut client, 0, &handshake).await?;

            let (c_seq, ssl_req) = read_mysql_packet(&mut client, MAX_MYSQL_HANDSHAKE_BYTES).await?;
            if c_seq != 1 {
                return Err(ProtocolError::MalformedMysqlHandshake {
                    reason: format!("expected client SSLRequest seq=1, got {c_seq}"),
                });
            }
            if ssl_req.len() != MYSQL_SSL_REQUEST_PAYLOAD_LEN {
                write_mysql_tls_required_err(&mut client, 2).await;
                return Err(ProtocolError::PlaintextRefused);
            }
            let client_flags = u32::from_le_bytes([ssl_req[0], ssl_req[1], ssl_req[2], ssl_req[3]]);
            if (client_flags & MYSQL_CLIENT_SSL) == 0 {
                write_mysql_tls_required_err(&mut client, 2).await;
                return Err(ProtocolError::PlaintextRefused);
            }

            // Mirror SSLRequest to upstream MariaDB so both sides transition cleanly to TLS at seq=2.
            write_mysql_packet(&mut upstream, 1, &ssl_req).await?;
            Ok((client, upstream))
        }) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })??
        }
    };

    tokio::select! {
        _ = cancel.cancelled() => Err(ProtocolError::Cancelled),
        res = timeout_at(deadline, async {
            let (c_tls, u_tls) = tokio::try_join!(
                async {
                    acceptor
                        .accept(client_stream)
                        .await
                        .map_err(|source| ProtocolError::TlsHandshake { source })
                },
                async {
                    upstream_connector
                        .connect(upstream_server_name, upstream_stream)
                        .await
                        .map_err(|source| ProtocolError::TlsHandshake { source })
                }
            )?;
            Ok((c_tls, u_tls))
        }) => {
            res.map_err(|_| ProtocolError::HandshakeTimeout {
                secs: HANDSHAKE_TIMEOUT.as_secs(),
            })?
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

    #[tokio::test]
    async fn pg_pooler_startup_blocks_admin_database_and_allows_app_database() {
        let (mut client, mut server) = duplex(1024);
        let cancel = CancellationToken::new();

        let mut payload = Vec::new();
        payload.extend_from_slice(&0x0003_0000u32.to_be_bytes());
        payload.extend_from_slice(b"user\0wc_pub_1\0database\0admin\0\0");
        let len = (payload.len() + 4) as u32;
        client.write_all(&len.to_be_bytes()).await.unwrap();
        client.write_all(&payload).await.unwrap();
        client.flush().await.unwrap();

        let err = inspect_and_filter_pg_startup(&mut server, &cancel)
            .await
            .unwrap_err();
        assert!(matches!(err, ProtocolError::PoolerAdminForbidden));

        // Verify a valid PostgreSQL ErrorResponse ('E') was returned to client.
        let mut resp = [0u8; 64];
        let n = client.read(&mut resp).await.unwrap();
        assert!(n > 5);
        assert_eq!(resp[0], b'E');

        // Normal application database startup passes and preserves exact bytes.
        let (mut client2, mut server2) = duplex(1024);
        let mut ok_payload = Vec::new();
        ok_payload.extend_from_slice(&0x0003_0000u32.to_be_bytes());
        ok_payload.extend_from_slice(b"user\0wc_pub_1\0database\0app_db\0\0");
        let ok_len = (ok_payload.len() + 4) as u32;
        client2.write_all(&ok_len.to_be_bytes()).await.unwrap();
        client2.write_all(&ok_payload).await.unwrap();
        client2.flush().await.unwrap();

        let forwarded = inspect_and_filter_pg_startup(&mut server2, &cancel)
            .await
            .unwrap();
        assert_eq!(forwarded.len(), ok_len as usize);
        assert_eq!(&forwarded[4..], &ok_payload[..]);

        // Duplicate database keys, padded admin, unknown protocol version, and malformed CancelRequest must be rejected.
        assert!(matches!(
            validate_pooler_startup_params(b"database\0app_db\0database\0admin\0\0"),
            Err(ProtocolError::MalformedPgStartup { .. })
        ));
        assert!(matches!(
            validate_pooler_startup_params(b"database\0 admin \0\0"),
            Err(ProtocolError::PoolerAdminForbidden)
        ));
        assert!(matches!(
            validate_pooler_startup_params(b"database\0app_db\0\0trailing"),
            Err(ProtocolError::MalformedPgStartup { .. })
        ));
    }

    #[test]
    fn mysql_handshake_ssl_flag_detection() {
        let mut pkt = vec![10u8]; // protocol v10
        pkt.extend_from_slice(b"11.4.2-MariaDB\0");
        pkt.extend_from_slice(&[1, 0, 0, 0]); // conn id
        pkt.extend_from_slice(&[0xaa; 8]); // auth part 1
        pkt.push(0); // filler
        pkt.extend_from_slice(&(MYSQL_CLIENT_SSL as u16).to_le_bytes());
        assert!(mysql_handshake_has_ssl(&pkt).unwrap());

        let len = pkt.len();
        pkt[len - 2] = 0;
        pkt[len - 1] = 0;
        assert!(!mysql_handshake_has_ssl(&pkt).unwrap());
    }

    #[tokio::test]
    async fn mariadb_starttls_rejects_plaintext_handshake_response() {
        let (mut client, server_client) = duplex(2048);
        let (server_upstream, mut upstream) = duplex(2048);
        let dummy_acceptor = dummy_tls_acceptor();
        let dummy_connector = dummy_tls_connector();
        let server_name = rustls::pki_types::ServerName::try_from("localhost").unwrap();
        let cancel = CancellationToken::new();

        // Upstream sends valid Initial Handshake advertising CLIENT_SSL.
        let mut hs = vec![10u8];
        hs.extend_from_slice(b"11.4.2-MariaDB\0");
        hs.extend_from_slice(&[1, 0, 0, 0]);
        hs.extend_from_slice(&[0xbb; 8]);
        hs.push(0);
        hs.extend_from_slice(&(MYSQL_CLIENT_SSL as u16).to_le_bytes());
        write_mysql_packet(&mut upstream, 0, &hs).await.unwrap();

        let task = tokio::spawn(async move {
            accept_mariadb_starttls(
                server_client,
                server_upstream,
                dummy_acceptor,
                dummy_connector,
                server_name,
                &cancel,
            )
            .await
        });

        // Client reads Initial Handshake and responds with plaintext HandshakeResponse41 (>32 bytes, no CLIENT_SSL).
        let (seq, _rx_hs) = read_mysql_packet(&mut client, MAX_MYSQL_HANDSHAKE_BYTES)
            .await
            .unwrap();
        assert_eq!(seq, 0);
        let mut bad_resp = vec![0u8; 48];
        bad_resp[0..4].copy_from_slice(&0x0000_0001u32.to_le_bytes()); // CLIENT_LONG_PASSWORD, no CLIENT_SSL
        write_mysql_packet(&mut client, 1, &bad_resp).await.unwrap();

        let err = task.await.unwrap().unwrap_err();
        assert!(matches!(err, ProtocolError::PlaintextRefused));

        // Client should receive an ERR_Packet (0xff) explaining TLS is mandatory.
        let (err_seq, err_body) = read_mysql_packet(&mut client, 1024).await.unwrap();
        assert_eq!(err_seq, 2);
        assert_eq!(err_body[0], 0xff);
    }

    fn dummy_tls_connector() -> TlsConnector {
        let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
        let roots = rustls::RootCertStore::empty();
        let cfg = rustls::ClientConfig::builder_with_provider(provider)
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_root_certificates(roots)
            .with_no_client_auth();
        TlsConnector::from(Arc::new(cfg))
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
