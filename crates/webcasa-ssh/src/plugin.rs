// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `TempsPlugin` wiring for `webcasa-ssh`.

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

use sea_orm::DatabaseConnection;
use webcasa_core::plugin::{
    PluginContext, PluginError, PluginRoutes, ServiceRegistrationContext, TempsPlugin,
};
use webcasa_core::{AuditLogger, EncryptionService};
use utoipa::openapi::OpenApi;
use utoipa::OpenApi as OpenApiTrait;

use crate::handlers::{configure_routes, SshAppState, SshServersApiDoc};
use crate::service::SshServerService;

pub struct WebcasaSshPlugin;

impl WebcasaSshPlugin {
    pub fn new() -> Self {
        Self
    }
}

impl Default for WebcasaSshPlugin {
    fn default() -> Self {
        Self::new()
    }
}

impl TempsPlugin for WebcasaSshPlugin {
    fn name(&self) -> &'static str {
        "webcasa-ssh"
    }

    fn register_services<'a>(
        &'a self,
        context: &'a ServiceRegistrationContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            let db = context.require_service::<DatabaseConnection>();
            let encryption = context.require_service::<EncryptionService>();
            let service = Arc::new(SshServerService::new(db, encryption));
            context.register_service(service);
            tracing::debug!("webcasa-ssh: SshServerService registered");
            Ok(())
        })
    }

    fn configure_routes(&self, context: &PluginContext) -> Option<PluginRoutes> {
        let service = context.require_service::<SshServerService>();
        let audit_service = context.require_service::<dyn AuditLogger>();

        if let Some(refresher) =
            context.get_service::<dyn webcasa_core::route_table::RouteTableRefresher>()
        {
            service.set_route_refresher(refresher);
        }

        // Recover any abandoned `'approved'` actions from a prior restart without replaying,
        // then periodically expire stale pending approvals and scrub their encrypted payloads.
        let sweeper = service.clone();
        tokio::spawn(async move {
            if let Err(err) = sweeper.recover_abandoned_approvals().await {
                tracing::warn!(%err, "Failed to recover abandoned SSH action approvals on startup");
            }
            let mut interval = tokio::time::interval(Duration::from_secs(60));
            loop {
                interval.tick().await;
                if let Err(err) = sweeper.sweep_expired_approvals().await {
                    tracing::warn!(%err, "Failed to sweep expired SSH action approvals");
                }
            }
        });

        let state = Arc::new(SshAppState {
            service,
            audit_service,
        });
        let router = configure_routes().with_state(state);
        Some(PluginRoutes::new(router))
    }

    fn openapi_schema(&self) -> Option<OpenApi> {
        Some(<SshServersApiDoc as OpenApiTrait>::openapi())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plugin_name_is_stable() {
        assert_eq!(WebcasaSshPlugin::new().name(), "webcasa-ssh");
    }
}
