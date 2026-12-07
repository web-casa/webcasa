// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Web.Casa agentless SSH server management crate.

pub mod client;
pub mod deployer;
pub mod error;
pub mod handlers;
pub mod plugin;
pub mod policy;
pub mod service;

pub use client::{
    ProbedHostKey, RemoteCommandResult, RemoteContainerSummary, RemoteDockerAction,
    ServerInspection, SshClientPool,
};
pub use deployer::SshContainerDeployer;
pub use error::SshServerError;
pub use plugin::WebcasaSshPlugin;
pub use policy::{
    is_host_key_deployable, normalize_fingerprint, resolve_ssh_target, resolve_ssh_targets,
    shell_escape_single_quoted, SecretRedactor,
};
pub use service::{
    CreateSshServerInput, DeployableSshTarget, SshActionApprovalView, SshAuthType,
    SshServerService, SshServerView, UpdateSshServerInput,
};
