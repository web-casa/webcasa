// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Web.Casa AI-native MCP ops tools and Turso `F32_BLOB(384)` vector memory.

pub mod advisor;
pub mod deploy_intent;
pub mod embedding;
pub mod error;
pub mod extension;
pub mod handlers;
pub mod memory;
pub mod plugin;
pub mod scope;

pub use advisor::OpsAdvisorService;
pub use extension::WebcasaMcpExtension;
pub use memory::OpsMemoryService;
pub use plugin::WebcasaMcpPlugin;
