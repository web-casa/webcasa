// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Typed domain errors for agentless SSH server management and action approvals.

use axum::http::StatusCode;
use webcasa_core::problemdetails::{self, Problem};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum SshServerError {
    #[error("SSH server {server_id} was not found")]
    NotFound { server_id: i32 },

    #[error("SSH action approval '{approval_id}' was not found")]
    ApprovalNotFound { approval_id: String },

    #[error("SSH server conflict for '{identifier}': {reason}")]
    Conflict { identifier: String, reason: String },

    #[error("Invalid SSH server input ({field}): {reason}")]
    Validation { field: &'static str, reason: String },

    #[error("Host '{host}' cannot be connected to over SSH from this control plane")]
    BlockedTarget { host: String },

    #[error("SSH host key is not verified for server {server_id}; probe and confirm the fingerprint first")]
    HostKeyUnverified { server_id: i32 },

    #[error("SSH host key mismatch for server {server_id}: expected '{expected}', server presented '{presented}'")]
    HostKeyMismatch {
        server_id: i32,
        expected: String,
        presented: String,
    },

    #[error("SSH connection or authentication failed for server '{target}': {reason}")]
    ConnectionFailed { target: String, reason: String },

    #[error("SSH operation '{operation}' timed out after {secs}s for '{target}'")]
    TimedOut {
        target: String,
        operation: &'static str,
        secs: u64,
    },

    #[error("SSH action approval '{approval_id}' cannot be processed in state '{state}': {reason}")]
    ApprovalStateConflict {
        approval_id: String,
        state: String,
        reason: String,
    },

    #[error("Too many concurrent SSH sessions ({limit} active); try again shortly")]
    ConcurrencyLimited { limit: usize },

    #[error("Too many concurrent SSH live log streams on server {server_id} ({limit} active); close an existing stream and try again")]
    ServerLogStreamLimited { server_id: i32, limit: usize },

    #[error("Rate limit exceeded for '{operation}'; retry after {retry_after_secs}s")]
    RateLimited {
        operation: &'static str,
        retry_after_secs: u64,
    },

    #[error("Credential encryption/decryption failed during '{operation}': {reason}")]
    Crypto {
        operation: &'static str,
        reason: String,
    },

    #[error("Database failure during '{operation}': {source}")]
    Database {
        operation: &'static str,
        #[source]
        source: sea_orm::DbErr,
    },
}

impl From<SshServerError> for Problem {
    fn from(error: SshServerError) -> Self {
        match error {
            SshServerError::NotFound { .. } | SshServerError::ApprovalNotFound { .. } => {
                problemdetails::new(StatusCode::NOT_FOUND)
                    .with_title("SSH Resource Not Found")
                    .with_detail(error.to_string())
            }
            SshServerError::Validation { .. } => problemdetails::new(StatusCode::BAD_REQUEST)
                .with_title("Invalid SSH Request")
                .with_detail(error.to_string()),
            SshServerError::BlockedTarget { .. } => problemdetails::new(StatusCode::BAD_REQUEST)
                .with_title("Cannot Connect To This Host")
                .with_detail(error.to_string()),
            SshServerError::Conflict { .. }
            | SshServerError::HostKeyUnverified { .. }
            | SshServerError::HostKeyMismatch { .. }
            | SshServerError::ApprovalStateConflict { .. } => {
                problemdetails::new(StatusCode::CONFLICT)
                    .with_title("SSH State Conflict")
                    .with_detail(error.to_string())
            }
            SshServerError::ConcurrencyLimited { .. }
            | SshServerError::ServerLogStreamLimited { .. }
            | SshServerError::RateLimited { .. } => {
                problemdetails::new(StatusCode::TOO_MANY_REQUESTS)
                    .with_title("SSH Rate Or Concurrency Limit Reached")
                    .with_detail(error.to_string())
            }
            // Deliberately generalize connection/timeout details externally so SSH errors
            // cannot be used as an internal port-scanning or topology oracle.
            SshServerError::ConnectionFailed { .. } | SshServerError::TimedOut { .. } => {
                problemdetails::new(StatusCode::BAD_GATEWAY)
                    .with_title("SSH Connection Failed")
                    .with_detail(
                        "Could not complete the SSH operation against the configured host. \
                         Verify reachability, port, host key, and credentials, and check server logs.",
                    )
            }
            SshServerError::Crypto { operation, .. } => {
                tracing::error!(operation, "SSH credential crypto error");
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("SSH Credential Error")
                    .with_detail(format!("Could not complete '{operation}'; check server logs."))
            }
            SshServerError::Database { operation, source } => {
                tracing::error!(operation, %source, "SSH database error");
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("SSH Storage Error")
                    .with_detail(format!("Database operation '{operation}' failed."))
            }
        }
    }
}
