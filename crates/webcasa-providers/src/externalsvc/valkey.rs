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
    RenameContainerOptions, StartContainerOptions, StopContainerOptionsBuilder,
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
use webcasa_providers_core::externalsvc::error::{EngineError, PostgresUpgradeRejected, Result};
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
const VALKEY_UPGRADE_PING_TIMEOUT: Duration = Duration::from_secs(30);
const VALKEY_UPGRADE_POLL_INTERVAL: Duration = Duration::from_millis(500);

pub(crate) fn build_valkey_server_cmd(docker_image: &str, password: &str) -> Vec<String> {
    let mut cmd = vec![
        "valkey-server".to_string(),
        "--appendonly".to_string(),
        "yes".to_string(),
        "--requirepass".to_string(),
        password.to_string(),
    ];
    if crate::parameter_strategies::valkey_supports_forkless(docker_image) {
        cmd.extend([
            "--forkless-infrastructure-enabled".to_string(),
            "yes".to_string(),
            "--forkless-policy".to_string(),
            "prefer-forkless".to_string(),
        ]);
    }
    cmd
}

fn has_flag_pair(cmd: &[String], flag: &str, value: &str) -> bool {
    cmd.windows(2)
        .any(|pair| pair[0] == flag && pair[1].eq_ignore_ascii_case(value))
}

fn has_forkless_flags(cmd: &[String]) -> bool {
    has_flag_pair(cmd, "--forkless-infrastructure-enabled", "yes")
        && has_flag_pair(cmd, "--forkless-policy", "prefer-forkless")
}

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

    fn validate_valkey_data_mount(
        info: &bollard::models::ContainerInspectResponse,
        expected_volume: &str,
        service_name: &str,
        container_name: &str,
    ) -> Result<()> {
        let data_mount = info
            .mounts
            .as_deref()
            .unwrap_or_default()
            .iter()
            .find(|m| m.destination.as_deref() == Some("/data"));
        match data_mount {
            Some(m)
                if m.typ.as_deref() == Some("volume")
                    && m.name.as_deref() == Some(expected_volume) =>
            {
                Ok(())
            }
            Some(m) => Err(EngineError::failed(
                service_name,
                format!(
                    "Refusing to replace Valkey container '{container_name}': '/data' must mount managed volume '{expected_volume}', found type={:?} name={:?} source={:?}",
                    m.typ, m.name, m.source
                ),
            )),
            None => Err(EngineError::failed(
                service_name,
                format!(
                    "Refusing to replace Valkey container '{container_name}': no '/data' mount found (expected managed volume '{expected_volume}')"
                ),
            )),
        }
    }

    fn container_matches_desired(
        info: &bollard::models::ContainerInspectResponse,
        parsed: &ValkeyConfig,
    ) -> bool {
        let Some(cfg) = info.config.as_ref() else {
            return false;
        };
        if cfg.image.as_deref() != Some(parsed.docker_image.as_str()) {
            return false;
        }
        let cmd = cfg.cmd.as_deref().unwrap_or_default();
        let expects_forkless =
            crate::parameter_strategies::valkey_supports_forkless(&parsed.docker_image);
        if has_forkless_flags(cmd) != expects_forkless {
            return false;
        }
        let has_exact_loopback_binding = info
            .host_config
            .as_ref()
            .and_then(|hc| hc.port_bindings.as_ref())
            .and_then(|b| b.get(&format!("{VALKEY_INTERNAL_PORT}/tcp")))
            .and_then(|v| v.as_deref())
            .is_some_and(|list| {
                list.len() == 1
                    && list[0].host_ip.as_deref() == Some("127.0.0.1")
                    && list[0].host_port.as_deref() == Some(parsed.port.as_str())
            });
        if !has_exact_loopback_binding {
            return false;
        }
        let env = cfg.env.as_deref().unwrap_or_default();
        let labels = cfg.labels.as_ref();
        crate::env_overrides::drift_reason(env, labels, &parsed.env).is_none()
    }

    async fn create_valkey_container(
        &self,
        parsed: &ValkeyConfig,
        container_name: &str,
    ) -> Result<()> {
        let mut env_vars = vec![format!("VALKEY_PASSWORD={}", parsed.password)];
        for (k, v) in &parsed.env {
            let upper = k.to_ascii_uppercase();
            if upper.starts_with("VALKEY") || upper.starts_with("REDIS") {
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

        let mut container_labels = HashMap::new();
        if !parsed.env.is_empty() {
            let (k, v) = crate::env_overrides::container_label(&parsed.env);
            container_labels.insert(k, v);
        }

        let container_body = ContainerCreateBody {
            image: Some(parsed.docker_image.clone()),
            env: Some(env_vars),
            labels: (!container_labels.is_empty()).then_some(container_labels),
            cmd: Some(build_valkey_server_cmd(
                &parsed.docker_image,
                &parsed.password,
            )),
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
            .name(container_name)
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
        Ok(())
    }

    async fn wait_for_valkey_ping(&self, parsed: &ValkeyConfig) -> Result<()> {
        let encoded_password = urlencoding::encode(&parsed.password);
        let url = format!("redis://:{encoded_password}@127.0.0.1:{}/", parsed.port);
        let deadline = Instant::now() + VALKEY_UPGRADE_PING_TIMEOUT;
        let mut last_err;
        loop {
            let attempt = async {
                let client = redis::Client::open(url.as_str())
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
            match tokio::time::timeout(Duration::from_secs(3), attempt).await {
                Ok(Ok(())) => return Ok(()),
                Ok(Err(err)) => last_err = err,
                Err(_) => last_err = "Valkey PING attempt timed out".to_string(),
            }
            if Instant::now() >= deadline {
                return Err(EngineError::failed(
                    &self.name,
                    format!(
                        "Upgraded Valkey container did not answer PING within {}s: {last_err}",
                        VALKEY_UPGRADE_PING_TIMEOUT.as_secs()
                    ),
                ));
            }
            tokio::time::sleep(VALKEY_UPGRADE_POLL_INTERVAL).await;
        }
    }

    async fn remove_container_only(&self, container_name: &str) {
        if let Err(err) = self
            .docker
            .remove_container(
                container_name,
                Some(
                    RemoveContainerOptionsBuilder::default()
                        .force(true)
                        .v(false)
                        .build(),
                ),
            )
            .await
        {
            if !is_container_not_found(&err) {
                warn!(
                    service = %self.name,
                    container = %container_name,
                    error = %err,
                    "Failed to remove Valkey container during upgrade cleanup"
                );
            }
        }
    }

    async fn replace_valkey_container(
        &self,
        parsed: &ValkeyConfig,
        container_name: &str,
    ) -> Result<()> {
        let backup_name = format!(
            "{container_name}-upgrade-{}",
            uuid::Uuid::new_v4().simple()
        );
        let mut renamed = false;

        match self
            .docker
            .inspect_container(container_name, None::<InspectContainerOptions>)
            .await
        {
            Ok(info) => {
                Self::validate_valkey_data_mount(
                    &info,
                    &self.volume_name(),
                    &self.name,
                    container_name,
                )?;
                let _ = self.stop().await;
                self.docker
                    .rename_container(
                        container_name,
                        RenameContainerOptions {
                            name: backup_name.clone(),
                        },
                    )
                    .await
                    .map_err(|err| {
                        EngineError::failed(
                            &self.name,
                            format!(
                                "Failed to rename old Valkey container '{container_name}' to '{backup_name}': {err}"
                            ),
                        )
                    })?;
                renamed = true;
            }
            Err(err) if is_container_not_found(&err) => {}
            Err(err) => {
                return Err(EngineError::failed(
                    &self.name,
                    format!(
                        "Failed to inspect Valkey container '{container_name}' before replacement: {err}"
                    ),
                ));
            }
        }

        let mut created_new_container = false;
        let replace_result = async {
            self.create_valkey_container(parsed, container_name).await?;
            created_new_container = true;
            self.docker
                .start_container(container_name, None::<StartContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to start Valkey container {container_name}: {e}"),
                    )
                })?;
            self.wait_for_valkey_ping(parsed).await?;
            Ok::<(), EngineError>(())
        }
        .await;

        match replace_result {
            Ok(()) => {
                if renamed {
                    self.remove_container_only(&backup_name).await;
                }
                Ok(())
            }
            Err(replace_err) => {
                if created_new_container {
                    self.remove_container_only(container_name).await;
                }
                if renamed {
                    if let Err(rename_err) = self
                        .docker
                        .rename_container(
                            &backup_name,
                            RenameContainerOptions {
                                name: container_name.to_string(),
                            },
                        )
                        .await
                    {
                        warn!(
                            service = %self.name,
                            backup = %backup_name,
                            container = %container_name,
                            error = %rename_err,
                            "Rollback failed to rename backup Valkey container back"
                        );
                    } else if let Err(start_err) = self
                        .docker
                        .start_container(container_name, None::<StartContainerOptions>)
                        .await
                    {
                        warn!(
                            service = %self.name,
                            container = %container_name,
                            error = %start_err,
                            "Rollback restored container name but failed to restart previous Valkey container"
                        );
                    }
                }
                Err(replace_err)
            }
        }
    }
}

#[async_trait]
impl ExternalService for ValkeyService {
    async fn init(&self, config: ServiceConfig) -> Result<HashMap<String, String>> {
        let parsed = self.parse_config(&config)?;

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

        let exists = exact_named_container(&existing, &container_name).is_some();
        if !exists {
            crate::parameter_strategies::validate_managed_service_image(
                "valkey",
                &parsed.docker_image,
            )
            .map_err(|reason| EngineError::failed(&self.name, reason))?;
            self.pull_image_if_needed(&parsed.docker_image).await?;
            self.create_valkey_container(&parsed, &container_name).await?;
            self.start().await?;
        } else if parsed.container_name.is_none() {
            let info = self
                .docker
                .inspect_container(&container_name, None::<InspectContainerOptions>)
                .await
                .map_err(|e| {
                    EngineError::failed(
                        &self.name,
                        format!("Failed to inspect existing Valkey container {container_name}: {e}"),
                    )
                })?;
            if !Self::container_matches_desired(&info, &parsed) {
                info!(
                    service = %self.name,
                    container = %container_name,
                    "Recreating existing Valkey container to match target image/forkless flags"
                );
                crate::parameter_strategies::validate_managed_service_image(
                    "valkey",
                    &parsed.docker_image,
                )
                .map_err(|reason| EngineError::failed(&self.name, reason))?;
                self.pull_image_if_needed(&parsed.docker_image).await?;
                self.replace_valkey_container(&parsed, &container_name)
                    .await?;
            } else {
                self.start().await?;
            }
        } else {
            self.start().await?;
        }

        {
            let mut guard = self.config.write().await;
            *guard = Some(parsed.clone());
        }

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

    async fn upgrade(&self, old_config: ServiceConfig, new_config: ServiceConfig) -> Result<()> {
        let old_config = self.with_loaded_container_name(old_config).await;
        let is_imported = |cfg: &ServiceConfig| {
            cfg.parameters
                .get("container_name")
                .and_then(serde_json::Value::as_str)
                .is_some_and(|name| !name.trim().is_empty())
        };
        if is_imported(&old_config) || is_imported(&new_config) {
            return Err(EngineError::UpgradeRejected(
                PostgresUpgradeRejected::Rejected {
                    reason: format!(
                        "Cannot upgrade imported Valkey service '{}': imported containers are managed outside Temps",
                        self.name
                    ),
                },
            ));
        }
        let old_image = old_config
            .parameters
            .get("docker_image")
            .and_then(serde_json::Value::as_str)
            .unwrap_or(DEFAULT_VALKEY_IMAGE);
        let new_image = new_config
            .parameters
            .get("docker_image")
            .and_then(serde_json::Value::as_str)
            .unwrap_or(DEFAULT_VALKEY_IMAGE);
        crate::parameter_strategies::validate_valkey_upgrade_image(old_image, new_image).map_err(
            |reason| EngineError::UpgradeRejected(PostgresUpgradeRejected::Rejected { reason }),
        )?;
        let parsed = self.parse_config(&new_config)?;
        self.ensure_network().await?;
        self.pull_image_if_needed(&parsed.docker_image).await?;
        let container_name = self.container_name();
        self.replace_valkey_container(&parsed, &container_name)
            .await?;
        let mut guard = self.config.write().await;
        *guard = Some(parsed);
        Ok(())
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

    #[test]
    fn valkey_command_enables_forkless_only_on_9_2_and_newer() {
        let cmd_92 = build_valkey_server_cmd("valkey/valkey:9.2", "secret");
        assert!(has_forkless_flags(&cmd_92));
        let cmd_922 = build_valkey_server_cmd("valkey/valkey:9.2.2", "secret");
        assert!(has_forkless_flags(&cmd_922));
        let cmd_81 = build_valkey_server_cmd("valkey/valkey:8.1", "secret");
        assert!(!has_forkless_flags(&cmd_81));
        let cmd_72 = build_valkey_server_cmd("valkey/valkey:7.2", "secret");
        assert!(!has_forkless_flags(&cmd_72));

        let make_info = |image: &str, cmd: Vec<String>| bollard::models::ContainerInspectResponse {
            config: Some(bollard::models::ContainerConfig {
                image: Some(image.to_string()),
                cmd: Some(cmd),
                ..Default::default()
            }),
            host_config: Some(HostConfig {
                port_bindings: Some(HashMap::from([(
                    "6379/tcp".to_string(),
                    Some(vec![PortBinding {
                        host_ip: Some("127.0.0.1".to_string()),
                        host_port: Some("6379".to_string()),
                    }]),
                )])),
                ..Default::default()
            }),
            ..Default::default()
        };
        let make_cfg = |image: &str| ValkeyConfig {
            host: "localhost".to_string(),
            port: "6379".to_string(),
            password: "secret".to_string(),
            docker_image: image.to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::new(),
        };
        assert!(ValkeyService::container_matches_desired(
            &make_info("valkey/valkey:8.1", cmd_81.clone()),
            &make_cfg("valkey/valkey:8.1")
        ));
        assert!(ValkeyService::container_matches_desired(
            &make_info("valkey/valkey:7.2", cmd_72),
            &make_cfg("valkey/valkey:7.2")
        ));
        assert!(ValkeyService::container_matches_desired(
            &make_info("valkey/valkey:9.2", cmd_92),
            &make_cfg("valkey/valkey:9.2")
        ));
        // 9.2 container missing forkless flags must be treated as drifted.
        assert!(!ValkeyService::container_matches_desired(
            &make_info("valkey/valkey:9.2", cmd_81.clone()),
            &make_cfg("valkey/valkey:9.2")
        ));

        // Port and host_ip binding drift must be detected.
        let mut wrong_port_cfg = make_cfg("valkey/valkey:8.1");
        wrong_port_cfg.port = "6380".to_string();
        assert!(!ValkeyService::container_matches_desired(
            &make_info("valkey/valkey:8.1", cmd_81.clone()),
            &wrong_port_cfg
        ));
        let mut exposed_info = make_info("valkey/valkey:8.1", cmd_81.clone());
        exposed_info
            .host_config
            .as_mut()
            .unwrap()
            .port_bindings
            .as_mut()
            .unwrap()
            .insert(
                "6379/tcp".to_string(),
                Some(vec![PortBinding {
                    host_ip: Some("0.0.0.0".to_string()),
                    host_port: Some("6379".to_string()),
                }]),
            );
        assert!(!ValkeyService::container_matches_desired(
            &exposed_info,
            &make_cfg("valkey/valkey:8.1")
        ));

        // Env override drift must be detected.
        let mut env_cfg = make_cfg("valkey/valkey:8.1");
        env_cfg.env = BTreeMap::from([("MALLOC_ARENA_MAX".to_string(), "2".to_string())]);
        let mut env_info = make_info("valkey/valkey:8.1", cmd_81);
        assert!(!ValkeyService::container_matches_desired(
            &env_info, &env_cfg
        ));
        let (lbl_k, lbl_v) = crate::env_overrides::container_label(&env_cfg.env);
        env_info.config.as_mut().unwrap().env = Some(vec!["MALLOC_ARENA_MAX=2".to_string()]);
        env_info.config.as_mut().unwrap().labels = Some(HashMap::from([(lbl_k, lbl_v)]));
        assert!(ValkeyService::container_matches_desired(
            &env_info, &env_cfg
        ));
        env_info.config.as_mut().unwrap().env = Some(vec!["MALLOC_ARENA_MAX=4".to_string()]);
        assert!(!ValkeyService::container_matches_desired(
            &env_info, &env_cfg
        ));
    }

    #[test]
    fn valkey_data_mount_validation_rejects_mismatched_volume_or_bind() {
        use bollard::models::{ContainerInspectResponse, MountPoint};

        let matching = ContainerInspectResponse {
            mounts: Some(vec![MountPoint {
                typ: Some("volume".to_string()),
                name: Some("valkey_cache_data".to_string()),
                destination: Some("/data".to_string()),
                ..Default::default()
            }]),
            ..Default::default()
        };
        assert!(ValkeyService::validate_valkey_data_mount(
            &matching,
            "valkey_cache_data",
            "cache",
            "valkey-cache"
        )
        .is_ok());

        let wrong_vol = ContainerInspectResponse {
            mounts: Some(vec![MountPoint {
                typ: Some("volume".to_string()),
                name: Some("other_volume".to_string()),
                destination: Some("/data".to_string()),
                ..Default::default()
            }]),
            ..Default::default()
        };
        assert!(ValkeyService::validate_valkey_data_mount(
            &wrong_vol,
            "valkey_cache_data",
            "cache",
            "valkey-cache"
        )
        .is_err());

        let bind_mount = ContainerInspectResponse {
            mounts: Some(vec![MountPoint {
                typ: Some("bind".to_string()),
                source: Some("/host/data".to_string()),
                destination: Some("/data".to_string()),
                ..Default::default()
            }]),
            ..Default::default()
        };
        assert!(ValkeyService::validate_valkey_data_mount(
            &bind_mount,
            "valkey_cache_data",
            "cache",
            "valkey-cache"
        )
        .is_err());

        assert!(ValkeyService::validate_valkey_data_mount(
            &ContainerInspectResponse::default(),
            "valkey_cache_data",
            "cache",
            "valkey-cache"
        )
        .is_err());
    }

    #[tokio::test]
    async fn valkey_replace_aborts_on_non_404_inspect_without_removing_container() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
            .await
            .expect("bind mock docker");
        let addr = listener.local_addr().expect("mock addr");
        let recorded = Arc::new(tokio::sync::Mutex::new(Vec::<String>::new()));
        let recorded_srv = Arc::clone(&recorded);
        let server = tokio::spawn(async move {
            for _ in 0..4 {
                let Ok((mut sock, _)) = listener.accept().await else {
                    break;
                };
                let mut buf = [0u8; 4096];
                let n = sock.read(&mut buf).await.unwrap_or(0);
                if n == 0 {
                    continue;
                }
                let first_line = String::from_utf8_lossy(&buf[..n])
                    .lines()
                    .next()
                    .unwrap_or_default()
                    .to_string();
                recorded_srv.lock().await.push(first_line);
                let body = r#"{"message":"daemon unavailable"}"#;
                let resp = format!(
                    "HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = sock.write_all(resp.as_bytes()).await;
            }
        });

        let docker = Arc::new(
            Docker::connect_with_http(&format!("http://{addr}"), 2, bollard::API_DEFAULT_VERSION)
                .expect("http docker client"),
        );
        let svc = ValkeyService::new("cache".to_string(), docker);
        let cfg = ValkeyConfig {
            host: "localhost".to_string(),
            port: "6379".to_string(),
            password: "secretpassword".to_string(),
            docker_image: "valkey/valkey:9.2".to_string(),
            container_name: None,
            resources: None,
            env: BTreeMap::new(),
        };

        let err = svc
            .replace_valkey_container(&cfg, "valkey-cache")
            .await
            .expect_err("HTTP 500 inspect failure must abort replacement");
        assert!(err.to_string().contains("inspect"), "{err}");

        server.abort();
        let requests = recorded.lock().await;
        assert_eq!(requests.len(), 1, "must only inspect: {:?}", *requests);
        assert!(
            requests[0].starts_with("GET ") && requests[0].contains("/containers/valkey-cache/json"),
            "unexpected request: {:?}",
            *requests
        );
    }

    #[tokio::test]
    async fn valkey_upgrade_rejects_imported_and_downgrades() {
        let docker = Arc::new(
            Docker::connect_with_http("http://127.0.0.1:1", 1, bollard::API_DEFAULT_VERSION)
                .expect("http docker client"),
        );
        let svc = ValkeyService::new("cache".to_string(), docker);

        let imported_old = ServiceConfig {
            name: "cache".to_string(),
            service_type: ServiceType::Valkey,
            version: Some("8.1".to_string()),
            parameters: serde_json::json!({
                "password": "secretpassword",
                "docker_image": "valkey/valkey:8.1",
                "container_name": "external-valkey"
            }),
        };
        let target_92 = ServiceConfig {
            name: "cache".to_string(),
            service_type: ServiceType::Valkey,
            version: Some("9.2".to_string()),
            parameters: serde_json::json!({
                "password": "secretpassword",
                "docker_image": "valkey/valkey:9.2"
            }),
        };
        let err = svc
            .upgrade(imported_old, target_92.clone())
            .await
            .expect_err("imported Valkey must reject upgrade");
        assert!(matches!(err, EngineError::UpgradeRejected(_)), "{err:?}");

        let old_92 = target_92;
        for bad_image in ["valkey/valkey:8.1", "valkey/valkey:7.2", "valkey/valkey:latest"] {
            let bad_new = ServiceConfig {
                name: "cache".to_string(),
                service_type: ServiceType::Valkey,
                version: None,
                parameters: serde_json::json!({
                    "password": "secretpassword",
                    "docker_image": bad_image
                }),
            };
            let err = svc
                .upgrade(old_92.clone(), bad_new)
                .await
                .expect_err("downgrade or ambiguous tag must be rejected");
            assert!(
                matches!(err, EngineError::UpgradeRejected(_)),
                "{bad_image}: {err:?}"
            );
        }
    }
}
