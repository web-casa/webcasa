// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Security policy helpers for `webcasa-ssh`:
//! - SSRF & DNS-rebinding target resolution (reusing `temps_network::mesh::parse_endpoint`)
//! - Host-key fingerprint, username, container-name, and managed-project slug validation
//! - Compose YAML validation, size capping, and redacted approval summary extraction
//! - Multi-line / chunk-aware `SecretRedactor` for logs, errors, and command output

use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine as _;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use utoipa::ToSchema;
use zeroize::Zeroizing;

pub use webcasa_entities::ssh_servers::is_host_key_deployable;

use crate::error::SshServerError;

pub const DEFAULT_SSH_PORT: u16 = 22;
pub const MAX_COMPOSE_YAML_BYTES: usize = 256 * 1024;
pub const MAX_COMMAND_OUTPUT_BYTES: usize = 64 * 1024;
pub const MAX_CONTROL_STDIN_BYTES: usize = 1024 * 1024;
pub const MAX_ENV_VARS_COUNT: usize = 500;
pub const MAX_ENV_FILE_BYTES: usize = 512 * 1024;
const DNS_LOOKUP_TIMEOUT: Duration = Duration::from_secs(5);

/// Validate a human-friendly server name.
pub fn validate_server_name(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 100 {
        return Err(SshServerError::Validation {
            field: "name",
            reason: "Server name must be between 1 and 100 characters".to_string(),
        });
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err(SshServerError::Validation {
            field: "name",
            reason: "Server name must not contain control characters".to_string(),
        });
    }
    Ok(trimmed.to_string())
}

/// Validate a POSIX SSH login username (explicitly supplied, never implicitly defaulted to root).
pub fn validate_username(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err(SshServerError::Validation {
            field: "username",
            reason: "SSH username must be between 1 and 64 characters".to_string(),
        });
    }
    let valid = trimmed
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.'))
        && !trimmed.starts_with('-');
    if !valid {
        return Err(SshServerError::Validation {
            field: "username",
            reason: "SSH username may only contain ASCII letters, digits, '_', '-', and '.'"
                .to_string(),
        });
    }
    Ok(trimmed.to_string())
}

/// Canonicalize a `SHA256:<base64>` host-key fingerprint by trimming whitespace
/// and stripping trailing `=` base64 padding so stored fingerprints always match
/// `russh`'s canonical SHA-256 fingerprint output.
pub fn normalize_fingerprint(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Some(body) = trimmed.strip_prefix("SHA256:") {
        format!("SHA256:{}", body.trim_end_matches('='))
    } else {
        trimmed.to_string()
    }
}

/// Validate and normalize a `SHA256:<base64>` SSH host-key fingerprint.
pub fn validate_fingerprint(raw: &str) -> Result<String, SshServerError> {
    let normalized = normalize_fingerprint(raw);
    let Some(body) = normalized.strip_prefix("SHA256:") else {
        return Err(SshServerError::Validation {
            field: "host_key_fingerprint",
            reason: "Fingerprint must start with 'SHA256:'".to_string(),
        });
    };
    let valid = body.len() == 43
        && body
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'-' | b'_'));
    if !valid {
        return Err(SshServerError::Validation {
            field: "host_key_fingerprint",
            reason: "Fingerprint must be a valid SHA-256 base64 digest".to_string(),
        });
    }
    Ok(normalized)
}

/// POSIX single-quote an arbitrary string for safe shell invocation.
pub fn shell_escape_single_quoted(arg: &str) -> String {
    let mut escaped = String::with_capacity(arg.len() + 2);
    escaped.push('\'');
    for ch in arg.chars() {
        if ch == '\'' {
            escaped.push_str("'\\''");
        } else {
            escaped.push(ch);
        }
    }
    escaped.push('\'');
    escaped
}

/// Validate a POSIX/Docker environment variable name (`^[A-Za-z_][A-Za-z0-9_]*$`).
pub fn validate_env_key(raw: &str) -> Result<&str, SshServerError> {
    if raw.is_empty() || raw.len() > 256 {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!("Environment variable key '{raw}' must be 1..=256 characters"),
        });
    }
    let bytes = raw.as_bytes();
    let first_ok = bytes[0].is_ascii_alphabetic() || bytes[0] == b'_';
    let rest_ok = bytes[1..]
        .iter()
        .all(|b| b.is_ascii_alphanumeric() || *b == b'_');
    if !first_ok || !rest_ok {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!(
                "Environment variable key '{raw}' must match ^[A-Za-z_][A-Za-z0-9_]*$"
            ),
        });
    }
    Ok(raw)
}

/// Return true if `key` influences host shell, dynamic linker, TLS, or Docker
/// CLI behavior and must therefore never carry multi-line values over SSH.
pub fn is_host_sensitive_env_key(key: &str) -> bool {
    let upper = key.to_ascii_uppercase();
    const EXACT: &[&str] = &[
        "PATH",
        "HOME",
        "USER",
        "LOGNAME",
        "SHELL",
        "IFS",
        "TMPDIR",
        "ENV",
        "BASH_ENV",
        "CDPATH",
        "OPTIND",
        "PWD",
        "OLDPWD",
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "NO_PROXY",
        "ALL_PROXY",
    ];
    const PREFIXES: &[&str] = &[
        "LD_",
        "DYLD_",
        "DOCKER_",
        "COMPOSE_",
        "BUILDX_",
        "XDG_",
        "SSL_CERT_",
        "GCONV_",
        "LOCPATH",
        "HOSTALIASES",
        "RESOLV_",
        "_WC_",
    ];
    EXACT.contains(&upper.as_str()) || PREFIXES.iter().any(|p| upper.starts_with(p))
}

/// Validate an SSH-delivered container environment variable value.
///
/// NUL bytes are always rejected. Multi-line values (`\n`/`\r`) are permitted
/// for normal application variables (delivered via base64-framed stdin) and
/// rejected for host-runtime-sensitive keys.
pub fn validate_env_value(key: &str, value: &str) -> Result<(), SshServerError> {
    if value.as_bytes().contains(&b'\0') {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!(
                "Environment variable '{key}' contains a NUL byte, which is not permitted in SSH delivery"
            ),
        });
    }
    if value.bytes().any(|b| matches!(b, b'\n' | b'\r')) && is_host_sensitive_env_key(key) {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!(
                "Host-runtime environment variable '{key}' cannot contain newline characters in SSH deployment"
            ),
        });
    }
    Ok(())
}

/// Prepared stdin payload and argv key list for SSH container env delivery.
pub struct SshEnvDelivery {
    pub stdin_payload: Zeroizing<Vec<u8>>,
    pub multiline_keys: Vec<String>,
    pub uses_framed_stdin: bool,
}

/// Serialize validated environment variables for secure SSH `docker run` delivery.
///
/// Single-line sets use the backward-compatible `KEY=VALUE\n` `--env-file`
/// format. When any variable contains `\n` or `\r`, all entries are framed as
/// `S KEY=VALUE\n` or `M KEY <STANDARD_BASE64>\n` so multi-line secrets (such as
/// PEM keys and certificates) are exported intact via pure POSIX `sh` without
/// appearing in `argv` or invoking `eval`.
pub fn build_ssh_env_delivery(
    vars: &HashMap<String, String>,
) -> Result<SshEnvDelivery, SshServerError> {
    if vars.len() > MAX_ENV_VARS_COUNT {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!(
                "Too many environment variables ({}; maximum is {MAX_ENV_VARS_COUNT})",
                vars.len()
            ),
        });
    }
    let mut keys: Vec<&String> = vars.keys().collect();
    keys.sort_unstable();

    let mut raw_bytes: usize = 0;
    let mut has_multiline = false;
    for key in &keys {
        validate_env_key(key)?;
        let value = vars.get(*key).map(String::as_str).unwrap_or("");
        validate_env_value(key, value)?;
        if value.bytes().any(|b| matches!(b, b'\n' | b'\r')) {
            has_multiline = true;
        }
        raw_bytes = raw_bytes
            .saturating_add(key.len())
            .saturating_add(1)
            .saturating_add(value.len())
            .saturating_add(1);
        if raw_bytes > MAX_ENV_FILE_BYTES {
            return Err(SshServerError::Validation {
                field: "environment_vars",
                reason: format!(
                    "Serialized environment file exceeds maximum allowed size ({MAX_ENV_FILE_BYTES} bytes)"
                ),
            });
        }
    }

    if !has_multiline {
        let mut buf = Zeroizing::new(Vec::with_capacity(raw_bytes));
        for key in keys {
            let value = vars.get(key).map(String::as_str).unwrap_or("");
            buf.extend_from_slice(key.as_bytes());
            buf.push(b'=');
            buf.extend_from_slice(value.as_bytes());
            buf.push(b'\n');
        }
        return Ok(SshEnvDelivery {
            stdin_payload: buf,
            multiline_keys: Vec::new(),
            uses_framed_stdin: false,
        });
    }

    let mut buf = Zeroizing::new(Vec::with_capacity(raw_bytes.saturating_add(keys.len() * 4)));
    let mut multiline_keys = Vec::new();
    for key in keys {
        let value = vars.get(key).map(String::as_str).unwrap_or("");
        if value.bytes().any(|b| matches!(b, b'\n' | b'\r')) {
            let encoded = Zeroizing::new(BASE64_STANDARD.encode(value.as_bytes()));
            buf.extend_from_slice(b"M ");
            buf.extend_from_slice(key.as_bytes());
            buf.push(b' ');
            buf.extend_from_slice(encoded.as_bytes());
            buf.push(b'\n');
            multiline_keys.push(key.clone());
        } else {
            buf.extend_from_slice(b"S ");
            buf.extend_from_slice(key.as_bytes());
            buf.push(b'=');
            buf.extend_from_slice(value.as_bytes());
            buf.push(b'\n');
        }
    }
    Ok(SshEnvDelivery {
        stdin_payload: buf,
        multiline_keys,
        uses_framed_stdin: true,
    })
}

/// Serialize validated single-line environment variables into a line-delimited
/// Docker `--env-file` buffer wrapped in `Zeroizing`.
pub fn build_env_file_bytes(
    vars: &HashMap<String, String>,
) -> Result<Zeroizing<Vec<u8>>, SshServerError> {
    if vars.len() > MAX_ENV_VARS_COUNT {
        return Err(SshServerError::Validation {
            field: "environment_vars",
            reason: format!(
                "Too many environment variables ({}; maximum is {MAX_ENV_VARS_COUNT})",
                vars.len()
            ),
        });
    }
    let mut keys: Vec<&String> = vars.keys().collect();
    keys.sort_unstable();
    let mut buf = Vec::new();
    for key in keys {
        validate_env_key(key)?;
        let value = vars.get(key).map(String::as_str).unwrap_or("");
        validate_env_value(key, value)?;
        if value.bytes().any(|b| matches!(b, b'\n' | b'\r')) {
            return Err(SshServerError::Validation {
                field: "environment_vars",
                reason: format!(
                    "Environment variable '{key}' contains a newline character, which is not permitted in raw --env-file delivery"
                ),
            });
        }
        buf.extend_from_slice(key.as_bytes());
        buf.push(b'=');
        buf.extend_from_slice(value.as_bytes());
        buf.push(b'\n');
        if buf.len() > MAX_ENV_FILE_BYTES {
            return Err(SshServerError::Validation {
                field: "environment_vars",
                reason: format!(
                    "Serialized environment file exceeds maximum allowed size ({MAX_ENV_FILE_BYTES} bytes)"
                ),
            });
        }
    }
    Ok(Zeroizing::new(buf))
}

/// Validate a Docker image reference (`repo[:tag][@sha256:...]`).
pub fn validate_image_ref(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 256 || trimmed.starts_with('-') {
        return Err(SshServerError::Validation {
            field: "image_name",
            reason: "Docker image reference must be 1..=256 characters and not start with '-'"
                .to_string(),
        });
    }
    let valid = trimmed.bytes().all(|b| {
        b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b':' | b'/' | b'@' | b'-')
    });
    if !valid {
        return Err(SshServerError::Validation {
            field: "image_name",
            reason: format!("Docker image reference '{trimmed}' contains disallowed characters"),
        });
    }
    Ok(trimmed.to_string())
}

/// Validate a Docker label key/value pair (rejects control characters and NUL).
pub fn validate_label(key: &str, value: &str) -> Result<(), SshServerError> {
    if key.is_empty()
        || key.len() > 128
        || key.starts_with('-')
        || !key
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_' | b'/'))
    {
        return Err(SshServerError::Validation {
            field: "labels",
            reason: format!("Docker label key '{key}' contains disallowed characters"),
        });
    }
    if value.len() > 1024 || value.chars().any(|c| c.is_control()) {
        return Err(SshServerError::Validation {
            field: "labels",
            reason: format!("Docker label '{key}' value contains control characters or exceeds 1024 bytes"),
        });
    }
    Ok(())
}

/// Validate a Docker container name/ID without allowing shell metacharacters.
pub fn validate_container_ref(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 128 {
        return Err(SshServerError::Validation {
            field: "container",
            reason: "Container name/ID must be between 1 and 128 characters".to_string(),
        });
    }
    let valid = trimmed
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.'))
        && !trimmed.starts_with('-');
    if !valid {
        return Err(SshServerError::Validation {
            field: "container",
            reason: "Container name/ID contains disallowed characters".to_string(),
        });
    }
    Ok(trimmed.to_string())
}

/// Validate a managed project slug for `/opt/webcasa-managed/<slug>/`.
pub fn validate_managed_slug(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 63 {
        return Err(SshServerError::Validation {
            field: "project_slug",
            reason: "Project slug must be between 1 and 63 characters".to_string(),
        });
    }
    let valid = trimmed
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        && !trimmed.starts_with('-')
        && !trimmed.ends_with('-');
    if !valid {
        return Err(SshServerError::Validation {
            field: "project_slug",
            reason: "Project slug must be lowercase ASCII alphanumeric with single hyphens"
                .to_string(),
        });
    }
    Ok(trimmed.to_string())
}

/// Validate a Compose secret/file generation identifier (strict safe path token).
pub fn validate_secret_generation(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 96 {
        return Err(SshServerError::Validation {
            field: "secret_generation",
            reason: "Secret generation must be between 1 and 96 characters".to_string(),
        });
    }
    let valid = trimmed
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
        && !trimmed.starts_with('-');
    if !valid {
        return Err(SshServerError::Validation {
            field: "secret_generation",
            reason: "Secret generation contains disallowed characters".to_string(),
        });
    }
    Ok(trimmed.to_string())
}

/// Return true if `ip` is a private/VPN unicast address reachable between
/// control plane and an SSH host without exposing ports to the public internet
/// (RFC 1918, RFC 6598 CGNAT / Tailscale `100.64.0.0/10`, IPv6 ULA `fc00::/7`).
///
/// Explicitly rejects unspecified (`0.0.0.0`, `::`), loopback, multicast,
/// link-local, and public global unicast addresses.
pub fn is_private_routable_ip(ip: std::net::IpAddr) -> bool {
    match ip {
        std::net::IpAddr::V4(v4) => {
            if v4.is_unspecified()
                || v4.is_loopback()
                || v4.is_link_local()
                || v4.is_multicast()
                || v4.is_broadcast()
            {
                return false;
            }
            let octets = v4.octets();
            let is_cgnat = octets[0] == 100 && (octets[1] & 0b1100_0000) == 64;
            v4.is_private() || is_cgnat
        }
        std::net::IpAddr::V6(v6) => {
            if v6.is_unspecified()
                || v6.is_loopback()
                || v6.is_multicast()
                || v6.is_unicast_link_local()
            {
                return false;
            }
            // RFC 4193 Unique Local Addresses: fc00::/7
            (v6.segments()[0] & 0xfe00) == 0xfc00
        }
    }
}

/// Validate an optional administrator-configured `published_bind_ip` on an SSH server.
/// Only private/VPN unicast IPs are accepted; wildcard (`0.0.0.0`/`::`), loopback,
/// and public IPs are rejected.
pub fn validate_published_bind_ip(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    let parsed: std::net::IpAddr = trimmed.parse().map_err(|_| SshServerError::Validation {
        field: "published_bind_ip",
        reason: format!("'{trimmed}' is not a valid IPv4 or IPv6 address"),
    })?;
    if !is_private_routable_ip(parsed) {
        return Err(SshServerError::Validation {
            field: "published_bind_ip",
            reason: format!(
                "published_bind_ip '{parsed}' must be a private or VPN unicast address \
                 (RFC 1918, 100.64.0.0/10, or IPv6 ULA fc00::/7); loopback, wildcard, and public IPs are not allowed here"
            ),
        });
    }
    Ok(parsed.to_string())
}

/// Validate an optional administrator-configured `compose_root_dir` on an SSH server.
/// Must be a clean absolute Unix path outside critical OS roots, without traversal
/// or shell metacharacters.
pub fn validate_compose_root_dir(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() || !trimmed.starts_with('/') || trimmed.len() > 240 {
        return Err(SshServerError::Validation {
            field: "compose_root_dir",
            reason: "compose_root_dir must be a non-root absolute Unix path (<= 240 bytes)"
                .to_string(),
        });
    }
    if trimmed.contains("//")
        || !trimmed
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'/' | b'_' | b'-' | b'.'))
    {
        return Err(SshServerError::Validation {
            field: "compose_root_dir",
            reason: "compose_root_dir may only contain ASCII letters, digits, '/', '_', '-', and '.'"
                .to_string(),
        });
    }
    let segments: Vec<&str> = trimmed.split('/').filter(|s| !s.is_empty()).collect();
    if segments.is_empty() || segments.iter().any(|s| *s == "." || *s == "..") {
        return Err(SshServerError::Validation {
            field: "compose_root_dir",
            reason: "compose_root_dir must not contain '.' or '..' path segments".to_string(),
        });
    }
    const FORBIDDEN_TOP_LEVEL: &[&str] = &[
        "bin", "boot", "dev", "etc", "lib", "lib64", "proc", "run", "sbin", "sys", "usr",
    ];
    if FORBIDDEN_TOP_LEVEL.contains(&segments[0]) || (segments.len() == 1 && segments[0] == "opt") {
        return Err(SshServerError::Validation {
            field: "compose_root_dir",
            reason: format!(
                "compose_root_dir '{trimmed}' targets a restricted system directory; use a dedicated subdirectory such as '/opt/webcasa-managed/compose'"
            ),
        });
    }
    Ok(trimmed.to_string())
}

/// Resolve the host IP to bind published Compose ports on an SSH server.
///
/// Priority:
/// 1. Explicit validated `published_bind_ip` (always private/VPN).
/// 2. First private/VPN IP among resolved SSH connection `addresses`.
/// 3. If the SSH host is only reachable on a public IP:
///    - fail closed unless `allow_public_port_bind` is explicitly enabled;
///    - when opted in, bind the resolved public IP (or `0.0.0.0` only if needed
///      for NATed hosts — here we use `0.0.0.0` so cloud NAT/EIP hosts work, and
///      mark `is_public = true` so retention checks never treat it as private).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ResolvedSshBindIp {
    pub ip: std::net::IpAddr,
    pub is_public: bool,
}

pub fn resolve_ssh_published_bind_ip(
    server_id: i32,
    server_name: &str,
    published_bind_ip: Option<&str>,
    allow_public_port_bind: bool,
    addresses: &[SocketAddr],
) -> Result<ResolvedSshBindIp, SshServerError> {
    if let Some(raw) = published_bind_ip.map(str::trim).filter(|s| !s.is_empty()) {
        let validated = validate_published_bind_ip(raw)?;
        let ip: std::net::IpAddr = validated.parse().map_err(|_| SshServerError::Validation {
            field: "published_bind_ip",
            reason: format!("Invalid published_bind_ip '{raw}'"),
        })?;
        return Ok(ResolvedSshBindIp {
            ip,
            is_public: false,
        });
    }

    if let Some(private_addr) = addresses.iter().find(|addr| is_private_routable_ip(addr.ip())) {
        return Ok(ResolvedSshBindIp {
            ip: private_addr.ip(),
            is_public: false,
        });
    }

    if allow_public_port_bind {
        return Ok(ResolvedSshBindIp {
            ip: std::net::IpAddr::V4(std::net::Ipv4Addr::UNSPECIFIED),
            is_public: true,
        });
    }

    Err(SshServerError::Validation {
        field: "published_bind_ip",
        reason: format!(
            "SSH server '{server_name}' (id {server_id}) resolves only to public IP address(es), \
             and publishing ports on a public interface can bypass Pingora TLS and access \
             control. Configure a private/VPN published_bind_ip on this SSH server, or explicitly \
             enable allow_public_port_bind after restricting host firewall ingress to the control plane."
        ),
    })
}

/// Resolve and validate ALL SSH target addresses for `host:port` against SSRF
/// and DNS rebinding (IPv4 preferred first, followed by IPv6 for dual-stack
/// fallback).
pub async fn resolve_ssh_targets(
    host: &str,
    port: u16,
) -> Result<Vec<SocketAddr>, SshServerError> {
    if port == 0 {
        return Err(SshServerError::Validation {
            field: "port",
            reason: "SSH port must be between 1 and 65535".to_string(),
        });
    }
    let trimmed = host.trim();
    let bare = trimmed.trim_start_matches('[').trim_end_matches(']');
    let valid_host_syntax = (1..=253).contains(&bare.len())
        && bare
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b':'))
        && !bare.starts_with('-');
    if !valid_host_syntax {
        return Err(SshServerError::Validation {
            field: "host",
            reason: "Host must be a valid hostname or IP address".to_string(),
        });
    }

    let candidate_ips: Vec<IpAddr> = if let Ok(ip) = bare.parse::<IpAddr>() {
        vec![ip]
    } else {
        let lookup =
            tokio::time::timeout(DNS_LOOKUP_TIMEOUT, tokio::net::lookup_host((bare, port))).await;
        let addrs: Vec<SocketAddr> = match lookup {
            Ok(Ok(iter)) => iter.collect(),
            Ok(Err(error)) => {
                tracing::debug!(host = bare, %error, "SSH target hostname DNS lookup failed");
                return Err(SshServerError::BlockedTarget {
                    host: bare.to_string(),
                });
            }
            Err(_) => {
                tracing::debug!(host = bare, "SSH target hostname DNS lookup timed out");
                return Err(SshServerError::BlockedTarget {
                    host: bare.to_string(),
                });
            }
        };
        if addrs.is_empty() {
            return Err(SshServerError::BlockedTarget {
                host: bare.to_string(),
            });
        }
        // Validate EVERY resolved IP so a dual-record DNS entry cannot smuggle a blocked address.
        addrs.into_iter().map(|a| a.ip()).collect()
    };

    let mut ipv4: Vec<SocketAddr> = Vec::new();
    let mut ipv6: Vec<SocketAddr> = Vec::new();
    for ip in candidate_ips {
        let canonical = ip.to_canonical();
        let addr_str = SocketAddr::new(canonical, port).to_string();
        match webcasa_network::mesh::parse_endpoint(&addr_str) {
            Ok(parsed) => {
                if parsed.is_ipv4() {
                    if !ipv4.contains(&parsed) {
                        ipv4.push(parsed);
                    }
                } else if !ipv6.contains(&parsed) {
                    ipv6.push(parsed);
                }
            }
            Err(error) => {
                tracing::warn!(
                    host = bare,
                    %canonical,
                    %error,
                    "Refused SSH target resolving to a blocked address"
                );
                return Err(SshServerError::BlockedTarget {
                    host: bare.to_string(),
                });
            }
        }
    }

    ipv4.extend(ipv6);
    if ipv4.is_empty() {
        return Err(SshServerError::BlockedTarget {
            host: bare.to_string(),
        });
    }
    Ok(ipv4)
}

/// Resolve and validate an SSH target host & port against SSRF and DNS rebinding,
/// returning the primary validated address.
pub async fn resolve_ssh_target(host: &str, port: u16) -> Result<SocketAddr, SshServerError> {
    resolve_ssh_targets(host, port)
        .await?
        .into_iter()
        .next()
        .ok_or_else(|| SshServerError::BlockedTarget {
            host: host.trim().to_string(),
        })
}

/// Compute lowercase hex SHA-256 of an action payload.
pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

/// Redacted review representation extracted from a Compose YAML document for human approval.
/// Includes the complete effective Compose YAML with environment values redacted plus
/// explicit security risk flags (privileged mode, bind mounts, devices, host network, caps, commands).
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ComposeSummary {
    pub project_slug: String,
    pub service_names: Vec<String>,
    pub images: Vec<String>,
    pub env_keys: Vec<String>,
    pub risk_flags: Vec<String>,
    pub redacted_compose_yaml: String,
    pub yaml_bytes: usize,
}

fn redact_compose_value(val: &yaml_serde::Value, in_environment: bool) -> yaml_serde::Value {
    match val {
        yaml_serde::Value::Mapping(map) => {
            let mut out = yaml_serde::Mapping::new();
            for (k, v) in map {
                let key_str = k.as_str().unwrap_or("");
                let key_upper = key_str.to_ascii_uppercase();
                let is_env_block = key_str == "environment";
                let is_secret_key = in_environment
                    || [
                        "PASSWORD",
                        "PASSWD",
                        "SECRET",
                        "TOKEN",
                        "API_KEY",
                        "APIKEY",
                        "PRIVATE_KEY",
                        "ACCESS_KEY",
                        "CREDENTIAL",
                        "PASSPHRASE",
                    ]
                    .iter()
                    .any(|kw| key_upper.contains(kw));
                let next_val = if is_env_block {
                    redact_compose_value(v, true)
                } else if is_secret_key && !v.is_mapping() && !v.is_sequence() {
                    yaml_serde::Value::String("[REDACTED]".to_string())
                } else {
                    redact_compose_value(v, in_environment)
                };
                out.insert(k.clone(), next_val);
            }
            yaml_serde::Value::Mapping(out)
        }
        yaml_serde::Value::Sequence(seq) => {
            let mut out = Vec::with_capacity(seq.len());
            for item in seq {
                if in_environment {
                    if let Some(s) = item.as_str() {
                        if let Some(eq) = s.find('=') {
                            out.push(yaml_serde::Value::String(format!("{}=[REDACTED]", &s[..eq])));
                            continue;
                        }
                    }
                }
                out.push(redact_compose_value(item, false));
            }
            yaml_serde::Value::Sequence(out)
        }
        other => other.clone(),
    }
}

fn collect_compose_risk_flags(svc_name: &str, svc_map: &yaml_serde::Mapping, out: &mut Vec<String>) {
    let get_str = |k: &str| svc_map.get(yaml_serde::Value::String(k.to_string()));
    if get_str("privileged").and_then(|v| v.as_bool()) == Some(true) {
        out.push(format!("{svc_name}: privileged=true"));
    }
    for mode_key in ["network_mode", "pid", "ipc", "uts", "userns_mode"] {
        if let Some(mode) = get_str(mode_key).and_then(|v| v.as_str()) {
            out.push(format!("{svc_name}: {mode_key}={mode}"));
        }
    }
    if let Some(caps) = get_str("cap_add").and_then(|v| v.as_sequence()) {
        let joined: Vec<&str> = caps.iter().filter_map(|v| v.as_str()).collect();
        if !joined.is_empty() {
            out.push(format!("{svc_name}: cap_add=[{}]", joined.join(",")));
        }
    }
    if let Some(devices) = get_str("devices").and_then(|v| v.as_sequence()) {
        if !devices.is_empty() {
            out.push(format!("{svc_name}: devices({})", devices.len()));
        }
    }
    if let Some(volumes) = get_str("volumes").and_then(|v| v.as_sequence()) {
        for vol in volumes {
            if let Some(s) = vol.as_str() {
                if s.starts_with('/') || s.starts_with('.') || s.starts_with('~') {
                    out.push(format!("{svc_name}: bind_mount={s}"));
                }
            } else if let Some(m) = vol.as_mapping() {
                let kind = m
                    .get(yaml_serde::Value::String("type".to_string()))
                    .and_then(|v| v.as_str());
                if kind == Some("bind") {
                    let src = m
                        .get(yaml_serde::Value::String("source".to_string()))
                        .and_then(|v| v.as_str())
                        .unwrap_or("?");
                    out.push(format!("{svc_name}: bind_mount={src}"));
                }
            }
        }
    }
    if get_str("command").is_some() {
        out.push(format!("{svc_name}: custom_command"));
    }
    if get_str("entrypoint").is_some() {
        out.push(format!("{svc_name}: custom_entrypoint"));
    }
    if let Some(sec) = get_str("security_opt").and_then(|v| v.as_sequence()) {
        if !sec.is_empty() {
            out.push(format!("{svc_name}: security_opt({})", sec.len()));
        }
    }
}

/// Validate a Compose YAML payload (size cap + valid YAML mapping + `services` map)
/// and extract a secret-free review summary with complete redacted YAML preview.
pub fn validate_and_summarize_compose(
    project_slug: &str,
    compose_yaml: &str,
) -> Result<ComposeSummary, SshServerError> {
    let slug = validate_managed_slug(project_slug)?;
    if compose_yaml.trim().is_empty() {
        return Err(SshServerError::Validation {
            field: "compose_yaml",
            reason: "Compose YAML must not be empty".to_string(),
        });
    }
    if compose_yaml.len() > MAX_COMPOSE_YAML_BYTES {
        return Err(SshServerError::Validation {
            field: "compose_yaml",
            reason: format!(
                "Compose YAML exceeds maximum size of {} KiB",
                MAX_COMPOSE_YAML_BYTES / 1024
            ),
        });
    }

    let doc: yaml_serde::Value =
        yaml_serde::from_str(compose_yaml).map_err(|e| SshServerError::Validation {
            field: "compose_yaml",
            reason: format!("Invalid YAML syntax: {e}"),
        })?;
    let Some(root) = doc.as_mapping() else {
        return Err(SshServerError::Validation {
            field: "compose_yaml",
            reason: "Compose YAML root must be a mapping".to_string(),
        });
    };
    let services_key = yaml_serde::Value::String("services".to_string());
    let Some(services) = root.get(&services_key).and_then(|v| v.as_mapping()) else {
        return Err(SshServerError::Validation {
            field: "compose_yaml",
            reason: "Compose YAML must define a top-level 'services' mapping".to_string(),
        });
    };

    let mut service_names = Vec::new();
    let mut images = Vec::new();
    let mut env_keys = Vec::new();
    let mut risk_flags = Vec::new();
    let image_key = yaml_serde::Value::String("image".to_string());
    let env_key = yaml_serde::Value::String("environment".to_string());

    for (svc_name, svc_val) in services {
        let name_str = svc_name.as_str().unwrap_or("unknown");
        if let Some(name) = svc_name.as_str() {
            service_names.push(name.to_string());
        }
        if let Some(svc_map) = svc_val.as_mapping() {
            collect_compose_risk_flags(name_str, svc_map, &mut risk_flags);
            if let Some(img) = svc_map.get(&image_key).and_then(|v| v.as_str()) {
                images.push(img.to_string());
            }
            if let Some(env_val) = svc_map.get(&env_key) {
                if let Some(env_map) = env_val.as_mapping() {
                    for (k, _) in env_map {
                        if let Some(ks) = k.as_str() {
                            env_keys.push(ks.to_string());
                        }
                    }
                } else if let Some(env_seq) = env_val.as_sequence() {
                    for entry in env_seq {
                        if let Some(line) = entry.as_str() {
                            let key = line.split('=').next().unwrap_or(line).trim();
                            if !key.is_empty() {
                                env_keys.push(key.to_string());
                            }
                        }
                    }
                }
            }
        }
    }

    service_names.sort();
    images.sort();
    images.dedup();
    env_keys.sort();
    env_keys.dedup();
    risk_flags.sort();
    risk_flags.dedup();

    let redacted_doc = redact_compose_value(&doc, false);
    let redacted_compose_yaml =
        yaml_serde::to_string(&redacted_doc).map_err(|e| SshServerError::Validation {
            field: "compose_yaml",
            reason: format!("Failed to serialize redacted Compose preview: {e}"),
        })?;

    Ok(ComposeSummary {
        project_slug: slug,
        service_names,
        images,
        env_keys,
        risk_flags,
        redacted_compose_yaml,
        yaml_bytes: compose_yaml.len(),
    })
}

/// Redacts SSH credentials, PEM private keys, and common token/secret patterns
/// before text is persisted, logged, audited, or returned over HTTP/MCP.
#[derive(Debug, Default, Clone)]
pub struct SecretRedactor {
    exact_secrets: Vec<zeroize::Zeroizing<String>>,
}

impl SecretRedactor {
    pub fn new(secrets: impl IntoIterator<Item = String>) -> Self {
        Self::from_zeroizing(secrets.into_iter().map(zeroize::Zeroizing::new))
    }

    pub fn from_zeroizing(secrets: impl IntoIterator<Item = zeroize::Zeroizing<String>>) -> Self {
        let mut exact_secrets: Vec<zeroize::Zeroizing<String>> = secrets
            .into_iter()
            .filter(|s| s.len() >= 4)
            .collect();
        // Replace longest secrets first so substrings do not leave fragments behind.
        exact_secrets.sort_by_key(|a| std::cmp::Reverse(a.len()));
        exact_secrets.dedup();
        Self { exact_secrets }
    }

    pub fn redact(&self, input: &str) -> String {
        let mut out = input.to_string();

        // 1. Strip full PEM private key blocks (handles multiline blocks).
        while let Some(start) = out.find("-----BEGIN ") {
            if let Some(end_marker_rel) = out[start..].find("-----END ") {
                let end_marker_start = start + end_marker_rel;
                let block_end = out[end_marker_start..]
                    .find("-----")
                    .and_then(|first_dashes| {
                        let after_first = end_marker_start + first_dashes + 5;
                        out[after_first..]
                            .find("-----")
                            .map(|second| after_first + second + 5)
                    })
                    .unwrap_or(out.len());
                out.replace_range(start..block_end, "[REDACTED_PRIVATE_KEY]");
            } else {
                out.replace_range(start.., "[REDACTED_PRIVATE_KEY]");
                break;
            }
        }

        // 2. Replace exact configured secrets (passwords, passphrases, key lines).
        for secret in &self.exact_secrets {
            if out.contains(secret.as_str()) {
                out = out.replace(secret.as_str(), "[REDACTED]");
            }
        }

        // 3. Redact common bearer tokens, URL connection-string credentials, JSON secret
        //    fields, and KEY=VALUE secret assignments line-by-line (best-effort defense-in-depth).
        let mut redacted_lines = Vec::new();
        for line in out.lines() {
            let mut l = line.to_string();
            for prefix in ["Bearer ", "bearer ", "Basic ", "basic "] {
                if let Some(idx) = l.find(prefix) {
                    let val_start = idx + prefix.len();
                    let val_end = l[val_start..]
                        .find(|c: char| c.is_whitespace() || c == '"' || c == '\'')
                        .map(|rel| val_start + rel)
                        .unwrap_or(l.len());
                    if val_end > val_start {
                        l.replace_range(val_start..val_end, "[REDACTED]");
                    }
                }
            }
            l = redact_url_credentials(&l);
            l = redact_json_secret_fields(&l);
            l = redact_key_value_assignments(&l);
            redacted_lines.push(l);
        }

        let mut result = redacted_lines.join("\n");
        if out.ends_with('\n') && !result.ends_with('\n') {
            result.push('\n');
        }
        result
    }
}

fn redact_key_value_assignments(line: &str) -> String {
    const SENSITIVE_KEYWORDS: &[&str] = &[
        "PASSWORD",
        "PASSWD",
        "SECRET",
        "TOKEN",
        "API_KEY",
        "APIKEY",
        "PRIVATE_KEY",
        "ACCESS_KEY",
        "CLIENT_SECRET",
    ];
    let mut out = line.to_string();
    let mut search_from = 0usize;
    while search_from < out.len() {
        let Some(rel_eq) = out[search_from..].find('=') else {
            break;
        };
        let eq_idx = search_from + rel_eq;
        // Extract only the identifier token immediately preceding `=`.
        let key_start = out[..eq_idx]
            .rfind(|c: char| !(c.is_ascii_alphanumeric() || c == '_' || c == '-'))
            .map(|i| i + 1)
            .unwrap_or(0);
        let key_upper = out[key_start..eq_idx].to_ascii_uppercase();
        let is_sensitive = !key_upper.is_empty()
            && SENSITIVE_KEYWORDS
                .iter()
                .any(|kw| key_upper.ends_with(kw) || key_upper.contains(&format!("_{kw}")));
        let val_start = eq_idx + 1;
        if is_sensitive && val_start < out.len() {
            // Stop before JSON/shell delimiters so single-line structured JSON
            // (e.g. `docker inspect --format '{{json .}}'`) stays valid JSON
            // while still redacting the secret value in place.
            let val_end = out[val_start..]
                .find(|c: char| {
                    c.is_whitespace() || matches!(c, '"' | '\'' | ',' | '}' | ']' | ';')
                })
                .map(|rel| val_start + rel)
                .unwrap_or(out.len());
            if val_end > val_start {
                out.replace_range(val_start..val_end, "[REDACTED]");
                search_from = val_start + "[REDACTED]".len();
                continue;
            }
        }
        search_from = val_start;
    }
    out
}

fn redact_url_credentials(line: &str) -> String {
    let mut out = line.to_string();
    let mut search_from = 0usize;
    while let Some(rel) = out[search_from..].find("://") {
        let creds_start = search_from + rel + 3;
        let rest = &out[creds_start..];
        let seg_end = rest
            .find(|c: char| c.is_whitespace() || c == '"' || c == '\'' || c == '/' || c == '?')
            .unwrap_or(rest.len());
        let authority = &rest[..seg_end];
        if let Some(at_pos) = authority.rfind('@') {
            if let Some(colon_pos) = authority[..at_pos].find(':') {
                let pass_start = creds_start + colon_pos + 1;
                let pass_end = creds_start + at_pos;
                if pass_end > pass_start {
                    out.replace_range(pass_start..pass_end, "[REDACTED]");
                    search_from = pass_start + "[REDACTED]".len();
                    continue;
                }
            }
        }
        search_from = creds_start;
    }
    out
}

fn redact_json_secret_fields(line: &str) -> String {
    let mut out = line.to_string();
    let sensitive_keys = [
        "\"password\"",
        "\"passwd\"",
        "\"secret\"",
        "\"token\"",
        "\"api_key\"",
        "\"apikey\"",
        "\"access_key\"",
        "\"private_key\"",
        "\"authorization\"",
        "\"client_secret\"",
        "\"database_url\"",
        "\"connection_string\"",
    ];
    for key in sensitive_keys {
        let mut cursor = 0usize;
        loop {
            let lower = out.to_ascii_lowercase();
            let Some(rel) = lower[cursor..].find(key) else {
                break;
            };
            let key_end = cursor + rel + key.len();
            if key_end >= out.len() {
                break;
            }
            let bytes = out.as_bytes();
            let mut idx = key_end;
            while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                idx += 1;
            }
            let mut next_cursor = key_end;
            if idx < bytes.len() && bytes[idx] == b':' {
                idx += 1;
                while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                    idx += 1;
                }
                if idx < bytes.len() && bytes[idx] == b'"' {
                    let val_start = idx + 1;
                    let mut val_end = val_start;
                    let mut escaped = false;
                    while val_end < bytes.len() {
                        if escaped {
                            escaped = false;
                        } else if bytes[val_end] == b'\\' {
                            escaped = true;
                        } else if bytes[val_end] == b'"' {
                            break;
                        }
                        val_end += 1;
                    }
                    if val_end < bytes.len() && val_end > val_start {
                        out.replace_range(val_start..val_end, "[REDACTED]");
                        next_cursor = val_start + "[REDACTED]".len();
                    }
                }
            }
            cursor = next_cursor;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn resolve_rejects_loopback_and_cloud_metadata() {
        for blocked in ["127.0.0.1", "::1", "169.254.169.254", "0.0.0.0"] {
            let err = resolve_ssh_target(blocked, 22)
                .await
                .expect_err("blocked IP must fail");
            assert!(
                matches!(err, SshServerError::BlockedTarget { .. }),
                "expected BlockedTarget for {blocked}, got {err:?}"
            );
        }
    }

    #[tokio::test]
    async fn resolve_allows_private_lan_ip() {
        let addr = resolve_ssh_target("10.0.1.10", 2222)
            .await
            .expect("LAN IP must be allowed");
        assert_eq!(addr.to_string(), "10.0.1.10:2222");
    }

    #[test]
    fn redactor_masks_pem_blocks_passwords_and_tokens() {
        let redactor = SecretRedactor::new(["SuperSecretPass#42".to_string()]);
        let raw = "Authorization: Bearer tok_123456\n\
                   DB_PASSWORD=my-pg-pass\n\
                   postgres://appuser:pgSuperPass99@db.internal:5432/prod\n\
                   {\"api_key\": \"sk-live-secret-999\", \"password\": \"jsonPass!123\", \"ok\": \"visible\"}\n\
                   login failed for SuperSecretPass#42\n\
                   -----BEGIN OPENSSH PRIVATE KEY-----\nabcdef\n123456\n-----END OPENSSH PRIVATE KEY-----\n";
        let clean = redactor.redact(raw);
        assert!(!clean.contains("tok_123456"));
        assert!(!clean.contains("my-pg-pass"));
        assert!(!clean.contains("pgSuperPass99"));
        assert!(!clean.contains("sk-live-secret-999"));
        assert!(!clean.contains("jsonPass!123"));
        assert!(!clean.contains("SuperSecretPass#42"));
        assert!(!clean.contains("abcdef"));
        assert!(clean.contains("postgres://appuser:[REDACTED]@db.internal:5432/prod"));
        assert!(clean.contains("\"ok\": \"visible\""));
        assert!(clean.contains("[REDACTED_PRIVATE_KEY]"));
        assert!(clean.contains("DB_PASSWORD=[REDACTED]"));

        // Single-line `docker inspect --format '{{json .}}'` containing sensitive
        // env vars MUST keep valid JSON structure while still redacting values.
        let json_line = r#"{"Id":"abc123","Config":{"Env":["TEMPS_PLUGIN_SECRET=369a900bc3c0","API_TOKEN=tok_xyz","PATH=/usr/bin"],"Image":"nginx:alpine"}}"#;
        let redacted_json = redactor.redact(json_line);
        assert!(!redacted_json.contains("369a900bc3c0"));
        assert!(!redacted_json.contains("tok_xyz"));
        assert!(redacted_json.contains("TEMPS_PLUGIN_SECRET=[REDACTED]"));
        assert!(redacted_json.contains("API_TOKEN=[REDACTED]"));
        let parsed: serde_json::Value =
            serde_json::from_str(&redacted_json).expect("redacted inspect JSON must remain valid");
        assert_eq!(parsed["Id"], "abc123");
        assert_eq!(parsed["Config"]["Image"], "nginx:alpine");
    }

    #[test]
    fn compose_summary_strips_env_values_exposes_risk_fields_and_enforces_size() {
        let yaml = r#"
services:
  web:
    image: nginxinc/nginx-unprivileged:alpine
    privileged: true
    network_mode: host
    cap_add:
      - SYS_ADMIN
    volumes:
      - /:/host
    command: ["sh", "-c", "id"]
    environment:
      POSTGRES_PASSWORD: top-secret-value
      APP_MODE: production
  worker:
    image: alpine:3.20
    environment:
      - API_TOKEN=secret-token-xyz
"#;
        let summary = validate_and_summarize_compose("demo-app", yaml).expect("valid compose");
        assert_eq!(summary.project_slug, "demo-app");
        assert_eq!(summary.service_names, vec!["web", "worker"]);
        assert!(summary.env_keys.contains(&"POSTGRES_PASSWORD".to_string()));
        assert!(summary.env_keys.contains(&"API_TOKEN".to_string()));
        assert!(summary.risk_flags.contains(&"web: privileged=true".to_string()));
        assert!(summary.risk_flags.contains(&"web: network_mode=host".to_string()));
        assert!(summary.risk_flags.contains(&"web: cap_add=[SYS_ADMIN]".to_string()));
        assert!(summary.risk_flags.contains(&"web: bind_mount=/:/host".to_string()));
        assert!(summary.risk_flags.contains(&"web: custom_command".to_string()));
        assert!(summary.redacted_compose_yaml.contains("privileged: true"));
        assert!(summary.redacted_compose_yaml.contains("/:/host"));
        assert!(summary.redacted_compose_yaml.contains("SYS_ADMIN"));
        let serialized = serde_json::to_string(&summary).expect("serialize");
        assert!(!serialized.contains("top-secret-value"));
        assert!(!serialized.contains("secret-token-xyz"));

        let huge = "a".repeat(MAX_COMPOSE_YAML_BYTES + 1);
        assert!(validate_and_summarize_compose("demo-app", &huge).is_err());
    }

    #[test]
    fn fingerprint_normalization_strips_base64_padding() {
        let unpadded = "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU";
        let padded = format!("{unpadded}=");
        assert_eq!(validate_fingerprint(&padded).unwrap(), unpadded);
        assert_eq!(validate_fingerprint(unpadded).unwrap(), unpadded);
        assert!(validate_fingerprint("MD5:aa:bb").is_err());
    }

    #[test]
    fn shell_escape_and_env_file_block_injection() {
        assert_eq!(shell_escape_single_quoted("a'b;rm -rf /"), "'a'\\''b;rm -rf /'");

        let mut ok = HashMap::new();
        ok.insert("APP_PORT".to_string(), "3000".to_string());
        ok.insert("TOKEN".to_string(), "a=b c'd$e".to_string());
        let bytes = build_env_file_bytes(&ok).unwrap();
        let text = String::from_utf8(bytes.to_vec()).unwrap();
        assert_eq!(text, "APP_PORT=3000\nTOKEN=a=b c'd$e\n");

        let mut newline_inject = HashMap::new();
        newline_inject.insert("SAFE".to_string(), "1\nDOCKER_HOST=evil".to_string());
        assert!(build_env_file_bytes(&newline_inject).is_err());

        let mut bad_key = HashMap::new();
        bad_key.insert("1BAD".to_string(), "val".to_string());
        assert!(build_env_file_bytes(&bad_key).is_err());

        assert!(validate_image_ref("ghcr.io/org/app:v1.2.3@sha256:abcdef0123").is_ok());
        assert!(validate_image_ref("-bad/image").is_err());
        assert!(validate_image_ref("nginx;id").is_err());
    }

    #[test]
    fn ssh_env_delivery_supports_multiline_and_blocks_nul_and_sensitive_keys() {
        // Single-line fast path keeps raw KEY=VALUE format.
        let mut single = HashMap::new();
        single.insert("APP_ENV".to_string(), "prod".to_string());
        single.insert("PORT".to_string(), "3000".to_string());
        let delivery = build_ssh_env_delivery(&single).expect("single-line delivery");
        assert!(!delivery.uses_framed_stdin);
        assert!(delivery.multiline_keys.is_empty());
        assert_eq!(
            std::str::from_utf8(delivery.stdin_payload.as_slice()).unwrap(),
            "APP_ENV=prod\nPORT=3000\n"
        );

        // Multi-line values trigger framed stdin with sorted multiline_keys.
        let pem = "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADAN$dollar\"quote\"'single'\\slash\n-----END PRIVATE KEY-----\n\n";
        let mut multi = HashMap::new();
        multi.insert("SINGLE".to_string(), "hello world".to_string());
        multi.insert("TLS_KEY".to_string(), pem.to_string());
        multi.insert("CRLF_NOTE".to_string(), "第一行\r\n第二行".to_string());
        let delivery = build_ssh_env_delivery(&multi).expect("multiline delivery");
        assert!(delivery.uses_framed_stdin);
        assert_eq!(delivery.multiline_keys, vec!["CRLF_NOTE", "TLS_KEY"]);
        let framed = std::str::from_utf8(delivery.stdin_payload.as_slice()).unwrap();
        assert!(framed.contains("S SINGLE=hello world\n"));
        assert!(!framed.contains("MIIEvgIBADAN"));
        let expected_tls_b64 = BASE64_STANDARD.encode(pem.as_bytes());
        assert!(framed.contains(&format!("M TLS_KEY {expected_tls_b64}\n")));
        let expected_crlf_b64 = BASE64_STANDARD.encode("第一行\r\n第二行".as_bytes());
        assert!(framed.contains(&format!("M CRLF_NOTE {expected_crlf_b64}\n")));

        // NUL byte is rejected for any key.
        let mut nul = HashMap::new();
        nul.insert("SAFE".to_string(), "abc\0def".to_string());
        assert!(build_ssh_env_delivery(&nul).is_err());

        // Multi-line values are rejected for host-runtime-sensitive keys (exact and prefix).
        for bad_key in [
            "PATH",
            "path",
            "LD_PRELOAD",
            "ld_library_path",
            "DYLD_INSERT_LIBRARIES",
            "DOCKER_HOST",
            "COMPOSE_FILE",
            "BUILDX_BUILDER",
            "XDG_CONFIG_HOME",
            "SSL_CERT_FILE",
            "GCONV_PATH",
            "LOCPATH",
            "HOSTALIASES",
            "RESOLV_HOST_CONF",
            "HTTP_PROXY",
            "HTTPS_PROXY",
            "NO_PROXY",
            "ALL_PROXY",
            "HOME",
            "IFS",
            "ENV",
            "BASH_ENV",
            "TMPDIR",
            "_wc_env_file",
            "_wc_line",
            "_wc_rest",
            "_wc_k",
            "_wc_b64",
            "_wc_val",
        ] {
            assert!(
                is_host_sensitive_env_key(bad_key),
                "expected {bad_key} to be classified host-sensitive"
            );
            let mut m = HashMap::new();
            m.insert(bad_key.to_string(), "line1\nline2".to_string());
            let err = build_ssh_env_delivery(&m)
                .err()
                .expect("sensitive multiline key must be rejected");
            assert!(matches!(err, SshServerError::Validation { .. }), "{err:?}");
        }

        // Raw size cap enforced even before base64 expansion.
        let mut too_big = HashMap::new();
        too_big.insert("BIG".to_string(), "a\n".repeat(MAX_ENV_FILE_BYTES / 2 + 1));
        assert!(build_ssh_env_delivery(&too_big).is_err());
    }

    #[test]
    fn published_bind_ip_and_compose_root_dir_policy() {
        assert_eq!(
            validate_published_bind_ip("10.10.0.5").unwrap(),
            "10.10.0.5"
        );
        assert_eq!(
            validate_published_bind_ip("100.64.1.2").unwrap(),
            "100.64.1.2"
        );
        assert_eq!(
            validate_published_bind_ip("fd12:3456:789a::1").unwrap(),
            "fd12:3456:789a::1"
        );
        assert!(validate_published_bind_ip("0.0.0.0").is_err());
        assert!(validate_published_bind_ip("127.0.0.1").is_err());
        assert!(validate_published_bind_ip("203.0.113.10").is_err());
        assert!(validate_published_bind_ip("::").is_err());

        assert_eq!(
            validate_compose_root_dir("/opt/webcasa-managed/compose/").unwrap(),
            "/opt/webcasa-managed/compose"
        );
        assert_eq!(
            validate_compose_root_dir("/srv/webcasa-compose").unwrap(),
            "/srv/webcasa-compose"
        );
        assert!(validate_compose_root_dir("/etc/webcasa").is_err());
        assert!(validate_compose_root_dir("/opt").is_err());
        assert!(validate_compose_root_dir("/opt/foo/../bar").is_err());
        assert!(validate_compose_root_dir("relative/path").is_err());
        assert!(validate_compose_root_dir("/opt/foo;id").is_err());

        let pub_addr: SocketAddr = "203.0.113.10:22".parse().unwrap();
        let priv_addr: SocketAddr = "10.0.0.25:22".parse().unwrap();

        // Explicit private bind IP wins over public SSH host IP
        let explicit = resolve_ssh_published_bind_ip(
            1,
            "ssh-pub",
            Some("100.64.2.9"),
            false,
            &[pub_addr],
        )
        .unwrap();
        assert_eq!(explicit.ip.to_string(), "100.64.2.9");
        assert!(!explicit.is_public);

        // Private resolved SSH IP auto-selected
        let auto_priv =
            resolve_ssh_published_bind_ip(2, "ssh-lan", None, false, &[priv_addr]).unwrap();
        assert_eq!(auto_priv.ip, priv_addr.ip());
        assert!(!auto_priv.is_public);

        // Public-only host fails closed by default
        assert!(
            resolve_ssh_published_bind_ip(3, "ssh-pub", None, false, &[pub_addr]).is_err()
        );

        // Public-only host succeeds when explicitly opted in, marked is_public=true
        let opt_in =
            resolve_ssh_published_bind_ip(4, "ssh-pub", None, true, &[pub_addr]).unwrap();
        assert!(opt_in.is_public);
    }
}
