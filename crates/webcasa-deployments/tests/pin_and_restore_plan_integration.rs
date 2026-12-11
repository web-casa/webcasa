// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::sync::Arc;

use chrono::Utc;
use sea_orm::{ActiveModelTrait, ColumnTrait, EntityTrait, QueryFilter, Set};
use webcasa_core::{async_trait::async_trait, Job, JobQueue, JobReceiver, QueueError};
use webcasa_deployments::services::{
    DeploymentError, DeploymentService, RestoreAvailability, RestoreStrategy, RestoreTargetKind,
    MAX_PINNED_PER_PROJECT,
};
use webcasa_entities::{
    deployment_config::DeploymentConfig, deployments, environments, preset::Preset, projects,
    source_type::SourceType, types::Hosting, upstream_config::UpstreamList,
};
use webcasa_test_utils::TestDatabase;

struct NoopJobQueue;

#[async_trait]
impl JobQueue for NoopJobQueue {
    async fn send(&self, _job: Job) -> Result<(), QueueError> {
        Ok(())
    }

    fn subscribe(&self) -> Box<dyn JobReceiver> {
        unimplemented!("not needed")
    }
}

fn build_deployment_service(db: Arc<webcasa_database::DbConnection>) -> DeploymentService {
    let log_dir = tempfile::tempdir().expect("temp log dir");
    let log_service = Arc::new(webcasa_deployment_logs::LogService::new(
        log_dir.keep(),
    ));
    let server_config = Arc::new(
        webcasa_config::ServerConfig::new(
            "127.0.0.1:3000".to_string(),
            "sqlite::memory:".to_string(),
            None,
            None,
        )
        .expect("server config"),
    );
    let config_service = Arc::new(webcasa_config::ConfigService::new(server_config, db.clone()));
    let queue_service: Arc<dyn JobQueue> = Arc::new(NoopJobQueue);
    let docker = Arc::new(
        bollard::Docker::connect_with_local_defaults()
            .or_else(|_| bollard::Docker::connect_with_http_defaults())
            .expect("docker handle"),
    );
    // Explicitly simulate a daemon-less control plane so plan_rollback never touches host Docker.
    let docker_handle = Arc::new(webcasa_core::DockerHandle::disabled(
        "control-plane",
        "test control-plane without local Docker",
    ));
    let docker_log_service = Arc::new(webcasa_deployment_logs::DockerLogService::new(
        docker_handle.clone(),
    ));
    let docker_runtime = Arc::new(webcasa_deployer::docker::DockerRuntime::new(
        docker,
        false,
        "temps-test".to_string(),
    ));
    let deployer: Arc<dyn webcasa_deployer::ContainerDeployer> = docker_runtime.clone();
    let image_builder: Arc<dyn webcasa_deployer::ImageBuilder> = docker_runtime;
    let encryption_service = Arc::new(
        webcasa_core::EncryptionService::new(
            "0000000000000000000000000000000000000000000000000000000000000000",
        )
        .expect("encryption service"),
    );

    DeploymentService::new(
        db,
        log_service,
        config_service,
        queue_service,
        docker_log_service,
        docker_handle,
        deployer,
        image_builder,
        encryption_service,
    )
}

#[tokio::test]
async fn deployment_pin_enforces_state_artifact_and_per_project_quota() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let service = build_deployment_service(db.clone());
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("Pin Test App".to_string()),
        slug: Set("pin-test-app".to_string()),
        repo_name: Set("repo".to_string()),
        repo_owner: Set("owner".to_string()),
        preset: Set(Preset::NextJs),
        main_branch: Set("main".to_string()),
        directory: Set("/".to_string()),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let env = environments::ActiveModel {
        name: Set("production".to_string()),
        slug: Set("production".to_string()),
        subdomain: Set("pin-test".to_string()),
        host: Set("pin-test.example.test".to_string()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert env");

    // 1. Failed deployment cannot be pinned (409 conflict).
    let failed_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(env.id),
        slug: Set("pin-failed".to_string()),
        state: Set("failed".to_string()),
        image_name: Set(Some("ghcr.io/org/app:failed".to_string())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert failed dep");
    let err = service
        .set_deployment_pinned(project.id, failed_dep.id, true)
        .await
        .expect_err("failed deployment must not be pinnable");
    assert!(matches!(err, DeploymentError::DeploymentStateConflict { .. }), "{err:?}");

    // 2. Completed deployment without image/static artifact cannot be pinned (400).
    let empty_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(env.id),
        slug: Set("pin-no-artifact".to_string()),
        state: Set("completed".to_string()),
        image_name: Set(None),
        static_dir_location: Set(None),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert empty dep");
    let err = service
        .set_deployment_pinned(project.id, empty_dep.id, true)
        .await
        .expect_err("artifact-less deployment must not be pinnable");
    assert!(matches!(err, DeploymentError::InvalidDeploymentState(_)), "{err:?}");

    // 3. Pin up to MAX_PINNED_PER_PROJECT (5) succeeds; 6th fails with PinQuotaExceeded.
    let mut dep_ids = Vec::new();
    for i in 1..=(MAX_PINNED_PER_PROJECT + 1) {
        let dep = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(env.id),
            slug: Set(format!("pin-ok-{i}")),
            state: Set("stopped".to_string()),
            image_name: Set(Some(format!("ghcr.io/org/app:v{i}"))),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert ok dep");
        dep_ids.push(dep.id);
    }

    for (idx, dep_id) in dep_ids.iter().take(MAX_PINNED_PER_PROJECT as usize).enumerate() {
        let res = service
            .set_deployment_pinned(project.id, *dep_id, true)
            .await
            .expect("pin within quota");
        assert!(res.pinned);
        assert_eq!(res.project_pinned_count, (idx + 1) as u64);
        assert_eq!(res.project_pin_limit, MAX_PINNED_PER_PROJECT);
    }

    // Re-pinning an already pinned deployment is idempotent even at quota limit.
    let idempotent = service
        .set_deployment_pinned(project.id, dep_ids[0], true)
        .await
        .expect("idempotent re-pin");
    assert!(idempotent.pinned);
    assert_eq!(idempotent.project_pinned_count, MAX_PINNED_PER_PROJECT);

    // 6th deployment exceeds per-project quota.
    let quota_err = service
        .set_deployment_pinned(project.id, dep_ids[MAX_PINNED_PER_PROJECT as usize], true)
        .await
        .expect_err("6th pin must fail with quota exceeded");
    assert!(
        matches!(
            quota_err,
            DeploymentError::PinQuotaExceeded {
                scope: "project",
                limit: 5,
                current: 5
            }
        ),
        "{quota_err:?}"
    );

    // Unpinning one frees a slot for the 6th deployment.
    let unpinned = service
        .set_deployment_pinned(project.id, dep_ids[0], false)
        .await
        .expect("unpin");
    assert!(!unpinned.pinned);
    assert_eq!(unpinned.project_pinned_count, MAX_PINNED_PER_PROJECT - 1);

    let now_ok = service
        .set_deployment_pinned(project.id, dep_ids[MAX_PINNED_PER_PROJECT as usize], true)
        .await
        .expect("pin after unpin");
    assert!(now_ok.pinned);
    assert_eq!(now_ok.project_pinned_count, MAX_PINNED_PER_PROJECT);
}

#[tokio::test]
async fn restore_plan_reports_honest_strategies_across_worker_ssh_static_and_git_rebuild() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let service = build_deployment_service(db.clone());
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("Restore Plan App".to_string()),
        slug: Set("restore-plan-app".to_string()),
        repo_name: Set("repo".to_string()),
        repo_owner: Set("owner".to_string()),
        preset: Set(Preset::NextJs),
        source_type: Set(SourceType::Git),
        main_branch: Set("main".to_string()),
        directory: Set("/".to_string()),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    // Control-plane without local Docker -> target_kind = Worker, availability = MetadataOnly.
    let worker_env = environments::ActiveModel {
        name: Set("production".to_string()),
        slug: Set("production".to_string()),
        subdomain: Set("rp-prod".to_string()),
        host: Set("rp-prod.example.test".to_string()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert worker env");

    let ssh_env = environments::ActiveModel {
        name: Set("edge-ssh".to_string()),
        slug: Set("edge-ssh".to_string()),
        subdomain: Set("rp-ssh".to_string()),
        host: Set("rp-ssh.example.test".to_string()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        deployment_config: Set(Some(DeploymentConfig {
            target_ssh_server_id: Some(42),
            ..Default::default()
        })),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert ssh env");

    // 1. Reusable image on SSH target -> reuse_image + metadata_only + ssh
    let ssh_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(ssh_env.id),
        slug: Set("rp-ssh-1".to_string()),
        state: Set("stopped".to_string()),
        image_name: Set(Some("ghcr.io/org/app:sha1".to_string())),
        pinned: Set(true),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert ssh dep");
    let ssh_plan = service
        .plan_rollback(project.id, ssh_dep.id)
        .await
        .expect("ssh restore plan");
    assert!(ssh_plan.can_rollback);
    assert_eq!(ssh_plan.strategy, RestoreStrategy::ReuseImage);
    assert_eq!(ssh_plan.availability, RestoreAvailability::MetadataOnly);
    assert_eq!(ssh_plan.target_kind, RestoreTargetKind::Ssh);
    assert!(!ssh_plan.requires_rebuild);
    assert!(ssh_plan.pinned);

    // 2. Static deployment -> reuse_static + metadata_only
    let static_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(worker_env.id),
        slug: Set("rp-static-1".to_string()),
        state: Set("completed".to_string()),
        static_dir_location: Set(Some("/static/rp-static-1".to_string())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert static dep");
    let static_plan = service
        .plan_rollback(project.id, static_dep.id)
        .await
        .expect("static restore plan");
    assert!(static_plan.can_rollback);
    assert_eq!(static_plan.strategy, RestoreStrategy::ReuseStatic);
    assert_eq!(static_plan.availability, RestoreAvailability::MetadataOnly);
    assert!(!static_plan.requires_rebuild);

    // 3. Git deployment without image_name -> git_rebuild + requires_rebuild = true
    let git_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(worker_env.id),
        slug: Set("rp-git-1".to_string()),
        state: Set("stopped".to_string()),
        image_name: Set(None),
        commit_sha: Set(Some("abcdef1234567890".to_string())),
        branch_ref: Set(Some("main".to_string())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert git dep");
    let git_plan = service
        .plan_rollback(project.id, git_dep.id)
        .await
        .expect("git restore plan");
    assert!(git_plan.can_rollback);
    assert_eq!(git_plan.strategy, RestoreStrategy::GitRebuild);
    assert!(git_plan.requires_rebuild);
    assert_eq!(git_plan.commit_sha.as_deref(), Some("abcdef1234567890"));
    assert!(git_plan
        .reason
        .as_deref()
        .is_some_and(|r| r.contains("recorded Git commit")));

    // 3b. Branch-only Git deployment (no commit SHA) -> warns explicitly about branch HEAD drift
    let branch_only_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(worker_env.id),
        slug: Set("rp-branch-only-1".to_string()),
        state: Set("stopped".to_string()),
        commit_sha: Set(None),
        branch_ref: Set(Some("release-2".to_string())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert branch-only dep");
    let branch_plan = service
        .plan_rollback(project.id, branch_only_dep.id)
        .await
        .expect("branch-only restore plan");
    assert!(branch_plan.can_rollback);
    assert_eq!(branch_plan.strategy, RestoreStrategy::GitRebuild);
    assert!(branch_plan.requires_rebuild);
    assert!(branch_plan.commit_sha.is_none());
    assert!(branch_plan
        .reason
        .as_deref()
        .is_some_and(|r| r.contains("current HEAD of branch 'release-2'")));

    // 4. Failed deployment -> unavailable + can_rollback = false
    let failed_dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(worker_env.id),
        slug: Set("rp-failed-1".to_string()),
        state: Set("failed".to_string()),
        image_name: Set(Some("ghcr.io/org/app:failed".to_string())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert failed dep");
    let failed_plan = service
        .plan_rollback(project.id, failed_dep.id)
        .await
        .expect("failed restore plan");
    assert!(!failed_plan.can_rollback);
    assert_eq!(failed_plan.strategy, RestoreStrategy::Unavailable);
    assert_eq!(failed_plan.availability, RestoreAvailability::Unavailable);

    // 5. External hosting project -> unavailable
    let mut active_proj: projects::ActiveModel = projects::Entity::find_by_id(project.id)
        .filter(projects::Column::IsDeleted.eq(false))
        .one(db.as_ref())
        .await
        .expect("find project")
        .expect("project")
        .into();
    active_proj.hosting = Set(Hosting::External);
    active_proj.update(db.as_ref()).await.expect("update hosting");
    let ext_plan = service
        .plan_rollback(project.id, ssh_dep.id)
        .await
        .expect("external restore plan");
    assert!(!ext_plan.can_rollback);
    assert_eq!(ext_plan.strategy, RestoreStrategy::Unavailable);
}

#[tokio::test]
async fn concurrent_pin_requests_never_exceed_project_quota() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let service = Arc::new(build_deployment_service(db.clone()));
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("Concurrent Pin App".to_string()),
        slug: Set("concurrent-pin-app".to_string()),
        repo_name: Set("concurrent-pin-app".to_string()),
        repo_owner: Set("org".to_string()),
        directory: Set("/".to_string()),
        main_branch: Set("main".to_string()),
        preset: Set(Preset::Dockerfile),
        source_type: Set(SourceType::Git),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let env = environments::ActiveModel {
        project_id: Set(project.id),
        name: Set("production".to_string()),
        slug: Set("production".to_string()),
        subdomain: Set("concurrent-pin-prod".to_string()),
        host: Set("concurrent-pin.example.test".to_string()),
        upstreams: Set(UpstreamList::new()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert env");

    let mut dep_ids = Vec::new();
    for i in 0..8 {
        let dep = deployments::ActiveModel {
            project_id: Set(project.id),
            environment_id: Set(env.id),
            slug: Set(format!("conc-dep-{i}")),
            state: Set("stopped".to_string()),
            image_name: Set(Some(format!("ghcr.io/org/conc:v{i}"))),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert dep");
        dep_ids.push(dep.id);
    }

    let mut join_set = tokio::task::JoinSet::new();
    for dep_id in dep_ids {
        let svc = service.clone();
        let pid = project.id;
        join_set.spawn(async move { svc.set_deployment_pinned(pid, dep_id, true).await });
    }

    let mut succeeded = 0usize;
    let mut quota_exceeded = 0usize;
    while let Some(res) = join_set.join_next().await {
        match res.expect("task join") {
            Ok(pin_res) => {
                assert!(pin_res.pinned);
                succeeded += 1;
            }
            Err(DeploymentError::PinQuotaExceeded { scope, limit, .. }) => {
                assert_eq!(scope, "project");
                assert_eq!(limit, MAX_PINNED_PER_PROJECT);
                quota_exceeded += 1;
            }
            Err(other) => panic!("unexpected error under concurrent pin: {other}"),
        }
    }

    assert_eq!(succeeded, MAX_PINNED_PER_PROJECT as usize);
    assert_eq!(quota_exceeded, 3);
}

#[tokio::test]
async fn rollback_rejects_compose_deployment_without_image_as_invalid_deployment_state() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let now = Utc::now();

    let project = projects::ActiveModel {
        name: Set("compose-rb-test".into()),
        slug: Set("compose-rb-test".into()),
        repo_name: Set("".into()),
        repo_owner: Set("".into()),
        directory: Set(".".into()),
        main_branch: Set("main".into()),
        preset: Set(Preset::DockerCompose),
        source_type: Set(SourceType::Manual),
        hosting: Set(Hosting::Hosted),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert compose project");

    let env = environments::ActiveModel {
        project_id: Set(project.id),
        name: Set("production".into()),
        slug: Set("production".into()),
        subdomain: Set("compose-rb-prod".into()),
        host: Set("compose-rb-prod.localho.st".into()),
        upstreams: Set(UpstreamList::default()),
        deployment_config: Set(Some(DeploymentConfig::default())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert environment");

    let dep = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(env.id),
        slug: Set("compose-rb-1".into()),
        state: Set("completed".into()),
        image_name: Set(None),
        static_dir_location: Set(None),
        metadata: Set(Some(Default::default())),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert compose deployment without image_name");

    let svc = build_deployment_service(db.clone());

    let err = svc
        .rollback_to_deployment(project.id, dep.id)
        .await
        .expect_err("compose deployment without single image_name must reject rollback");

    assert!(
        matches!(
            err,
            DeploymentError::InvalidDeploymentState(ref msg)
                if msg.contains("no reusable image reference")
        ),
        "expected InvalidDeploymentState (400), got: {err:?}"
    );

    let total_rows = deployments::Entity::find()
        .filter(deployments::Column::ProjectId.eq(project.id))
        .all(db.as_ref())
        .await
        .expect("query deployments")
        .len();
    assert_eq!(
        total_rows, 1,
        "rollback rejection must not leave an orphan deployment row"
    );
}
