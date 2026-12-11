// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::sync::Arc;

use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Set, Statement,
};
use webcasa_core::{async_trait::async_trait, Job, JobQueue, JobReceiver, QueueError};
use webcasa_entities::{
    delivery_profiles, deployment_config::DeploymentConfig, deployment_containers, deployments,
    dns_providers, domain_delivery_bindings, environments, external_services, preset::Preset,
    project_custom_domains, project_services, projects, ssh_servers,
    upstream_config::UpstreamList,
};
use webcasa_projects::services::{types::ProjectError, ProjectService};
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

fn build_project_service(db: Arc<webcasa_database::DbConnection>) -> ProjectService {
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
    let encryption_service = Arc::new(
        webcasa_core::EncryptionService::new(
            "0000000000000000000000000000000000000000000000000000000000000000",
        )
        .expect("encryption service"),
    );
    let docker = Arc::new(
        bollard::Docker::connect_with_local_defaults()
            .or_else(|_| bollard::Docker::connect_with_http_defaults())
            .expect("docker client handle"),
    );
    let external_service_manager = Arc::new(webcasa_providers::ExternalServiceManager::new(
        db.clone(),
        encryption_service.clone(),
        docker,
        Arc::new(webcasa_providers::DnsRegistry::new(db.clone())),
    ));
    let queue: Arc<dyn JobQueue> = Arc::new(NoopJobQueue);
    let git_provider_manager = Arc::new(webcasa_git::GitProviderManager::new(
        db.clone(),
        encryption_service.clone(),
        queue.clone(),
        config_service.clone(),
        Arc::new(webcasa_core::NoopAuditLogger),
    ));
    let environment_service = Arc::new(webcasa_environments::EnvironmentService::new(
        db.clone(),
        config_service.clone(),
    ));

    ProjectService::new(
        db,
        queue,
        config_service,
        external_service_manager,
        git_provider_manager,
        environment_service,
        encryption_service,
    )
}

#[tokio::test]
async fn preview_project_deletion_counts_resources_redacts_by_permission_and_reports_blockers() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let service = build_project_service(db.clone());

    let now = chrono::Utc::now();
    let now_rfc3339 = now.to_rfc3339();
    db.execute_raw(Statement::from_sql_and_values(
        db.get_database_backend(),
        "INSERT INTO ssh_servers (name, host, port, username, auth_type, encrypted_credential, host_key_algorithm, host_key_fingerprint, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
        [
            "edge-ssh-01".into(),
            "10.0.1.50".into(),
            22i32.into(),
            "ops".into(),
            "private_key".into(),
            "enc:dummy".into(),
            "ssh-ed25519".into(),
            "SHA256:testfingerprint000000000000000000000000000".into(),
            "online".into(),
            now_rfc3339.clone().into(),
            now_rfc3339.into(),
        ],
    ))
    .await
    .expect("insert ssh server");
    let ssh_server = ssh_servers::Entity::find()
        .filter(ssh_servers::Column::Name.eq("edge-ssh-01"))
        .one(db.as_ref())
        .await
        .expect("query ssh server")
        .expect("ssh server row");

    let deployment_config = DeploymentConfig {
        target_ssh_server_id: Some(ssh_server.id),
        ..Default::default()
    };
    let project = projects::ActiveModel {
        name: Set("Preview Service".to_string()),
        slug: Set("preview-service".to_string()),
        repo_name: Set("repo".to_string()),
        repo_owner: Set("owner".to_string()),
        preset: Set(Preset::NextJs),
        main_branch: Set("main".to_string()),
        directory: Set("/".to_string()),
        deployment_config: Set(Some(deployment_config)),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert project");

    let environment = environments::ActiveModel {
        name: Set("production".to_string()),
        slug: Set("production".to_string()),
        subdomain: Set("preview-service".to_string()),
        host: Set("preview-service.example.test".to_string()),
        upstreams: Set(UpstreamList::default()),
        project_id: Set(project.id),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert environment");

    let deployment = deployments::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(environment.id),
        slug: Set("dep-preview-1".to_string()),
        state: Set("deployed".to_string()),
        metadata: Set(None),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert deployment");

    deployment_containers::ActiveModel {
        deployment_id: Set(deployment.id),
        container_id: Set("cid-active-1".to_string()),
        container_name: Set("preview-web-1".to_string()),
        health_state: Set("healthy".to_string()),
        created_at: Set(now),
        deployed_at: Set(now),
        deleted_at: Set(None),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert active container");
    deployment_containers::ActiveModel {
        deployment_id: Set(deployment.id),
        container_id: Set("cid-deleted-1".to_string()),
        container_name: Set("preview-web-old".to_string()),
        health_state: Set("unknown".to_string()),
        created_at: Set(now),
        deployed_at: Set(now),
        deleted_at: Set(Some(now)),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert deleted container");

    let ext_service = external_services::ActiveModel {
        name: Set("primary-db".to_string()),
        service_type: Set("postgres".to_string()),
        status: Set("running".to_string()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert external service");
    project_services::ActiveModel {
        project_id: Set(project.id),
        service_id: Set(ext_service.id),
        database_provisioning_mode: Set("shared".to_string()),
        env_aliases: Set(serde_json::json!({})),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("link external service");

    let custom_domain = project_custom_domains::ActiveModel {
        project_id: Set(project.id),
        environment_id: Set(environment.id),
        domain: Set("app.preview.test".to_string()),
        status: Set("active".to_string()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert custom domain");

    let provider = dns_providers::ActiveModel {
        name: Set("Manual".into()),
        provider_type: Set("manual".into()),
        credentials: Set("{}".into()),
        is_active: Set(true),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert dns provider");
    let profile = delivery_profiles::ActiveModel {
        name: Set("Direct".into()),
        provider_kind: Set("direct".into()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert delivery profile");
    let binding = domain_delivery_bindings::ActiveModel {
        hostname: Set("app.preview.test".into()),
        project_id: Set(project.id),
        environment_id: Set(environment.id),
        custom_domain_id: Set(custom_domain.id),
        profile_id: Set(profile.id),
        profile_source: Set("project".into()),
        dns_provider_id: Set(provider.id),
        zone: Set("preview.test".into()),
        origin_target: Set("192.0.2.10".into()),
        record_type: Set("A".into()),
        proxied: Set(false),
        status: Set("dns_configured".into()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    }
    .insert(db.as_ref())
    .await
    .expect("insert delivery binding");

    // Without cross-resource read permissions, names are redacted while counts remain accurate.
    let redacted = service
        .preview_project_deletion(project.id, false, false)
        .await
        .expect("redacted preview");
    assert_eq!(redacted.project_id, project.id);
    assert_eq!(redacted.environment_count, 1);
    assert_eq!(redacted.active_container_count, 1);
    assert_eq!(redacted.custom_domain_count, 1);
    assert_eq!(redacted.linked_service_count, 1);
    assert!(redacted.linked_service_names.is_empty());
    assert!(redacted.linked_services_redacted);
    assert_eq!(redacted.target_ssh_server_count, 1);
    assert!(redacted.target_ssh_server_names.is_empty());
    assert!(redacted.target_ssh_servers_redacted);
    assert_eq!(redacted.delivery_binding_count, 1);
    assert_eq!(
        redacted.delivery_binding_hostnames,
        vec!["app.preview.test".to_string()]
    );
    assert!(!redacted.can_delete);
    assert_eq!(redacted.blocking_reasons.len(), 1);

    // With full read permissions, cross-resource names are revealed.
    let full = service
        .preview_project_deletion(project.id, true, true)
        .await
        .expect("full preview");
    assert_eq!(full.linked_service_names, vec!["primary-db".to_string()]);
    assert!(!full.linked_services_redacted);
    assert_eq!(
        full.target_ssh_server_names,
        vec!["edge-ssh-01".to_string()]
    );
    assert!(!full.target_ssh_servers_redacted);
    assert!(!full.can_delete);

    // Once the CDN delivery binding is removed, deletion is unblocked.
    domain_delivery_bindings::Entity::delete_by_id(binding.id)
        .exec(db.as_ref())
        .await
        .expect("delete delivery binding");
    let unblocked = service
        .preview_project_deletion(project.id, true, true)
        .await
        .expect("unblocked preview");
    assert!(unblocked.can_delete);
    assert!(unblocked.blocking_reasons.is_empty());
    assert_eq!(unblocked.delivery_binding_count, 0);

    // Missing project returns NotFound carrying the ID.
    let missing = service.preview_project_deletion(999_999, true, true).await;
    assert!(
        matches!(missing, Err(ProjectError::NotFound(ref msg)) if msg.contains("999999")),
        "{missing:?}"
    );
}
