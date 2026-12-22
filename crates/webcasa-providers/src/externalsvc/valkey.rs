// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Managed Valkey service provider.
//!
//! Valkey is wire-compatible with Redis (RESP) and uses its own binaries
//! (`valkey-server` / `valkey-cli`). Because the official Valkey image runs
//! with `protected-mode no` by default, every managed container starts with
//! explicit `--requirepass` authentication and AOF persistence enabled.

use async_trait::async_trait;
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HealthConfig, HostConfig, NetworkingConfig, PortBinding,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptions,
    ListContainersOptionsBuilder, RemoveContainerOptionsBuilder, RemoveVolumeOptionsBuilder,
    StartContainerOptions, StopContainerOptionsBuilder,
};
use bollard::Docker;
use futures::TryStreamExt;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;
use tracing::{info, warn};
use webcasa_providers_core::externalsvc::error::{EngineError, Result};
use webcasa_providers_core::externalsvc::naming::valkey_container_name;
use webcasa_providers_core::externalsvc::{
    exact_container_name_filter, exact_named_container, BackupOutcome, DockerResourceNames,
    ExternalService, HealthProbeResult, NewServiceRestoreResult, RestoreCapabilities,
    RestoreContext, RestoreGate, RuntimeEnvVar, S3Credentials, ServiceConfig,
    ServiceResourceLimits, ServiceType,
};
use webcasa_providers_redis::redis::{RedisService, RespEngineFlavor};

fn is_container_not_found(err: &bollard::errors::Error) -> bool {
    matches!(
        err,
        bollard::errors::Error::DockerResponseServerError {
            status_code: 404,
            ..
        }
    )
}

pub use webcasa_providers_redis::redis::DEFAULT_VALKEY_IMAGE;

const VALKEY_INTERNAL_PORT: &str = "6379";

fn default_host() -> String {
    "localhost".to_string()
}

fn default_docker_image() -> String {
    DEFAULT_VALKEY_IMAGE.to_string()
}

/// Input configuration for creating a Valkey service.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
#[schemars(
    title = "Valkey Configuration",
    description = "Configuration for Valkey in-memory data store"
)]
pub struct ValkeyInputConfig {
    /// Valkey host address
    #[serde(default = "default_host")]
    pub host: String,

    /// Valkey port (auto-assigned if not provided)
    pub port: Option<String>,

    /// Valkey password (minimum 8 characters, auto-generated if not provided)
    #[serde(default)]
    pub password: Option<String>,

    /// Full Docker image reference (e.g., "valkey/valkey:8.1")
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
    /// Variables Web.Casa manages are refused: `VALKEY_*` and `REDIS_*`.
    #[serde(default)]
    pub env: Option<BTreeMap<String, String>>,
}

#[derive(Debug, Clone)]
struct ValkeyConfig {
    host: String,
    port: String,
    password: String,
    docker_image: String,
    container_name: Option<String>,
    resources: Option<ServiceResourceLimits>,
    env: BTreeMap<String, String>,
}

pub struct ValkeyService {
    name: String,
    docker: Arc<Docker>,
    config: RwLock<Option<ValkeyConfig>>,
}

impl ValkeyService {
    pub fn new(name: String, docker: Arc<Docker>) -> Self {
        Self {
            name,
            docker,
            config: RwLock::new(None),
        }
    }

    pub fn parameter_schema() -> Option<serde_json::Value> {
        let schema = schemars::schema_for!(ValkeyInputConfig);
        serde_json::to_value(schema).ok()
    }

    fn container_name(&self) -> String {
        valkey_container_name(&self.name)
    }

    fn volume_name(&self) -> String {
        RespEngineFlavor::Valkey.volume_name(&self.name)
    }

    fn resp_delegate(&self) -> RedisService {
        RedisService::new_with_flavor(
            self.name.clone(),
            self.docker.clone(),
            RespEngineFlavor::Valkey,
        )
    }

    async fn with_loaded_container_name(&self, mut service_config: ServiceConfig) -> ServiceConfig {
        let has_container_name = service_config
            .parameters
            .get("container_name")
            .and_then(serde_json::Value::as_str)
            .is_some_and(|s| !s.trim().is_empty());
        if !has_container_name {
            if let Some(loaded) = self
                .config
                .read()
                .await
                .as_ref()
                .and_then(|c| c.container_name.clone())
                .filter(|s| !s.trim().is_empty())
            {
                if let Some(obj) = service_config.parameters.as_object_mut() {
                    obj.insert(
                        "container_name".to_string(),
                        serde_json::Value::String(loaded),
                    );
                }
            }
        }
        service_config
    }

    /// Run an in-place Valkey restore with `gate` entered before stopping the
    /// container. Reuses the parameterized RESP restore implementation with
    /// [`RespEngineFlavor::Valkey`].
    pub async fn restore_from_s3_gated(
        &self,
        s3_client: &aws_sdk_s3::Client,
        s3_credentials: &S3Credentials,
        backup_location: &str,
        s3_source: &webcasa_entities::s3_sources::Model,
        service_config: ServiceConfig,
        gate: &dyn RestoreGate,
    ) -> Result<()> {
        let service_config = self.with_loaded_container_name(service_config).await;
        self.resp_delegate()
            .restore_from_s3_gated(
                s3_client,
                s3_credentials,
                backup_location,
                s3_source,
                service_config,
                gate,
            )
            .await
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
        info!(service = %self.name, image = %image, "Pulling Valkey Docker image");
        let options = CreateImageOptionsBuilder::default()
            .from_image(image)
            .build();
        let mut stream = self.docker.create_image(Some(options), None, None);
        while stream
            .try_next()
            .await
            .map_err(|e| EngineError::failed(&self.name, format!("Failed to pull Valkey image {image}: {e}")))?
            .is_some()
        {}
        Ok(())
    }

    fn parse_config(&self, config: &ServiceConfig) -> Result<ValkeyConfig> {
        let input: ValkeyInputConfig = serde_json::from_value(config.parameters.clone())
            .map_err(|e| EngineError::invalid_input(&self.name, format!("Invalid Valkey parameters: {e}")))?;
        let port = input
            .port
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| VALKEY_INTERNAL_PORT.to_string());
        let password = input
            .password
            .filter(|p| !p.trim().is_empty())
            .ok_or_else(|| {
                EngineError::invalid_input(&self.name, "Valkey password must be provided")
            })?;
        let docker_image = if input.docker_image.trim().is_empty() {
            DEFAULT_VALKEY_IMAGE.to_string()
        } else {
            input.docker_image
        };
        Ok(ValkeyConfig {
            host: if input.host.trim().is_empty() {
                default_host()
            } else {
                input.host
            },
            port,
            password,
            docker_image,
            container_name: input.container_name,
            resources: input.resources,
            env: input.env.unwrap_or_default(),
        })
    }
}

#[async_trait]
impl ExternalService for ValkeyService {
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
            .map_err(|e| EngineError::failed(&self.name, format!("Failed to list Valkey containers: {e}")))?;

        if exact_named_container(&existing, &container_name).is_none() {
            crate::parameter_strategies::validate_managed_service_image(
                "valkey",
                &parsed.docker_image,
            )
            .map_err(|reason| EngineError::failed(&self.name, reason))?;
            self.pull_image_if_needed(&parsed.docker_image).await?;

            let mut env_vars = vec![format!("VALKEY_PASSWORD={}", parsed.password)];
            for (k, v) in &parsed.env {
                let upper = k.to_ascii_uppercase();
                if upper.starts_with("VALKEY_") || upper.starts_with("REDIS_") {
                    continue;
                }
                env_vars.push(format!("{k}={v}"));
            }

            let mut port_bindings = HashMap::new();
            port_bindings.insert(
                format!("{VALKEY_INTERNAL_PORT}/tcp"),
                Some(vec![PortBinding {
                    host_ip: Some("127.0.0.1".to_string()),
                    host_port: Some(parsed.port.clone()),
                }]),
            );

            let mut host_config = HostConfig {
                binds: Some(vec![format!("{}:/data", self.volume_name())]),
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
                cmd: Some(vec![
                    "valkey-server".to_string(),
                    "--appendonly".to_string(),
                    "yes".to_string(),
                    "--requirepass".to_string(),
                    parsed.password.clone(),
                ]),
                healthcheck: Some(HealthConfig {
                    test: Some(vec![
                        "CMD-SHELL".to_string(),
                        "valkey-cli -a \"$VALKEY_PASSWORD\" ping | grep -q PONG".to_string(),
                    ]),
                    interval: Some(10_000_000_000),
                    timeout: Some(5_000_000_000),
                    retries: Some(5),
                    start_period: Some(5_000_000_000),
                    start_interval: None,
                }),
                host_config: Some(host_config),
                networking_config: Some(NetworkingConfig {
                    endpoints_config: Some(endpoints),
                }),
                ..Default::default()
            };

            let create_opts = CreateContainerOptionsBuilder::default()
                .name(&container_name)
                .build();
            self.docker
                .create_container(Some(create_opts), container_body)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to create Valkey container {container_name}: {e}"),
                    )
                })?;
        }

        self.start().await?;

        let mut inferred = HashMap::new();
        inferred.insert("host".to_string(), parsed.host);
        inferred.insert("port".to_string(), parsed.port);
        inferred.insert("password".to_string(), parsed.password);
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
                format!("Failed to inspect Valkey container {container_name}: {err}"),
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
            .unwrap_or(VALKEY_INTERNAL_PORT);
        let password = service_config
            .parameters
            .get("password")
            .and_then(|v| v.as_str())
            .unwrap_or("");

        let encoded_password = urlencoding::encode(password);
        let url = if password.is_empty() {
            format!("redis://{host}:{port}/")
        } else {
            format!("redis://:{encoded_password}@{host}:{port}/")
        };

        let probe_future = async {
            let client = redis::Client::open(url)
                .map_err(|_| "Failed to initialize Valkey client".to_string())?;
            let mut conn = client
                .get_multiplexed_async_connection()
                .await
                .map_err(|_| "Failed to connect to Valkey endpoint".to_string())?;
            let pong: String = redis::cmd("PING")
                .query_async(&mut conn)
                .await
                .map_err(|_| "Valkey PING command failed".to_string())?;
            if pong.eq_ignore_ascii_case("PONG") {
                Ok(())
            } else {
                Err("Unexpected PING response from Valkey".to_string())
            }
        };

        match tokio::time::timeout(Duration::from_secs(5), probe_future).await {
            Ok(Ok(())) => Ok(HealthProbeResult::operational(Some(
                start.elapsed().as_millis() as i32,
            ))),
            Ok(Err(msg)) => Ok(HealthProbeResult::down(msg)),
            Err(_) => Ok(HealthProbeResult::down("Valkey health probe timed out after 5s")),
        }
    }

    fn get_type(&self) -> ServiceType {
        ServiceType::Valkey
    }

    fn get_name(&self) -> String {
        self.name.clone()
    }

    fn get_connection_info(&self) -> Result<String> {
        Ok(format!("redis://{}:{}", self.container_name(), VALKEY_INTERNAL_PORT))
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
                    format!("Failed to start Valkey container {container_name}: {e}"),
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
                Some(StopContainerOptionsBuilder::default().t(10).build()),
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
                        format!("Failed to stop Valkey container {container_name}: {err}"),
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
                    format!("Failed to remove Valkey container {container_name}: {err}"),
                ));
            }
        }
        let volume = self.volume_name();
        if let Err(err) = self
            .docker
            .remove_volume(&volume, Some(RemoveVolumeOptionsBuilder::default().force(true).build()))
            .await
        {
            warn!(service = %self.name, volume = %volume, error = %err, "Failed to remove Valkey volume");
        }
        Ok(())
    }

    fn docker_resource_names(&self) -> Option<DockerResourceNames> {
        Some(DockerResourceNames {
            containers: vec![self.container_name()],
            volumes: vec![self.volume_name()],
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
            .unwrap_or_else(|| VALKEY_INTERNAL_PORT.to_string());
        let password = parameters.get("password").cloned().unwrap_or_default();
        let encoded_password = urlencoding::encode(&password);
        let url = if password.is_empty() {
            format!("redis://{host}:{port}")
        } else {
            format!("redis://:{encoded_password}@{host}:{port}")
        };

        let mut env = HashMap::new();
        env.insert("VALKEY_HOST".to_string(), host.clone());
        env.insert("VALKEY_PORT".to_string(), port.clone());
        env.insert("VALKEY_PASSWORD".to_string(), password.clone());
        env.insert("VALKEY_URL".to_string(), url.clone());
        env.insert("REDIS_HOST".to_string(), host);
        env.insert("REDIS_PORT".to_string(), port);
        env.insert("REDIS_PASSWORD".to_string(), password);
        env.insert("REDIS_URL".to_string(), url);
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
        docker_params.insert("port".to_string(), VALKEY_INTERNAL_PORT.to_string());
        self.get_environment_variables(&docker_params)
    }

    fn get_runtime_env_definitions(&self) -> Vec<RuntimeEnvVar> {
        vec![
            RuntimeEnvVar {
                name: "VALKEY_URL".to_string(),
                description: "Valkey connection URL (RESP compatible)".to_string(),
                example: "redis://:password@valkey-cache:6379".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "VALKEY_HOST".to_string(),
                description: "Valkey hostname".to_string(),
                example: "valkey-cache".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "VALKEY_PORT".to_string(),
                description: "Valkey port".to_string(),
                example: "6379".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "VALKEY_PASSWORD".to_string(),
                description: "Valkey authentication password".to_string(),
                example: "secret".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "REDIS_URL".to_string(),
                description: "Redis-compatible connection URL alias".to_string(),
                example: "redis://:password@valkey-cache:6379".to_string(),
                sensitive: true,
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
            .unwrap_or(VALKEY_INTERNAL_PORT);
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
        Ok((host, VALKEY_INTERNAL_PORT.to_string()))
    }

    fn get_docker_container_name(&self) -> String {
        self.container_name()
    }

    fn get_docker_internal_port(&self) -> String {
        VALKEY_INTERNAL_PORT.to_string()
    }

    fn defers_target_writes(&self, _backup_location: &str) -> bool {
        true
    }

    async fn backup_to_s3(
        &self,
        s3_client: &aws_sdk_s3::Client,
        s3_credentials: &S3Credentials,
        backup: webcasa_entities::backups::Model,
        s3_source: &webcasa_entities::s3_sources::Model,
        subpath: &str,
        subpath_root: &str,
        pool: &webcasa_database::DbConnection,
        external_service: &webcasa_entities::external_services::Model,
        service_config: ServiceConfig,
    ) -> Result<BackupOutcome> {
        self.resp_delegate()
            .backup_to_s3(
                s3_client,
                s3_credentials,
                backup,
                s3_source,
                subpath,
                subpath_root,
                pool,
                external_service,
                service_config,
            )
            .await
    }

    async fn restore_from_s3(
        &self,
        s3_client: &aws_sdk_s3::Client,
        s3_credentials: &S3Credentials,
        backup_location: &str,
        s3_source: &webcasa_entities::s3_sources::Model,
        service_config: ServiceConfig,
    ) -> Result<()> {
        let service_config = self.with_loaded_container_name(service_config).await;
        self.resp_delegate()
            .restore_from_s3(
                s3_client,
                s3_credentials,
                backup_location,
                s3_source,
                service_config,
            )
            .await
    }

    async fn restore_in_place(&self, ctx: RestoreContext<'_>) -> Result<()> {
        self.restore_from_s3_gated(
            ctx.s3_client,
            ctx.s3_credentials,
            ctx.backup_location,
            ctx.s3_source,
            ctx.source_config,
            ctx.gate,
        )
        .await
    }

    async fn restore_capabilities(
        &self,
        service_config: ServiceConfig,
    ) -> Result<RestoreCapabilities> {
        self.resp_delegate()
            .restore_capabilities(service_config)
            .await
    }

    async fn restore_to_new_service(
        &self,
        ctx: RestoreContext<'_>,
        new_service_name: String,
        parameter_overrides: serde_json::Value,
    ) -> Result<NewServiceRestoreResult> {
        self.resp_delegate()
            .restore_to_new_service(ctx, new_service_name, parameter_overrides)
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parameter_schema_contains_default_valkey_image() {
        let schema = ValkeyService::parameter_schema().expect("schema should serialize");
        let props = schema["properties"].as_object().expect("properties object");
        assert!(props.contains_key("docker_image"));
        assert!(props.contains_key("password"));
        assert!(props.contains_key("port"));
        assert!(!props.contains_key("container_name"));
    }

    #[test]
    fn docker_env_vars_inject_valkey_and_redis_aliases() {
        let docker = Arc::new(
            Docker::connect_with_local_defaults().unwrap_or_else(|_| {
                Docker::connect_with_http_defaults().expect("http docker client")
            }),
        );
        let svc = ValkeyService::new("cache".to_string(), docker);
        let mut params = HashMap::new();
        params.insert("password".to_string(), "s3cr3t!pass".to_string());
        let env = svc
            .get_docker_environment_variables(&params)
            .expect("env vars");
        assert_eq!(env.get("VALKEY_HOST").map(String::as_str), Some("valkey-cache"));
        assert_eq!(env.get("VALKEY_PORT").map(String::as_str), Some("6379"));
        assert_eq!(
            env.get("VALKEY_URL").map(String::as_str),
            Some("redis://:s3cr3t%21pass@valkey-cache:6379")
        );
        assert_eq!(env.get("REDIS_URL"), env.get("VALKEY_URL"));
    }

    #[tokio::test]
    async fn valkey_preserves_volume_name_and_exposes_restore_capabilities() {
        let docker = Arc::new(
            Docker::connect_with_http("http://127.0.0.1:1", 1, bollard::API_DEFAULT_VERSION)
                .expect("http docker client"),
        );
        let svc = ValkeyService::new("cache".to_string(), docker);
        let names = svc
            .docker_resource_names()
            .expect("valkey docker resources");
        assert_eq!(names.containers, vec!["valkey-cache"]);
        assert_eq!(names.volumes, vec!["valkey_cache_data"]);
        assert!(svc.defers_target_writes("external_services/valkey/cache/u/dump.rdb.gz"));
        let caps = svc
            .restore_capabilities(ServiceConfig {
                name: "cache".to_string(),
                service_type: ServiceType::Valkey,
                version: Some("8.1".to_string()),
                parameters: serde_json::json!({ "password": "secretpassword" }),
            })
            .await
            .expect("valkey restore capabilities");
        assert!(caps.restore_in_place);
        assert!(caps.restore_to_new_service);
        assert!(!caps.pitr);
    }

    #[tokio::test]
    async fn valkey_with_loaded_container_name_preserves_imported_container() {
        let docker = Arc::new(
            Docker::connect_with_http("http://127.0.0.1:1", 1, bollard::API_DEFAULT_VERSION)
                .expect("http docker client"),
        );
        let svc = ValkeyService::new("cache".to_string(), docker);
        // Explicit container_name on service_config is preserved even when self.config is empty.
        let explicit = svc
            .with_loaded_container_name(ServiceConfig {
                name: "cache".to_string(),
                service_type: ServiceType::Valkey,
                version: Some("8.1".to_string()),
                parameters: serde_json::json!({
                    "password": "secretpassword",
                    "container_name": "custom-imported-valkey"
                }),
            })
            .await;
        assert_eq!(
            explicit.parameters.get("container_name").and_then(|v| v.as_str()),
            Some("custom-imported-valkey")
        );

        // Loaded config container_name fills in when service_config omits it.
        *svc.config.write().await = Some(ValkeyConfig {
            host: "localhost".to_string(),
            port: "6379".to_string(),
            password: "secretpassword".to_string(),
            docker_image: DEFAULT_VALKEY_IMAGE.to_string(),
            container_name: Some("loaded-imported-valkey".to_string()),
            resources: None,
            env: BTreeMap::new(),
        });
        let filled = svc
            .with_loaded_container_name(ServiceConfig {
                name: "cache".to_string(),
                service_type: ServiceType::Valkey,
                version: Some("8.1".to_string()),
                parameters: serde_json::json!({ "password": "secretpassword" }),
            })
            .await;
        assert_eq!(
            filled.parameters.get("container_name").and_then(|v| v.as_str()),
            Some("loaded-imported-valkey")
        );
    }
}
