// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::collections::BTreeMap;
use std::sync::Arc;

use webcasa_core::{async_trait::async_trait, Job, JobQueue, JobReceiver, QueueError};
use webcasa_entities::{source_type::SourceType, types::Hosting};
use webcasa_projects::services::types::CreateProjectRequest;
use webcasa_projects::services::ProjectService;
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
async fn create_project_with_static_preset_slug_succeeds() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let svc = build_project_service(test_db.db.clone());

    let req = CreateProjectRequest {
        cloudflare_enabled: None,
        delivery_provider: None,
        name: "static-slug-regression".to_string(),
        expected_slug: None,
        repo_name: None,
        repo_owner: None,
        directory: ".".to_string(),
        main_branch: "main".to_string(),
        preset: "static".to_string(),
        preset_config: None,
        environment_variables: None,
        automatic_deploy: false,
        storage_service_ids: Vec::new(),
        storage_service_env_aliases: BTreeMap::new(),
        storage_service_claim_ids: Vec::new(),
        storage_service_claim_user_id: None,
        is_public_repo: None,
        git_url: None,
        git_provider_connection_id: None,
        exposed_port: None,
        cpu_request: None,
        cpu_limit: None,
        memory_request: None,
        memory_limit: None,
        source_type: SourceType::StaticFiles,
        template_slug: None,
        hosting: Hosting::Hosted,
        target_ssh_server_id: None,
    };

    let created = svc
        .create_project(req)
        .await
        .expect("creating a static_files project with preset='static' must succeed");

    assert_eq!(created.preset.as_deref(), Some("static"));
    assert_eq!(created.project_type, "static");
}
