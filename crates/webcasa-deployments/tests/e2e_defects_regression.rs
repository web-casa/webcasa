// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! End-to-end regression tests for real-world E2E defects discovered on
//! Web.Casa v2 (embedded Turso + Pingora + agentless SSH):
//!
//! - P0 #1: `DeploymentWorkflowsJob` executes cleanly as a no-op when durable
//!   workflows (`workflow_control`) is absent.
//! - P1 #3: `temps_workload_plane::events::record` executes cleanly on embedded
//!   Turso (`LIMIT -1 OFFSET $2`).
//! - P1 #4: `WorkloadVolumeService::attach` automatically promotes a `legacy`
//!   single-replica control-plane environment to `enforce`.
//! - P2 #10: `detect_privilege_drop_eperm` diagnoses `su-exec`/`gosu` EPERM
//!   under `cap_drop: ALL`.
//! - P3 #11: `DeploymentError::DeploymentStateConflict` formats `"pinned"`.

use async_trait::async_trait;
use chrono::Utc;
use sea_orm::{ActiveModelTrait, EntityTrait, Set};
use std::sync::Arc;
use tempfile::TempDir;
use webcasa_deployment_logs::LogService;
use webcasa_deployments::jobs::deployment_workflows::DeploymentWorkflowsJob;
use webcasa_deployments::services::entrypoint_capability::detect_privilege_drop_eperm;
use webcasa_deployments::services::services::DeploymentError;
use webcasa_deployments::services::workload_volumes::{
    CreateEnvironmentVolume, WorkloadVolumeService,
};
use webcasa_deployments::workflow::{LogWriter, WorkflowContext, WorkflowError, WorkflowTask};

struct TestLogWriter;

#[async_trait]
impl LogWriter for TestLogWriter {
    async fn write_log(&self, _message: String) -> Result<(), WorkflowError> {
        Ok(())
    }

    fn stage_id(&self) -> i32 {
        1
    }
}
use webcasa_entities::{
    deployments, environment_workload_mode::EnvironmentWorkloadMode, environments, preset::Preset,
    projects, upstream_config::UpstreamList,
};
use webcasa_test_utils::TestDatabase;

#[tokio::test]
async fn p0_1_deployment_workflows_job_succeeds_without_workflow_control_on_turso() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("Git Demo".into()),
        slug: Set("git-demo".into()),
        repo_name: Set("git-demo".into()),
        repo_owner: Set("owner".into()),
        directory: Set(".".into()),
        main_branch: Set("main".into()),
        preset: Set(Preset::Dockerfile),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let env = environments::ActiveModel {
        name: Set("production".into()),
        slug: Set("production".into()),
        subdomain: Set("git-demo-production".into()),
        host: Set("git-demo-production.localho.st".into()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        branch: Set(Some("main".into())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert env");

    let dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(env.id),
        slug: Set("git-demo-1".into()),
        state: Set("completed".into()),
        metadata: Set(Some(Default::default())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert deployment");

    let mut env_active: environments::ActiveModel = env.clone().into();
    env_active.current_deployment_id = Set(Some(dep.id));
    env_active.update(db.as_ref()).await.expect("update env");

    let repo_dir = TempDir::new().expect("repo dir");
    std::fs::write(
        repo_dir.path().join(".temps.yaml"),
        "deploymentWorkflows:\n  - after-deploy\n",
    )
    .expect("write .temps.yaml");

    let log_dir = TempDir::new().expect("log dir");
    let log_service = Arc::new(LogService::new(log_dir.path().to_path_buf()));

    let job = DeploymentWorkflowsJob {
        job_id: "deployment_workflows".into(),
        download_job_id: "download_repo".into(),
        dependency: "mark_deployment_complete".into(),
        project_id: project.id,
        environment_id: env.id,
        db: db.clone(),
        control: None,
        log_id: "dep-1-wf.log".into(),
        log_service,
    };

    let mut ctx = WorkflowContext::new(
        "wf-p0-1".into(),
        dep.id,
        project.id,
        env.id,
        Arc::new(TestLogWriter),
    );
    ctx.set_output(
        "download_repo",
        "repo_dir",
        repo_dir.path().to_string_lossy().to_string(),
    )
    .expect("set repo_dir");
    ctx.set_output("download_repo", "checkout_ref", "main".to_string())
        .expect("set checkout_ref");
    ctx.set_output("download_repo", "repo_owner", "owner".to_string())
        .expect("set repo_owner");
    ctx.set_output("download_repo", "repo_name", "git-demo".to_string())
        .expect("set repo_name");

    let _result = job
        .execute(ctx)
        .await
        .expect("DeploymentWorkflowsJob must succeed when durable workflow_control is None");
}

#[tokio::test]
async fn p1_4_attaching_volume_promotes_legacy_environment_to_enforce_on_turso() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("Volume App".into()),
        slug: Set("volume-app".into()),
        repo_name: Set("volume-app".into()),
        repo_owner: Set("owner".into()),
        directory: Set(".".into()),
        main_branch: Set("main".into()),
        preset: Set(Preset::Dockerfile),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let env = environments::ActiveModel {
        name: Set("production".into()),
        slug: Set("production".into()),
        subdomain: Set("volume-app-production".into()),
        host: Set("volume-app-production.localho.st".into()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        branch: Set(Some("main".into())),
        workload_mode: Set(EnvironmentWorkloadMode::Legacy),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert env");
    assert_eq!(env.workload_mode, EnvironmentWorkloadMode::Legacy);

    let svc = WorkloadVolumeService::new(db.clone(), None);
    let vol = svc
        .create(
            env.id,
            CreateEnvironmentVolume {
                name: "data".into(),
                size_mb: Some(1024),
                retain_on_delete: false,
            },
        )
        .await
        .expect("create volume");

    svc.attach(env.id, vol.id, "/var/lib/data", false)
        .await
        .expect("attach volume");

    let updated_env = environments::Entity::find_by_id(env.id)
        .one(db.as_ref())
        .await
        .expect("reload env")
        .expect("env exists");
    assert_eq!(
        updated_env.workload_mode,
        EnvironmentWorkloadMode::Enforce,
        "attaching a volume to a legacy single-replica env must auto-promote to enforce"
    );

    let status = svc.status(env.id).await.expect("volume status");
    assert!(status.active);
    assert!(status.reason.is_none());

    // Codex P1 #2 regression: an environment targeting a worker node or
    // placement labels must NOT be silently promoted to enforce on node 0.
    let worker_env = environments::ActiveModel {
        name: Set("worker-targeted".into()),
        slug: Set("worker-targeted".into()),
        subdomain: Set("volume-app-worker".into()),
        host: Set("volume-app-worker.localho.st".into()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        branch: Set(Some("main".into())),
        workload_mode: Set(EnvironmentWorkloadMode::Legacy),
        deployment_config: Set(Some(webcasa_entities::deployment_config::DeploymentConfig {
            target_nodes: Some(vec![7]),
            ..Default::default()
        })),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert worker env");

    let worker_vol = svc
        .create(
            worker_env.id,
            CreateEnvironmentVolume {
                name: "wdata".into(),
                size_mb: Some(512),
                retain_on_delete: false,
            },
        )
        .await
        .expect("create worker volume");
    svc.attach(worker_env.id, worker_vol.id, "/var/lib/wdata", false)
        .await
        .expect("attach worker volume");
    let reloaded_worker = environments::Entity::find_by_id(worker_env.id)
        .one(db.as_ref())
        .await
        .expect("reload worker env")
        .expect("worker env exists");
    assert_eq!(
        reloaded_worker.workload_mode,
        EnvironmentWorkloadMode::Legacy,
        "worker-targeted env must NOT be auto-promoted to enforce"
    );

    // Codex P1 #1 regression: persisted SSH port_bindings host_ip round-trips
    // cleanly through Embedded Turso and is honored by effective_ssh_host_ip.
    let dep_for_ssh = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(env.id),
        slug: Set("ssh-port-bind-1".into()),
        state: Set("completed".into()),
        metadata: Set(Some(Default::default())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert deployment for ssh container");
    let container_row = webcasa_entities::deployment_containers::ActiveModel {
        deployment_id: Set(dep_for_ssh.id),
        container_id: Set("c-ssh".into()),
        container_name: Set("l5-ssh-1".into()),
        container_port: Set(Some(8080)),
        host_port: Set(Some(32768)),
        port_bindings: Set(Some(
            webcasa_entities::deployment_containers::ContainerPortBindings(vec![
                webcasa_entities::deployment_containers::ContainerPortBinding {
                    container_port: 8080,
                    host_port: 32768,
                    host_ip: Some("10.0.0.5".into()),
                },
            ]),
        )),
        image_name: Set(Some("python:3.12-alpine".into())),
        status: Set(Some("running".into())),
        created_at: Set(now),
        deployed_at: Set(now),
        ready_at: Set(Some(now)),
        health_state: Set("healthy".into()),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert deployment_container with ssh port_bindings");
    assert_eq!(
        container_row.effective_ssh_host_ip(Some(8080)),
        Some("10.0.0.5")
    );
}

#[test]
fn p2_10_and_p3_11_diagnostics_and_pin_wording() {
    let failure = detect_privilege_drop_eperm(
        Some(1),
        "error: failed switching to 'node': operation not permitted\n",
    )
    .expect("detect ghost gosu/su-exec failure");
    assert_eq!(failure.required, vec!["SETUID", "SETGID"]);
    assert!(failure.log_line().contains("cap_drop: ALL"));

    let pin_err = DeploymentError::DeploymentStateConflict {
        deployment_id: 7,
        operation: "pin",
        state: "failed".into(),
        expected: "deployed, completed, or stopped",
    };
    assert!(pin_err.to_string().contains("can be pinned"));
    assert!(!pin_err.to_string().contains("pind"));
}

#[tokio::test]
async fn p1_3_workload_plane_events_record_works_on_embedded_turso() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let now = Utc::now();

    let wl = webcasa_entities::workloads::ActiveModel {
        owner_kind: Set("environment".into()),
        owner_id: Set(3),
        name: Set("env-3".into()),
        spec: Set(serde_json::json!({})),
        generation: Set(1),
        observed_generation: Set(0),
        change_seq: Set(1),
        status: Set(serde_json::json!({})),
        phase: Set("Pending".into()),
        owner_workload_id: Set(None),
        finalizers: Set(vec![]),
        expires_at: Set(None),
        created_at: Set(now),
        updated_at: Set(now),
        deleted_at: Set(None),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert workload row");

    webcasa_workload_plane::events::record(
        db.as_ref(),
        wl.id,
        None,
        "Scheduled",
        "placed on node 0",
        now,
    )
    .await
    .expect("recording workload event with LIMIT -1 OFFSET $2 must succeed on embedded Turso");

    let events = webcasa_workload_plane::events::list(db.as_ref(), wl.id)
        .await
        .expect("list events");
    assert_eq!(events.len(), 1);
    assert_eq!(events[0].reason, "Scheduled");
}
