// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Managed TursoDB (libSQL Server / `sqld`) service provider.
//!
//! Enforces JWT authentication by default: generates an Ed25519 key pair,
//! configures `SQLD_AUTH_JWT_KEY` on the server container with the base64url
//! raw public key, and mints a matching EdDSA JWT as `TURSO_AUTH_TOKEN` /
//! `LIBSQL_AUTH_TOKEN` for linked applications.

use async_trait::async_trait;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use bollard::models::{
    ContainerCreateBody, EndpointSettings, HostConfig, NetworkingConfig, PortBinding,
};
use bollard::query_parameters::{
    CreateContainerOptionsBuilder, CreateImageOptionsBuilder, InspectContainerOptions,
    ListContainersOptionsBuilder, RemoveContainerOptionsBuilder, RemoveVolumeOptionsBuilder,
    StartContainerOptions, StopContainerOptionsBuilder,
};
use bollard::Docker;
use ed25519_dalek::{Signer, SigningKey};
use futures::TryStreamExt;
use rand::RngExt;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;
use tracing::{info, warn};
use webcasa_providers_core::externalsvc::error::{EngineError, Result};
use webcasa_providers_core::externalsvc::naming::tursodb_container_name;
use webcasa_providers_core::externalsvc::{
    exact_container_name_filter, exact_named_container, DockerResourceNames, ExternalService,
    HealthProbeResult, RuntimeEnvVar, ServiceConfig, ServiceResourceLimits, ServiceType,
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

pub const DEFAULT_TURSODB_IMAGE: &str = "ghcr.io/tursodatabase/libsql-server:latest";

const TURSODB_INTERNAL_PORT: &str = "8080";

fn default_host() -> String {
    "localhost".to_string()
}

fn default_docker_image() -> String {
    DEFAULT_TURSODB_IMAGE.to_string()
}

/// Generate a matching `(jwt_public_key_b64url, signed_eddsa_jwt)` pair for
/// `libsql-server` (`SQLD_AUTH_JWT_KEY` + `TURSO_AUTH_TOKEN`).
pub fn generate_tursodb_jwt_credentials() -> (String, String) {
    let mut seed = [0u8; 32];
    rand::rng().fill(&mut seed);
    let signing_key = SigningKey::from_bytes(&seed);
    let public_key_b64 = URL_SAFE_NO_PAD.encode(signing_key.verifying_key().as_bytes());

    let header_b64 = URL_SAFE_NO_PAD.encode(br#"{"alg":"EdDSA","typ":"JWT"}"#);
    let payload_b64 = URL_SAFE_NO_PAD.encode(br#"{"id":"webcasa","a":"rw"}"#);
    let signing_input = format!("{header_b64}.{payload_b64}");
    let signature = signing_key.sign(signing_input.as_bytes());
    let sig_b64 = URL_SAFE_NO_PAD.encode(signature.to_bytes());
    let token = format!("{signing_input}.{sig_b64}");

    (public_key_b64, token)
}

/// Input configuration for creating a TursoDB (libSQL Server) service.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
#[schemars(
    title = "TursoDB (libSQL) Configuration",
    description = "Configuration for self-hosted TursoDB / libSQL Server (sqld)"
)]
pub struct TursodbInputConfig {
    /// TursoDB host address
    #[serde(default = "default_host")]
    pub host: String,

    /// TursoDB HTTP/libSQL port (auto-assigned if not provided)
    pub port: Option<String>,

    /// Bearer JWT auth token for clients (auto-generated EdDSA JWT if not provided)
    #[serde(default)]
    pub auth_token: Option<String>,

    /// Base64url Ed25519 public key passed as `SQLD_AUTH_JWT_KEY` (auto-generated with `auth_token`)
    #[serde(default)]
    #[schemars(skip)]
    pub jwt_public_key: Option<String>,

    /// Full Docker image reference (e.g., "ghcr.io/tursodatabase/libsql-server:latest")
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
    /// Variables Web.Casa manages are refused: `SQLD_*`.
    #[serde(default)]
    pub env: Option<BTreeMap<String, String>>,
}

#[derive(Debug, Clone)]
struct TursodbConfig {
    host: String,
    port: String,
    auth_token: String,
    jwt_public_key: String,
    docker_image: String,
    container_name: Option<String>,
    resources: Option<ServiceResourceLimits>,
    env: BTreeMap<String, String>,
}

pub struct TursodbService {
    name: String,
    docker: Arc<Docker>,
    config: RwLock<Option<TursodbConfig>>,
}

impl TursodbService {
    pub fn new(name: String, docker: Arc<Docker>) -> Self {
        Self {
            name,
            docker,
            config: RwLock::new(None),
        }
    }

    pub fn parameter_schema() -> Option<serde_json::Value> {
        let schema = schemars::schema_for!(TursodbInputConfig);
        serde_json::to_value(schema).ok()
    }

    fn container_name(&self) -> String {
        tursodb_container_name(&self.name)
    }

    fn volume_name(&self) -> String {
        format!("tursodb_{}_data", self.name)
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
        info!(service = %self.name, image = %image, "Pulling TursoDB Docker image");
        let options = CreateImageOptionsBuilder::default()
            .from_image(image)
            .build();
        let mut stream = self.docker.create_image(Some(options), None, None);
        while stream
            .try_next()
            .await
            .map_err(|e| {
                EngineError::failed(&self.name, format!("Failed to pull TursoDB image {image}: {e}"))
            })?
            .is_some()
        {}
        Ok(())
    }

    fn parse_config(&self, config: &ServiceConfig) -> Result<TursodbConfig> {
        let input: TursodbInputConfig = serde_json::from_value(config.parameters.clone())
            .map_err(|e| EngineError::invalid_input(&self.name, format!("Invalid TursoDB parameters: {e}")))?;
        let port = input
            .port
            .filter(|p| !p.trim().is_empty())
            .unwrap_or_else(|| TURSODB_INTERNAL_PORT.to_string());

        let (jwt_public_key, auth_token) = match (
            input.jwt_public_key.filter(|v| !v.trim().is_empty()),
            input.auth_token.filter(|v| !v.trim().is_empty()),
        ) {
            (Some(pub_key), Some(token)) => (pub_key, token),
            _ => generate_tursodb_jwt_credentials(),
        };

        let docker_image = if input.docker_image.trim().is_empty() {
            DEFAULT_TURSODB_IMAGE.to_string()
        } else {
            input.docker_image
        };

        Ok(TursodbConfig {
            host: if input.host.trim().is_empty() {
                default_host()
            } else {
                input.host
            },
            port,
            auth_token,
            jwt_public_key,
            docker_image,
            container_name: input.container_name,
            resources: input.resources,
            env: input.env.unwrap_or_default(),
        })
    }
}

#[async_trait]
impl ExternalService for TursodbService {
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
            .map_err(|e| {
                EngineError::failed(&self.name, format!("Failed to list TursoDB containers: {e}"))
            })?;

        if exact_named_container(&existing, &container_name).is_none() {
            crate::parameter_strategies::validate_managed_service_image(
                "tursodb",
                &parsed.docker_image,
            )
            .map_err(|reason| EngineError::failed(&self.name, reason))?;
            self.pull_image_if_needed(&parsed.docker_image).await?;

            let mut env_vars = vec![
                "SQLD_NODE=primary".to_string(),
                format!("SQLD_HTTP_LISTEN_ADDR=0.0.0.0:{TURSODB_INTERNAL_PORT}"),
                format!("SQLD_AUTH_JWT_KEY={}", parsed.jwt_public_key),
            ];
            for (k, v) in &parsed.env {
                if k.to_ascii_uppercase().starts_with("SQLD_") {
                    continue;
                }
                env_vars.push(format!("{k}={v}"));
            }

            let mut port_bindings = HashMap::new();
            port_bindings.insert(
                format!("{TURSODB_INTERNAL_PORT}/tcp"),
                Some(vec![PortBinding {
                    host_ip: Some("127.0.0.1".to_string()),
                    host_port: Some(parsed.port.clone()),
                }]),
            );

            let mut host_config = HostConfig {
                binds: Some(vec![format!("{}:/var/lib/sqld", self.volume_name())]),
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
                        format!("Failed to create TursoDB container {container_name}: {e}"),
                    )
                })?;
        }

        self.start().await?;

        let mut inferred = HashMap::new();
        inferred.insert("host".to_string(), parsed.host);
        inferred.insert("port".to_string(), parsed.port);
        inferred.insert("auth_token".to_string(), parsed.auth_token);
        inferred.insert("jwt_public_key".to_string(), parsed.jwt_public_key);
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
                format!("Failed to inspect TursoDB container {container_name}: {err}"),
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
            .unwrap_or(TURSODB_INTERNAL_PORT);
        let url = format!("http://{host}:{port}/health");

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .build()
            .map_err(|e| EngineError::failed(&self.name, format!("Failed to build HTTP client: {e}")))?;

        match client.get(&url).send().await {
            Ok(resp) if resp.status().is_success() => Ok(HealthProbeResult::operational(Some(
                start.elapsed().as_millis() as i32,
            ))),
            Ok(resp) => Ok(HealthProbeResult::degraded(
                format!("TursoDB /health returned HTTP {}", resp.status().as_u16()),
                Some(start.elapsed().as_millis() as i32),
            )),
            Err(_) => Ok(HealthProbeResult::down(
                "Unable to reach TursoDB /health endpoint",
            )),
        }
    }

    fn get_type(&self) -> ServiceType {
        ServiceType::Tursodb
    }

    fn get_name(&self) -> String {
        self.name.clone()
    }

    fn get_connection_info(&self) -> Result<String> {
        Ok(format!(
            "http://{}:{}",
            self.container_name(),
            TURSODB_INTERNAL_PORT
        ))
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
                    format!("Failed to start TursoDB container {container_name}: {e}"),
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
                        format!("Failed to stop TursoDB container {container_name}: {err}"),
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
                    format!("Failed to remove TursoDB container {container_name}: {err}"),
                ));
            }
        }
        let volume = self.volume_name();
        if let Err(err) = self
            .docker
            .remove_volume(
                &volume,
                Some(RemoveVolumeOptionsBuilder::default().force(true).build()),
            )
            .await
        {
            warn!(service = %self.name, volume = %volume, error = %err, "Failed to remove TursoDB volume");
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
            .unwrap_or_else(|| TURSODB_INTERNAL_PORT.to_string());
        let auth_token = parameters.get("auth_token").cloned().unwrap_or_default();
        let url = format!("http://{host}:{port}");

        let mut env = HashMap::new();
        env.insert("TURSO_DATABASE_URL".to_string(), url.clone());
        env.insert("LIBSQL_URL".to_string(), url);
        if !auth_token.is_empty() {
            env.insert("TURSO_AUTH_TOKEN".to_string(), auth_token.clone());
            env.insert("LIBSQL_AUTH_TOKEN".to_string(), auth_token);
        }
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
        docker_params.insert("port".to_string(), TURSODB_INTERNAL_PORT.to_string());
        self.get_environment_variables(&docker_params)
    }

    fn get_runtime_env_definitions(&self) -> Vec<RuntimeEnvVar> {
        vec![
            RuntimeEnvVar {
                name: "TURSO_DATABASE_URL".to_string(),
                description: "TursoDB (libSQL) HTTP connection URL".to_string(),
                example: "http://tursodb-main:8080".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "LIBSQL_URL".to_string(),
                description: "libSQL connection URL alias".to_string(),
                example: "http://tursodb-main:8080".to_string(),
                sensitive: false,
            },
            RuntimeEnvVar {
                name: "TURSO_AUTH_TOKEN".to_string(),
                description: "Signed EdDSA JWT authentication token".to_string(),
                example: "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9...".to_string(),
                sensitive: true,
            },
            RuntimeEnvVar {
                name: "LIBSQL_AUTH_TOKEN".to_string(),
                description: "libSQL authentication token alias".to_string(),
                example: "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9...".to_string(),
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
            .unwrap_or(TURSODB_INTERNAL_PORT);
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
        Ok((host, TURSODB_INTERNAL_PORT.to_string()))
    }

    fn get_docker_container_name(&self) -> String {
        self.container_name()
    }

    fn get_docker_internal_port(&self) -> String {
        TURSODB_INTERNAL_PORT.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signature, Verifier, VerifyingKey};

    #[test]
    fn generated_eddsa_jwt_verifies_with_generated_public_key() {
        let (pub_b64, jwt) = generate_tursodb_jwt_credentials();
        let pub_bytes = URL_SAFE_NO_PAD
            .decode(&pub_b64)
            .expect("valid base64url public key");
        let pub_arr: [u8; 32] = pub_bytes.try_into().expect("32-byte ed25519 key");
        let verifying_key = VerifyingKey::from_bytes(&pub_arr).expect("valid verifying key");

        let parts: Vec<&str> = jwt.split('.').collect();
        assert_eq!(parts.len(), 3, "JWT must have 3 dot-separated parts");
        let signing_input = format!("{}.{}", parts[0], parts[1]);
        let sig_bytes = URL_SAFE_NO_PAD
            .decode(parts[2])
            .expect("valid base64url signature");
        let sig_arr: [u8; 64] = sig_bytes.try_into().expect("64-byte ed25519 signature");
        let signature = Signature::from_bytes(&sig_arr);
        verifying_key
            .verify(signing_input.as_bytes(), &signature)
            .expect("JWT signature must verify against SQLD_AUTH_JWT_KEY");
    }

    #[test]
    fn parameter_schema_hides_internal_jwt_public_key() {
        let schema = TursodbService::parameter_schema().expect("schema should serialize");
        let props = schema["properties"].as_object().expect("properties object");
        assert!(props.contains_key("docker_image"));
        assert!(props.contains_key("auth_token"));
        assert!(props.contains_key("port"));
        assert!(!props.contains_key("jwt_public_key"));
        assert!(!props.contains_key("container_name"));
    }
}
