// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Step 3: register Web.Casa core plugins in dependency order.

use super::*;

type PluginRow = fn() -> Box<dyn TempsPlugin>;

pub(super) trait PluginRegistrar {
    fn register_plugin(&mut self, plugin: Box<dyn TempsPlugin>);

    fn register_table(&mut self, table: &[PluginRow]) {
        for build in table {
            self.register_plugin(build());
        }
    }
}

impl PluginRegistrar for PluginManager {
    fn register_plugin(&mut self, plugin: Box<dyn TempsPlugin>) {
        PluginManager::register_plugin(self, plugin);
    }
}

pub(super) struct PluginInputs {
    pub(super) config: Arc<ServerConfig>,
    pub(super) db: Arc<DbConnection>,
    pub(super) queue: Arc<dyn webcasa_core::JobQueue>,
    pub(super) profile: crate::commands::serve::ServeProfile,
    pub(super) docker_available: bool,
    pub(super) extra_plugins: Vec<Box<dyn TempsPlugin>>,
}

pub(super) async fn register_plugins<R: PluginRegistrar>(
    plugin_manager: &mut R,
    inputs: PluginInputs,
) -> anyhow::Result<()> {
    let PluginInputs {
        config,
        db,
        queue,
        profile,
        docker_available,
        extra_plugins,
    } = inputs;

    let local_workloads = profile.local_workloads_enabled();
    let skipped_plugins =
        register_builtin_plugins(plugin_manager, &config, &db, queue, local_workloads).await?;

    let extra_count = extra_plugins.len();
    for plugin in extra_plugins {
        debug!("Registering extra plugin: {}", plugin.name());
        plugin_manager.register_plugin(plugin);
    }
    if extra_count > 0 {
        info!("Registered {} extra plugin(s) from binary entrypoint", extra_count);
    }

    if skipped_plugins.is_empty() {
        info!(profile = profile.as_str(), "All core plugins registered");
    } else {
        info!(
            profile = profile.as_str(),
            skipped = %skipped_plugins.join(", "),
            docker_available,
            "Serve profile skipped local-workload plugins"
        );
    }

    Ok(())
}

async fn register_builtin_plugins<R: PluginRegistrar>(
    plugin_manager: &mut R,
    config: &Arc<ServerConfig>,
    _db: &Arc<DbConnection>,
    queue: Arc<dyn webcasa_core::JobQueue>,
    local_workloads: bool,
) -> anyhow::Result<Vec<&'static str>> {
    let mut skipped_plugins: Vec<&'static str> = Vec::new();

    // Core configuration & job queue
    plugin_manager.register_plugin(Box::new(ConfigPlugin::new(config.clone())));
    plugin_manager.register_plugin(Box::new(QueuePlugin::new(queue)));

    // Local filesystem deployment logs
    let logs_dir = config.data_dir.join("logs");
    plugin_manager.register_plugin(Box::new(LogsPlugin::new(
        logs_dir.clone(),
        webcasa_core::LogStorageConfig::Filesystem {
            base_path: logs_dir,
        },
    )));

    plugin_manager.register_table(&[
        || Box::new(InfraPlugin::new()),
        || Box::new(AuditPlugin::new()),
        || Box::new(TeamsPlugin::new()),
        || Box::new(ProjectGroupsPlugin::new()),
        || Box::new(GitPlugin::new()),
        || Box::new(NotificationsPlugin::new()),
        || Box::new(DnsPlugin::new()),
        || Box::new(DomainsPlugin::new()),
        || Box::new(WebhooksPlugin::new()),
        || Box::new(ProvidersPlugin::new()),
    ]);

    plugin_manager.register_plugin(Box::new(
        EnvironmentsPlugin::new().with_local_workloads(local_workloads),
    ));

    plugin_manager.register_table(&[
        || Box::new(ProjectsPlugin::new()),
        || Box::new(DeployerPlugin::new()),
        || Box::new(WebcasaSshPlugin::new()),
        || Box::new(DeploymentsPlugin::new()),
        || Box::new(McpServerPlugin::new()),
        || Box::new(WebcasaMcpPlugin::new()),
    ]);

    if local_workloads {
        plugin_manager.register_plugin(Box::new(ImportPlugin::new()));
    } else {
        skipped_plugins.push("import");
    }

    plugin_manager.register_table(&[
        || Box::new(MonitoringPlugin::new()),
        || Box::new(AuthPlugin::new()),
        || Box::new(BackupPlugin::new()),
        || Box::new(ApiKeyPlugin::new()),
        || Box::new(ProxyPlugin::new()),
        || Box::new(StaticFilesPlugin::new()),
        || Box::new(ActionCenterPlugin::new()),
    ]);

    Ok(skipped_plugins)
}
