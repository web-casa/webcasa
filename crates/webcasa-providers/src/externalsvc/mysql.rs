// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Managed MySQL service provider.
//!
//! Supports official MySQL 8.4 LTS, 9.7, and 26.10 images (plus custom or
//! WAL-G images). Container initialization variables (`MYSQL_ROOT_PASSWORD`,
//! `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`) are strictly separated
//! from application connection variables (`MYSQL_HOST`, `MYSQL_PORT`,
//! `MYSQL_URL`, `DATABASE_URL`) so `MYSQL_HOST` is never injected into the
//! MySQL server container itself.

use async_trait::async_trait;
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HealthConfig, HostConfig, NetworkingConfig, PortBinding,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptions,
    ListContainersOptionsBuilder, RemoveContainerOptionsBuilder, RemoveVolumeOptionsBuilder,
    RenameContainerOptions, StartContainerOptions, StopContainerOptionsBuilder,
};
use bollard::Docker;
use futures::TryStreamExt;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::net::TcpStream;
use tokio::sync::RwLock;
use tokio_util::sync::CancellationToken;
use tracing::{info, warn};
use webcasa_providers_core::externalsvc::error::{EngineError, Result};
use webcasa_providers_core::externalsvc::naming::mysql_container_name;
use webcasa_providers_core::externalsvc::server_tls::{
    install_tls_directory, ServerTlsMaterial, ServerTlsMode, TlsInstallTarget, SERVER_CERT_FILE,
    SERVER_KEY_FILE, SERVER_TLS_FINGERPRINT_LABEL, SERVER_TLS_MATERIAL_PARAM,
    SERVER_TLS_MODE_PARAM,
};
use webcasa_providers_core::externalsvc::{
    exact_container_name_filter, exact_named_container, DockerResourceNames, ExternalService,
    HealthProbeResult, RestoreCapabilities, RestoreContext, RuntimeEnvVar, ServiceConfig,
    ServiceResourceLimits, ServiceType,
};

fn is_container_not_found(err: &bollard::errors::Error) -> bool {
    matches!(
        err,
        bollard::errors::Error::DockerResponseServerError {
            status_code: 404,
            ..
        }
    )
}

pub const DEFAULT_MYSQL_IMAGE: &str = "mysql:8.4";

const MYSQL_INTERNAL_PORT: &str = "3306";
/// Container mount target for the dedicated MySQL server TLS volume.
const MYSQL_TLS_MOUNT_TARGET: &str = "/etc/mysql/tls";
/// Subdirectory symlink inside `MYSQL_TLS_MOUNT_TARGET` written by `install_tls_directory`.
const MYSQL_TLS_DIR_NAME: &str = "current";

/// Server CLI flags enabling managed TLS on a standalone MySQL container.
pub fn mysql_server_tls_args(mode: Option<ServerTlsMode>, has_tls: bool) -> Vec<String> {
    if !has_tls {
        return Vec::new();
    }
    let mut args = vec![
        format!("--ssl-cert={MYSQL_TLS_MOUNT_TARGET}/{MYSQL_TLS_DIR_NAME}/{SERVER_CERT_FILE}"),
        format!("--ssl-key={MYSQL_TLS_MOUNT_TARGET}/{MYSQL_TLS_DIR_NAME}/{SERVER_KEY_FILE}"),
    ];
    if mode == Some(ServerTlsMode::Required) {
        args.push("--require-secure-transport=ON".to_string());
    }
    args
}

fn default_host() -> String {
    "localhost".to_string()
}

fn default_database() -> String {
    "app".to_string()
}

fn default_username() -> String {
    "app".to_string()
}

fn default_docker_image() -> String {
    DEFAULT_MYSQL_IMAGE.to_string()
}

/// Input configuration for creating a MySQL service.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
#[schemars(
    title = "MySQL Configuration",
    description = "Configuration for MySQL database service"
)]
pub struct MysqlInputConfig {
    /// MySQL host address
    #[serde(default = "default_host")]
    pub host: String,

    /// MySQL port (auto-assigned if not provided)
    pub port: Option<String>,

    /// Default database name
    #[serde(default = "default_database")]
    pub database: String,

    /// Application username
    #[serde(default = "default_username")]
    pub username: String,

    /// Application user password (auto-generated if not provided)
    #[serde(default)]
    pub password: Option<String>,

    /// MySQL root password (auto-generated if not provided)
    #[serde(default)]
    pub root_password: Option<String>,

    /// Full Docker image reference (e.g., "mysql:8.4", "mysql:9.7", "mysql:26.10")
    #[serde(default = "default_docker_image")]
    pub docker_image: String,

    /// Real Docker container name when imported from an existing container.
    #[serde(default)]
    #[schemars(skip)]
    pub container_name: Option<String>,

    /// Optional CPU and memory limits applied to the container.
    #[serde(default)]
    #[schemars(skip)]
    pub resources: Option<ServiceResourceLimits>,

    /// Extra environment variables passed to the container.
    /// Variables Web.Casa manages are refused: `MYSQL_*`.
    #[serde(default)]
    pub env: Option<BTreeMap<String, String>>,

    /// Managed server TLS mode injected internally on container lifecycle calls.
    #[serde(default, rename = "server_tls_mode")]
    #[schemars(skip)]
    pub server_tls_mode: Option<ServerTlsMode>,

    /// Managed server TLS certificate material injected internally at runtime.
    #[serde(default, rename = "server_tls_material")]
    #[schemars(skip)]
    pub server_tls_material: Option<ServerTlsMaterial>,
}

#[derive(Debug, Clone)]
struct MysqlConfig {
    host: String,
    port: String,
    database: String,
    username: String,
    password: String,
    root_password: String,
    docker_image: String,
    container_name: Option<String>,
    resources: Option<ServiceResourceLimits>,
    env: BTreeMap<String, String>,
    server_tls_mode: Option<ServerTlsMode>,
    server_tls_material: Option<ServerTlsMaterial>,
}

pub struct MysqlService {
    name: String,
    docker: Arc<Docker>,
    config: RwLock<Option<MysqlConfig>>,
}

impl MysqlService {
    pub fn new(name: String, docker: Arc<Docker>) -> Self {
        Self {
            name,
            docker,
            config: RwLock::new(None),
        }
    }

    pub fn parameter_schema() -> Option<serde_json::Value> {
        let schema = schemars::schema_for!(MysqlInputConfig);
        serde_json::to_value(schema).ok()
    }

    fn container_name(&self) -> String {
        mysql_container_name(&self.name)
    }

    fn volume_name(&self) -> String {
        format!("mysql_{}_data", self.name)
    }

    fn tls_volume_name(&self) -> String {
        format!("mysql_tls_{}", self.name)
    }

    async fn ensure_network(&self) -> Result<()> {
        let network_name = webcasa_core::NETWORK_NAME.as_str();
        if self.docker.inspect_network(network_name, None).await.is_ok() {
            return Ok(());
        }
        let options = bollard::models::NetworkCreateRequest {
            name: network_name.to_string(),
            driver: Some("bridge".to_string()),
            ..Default::default()
        };
        if let Err(err) = self.docker.create_network(options).await {
            if !err.to_string().contains("already exists") {
                return Err(EngineError::failed(
                    &self.name,
                    format!("Failed to create Docker network {network_name}: {err}"),
                ));
            }
        }
        Ok(())
    }

    async fn pull_image_if_needed(&self, image: &str) -> Result<()> {
        if self.docker.inspect_image(image).await.is_ok() {
            return Ok(());
        }
        info!(service = %self.name, image = %image, "Pulling MySQL Docker image");
        let options = CreateImageOptionsBuilder::default()
            .from_image(image)
            .build();
        let mut stream = self.docker.create_image(Some(options), None, None);
        while stream
            .try_next()
            .await
            .map_err(|e| EngineError::failed(&self.name, format!("Failed to pull MySQL image {image}: {e}")))?
            .is_some()
        {}
        Ok(())
    }

    fn parse_config(&self, config: &ServiceConfig) -> Result<MysqlConfig> {
        let input: MysqlInputConfig = serde_json::from_value(config.parameters.clone())
            .map_err(|e| EngineError::invalid_input(&self.name, format!("Invalid MySQL parameters: {e}")))?;
        let port = input
            .port
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| MYSQL_INTERNAL_PORT.to_string());
        let password = input
            .password
            .filter(|p| !p.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(&self.name, "MySQL password must be provided")
            })?;
        let root_password = input
            .root_password
            .filter(|p| !p.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(
                    &self.name,
                    "MySQL root_password must be provided separately from the application password",
                )
            })?;
        let docker_image = if input.docker_image.trim().is_empty() {
            DEFAULT_MYSQL_IMAGE.to_string()
        } else {
            input.docker_image
        };
        let server_tls_mode = input.server_tls_mode.or_else(|| {
            config
                .parameters
                .get(SERVER_TLS_MODE_PARAM)
                .and_then(|v| serde_json::from_value::<ServerTlsMode>(v.clone()).ok())
        });
        let server_tls_material = input.server_tls_material.or_else(|| {
            config
                .parameters
                .get(SERVER_TLS_MATERIAL_PARAM)
                .and_then(|v| serde_json::from_value::<ServerTlsMaterial>(v.clone()).ok())
        });
        Ok(MysqlConfig {
            host: if input.host.trim().is_empty() {
                default_host()
            } else {
                input.host
            },
            port,
            database: if input.database.trim().is_empty() {
                default_database()
            } else {
                input.database
            },
            username: if input.username.trim().is_empty() {
                default_username()
            } else {
                input.username
            },
            password,
            root_password,
            docker_image,
            container_name: input.container_name,
            resources: input.resources,
            env: input.env.unwrap_or_default(),
            server_tls_mode,
            server_tls_material,
        })
    }

    fn desired_tls_enabled(parsed: &MysqlConfig) -> bool {
        parsed.server_tls_material.is_some()
            && parsed.server_tls_mode.is_none_or(ServerTlsMode::offers_tls)
    }

    fn container_matches_desired(
        info: &bollard::models::ContainerInspectResponse,
        parsed: &MysqlConfig,
    ) -> bool {
        let cfg = match info.config.as_ref() {
            Some(cfg) => cfg,
            None => return false,
        };
        if cfg.image.as_deref() != Some(parsed.docker_image.as_str()) {
            return false;
        }
        let cmd = cfg.cmd.as_deref().unwrap_or_default();
        let live_state = crate::services::manager::server_tls::container_tls_state(
            cmd,
            cfg.env.as_deref().unwrap_or_default(),
            cfg.labels.as_ref(),
        );
        let has_tls_mount = info
            .mounts
            .as_deref()
            .unwrap_or_default()
            .iter()
            .any(|m| m.destination.as_deref() == Some(MYSQL_TLS_MOUNT_TARGET));
        let desired_tls = Self::desired_tls_enabled(parsed);
        if !desired_tls {
            return matches!(live_state, crate::managed_tls::ContainerTlsState::Off)
                && !has_tls_mount;
        }
        let crate::managed_tls::ContainerTlsState::On { fingerprint_sha256 } = live_state else {
            return false;
        };
        if !has_tls_mount {
            return false;
        }
        let desired_fp = parsed
            .server_tls_material
            .as_ref()
            .map(|m| m.fingerprint_sha256.as_str());
        if fingerprint_sha256.as_deref() != desired_fp {
            return false;
        }
        let has_require_secure = cmd
            .iter()
            .any(|t| t.trim().eq_ignore_ascii_case("--require-secure-transport=ON"));
        let wants_require_secure = parsed.server_tls_mode == Some(ServerTlsMode::Required);
        has_require_secure == wants_require_secure
    }

    async fn create_mysql_container(
        &self,
        parsed: &MysqlConfig,
        container_name: &str,
    ) -> Result<()> {
        // Strictly inject only server initialization variables (never MYSQL_HOST).
        let mut env_vars = vec![
            format!("MYSQL_ROOT_PASSWORD={}", parsed.root_password),
            format!("MYSQL_DATABASE={}", parsed.database),
            format!("MYSQL_USER={}", parsed.username),
            format!("MYSQL_PASSWORD={}", parsed.password),
        ];
        for (k, v) in &parsed.env {
            if k.to_ascii_uppercase().starts_with("MYSQL_") {
                continue;
            }
            env_vars.push(format!("{k}={v}"));
        }

        let mut port_bindings = HashMap::new();
        port_bindings.insert(
            format!("{MYSQL_INTERNAL_PORT}/tcp"),
            Some(vec![PortBinding {
                host_ip: Some("127.0.0.1".to_string()),
                host_port: Some(parsed.port.clone()),
            }]),
        );

        let mut binds = vec![format!("{}:/var/lib/mysql", self.volume_name())];
        let mut server_cmd = Vec::new();
        let mut container_labels = HashMap::new();

        if let Some(material) = parsed
            .server_tls_material
            .as_ref()
            .filter(|_| parsed.server_tls_mode.is_none_or(ServerTlsMode::offers_tls))
        {
            let tls_volume = self.tls_volume_name();
            self.docker
                .create_volume(bollard::models::VolumeCreateRequest {
                    name: Some(tls_volume.clone()),
                    ..Default::default()
                })
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to create MySQL TLS volume '{tls_volume}': {e}"),
                    )
                })?;

            install_tls_directory(
                self.docker.as_ref(),
                TlsInstallTarget {
                    service_name: &self.name,
                    image: &parsed.docker_image,
                    volume: &tls_volume,
                    mount_target: MYSQL_TLS_MOUNT_TARGET,
                    dir: MYSQL_TLS_DIR_NAME,
                    owner_user: "mysql",
                },
                material,
            )
            .await
            .map_err(|e| EngineError::failed(&self.name, e.to_string()))?;

            container_labels.insert(
                SERVER_TLS_FINGERPRINT_LABEL.to_string(),
                material.fingerprint_sha256.clone(),
            );
            binds.push(format!("{tls_volume}:{MYSQL_TLS_MOUNT_TARGET}:ro"));
            server_cmd.extend(mysql_server_tls_args(parsed.server_tls_mode, true));
            info!(
                service = %self.name,
                fingerprint = %material.fingerprint_sha256,
                "Installed managed server TLS certificate for MySQL container {}",
                container_name
            );
        } else if parsed.server_tls_mode == Some(ServerTlsMode::Required)
            && parsed.container_name.is_none()
        {
            return Err(EngineError::failed(
                &self.name,
                "Refusing to create MySQL container with server_tls_mode=required without TLS certificate material",
            ));
        }

        let mut host_config = HostConfig {
            binds: Some(binds),
            port_bindings: Some(port_bindings),
            restart_policy: Some(bollard::models::RestartPolicy {
                name: Some(bollard::models::RestartPolicyNameEnum::UNLESS_STOPPED),
                maximum_retry_count: None,
            }),
            security_opt: Some(vec!["no-new-privileges:true".to_string()]),
            pids_limit: Some(512),
            ..Default::default()
        };
        if let Some(limits) = &parsed.resources {
            if let Some(mem) = limits.memory_mb {
                host_config.memory = Some(mem.saturating_mul(1024 * 1024));
            }
            if let Some(cpu) = limits.nano_cpus {
                host_config.nano_cpus = Some(cpu);
            }
        }

        let mut endpoints = HashMap::new();
        endpoints.insert(
            webcasa_core::NETWORK_NAME.as_str().to_string(),
            EndpointSettings::default(),
        );

        let container_body = ContainerCreateBody {
            image: Some(parsed.docker_image.clone()),
            env: Some(env_vars),
            cmd: (!server_cmd.is_empty()).then_some(server_cmd),
            labels: (!container_labels.is_empty()).then_some(container_labels),
            healthcheck: Some(HealthConfig {
                test: Some(vec![
                    "CMD-SHELL".to_string(),
                    "MYSQL_PWD=\"$MYSQL_ROOT_PASSWORD\" mysqladmin ping -h 127.0.0.1 -u root --silent".to_string(),
                ]),
                interval: Some(10_000_000_000),
                timeout: Some(5_000_000_000),
                retries: Some(10),
                start_period: Some(15_000_000_000),
                start_interval: None,
            }),
            host_config: Some(host_config),
            networking_config: Some(NetworkingConfig {
                endpoints_config: Some(endpoints),
            }),
            ..Default::default()
        };

        let create_opts = CreateContainerOptionsBuilder::default()
            .name(container_name)
            .build();
        self.docker
            .create_container(Some(create_opts), container_body)
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to create MySQL container {container_name}: {e}"),
                )
            })?;
        Ok(())
    }
}

#[async_trait]
impl ExternalService for MysqlService {
    async fn init(&self, config: ServiceConfig) -> Result<HashMap<String, String>> {
        let parsed = self.parse_config(&config)?;
        {
            let mut guard = self.config.write().await;
            *guard = Some(parsed.clone());
        }

        let container_name = parsed
            .container_name
            .clone()
            .unwrap_or_else(|| self.container_name());

        self.ensure_network().await?;

        let mut filters = HashMap::new();
        filters.insert(
            "name".to_string(),
            vec![exact_container_name_filter(&container_name)],
        );
        let existing = self
            .docker
            .list_containers(Some(
                ListContainersOptionsBuilder::default()
                    .all(true)
                    .filters(&filters)
                    .build(),
            ))
            .await
            .map_err(|e| EngineError::failed(&self.name, format!("Failed to list MySQL containers: {e}")))?;

        let exists = exact_named_container(&existing, &container_name).is_some();
        let mut needs_create = !exists;
        if exists && parsed.container_name.is_none() {
            let info = self
                .docker
                .inspect_container(&container_name, None::<InspectContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to inspect existing MySQL container {container_name}: {e}"),
                    )
                })?;
            if !Self::container_matches_desired(&info, &parsed) {
                info!(
                    service = %self.name,
                    container = %container_name,
                    "Recreating existing MySQL container to match target image/TLS state"
                );
                if parsed.server_tls_mode == Some(ServerTlsMode::Required)
                    && parsed.server_tls_material.is_none()
                {
                    return Err(EngineError::failed(
                        &self.name,
                        "Refusing to recreate MySQL container with server_tls_mode=required without TLS certificate material",
                    ));
                }
                crate::parameter_strategies::validate_managed_service_image(
                    "mysql",
                    &parsed.docker_image,
                )
                .map_err(|reason| EngineError::failed(&self.name, reason))?;
                self.pull_image_if_needed(&parsed.docker_image).await?;
                let _ = self.stop().await;
                self.docker
                    .remove_container(
                        &container_name,
                        Some(
                            RemoveContainerOptionsBuilder::default()
                                .force(true)
                                .v(false)
                                .build(),
                        ),
                    )
                    .await
                    .map_err(|e| {
                        EngineError::failed(
                            &self.name,
                            format!(
                                "Failed to remove outdated MySQL container {container_name}: {e}"
                            ),
                        )
                    })?;
                needs_create = true;
            }
        }

        if needs_create {
            crate::parameter_strategies::validate_managed_service_image(
                "mysql",
                &parsed.docker_image,
            )
            .map_err(|reason| EngineError::failed(&self.name, reason))?;
            self.pull_image_if_needed(&parsed.docker_image).await?;
            self.create_mysql_container(&parsed, &container_name).await?;
        }

        self.start().await?;

        let mut inferred = HashMap::new();
        inferred.insert("host".to_string(), parsed.host);
        inferred.insert("port".to_string(), parsed.port);
        inferred.insert("database".to_string(), parsed.database);
        inferred.insert("username".to_string(), parsed.username);
        inferred.insert("password".to_string(), parsed.password);
        inferred.insert("root_password".to_string(), parsed.root_password);
        inferred.insert("docker_image".to_string(), parsed.docker_image);
        Ok(inferred)
    }

    async fn health_check(&self) -> Result<bool> {
        let container_name = self.container_name();
        match self
            .docker
            .inspect_container(&container_name, None::<InspectContainerOptions>)
            .await
        {
            Ok(info) => Ok(info
                .state
                .and_then(|s| s.running)
                .unwrap_or(false)),
            Err(err) if is_container_not_found(&err) => Ok(false),
            Err(err) => Err(EngineError::failed(
                &self.name,
                format!("Failed to inspect MySQL container {container_name}: {err}"),
            )),
        }
    }

    async fn health_probe(&self, service_config: ServiceConfig) -> Result<HealthProbeResult> {
        let start = Instant::now();
        let host = service_config
            .parameters
            .get("host")
            .and_then(|v| v.as_str())
            .unwrap_or("127.0.0.1");
        let port = service_config
            .parameters
            .get("port")
            .and_then(|v| v.as_str())
            .unwrap_or(MYSQL_INTERNAL_PORT);
        let addr = format!("{host}:{port}");

        match tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(&addr)).await {
            Ok(Ok(_stream)) => Ok(HealthProbeResult::operational(Some(
                start.elapsed().as_millis() as i32,
            ))),
            Ok(Err(_)) => Ok(HealthProbeResult::down("Unable to connect to MySQL TCP endpoint")),
            Err(_) => Ok(HealthProbeResult::down("MySQL health probe timed out after 5s")),
        }
    }

    fn get_type(&self) -> ServiceType {
        ServiceType::Mysql
    }

    fn get_name(&self) -> String {
        self.name.clone()
    }

    fn get_connection_info(&self) -> Result<String> {
        Ok(format!("mysql://{}:{}", self.container_name(), MYSQL_INTERNAL_PORT))
    }

    async fn cleanup(&self) -> Result<()> {
        self.stop().await
    }

    fn get_parameter_schema(&self) -> Option<serde_json::Value> {
        Self::parameter_schema()
    }

    async fn start(&self) -> Result<()> {
        let container_name = self.container_name();
        self.docker
            .start_container(&container_name, None::<StartContainerOptions>)
            .await
            .map_err(|e| {
                EngineError::failed(
                    &self.name,
                    format!("Failed to start MySQL container {container_name}: {e}"),
                )
            })?;
        Ok(())
    }

    async fn stop(&self) -> Result<()> {
        let container_name = self.container_name();
        match self
            .docker
            .stop_container(
                &container_name,
                Some(StopContainerOptionsBuilder::default().t(15).build()),
            )
            .await
        {
            Ok(()) => Ok(()),
            Err(err) if is_container_not_found(&err) => Ok(()),
            Err(err) => {
                if err.to_string().contains("304") {
                    Ok(())
                } else {
                    Err(EngineError::failed(
                        &self.name,
                        format!("Failed to stop MySQL container {container_name}: {err}"),
                    ))
                }
            }
        }
    }

    async fn remove(&self) -> Result<()> {
        let container_name = self.container_name();
        let _ = self.stop().await;
        match self
            .docker
            .remove_container(
                &container_name,
                Some(
                    RemoveContainerOptionsBuilder::default()
                        .force(true)
                        .v(true)
                        .build(),
                ),
            )
            .await
        {
            Ok(()) => {}
            Err(err) if is_container_not_found(&err) => {}
            Err(err) => {
                return Err(EngineError::failed(
                    &self.name,
                    format!("Failed to remove MySQL container {container_name}: {err}"),
                ));
            }
        }
        let volume = self.volume_name();
        if let Err(err) = self
            .docker
            .remove_volume(&volume, Some(RemoveVolumeOptionsBuilder::default().force(true).build()))
            .await
        {
            warn!(service = %self.name, volume = %volume, error = %err, "Failed to remove MySQL volume");
        }
        let tls_volume = self.tls_volume_name();
        if let Err(err) = self
            .docker
            .remove_volume(
                &tls_volume,
                Some(RemoveVolumeOptionsBuilder::default().force(true).build()),
            )
            .await
        {
            warn!(service = %self.name, volume = %tls_volume, error = %err, "Failed to remove MySQL TLS volume");
        }
        Ok(())
    }

    fn docker_resource_names(&self) -> Option<DockerResourceNames> {
        Some(DockerResourceNames {
            containers: vec![self.container_name()],
            volumes: vec![self.volume_name(), self.tls_volume_name()],
        })
    }

    fn get_environment_variables(
        &self,
        parameters: &HashMap<String, String>,
    ) -> Result<HashMap<String, String>> {
        let host = parameters
            .get("host")
            .cloned()
            .unwrap_or_else(|| "localhost".to_string());
        let port = parameters
            .get("port")
            .cloned()
            .unwrap_or_else(|| MYSQL_INTERNAL_PORT.to_string());
        let database = parameters
            .get("database")
            .cloned()
            .unwrap_or_else(default_database);
        let username = parameters
            .get("username")
            .cloned()
            .unwrap_or_else(default_username);
        let password = parameters.get("password").cloned().unwrap_or_default();

        let encoded_user = urlencoding::encode(&username);
        let encoded_password = urlencoding::encode(&password);
        let encoded_db = urlencoding::encode(&database);
        let url = format!("mysql://{encoded_user}:{encoded_password}@{host}:{port}/{encoded_db}");

        let mut env = HashMap::new();
        env.insert("MYSQL_HOST".to_string(), host);
        env.insert("MYSQL_PORT".to_string(), port);
        env.insert("MYSQL_USER".to_string(), username);
        env.insert("MYSQL_PASSWORD".to_string(), password);
        env.insert("MYSQL_DATABASE".to_string(), database);
        env.insert("MYSQL_URL".to_string(), url.clone());
        env.insert("DATABASE_URL".to_string(), url);
        Ok(env)
    }

    fn get_docker_environment_variables(
        &self,
        parameters: &HashMap<String, String>,
    ) -> Result<HashMap<String, String>> {
        let mut docker_params = parameters.clone();
        let host = parameters
            .get("container_name")
            .filter(|v| !v.trim().is_empty())
            .cloned()
            .unwrap_or_else(|| self.container_name());
        docker_params.insert("host".to_string(), host);
        docker_params.insert("port".to_string(), MYSQL_INTERNAL_PORT.to_string());
        self.get_environment_variables(&docker_params)
    }

    fn get_runtime_env_definitions(&self) -> Vec<RuntimeEnvVar> {
        vec![
            RuntimeEnvVar {
                name: "DATABASE_URL".to_string(),
                description: "MySQL connection URL".to_string(),
                example: "mysql://app:password@mysql-main:3306/app".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "MYSQL_URL".to_string(),
                description: "MySQL connection URL alias".to_string(),
                example: "mysql://app:password@mysql-main:3306/app".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "MYSQL_HOST".to_string(),
                description: "MySQL hostname".to_string(),
                example: "mysql-main".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "MYSQL_PORT".to_string(),
                description: "MySQL port".to_string(),
                example: "3306".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "MYSQL_USER".to_string(),
                description: "MySQL application username".to_string(),
                example: "app".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "MYSQL_PASSWORD".to_string(),
                description: "MySQL application password".to_string(),
                example: "secret".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "MYSQL_DATABASE".to_string(),
                description: "MySQL default database name".to_string(),
                example: "app".to_string(),
                sensitive: false,
            },
        ]
    }

    fn get_local_address(&self, service_config: ServiceConfig) -> Result<String> {
        let host = service_config
            .parameters
            .get("host")
            .and_then(|v| v.as_str())
            .unwrap_or("localhost");
        let port = service_config
            .parameters
            .get("port")
            .and_then(|v| v.as_str())
            .unwrap_or(MYSQL_INTERNAL_PORT);
        Ok(format!("{host}:{port}"))
    }

    fn get_effective_address(&self, service_config: ServiceConfig) -> Result<(String, String)> {
        let host = service_config
            .parameters
            .get("container_name")
            .and_then(|v| v.as_str())
            .filter(|v| !v.trim().is_empty())
            .map(ToString::to_string)
            .unwrap_or_else(|| self.container_name());
        Ok((host, MYSQL_INTERNAL_PORT.to_string()))
    }

    fn get_docker_container_name(&self) -> String {
        self.container_name()
    }

    fn get_docker_internal_port(&self) -> String {
        MYSQL_INTERNAL_PORT.to_string()
    }

    async fn upgrade(&self, old_config: ServiceConfig, new_config: ServiceConfig) -> Result<()> {
        let old_image = old_config
            .parameters
            .get("docker_image")
            .and_then(|v| v.as_str())
            .unwrap_or(DEFAULT_MYSQL_IMAGE);
        let new_image = new_config
            .parameters
            .get("docker_image")
            .and_then(|v| v.as_str())
            .unwrap_or(DEFAULT_MYSQL_IMAGE);
        crate::parameter_strategies::validate_mysql_upgrade_image(old_image, new_image)
            .map_err(|reason| EngineError::invalid_input(&self.name, reason))?;
        crate::parameter_strategies::validate_managed_service_image("mysql", new_image)
            .map_err(|reason| EngineError::invalid_input(&self.name, reason))?;
        let parsed = self.parse_config(&new_config)?;
        if parsed.server_tls_mode == Some(ServerTlsMode::Required)
            && parsed.server_tls_material.is_none()
            && parsed.container_name.is_none()
        {
            return Err(EngineError::failed(
                &self.name,
                "Refusing to upgrade MySQL container with server_tls_mode=required without TLS certificate material",
            ));
        }

        // Validate network and pull the target image BEFORE touching the running container.
        self.ensure_network().await?;
        self.pull_image_if_needed(&parsed.docker_image).await?;

        let container_name = parsed
            .container_name
            .clone()
            .unwrap_or_else(|| self.container_name());
        let backup_name = format!(
            "{container_name}-upgrade-prev-{}",
            uuid::Uuid::new_v4().simple()
        );
        let mut renamed = false;

        let existing = self
            .docker
            .inspect_container(&container_name, None::<InspectContainerOptions>)
            .await;
        if existing.is_ok() {
            let _ = self.stop().await;
            self.docker
                .rename_container(
                    &container_name,
                    RenameContainerOptions {
                        name: backup_name.clone(),
                    },
                )
                .await
                .map_err(|err| {
                    EngineError::failed(
                        &self.name,
                        format!(
                            "Failed to rename old MySQL container '{container_name}' to '{backup_name}' during upgrade: {err}"
                        ),
                    )
                })?;
            renamed = true;
        }

        let upgrade_result = async {
            self.create_mysql_container(&parsed, &container_name)
                .await?;
            self.docker
                .start_container(&container_name, None::<StartContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to start upgraded MySQL container {container_name}: {e}"),
                    )
                })?;
            Ok::<(), EngineError>(())
        }
        .await;

        match upgrade_result {
            Ok(()) => {
                {
                    let mut guard = self.config.write().await;
                    *guard = Some(parsed);
                }
                if renamed {
                    if let Err(err) = self
                        .docker
                        .remove_container(
                            &backup_name,
                            Some(
                                RemoveContainerOptionsBuilder::default()
                                    .force(true)
                                    .v(false)
                                    .build(),
                            ),
                        )
                        .await
                    {
                        warn!(
                            service = %self.name,
                            backup = %backup_name,
                            error = %err,
                            "Upgraded MySQL container started, but removing previous backup container failed"
                        );
                    }
                }
                Ok(())
            }
            Err(upgrade_err) => {
                let _ = self
                    .docker
                    .remove_container(
                        &container_name,
                        Some(
                            RemoveContainerOptionsBuilder::default()
                                .force(true)
                                .v(false)
                                .build(),
                        ),
                    )
                    .await;
                if renamed {
                    if let Err(rename_err) = self
                        .docker
                        .rename_container(
                            &backup_name,
                            RenameContainerOptions {
                                name: container_name.clone(),
                            },
                        )
                        .await
                    {
                        warn!(
                            service = %self.name,
                            backup = %backup_name,
                            container = %container_name,
                            error = %rename_err,
                            "Rollback failed to rename backup MySQL container back"
                        );
                    } else if let Err(start_err) = self
                        .docker
                        .start_container(&container_name, None::<StartContainerOptions>)
                        .await
                    {
                        warn!(
                            service = %self.name,
                            container = %container_name,
                            error = %start_err,
                            "Rollback restored container name but failed to restart previous MySQL container"
                        );
                    }
                }
                Err(upgrade_err)
            }
        }
    }

    async fn restore_capabilities(
        &self,
        _service_config: ServiceConfig,
    ) -> Result<RestoreCapabilities> {
        Ok(RestoreCapabilities {
            restore_in_place: true,
            restore_to_new_service: false,
            pitr: false,
            earliest_pitr_time: None,
            latest_pitr_time: None,
        })
    }

    async fn restore_in_place(&self, ctx: RestoreContext<'_>) -> Result<()> {
        let parsed = self.parse_config(&ctx.source_config)?;
        let container_name = parsed
            .container_name
            .clone()
            .unwrap_or_else(|| self.container_name());
        let tls_mode = parsed.server_tls_mode.unwrap_or(ServerTlsMode::Off);
        let live_tls_enabled = self
            .docker
            .inspect_container(&container_name, None::<InspectContainerOptions>)
            .await
            .ok()
            .and_then(|info| info.config)
            .is_some_and(|cfg| {
                matches!(
                    crate::services::manager::server_tls::container_tls_state(
                        cfg.cmd.as_deref().unwrap_or_default(),
                        cfg.env.as_deref().unwrap_or_default(),
                        cfg.labels.as_ref(),
                    ),
                    crate::managed_tls::ContainerTlsState::On { .. }
                )
            });
        let ssl_mode = if live_tls_enabled {
            "REQUIRED"
        } else {
            super::mysql_node::effective_mysql_client_ssl_mode(tls_mode, live_tls_enabled)
        };
        let cancel = CancellationToken::new();
        let finished = CancellationToken::new();
        let restore_fut = async {
            let res = super::mysql_node::restore_dump(
                self.docker.as_ref(),
                super::mysql_node::MysqlRestore {
                    s3_client: ctx.s3_client,
                    bucket: &ctx.s3_credentials.bucket_name,
                    key: ctx.backup_location,
                    container_name: &container_name,
                    root_password: &parsed.root_password,
                    ssl_mode,
                    cancel: &cancel,
                },
            )
            .await;
            finished.cancel();
            res
        };
        let gate_fut = async {
            loop {
                if ctx.gate.is_cancelled() {
                    cancel.cancel();
                    break;
                }
                tokio::select! {
                    _ = finished.cancelled() => break,
                    _ = tokio::time::sleep(Duration::from_millis(200)) => {}
                }
            }
        };
        let (result, ()) = tokio::join!(restore_fut, gate_fut);
        result.map_err(|e| EngineError::failed(&self.name, e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parameter_schema_contains_default_mysql_fields() {
        let schema = MysqlService::parameter_schema().expect("schema should serialize");
        let props = schema["properties"].as_object().expect("properties object");
        assert!(props.contains_key("docker_image"));
        assert!(props.contains_key("database"));
        assert!(props.contains_key("username"));
        assert!(props.contains_key("password"));
        assert!(props.contains_key("root_password"));
        assert!(!props.contains_key("container_name"));
    }

    #[test]
    fn mysql_server_tls_args_emit_cert_key_and_required_flag() {
        assert!(mysql_server_tls_args(Some(ServerTlsMode::Available), false).is_empty());
        assert_eq!(
            mysql_server_tls_args(Some(ServerTlsMode::Available), true),
            vec![
                "--ssl-cert=/etc/mysql/tls/current/server.crt".to_string(),
                "--ssl-key=/etc/mysql/tls/current/server.key".to_string(),
            ]
        );
        assert_eq!(
            mysql_server_tls_args(Some(ServerTlsMode::Required), true),
            vec![
                "--ssl-cert=/etc/mysql/tls/current/server.crt".to_string(),
                "--ssl-key=/etc/mysql/tls/current/server.key".to_string(),
                "--require-secure-transport=ON".to_string(),
            ]
        );
    }

    #[test]
    fn docker_env_vars_build_encoded_mysql_url() {
        let docker = Arc::new(
            Docker::connect_with_local_defaults().unwrap_or_else(|_| {
                Docker::connect_with_http_defaults().expect("http docker client")
            }),
        );
        let svc = MysqlService::new("orders".to_string(), docker);
        let mut params = HashMap::new();
        params.insert("username".to_string(), "app".to_string());
        params.insert("password".to_string(), "p@ss/word".to_string());
        params.insert("database".to_string(), "shop".to_string());
        let env = svc
            .get_docker_environment_variables(&params)
            .expect("env vars");
        assert_eq!(env.get("MYSQL_HOST").map(String::as_str), Some("mysql-orders"));
        assert_eq!(env.get("MYSQL_PORT").map(String::as_str), Some("3306"));
        assert_eq!(
            env.get("MYSQL_URL").map(String::as_str),
            Some("mysql://app:p%40ss%2Fword@mysql-orders:3306/shop")
        );
        assert_eq!(env.get("DATABASE_URL"), env.get("MYSQL_URL"));
    }

    #[test]
    fn docker_resource_names_include_tls_volume() {
        let docker = Arc::new(
            Docker::connect_with_local_defaults().unwrap_or_else(|_| {
                Docker::connect_with_http_defaults().expect("http docker client")
            }),
        );
        let svc = MysqlService::new("orders".to_string(), docker);
        let resources = svc.docker_resource_names().expect("resource names");
        assert!(resources.volumes.contains(&"mysql_orders_data".to_string()));
        assert!(resources.volumes.contains(&"mysql_tls_orders".to_string()));
    }

    #[test]
    fn container_matches_desired_detects_image_and_tls_drift() {
        use bollard::models::{ContainerConfig, ContainerInspectResponse, MountPoint};
        use webcasa_providers_core::externalsvc::server_tls::ServerTlsMaterial;

        let make_parsed = |image: &str, mode: Option<ServerTlsMode>, fp: Option<&str>| MysqlConfig {
            host: "localhost".to_string(),
            port: "3306".to_string(),
            database: "app".to_string(),
            username: "app".to_string(),
            password: "pw".to_string(),
            root_password: "root".to_string(),
            docker_image: image.to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::new(),
            server_tls_mode: mode,
            server_tls_material: fp.map(|f| ServerTlsMaterial {
                cert_pem: "cert".to_string(),
                key_pem: "key".to_string(),
                fingerprint_sha256: f.to_string(),
            }),
        };

        let plain = ContainerInspectResponse {
            config: Some(ContainerConfig {
                image: Some("mysql:8.4".to_string()),
                ..Default::default()
            }),
            ..Default::default()
        };
        assert!(MysqlService::container_matches_desired(
            &plain,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Off), None)
        ));
        assert!(!MysqlService::container_matches_desired(
            &plain,
            &make_parsed("mysql:9.7", Some(ServerTlsMode::Off), None)
        ));
        assert!(!MysqlService::container_matches_desired(
            &plain,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Available), Some("abc"))
        ));

        let tls_container = ContainerInspectResponse {
            config: Some(ContainerConfig {
                image: Some("mysql:8.4".to_string()),
                cmd: Some(mysql_server_tls_args(Some(ServerTlsMode::Available), true)),
                labels: Some(HashMap::from([(
                    SERVER_TLS_FINGERPRINT_LABEL.to_string(),
                    "abc".to_string(),
                )])),
                ..Default::default()
            }),
            mounts: Some(vec![MountPoint {
                destination: Some(MYSQL_TLS_MOUNT_TARGET.to_string()),
                ..Default::default()
            }]),
            ..Default::default()
        };
        assert!(MysqlService::container_matches_desired(
            &tls_container,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Available), Some("abc"))
        ));
        assert!(!MysqlService::container_matches_desired(
            &tls_container,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Required), Some("abc"))
        ));
        assert!(!MysqlService::container_matches_desired(
            &tls_container,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Available), Some("def"))
        ));
        assert!(!MysqlService::container_matches_desired(
            &tls_container,
            &make_parsed("mysql:8.4", Some(ServerTlsMode::Off), None)
        ));
    }
}
