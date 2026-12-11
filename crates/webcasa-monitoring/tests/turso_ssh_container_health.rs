// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Real Turso/SQLite integration tests for Phase 5.4 batched agentless SSH
//! container health monitoring, exponential backoff on unreachable hosts,
//! dynamic port drift reconciliation (single-port and multi-port Compose), and
//! isolated Phase 2 stats handling.

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use async_trait::async_trait;
use chrono::Utc;
use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Statement};
use sea_orm_migration::MigratorTrait;
use webcasa_core::jobs::{Job, JobQueue, QueueError};
use webcasa_core::notifications::{
    EmailMessage, NotificationData, NotificationError, NotificationService,
};
use webcasa_deployer::{ContainerDeployer, ContainerInfo, ContainerStats, ContainerStatus, PortMapping, Protocol};
use webcasa_entities::{alarms, deployment_containers};
use webcasa_monitoring::{
    AlarmService, ContainerHealthConfig, ContainerHealthMonitor, ContainerRuntimeResolutionError,
    ContainerRuntimeResolver, SshContainerHealthInspector, SshContainerInspectOutcome,
    SshHostInspectResult,
};

struct NoopNotificationService;

#[async_trait]
impl NotificationService for NoopNotificationService {
    async fn send_notification(
        &self,
        _notification: NotificationData,
    ) -> Result<(), NotificationError> {
        Ok(())
    }

    async fn send_email(&self, _message: EmailMessage) -> Result<(), NotificationError> {
        Ok(())
    }

    async fn is_configured(&self) -> Result<bool, NotificationError> {
        Ok(false)
    }
}

struct NoopJobQueue;

#[async_trait]
impl JobQueue for NoopJobQueue {
    async fn send(&self, _job: Job) -> Result<(), QueueError> {
        Ok(())
    }

    fn subscribe(&self) -> Box<dyn webcasa_core::jobs::JobReceiver> {
        unreachable!("not used in health monitor integration test")
    }
}

struct DisabledRuntimeResolver;

#[async_trait]
impl ContainerRuntimeResolver for DisabledRuntimeResolver {
    async fn resolve_runtime(
        &self,
        node_id: Option<i32>,
    ) -> Result<Arc<dyn ContainerDeployer>, ContainerRuntimeResolutionError> {
        Err(ContainerRuntimeResolutionError {
            node_id,
            reason: "no local docker in SSH-only test".to_string(),
        })
    }
}

struct ScriptedSshInspector {
    inspect_calls: AtomicUsize,
    stats_calls: AtomicUsize,
    next_result: Mutex<SshHostInspectResult>,
}

impl ScriptedSshInspector {
    fn new(initial: SshHostInspectResult) -> Self {
        Self {
            inspect_calls: AtomicUsize::new(0),
            stats_calls: AtomicUsize::new(0),
            next_result: Mutex::new(initial),
        }
    }

    fn set_result(&self, next: SshHostInspectResult) {
        *self.next_result.lock().expect("lock") = next;
    }
}

#[async_trait]
impl SshContainerHealthInspector for ScriptedSshInspector {
    async fn inspect_host_containers(
        &self,
        _ssh_server_id: i32,
        _container_ids: &[String],
    ) -> SshHostInspectResult {
        self.inspect_calls.fetch_add(1, Ordering::SeqCst);
        self.next_result.lock().expect("lock").clone()
    }

    async fn collect_host_stats(
        &self,
        _ssh_server_id: i32,
        _running_container_ids: &[String],
    ) -> HashMap<String, ContainerStats> {
        self.stats_calls.fetch_add(1, Ordering::SeqCst);
        // Simulate Phase 2 stats failure/empty output — Phase 1 must stay unaffected.
        HashMap::new()
    }
}

async fn setup_turso_db() -> (tempfile::TempDir, Arc<sea_orm::DatabaseConnection>) {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("health_test.db");
    let db = webcasa_database::connect_without_migrations(db_path.to_str().expect("utf8 path"))
        .await
        .expect("connect turso");
    webcasa_migrations::Migrator::up(db.as_ref(), None)
        .await
        .expect("migrate");
    (dir, db)
}

async fn seed_ssh_container(
    db: &sea_orm::DatabaseConnection,
    ssh_server_id: i32,
    container_id: &str,
    container_port: Option<i32>,
    host_port: Option<i32>,
    service_name: Option<&str>,
) -> i32 {
    let backend = db.get_database_backend();
    let now = Utc::now().to_rfc3339();
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "INSERT OR IGNORE INTO projects (id, name, slug, repo_name, repo_owner, directory, main_branch, preset, created_at, updated_at, is_deleted)
         VALUES (1, 'ssh-proj', 'ssh-proj', 'repo', 'owner', '.', 'main', 'docker-compose', ?1, ?1, 0)",
        [now.clone().into()],
    ))
    .await
    .expect("seed project");
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "INSERT OR IGNORE INTO environments (id, name, slug, subdomain, last_deployment, host, upstreams, created_at, updated_at, project_id, branch, current_deployment_id)
         VALUES (1, 'prod', 'prod', 'prod', 1, 'prod.example.test', '[]', ?1, ?1, 1, 'main', NULL)",
        [now.clone().into()],
    ))
    .await
    .expect("seed env");
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "INSERT OR IGNORE INTO deployments (id, project_id, environment_id, slug, state, metadata, created_at, updated_at)
         VALUES (1, 1, 1, 'dep-1', 'deployed', '{}', ?1, ?1)",
        [now.clone().into()],
    ))
    .await
    .expect("seed deployment");
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "UPDATE environments SET current_deployment_id = 1 WHERE id = 1",
        [],
    ))
    .await
    .expect("link env current deployment");

    let row = db
        .query_one_raw(Statement::from_sql_and_values(
            backend,
            "INSERT INTO deployment_containers
             (deployment_id, container_id, container_name, container_port, host_port, service_name, status, created_at, deployed_at, ssh_server_id)
             VALUES (1, ?1, ?2, ?3, ?4, ?5, 'running', ?6, ?6, ?7)
             RETURNING id",
            [
                container_id.into(),
                format!("name-{container_id}").into(),
                container_port.into(),
                host_port.into(),
                service_name.map(str::to_string).into(),
                now.into(),
                ssh_server_id.into(),
            ],
        ))
        .await
        .expect("insert container")
        .expect("returning id");
    row.try_get("", "id").expect("id")
}

fn running_info(container_id: &str, ports: Vec<PortMapping>) -> ContainerInfo {
    ContainerInfo {
        container_id: container_id.to_string(),
        container_name: format!("name-{container_id}"),
        image_name: "nginx:alpine".to_string(),
        status: ContainerStatus::Running,
        created_at: Utc::now(),
        ports,
        environment_vars: HashMap::new(),
        restart_count: Some(0),
        labels: HashMap::new(),
        exit_code: Some(0),
        exit_reason: None,
        oom_killed: Some(false),
        error_message: None,
        started_at: Some(Utc::now()),
        finished_at: None,
        cpu_limit_cores: None,
    }
}

#[tokio::test]
async fn ssh_health_monitor_reconciles_single_and_multi_port_drift_and_avoids_false_alarms_when_unreachable(
) {
    let (_dir, db) = setup_turso_db().await;
    let single_row_id = seed_ssh_container(db.as_ref(), 7, "cid-single", Some(80), Some(31001), None).await;
    let compose_row_id =
        seed_ssh_container(db.as_ref(), 7, "cid-compose", None, None, Some("web")).await;

    let inspector = Arc::new(ScriptedSshInspector::new(
        SshHostInspectResult::HostUnreachable {
            reason: "connection timed out".to_string(),
            is_host_key_mismatch: false,
        },
    ));
    let alarms = Arc::new(AlarmService::new(
        db.clone(),
        Arc::new(NoopNotificationService),
        Arc::new(NoopJobQueue),
    ));
    let monitor = ContainerHealthMonitor::new(
        db.clone(),
        Arc::new(DisabledRuntimeResolver),
        alarms,
        ContainerHealthConfig {
            ssh_poll_interval_secs: 60,
            ssh_collect_stats: true,
            ..Default::default()
        },
    )
    .with_ssh_inspector(inspector.clone());

    // 1. Unreachable host must NOT raise container crash/missing alarms and must enter backoff.
    monitor.check_ssh_containers().await.expect("poll 1");
    assert_eq!(inspector.inspect_calls.load(Ordering::SeqCst), 1);
    let open_alarms = alarms::Entity::find().all(db.as_ref()).await.expect("alarms");
    assert!(
        open_alarms.is_empty(),
        "HostUnreachable must never trigger false container alarms"
    );

    // Immediate second poll is skipped due to per-host exponential backoff.
    monitor.check_ssh_containers().await.expect("poll 2 backoff");
    assert_eq!(inspector.inspect_calls.load(Ordering::SeqCst), 1);

    // 2. Fresh monitor sees Reachable with drifted host ports (single + multi-port without primary container_port).
    let mut outcomes = HashMap::new();
    outcomes.insert(
        "cid-single".to_string(),
        SshContainerInspectOutcome::Found(Box::new(running_info(
            "cid-single",
            vec![PortMapping {
                host_port: 32999,
                container_port: 80,
                protocol: Protocol::Tcp,
                host_ip: Some("10.0.0.5".to_string()),
            }],
        ))),
    );
    outcomes.insert(
        "cid-compose".to_string(),
        SshContainerInspectOutcome::Found(Box::new(running_info(
            "cid-compose",
            vec![
                PortMapping {
                    host_port: 33080,
                    container_port: 8080,
                    protocol: Protocol::Tcp,
                    host_ip: Some("10.0.0.5".to_string()),
                },
                PortMapping {
                    host_port: 33443,
                    container_port: 8443,
                    protocol: Protocol::Tcp,
                    host_ip: Some("10.0.0.5".to_string()),
                },
            ],
        ))),
    );
    let inspector2 = Arc::new(ScriptedSshInspector::new(SshHostInspectResult::Reachable(
        outcomes,
    )));
    let monitor2 = ContainerHealthMonitor::new(
        db.clone(),
        Arc::new(DisabledRuntimeResolver),
        Arc::new(AlarmService::new(
            db.clone(),
            Arc::new(NoopNotificationService),
            Arc::new(NoopJobQueue),
        )),
        ContainerHealthConfig::default(),
    )
    .with_ssh_inspector(inspector2.clone());

    let mut route_rx = webcasa_database::control_plane_events().subscribe();
    monitor2.check_ssh_containers().await.expect("poll reachable");
    assert_eq!(inspector2.inspect_calls.load(Ordering::SeqCst), 1);
    assert_eq!(inspector2.stats_calls.load(Ordering::SeqCst), 1);

    let single_after = deployment_containers::Entity::find_by_id(single_row_id)
        .one(db.as_ref())
        .await
        .expect("read single")
        .expect("single exists");
    assert_eq!(single_after.host_port, Some(32999));

    let compose_after = deployment_containers::Entity::find_by_id(compose_row_id)
        .one(db.as_ref())
        .await
        .expect("read compose")
        .expect("compose exists");
    let bindings = compose_after
        .port_bindings
        .as_ref()
        .expect("multi-port bindings persisted even when container_port is None");
    assert_eq!(bindings.0.len(), 2);
    assert_eq!(bindings.0[0].host_port, 33080);
    assert_eq!(bindings.0[0].host_ip.as_deref(), Some("10.0.0.5"));
    assert_eq!(bindings.0[1].host_port, 33443);
    assert_eq!(bindings.0[1].host_ip.as_deref(), Some("10.0.0.5"));
    assert_eq!(
        compose_after.effective_ssh_host_ip(Some(8080)),
        Some("10.0.0.5")
    );

    // Process-local route reload notification fired.
    let mut saw_route_reload = false;
    while let Ok(evt) = route_rx.try_recv() {
        if evt.channel == "route_table_changes" {
            saw_route_reload = true;
            break;
        }
    }
    assert!(
        saw_route_reload,
        "port drift must notify route_table_changes"
    );

    // 3. Unknown outcome preserves recorded ports and fires no alarms.
    let mut unknown_outcomes = HashMap::new();
    unknown_outcomes.insert(
        "cid-single".to_string(),
        SshContainerInspectOutcome::Unknown("truncated output".to_string()),
    );
    unknown_outcomes.insert(
        "cid-compose".to_string(),
        SshContainerInspectOutcome::Unknown("truncated output".to_string()),
    );
    inspector2.set_result(SshHostInspectResult::Reachable(unknown_outcomes));
    monitor2.check_ssh_containers().await.expect("poll unknown");

    let single_still = deployment_containers::Entity::find_by_id(single_row_id)
        .one(db.as_ref())
        .await
        .expect("read single")
        .expect("exists");
    assert_eq!(single_still.host_port, Some(32999));
    let still_no_alarms = alarms::Entity::find()
        .filter(alarms::Column::Status.eq("firing"))
        .all(db.as_ref())
        .await
        .expect("alarms");
    assert!(still_no_alarms.is_empty());
}
