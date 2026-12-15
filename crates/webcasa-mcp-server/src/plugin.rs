// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use axum::{
    routing::{get, post},
    Router,
};
use utoipa::openapi::OpenApi;
use utoipa::OpenApi as OpenApiTrait;
use webcasa_config::ConfigService;
use webcasa_core::plugin::{
    PluginContext, PluginError, PluginRoutes, ServiceRegistrationContext, TempsPlugin,
};
use webcasa_database::DbConnection;

use crate::approval::{
    approve_ai_action, list_ai_approvals, reject_ai_action, AiApprovalService, AiApprovalsApiDoc,
};
use crate::proposal::ProposalStore;
use crate::McpHandlerState;

/// MCP server plugin (ADR-039) + Phase 1 persistent AI approval queue.
///
/// Registers [`McpHandlerState`] so `console.rs` attaches the root-level MCP
/// routes (`/mcp`, `/mcp/tools`) BEFORE `/api`, and exposes `/api/ai/approvals`
/// through `configure_routes` for out-of-band human approval of guarded AI writes.
pub struct McpServerPlugin;

impl McpServerPlugin {
    pub fn new() -> Self {
        Self
    }
}

impl Default for McpServerPlugin {
    fn default() -> Self {
        Self::new()
    }
}

impl TempsPlugin for McpServerPlugin {
    fn name(&self) -> &'static str {
        "mcp-server"
    }

    fn register_services<'a>(
        &'a self,
        context: &'a ServiceRegistrationContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            let config_service = context.require_service::<ConfigService>();
            let audit_service = context.require_service::<dyn webcasa_core::AuditLogger>();
            let db = context.require_service::<DbConnection>();
            let encryption = context.require_service::<webcasa_core::EncryptionService>();
            let sensitive_action_authorizer =
                context.require_service::<dyn webcasa_core::SensitiveActionAuthorizer>();
            let write_api_tools =
                context.require_service::<webcasa_ai_api_tools::WriteApiToolsHandle>();

            let approval_service = Arc::new(AiApprovalService::new(
                db,
                encryption,
                audit_service.clone(),
                sensitive_action_authorizer,
                write_api_tools,
            ));

            let state = Arc::new(McpHandlerState {
                virtual_cli: std::sync::OnceLock::new(),
                config_service,
                proposals: Arc::new(ProposalStore::new()),
                audit_service,
                approval_service: Some(approval_service.clone()),
                extensions: arc_swap::ArcSwap::from_pointee(Vec::new()),
                telemetry: Arc::new(crate::diagnostics::McpTelemetryTracker::new()),
            });

            context.register_service(approval_service);
            context.register_service(state);

            tracing::debug!("MCP server plugin services and AI approval queue registered");
            Ok(())
        })
    }

    fn initialize_plugin_services<'a>(
        &'a self,
        context: &'a PluginContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            let state = context.require_service::<McpHandlerState>();
            let approval_service = context.require_service::<AiApprovalService>();

            if let Err(err) = approval_service.recover_in_flight_on_startup().await {
                tracing::warn!(
                    %err,
                    "Failed to run AI approval startup crash recovery"
                );
            }

            let _ = state
                .virtual_cli
                .set(Arc::new(crate::virtual_cli::VirtualCli {
                    api_tools: context.require_service::<webcasa_ai_api_tools::ApiToolsHandle>(),
                    write_api_tools: context
                        .require_service::<webcasa_ai_api_tools::WriteApiToolsHandle>(),
                    proposals: state.proposals.clone(),
                    audit_service: state.audit_service.clone(),
                    approval_service: Some(approval_service),
                }));
            Ok(())
        })
    }

    fn configure_routes(&self, context: &PluginContext) -> Option<PluginRoutes> {
        let approval_service = context.require_service::<AiApprovalService>();
        let mcp_state = context.require_service::<McpHandlerState>();
        let approvals_router: Router = Router::new()
            .route("/ai/approvals", get(list_ai_approvals))
            .route("/ai/approvals/{id}/approve", post(approve_ai_action))
            .route("/ai/approvals/{id}/reject", post(reject_ai_action))
            .with_state(approval_service);
        let diagnostics_router: Router = Router::new()
            .route(
                "/ai/mcp/diagnostics",
                get(crate::diagnostics::get_mcp_diagnostics),
            )
            .route(
                "/ai/mcp/selftest",
                post(crate::diagnostics::run_mcp_selftest),
            )
            .with_state(mcp_state);
        Some(PluginRoutes::new(
            approvals_router.merge(diagnostics_router),
        ))
    }

    fn openapi_schema(&self) -> Option<OpenApi> {
        let mut doc = <AiApprovalsApiDoc as OpenApiTrait>::openapi();
        doc.merge(<crate::diagnostics::McpDiagnosticsApiDoc as OpenApiTrait>::openapi());
        Some(doc)
    }
}
