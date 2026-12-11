// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Step 6: background services that need the initialised plugins
//! (certificate renewal, disk, alarms, metrics, service health) and the
//! adapters wired into Traefik discovery.

use super::*;

/// Start the console's background services.
pub(super) async fn start_background_services(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    config: &Arc<ServerConfig>,
    docker_handle: &Arc<webcasa_core::DockerHandle>,
    traefik_discovery: &Arc<webcasa_deployer::traefik_discovery::TraefikDiscoveryHandle>,
) {
    spawn_certificate_renewal_scheduler(service_context);

    spawn_disk_space_monitor(service_context);

    wire_traefik_discovery(service_context, traefik_discovery);

    start_alarm_monitoring(service_context, db, config).await;

    start_external_service_health_monitor(service_context, db, docker_handle);
}

/// Start the certificate renewal scheduler when `TlsService` is registered.
fn spawn_certificate_renewal_scheduler(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
) {
    // NOTE: The backup scheduler is started by `BackupPlugin` during plugin
    // initialization (see `temps-backup/src/plugin.rs`). Do NOT start it here as
    // well -- spawning a second scheduler loop makes both loops independently
    // find each due `backup_schedules` row and enqueue a `Job::BackupRequested`,
    // producing two completed backup runs per service at the same timestamp.

    // Start certificate renewal scheduler (optional - fails gracefully if TlsService unavailable)
    if let Some(tls_service) = service_context.get_service::<webcasa_domains::TlsService>() {
        let cancellation_token = tokio_util::sync::CancellationToken::new();
        let scheduler_token = cancellation_token.clone();
        let scheduler_service = tls_service.clone();
        let scheduler_telemetry = service_context
            .get_service::<dyn webcasa_core::telemetry::TelemetryReporter>()
            .unwrap_or_else(|| Arc::new(webcasa_core::telemetry::NoopTelemetryReporter));

        tokio::spawn(async move {
            debug!("Starting certificate renewal scheduler");
            // Catch any panics to prevent scheduler issues from crashing the main task
            let result = std::panic::AssertUnwindSafe(async {
                scheduler_service
                    .start_certificate_renewal_scheduler(scheduler_token, scheduler_telemetry)
                    .await
            })
            .catch_unwind()
            .await;

            match result {
                Ok(Ok(())) => {
                    debug!("Certificate renewal scheduler completed normally");
                }
                Ok(Err(e)) => {
                    tracing::warn!("Certificate renewal scheduler error (non-fatal): {}", e);
                }
                Err(_) => {
                    tracing::warn!(
                        "Certificate renewal scheduler panicked (non-fatal) - scheduler stopped"
                    );
                }
            }
        });

        debug!("Certificate renewal scheduler started in background");
    } else {
        tracing::warn!(
            "TlsService not available - certificate renewal scheduler disabled. \
             This is non-fatal but automatic certificate renewal will not work."
        );
    }
}

/// Start disk space monitoring when `ConfigService` and `AlarmService` are
/// registered.
fn spawn_disk_space_monitor(service_context: &webcasa_core::plugin::ServiceRegistrationContext) {
    // Start disk space monitoring if ConfigService and AlarmService are available
    if let (Some(config_service), Some(alarm_service)) = (
        service_context.get_service::<webcasa_config::ConfigService>(),
        service_context.get_service::<AlarmService>(),
    ) {
        let monitor = Arc::new(DiskSpaceMonitor::new(config_service.clone(), alarm_service));

        tokio::spawn(async move {
            monitor.start_monitoring().await;
        });

        debug!("Disk space monitoring started in background");
    } else {
        tracing::warn!(
            "ConfigService or AlarmService not available - disk space monitoring disabled."
        );
    }
}

/// Connect Traefik label discovery to the alarm panel and to TLS
/// provisioning (ADR-041 §2a, §8).
fn wire_traefik_discovery(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    traefik_discovery: &Arc<webcasa_deployer::traefik_discovery::TraefikDiscoveryHandle>,
) {
    // ADR-041 §2a: wire the alarm service into the Traefik discovery watcher so
    // certificate-drift events are visible in the alarm panel, not just in logs.
    // This must run after MonitoringPlugin (step 9.8) has registered AlarmService.
    // We bridge via `DriftAlarmSink` to avoid a dependency cycle
    // (temps-monitoring depends on temps-deployer).
    if let Some(alarm_service) = service_context.get_service::<AlarmService>() {
        traefik_discovery.inject_alarm_sink(Arc::new(AlarmServiceDriftSink(alarm_service)));
    }

    // ADR-041 §8: wire the TLS provisioner for Traefik label discovery.
    //
    // `temps-deployments` cannot depend on `temps-domains` directly (that would
    // introduce a dependency cycle), so the trait `DiscoveredHostTlsProvisioner`
    // is declared in `temps-deployments` and implemented here — in the serve
    // wiring layer that already depends on both crates — following the same
    // adapter pattern used above for `AlarmServiceDriftSink`.
    //
    // Both DomainService and CertificateRepository are registered by
    // DomainsPlugin::register_services, which has already run by this point
    // (all plugins run register_services before initialize_plugins returns).
    // If DomainsPlugin is absent the require_service below will panic at
    // startup with a clear error, which is the correct behaviour for a missing
    // required dependency (CLAUDE.md: "Use `Arc<T>` and fail at startup if missing").
    {
        use webcasa_deployments::services::traefik_discovery_service::DiscoveredHostTlsProvisioner;
        use webcasa_domains::tls::repository::CertificateRepository;
        use webcasa_domains::DomainService;

        let domain_service = service_context.require_service::<DomainService>();
        let cert_repo = service_context.require_service::<dyn CertificateRepository>();
        let config_service_for_provisioner =
            service_context.require_service::<webcasa_config::ConfigService>();
        let dns_provider_service_for_provisioner =
            service_context.require_service::<webcasa_dns::services::DnsProviderService>();
        let provisioner: Arc<dyn DiscoveredHostTlsProvisioner> = Arc::new(TraefikTlsProvisioner {
            domain_service,
            cert_repo,
            config_service: config_service_for_provisioner,
            dns_provider_service: dns_provider_service_for_provisioner,
        });
        service_context.register_service(provisioner);
        debug!("Traefik TLS provisioner (ADR-041 §8) registered");
    }
}

/// Start outage detection, container health monitoring and the metrics
/// pipeline, which all share the `AlarmService` MonitoringPlugin registered.
async fn start_alarm_monitoring(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    config: &Arc<ServerConfig>,
) {
    // Start alarm service, outage detection, and container health monitoring.
    // AlarmService is already constructed and registered by MonitoringPlugin
    // (step 9.8 above). We retrieve the same Arc here so the background loops
    // share the single instance with the HTTP handlers.
    if let (Some(notification_service), Some(queue_service), Some(alarm_service)) = (
        service_context.get_service::<dyn webcasa_core::notifications::NotificationService>(),
        service_context.get_service::<dyn webcasa_core::JobQueue>(),
        service_context.get_service::<AlarmService>(),
    ) {
        // alarm_service is the same Arc<AlarmService> registered by MonitoringPlugin.

        // Start event-driven outage detection (listens to StatusCheckCompleted jobs).
        // The job queue is attached so monitoring.downtime workflows can be fired
        // automatically when an outage is detected.
        let outage_service = Arc::new(
            OutageDetectionService::new(db.clone(), notification_service, alarm_service.clone())
                .with_job_queue(queue_service.clone()),
        );

        let job_receiver = queue_service.subscribe();
        tokio::spawn(async move {
            outage_service.start_monitoring(job_receiver).await;
        });

        debug!("Event-driven outage detection service started (listening to StatusCheckCompleted jobs)");

        // Start container health monitoring (restart count, resource usage)
        start_container_health_monitor(service_context, db, config, &alarm_service).await;

        // Start MetricsScraper for external service DB-level metrics
        // (postgres, redis, mongodb) when monitoring is enabled.
        start_metrics_pipeline(service_context, db, config, &alarm_service).await;
    } else {
        tracing::warn!(
            "NotificationService or JobQueue not available - outage detection and alarm service disabled."
        );
    }
}

/// Thin adapter bridging `webcasa-ssh`'s batched container inspector into
/// `temps-monitoring` without introducing a crate dependency between them.
struct WebcasaSshHealthInspector {
    ssh_service: Arc<webcasa_ssh::SshServerService>,
}

#[async_trait::async_trait]
impl webcasa_monitoring::SshContainerHealthInspector for WebcasaSshHealthInspector {
    async fn inspect_host_containers(
        &self,
        ssh_server_id: i32,
        container_ids: &[String],
    ) -> webcasa_monitoring::SshHostInspectResult {
        match self
            .ssh_service
            .inspect_containers_batch(ssh_server_id, container_ids)
            .await
        {
            webcasa_ssh::SshHostInspectResult::Reachable(outcomes) => {
                let mapped = outcomes
                    .into_iter()
                    .map(|(cid, outcome)| {
                        let mapped = match outcome {
                            webcasa_ssh::SshContainerInspectOutcome::Found(info) => {
                                webcasa_monitoring::SshContainerInspectOutcome::Found(info)
                            }
                            webcasa_ssh::SshContainerInspectOutcome::NotFound => {
                                webcasa_monitoring::SshContainerInspectOutcome::NotFound
                            }
                            webcasa_ssh::SshContainerInspectOutcome::Unknown(reason) => {
                                webcasa_monitoring::SshContainerInspectOutcome::Unknown(reason)
                            }
                        };
                        (cid, mapped)
                    })
                    .collect();
                webcasa_monitoring::SshHostInspectResult::Reachable(mapped)
            }
            webcasa_ssh::SshHostInspectResult::HostUnreachable {
                reason,
                is_host_key_mismatch,
            } => webcasa_monitoring::SshHostInspectResult::HostUnreachable {
                reason,
                is_host_key_mismatch,
            },
        }
    }

    async fn collect_host_stats(
        &self,
        ssh_server_id: i32,
        running_container_ids: &[String],
    ) -> std::collections::HashMap<String, webcasa_deployer::ContainerStats> {
        self.ssh_service
            .collect_container_stats_batch(ssh_server_id, running_container_ids)
            .await
    }
}

/// Start the container health monitor, writing container resource metrics
/// to the configured metrics store when there is one.
async fn start_container_health_monitor(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    config: &Arc<ServerConfig>,
    alarm_service: &Arc<AlarmService>,
) {
    // Build the metrics store if monitoring is enabled, so container
    // resource metrics are written alongside the alarm logic.
    let container_metrics_store: Option<Arc<dyn webcasa_metrics::MetricsStore>> = {
        use webcasa_metrics::{MetricsStore, TimescaleMetricsStore};
        let _ = config;
        Some(Arc::new(TimescaleMetricsStore::new(db.clone())) as Arc<dyn MetricsStore>)
    };

    let runtime_resolver = service_context.require_service::<dyn ContainerRuntimeResolver>();
    let mut health_monitor = ContainerHealthMonitor::new(
        db.clone(),
        runtime_resolver,
        alarm_service.clone(),
        ContainerHealthConfig::default(),
    );

    if let Some(ms) = container_metrics_store {
        health_monitor = health_monitor.with_metrics_store(ms);
    }

    if let Some(ssh_service) = service_context.get_service::<webcasa_ssh::SshServerService>() {
        health_monitor = health_monitor
            .with_ssh_inspector(Arc::new(WebcasaSshHealthInspector { ssh_service }));
    }

    let health_monitor = Arc::new(health_monitor);
    tokio::spawn(async move {
        health_monitor.start().await;
    });

    debug!("Container health monitor started (poll interval: 30s, ssh poll interval: 60s)");
}

/// Register the metrics store and start the worker metrics collector, the
/// `MetricsScraper`, the `AlertEvaluator` and the hourly raw-metrics prune.
async fn start_metrics_pipeline(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    config: &Arc<ServerConfig>,
    alarm_service: &Arc<AlarmService>,
) {
    if let (Some(cfg_svc), Some(enc_svc)) = (
        service_context.get_service::<webcasa_config::ConfigService>(),
        service_context.get_service::<webcasa_core::EncryptionService>(),
    ) {
        use webcasa_metrics::{MetricsScraper, MetricsStore, TimescaleMetricsStore};
        let _ = config;

        match cfg_svc.get_settings().await {
            Ok(_settings) => {
                let metrics_store: Arc<dyn MetricsStore> =
                    Arc::new(TimescaleMetricsStore::new(db.clone()));

                // Register the metrics store so plugins (e.g. providers)
                // can retrieve it for HTTP query endpoints.
                service_context.register_service(metrics_store.clone());

                // ADR 061: pull each worker's edge-proxy and host metrics
                // into the same store, under the worker's node id. The
                // board is what the console reads to explain a worker
                // with no data (e.g. an agent too old to report).
                let worker_metrics_status =
                    Arc::new(webcasa_metrics::WorkerMetricsStatusBoard::new());
                service_context.register_service(worker_metrics_status.clone());
                let worker_metrics = webcasa_deployments::services::worker_metrics_collector::WorkerMetricsCollector::new(
                    db.clone(),
                    metrics_store.clone(),
                    cfg_svc.clone(),
                    enc_svc.clone(),
                    worker_metrics_status,
                );
                tokio::spawn(worker_metrics.run());

                // ADR-095: internal DNS observability. Registered before
                // the routes are built, so the Settings → DNS handlers read
                // the same store the collector writes. Node 0 reports from
                // the proxy process (`serve/proxy.rs`).
                let dns_observability = Arc::new(webcasa_dns::DnsObservabilityService::new(
                    db.clone(),
                    metrics_store.clone(),
                ));
                service_context.register_service(dns_observability.clone());
                let cluster_dns = Arc::new(
                    webcasa_deployments::services::cluster_dns::ClusterDnsService::new(
                        db.clone(),
                        dns_observability,
                        cfg_svc.clone(),
                        enc_svc.clone(),
                    ),
                );
                tokio::spawn(
                    webcasa_deployments::services::cluster_dns::ClusterDnsCollector::new(
                        db.clone(),
                        cluster_dns,
                        alarm_service.clone(),
                    )
                    .run(),
                );

                let mut scraper =
                    MetricsScraper::new(db.clone(), metrics_store.clone(), cfg_svc, enc_svc);
                // HA clusters are scraped at their elected primary, which
                // only the providers layer can resolve.
                match service_context.get_service::<webcasa_providers::ExternalServiceManager>() {
                    Some(manager) => {
                        scraper = scraper.with_cluster_primary_connector(manager);
                    }
                    None => warn!(
                        "ExternalServiceManager not available - HA cluster database metrics \
                         will not be collected"
                    ),
                }
                let scraper = Arc::new(scraper);

                tokio::spawn(async move {
                    scraper.start().await;
                });

                debug!("MetricsScraper started (scrapes only services with metrics_enabled=true)");

                // Start AlertEvaluator alongside the scraper.
                // It reads monitoring_alert_rules from the DB and evaluates
                // each rule against the most-recent value from MetricsStore,
                // firing/resolving alarms via the shared AlarmService.
                let evaluator = Arc::new(webcasa_monitoring::AlertEvaluator::new(
                    db.clone(),
                    metrics_store,
                    alarm_service.clone(),
                ));

                tokio::spawn(async move {
                    evaluator.start().await;
                });

                debug!("AlertEvaluator started (metric threshold alerts, 30s interval)");

                // Start hourly pruning job for raw service_metrics rows.
                // Continuous aggregates (hourly/daily rollups) have their
                // own TimescaleDB retention policies; this only handles
                // the raw hypertable rows.
                {
                    use chrono::{Duration, Utc};
                    use webcasa_metrics::{MetricsStore, TimescaleMetricsStore};

                    let prune_db = db.clone();
                    let prune_cfg = service_context.get_service::<webcasa_config::ConfigService>();

                    tokio::spawn(async move {
                        let mut interval =
                            tokio::time::interval(std::time::Duration::from_secs(3600));
                        loop {
                            interval.tick().await;
                            let Some(ref cfg_svc) = prune_cfg else {
                                break;
                            };
                            let settings = match cfg_svc.get_settings().await {
                                Ok(s) => s,
                                Err(e) => {
                                    tracing::warn!("PruneMetrics: failed to read settings: {e}");
                                    continue;
                                }
                            };
                            let store: Arc<dyn MetricsStore> =
                                Arc::new(TimescaleMetricsStore::new(prune_db.clone()));
                            let cutoff = Utc::now()
                                - Duration::days(settings.monitoring.retention_raw_days as i64);
                            match store.prune(cutoff).await {
                                Ok(n) => {
                                    debug!(
                                        "PruneMetrics: pruned {} raw metric rows older than {}",
                                        n, cutoff
                                    );
                                }
                                Err(e) => {
                                    tracing::warn!("PruneMetrics: prune failed: {e}");
                                }
                            }
                        }
                    });

                    debug!("Metrics pruning job scheduled (hourly)");
                }
            }
            Err(e) => {
                tracing::warn!("Failed to read monitoring settings: {e} — MetricsScraper and AlertEvaluator not started");
            }
        }
    } else {
        debug!("ConfigService or EncryptionService not available — MetricsScraper and AlertEvaluator not started");
    }
}

/// Start the external service health monitor (Postgres/Redis/MongoDB/RustFS
/// TCP probes) and register it for the manual-trigger endpoint.
fn start_external_service_health_monitor(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    docker_handle: &Arc<webcasa_core::DockerHandle>,
) {
    // Start external service health monitoring (Postgres/Redis/MongoDB/RustFS TCP probes)
    if let (Some(alarm_service), Some(external_service_manager)) = (
        service_context.get_service::<AlarmService>(),
        service_context.get_service::<webcasa_providers::ExternalServiceManager>(),
    ) {
        use webcasa_providers::health_monitor::{
            ExternalServiceHealthConfig, ExternalServiceHealthMonitor,
        };
        let mut health_monitor = ExternalServiceHealthMonitor::new(
            db.clone(),
            external_service_manager,
            alarm_service,
            ExternalServiceHealthConfig::default(),
            docker_handle.clone(),
            service_context.require_service::<webcasa_core::EncryptionService>(),
        );

        health_monitor = health_monitor.with_telemetry(
            service_context
                .get_service::<dyn webcasa_core::telemetry::TelemetryReporter>()
                .unwrap_or_else(|| Arc::new(webcasa_core::telemetry::NoopTelemetryReporter)),
        );

        // Attach the shared metrics store (registered by the MetricsScraper
        // block above) so the monitor records container CPU/memory history
        // for services with metrics enabled.
        if let Some(metrics_store) =
            service_context.get_service::<dyn webcasa_metrics::MetricsStore>()
        {
            health_monitor = health_monitor.with_metrics_store(metrics_store);
        }

        let health_monitor = Arc::new(health_monitor);

        // Register so the providers plugin can pick it up and expose a
        // manual-trigger endpoint that reuses the monitor's check logic.
        service_context.register_service(health_monitor.clone());

        let loop_handle = health_monitor.clone();
        tokio::spawn(async move {
            loop_handle.start().await;
        });

        debug!("External service health monitor started (poll interval: 30s)");
    } else {
        tracing::warn!(
            "AlarmService or ExternalServiceManager not available - external service health monitoring disabled."
        );
    }
}
