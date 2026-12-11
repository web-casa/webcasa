// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use chrono::Utc;
use sea_orm::{ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Set, Statement};
use webcasa_deployments::services::workflow_execution_service::{
    preflight_ssh_target_placement, WorkflowExecutionError,
};
use webcasa_entities::{
    deployment_config::DeploymentConfig,
    deployment_jobs, environments,
    preset::Preset,
    projects, ssh_servers,
    types::JobStatus,
    upstream_config::UpstreamList,
};
use webcasa_test_utils::TestDatabase;

fn make_job(deployment_id: i32, job_id: &str, job_type: &str) -> deployment_jobs::Model {
    let now = Utc::now();
    deployment_jobs::Model {
        id: 1,
        deployment_id,
        job_id: job_id.to_string(),
        job_type: job_type.to_string(),
        name: job_type.to_string(),
        description: None,
        status: JobStatus::Pending,
        created_at: now,
        updated_at: now,
        started_at: None,
        finished_at: None,
        log_id: format!("log-{job_id}"),
        error_message: None,
        job_config: None,
        dependencies: None,
        execution_order: Some(1),
        outputs: None,
    }
}

async fn insert_ssh_server(
    db: &sea_orm::DatabaseConnection,
    name: &str,
    host: &str,
    fingerprint: Option<&str>,
    status: &str,
) -> ssh_servers::Model {
    db.execute_raw(Statement::from_sql_and_values(
        db.get_database_backend(),
        "INSERT INTO ssh_servers (name, host, port, username, auth_type, encrypted_credential, host_key_fingerprint, status, config_version, created_at, updated_at) VALUES ($1, $2, 22, 'deploy', 'private_key', 'enc', $3, $4, 1, '2026-12-09T00:00:00Z', '2026-12-09T00:00:00Z')",
        vec![
            name.into(),
            host.into(),
            fingerprint.map(str::to_string).into(),
            status.into(),
        ],
    ))
    .await
    .expect("insert ssh server");

    ssh_servers::Entity::find()
        .filter(ssh_servers::Column::Name.eq(name))
        .one(db)
        .await
        .expect("query ssh server")
        .expect("inserted ssh server")
}

#[tokio::test]
async fn preflight_revalidates_ssh_target_before_build_and_fails_closed_for_static_and_compose() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();

    let mut project = projects::ActiveModel {
        name: Set("SSH Preflight App".to_string()),
        slug: Set("ssh-preflight-app".to_string()),
        repo_name: Set("ssh-preflight-app".to_string()),
        repo_owner: Set("owner".to_string()),
        directory: Set(".".to_string()),
        main_branch: Set("main".to_string()),
        preset: Set(Preset::NodeJs),
        created_at: Set(Utc::now()),
        updated_at: Set(Utc::now()),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let mut environment = environments::ActiveModel {
        project_id: Set(project.id),
        name: Set("production".to_string()),
        slug: Set("production".to_string()),
        subdomain: Set("ssh-preflight-app".to_string()),
        host: Set("ssh-preflight-app.example.test".to_string()),
        upstreams: Set(UpstreamList::default()),
        created_at: Set(Utc::now()),
        updated_at: Set(Utc::now()),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert environment");

    let container_jobs = [make_job(100, "deploy_image", "DeployImageJob")];
    let static_jobs = [make_job(100, "deploy_static", "DeployStaticJob")];
    let compose_jobs = [make_job(100, "deploy_compose", "DeployComposeJob")];

    let with_ssh = |id: i32| {
        let mut cfg = DeploymentConfig::default();
        cfg.target_ssh_server_id = Some(id);
        Some(cfg)
    };

    // 0. No SSH target configured returns Ok(false).
    let none_res = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &container_jobs,
    )
    .await
    .expect("no ssh target is ok");
    assert!(!none_res);

    // 1. Deleted / non-existent SSH server fails preflight before build.
    project.deployment_config = with_ssh(99_999);
    environment.deployment_config = None;
    let missing_err = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &container_jobs,
    )
    .await
    .expect_err("deleted SSH server must fail preflight");
    assert!(matches!(missing_err, WorkflowExecutionError::Validation(_)));

    // 2. Host-key-mismatch SSH server fails preflight.
    let mismatched = insert_ssh_server(
        db.as_ref(),
        "mismatched-preflight",
        "198.51.100.71",
        Some("SHA256:old-key"),
        "host_key_mismatch",
    )
    .await;
    project.deployment_config = with_ssh(mismatched.id);
    let mismatch_err = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &container_jobs,
    )
    .await
    .expect_err("host_key_mismatch SSH server must fail preflight");
    assert!(matches!(mismatch_err, WorkflowExecutionError::Validation(_)));

    // 3. Verified online SSH server passes for container jobs (both project
    //    default and environment override).
    let ready = insert_ssh_server(
        db.as_ref(),
        "ready-preflight",
        "198.51.100.72",
        Some("SHA256:verified-key"),
        "online",
    )
    .await;
    project.deployment_config = with_ssh(ready.id);
    let ok_default = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &container_jobs,
    )
    .await
    .expect("verified project SSH server passes");
    assert!(ok_default);

    // Environment override supersedes mismatched project default.
    project.deployment_config = with_ssh(mismatched.id);
    environment.deployment_config = with_ssh(ready.id);
    let ok_override = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &container_jobs,
    )
    .await
    .expect("verified environment SSH override passes");
    assert!(ok_override);

    // 4. Static and Compose workflows with a resolved SSH target fail closed
    //    instead of silently deploying locally.
    let static_err = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &static_jobs,
    )
    .await
    .expect_err("static workflow with SSH target must fail closed");
    assert!(matches!(static_err, WorkflowExecutionError::Validation(_)));

    let compose_err = preflight_ssh_target_placement(
        db.as_ref(),
        &project,
        &environment,
        100,
        &compose_jobs,
    )
    .await
    .expect_err("compose workflow with SSH target must fail closed");
    assert!(matches!(compose_err, WorkflowExecutionError::Validation(_)));
}
