// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Security policy helpers for `webcasa-ssh`:
//! - SSRF & DNS-rebinding target resolution (reusing `temps_network::mesh::parse_endpoint`)
//! - Host-key fingerprint, username, container-name, and managed-project slug validation
//! - Compose YAML validation, size capping, and redacted approval summary extraction
//! - Multi-line / chunk-aware `SecretRedactor` for logs, errors, and command output

use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use utoipa::ToSchema;

use crate::error::SshServerError;

pub const DEFAULT_SSH_PORT: u16 = 22;
pub const MAX_COMPOSE_YAML_BYTES: usize = 256 * 1024;
pub const MAX_COMMAND_OUTPUT_BYTES: usize = 64 * 1024;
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

/// Validate a `SHA256:<base64>` SSH host-key fingerprint.
pub fn validate_fingerprint(raw: &str) -> Result<String, SshServerError> {
    let trimmed = raw.trim();
    let Some(body) = trimmed.strip_prefix("SHA256:") else {
        return Err(SshServerError::Validation {
            field: "host_key_fingerprint",
            reason: "Fingerprint must start with 'SHA256:'".to_string(),
        });
    };
    let valid = (43..=44).contains(&body.len())
        && body
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'=' | b'-' | b'_'));
    if !valid {
        return Err(SshServerError::Validation {
            field: "host_key_fingerprint",
            reason: "Fingerprint must be a valid SHA-256 base64 digest".to_string(),
        });
    }
    Ok(trimmed.to_string())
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

/// Resolve and validate an SSH target host & port against SSRF and DNS rebinding.
///
/// Reuses `temps_network::mesh::parse_endpoint` so loopback (`127.0.0.0/8`, `::1`),
/// link-local (`169.254.0.0/16`, `fe80::/10`), cloud metadata, multicast, unspecified,
/// and Temps-reserved mesh addresses are refused consistently across the control plane,
/// while legitimate LAN/VPC private and public hosts are allowed.
///
/// Callers MUST dial the returned `SocketAddr` directly (never re-resolve the hostname)
/// to close TOCTOU DNS-rebinding windows.
pub async fn resolve_ssh_target(host: &str, port: u16) -> Result<SocketAddr, SshServerError> {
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

    let mut validated: Vec<SocketAddr> = Vec::with_capacity(candidate_ips.len());
    for ip in candidate_ips {
        let canonical = ip.to_canonical();
        let addr_str = SocketAddr::new(canonical, port).to_string();
        match temps_network::mesh::parse_endpoint(&addr_str) {
            Ok(parsed) => validated.push(parsed),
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

    validated
        .iter()
        .find(|addr| addr.is_ipv4())
        .or_else(|| validated.first())
        .copied()
        .ok_or_else(|| SshServerError::BlockedTarget {
            host: bare.to_string(),
        })
}

/// Compute lowercase hex SHA-256 of an action payload.
pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

/// Redacted summary extracted from a Compose YAML document for human review without
/// storing plaintext environment variable values in unencrypted columns.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ComposeSummary {
    pub project_slug: String,
    pub service_names: Vec<String>,
    pub images: Vec<String>,
    pub env_keys: Vec<String>,
    pub yaml_bytes: usize,
}

/// Validate a Compose YAML payload (size cap + valid YAML mapping + `services` map)
/// and extract a secret-free review summary.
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
    let image_key = yaml_serde::Value::String("image".to_string());
    let env_key = yaml_serde::Value::String("environment".to_string());

    for (svc_name, svc_val) in services {
        if let Some(name) = svc_name.as_str() {
            service_names.push(name.to_string());
        }
        if let Some(svc_map) = svc_val.as_mapping() {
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

    Ok(ComposeSummary {
        project_slug: slug,
        service_names,
        images,
        env_keys,
        yaml_bytes: compose_yaml.len(),
    })
}

/// Redacts SSH credentials, PEM private keys, and common token/secret patterns
/// before text is persisted, logged, audited, or returned over HTTP/MCP.
#[derive(Debug, Default, Clone)]
pub struct SecretRedactor {
    exact_secrets: Vec<String>,
}

impl SecretRedactor {
    pub fn new(secrets: impl IntoIterator<Item = String>) -> Self {
        let mut exact_secrets: Vec<String> = secrets
            .into_iter()
            .filter(|s| s.len() >= 4)
            .collect();
        // Replace longest secrets first so substrings do not leave fragments behind.
        exact_secrets.sort_by(|a, b| b.len().cmp(&a.len()));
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

        // 3. Redact common bearer tokens and KEY=VALUE secret assignments line-by-line.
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
            if let Some(eq_idx) = l.find('=') {
                let key_part = l[..eq_idx].trim().to_ascii_uppercase();
                let is_sensitive_key = [
                    "PASSWORD",
                    "PASSWD",
                    "SECRET",
                    "TOKEN",
                    "API_KEY",
                    "PRIVATE_KEY",
                    "ACCESS_KEY",
                ]
                .iter()
                .any(|kw| key_part.ends_with(kw) || key_part.contains(&format!("_{kw}")));
                if is_sensitive_key && eq_idx + 1 < l.len() {
                    l.replace_range(eq_idx + 1.., "[REDACTED]");
                }
            }
            redacted_lines.push(l);
        }

        let mut result = redacted_lines.join("\n");
        if out.ends_with('\n') && !result.ends_with('\n') {
            result.push('\n');
        }
        result
    }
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
        let addr = resolve_ssh_target("192.168.50.10", 2222)
            .await
            .expect("LAN IP must be allowed");
        assert_eq!(addr.to_string(), "192.168.50.10:2222");
    }

    #[test]
    fn redactor_masks_pem_blocks_passwords_and_tokens() {
        let redactor = SecretRedactor::new(["SuperSecretPass#42".to_string()]);
        let raw = "Authorization: Bearer tok_123456\n\
                   DB_PASSWORD=my-pg-pass\n\
                   login failed for SuperSecretPass#42\n\
                   -----BEGIN OPENSSH PRIVATE KEY-----\nabcdef\n123456\n-----END OPENSSH PRIVATE KEY-----\n";
        let clean = redactor.redact(raw);
        assert!(!clean.contains("tok_123456"));
        assert!(!clean.contains("my-pg-pass"));
        assert!(!clean.contains("SuperSecretPass#42"));
        assert!(!clean.contains("abcdef"));
        assert!(clean.contains("[REDACTED_PRIVATE_KEY]"));
        assert!(clean.contains("DB_PASSWORD=[REDACTED]"));
    }

    #[test]
    fn compose_summary_strips_env_values_and_enforces_size() {
        let yaml = r#"
services:
  web:
    image: nginxinc/nginx-unprivileged:alpine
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
        let serialized = serde_json::to_string(&summary).expect("serialize");
        assert!(!serialized.contains("top-secret-value"));
        assert!(!serialized.contains("secret-token-xyz"));

        let huge = "a".repeat(MAX_COMPOSE_YAML_BYTES + 1);
        assert!(validate_and_summarize_compose("demo-app", &huge).is_err());
    }
}
