// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use async_trait::async_trait;
use sea_orm::entity::prelude::*;
use sea_orm::{ActiveValue::Set, ConnectionTrait, DbErr};
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "external_service_public_endpoints")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    #[sea_orm(unique)]
    pub service_id: i32,
    pub enabled: bool,
    pub host_override: Option<String>,
    pub direct_port: Option<i32>,
    pub max_client_connections: i32,
    /// JSON-serialized `Vec<String>` of normalized IPv4/IPv6 CIDRs.
    pub allowed_cidrs: String,
    /// Always `"required"` in Phase 1A (plaintext public connections are forbidden).
    pub tls_mode: String,
    /// Dedicated least-privilege PostgreSQL role minted for public access (e.g. `wc_pub_<id>`).
    pub public_role_name: Option<String>,
    /// AES-256-GCM encrypted password for `public_role_name`, used solely to render
    /// PgDog `users.toml` inside the isolated pooler sidecar (never returned by APIs).
    pub public_role_password_encrypted: Option<String>,
    /// Whether the isolated PgDog connection pooler sidecar is enabled (PostgreSQL only).
    pub pooled_enabled: bool,
    /// Public host port leased for the pooled TLS endpoint (`kind = 'pooled'`).
    pub pooled_port: Option<i32>,
    /// Pooler engine identifier (currently `"pgdog"`).
    pub pooler_engine: String,
    /// Pooling mode: `"transaction"` (default, Neon/Vercel recommended) or `"session"`.
    pub pool_mode: String,
    /// Maximum server connections per database pool (`5..=100`, default `20`).
    pub default_pool_size: i32,
    /// Independent gateway leaf certificate PEM (kept separate from internal DB TLS).
    pub gateway_cert_pem: Option<String>,
    /// AES-256-GCM encrypted gateway leaf private key PEM.
    pub gateway_key_encrypted: Option<String>,
    /// Lowercase SHA-256 hex fingerprint of the gateway certificate DER.
    pub gateway_cert_fingerprint: Option<String>,
    /// JSON-serialized `Vec<String>` of SANs on the gateway certificate.
    pub gateway_cert_sans: Option<String>,
    /// Expiration timestamp of the gateway certificate.
    pub gateway_cert_not_after: Option<DBDateTime>,
    /// Monotonic desired configuration version to prevent stale reconcile overwrites.
    pub config_version: i64,
    /// Last reconciliation/bind error observed by the gateway (cleared when healthy).
    pub last_error: Option<String>,
    /// Optional custom FQDN provisioned via `webcasa-dns` (DNS-Only A/AAAA).
    pub managed_dns_hostname: Option<String>,
    /// DNS record type managed for `managed_dns_hostname` (`"A"` or `"AAAA"`).
    pub managed_dns_record_type: Option<String>,
    /// Target IP address written to `managed_dns_hostname`.
    pub managed_dns_target_ip: Option<String>,
    pub created_at: DBDateTime,
    pub updated_at: DBDateTime,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {
    #[sea_orm(
        belongs_to = "super::external_services::Entity",
        from = "Column::ServiceId",
        to = "super::external_services::Column::Id",
        on_update = "NoAction",
        on_delete = "Cascade"
    )]
    ExternalService,
}

impl Related<super::external_services::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::ExternalService.def()
    }
}

#[async_trait]
impl ActiveModelBehavior for ActiveModel {
    async fn before_save<C>(mut self, _db: &C, insert: bool) -> Result<Self, DbErr>
    where
        C: ConnectionTrait,
    {
        let now = chrono::Utc::now();
        if insert {
            if self.created_at.is_not_set() {
                self.created_at = Set(now);
            }
            if self.updated_at.is_not_set() {
                self.updated_at = Set(now);
            }
        } else {
            self.updated_at = Set(now);
        }
        Ok(self)
    }
}
