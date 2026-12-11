// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::collections::BTreeMap;
use std::sync::Arc;

use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Statement};
use webcasa_core::{async_trait::async_trait, Job, JobQueue, JobReceiver, QueueError};
use webcasa_entities::{source_type::SourceType, ssh_servers, types::Hosting};
use webcasa_projects::services::types::{CreateProjectRequest, ProjectError};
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

fn base_request(name: &str, target_ssh_server_id: Option<i32>) -> CreateProjectRequest {
    CreateProjectRequest {
        cloudflare_enabled: None,
        delivery_provider: None,
        name: name.to_string(),
        expected_slug: None,
        repo_name: None,
        repo_owner: None,
        directory: "/".to_string(),
        main_branch: "main".to_string(),
        preset: "dockerfile".to_string(),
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
        exposed_port: Some(8080),
        cpu_request: None,
        cpu_limit: None,
        memory_request: None,
        memory_limit: None,
        source_type: SourceType::DockerImage,
        template_slug: None,
        hosting: Hosting::Hosted,
        target_ssh_server_id,
    }
}

async fn insert_ssh_server(
    db: &webcasa_database::DbConnection,
    name: &str,
    host: &str,
    fingerprint: Option<&str>,
    status: &str,
) -> ssh_servers::Model {
    let now = chrono::Utc::now().to_rfc3339();
    db.execute_raw(Statement::from_sql_and_values(
        db.get_database_backend(),
        "INSERT INTO ssh_servers (name, host, port, username, auth_type, encrypted_credential, host_key_algorithm, host_key_fingerprint, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
        [
            name.into(),
            host.into(),
            22i32.into(),
            "deploy".into(),
            "private_key".into(),
            "enc:dummy".into(),
            fingerprint.map(|_| "ssh-ed25519".to_string()).into(),
            fingerprint.map(str::to_string).into(),
            status.into(),
            now.clone().into(),
            now.into(),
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
async fn create_project_validates_and_persists_target_ssh_server_id() {
    let test_db = TestDatabase::with_migrations()
        .await
        .expect("migrated test db");
    let db = test_db.db.clone();
    let service = build_project_service(db.clone());

    // 1. Non-existent SSH server is rejected with 400 InvalidInput.
    let err = match service
        .create_project(base_request("Missing Ssh App", Some(9999)))
        .await
    {
        Ok(_) => panic!("missing ssh server must fail"),
        Err(e) => e,
    };
    assert!(
        matches!(err, ProjectError::InvalidInput(_)),
        "expected InvalidInput, got {err:?}"
    );

    // 2. Unverified SSH server (no host key fingerprint) is rejected.
    let unverified = insert_ssh_server(
        db.as_ref(),
        "unverified-edge",
        "198.51.100.10",
        None,
        "pending_verification",
    )
    .await;

    let unverified_err = match service
        .create_project(base_request("Unverified Ssh App", Some(unverified.id)))
        .await
    {
        Ok(_) => panic!("unverified ssh server must fail"),
        Err(e) => e,
    };
    assert!(matches!(unverified_err, ProjectError::InvalidInput(_)));

    // 3. Verified deployable SSH server succeeds and binds cleanly (clearing cluster targets).
    let ready = insert_ssh_server(
        db.as_ref(),
        "ready-edge",
        "198.51.100.11",
        Some("SHA256:verified-fingerprint-test"),
        "online",
    )
    .await;

    let created = match service
        .create_project(base_request("Ready Ssh App", Some(ready.id)))
        .await
    {
        Ok(p) => p,
        Err(e) => panic!("ready ssh server should create project: {e:?}"),
    };
    let cfg = created
        .deployment_config
        .expect("project deployment_config persisted");
    assert_eq!(cfg.target_ssh_server_id, Some(ready.id));
    assert!(cfg.target_nodes.is_none());
    assert!(cfg.target_labels.is_none());

    // 4. External/monitoring-only project rejects target_ssh_server_id.
    let mut external_req = base_request("External Monitor App", Some(ready.id));
    external_req.source_type = SourceType::External;
    external_req.hosting = Hosting::External;
    let ext_err = match service.create_project(external_req).await {
        Ok(_) => panic!("external project cannot bind ssh target"),
        Err(e) => e,
    };
    assert!(matches!(ext_err, ProjectError::InvalidInput(_)));

    // 5. Docker Compose and Static presets reject target_ssh_server_id at creation.
    let mut compose_req = base_request("Compose Ssh App", Some(ready.id));
    compose_req.preset = "docker-compose".to_string();
    let compose_err = match service.create_project(compose_req).await {
        Ok(_) => panic!("docker-compose project cannot bind ssh target"),
        Err(e) => e,
    };
    assert!(matches!(compose_err, ProjectError::InvalidInput(_)));

    let mut static_req = base_request("Static Ssh App", Some(ready.id));
    static_req.preset = "vite".to_string();
    let static_err = match service.create_project(static_req).await {
        Ok(_) => panic!("static preset project cannot bind ssh target"),
        Err(e) => e,
    };
    assert!(matches!(static_err, ProjectError::InvalidInput(_)));

    // 6. Post-creation update_deployment_config also rejects binding SSH target
    //    on an external/monitoring project or a static project.
    let mut valid_ext_req = base_request("External Monitor Clean", None);
    valid_ext_req.source_type = SourceType::External;
    valid_ext_req.hosting = Hosting::External;
    valid_ext_req.repo_name = None;
    valid_ext_req.repo_owner = None;
    let ext_project = service
        .create_project(valid_ext_req)
        .await
        .expect("create clean external project");
    let ext_update_req: webcasa_projects::handlers::UpdateDeploymentConfigRequest =
        serde_json::from_value(serde_json::json!({
            "targetSshServerId": ready.id
        }))
        .expect("deserialize update deployment config request");
    assert_eq!(ext_update_req.target_ssh_server_id, Some(Some(ready.id)));
    let ext_update_err = match service
        .update_project_deployment_config(
            ext_project.id,
            ext_update_req,
            webcasa_config::CeilingEnforcement::Bypass,
            webcasa_core::docker_socket_grant::DeployCaller::from_instance_admin(true),
        )
        .await
    {
        Ok(_) => panic!("external project must reject SSH target on deployment-config update"),
        Err(e) => e,
    };
    assert!(matches!(ext_update_err, ProjectError::InvalidInput(_)));
}

#[test]
fn create_project_dto_distinguishes_omitted_vs_explicit_null_target_ssh_server_id() {
    use webcasa_projects::handlers::CreateProjectRequest as HttpCreateProjectRequest;

    let omitted: HttpCreateProjectRequest = serde_json::from_value(serde_json::json!({
        "name": "demo",
        "preset": "nodejs",
        "directory": ".",
        "main_branch": "main"
    }))
    .expect("deserialize omitted");
    assert_eq!(omitted.target_ssh_server_id, None);

    let explicit_null: HttpCreateProjectRequest = serde_json::from_value(serde_json::json!({
        "name": "demo",
        "preset": "nodejs",
        "directory": ".",
        "main_branch": "main",
        "target_ssh_server_id": null
    }))
    .expect("deserialize explicit null");
    assert_eq!(explicit_null.target_ssh_server_id, Some(None));

    let explicit_id: HttpCreateProjectRequest = serde_json::from_value(serde_json::json!({
        "name": "demo",
        "preset": "nodejs",
        "directory": ".",
        "main_branch": "main",
        "target_ssh_server_id": 42
    }))
    .expect("deserialize explicit id");
    assert_eq!(explicit_id.target_ssh_server_id, Some(Some(42)));
}
