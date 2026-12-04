// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Web.Casa agentless SSH server management crate.

pub mod client;
pub mod error;
pub mod handlers;
pub mod plugin;
pub mod policy;
pub mod service;

pub use client::{
    ProbedHostKey, RemoteCommandResult, RemoteContainerSummary, RemoteDockerAction,
    ServerInspection, SshClientPool,
};
pub use error::SshServerError;
pub use plugin::WebcasaSshPlugin;
pub use policy::{resolve_ssh_target, SecretRedactor};
pub use service::{
    CreateSshServerInput, SshActionApprovalView, SshAuthType, SshServerService, SshServerView,
    UpdateSshServerInput,
};
