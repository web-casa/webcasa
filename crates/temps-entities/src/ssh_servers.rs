// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Read-only entity projection for `ssh_servers` used by routing, configuration
//! validation, and deployment orchestration.
//!
//! Intentionally omits `encrypted_credential` and `encrypted_passphrase` so
//! non-SSH crates never pull encrypted secrets into memory.

use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel, Serialize, Deserialize)]
#[sea_orm(table_name = "ssh_servers")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    pub name: String,
    pub host: String,
    pub port: i32,
    pub username: String,
    pub auth_type: String,
    pub host_key_algorithm: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub host_key_verified_at: Option<String>,
    pub config_version: i64,
    pub status: String,
    pub last_error: Option<String>,
    pub last_inspected_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}

/// Single authoritative check for whether an SSH server's pinned host key state
/// permits deploying workloads or routing production traffic to it.
///
/// Fails closed when no host key fingerprint is pinned or when a mismatch has
/// been recorded.
pub fn is_host_key_deployable(host_key_fingerprint: Option<&str>, status: &str) -> bool {
    let has_fingerprint = host_key_fingerprint
        .map(str::trim)
        .is_some_and(|fp| !fp.is_empty());
    has_fingerprint && status != "host_key_mismatch"
}

impl Model {
    /// Whether this SSH server is eligible for container deployment and proxy
    /// routing under the shared fail-closed host-key policy.
    pub fn is_host_key_deployable(&self) -> bool {
        is_host_key_deployable(self.host_key_fingerprint.as_deref(), &self.status)
    }
}

#[cfg(test)]
mod tests {
    use super::is_host_key_deployable;

    #[test]
    fn host_key_deployable_requires_pinned_fingerprint_and_no_mismatch() {
        assert!(is_host_key_deployable(Some("SHA256:abc123"), "online"));
        assert!(is_host_key_deployable(Some("SHA256:abc123"), "unknown"));
        assert!(!is_host_key_deployable(None, "online"));
        assert!(!is_host_key_deployable(Some("   "), "online"));
        assert!(!is_host_key_deployable(
            Some("SHA256:abc123"),
            "host_key_mismatch"
        ));
    }
}
