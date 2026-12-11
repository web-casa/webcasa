// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Typed domain errors for Web.Casa AI Ops Memory and external embedding configuration.

use axum::http::StatusCode;
use webcasa_core::problemdetails::{self, Problem};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum OpsMemoryError {
    #[error("Ops memory record {memory_id} was not found")]
    NotFound { memory_id: i32 },

    #[error("Invalid ops memory input ({field}): {reason}")]
    Validation { field: &'static str, reason: String },

    #[error("Access denied for ops memory scope '{scope}': {reason}")]
    Forbidden { scope: String, reason: String },

    #[error("Embedding endpoint '{url}' is blocked by outbound security policy: {reason}")]
    BlockedEndpoint { url: String, reason: String },

    #[error("External embedding request failed for '{endpoint}': {reason}")]
    EmbeddingProvider { endpoint: String, reason: String },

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

impl From<OpsMemoryError> for Problem {
    fn from(error: OpsMemoryError) -> Self {
        match error {
            OpsMemoryError::NotFound { .. } => problemdetails::new(StatusCode::NOT_FOUND)
                .with_title("Ops Memory Not Found")
                .with_detail(error.to_string()),
            OpsMemoryError::Validation { .. } | OpsMemoryError::BlockedEndpoint { .. } => {
                problemdetails::new(StatusCode::BAD_REQUEST)
                    .with_title("Invalid Ops Memory Request")
                    .with_detail(error.to_string())
            }
            OpsMemoryError::Forbidden { .. } => problemdetails::new(StatusCode::FORBIDDEN)
                .with_title("Ops Memory Access Denied")
                .with_detail(error.to_string()),
            OpsMemoryError::EmbeddingProvider { .. } => {
                problemdetails::new(StatusCode::BAD_GATEWAY)
                    .with_title("External Embedding Provider Error")
                    .with_detail(error.to_string())
            }
            OpsMemoryError::Crypto { operation, .. } => {
                tracing::error!(operation, "Ops memory crypto error");
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("Ops Memory Credential Error")
                    .with_detail(format!("Could not complete '{operation}'; check server logs."))
            }
            OpsMemoryError::Database { operation, source } => {
                tracing::error!(operation, %source, "Ops memory database error");
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("Ops Memory Storage Error")
                    .with_detail(format!("Database operation '{operation}' failed."))
            }
        }
    }
}

/// Typed domain errors for high-level Web.Casa MCP operational advisory tools
/// (`webcasa_project_diagnose`, `webcasa_verify_production`, `webcasa_deploy_plan`).
#[derive(Debug, Error)]
pub enum OpsAdvisorError {
    #[error("Project {project_id} was not found")]
    ProjectNotFound { project_id: i32 },

    #[error("Environment {environment_id} was not found for project {project_id}")]
    EnvironmentNotFound {
        project_id: i32,
        environment_id: i32,
    },

    #[error("Deployment {deployment_id} was not found for project {project_id}")]
    DeploymentNotFound {
        project_id: i32,
        deployment_id: i32,
    },

    #[error("Invalid ops advisor input ({field}): {reason}")]
    Validation { field: &'static str, reason: String },

    #[error("Access denied for ops advisor scope '{scope}': {reason}")]
    Forbidden { scope: String, reason: String },

    #[error("Database failure during '{operation}': {source}")]
    Database {
        operation: &'static str,
        #[source]
        source: sea_orm::DbErr,
    },

    #[error("Ops memory lookup failed: {0}")]
    Memory(#[from] OpsMemoryError),

    #[error("SSH server lookup failed: {0}")]
    Ssh(#[from] webcasa_ssh::error::SshServerError),
}
