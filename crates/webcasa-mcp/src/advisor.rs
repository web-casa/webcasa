// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! High-level AI-native operational advisory service backing:
//! - `webcasa_project_diagnose`: one-shot root-cause diagnosis bundle combining
//!   project/environment/deployment state, container health, bounded redacted build/job
//!   tail logs (redacted with both pattern matchers AND exact project env-var values),
//!   and Turso `F32_BLOB(384)` AI Ops Memory recall (queried using structured non-secret
//!   identifiers only).
//! - `webcasa_verify_production`: post-deploy production readiness checks including
//!   SSRF-safe local Pingora/container HTTP probing with strict path validation,
//!   fail-closed no-redirect HTTP client, bounded response reading (64 KiB) that fails
//!   on incomplete/errored streams, strict 2xx default status check, and running/healthy
//!   container verification.
//! - `webcasa_deploy_plan`: read-only deployment & managed-service orchestration plan
//!   (bounded queries, O(1) service lookup, env var key names only, never values,
//!   environment-scope confinement, plus optional SSH target server headroom assessment).

use std::collections::{BTreeSet, HashMap, HashSet};
use std::sync::Arc;
use std::time::{Duration, Instant};

use chrono::{DateTime, Utc};
use sea_orm::{
    ColumnTrait, Condition, DatabaseConnection, EntityTrait, QueryFilter, QueryOrder, QuerySelect,
};
use serde::{Deserialize, Serialize};
use webcasa_core::EncryptionService;
use webcasa_deployment_logs::LogService;
use webcasa_entities::{
    deployment_containers, deployment_jobs, deployments, env_vars, environments, external_services,
    project_services, projects, types::JobStatus,
};
use webcasa_ssh::policy::SecretRedactor;
use webcasa_ssh::service::SshServerService;

use crate::error::OpsAdvisorError;
use crate::memory::{MemoryAccessScope, OpsMemorySearchHit, OpsMemoryService};

const DEFAULT_LOG_TAIL_LINES: usize = 80;
const MAX_LOG_TAIL_LINES: usize = 200;
const MAX_JOBS_WITH_LOGS: usize = 3;
const MAX_TOTAL_LOG_BYTES: usize = 24 * 1024;
const MAX_JOBS_RETURNED: u64 = 100;
const MAX_CONTAINERS_RETURNED: u64 = 100;
const MAX_ENVIRONMENTS_RETURNED: u64 = 100;
const MAX_SERVICES_RETURNED: u64 = 100;
const MAX_ENV_VAR_KEYS_RETURNED: u64 = 500;
const MAX_REDACTION_ENV_VARS: u64 = 500;
const MIN_SECRET_REDACTION_LEN: usize = 4;
const MAX_VERIFY_BODY_BYTES: usize = 64 * 1024;
const MAX_VERIFY_SNIPPET_CHARS: usize = 512;
const MAX_HEALTH_PATH_LEN: usize = 256;
const DEFAULT_VERIFY_TIMEOUT_SECS: u64 = 5;
const MAX_VERIFY_TIMEOUT_SECS: u64 = 15;
const LOW_FREE_RAM_BYTES: u64 = 512 * 1024 * 1024;
const LOW_FREE_DISK_BYTES: u64 = 5 * 1024 * 1024 * 1024;

#[derive(Debug, Clone)]
pub struct DiagnoseProjectInput {
    pub project_id: i32,
    pub environment_id: Option<i32>,
    pub deployment_id: Option<i32>,
    pub log_tail_lines: Option<usize>,
}

#[derive(Debug, Clone)]
pub struct VerifyProductionInput {
    pub project_id: i32,
    pub environment_id: Option<i32>,
    pub health_path: Option<String>,
    pub expected_status: Option<u16>,
    pub timeout_secs: Option<u64>,
}

#[derive(Debug, Clone)]
pub struct DeployPlanInput {
    pub project_id: i32,
    pub environment_id: Option<i32>,
    pub confined_environment_id: Option<i32>,
    pub target_ssh_server_id: Option<i32>,
    pub required_services: Vec<String>,
    pub include_ssh_server_details: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosedJob {
    pub id: i32,
    pub job_id: String,
    pub job_type: String,
    pub name: String,
    pub status: String,
    pub error_message: Option<String>,
    pub started_at: Option<DateTime<Utc>>,
    pub finished_at: Option<DateTime<Utc>>,
    pub log_tail: Option<String>,
    pub log_truncated: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosedContainer {
    pub id: i32,
    pub container_name: String,
    pub service_name: Option<String>,
    pub ssh_server_id: Option<i32>,
    pub ssh_server_name: Option<String>,
    pub status: Option<String>,
    pub health_state: String,
    pub health_detail: Option<String>,
    pub host_port: Option<i32>,
    pub container_port: Option<i32>,
    pub exit_code: Option<i32>,
    pub exit_reason: Option<String>,
    pub oom_killed: Option<bool>,
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosedDeployment {
    pub id: i32,
    pub slug: String,
    pub environment_id: i32,
    pub state: String,
    pub branch_ref: Option<String>,
    pub commit_sha: Option<String>,
    pub cancelled_reason: Option<String>,
    pub created_at: DateTime<Utc>,
    pub started_at: Option<DateTime<Utc>>,
    pub finished_at: Option<DateTime<Utc>>,
    pub ready_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectDiagnosisReport {
    pub project_id: i32,
    pub project_name: String,
    pub project_slug: String,
    pub environment_id: Option<i32>,
    pub environment_name: Option<String>,
    pub environment_host: Option<String>,
    pub deployment: Option<DiagnosedDeployment>,
    pub failure_signals: Vec<String>,
    pub jobs: Vec<DiagnosedJob>,
    pub jobs_truncated: bool,
    pub containers: Vec<DiagnosedContainer>,
    pub containers_truncated: bool,
    pub related_memories: Vec<OpsMemorySearchHit>,
    pub related_memories_degraded_to_keyword: bool,
    pub suggested_next_steps: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VerifyCheck {
    pub name: String,
    pub passed: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpProbeSummary {
    pub target: String,
    pub host_header: Option<String>,
    pub path: String,
    pub status_code: Option<u16>,
    pub latency_ms: u64,
    pub body_bytes_read: usize,
    pub body_truncated: bool,
    pub body_snippet: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProductionVerifyReport {
    pub project_id: i32,
    pub project_name: String,
    pub environment_id: i32,
    pub environment_name: String,
    pub environment_host: String,
    pub deployment_id: Option<i32>,
    pub deployment_state: Option<String>,
    pub passed: bool,
    pub checks: Vec<VerifyCheck>,
    pub http_probe: Option<HttpProbeSummary>,
    pub suggested_next_steps: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlanEnvironmentSummary {
    pub id: i32,
    pub name: String,
    pub slug: String,
    pub host: String,
    pub branch: Option<String>,
    pub is_preview: bool,
    pub sleeping: bool,
    pub current_deployment_id: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoundServiceSummary {
    pub id: i32,
    pub name: String,
    pub service_type: String,
    pub status: String,
    pub health_status: Option<String>,
    pub provisioning_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MissingServiceRecommendation {
    pub service_type: String,
    pub suggested_env_vars: Vec<String>,
    pub env_vars_already_present: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TargetServerAssessment {
    pub server_id: i32,
    pub server_name: String,
    /// Masked host summary to avoid exposing raw internal topology to LLM logs.
    pub host: String,
    pub port: u16,
    pub status: String,
    pub configured_on_environment: bool,
    pub host_key_verified: bool,
    pub host_key_fingerprint_present: bool,
    pub host_key_mismatch: bool,
    pub deployable: bool,
    pub cpu_cores: Option<u32>,
    pub memory_available_mb: Option<u64>,
    pub disk_available_gb: Option<f64>,
    pub docker_version: Option<String>,
    pub blockers: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeploymentPlanReport {
    pub project_id: i32,
    pub project_name: String,
    pub project_slug: String,
    pub main_branch: String,
    pub environments: Vec<PlanEnvironmentSummary>,
    pub environments_truncated: bool,
    pub bound_services: Vec<BoundServiceSummary>,
    pub bound_services_truncated: bool,
    pub missing_services: Vec<MissingServiceRecommendation>,
    pub existing_env_var_keys: Vec<String>,
    pub existing_env_var_keys_truncated: bool,
    pub target_server_assessment: Option<TargetServerAssessment>,
    pub recommended_steps: Vec<String>,
}

/// Service implementing high-level read-only AI operational advisor tools.
pub struct OpsAdvisorService {
    db: Arc<DatabaseConnection>,
    encryption: Arc<EncryptionService>,
    log_service: Arc<LogService>,
    memory_service: Arc<OpsMemoryService>,
    ssh_service: Arc<SshServerService>,
    local_proxy_base_url: String,
    /// Fail-closed HTTP client: NEVER falls back to a redirect-following default client.
    http_client: Result<reqwest::Client, String>,
}

impl OpsAdvisorService {
    /// Zero-clone deployment intent planning for MCP tools without exposing `db`.
    pub(crate) async fn plan_zero_clone_intent(
        &self,
        auth: &webcasa_auth::AuthContext,
        req: &crate::deploy_intent::DeployIntentPlanRequest,
    ) -> Result<crate::deploy_intent::DeployIntentPlanResponse, String> {
        crate::deploy_intent::compute_deploy_intent_plan(self.db.as_ref(), auth, req)
            .await
            .map_err(|(_, _, detail)| detail)
    }

    pub fn new(
        db: Arc<DatabaseConnection>,
        encryption: Arc<EncryptionService>,
        log_service: Arc<LogService>,
        memory_service: Arc<OpsMemoryService>,
        ssh_service: Arc<SshServerService>,
        local_proxy_base_url: impl Into<String>,
    ) -> Self {
        let http_client = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(3))
            .timeout(Duration::from_secs(MAX_VERIFY_TIMEOUT_SECS))
            .user_agent("webcasa-mcp-verify/2.0")
            .build()
            .map_err(|e| format!("Failed to construct no-redirect HTTP probe client: {e}"));

        Self {
            db,
            encryption,
            log_service,
            memory_service,
            ssh_service,
            local_proxy_base_url: normalize_local_proxy_base(&local_proxy_base_url.into()),
            http_client,
        }
    }

    pub async fn diagnose_project(
        &self,
        input: DiagnoseProjectInput,
        memory_scope: &MemoryAccessScope,
    ) -> Result<ProjectDiagnosisReport, OpsAdvisorError> {
        let log_tail_lines = input
            .log_tail_lines
            .unwrap_or(DEFAULT_LOG_TAIL_LINES)
            .clamp(1, MAX_LOG_TAIL_LINES);

        let project = self.load_project(input.project_id).await?;
        let (envs, _) = self.load_project_environments(project.id, None).await?;
        let mut target_env = select_environment(&envs, project.id, input.environment_id)?;

        let deployment = if let Some(dep_id) = input.deployment_id {
            let dep = deployments::Entity::find_by_id(dep_id)
                .filter(deployments::Column::ProjectId.eq(project.id))
                .one(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "load_deployment_by_id",
                    source,
                })?
                .ok_or(OpsAdvisorError::DeploymentNotFound {
                    project_id: project.id,
                    deployment_id: dep_id,
                })?;

            // Keep environment identity consistent with the explicit deployment:
            // if caller specified an environment_id, reject a mismatch; otherwise align
            // target_env to dep.environment_id.
            if let Some(req_env_id) = input.environment_id {
                if dep.environment_id != req_env_id {
                    return Err(OpsAdvisorError::Validation {
                        field: "deployment_id",
                        reason: format!(
                            "Deployment {dep_id} belongs to environment {}, not requested environment {req_env_id}",
                            dep.environment_id
                        ),
                    });
                }
            } else {
                target_env = envs.iter().find(|e| e.id == dep.environment_id);
            }
            Some(dep)
        } else if let Some(env) = target_env {
            if let Some(cur_id) = env.current_deployment_id {
                deployments::Entity::find_by_id(cur_id)
                    .filter(deployments::Column::ProjectId.eq(project.id))
                    .filter(deployments::Column::EnvironmentId.eq(env.id))
                    .one(self.db.as_ref())
                    .await
                    .map_err(|source| OpsAdvisorError::Database {
                        operation: "load_current_deployment",
                        source,
                    })?
            } else {
                deployments::Entity::find()
                    .filter(deployments::Column::ProjectId.eq(project.id))
                    .filter(deployments::Column::EnvironmentId.eq(env.id))
                    .order_by_desc(deployments::Column::CreatedAt)
                    .order_by_desc(deployments::Column::Id)
                    .one(self.db.as_ref())
                    .await
                    .map_err(|source| OpsAdvisorError::Database {
                        operation: "load_latest_env_deployment",
                        source,
                    })?
            }
        } else {
            deployments::Entity::find()
                .filter(deployments::Column::ProjectId.eq(project.id))
                .order_by_desc(deployments::Column::CreatedAt)
                .order_by_desc(deployments::Column::Id)
                .one(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "load_latest_project_deployment",
                    source,
                })?
        };

        // Load exact project env-var values into SecretRedactor so arbitrary opaque secrets
        // (not only Bearer/PEM patterns) are scrubbed from every log, error, and exit_reason.
        let redactor = self
            .build_project_redactor(project.id, target_env.map(|e| e.id))
            .await?;

        let mut failure_signals = Vec::new();
        // Structured, secret-free keywords ONLY for downstream ops-memory vector search.
        let mut memory_search_terms = vec![project.name.clone()];
        let mut diagnosed_jobs = Vec::new();
        let mut jobs_truncated = false;
        let mut diagnosed_containers = Vec::new();
        let mut containers_truncated = false;

        if let Some(dep) = &deployment {
            if is_failure_state(&dep.state) {
                failure_signals.push(format!("deployment_state={}", dep.state));
                memory_search_terms.push(format!("deployment {}", dep.state));
            }
            if let Some(reason) = &dep.cancelled_reason {
                failure_signals.push(format!("cancelled: {}", redactor.redact(reason)));
                memory_search_terms.push("deployment cancelled".to_string());
            }

            let mut jobs = deployment_jobs::Entity::find()
                .filter(deployment_jobs::Column::DeploymentId.eq(dep.id))
                .order_by_asc(deployment_jobs::Column::ExecutionOrder)
                .order_by_asc(deployment_jobs::Column::Id)
                .limit(MAX_JOBS_RETURNED + 1)
                .all(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "load_deployment_jobs",
                    source,
                })?;
            if jobs.len() as u64 > MAX_JOBS_RETURNED {
                jobs.truncate(MAX_JOBS_RETURNED as usize);
                jobs_truncated = true;
            }

            let mut containers = deployment_containers::Entity::find()
                .filter(deployment_containers::Column::DeploymentId.eq(dep.id))
                .filter(deployment_containers::Column::DeletedAt.is_null())
                .order_by_asc(deployment_containers::Column::Id)
                .limit(MAX_CONTAINERS_RETURNED + 1)
                .all(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "load_deployment_containers",
                    source,
                })?;
            if containers.len() as u64 > MAX_CONTAINERS_RETURNED {
                containers.truncate(MAX_CONTAINERS_RETURNED as usize);
                containers_truncated = true;
            }

            // Pick up to MAX_JOBS_WITH_LOGS jobs to read bounded tail logs:
            // prioritize failed jobs first, then running, then the last job.
            let mut log_job_ids: HashSet<i32> = HashSet::new();
            for j in jobs.iter().filter(|j| j.status == JobStatus::Failure) {
                if log_job_ids.len() < MAX_JOBS_WITH_LOGS {
                    log_job_ids.insert(j.id);
                }
            }
            for j in jobs.iter().filter(|j| j.status == JobStatus::Running) {
                if log_job_ids.len() < MAX_JOBS_WITH_LOGS {
                    log_job_ids.insert(j.id);
                }
            }
            if let Some(last) = jobs.last() {
                if log_job_ids.len() < MAX_JOBS_WITH_LOGS {
                    log_job_ids.insert(last.id);
                }
            }

            let mut remaining_log_budget = MAX_TOTAL_LOG_BYTES;
            for job in jobs {
                let redacted_err = job.error_message.as_deref().map(|e| redactor.redact(e));
                if job.status == JobStatus::Failure {
                    let detail = redacted_err
                        .as_deref()
                        .unwrap_or("job failed without error_message");
                    failure_signals.push(format!("job '{}' failed: {}", job.name, detail));
                    memory_search_terms.push(format!("{} {} failed", job.job_type, job.name));
                }

                let mut log_tail = None;
                let mut log_truncated = false;
                if log_job_ids.contains(&job.id)
                    && !job.log_id.trim().is_empty()
                    && remaining_log_budget > 0
                {
                    if let Ok(raw_tail) = self
                        .log_service
                        .get_log_tail(&job.log_id, log_tail_lines)
                        .await
                    {
                        if !raw_tail.is_empty() {
                            let clean = redactor.redact(&raw_tail);
                            let (bounded, was_cut) =
                                truncate_utf8_bytes(&clean, remaining_log_budget);
                            remaining_log_budget = remaining_log_budget.saturating_sub(bounded.len());
                            log_truncated = was_cut;
                            log_tail = Some(bounded);
                        }
                    }
                }

                diagnosed_jobs.push(DiagnosedJob {
                    id: job.id,
                    job_id: job.job_id,
                    job_type: job.job_type,
                    name: job.name,
                    status: job.status.as_str().to_string(),
                    error_message: redacted_err,
                    started_at: job.started_at,
                    finished_at: job.finished_at,
                    log_tail,
                    log_truncated,
                });
            }

            let ssh_ids: Vec<i32> = containers
                .iter()
                .filter_map(|c| c.ssh_server_id)
                .collect::<HashSet<i32>>()
                .into_iter()
                .collect();
            let ssh_server_names: HashMap<i32, String> = if ssh_ids.is_empty() {
                HashMap::new()
            } else {
                webcasa_entities::ssh_servers::Entity::find()
                    .filter(webcasa_entities::ssh_servers::Column::Id.is_in(ssh_ids))
                    .all(self.db.as_ref())
                    .await
                    .unwrap_or_default()
                    .into_iter()
                    .map(|s| (s.id, s.name))
                    .collect()
            };

            for c in containers {
                let redacted_err = c.error_message.as_deref().map(|e| redactor.redact(e));
                let redacted_health = c.health_detail.as_deref().map(|e| redactor.redact(e));
                let redacted_exit_reason = c.exit_reason.as_deref().map(|e| redactor.redact(e));
                if c.oom_killed == Some(true) {
                    failure_signals.push(format!("container '{}' was OOMKilled", c.container_name));
                    memory_search_terms.push(format!("{} OOMKilled memory", c.container_name));
                }
                if let Some(code) = c.exit_code {
                    if code != 0 {
                        failure_signals.push(format!(
                            "container '{}' exited with code {code}",
                            c.container_name
                        ));
                        memory_search_terms.push(format!("{} exit {code}", c.container_name));
                    }
                }
                if is_bad_health_state(&c.health_state) {
                    failure_signals.push(format!(
                        "container '{}' health_state={}",
                        c.container_name, c.health_state
                    ));
                    memory_search_terms.push(format!("{} unhealthy", c.container_name));
                }
                if is_stopped_container_status(c.status.as_deref()) {
                    failure_signals.push(format!(
                        "container '{}' status={}",
                        c.container_name,
                        c.status.as_deref().unwrap_or("stopped")
                    ));
                    memory_search_terms.push(format!("{} stopped", c.container_name));
                }
                if let Some(err) = &redacted_err {
                    failure_signals.push(format!("container '{}' error: {err}", c.container_name));
                }

                let ssh_server_name = c
                    .ssh_server_id
                    .and_then(|id| ssh_server_names.get(&id).cloned());
                diagnosed_containers.push(DiagnosedContainer {
                    id: c.id,
                    container_name: c.container_name,
                    service_name: c.service_name,
                    ssh_server_id: c.ssh_server_id,
                    ssh_server_name,
                    status: c.status,
                    health_state: c.health_state,
                    health_detail: redacted_health,
                    host_port: c.host_port,
                    container_port: c.container_port,
                    exit_code: c.exit_code,
                    exit_reason: redacted_exit_reason,
                    oom_killed: c.oom_killed,
                    error_message: redacted_err,
                });
            }
        } else {
            failure_signals.push("no deployments recorded for this project/environment".to_string());
        }

        // Query AI Ops Memory using ONLY redacted structured terms (never raw log/error text).
        let redacted_terms: Vec<String> = memory_search_terms
            .iter()
            .map(|t| redactor.redact(t))
            .collect();
        let memory_query = build_safe_memory_query(&redacted_terms);
        let mem_resp = self
            .memory_service
            .search_memories(memory_scope, Some(project.id), &memory_query, 5)
            .await?;

        let suggested_next_steps = build_diagnosis_next_steps(
            deployment.as_ref(),
            &failure_signals,
            &diagnosed_containers,
            !mem_resp.hits.is_empty(),
        );

        let diagnosed_dep = deployment.map(|d| DiagnosedDeployment {
            id: d.id,
            slug: d.slug,
            environment_id: d.environment_id,
            state: d.state,
            branch_ref: d.branch_ref,
            commit_sha: d.commit_sha,
            cancelled_reason: d.cancelled_reason.as_deref().map(|r| redactor.redact(r)),
            created_at: d.created_at,
            started_at: d.started_at,
            finished_at: d.finished_at,
            ready_at: d.ready_at,
        });

        Ok(ProjectDiagnosisReport {
            project_id: project.id,
            project_name: project.name,
            project_slug: project.slug,
            environment_id: target_env.map(|e| e.id),
            environment_name: target_env.map(|e| e.name.clone()),
            environment_host: target_env.map(|e| {
                if !e.host.trim().is_empty() {
                    e.host.clone()
                } else {
                    e.subdomain.clone()
                }
            }),
            deployment: diagnosed_dep,
            failure_signals,
            jobs: diagnosed_jobs,
            jobs_truncated,
            containers: diagnosed_containers,
            containers_truncated,
            related_memories: mem_resp.hits,
            related_memories_degraded_to_keyword: mem_resp.degraded_to_keyword,
            suggested_next_steps,
        })
    }

    pub async fn verify_production(
        &self,
        input: VerifyProductionInput,
    ) -> Result<ProductionVerifyReport, OpsAdvisorError> {
        let health_path = validate_health_path(input.health_path.as_deref().unwrap_or("/"))?;
        let timeout_secs = input
            .timeout_secs
            .unwrap_or(DEFAULT_VERIFY_TIMEOUT_SECS)
            .clamp(1, MAX_VERIFY_TIMEOUT_SECS);
        if let Some(code) = input.expected_status {
            if !(100..=599).contains(&code) {
                return Err(OpsAdvisorError::Validation {
                    field: "expected_status",
                    reason: "expected_status must be an HTTP status code between 100 and 599"
                        .to_string(),
                });
            }
        }

        let project = self.load_project(input.project_id).await?;
        let (envs, _) = self.load_project_environments(project.id, None).await?;
        let env = select_environment(&envs, project.id, input.environment_id)?.ok_or(
            OpsAdvisorError::Validation {
                field: "environment_id",
                reason: format!("Project {} has no active environments to verify", project.id),
            },
        )?;

        let env_host = if !env.host.trim().is_empty() {
            env.host.clone()
        } else {
            env.subdomain.clone()
        };

        let redactor = self
            .build_project_redactor(project.id, Some(env.id))
            .await?;

        let mut checks = Vec::new();

        // 1. Deployment readiness (bound strictly to project_id + environment_id)
        let deployment = if let Some(dep_id) = env.current_deployment_id {
            deployments::Entity::find_by_id(dep_id)
                .filter(deployments::Column::ProjectId.eq(project.id))
                .filter(deployments::Column::EnvironmentId.eq(env.id))
                .one(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "verify_load_deployment",
                    source,
                })?
        } else {
            None
        };

        let dep_ready = deployment
            .as_ref()
            .is_some_and(|d| is_ready_state(&d.state));
        checks.push(VerifyCheck {
            name: "deployment_ready".to_string(),
            passed: dep_ready,
            detail: match &deployment {
                Some(d) => format!("Deployment #{} state is '{}'", d.id, d.state),
                None => "Environment has no current_deployment_id".to_string(),
            },
        });

        // 2. Containers actively running & healthy; 3. Recent job errors
        let mut container_host_port: Option<i32> = None;
        let mut containers_ok = false;
        let mut container_detail = "No active deployment containers found".to_string();
        let mut job_errors_ok = true;
        let mut job_errors_detail = "No failed deployment jobs".to_string();

        if let Some(dep) = &deployment {
            let mut containers = deployment_containers::Entity::find()
                .filter(deployment_containers::Column::DeploymentId.eq(dep.id))
                .filter(deployment_containers::Column::DeletedAt.is_null())
                .order_by_asc(deployment_containers::Column::Id)
                .limit(MAX_CONTAINERS_RETURNED + 1)
                .all(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "verify_load_containers",
                    source,
                })?;
            let containers_overflow = containers.len() as u64 > MAX_CONTAINERS_RETURNED;
            if containers_overflow {
                containers.truncate(MAX_CONTAINERS_RETURNED as usize);
            }

            if !containers.is_empty() {
                // Only fall back to control-plane loopback probing for local containers;
                // remote SSH containers expose ports on the remote host, never local 127.0.0.1.
                container_host_port = containers
                    .iter()
                    .filter(|c| c.ssh_server_id.is_none())
                    .find_map(|c| c.host_port.filter(|&p| p > 0));
                let bad: Vec<String> = containers
                    .iter()
                    .filter(|c| !is_container_running_and_healthy(c))
                    .map(|c| {
                        format!(
                            "{}(status={:?},health={},exit={:?},oom={:?},finished={})",
                            c.container_name,
                            c.status,
                            c.health_state,
                            c.exit_code,
                            c.oom_killed,
                            c.finished_at.is_some()
                        )
                    })
                    .collect();
                if containers_overflow {
                    container_detail = format!(
                        "Container count exceeds verification limit ({MAX_CONTAINERS_RETURNED}); refusing to certify all containers healthy"
                    );
                } else if bad.is_empty() {
                    containers_ok = true;
                    container_detail =
                        format!("{} active container(s) running and healthy", containers.len());
                } else {
                    container_detail =
                        format!("Stopped or unhealthy container(s): {}", bad.join(", "));
                }
            }

            let failed_jobs = deployment_jobs::Entity::find()
                .filter(deployment_jobs::Column::DeploymentId.eq(dep.id))
                .filter(deployment_jobs::Column::Status.eq(JobStatus::Failure))
                .limit(MAX_JOBS_RETURNED)
                .all(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "verify_load_failed_jobs",
                    source,
                })?;
            if !failed_jobs.is_empty() {
                job_errors_ok = false;
                let names: Vec<String> = failed_jobs.into_iter().map(|j| j.name).collect();
                job_errors_detail = format!("Failed deployment job(s): {}", names.join(", "));
            }
        }

        checks.push(VerifyCheck {
            name: "containers_healthy".to_string(),
            passed: containers_ok,
            detail: container_detail,
        });
        checks.push(VerifyCheck {
            name: "recent_job_errors".to_string(),
            passed: job_errors_ok,
            detail: job_errors_detail,
        });

        // 4. Routing configured
        let routing_ok = !env_host.trim().is_empty() && !env.sleeping;
        checks.push(VerifyCheck {
            name: "routing_configured".to_string(),
            passed: routing_ok,
            detail: if env.sleeping {
                format!("Environment '{}' is currently sleeping", env.name)
            } else if env_host.trim().is_empty() {
                "Environment has no host or subdomain configured".to_string()
            } else {
                format!("Routing host '{}' is active", env_host)
            },
        });

        // 5. SSRF-safe local HTTP probe (strict 2xx default; redirects and incomplete reads fail)
        let probe = self
            .run_controlled_http_probe(
                &env_host,
                container_host_port,
                &health_path,
                timeout_secs,
                &redactor,
            )
            .await;

        let http_passed = if probe.error.is_some() {
            false
        } else {
            match (probe.status_code, input.expected_status) {
                (Some(actual), Some(expected)) => actual == expected,
                (Some(actual), None) => (200..300).contains(&actual),
                (None, _) => false,
            }
        };
        let http_detail = match (&probe.status_code, &probe.error) {
            (_, Some(err)) => format!("Probe to {}{} failed: {err}", probe.target, probe.path),
            (Some(code), None) => format!(
                "HTTP {code} from {}{} in {}ms ({} bytes)",
                probe.target, probe.path, probe.latency_ms, probe.body_bytes_read
            ),
            (None, None) => "HTTP probe did not receive a response".to_string(),
        };
        checks.push(VerifyCheck {
            name: "http_probe".to_string(),
            passed: http_passed,
            detail: http_detail,
        });

        let passed = checks.iter().all(|c| c.passed);
        let suggested_next_steps = if passed {
            vec![
                "All production checks passed. Consider recording release notes or tuning decisions via webcasa_memory_record.".to_string(),
            ]
        } else {
            vec![
                format!(
                    "One or more verification checks failed. Call webcasa_project_diagnose(project_id={}, environment_id={}) to inspect build/container logs and recall related incidents.",
                    project.id, env.id
                ),
            ]
        };

        Ok(ProductionVerifyReport {
            project_id: project.id,
            project_name: project.name,
            environment_id: env.id,
            environment_name: env.name.clone(),
            environment_host: env_host,
            deployment_id: deployment.as_ref().map(|d| d.id),
            deployment_state: deployment.map(|d| d.state),
            passed,
            checks,
            http_probe: Some(probe),
            suggested_next_steps,
        })
    }

    pub async fn plan_deployment(
        &self,
        input: DeployPlanInput,
    ) -> Result<DeploymentPlanReport, OpsAdvisorError> {
        let project = self.load_project(input.project_id).await?;
        let (envs, environments_truncated) = self
            .load_project_environments(project.id, input.confined_environment_id)
            .await?;
        let selected_env = if let Some(env_id) = input.environment_id {
            select_environment(&envs, project.id, Some(env_id))?
        } else {
            envs.iter()
                .find(|e| !e.is_preview && e.slug.eq_ignore_ascii_case("production"))
                .or_else(|| envs.first())
        };
        let configured_ssh_server_id =
            webcasa_entities::deployment_config::DeploymentConfig::resolve_target_ssh_server_id(
                selected_env.and_then(|e| e.deployment_config.as_ref()),
                project.deployment_config.as_ref(),
            );

        // Bounded batched load of project_services + external_services (O(1) HashMap lookup).
        let mut links = project_services::Entity::find()
            .filter(project_services::Column::ProjectId.eq(project.id))
            .order_by_asc(project_services::Column::Id)
            .limit(MAX_SERVICES_RETURNED + 1)
            .all(self.db.as_ref())
            .await
            .map_err(|source| OpsAdvisorError::Database {
                operation: "plan_load_project_services",
                source,
            })?;
        let bound_services_truncated = links.len() as u64 > MAX_SERVICES_RETURNED;
        if bound_services_truncated {
            links.truncate(MAX_SERVICES_RETURNED as usize);
        }

        let service_ids: Vec<i32> = links.iter().map(|l| l.service_id).collect();
        let ext_services = if service_ids.is_empty() {
            Vec::new()
        } else {
            external_services::Entity::find()
                .filter(external_services::Column::Id.is_in(service_ids))
                .all(self.db.as_ref())
                .await
                .map_err(|source| OpsAdvisorError::Database {
                    operation: "plan_load_external_services",
                    source,
                })?
        };
        let ext_map: HashMap<i32, &external_services::Model> =
            ext_services.iter().map(|s| (s.id, s)).collect();

        let mut bound_services = Vec::new();
        let mut bound_types: HashSet<String> = HashSet::new();
        for link in &links {
            if let Some(svc) = ext_map.get(&link.service_id) {
                let norm_type = normalize_service_type(&svc.service_type);
                bound_types.insert(norm_type);
                bound_services.push(BoundServiceSummary {
                    id: svc.id,
                    name: svc.name.clone(),
                    service_type: svc.service_type.clone(),
                    status: svc.status.clone(),
                    health_status: svc.health_status.clone(),
                    provisioning_mode: link.database_provisioning_mode.clone(),
                });
            }
        }

        // Load ONLY env var key names (bounded + confined to environment if scoped) — NEVER values!
        let mut env_query = env_vars::Entity::find()
            .select_only()
            .column(env_vars::Column::Key)
            .filter(env_vars::Column::ProjectId.eq(project.id));
        if let Some(env_id) = input.confined_environment_id.or(input.environment_id) {
            env_query = env_query.filter(
                Condition::any()
                    .add(env_vars::Column::EnvironmentId.is_null())
                    .add(env_vars::Column::EnvironmentId.eq(env_id)),
            );
        }
        let mut env_var_keys_raw: Vec<String> = env_query
            .order_by_asc(env_vars::Column::Key)
            .limit(MAX_ENV_VAR_KEYS_RETURNED + 1)
            .into_tuple()
            .all(self.db.as_ref())
            .await
            .map_err(|source| OpsAdvisorError::Database {
                operation: "plan_load_env_var_keys",
                source,
            })?;
        let existing_env_var_keys_truncated =
            env_var_keys_raw.len() as u64 > MAX_ENV_VAR_KEYS_RETURNED;
        if existing_env_var_keys_truncated {
            env_var_keys_raw.truncate(MAX_ENV_VAR_KEYS_RETURNED as usize);
        }
        let existing_keys_set: BTreeSet<String> = env_var_keys_raw.into_iter().collect();

        // Diff requested required_services against already-bound services.
        let mut missing_services = Vec::new();
        let mut seen_req = HashSet::new();
        for raw in &input.required_services {
            let norm = normalize_service_type(raw);
            if norm.is_empty() || !seen_req.insert(norm.clone()) {
                continue;
            }
            if !is_supported_managed_service(&norm) {
                return Err(OpsAdvisorError::Validation {
                    field: "required_services",
                    reason: format!(
                        "Unsupported service type '{raw}'; supported managed services are postgres, mariadb, mysql, mongodb, redis, valkey"
                    ),
                });
            }
            if !bound_types.contains(&norm) {
                let suggested = suggested_env_keys_for_service(&norm);
                let already_present: Vec<String> = suggested
                    .iter()
                    .filter(|k| existing_keys_set.contains(*k))
                    .cloned()
                    .collect();
                missing_services.push(MissingServiceRecommendation {
                    service_type: norm,
                    suggested_env_vars: suggested,
                    env_vars_already_present: already_present,
                });
            }
        }

        let effective_ssh_server_id = if input.include_ssh_server_details {
            input.target_ssh_server_id.or(configured_ssh_server_id)
        } else {
            None
        };
        let configured_on_environment = effective_ssh_server_id.is_some()
            && effective_ssh_server_id == configured_ssh_server_id;

        let target_server_assessment = if let Some(server_id) = effective_ssh_server_id {
            match self.ssh_service.get_server(server_id).await {
                Ok(srv) => {
                    let mut blockers = Vec::new();
                    let mut warnings = Vec::new();
                    let fp_present = srv
                        .host_key_fingerprint
                        .as_deref()
                        .map(str::trim)
                        .is_some_and(|fp| !fp.is_empty());
                    let host_key_mismatch = srv.status == "host_key_mismatch";
                    let deployable = webcasa_ssh::is_host_key_deployable(
                        srv.host_key_fingerprint.as_deref(),
                        &srv.status,
                    );

                    if !fp_present {
                        blockers.push(
                            "SSH host key fingerprint is not pinned yet; complete two-phase host key verification before deploying.".to_string(),
                        );
                    }
                    if host_key_mismatch {
                        blockers.push(
                            "SSH server status is 'host_key_mismatch'; deployments and Pingora routing fail closed until the host key is re-verified.".to_string(),
                        );
                    }
                    if srv.status != "online" && !host_key_mismatch {
                        warnings.push(format!(
                            "SSH server status is '{}' (expected 'online'); run webcasa_ssh_inspect_server first.",
                            srv.status
                        ));
                    }
                    if let (Some(req_id), Some(cfg_id)) =
                        (input.target_ssh_server_id, configured_ssh_server_id)
                    {
                        if req_id != cfg_id {
                            warnings.push(format!(
                                "Requested target_ssh_server_id ({req_id}) differs from the environment/project configured SSH server ({cfg_id})."
                            ));
                        }
                    }

                    let (cpu_cores, mem_avail_mb, disk_avail_gb, docker_version) =
                        if let Some(insp) = &srv.inspection {
                            if insp.memory_available_bytes < LOW_FREE_RAM_BYTES {
                                warnings.push(format!(
                                    "Low available memory ({} MB < 512 MB); container builds or databases may OOM.",
                                    insp.memory_available_bytes / (1024 * 1024)
                                ));
                            }
                            if insp.disk_available_bytes < LOW_FREE_DISK_BYTES {
                                warnings.push(format!(
                                    "Low available disk ({:.1} GB < 5.0 GB); clean unused images before deploying.",
                                    insp.disk_available_bytes as f64 / (1024.0 * 1024.0 * 1024.0)
                                ));
                            }
                            if insp.docker_version.is_none() {
                                blockers.push(
                                    "Docker was not detected on this SSH server; install Docker before deploying.".to_string(),
                                );
                            }
                            (
                                Some(insp.cpu_cores),
                                Some(insp.memory_available_bytes / (1024 * 1024)),
                                Some(
                                    ((insp.disk_available_bytes as f64
                                        / (1024.0 * 1024.0 * 1024.0))
                                        * 10.0)
                                        .round()
                                        / 10.0,
                                ),
                                insp.docker_version.clone(),
                            )
                        } else {
                            warnings.push("No inspection snapshot recorded yet; call webcasa_ssh_inspect_server to collect live CPU/RAM/disk headroom.".to_string());
                            (None, None, None, None)
                        };

                    Some(TargetServerAssessment {
                        server_id: srv.id,
                        server_name: srv.name,
                        host: mask_host_for_llm(&srv.host),
                        port: srv.port,
                        status: srv.status,
                        configured_on_environment,
                        host_key_verified: srv.host_key_verified_at.is_some() && fp_present,
                        host_key_fingerprint_present: fp_present,
                        host_key_mismatch,
                        deployable: deployable && blockers.is_empty(),
                        cpu_cores,
                        memory_available_mb: mem_avail_mb,
                        disk_available_gb: disk_avail_gb,
                        docker_version,
                        blockers,
                        warnings,
                    })
                }
                Err(webcasa_ssh::SshServerError::NotFound { .. }) => Some(TargetServerAssessment {
                    server_id,
                    server_name: format!("missing-ssh-server-{server_id}"),
                    host: "[missing]".to_string(),
                    port: 0,
                    status: "missing".to_string(),
                    configured_on_environment,
                    host_key_verified: false,
                    host_key_fingerprint_present: false,
                    host_key_mismatch: false,
                    deployable: false,
                    cpu_cores: None,
                    memory_available_mb: None,
                    disk_available_gb: None,
                    docker_version: None,
                    blockers: vec![format!(
                        "Target SSH server {server_id} does not exist; update target_ssh_server_id in project/environment settings."
                    )],
                    warnings: Vec::new(),
                }),
                Err(err) => return Err(err.into()),
            }
        } else {
            None
        };

        let mut recommended_steps = Vec::new();
        for missing in &missing_services {
            recommended_steps.push(format!(
                "Provision and link managed '{}' service to project '{}' (expected env vars: {}).",
                missing.service_type,
                project.slug,
                missing.suggested_env_vars.join(", ")
            ));
        }
        if envs.is_empty() {
            recommended_steps.push(format!(
                "Create at least one environment for project '{}' before triggering a deployment.",
                project.slug
            ));
        }
        if let Some(assess) = &target_server_assessment {
            if !assess.blockers.is_empty() {
                recommended_steps.push(format!(
                    "Resolve {} blocking issue(s) on target SSH server '{}' before deploying.",
                    assess.blockers.len(),
                    assess.server_name
                ));
            }
            if !assess.warnings.is_empty() {
                recommended_steps.push(format!(
                    "Review {} warning(s) on target SSH server '{}' before deploying.",
                    assess.warnings.len(),
                    assess.server_name
                ));
            }
            recommended_steps.push(
                "For ad-hoc remote Docker/Compose actions on an SSH server, submit a proposal via webcasa_ssh_request_action — a human administrator must approve it in the Web.Casa console.".to_string(),
            );
        }
        recommended_steps.push(format!(
            "After deployment completes, call webcasa_verify_production(project_id={}) to validate routing, container health, and HTTP readiness.",
            project.id
        ));

        let env_summaries = envs
            .into_iter()
            .map(|e| {
                let host = if !e.host.trim().is_empty() {
                    e.host
                } else {
                    e.subdomain
                };
                PlanEnvironmentSummary {
                    id: e.id,
                    name: e.name,
                    slug: e.slug,
                    host,
                    branch: e.branch,
                    is_preview: e.is_preview,
                    sleeping: e.sleeping,
                    current_deployment_id: e.current_deployment_id,
                }
            })
            .collect();

        Ok(DeploymentPlanReport {
            project_id: project.id,
            project_name: project.name,
            project_slug: project.slug,
            main_branch: project.main_branch,
            environments: env_summaries,
            environments_truncated,
            bound_services,
            bound_services_truncated,
            missing_services,
            existing_env_var_keys: existing_keys_set.into_iter().collect(),
            existing_env_var_keys_truncated,
            target_server_assessment,
            recommended_steps,
        })
    }

    /// Build a fail-closed `SecretRedactor` seeded with all exact project/environment env-var
    /// values (plus their JSON-escaped forms for JSONL logs). Fails closed if env-var count
    /// exceeds the safe redaction bound or if any encrypted secret cannot be decrypted.
    async fn build_project_redactor(
        &self,
        project_id: i32,
        environment_id: Option<i32>,
    ) -> Result<SecretRedactor, OpsAdvisorError> {
        let mut query = env_vars::Entity::find()
            .filter(env_vars::Column::ProjectId.eq(project_id))
            .limit(MAX_REDACTION_ENV_VARS + 1);
        if let Some(env_id) = environment_id {
            query = query.filter(
                Condition::any()
                    .add(env_vars::Column::EnvironmentId.is_null())
                    .add(env_vars::Column::EnvironmentId.eq(env_id)),
            );
        }
        let rows = query
            .all(self.db.as_ref())
            .await
            .map_err(|source| OpsAdvisorError::Database {
                operation: "load_env_vars_for_redaction",
                source,
            })?;

        if rows.len() as u64 > MAX_REDACTION_ENV_VARS {
            return Err(OpsAdvisorError::Validation {
                field: "env_vars",
                reason: format!(
                    "Project {project_id} has more than {MAX_REDACTION_ENV_VARS} env vars; refusing to emit unredacted output"
                ),
            });
        }

        let mut secrets = Vec::with_capacity(rows.len() * 2);
        for row in rows {
            let raw = if row.is_encrypted {
                self.encryption.decrypt_string(&row.value).map_err(|e| {
                    OpsAdvisorError::Validation {
                        field: "env_vars",
                        reason: format!(
                            "Failed to decrypt env var '{}' for output redaction; failing closed: {e}",
                            row.key
                        ),
                    }
                })?
            } else {
                row.value
            };
            let trimmed = raw.trim();
            let min_len = if row.is_secret || row.is_encrypted {
                1
            } else {
                MIN_SECRET_REDACTION_LEN
            };
            if trimmed.len() >= min_len {
                secrets.push(trimmed.to_string());
                if let Ok(json_quoted) = serde_json::to_string(trimmed) {
                    let escaped = json_quoted.trim_matches('"');
                    if escaped != trimmed && escaped.len() >= min_len {
                        secrets.push(escaped.to_string());
                    }
                }
            }
        }
        Ok(SecretRedactor::new(secrets))
    }

    async fn load_project(&self, project_id: i32) -> Result<projects::Model, OpsAdvisorError> {
        projects::Entity::find_by_id(project_id)
            .filter(projects::Column::IsDeleted.eq(false))
            .one(self.db.as_ref())
            .await
            .map_err(|source| OpsAdvisorError::Database {
                operation: "load_project",
                source,
            })?
            .ok_or(OpsAdvisorError::ProjectNotFound { project_id })
    }

    async fn load_project_environments(
        &self,
        project_id: i32,
        confined_environment_id: Option<i32>,
    ) -> Result<(Vec<environments::Model>, bool), OpsAdvisorError> {
        let mut query = environments::Entity::find()
            .filter(environments::Column::ProjectId.eq(project_id))
            .filter(environments::Column::DeletedAt.is_null());
        if let Some(env_id) = confined_environment_id {
            query = query.filter(environments::Column::Id.eq(env_id));
        }
        let mut envs = query
            .order_by_asc(environments::Column::IsPreview)
            .order_by_asc(environments::Column::Id)
            .limit(MAX_ENVIRONMENTS_RETURNED + 1)
            .all(self.db.as_ref())
            .await
            .map_err(|source| OpsAdvisorError::Database {
                operation: "load_project_environments",
                source,
            })?;
        let truncated = envs.len() as u64 > MAX_ENVIRONMENTS_RETURNED;
        if truncated {
            envs.truncate(MAX_ENVIRONMENTS_RETURNED as usize);
        }
        Ok((envs, truncated))
    }

    async fn run_controlled_http_probe(
        &self,
        env_host: &str,
        container_host_port: Option<i32>,
        health_path: &str,
        timeout_secs: u64,
        redactor: &SecretRedactor,
    ) -> HttpProbeSummary {
        let proxy_attempt = self
            .probe_single_target(
                &self.local_proxy_base_url,
                (!env_host.trim().is_empty()).then_some(env_host),
                health_path,
                timeout_secs,
                redactor,
            )
            .await;

        // If the production proxy responded (even with a non-2xx status or an incomplete
        // mid-stream body error), NEVER mask that proxy failure behind a direct container probe.
        if proxy_attempt.status_code.is_some() {
            return proxy_attempt;
        }

        if let Some(port) = container_host_port {
            let direct_base = format!("http://127.0.0.1:{port}");
            let direct_attempt = self
                .probe_single_target(&direct_base, None, health_path, timeout_secs, redactor)
                .await;
            if direct_attempt.status_code.is_some() {
                return direct_attempt;
            }
        }

        proxy_attempt
    }

    async fn probe_single_target(
        &self,
        base_url: &str,
        host_header: Option<&str>,
        health_path: &str,
        timeout_secs: u64,
        redactor: &SecretRedactor,
    ) -> HttpProbeSummary {
        let client = match &self.http_client {
            Ok(c) => c,
            Err(init_err) => {
                return HttpProbeSummary {
                    target: base_url.to_string(),
                    host_header: host_header.map(str::to_string),
                    path: health_path.to_string(),
                    status_code: None,
                    latency_ms: 0,
                    body_bytes_read: 0,
                    body_truncated: false,
                    body_snippet: None,
                    error: Some(init_err.clone()),
                };
            }
        };

        let url = format!("{}{}", base_url.trim_end_matches('/'), health_path);
        let started = Instant::now();
        let mut req = client
            .get(&url)
            .timeout(Duration::from_secs(timeout_secs));
        if let Some(host) = host_header {
            req = req.header(reqwest::header::HOST, host);
        }

        match req.send().await {
            Ok(mut resp) => {
                let status = resp.status().as_u16();
                let mut buf: Vec<u8> = Vec::new();
                let mut truncated = false;
                let mut stream_err: Option<String> = None;
                loop {
                    match resp.chunk().await {
                        Ok(Some(chunk)) => {
                            let remaining = MAX_VERIFY_BODY_BYTES.saturating_sub(buf.len());
                            if remaining == 0 {
                                truncated = true;
                                break;
                            }
                            if chunk.len() > remaining {
                                buf.extend_from_slice(&chunk[..remaining]);
                                truncated = true;
                                break;
                            }
                            buf.extend_from_slice(&chunk);
                        }
                        Ok(None) => break,
                        Err(err) => {
                            stream_err = Some(format!(
                                "Incomplete HTTP response body read: {}",
                                redactor.redact(&err.to_string())
                            ));
                            break;
                        }
                    }
                }
                let text = String::from_utf8_lossy(&buf);
                let clean = redactor.redact(text.trim());
                let snippet = if clean.is_empty() {
                    None
                } else {
                    Some(truncate_chars(&clean, MAX_VERIFY_SNIPPET_CHARS))
                };
                HttpProbeSummary {
                    target: base_url.to_string(),
                    host_header: host_header.map(str::to_string),
                    path: health_path.to_string(),
                    status_code: Some(status),
                    latency_ms: started.elapsed().as_millis() as u64,
                    body_bytes_read: buf.len(),
                    body_truncated: truncated,
                    body_snippet: snippet,
                    error: stream_err,
                }
            }
            Err(err) => HttpProbeSummary {
                target: base_url.to_string(),
                host_header: host_header.map(str::to_string),
                path: health_path.to_string(),
                status_code: None,
                latency_ms: started.elapsed().as_millis() as u64,
                body_bytes_read: 0,
                body_truncated: false,
                body_snippet: None,
                error: Some(redactor.redact(&err.to_string())),
            },
        }
    }
}

/// Normalize a bind address such as `0.0.0.0:8080`, `[::]:8080`, or `http://127.0.0.1:8080`
/// into a safe loopback HTTP base URL (`http://127.0.0.1:<port>`).
pub fn normalize_local_proxy_base(addr: &str) -> String {
    let trimmed = addr.trim().trim_end_matches('/');
    if trimmed.starts_with("http://127.0.0.1:") || trimmed.starts_with("http://localhost:") {
        return trimmed.to_string();
    }
    let without_scheme = trimmed
        .strip_prefix("http://")
        .or_else(|| trimmed.strip_prefix("https://"))
        .unwrap_or(trimmed);
    let port = without_scheme
        .rsplit(':')
        .next()
        .and_then(|p| p.parse::<u16>().ok())
        .unwrap_or(8080);
    format!("http://127.0.0.1:{port}")
}

/// Strict validation of `health_path` to prevent URL host/authority injection or path traversal.
pub fn validate_health_path(path: &str) -> Result<String, OpsAdvisorError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Ok("/".to_string());
    }
    if trimmed.len() > MAX_HEALTH_PATH_LEN {
        return Err(OpsAdvisorError::Validation {
            field: "health_path",
            reason: format!("health_path exceeds maximum length of {MAX_HEALTH_PATH_LEN} bytes"),
        });
    }
    if !trimmed.starts_with('/') || trimmed.starts_with("//") {
        return Err(OpsAdvisorError::Validation {
            field: "health_path",
            reason: "health_path must start with a single '/' (relative path only; full URLs are forbidden)".to_string(),
        });
    }
    if trimmed.contains("..")
        || trimmed.contains('\\')
        || trimmed.bytes().any(|b| b < 0x20 || b == 0x7f)
    {
        return Err(OpsAdvisorError::Validation {
            field: "health_path",
            reason: "health_path contains disallowed traversal or control characters".to_string(),
        });
    }
    Ok(trimmed.to_string())
}

fn select_environment(
    envs: &[environments::Model],
    project_id: i32,
    requested_env_id: Option<i32>,
) -> Result<Option<&environments::Model>, OpsAdvisorError> {
    match requested_env_id {
        Some(env_id) => envs
            .iter()
            .find(|e| e.id == env_id)
            .map(Some)
            .ok_or(OpsAdvisorError::EnvironmentNotFound {
                project_id,
                environment_id: env_id,
            }),
        None => Ok(envs.first()),
    }
}

fn is_failure_state(state: &str) -> bool {
    matches!(
        state.to_ascii_lowercase().as_str(),
        "failed" | "error" | "crashed" | "cancelled" | "canceled"
    )
}

fn is_ready_state(state: &str) -> bool {
    matches!(
        state.to_ascii_lowercase().as_str(),
        "deployed" | "ready" | "running" | "success" | "completed"
    )
}

fn is_bad_health_state(health_state: &str) -> bool {
    matches!(
        health_state.trim().to_ascii_lowercase().as_str(),
        "unhealthy" | "failed" | "error" | "stopped" | "exited" | "dead"
    )
}

fn is_stopped_container_status(status: Option<&str>) -> bool {
    let Some(s) = status else {
        return false;
    };
    let lower = s.trim().to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "exited" | "stopped" | "dead" | "removing" | "created" | "paused" | "restarting"
    ) || lower.starts_with("exited")
}

fn is_container_running_and_healthy(c: &deployment_containers::Model) -> bool {
    if c.oom_killed == Some(true) || c.finished_at.is_some() {
        return false;
    }
    if c.exit_code.is_some_and(|code| code != 0) {
        return false;
    }
    if is_bad_health_state(&c.health_state) || is_stopped_container_status(c.status.as_deref()) {
        return false;
    }
    let health_lower = c.health_state.trim().to_ascii_lowercase();
    if health_lower == "healthy" {
        return true;
    }
    // Reject `starting` / `unknown` health states; only accept a container without a configured
    // healthcheck (`""` or `"none"`) when its runtime status is explicitly running.
    let no_healthcheck = health_lower.is_empty() || health_lower == "none";
    let status_running = c.status.as_deref().is_some_and(|s| {
        s.trim().eq_ignore_ascii_case("running")
            || s.trim().to_ascii_lowercase().starts_with("up")
    });
    no_healthcheck && status_running
}

fn normalize_service_type(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "pg" | "postgresql" | "postgres" => "postgres".to_string(),
        "mariadb" => "mariadb".to_string(),
        "mysql" => "mysql".to_string(),
        "wodenbase" => "wodenbase".to_string(),
        "mongo" | "mongodb" => "mongodb".to_string(),
        "redis" => "redis".to_string(),
        "valkey" => "valkey".to_string(),
        other => other.to_string(),
    }
}

fn is_supported_managed_service(norm: &str) -> bool {
    matches!(
        norm,
        "postgres" | "mariadb" | "mysql" | "wodenbase" | "mongodb" | "redis" | "valkey"
    )
}

fn suggested_env_keys_for_service(norm: &str) -> Vec<String> {
    match norm {
        "postgres" => vec![
            "DATABASE_URL".to_string(),
            "POSTGRES_HOST".to_string(),
            "POSTGRES_PORT".to_string(),
        ],
        "mariadb" | "mysql" => vec![
            "DATABASE_URL".to_string(),
            "MYSQL_HOST".to_string(),
            "MYSQL_PORT".to_string(),
        ],
        "wodenbase" => vec![
            "DATABASE_URL".to_string(),
            "WODENBASE_URL".to_string(),
            "WODENBASE_HOST".to_string(),
            "WODENBASE_PORT".to_string(),
        ],
        "mongodb" => vec!["MONGODB_URI".to_string(), "MONGO_URL".to_string()],
        "redis" | "valkey" => vec!["REDIS_URL".to_string(), "REDIS_HOST".to_string()],
        _ => Vec::new(),
    }
}

fn build_safe_memory_query(terms: &[String]) -> String {
    if terms.len() <= 1 {
        let base = terms.first().map(String::as_str).unwrap_or("deployment");
        return format!("{base} deployment health");
    }
    terms
        .iter()
        .take(5)
        .map(|t| truncate_chars(t, 80))
        .collect::<Vec<_>>()
        .join(" ")
}

fn build_diagnosis_next_steps(
    deployment: Option<&deployments::Model>,
    signals: &[String],
    containers: &[DiagnosedContainer],
    has_memories: bool,
) -> Vec<String> {
    let mut steps = Vec::new();
    if containers.iter().any(|c| c.oom_killed == Some(true)) {
        steps.push("Container was OOMKilled: increase environment memory_limit_mb and redeploy.".to_string());
    }
    if signals.iter().any(|s| s.starts_with("job '")) {
        steps.push("Inspect the failed deployment job log_tail above to fix build/start errors before redeploying.".to_string());
    }
    if containers
        .iter()
        .any(|c| is_bad_health_state(&c.health_state))
    {
        steps.push("Container failed health checks: verify container_port, readiness path, and required env vars.".to_string());
    }
    if has_memories {
        steps.push("Review related_memories from AI Ops Memory for prior fixes to similar incidents.".to_string());
    }
    if signals.is_empty() && deployment.is_some() {
        steps.push("No failure signals detected in stored deployment/container metadata. Run webcasa_verify_production to probe live HTTP readiness.".to_string());
    }
    if steps.is_empty() {
        steps.push("Record the root cause and resolution via webcasa_memory_record once resolved so future diagnoses recall it.".to_string());
    }
    steps
}

fn truncate_utf8_bytes(s: &str, max_bytes: usize) -> (String, bool) {
    if s.len() <= max_bytes {
        return (s.to_string(), false);
    }
    let mut end = max_bytes;
    while end > 0 && !s.is_char_boundary(end) {
        end -= 1;
    }
    (s[..end].to_string(), true)
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    let mut out = String::new();
    for (idx, ch) in s.chars().enumerate() {
        if idx >= max_chars {
            out.push_str("...");
            break;
        }
        out.push(ch);
    }
    out
}

/// Mask an internal IP or hostname before returning it to LLM tool outputs.
fn mask_host_for_llm(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Ok(ip) = trimmed.parse::<std::net::IpAddr>() {
        return match ip {
            std::net::IpAddr::V4(v4) => {
                let o = v4.octets();
                format!("{}.***.***.{}", o[0], o[3])
            }
            std::net::IpAddr::V6(v6) => {
                let seg = v6.segments();
                format!("{:x}:***:{:x}", seg[0], seg[7])
            }
        };
    }
    if let Some((_, tld)) = trimmed.rsplit_once('.') {
        let prefix: String = trimmed.chars().take(2).collect();
        format!("{prefix}***.{tld}")
    } else if trimmed.len() > 2 {
        let prefix: String = trimmed.chars().take(2).collect();
        format!("{prefix}***")
    } else {
        "***".to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{routing::get, Router};
    use sea_orm::{ActiveModelTrait, ActiveValue::Set};
    use sea_orm_migration::MigratorTrait;
    use webcasa_entities::preset::Preset;
    use webcasa_migrations::Migrator;
    use tokio::io::AsyncWriteExt;
    use tokio::net::TcpListener;

    use crate::memory::RecordMemoryInput;

    async fn setup_test_advisor(
        proxy_base: &str,
    ) -> (
        tempfile::TempDir,
        Arc<DatabaseConnection>,
        Arc<EncryptionService>,
        Arc<LogService>,
        Arc<OpsMemoryService>,
        Arc<SshServerService>,
        OpsAdvisorService,
    ) {
        let tmp = tempfile::tempdir().expect("tempdir");
        let url = webcasa_database::default_database_url(tmp.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("open turso test db"),
        );
        Migrator::up(db.as_ref(), None).await.expect("migrate up");

        let enc = Arc::new(EncryptionService::new(&"ab".repeat(32)).expect("encryption key"));
        let log_service = Arc::new(LogService::new(tmp.path().join("logs")));
        let memory_service = Arc::new(OpsMemoryService::new(db.clone(), enc.clone()));
        let ssh_service = Arc::new(SshServerService::new(db.clone(), enc.clone()));
        let advisor = OpsAdvisorService::new(
            db.clone(),
            enc.clone(),
            log_service.clone(),
            memory_service.clone(),
            ssh_service.clone(),
            proxy_base,
        );
        (tmp, db, enc, log_service, memory_service, ssh_service, advisor)
    }

    async fn seed_project_env_dep(
        db: &DatabaseConnection,
        slug: &str,
        dep_state: &str,
    ) -> (i32, i32, i32) {
        let now = Utc::now();
        let proj = projects::ActiveModel {
            name: Set(format!("Project {slug}")),
            repo_name: Set(slug.to_string()),
            repo_owner: Set("web-casa".to_string()),
            directory: Set(".".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(Preset::Dockerfile),
            created_at: Set(now),
            updated_at: Set(now),
            slug: Set(slug.to_string()),
            is_deleted: Set(false),
            is_public_repo: Set(true),
            attack_mode: Set(false),
            shield_mode: Set("off".to_string()),
            ai_write_actions_enabled: Set(false),
            error_source_context_enabled: Set(false),
            pull_only_root_directory: Set(false),
            ..Default::default()
        }
        .insert(db)
        .await
        .expect("insert project");

        let env = environments::ActiveModel {
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set(format!("{slug}-prod")),
            host: Set(format!("{slug}.example.local")),
            upstreams: Set(Default::default()),
            created_at: Set(now),
            updated_at: Set(now),
            project_id: Set(proj.id),
            branch: Set(Some("main".to_string())),
            is_preview: Set(false),
            protected: Set(false),
            sleeping: Set(false),
            shield_exempt_paths: Set(Default::default()),
            egress_recording: Set(false),
            ..Default::default()
        }
        .insert(db)
        .await
        .expect("insert environment");

        let dep = deployments::ActiveModel {
            project_id: Set(proj.id),
            environment_id: Set(env.id),
            slug: Set(format!("{slug}-dep-1")),
            state: Set(dep_state.to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            branch_ref: Set(Some("main".to_string())),
            commit_sha: Set(Some("deadbeef".to_string())),
            ..Default::default()
        }
        .insert(db)
        .await
        .expect("insert deployment");

        let mut env_active: environments::ActiveModel = env.into();
        env_active.current_deployment_id = Set(Some(dep.id));
        let env = env_active.update(db).await.expect("link current deployment");

        (proj.id, env.id, dep.id)
    }

    #[test]
    fn health_path_validation_blocks_ssrf_and_traversal() {
        assert_eq!(validate_health_path("/").expect("root"), "/");
        assert_eq!(
            validate_health_path("/healthz?ready=1").expect("healthz"),
            "/healthz?ready=1"
        );
        assert!(validate_health_path("http://169.254.169.254/latest").is_err());
        assert!(validate_health_path("//evil.example/health").is_err());
        assert!(validate_health_path("/../etc/passwd").is_err());
        assert!(validate_health_path("/health\r\nHost: evil").is_err());
        assert!(validate_health_path(&format!("/{}", "a".repeat(300))).is_err());
    }

    #[test]
    fn local_proxy_base_normalizes_bind_addresses() {
        assert_eq!(
            normalize_local_proxy_base("0.0.0.0:8080"),
            "http://127.0.0.1:8080"
        );
        assert_eq!(
            normalize_local_proxy_base("[::]:9090"),
            "http://127.0.0.1:9090"
        );
        assert_eq!(
            normalize_local_proxy_base("http://127.0.0.1:18080/"),
            "http://127.0.0.1:18080"
        );
    }

    #[tokio::test]
    async fn diagnose_project_redacts_arbitrary_env_values_and_checks_env_dep_match() {
        let (_tmp, db, enc, log_service, memory_service, _ssh, advisor) =
            setup_test_advisor("http://127.0.0.1:1").await;
        let (proj_id, env_id, dep_id) =
            seed_project_env_dep(db.as_ref(), "diag-app", "failed").await;
        let (other_proj_id, _, other_dep_id) =
            seed_project_env_dep(db.as_ref(), "other-app", "deployed").await;
        assert_ne!(proj_id, other_proj_id);

        // Add a second environment on the SAME project to test environment/deployment mismatch.
        let now = Utc::now();
        let staging_env = environments::ActiveModel {
            name: Set("staging".to_string()),
            slug: Set("staging".to_string()),
            subdomain: Set("diag-app-staging".to_string()),
            host: Set("diag-app-staging.example.local".to_string()),
            upstreams: Set(Default::default()),
            created_at: Set(now),
            updated_at: Set(now),
            project_id: Set(proj_id),
            branch: Set(Some("staging".to_string())),
            is_preview: Set(true),
            protected: Set(false),
            sleeping: Set(false),
            shield_exempt_paths: Set(Default::default()),
            egress_recording: Set(false),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert staging env");

        // Store both plaintext and AES-encrypted arbitrary opaque env values.
        let opaque_plain = "opaque-plain-val-x9k2m7";
        let opaque_enc = "opaque-enc-secret-q4z8w1";
        env_vars::ActiveModel {
            project_id: Set(proj_id),
            environment_id: Set(Some(env_id)),
            key: Set("CUSTOM_CONFIG".to_string()),
            value: Set(opaque_plain.to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            include_in_preview: Set(false),
            is_encrypted: Set(false),
            is_secret: Set(false),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert plain env");

        let encrypted_val = enc.encrypt_string(opaque_enc).expect("encrypt env");
        env_vars::ActiveModel {
            project_id: Set(proj_id),
            environment_id: Set(Some(env_id)),
            key: Set("DB_PASS".to_string()),
            value: Set(encrypted_val),
            created_at: Set(now),
            updated_at: Set(now),
            include_in_preview: Set(false),
            is_encrypted: Set(true),
            is_secret: Set(true),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert enc env");

        // Leak both opaque env values + a Bearer token into job log, error_message, and container exit_reason.
        let log_id = "diag-job-1.log";
        log_service
            .log_error(
                log_id,
                &format!("Boot failed using {opaque_plain} and {opaque_enc} and Bearer sk-live-1234567890"),
            )
            .await
            .expect("write log");

        deployment_jobs::ActiveModel {
            deployment_id: Set(dep_id),
            job_id: Set("deploy_container".to_string()),
            job_type: Set("DeployContainerJob".to_string()),
            name: Set("Deploy Container".to_string()),
            status: Set(JobStatus::Failure),
            created_at: Set(now),
            updated_at: Set(now),
            log_id: Set(log_id.to_string()),
            error_message: Set(Some(format!("connection failed for {opaque_enc}"))),
            execution_order: Set(Some(1)),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert job");

        deployment_containers::ActiveModel {
            deployment_id: Set(dep_id),
            container_id: Set("cid-diag-1".to_string()),
            container_name: Set("diag-app-web".to_string()),
            status: Set(Some("exited".to_string())),
            health_state: Set("unhealthy".to_string()),
            exit_code: Set(Some(137)),
            exit_reason: Set(Some(format!("fatal config {opaque_plain}"))),
            oom_killed: Set(Some(true)),
            created_at: Set(now),
            deployed_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert container");

        memory_service
            .record_memory(
                RecordMemoryInput {
                    project_id: Some(proj_id),
                    category: "incident".to_string(),
                    title: "diag-app OOMKilled fix".to_string(),
                    content: "Raise container memory limit to 512MB when diag-app OOMKills"
                        .to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("record memory");

        let report = advisor
            .diagnose_project(
                DiagnoseProjectInput {
                    project_id: proj_id,
                    environment_id: Some(env_id),
                    deployment_id: None,
                    log_tail_lines: Some(50),
                },
                &MemoryAccessScope::ProjectsOnly(vec![proj_id]),
            )
            .await
            .expect("diagnose project");

        assert_eq!(report.project_id, proj_id);
        assert!(report
            .failure_signals
            .iter()
            .any(|s| s.contains("OOMKilled")));
        let serialized = serde_json::to_string(&report).expect("serialize report");
        assert!(!serialized.contains(opaque_plain), "plaintext env value leaked");
        assert!(!serialized.contains(opaque_enc), "encrypted env value leaked");
        assert!(!serialized.contains("sk-live-1234567890"), "bearer leaked");
        assert!(report
            .related_memories
            .iter()
            .any(|m| m.memory.title.contains("OOMKilled")));

        // Mismatched (environment_id, deployment_id) within the same project MUST be rejected.
        let mismatch = advisor
            .diagnose_project(
                DiagnoseProjectInput {
                    project_id: proj_id,
                    environment_id: Some(staging_env.id),
                    deployment_id: Some(dep_id),
                    log_tail_lines: None,
                },
                &MemoryAccessScope::ProjectsOnly(vec![proj_id]),
            )
            .await
            .expect_err("mismatched env/deployment must fail");
        assert!(matches!(mismatch, OpsAdvisorError::Validation { .. }));

        // Cross-project deployment_id MUST be rejected as DeploymentNotFound (no IDOR).
        let idor_err = advisor
            .diagnose_project(
                DiagnoseProjectInput {
                    project_id: proj_id,
                    environment_id: None,
                    deployment_id: Some(other_dep_id),
                    log_tail_lines: None,
                },
                &MemoryAccessScope::ProjectsOnly(vec![proj_id]),
            )
            .await
            .expect_err("cross-project deployment must fail");
        assert!(matches!(idor_err, OpsAdvisorError::DeploymentNotFound { .. }));
    }

    #[tokio::test]
    async fn verify_production_rejects_redirects_stopped_containers_and_incomplete_reads() {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let addr = listener.local_addr().expect("addr");

        let app = Router::new()
            .route("/health", get(|| async { "ok-healthy" }))
            .route(
                "/redir",
                get(|| async { axum::response::Redirect::temporary("http://169.254.169.254/") }),
            )
            .route(
                "/huge",
                get(|| async { "X".repeat(MAX_VERIFY_BODY_BYTES + 16_384) }),
            );

        let srv_handle = tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });

        let (_tmp, db, _enc, _log, _mem, _ssh, advisor) =
            setup_test_advisor(&format!("http://127.0.0.1:{}", addr.port())).await;
        let (proj_id, env_id, dep_id) =
            seed_project_env_dep(db.as_ref(), "verify-app", "completed").await;
        let now = Utc::now();
        let container = deployment_containers::ActiveModel {
            deployment_id: Set(dep_id),
            container_id: Set("cid-verify-1".to_string()),
            container_name: Set("verify-app-web".to_string()),
            status: Set(Some("running".to_string())),
            health_state: Set("healthy".to_string()),
            created_at: Set(now),
            deployed_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert container");

        // 1. Happy path 200 (default expects strict 2xx)
        let ok_report = advisor
            .verify_production(VerifyProductionInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                health_path: Some("/health".to_string()),
                expected_status: None,
                timeout_secs: Some(3),
            })
            .await
            .expect("verify ok");
        assert!(ok_report.passed, "expected pass: {:?}", ok_report.checks);

        // 2. Redirect (307) MUST fail under default strict 2xx check (never followed!)
        let redir_report = advisor
            .verify_production(VerifyProductionInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                health_path: Some("/redir".to_string()),
                expected_status: None,
                timeout_secs: Some(3),
            })
            .await
            .expect("verify redir");
        assert!(!redir_report.passed);
        assert_eq!(
            redir_report.http_probe.as_ref().and_then(|p| p.status_code),
            Some(307)
        );

        // 3. Oversized body MUST be capped at MAX_VERIFY_BODY_BYTES
        let huge_report = advisor
            .verify_production(VerifyProductionInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                health_path: Some("/huge".to_string()),
                expected_status: Some(200),
                timeout_secs: Some(3),
            })
            .await
            .expect("verify huge");
        let probe = huge_report.http_probe.expect("probe");
        assert!(probe.body_truncated);
        assert_eq!(probe.body_bytes_read, MAX_VERIFY_BODY_BYTES);

        // 4. Stopped container with exit_code=0 MUST fail containers_healthy
        let mut c_active: deployment_containers::ActiveModel = container.into();
        c_active.status = Set(Some("exited".to_string()));
        c_active.exit_code = Set(Some(0));
        c_active.finished_at = Set(Some(Utc::now()));
        c_active.update(db.as_ref()).await.expect("mark stopped");

        let stopped_report = advisor
            .verify_production(VerifyProductionInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                health_path: Some("/health".to_string()),
                expected_status: Some(200),
                timeout_secs: Some(3),
            })
            .await
            .expect("verify stopped");
        assert!(!stopped_report.passed);
        assert!(stopped_report
            .checks
            .iter()
            .any(|c| c.name == "containers_healthy" && !c.passed));

        srv_handle.abort();

        // 5. Truncated/errored TCP stream after HTTP 200 header MUST fail http_probe
        let broken_listener = TcpListener::bind("127.0.0.1:0").await.expect("bind broken");
        let broken_port = broken_listener.local_addr().expect("addr").port();
        let broken_srv = tokio::spawn(async move {
            if let Ok((mut sock, _)) = broken_listener.accept().await {
                let _ = sock
                    .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 5000\r\n\r\npartial")
                    .await;
                let _ = sock.shutdown().await;
            }
        });
        let (_t2, db2, _e2, _l2, _m2, _s2, broken_advisor) =
            setup_test_advisor(&format!("http://127.0.0.1:{broken_port}")).await;
        let (p2, e2, d2) = seed_project_env_dep(db2.as_ref(), "broken-app", "deployed").await;
        deployment_containers::ActiveModel {
            deployment_id: Set(d2),
            container_id: Set("cid-broken-1".to_string()),
            container_name: Set("broken-web".to_string()),
            status: Set(Some("running".to_string())),
            health_state: Set("healthy".to_string()),
            created_at: Set(now),
            deployed_at: Set(now),
            ..Default::default()
        }
        .insert(db2.as_ref())
        .await
        .expect("insert");

        let broken_report = broken_advisor
            .verify_production(VerifyProductionInput {
                project_id: p2,
                environment_id: Some(e2),
                health_path: Some("/".to_string()),
                expected_status: None,
                timeout_secs: Some(3),
            })
            .await
            .expect("verify broken");
        assert!(!broken_report.passed);
        assert!(broken_report
            .http_probe
            .as_ref()
            .and_then(|p| p.error.as_ref())
            .is_some());
        broken_srv.abort();
    }

    #[tokio::test]
    async fn plan_deployment_diffs_services_and_never_exposes_env_values() {
        let (_tmp, db, _enc, _log, _mem, _ssh, advisor) =
            setup_test_advisor("http://127.0.0.1:8080").await;
        let (proj_id, env_id, _dep_id) =
            seed_project_env_dep(db.as_ref(), "plan-app", "deployed").await;
        let now = Utc::now();

        let pg = external_services::ActiveModel {
            name: Set("plan-pg".to_string()),
            service_type: Set("postgres".to_string()),
            status: Set("running".to_string()),
            topology: Set("standalone".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            metrics_enabled: Set(false),
            default_backup_provisioned: Set(false),
            log_ingest_lines_per_sec: Set(Some(0)),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert external_service");

        project_services::ActiveModel {
            project_id: Set(proj_id),
            service_id: Set(pg.id),
            database_provisioning_mode: Set("shared".to_string()),
            env_aliases: Set(serde_json::json!({})),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("link project_service");

        env_vars::ActiveModel {
            project_id: Set(proj_id),
            environment_id: Set(Some(env_id)),
            key: Set("API_SECRET_KEY".to_string()),
            value: Set("super-secret-do-not-leak-value-999".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            include_in_preview: Set(false),
            is_encrypted: Set(false),
            is_secret: Set(true),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert env var");

        let plan = advisor
            .plan_deployment(DeployPlanInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                confined_environment_id: Some(env_id),
                target_ssh_server_id: None,
                include_ssh_server_details: true,
                required_services: vec!["postgres".to_string(), "redis".to_string()],
            })
            .await
            .expect("plan deployment");

        assert_eq!(plan.bound_services.len(), 1);
        assert_eq!(plan.bound_services[0].service_type, "postgres");
        assert_eq!(plan.missing_services.len(), 1);
        assert_eq!(plan.missing_services[0].service_type, "redis");
        assert!(plan.existing_env_var_keys.contains(&"API_SECRET_KEY".to_string()));
        let serialized = serde_json::to_string(&plan).expect("serialize plan");
        assert!(!serialized.contains("super-secret-do-not-leak-value-999"));
    }

    #[tokio::test]
    async fn deploy_plan_converts_missing_configured_ssh_server_to_blocker_and_masks_host() {
        use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
        let (_dir, db, _enc, _log, _mem, _ssh, advisor) =
            setup_test_advisor("http://127.0.0.1:18080").await;
        let (proj_id, env_id, _) = seed_project_env_dep(&db, "ssh-plan-app", "completed").await;

        // Point environment at a non-existent SSH server -> must return a blocker, not an error.
        let cfg = serde_json::to_string(&webcasa_entities::deployment_config::DeploymentConfig {
            target_ssh_server_id: Some(999),
            ..Default::default()
        })
        .unwrap();
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE environments SET deployment_config = ?1 WHERE id = ?2",
            [cfg.into(), env_id.into()],
        ))
        .await
        .expect("set env ssh target");

        let plan = advisor
            .plan_deployment(DeployPlanInput {
                project_id: proj_id,
                environment_id: Some(env_id),
                confined_environment_id: Some(env_id),
                target_ssh_server_id: None,
                required_services: vec![],
                include_ssh_server_details: true,
            })
            .await
            .expect("missing SSH target should return structured blocker");
        let assess = plan
            .target_server_assessment
            .expect("configured SSH target must be assessed");
        assert_eq!(assess.server_id, 999);
        assert!(assess.configured_on_environment);
        assert!(!assess.deployable);
        assert!(!assess.blockers.is_empty());

        assert_eq!(mask_host_for_llm("10.0.1.25"), "10.***.***.25");
        assert_eq!(mask_host_for_llm("edge-01.internal.corp"), "ed***.corp");
    }
}
