// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Web.Casa agentless SSH server management crate.

pub mod client;
pub mod compose;
pub mod deployer;
pub mod error;
pub mod handlers;
pub mod health;
pub mod plugin;
pub mod policy;
pub mod service;

pub use client::{
    ListeningPortSummary, ListeningPortsStatus, ProbedHostKey, RemoteCommandResult,
    RemoteContainerSummary, RemoteDockerAction, ServerInspection, SshClientPool, SshPtyEvent,
    SshPtyHandle, SshPtyInput,
};
pub use compose::{SshComposeDriver, SshPreparedCompose};
pub use deployer::SshContainerDeployer;
pub use error::SshServerError;
pub use health::{SshContainerInspectOutcome, SshHostInspectResult};
pub use plugin::WebcasaSshPlugin;
pub use policy::{
    is_host_key_deployable, normalize_fingerprint, resolve_ssh_published_bind_ip,
    resolve_ssh_target, resolve_ssh_targets, shell_escape_single_quoted, ResolvedSshBindIp,
    SecretRedactor,
};
pub use service::{
    CreateSshServerInput, DeployableSshTarget, SshActionApprovalView, SshAuthType,
    SshConnectionErrorCode, SshConnectionTestOutcome, SshServerDeletionPreview, SshServerService,
    SshServerView, TestSshConnectionInput, UpdateSshServerInput,
};
