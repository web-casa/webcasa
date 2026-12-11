// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Node pairing code types and no-op pairing initiator stub (WireGuard mesh
//! pairing is disabled in this build).

use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;

use base64::Engine;
use rand::RngExt;
use sea_orm::DatabaseConnection;
use serde::{Deserialize, Serialize};
use webcasa_core::EncryptionService;
use tracing::debug;

#[derive(Debug, thiserror::Error)]
pub enum PairingError {
    #[error("failed to encode pairing code: {0}")]
    Encode(String),
    #[error("failed to decode pairing code: {0}")]
    Decode(String),
}

/// Random 16-byte pairing identifier.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PairingId([u8; 16]);

impl PairingId {
    pub fn generate() -> Result<Self, PairingError> {
        let bytes: [u8; 16] = rand::rng().random();
        Ok(Self(bytes))
    }

    pub fn to_base64url(&self) -> String {
        base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(self.0)
    }
}

/// Random 32-byte pairing secret.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PairingSecret([u8; 32]);

impl PairingSecret {
    pub fn generate() -> Result<Self, PairingError> {
        let bytes: [u8; 32] = rand::rng().random();
        Ok(Self(bytes))
    }

    pub fn to_base64url(&self) -> String {
        base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(self.0)
    }
}

/// Self-contained pairing payload handed to a worker during enrollment.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PairingCode {
    pub id: String,
    pub secret: String,
    pub name: String,
    pub control_plane_public_key: String,
    pub control_plane_endpoint: Option<SocketAddr>,
    pub control_plane_address: Ipv4Addr,
    pub node_address: Ipv4Addr,
    pub node_endpoint: SocketAddr,
    pub prefix_len: u8,
    pub listen_port: u16,
    pub node_api_port: u16,
    pub ca_fingerprint: String,
    pub join_token: String,
    pub expires_at: i64,
}

impl PairingCode {
    pub fn encode(&self) -> Result<String, PairingError> {
        let json =
            serde_json::to_vec(self).map_err(|error| PairingError::Encode(error.to_string()))?;
        Ok(base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(json))
    }

    pub fn decode(encoded: &str) -> Result<Self, PairingError> {
        let bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
            .decode(encoded.trim())
            .map_err(|error| PairingError::Decode(error.to_string()))?;
        serde_json::from_slice(&bytes).map_err(|error| PairingError::Decode(error.to_string()))
    }
}

/// Start dialing waiting pairings. No-op when WireGuard mesh is disabled.
pub fn spawn_pairing_initiator(_db: Arc<DatabaseConnection>, _encryption: Arc<EncryptionService>) {
    debug!("WireGuard mesh pairing initiator is disabled in this build");
}
