// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! # temps-mcp-server
//!
//! Axum-native MCP (Model Context Protocol) server for Temps, per ADR-039.
//!
//! ## Architecture
//!
//! MCP routes live at the ROOT of the HTTP listener — not under `/api` — so
//! the CLI wizard's unauthenticated probe (`GET /mcp/tools`) works without
//! requiring an API key.  The plugin therefore registers its state in the
//! service registry and leaves `configure_routes`/`configure_public_routes`
//! returning `None`.  `console.rs` calls [`build_mcp_routers`] after plugin
//! initialisation and merges the result into `public_app` at root level.
//!
//! ## Propose-then-confirm
//!
//! Write tools never execute immediately.  They create a [`proposal::Proposal`]
//! token and return it to the LLM, which shows the token to the human.  The
//! human approves via `confirm_action { token }`, which is the only path that
//! executes the mutation.  Tokens expire after 5 minutes and are single-use.
//!
//! ## Feature flag
//!
//! The entire server is gated behind `AppSettings.mcp_server.enabled`
//! (default: `false`).  `GET /mcp/tools` returns `404` when the flag is off,
//! signalling the wizard that MCP is not yet configured on this instance.

pub mod approval;
pub mod audit;
pub mod diagnostics;
pub mod error;
pub mod handlers;
pub mod plugin;
pub mod proposal;
pub mod protocol;
pub mod registry;
mod virtual_cli;

use std::collections::HashSet;
use std::sync::Arc;

use arc_swap::ArcSwap;
use async_trait::async_trait;
use axum::{
    routing::{delete, get, post},
    Router,
};
use webcasa_authz::AuthContext;
use webcasa_config::ConfigService;
use webcasa_core::RequestMetadata;

pub use plugin::McpServerPlugin;
pub use webcasa_ai_api_tools::AiActionRiskTier;

use error::McpError;
use proposal::ProposalStore;
use protocol::{McpTool, McpToolResult};

/// Pluggable MCP tool provider registered by downstream Web.Casa crates (e.g. `webcasa-mcp`).
#[async_trait]
pub trait McpToolExtension: Send + Sync {
    /// Return the tools advertised by this extension for the given effective write mode.
    /// Read-only tools are always returned; write-capable tools are only returned when
    /// `write_enabled` is `true`.
    fn tools(&self, write_enabled: bool) -> Vec<McpTool>;

    /// Authoritative risk tier for a tool owned by this extension.
    /// Defaults to fail-closed [`webcasa_ai_api_tools::AiActionRiskTier::GuardedWrite`].
    fn tool_risk_tier(&self, _name: &str) -> webcasa_ai_api_tools::AiActionRiskTier {
        webcasa_ai_api_tools::AiActionRiskTier::GuardedWrite
    }

    /// Optional target project ID extracted from tool arguments, used by
    /// `McpHandlerState` to enforce `ApiKeyScope` confinement uniformly across
    /// all extensions.
    fn target_project_id(&self, _name: &str, args: &serde_json::Value) -> Option<i32> {
        args.get("project_id")
            .and_then(serde_json::Value::as_i64)
            .and_then(|v| i32::try_from(v).ok())
    }

    /// Execute a tool owned by this extension.
    async fn call_tool(
        &self,
        name: &str,
        args: &serde_json::Value,
        auth: &AuthContext,
        metadata: &RequestMetadata,
        write_enabled: bool,
    ) -> Result<McpToolResult, McpError>;
}

/// Reserved built-in MCP tool names, including legacy `temps` / `temps_write` aliases
/// so no extension can hijack either the primary `webcasa*` surface or legacy calls.
const BUILTIN_TOOL_NAMES: &[&str] = &[
    "webcasa",
    "webcasa_write",
    "temps",
    "temps_write",
    "confirm_action",
];

/// Shared state injected into every MCP handler.
pub struct McpHandlerState {
    pub(crate) virtual_cli: std::sync::OnceLock<Arc<virtual_cli::VirtualCli>>,
    pub config_service: Arc<ConfigService>,
    /// In-memory store for propose-then-confirm tokens.
    pub proposals: Arc<ProposalStore>,
    /// Audit sink for confirmed virtual CLI writes.
    pub audit_service: Arc<dyn webcasa_core::AuditLogger>,
    /// Persistent out-of-band human approval service for guarded AI writes.
    pub approval_service: Option<Arc<approval::AiApprovalService>>,
    /// Dynamically registered MCP tool extensions (thread-safe, test-isolated).
    pub(crate) extensions: ArcSwap<Vec<Arc<dyn McpToolExtension>>>,
    /// Bounded in-memory telemetry for live MCP handshake, tool call, and skill detection.
    pub telemetry: Arc<diagnostics::McpTelemetryTracker>,
}

impl McpHandlerState {
    /// Register an MCP tool extension, rejecting any tool name collision with
    /// built-in tools (`temps`, `temps_write`, `confirm_action`) or previously
    /// registered extensions.
    pub fn register_extension(
        &self,
        extension: Arc<dyn McpToolExtension>,
    ) -> Result<(), McpError> {
        let candidate_tools = extension.tools(true);
        let mut seen: HashSet<String> = BUILTIN_TOOL_NAMES
            .iter()
            .map(|s| (*s).to_string())
            .collect();

        let current = self.extensions.load();
        for existing in current.iter() {
            for tool in existing.tools(true) {
                seen.insert(tool.name);
            }
        }

        let mut new_names = HashSet::new();
        for tool in candidate_tools {
            if seen.contains(&tool.name) || !new_names.insert(tool.name.clone()) {
                return Err(McpError::Config(format!(
                    "Duplicate MCP tool name '{}' refused during extension registration",
                    tool.name
                )));
            }
        }

        let mut next: Vec<Arc<dyn McpToolExtension>> = (**current).clone();
        next.push(extension);
        self.extensions.store(Arc::new(next));
        Ok(())
    }

    /// Collect all advertised tools (built-in + registered extensions) for the
    /// requested groups and effective write mode.
    pub fn collect_tools(&self, requested_groups: &[String], write_enabled: bool) -> Vec<McpTool> {
        let mut tools = registry::collect_tools(requested_groups, write_enabled);
        let exts = self.extensions.load();
        for ext in exts.iter() {
            tools.extend(ext.tools(write_enabled));
        }
        tools
    }
}

/// The two sub-routers returned by [`build_mcp_routers`].
///
/// Both are fully state-bound (`Router<()>`) so they can be merged into any
/// other Axum router.
pub struct McpRouters {
    /// `GET /mcp/tools` — no auth required; safe to merge into any surface.
    pub public: Router,
    /// `POST /mcp`, `GET /mcp`, `DELETE /mcp` — require Bearer auth.
    ///
    /// The caller MUST apply the plugin middleware stack (which includes
    /// `auth_middleware`) to this router before merging it into the app.
    pub authenticated: Router,
}

/// Build the root-level MCP routers from the registered handler state.
///
/// Call this from `console.rs` after `plugin_manager.initialize_plugins()`.
/// The `authenticated` router still needs the middleware stack applied:
///
/// ```ignore
/// let mcp = temps_mcp_server::build_mcp_routers(state);
/// let auth_mcp = plugin_manager.apply_middleware_to_router(
///     mcp.authenticated,
///     plugin_manager.get_middleware(),
/// );
/// public_app = Router::new()
///     .merge(mcp.public)
///     .merge(auth_mcp)
///     .merge(public_app);
/// ```
pub fn build_mcp_routers(state: Arc<McpHandlerState>) -> McpRouters {
    // Public probe — no auth, no permission check.
    let public = Router::new()
        .route("/mcp/tools", get(handlers::tools_probe_handler))
        .with_state(state.clone());

    // Authenticated MCP endpoints — auth middleware is applied by the caller.
    let authenticated = Router::new()
        .route("/mcp", post(handlers::mcp_post_handler))
        .route("/mcp", get(handlers::mcp_get_handler))
        .route("/mcp", delete(handlers::mcp_delete_handler))
        .with_state(state);

    McpRouters {
        public,
        authenticated,
    }
}
