// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `TempsPlugin` wiring for `webcasa-mcp`:
//! - Phase 1 (`register_services`): registers [`OpsMemoryService`].
//! - Phase 2 (`initialize_plugin_services`): registers [`WebcasaMcpExtension`]
//!   onto `temps_mcp_server::McpHandlerState` via `ArcSwap` (failing fast if any
//!   tool name collides with built-in or previously registered tools).
//! - Routes & OpenAPI: exposes `/ops-memory/*` endpoints and `OpsMemoryApiDoc`.

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use sea_orm::DatabaseConnection;
use webcasa_config::ConfigService;
use webcasa_core::plugin::{
    PluginContext, PluginError, PluginRoutes, ServiceRegistrationContext, TempsPlugin,
};
use webcasa_core::{AuditLogger, EncryptionService, ProjectAccessChecker};
use webcasa_deployment_logs::LogService;
use webcasa_mcp_server::McpHandlerState;
use utoipa::openapi::OpenApi;
use utoipa::OpenApi as OpenApiTrait;
use webcasa_ssh::service::SshServerService;

use crate::advisor::OpsAdvisorService;
use crate::deploy_intent::{
    get_project_diagnostic_bundle, plan_deployment_intent, DeployIntentApiDoc, DeployIntentState,
};
use crate::extension::WebcasaMcpExtension;
use crate::handlers::{configure_routes, OpsMemoryApiDoc, OpsMemoryAppState};
use crate::memory::OpsMemoryService;

pub struct WebcasaMcpPlugin;

impl WebcasaMcpPlugin {
    pub fn new() -> Self {
        Self
    }
}

impl Default for WebcasaMcpPlugin {
    fn default() -> Self {
        Self::new()
    }
}

impl TempsPlugin for WebcasaMcpPlugin {
    fn name(&self) -> &'static str {
        "webcasa-mcp"
    }

    fn register_services<'a>(
        &'a self,
        context: &'a ServiceRegistrationContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            let db = context.require_service::<DatabaseConnection>();
            let encryption = context.require_service::<EncryptionService>();
            let service = Arc::new(OpsMemoryService::new(db, encryption));
            context.register_service(service);
            tracing::debug!("webcasa-mcp: OpsMemoryService registered");
            Ok(())
        })
    }

    fn initialize_plugin_services<'a>(
        &'a self,
        context: &'a PluginContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            let db = context.require_service::<DatabaseConnection>();
            let encryption = context.require_service::<EncryptionService>();
            let log_service = context.require_service::<LogService>();
            let mcp_state = context.require_service::<McpHandlerState>();
            let ssh_service = context.require_service::<SshServerService>();
            let memory_service = context.require_service::<OpsMemoryService>();
            let audit_service = context.require_service::<dyn AuditLogger>();
            let project_access_checker = context.get_service::<dyn ProjectAccessChecker>();
            let config_service = context.require_service::<ConfigService>();
            let local_proxy_addr = config_service.get_server_config().address.clone();

            let advisor_service = Arc::new(OpsAdvisorService::new(
                db,
                encryption,
                log_service,
                memory_service.clone(),
                ssh_service.clone(),
                local_proxy_addr,
            ));

            let extension = Arc::new(WebcasaMcpExtension::new(
                ssh_service,
                memory_service,
                advisor_service,
                audit_service,
                project_access_checker,
            ));

            mcp_state.register_extension(extension).map_err(|e| {
                PluginError::InitializationFailed(format!(
                    "plugin '{}' failed to register Web.Casa MCP tool extension: {e}",
                    self.name()
                ))
            })?;

            tracing::info!("webcasa-mcp: registered 8 MCP extension tools onto McpHandlerState");
            Ok(())
        })
    }

    fn configure_routes(&self, context: &PluginContext) -> Option<PluginRoutes> {
        let db = context.require_service::<DatabaseConnection>();
        let encryption = context.require_service::<EncryptionService>();
        let log_service = context.require_service::<LogService>();
        let ssh_service = context.require_service::<SshServerService>();
        let memory_service = context.require_service::<OpsMemoryService>();
        let audit_service = context.require_service::<dyn AuditLogger>();
        let project_access_checker = context.get_service::<dyn ProjectAccessChecker>();
        let config_service = context.require_service::<ConfigService>();
        let local_proxy_addr = config_service.get_server_config().address.clone();

        let advisor_service = Arc::new(OpsAdvisorService::new(
            db.clone(),
            encryption,
            log_service,
            memory_service.clone(),
            ssh_service,
            local_proxy_addr,
        ));

        let memory_state = Arc::new(OpsMemoryAppState {
            memory_service,
            audit_service,
            project_access_checker: project_access_checker.clone(),
        });
        let deploy_intent_state = Arc::new(DeployIntentState {
            db,
            advisor_service,
            project_access_checker,
        });

        let intent_router = axum::Router::new()
            .route(
                "/projects/{project_id}/diagnostic-bundle",
                axum::routing::get(get_project_diagnostic_bundle),
            )
            .route(
                "/deployments/plan",
                axum::routing::post(plan_deployment_intent),
            )
            .with_state(deploy_intent_state);

        let router = configure_routes().with_state(memory_state).merge(intent_router);
        Some(PluginRoutes::new(router))
    }

    fn openapi_schema(&self) -> Option<OpenApi> {
        let mut doc = <OpsMemoryApiDoc as OpenApiTrait>::openapi();
        doc.merge(<DeployIntentApiDoc as OpenApiTrait>::openapi());
        Some(doc)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plugin_name_is_stable() {
        assert_eq!(WebcasaMcpPlugin::new().name(), "webcasa-mcp");
    }
}
