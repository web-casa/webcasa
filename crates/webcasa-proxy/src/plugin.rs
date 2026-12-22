// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use webcasa_core::plugin::{
    PluginContext, PluginError, PluginRoutes, ServiceRegistrationContext, TempsPlugin,
};
use webcasa_database::DbConnection;
use utoipa::openapi::OpenApi;
use utoipa::OpenApi as OpenApiTrait;

use crate::{
    handler::handler::LbApiDoc,
    service::{
        ip_access_control_service::IpAccessControlService, lb_service::LbService,
        project_ip_access_service::ProjectIpAccessService, proxy_log_service::ProxyLogService,
    },
};

pub struct ProxyPlugin {
    /// Handle to the ClickHouse proxy-log storage's `RetentionResolver` slot,
    /// captured in `register_services` (before the storage is moved into
    /// `Arc<dyn ProxyLogStorage>`) and written into from
    /// `initialize_plugin_services`, which runs only after every plugin has
    /// registered its services. `register_services` runs in
    /// plugin-registration order and this plugin registers before any
    /// later-registered plugin (e.g. one implementing per-project retention)
    /// gets a chance to provide a resolver — same two-phase handoff
    /// `DeploymentsPlugin` uses for `DeploymentGate`.
    retention_resolver_slot: tokio::sync::OnceCell<Arc<webcasa_core::RetentionResolverSlot>>,
    /// Same two-phase handoff as `retention_resolver_slot`, for
    /// `ProjectIpGate`. See the field doc on
    /// `ConsoleApiParams::project_ip_gate_slot` for the security-review
    /// flag on this object — it is authorization-relevant, unlike
    /// `retention_resolver_slot`.
    project_ip_gate_slot: tokio::sync::OnceCell<Arc<webcasa_core::ProjectIpGateSlot>>,
    request_policy_gate_slot: tokio::sync::OnceCell<Arc<webcasa_core::RequestPolicyGateSlot>>,
}

impl TempsPlugin for ProxyPlugin {
    fn name(&self) -> &'static str {
        "proxy"
    }

    fn register_services<'a>(
        &'a self,
        context: &'a ServiceRegistrationContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            // Get database connection
            let db = context.require_service::<DbConnection>();

            let config_service = context.get_service::<webcasa_config::ConfigService>();
            let server_config = config_service.as_ref().map(|cs| cs.get_server_config());

            let retention_slot = context.require_service::<webcasa_core::RetentionResolverSlot>();
            let _ = self.retention_resolver_slot.set(retention_slot);

            let ip_gate_slot = context.require_service::<webcasa_core::ProjectIpGateSlot>();
            let _ = self.project_ip_gate_slot.set(ip_gate_slot.clone());
            let request_policy_slot =
                context.require_service::<webcasa_core::RequestPolicyGateSlot>();
            let _ = self.request_policy_gate_slot.set(request_policy_slot);

            // D9 reads the evidence for promotion from Postgres.
            let shield_evidence = crate::shield::EvidenceStore::Postgres;

            // Create LB service
            let lb_service = Arc::new(LbService::new(db.clone()));

            // ADR 066, I8: the Shield event sink, for events this process
            // receives from elsewhere (workers post theirs to the console).
            let (shield_events, shield_event_writer) =
                crate::shield::ShieldEventStore::new(crate::shield::EventBackend::from_config(
                    db.clone(),
                ));
            tokio::spawn(shield_event_writer.run());

            // Build the proxy-log storage backend (TimescaleDB).
            let proxy_log_storage = crate::storage::build_proxy_log_storage(db.clone());

            // Create Proxy Log service dispatching reads through the selected
            // storage backend.
            let proxy_log_service = Arc::new(ProxyLogService::with_storage(
                db.clone(),
                proxy_log_storage,
            ));

            // Create IP Access Control service
            let ip_access_control_service = Arc::new(IpAccessControlService::new(db.clone()));

            // Per-project / per-environment IP allow/deny lists (management
            // side; enforcement is the gate installed in the proxy slot).
            // Every policy is also checked against the addresses Temps' own
            // uptime monitor connects from, so a list that refuses it says so
            // instead of the monitor reporting a bare 403. Only while the gate
            // the proxy ends up enforcing (resolved after every plugin has
            // registered) decides from these saved lists: behind a plugin's
            // gate they explain nothing.
            let monitor_addresses = server_config
                .as_ref()
                .map(|config| {
                    webcasa_core::uptime_monitor_ip_access::monitor_source_addresses(
                        &config.address,
                        config.tls_address.as_deref(),
                    )
                })
                .unwrap_or_default();
            let project_ip_access_service = Arc::new(
                ProjectIpAccessService::new(db.clone()).with_monitor_addresses(
                    monitor_addresses,
                    ip_gate_slot.clone() as Arc<dyn webcasa_core::ProjectIpGate>,
                ),
            );
            // The status page registers before this plugin and reads the
            // slot when a managed check is refused.
            webcasa_core::uptime_monitor_ip_access::UptimeMonitorIpAccessSlot::get_or_register(
                context,
            )
            .set(project_ip_access_service.clone());

            // ADR 066 D2: fetch the Shield reputation lists and compile
            // them into the snapshots every ingress loads. Every control
            // plane runs this; claims and an advisory lock keep it to one.
            // D9: promote what the fleet's events show, and prune.
            match crate::shield::ShieldSources::new(db.clone()) {
                Ok(sources) => {
                    let sources = match &config_service {
                        Some(config) => sources.with_config(config.clone()),
                        None => sources,
                    };
                    let sources = Arc::new(sources);
                    sources.clone().spawn();
                    let learning =
                        crate::shield::ShieldLearning::new(db.clone(), shield_evidence, sources);
                    let learning = match &config_service {
                        Some(config) => learning.with_config(config.clone()),
                        None => learning,
                    };
                    Arc::new(learning).spawn();
                }
                Err(e) => tracing::warn!(
                    error = %e,
                    "Shield lists will not be fetched: no HTTP client"
                ),
            }

            // ADR 066 I10: the console's Shield tab reads the same backend
            // as the request log.
            let shield_console_service = Arc::new(
                crate::service::shield_console_service::ShieldConsoleService::new(
                    db.clone(),
                    crate::storage::shield_stats::build_shield_stats_storage(db.clone()),
                ),
            );

            // Embedded Turso/SQLite has no TimescaleDB retention policy, so
            // prune expired `proxy_logs` rows hourly in small yielding batches.
            if sea_orm::ConnectionTrait::get_database_backend(db.as_ref())
                == sea_orm::DatabaseBackend::Sqlite
            {
                let retention_worker =
                    crate::service::proxy_log_retention::ProxyLogRetentionWorker::new(db.clone());
                let retention_worker = match &config_service {
                    Some(config) => retention_worker.with_config(config.clone()),
                    None => retention_worker,
                };
                Arc::new(retention_worker).spawn();
            }

            // Register the services for other plugins to use
            context.register_service(shield_console_service);
            context.register_service(lb_service);
            context.register_service(proxy_log_service);
            context.register_service(ip_access_control_service);
            context.register_service(project_ip_access_service);
            context.register_service(shield_events as Arc<dyn webcasa_shield::EventSink>);

            tracing::debug!("Proxy plugin services registered successfully");
            Ok(())
        })
    }

    fn initialize_plugin_services<'a>(
        &'a self,
        context: &'a PluginContext,
    ) -> Pin<Box<dyn Future<Output = Result<(), PluginError>> + Send + 'a>> {
        Box::pin(async move {
            // Runs after every plugin has registered its services, so this is
            // the first point at which an optional plugin-provided
            // RetentionResolver (e.g. from a plugin implementing per-project
            // retention) can actually be found.
            if let Some(slot) = self.retention_resolver_slot.get() {
                if let Some(resolver) = context.get_service::<dyn webcasa_core::RetentionResolver>() {
                    if slot.set(resolver) {
                        tracing::debug!(
                            "proxy: RetentionResolver wired in from a registered plugin"
                        );
                    } else {
                        tracing::warn!(
                            "proxy: RetentionResolver slot was already claimed; \
                             this plugin's resolver was NOT installed. \
                             Check plugin registration order."
                        );
                    }
                }
            }

            // Same handoff for ProjectIpGate. Absent a registered plugin,
            // the slot stays on OpenIpGate — every project remains
            // unrestricted, matching a build with no such plugin present.
            //
            // When neither the bootstrap nor a plugin supplied a gate, install
            // the built-in per-project/environment allow/deny list gate. A
            // plugin gate (e.g. one with its own policy templates) always
            // wins: the slot is write-once, and we only build ours when it is
            // still unclaimed after the plugin lookup.
            if let Some(slot) = self.project_ip_gate_slot.get() {
                if slot.is_claimed() {
                    tracing::debug!(
                        "proxy: ProjectIpGate slot already contains the authoritative \
                         gate constructed by the proxy bootstrap"
                    );
                } else if let Some(gate) = context.get_service::<dyn webcasa_core::ProjectIpGate>() {
                    if slot.set(gate) {
                        tracing::debug!("proxy: ProjectIpGate wired in from a registered plugin");
                    }
                } else {
                    let db = context.require_service::<DbConnection>();
                    let gate = Arc::new(crate::ip_access::ProjectIpAccessGate::new(db));
                    // A failed initial load must not leave the slot open: the
                    // error aborts plugin initialisation, and the slot stays
                    // fail-closed because it is never finished.
                    gate.hydrate().await.map_err(|e| {
                        PluginError::InitializationFailed(format!(
                            "project IP access gate failed to load its rules: {e}"
                        ))
                    })?;
                    gate.spawn_refresh_loop(&tokio::runtime::Handle::current());
                    if slot.set(gate) {
                        tracing::debug!("proxy: built-in project IP access gate installed");
                    }
                }
                slot.finish_registration();
            }
            if let Some(slot) = self.request_policy_gate_slot.get() {
                if let Some(gate) = context.get_service::<dyn webcasa_core::RequestPolicyGate>() {
                    if !slot.set(gate) {
                        tracing::debug!(
                            "proxy: RequestPolicyGate slot already contains the authoritative \
                             gate constructed by the proxy bootstrap"
                        );
                    }
                }
                slot.finish_registration();
            }
            Ok(())
        })
    }

    fn configure_routes(&self, context: &PluginContext) -> Option<PluginRoutes> {
        // Get the required services from the service registry
        let lb_service = context.require_service::<LbService>();
        let proxy_log_service = context.require_service::<ProxyLogService>();
        let project_access_checker = context.get_service::<dyn webcasa_core::ProjectAccessChecker>();
        let ip_access_control_service = context.require_service::<IpAccessControlService>();
        let project_ip_access_service = context.require_service::<ProjectIpAccessService>();
        // ADR 064 D9: the ingress plugin knows which addresses come through a
        // tunnel. Every plugin has registered its services by now.
        if let Some(ways_in) = context.get_service::<dyn webcasa_core::ways_in::EnvironmentWaysIn>() {
            project_ip_access_service.attach_ways_in(ways_in);
        }
        let project_ip_access_state =
            Arc::new(crate::handler::project_ip_access::ProjectIpAccessState {
                service: project_ip_access_service,
                audit_service: context.require_service::<dyn webcasa_core::AuditLogger>(),
                project_access_checker: project_access_checker.clone(),
            });

        let ip_access_control_state =
            Arc::new(crate::handler::ip_access_control::IpAccessControlState {
                service: ip_access_control_service,
                audit_service: context.require_service::<dyn webcasa_core::AuditLogger>(),
            });

        let shield_state = Arc::new(crate::handler::shield::ShieldConsoleState {
            service: context
                .require_service::<crate::service::shield_console_service::ShieldConsoleService>(),
            config_service: context.require_service::<webcasa_config::ConfigService>(),
            audit_service: context.require_service::<dyn webcasa_core::AuditLogger>(),
            project_access_checker: project_access_checker.clone(),
        });

        // Create the app state directly
        let app_state = Arc::new(crate::handler::types::AppState {
            lb_service,
            audit_service: context.require_service::<dyn webcasa_core::AuditLogger>(),
        });

        let proxy_logs_state = Arc::new(crate::handler::proxy_logs::ProxyLogsState {
            service: proxy_log_service,
            project_access_checker,
        });

        // Configure routes with the app state
        let router = crate::handler::handler::configure_routes()
            .with_state(app_state)
            .merge(crate::handler::proxy_logs::create_routes().with_state(proxy_logs_state))
            .merge(
                crate::handler::ip_access_control::create_routes()
                    .with_state(ip_access_control_state),
            )
            .merge(
                crate::handler::project_ip_access::create_routes()
                    .with_state(project_ip_access_state),
            )
            .merge(crate::handler::shield::create_routes().with_state(shield_state));

        Some(PluginRoutes::new(router))
    }

    fn openapi_schema(&self) -> Option<OpenApi> {
        // Merge the OpenAPI specs from LB, Proxy Logs, and IP Access Control APIs
        let lb_spec = LbApiDoc::openapi();
        let proxy_logs_spec = crate::handler::proxy_logs::openapi();
        let ip_access_control_spec = crate::handler::ip_access_control::openapi();
        let project_ip_access_spec = crate::handler::project_ip_access::openapi();
        let shield_spec = crate::handler::shield::openapi();

        let merged = webcasa_core::openapi::merge_openapi_schemas(
            lb_spec,
            vec![
                proxy_logs_spec,
                ip_access_control_spec,
                project_ip_access_spec,
                shield_spec,
            ],
        );

        Some(merged)
    }
}

impl ProxyPlugin {
    pub fn new() -> Self {
        Self {
            retention_resolver_slot: tokio::sync::OnceCell::new(),
            project_ip_gate_slot: tokio::sync::OnceCell::new(),
            request_policy_gate_slot: tokio::sync::OnceCell::new(),
        }
    }
}

impl Default for ProxyPlugin {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use webcasa_core::plugin::{PluginStateRegistry, ServiceRegistry};
    use webcasa_test_utils::TestDatabase;

    #[tokio::test]
    async fn test_plugin_registration() {
        let test_db = TestDatabase::with_migrations().await.unwrap();
        let context = ServiceRegistrationContext::new();

        // Register database connection
        context.register_service(test_db.connection_arc().clone());

        // Pre-registered by the top-level `temps serve` orchestrator in real
        // boot (commands/serve/mod.rs), before any plugin's register_services
        // runs — see the `retention_resolver_slot` field doc.
        context.register_service(Arc::new(webcasa_core::RetentionResolverSlot::new_default()));
        // Likewise for the IP gate slot — see `project_ip_gate_slot`.
        context.register_service(Arc::new(webcasa_core::ProjectIpGateSlot::new_default()));
        context.register_service(Arc::new(webcasa_core::RequestPolicyGateSlot::new_default()));

        // No ConfigService is registered here: the plugin reads it via
        // `get_service` and, when absent, selects the default TimescaleDB
        // proxy-log backend — which is exactly what we want to exercise.

        let plugin = ProxyPlugin::new();
        // Call register_services method correctly
        let result = plugin.register_services(&context).await;

        assert!(result.is_ok(), "Plugin registration should succeed");

        // Verify LB service was registered
        let lb_service = context.get_service::<LbService>();
        assert!(lb_service.is_some(), "LB service should be registered");
    }

    /// Stand-in for the audit service the console registers in real boot.
    struct NoopAuditLogger;

    #[async_trait::async_trait]
    impl webcasa_core::AuditLogger for NoopAuditLogger {
        async fn create_audit_log(
            &self,
            _operation: &dyn webcasa_core::AuditOperation,
        ) -> webcasa_core::AuditResult<()> {
            Ok(())
        }
    }

    #[test]
    fn test_plugin_metadata() {
        let plugin = ProxyPlugin::new();
        assert_eq!(plugin.name(), "proxy");
        // TempsPlugin trait doesn't have description() method, so we'll just test name
    }

    #[test]
    fn test_openapi_schema() {
        let plugin = ProxyPlugin::new();
        let spec = plugin.openapi_schema();
        assert!(spec.is_some(), "Plugin should provide OpenAPI spec");

        let spec = spec.unwrap();
        assert_eq!(spec.info.title, "Load Balancer API");
        assert_eq!(spec.info.version, "1.0.0");
    }

    #[tokio::test]
    async fn test_configure_routes() {
        let service_registry = Arc::new(ServiceRegistry::new());
        let state_registry = Arc::new(PluginStateRegistry::new());

        // Create mock services and register them in the service registry
        let test_db = TestDatabase::new().await.unwrap();
        let db_connection = test_db.connection_arc().clone();

        let lb_service = Arc::new(LbService::new(db_connection.clone()));
        let proxy_log_service = Arc::new(ProxyLogService::new(db_connection.clone()));

        // Create IP Access Control service
        let ip_access_control_service =
            Arc::new(IpAccessControlService::new(db_connection.clone()));

        // Register all services in the service registry
        service_registry.register(db_connection.clone());
        service_registry.register(lb_service);
        service_registry.register(proxy_log_service);
        service_registry.register(ip_access_control_service);
        service_registry.register(Arc::new(ProjectIpAccessService::new(db_connection.clone())));
        service_registry.register(Arc::new(NoopAuditLogger) as Arc<dyn webcasa_core::AuditLogger>);
        // The Shield routes (ADR 066 I10) need their service and the
        // platform settings, as in the running server.
        service_registry.register(Arc::new(
            crate::service::shield_console_service::ShieldConsoleService::new(
                db_connection.clone(),
                Arc::new(crate::storage::shield_stats::PostgresShieldStats::new(
                    db_connection.clone(),
                )),
            ),
        ));
        let server_config = webcasa_config::ServerConfig::new(
            "127.0.0.1:3000".to_string(),
            "postgresql://test".to_string(),
            None,
            Some("127.0.0.1:8000".to_string()),
        )
        .expect("ServerConfig::new");
        service_registry.register(Arc::new(webcasa_config::ConfigService::new(
            Arc::new(server_config),
            db_connection.clone(),
        )));

        let plugin_context = PluginContext::new(service_registry, state_registry);
        let plugin = ProxyPlugin::new();

        let routes = plugin.configure_routes(&plugin_context);
        assert!(routes.is_some(), "Plugin should provide routes");
    }
}
