// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Phase 2 AI Minimalist Deployment:
//! 1. Zero-clone Intent-to-Deploy planning (`POST /api/deployments/plan`) over
//!    public GitHub/GitLab HTTPS APIs (with strict DNS + IP-pinning SSRF guard,
//!    no redirects, 3s timeout, 512 KiB cap) or pasted Docker Compose YAML
//!    (<= 256 KiB).
//! 2. Best-effort double-redacted project diagnostic bundle
//!    (`GET /api/projects/{project_id}/diagnostic-bundle`) built on top of
//!    [`crate::advisor::OpsAdvisorService::diagnose_project`].

use std::collections::BTreeSet;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use futures_util::StreamExt;
use sea_orm::{DatabaseConnection, EntityTrait};
use serde::{Deserialize, Serialize};
use url::Url;
use utoipa::{OpenApi, ToSchema};
use webcasa_auth::{deny_deployment_token, permission_guard, RequireAuth};
use webcasa_core::{
    error_builder::ErrorBuilder, problemdetails::Problem, url_validation::validate_outbound_ip,
    ProjectAccessChecker,
};
use webcasa_entities::external_services;
use webcasa_ssh::policy::SecretRedactor;

use crate::advisor::{DiagnoseProjectInput, OpsAdvisorService};
use crate::scope::authorize_project_read;

/// Maximum accepted Docker Compose YAML payload size (256 KiB).
pub const MAX_COMPOSE_YAML_BYTES: usize = 256 * 1024;
/// Maximum HTTP response size fetched from public GitHub/GitLab APIs (512 KiB).
pub const MAX_REMOTE_API_BYTES: usize = 512 * 1024;
/// Hard timeout for zero-clone remote repository metadata fetches (3 seconds).
pub const REMOTE_FETCH_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Clone)]
pub struct DeployIntentState {
    pub db: Arc<DatabaseConnection>,
    pub advisor_service: Arc<OpsAdvisorService>,
    pub project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct DiagnosticBundleQuery {
    pub environment_id: Option<i32>,
    pub deployment_id: Option<i32>,
    pub log_tail_lines: Option<usize>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct DiagnosticBundleJobSummary {
    pub job_type: String,
    pub name: String,
    pub status: String,
    pub error_message: Option<String>,
    pub log_tail: Option<String>,
    pub log_truncated: bool,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct DiagnosticBundleContainerSummary {
    pub container_name: String,
    pub status: Option<String>,
    pub health_state: String,
    pub exit_code: Option<i32>,
    pub oom_killed: Option<bool>,
    pub error_message: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct ProjectDiagnosticBundleResponse {
    pub project_id: i32,
    pub project_name: String,
    pub project_slug: String,
    pub environment_name: Option<String>,
    pub deployment_state: Option<String>,
    pub deployment_slug: Option<String>,
    pub containers: Vec<DiagnosticBundleContainerSummary>,
    pub jobs: Vec<DiagnosticBundleJobSummary>,
    pub redaction_disclaimer: String,
    pub markdown_prompt: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct DeployIntentPlanRequest {
    /// Optional public GitHub or GitLab HTTPS repository URL (zero git clone).
    pub repo_url: Option<String>,
    /// Optional branch name for repository inspection.
    pub branch: Option<String>,
    /// Optional pasted docker-compose.yml content (<= 256 KiB).
    pub compose_yaml: Option<String>,
    /// Optional container image reference (e.g. `ghcr.io/org/app:latest`).
    pub docker_image: Option<String>,
    /// Optional project name override.
    pub project_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ExistingManagedServiceCandidate {
    pub id: i32,
    pub name: String,
    pub service_type: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct DeployIntentDatabaseRequirement {
    pub service_type: String,
    pub reason: String,
    pub existing_candidates: Vec<ExistingManagedServiceCandidate>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct DeployIntentPlanResponse {
    pub source_kind: String,
    pub suggested_name: String,
    pub detected_runtime: String,
    pub build_strategy: String,
    pub exposed_port: u16,
    pub required_databases: Vec<DeployIntentDatabaseRequirement>,
    pub suggested_env_keys: Vec<String>,
    pub summary: String,
    pub warnings: Vec<String>,
}

/// Best-effort double-layer redaction for diagnostic bundles.
///
/// Layer 1: `webcasa_ssh::policy::SecretRedactor` (standard key=value, Bearer,
/// DSN passwords, cloud keys).
/// Layer 2: PEM private key blocks, Cookie/Set-Cookie headers, JWTs (`eyJ...`),
/// and Web.Casa/provider token prefixes (`tk_`, `dt_`, `wc_`, `sk-`, `ghp_`, `glpat-`).
pub fn redact_diagnostic_text(input: &str) -> String {
    let mut out = SecretRedactor::new(std::iter::empty::<String>()).redact(input);

    // Strip PEM private key blocks completely.
    while let Some(start) = out.find("-----BEGIN ") {
        if let Some(rel_end) = out[start..].find("-----END ") {
            let end_marker = start + rel_end;
            let block_end = out[end_marker..]
                .find("-----")
                .map(|idx| end_marker + idx + 5)
                .and_then(|after_first| {
                    out[after_first..]
                        .find("-----")
                        .map(|idx2| after_first + idx2 + 5)
                })
                .unwrap_or(out.len());
            out.replace_range(start..block_end, "[REDACTED_PEM_KEY]");
        } else {
            out.replace_range(start.., "[REDACTED_PEM_KEY]");
            break;
        }
    }

    // Line-level redaction for Cookie / Set-Cookie headers.
    let mut lines = Vec::new();
    for line in out.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("cookie:") || lower.contains("set-cookie:") {
            if let Some(colon) = line.find(':') {
                lines.push(format!("{}: [REDACTED_COOKIE]", &line[..colon]));
                continue;
            }
        }
        lines.push(redact_tokens_in_line(line));
    }
    lines.join("\n")
}

fn redact_tokens_in_line(line: &str) -> String {
    let mut result = String::with_capacity(line.len());
    let mut i = 0;
    let bytes = line.as_bytes();
    while i < bytes.len() {
        let rest = &line[i..];
        let matched_prefix = [
            "eyJ",
            "tkp_",
            "tk_",
            "dt_",
            "si_",
            "wc_",
            "sk-",
            "ghp_",
            "gho_",
            "ghs_",
            "github_pat_",
            "glpat-",
        ]
            .iter()
            .find(|p| rest.starts_with(**p));
        if let Some(prefix) = matched_prefix {
            let mut end = i + prefix.len();
            while end < bytes.len() {
                let c = bytes[end] as char;
                if c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.') {
                    end += 1;
                } else {
                    break;
                }
            }
            let token_len = end - i;
            let is_jwt = *prefix == "eyJ" && line[i..end].matches('.').count() >= 2 && token_len >= 24;
            let is_prefixed_token = *prefix != "eyJ" && token_len >= 12;
            if is_jwt || is_prefixed_token {
                result.push_str("[REDACTED_TOKEN]");
                i = end;
                continue;
            }
        }
        let ch = rest.chars().next().unwrap_or(' ');
        result.push(ch);
        i += ch.len_utf8();
    }
    result
}

#[utoipa::path(
    get,
    path = "/projects/{project_id}/diagnostic-bundle",
    params(
        ("project_id" = i32, Path, description = "Project ID"),
        ("environment_id" = Option<i32>, Query, description = "Optional environment ID"),
        ("deployment_id" = Option<i32>, Query, description = "Optional deployment ID"),
        ("log_tail_lines" = Option<usize>, Query, description = "Log tail lines per job (default 80, max 200)")
    ),
    responses(
        (status = 200, description = "Best-effort redacted diagnostic bundle ready to review and share with an AI assistant", body = ProjectDiagnosticBundleResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Project not found"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Deployments",
    security(("bearer_auth" = []))
)]
pub async fn get_project_diagnostic_bundle(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DeployIntentState>>,
    Path(project_id): Path<i32>,
    Query(query): Query<DiagnosticBundleQuery>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    webcasa_auth::project_permission_guard!(
        auth,
        ProjectsRead,
        project_id,
        state.project_access_checker
    );
    webcasa_auth::project_permission_guard!(
        auth,
        DeploymentsRead,
        project_id,
        state.project_access_checker
    );

    let effective_environment_id = authorize_project_read(
        &auth,
        state.project_access_checker.as_ref(),
        project_id,
        query.environment_id,
        true,
    )
    .await
    .map_err(|e| {
        ErrorBuilder::new(StatusCode::FORBIDDEN)
            .type_("https://web.casa/probs/project-access-denied")
            .title("Project Access Denied")
            .detail(e.to_string())
            .build()
    })?;

    let report = state
        .advisor_service
        .diagnose_project(
            DiagnoseProjectInput {
                project_id,
                environment_id: effective_environment_id,
                deployment_id: query.deployment_id,
                log_tail_lines: query.log_tail_lines,
            },
            &crate::memory::MemoryAccessScope::ProjectsOnly(vec![project_id]),
        )
        .await
        .map_err(|e| {
            let status = if matches!(e, crate::error::OpsAdvisorError::ProjectNotFound { .. }) {
                StatusCode::NOT_FOUND
            } else {
                StatusCode::INTERNAL_SERVER_ERROR
            };
            ErrorBuilder::new(status)
                .type_("https://web.casa/probs/diagnostic-bundle-error")
                .title("Diagnostic Bundle Error")
                .detail(e.to_string())
                .build()
        })?;

    let containers: Vec<DiagnosticBundleContainerSummary> = report
        .containers
        .into_iter()
        .map(|c| DiagnosticBundleContainerSummary {
            container_name: redact_diagnostic_text(&c.container_name),
            status: c.status,
            health_state: c.health_state,
            exit_code: c.exit_code,
            oom_killed: c.oom_killed,
            error_message: c.error_message.as_deref().map(redact_diagnostic_text),
        })
        .collect();

    let jobs: Vec<DiagnosticBundleJobSummary> = report
        .jobs
        .into_iter()
        .map(|j| DiagnosticBundleJobSummary {
            job_type: j.job_type,
            name: j.name,
            status: j.status,
            error_message: j.error_message.as_deref().map(redact_diagnostic_text),
            log_tail: j.log_tail.as_deref().map(redact_diagnostic_text),
            log_truncated: j.log_truncated,
        })
        .collect();

    let deployment_state = report.deployment.as_ref().map(|d| d.state.clone());
    let deployment_slug = report.deployment.as_ref().map(|d| d.slug.clone());

    let mut md = String::new();
    md.push_str(&format!(
        "# Web.Casa Diagnostic Bundle: {} (#{})\n\n",
        report.project_name, report.project_id
    ));
    md.push_str(&format!(
        "- Environment: {}\n- Deployment: {} ({})\n\n",
        report.environment_name.as_deref().unwrap_or("default"),
        deployment_slug.as_deref().unwrap_or("none"),
        deployment_state.as_deref().unwrap_or("unknown")
    ));
    if !containers.is_empty() {
        md.push_str("## Containers\n");
        for c in &containers {
            md.push_str(&format!(
                "- `{}` status={} health={} exit_code={:?} oom={:?}\n",
                c.container_name,
                c.status.as_deref().unwrap_or("unknown"),
                c.health_state,
                c.exit_code,
                c.oom_killed
            ));
        }
        md.push('\n');
    }
    if !jobs.is_empty() {
        md.push_str("## Recent Deployment Jobs\n");
        for j in &jobs {
            md.push_str(&format!("### {} ({}) — {}\n", j.name, j.job_type, j.status));
            if let Some(err) = &j.error_message {
                md.push_str(&format!("Error: {err}\n"));
            }
            if let Some(tail) = &j.log_tail {
                md.push_str("```text\n");
                md.push_str(tail);
                md.push_str("\n```\n");
            }
        }
    }

    Ok(Json(ProjectDiagnosticBundleResponse {
        project_id: report.project_id,
        project_name: report.project_name,
        project_slug: report.project_slug,
        environment_name: report.environment_name,
        deployment_state,
        deployment_slug,
        containers,
        jobs,
        redaction_disclaimer: "Best-effort redaction applied (env secrets, PEM keys, cookies, JWTs, API tokens). Please inspect before sharing externally.".to_string(),
        markdown_prompt: md,
    }))
}

pub(crate) async fn compute_deploy_intent_plan(
    db: &DatabaseConnection,
    auth: &webcasa_auth::AuthContext,
    req: &DeployIntentPlanRequest,
) -> Result<DeployIntentPlanResponse, (&'static str, &'static str, String)> {
    // Only callers authorized for fleet-wide external service discovery may
    // receive existing managed-service candidates; scoped or non-admin callers
    // still get the full dependency plan without enumerating other tenants' DBs.
    let can_list_fleet_services = auth.api_key_scope().is_none()
        && auth.has_permission(&webcasa_auth::Permission::ExternalServicesRead)
        && (auth.is_admin() || auth.has_permission(&webcasa_auth::Permission::SystemRead));

    let existing_services: Vec<ExistingManagedServiceCandidate> = if can_list_fleet_services {
        external_services::Entity::find()
            .all(db)
            .await
            .unwrap_or_default()
            .into_iter()
            .map(|s| ExistingManagedServiceCandidate {
                id: s.id,
                name: s.name,
                service_type: s.service_type.to_lowercase(),
                status: s.status,
            })
            .collect()
    } else {
        Vec::new()
    };

    if let Some(yaml) = req.compose_yaml.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if yaml.len() > MAX_COMPOSE_YAML_BYTES {
            return Err((
                "https://web.casa/probs/compose-too-large",
                "Compose YAML Too Large",
                format!(
                    "compose_yaml exceeds maximum allowed size of {} bytes",
                    MAX_COMPOSE_YAML_BYTES
                ),
            ));
        }
        return Ok(plan_from_compose_yaml(
            yaml,
            req.project_name.as_deref(),
            &existing_services,
        ));
    }

    if let Some(repo_url) = req.repo_url.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let parsed = parse_public_git_repo_url(repo_url).map_err(|msg| {
            (
                "https://web.casa/probs/invalid-repo-url",
                "Unsupported Repository URL",
                msg,
            )
        })?;
        return Ok(plan_from_public_repo(
            &parsed,
            req.branch.as_deref(),
            req.project_name.as_deref(),
            &existing_services,
        )
        .await);
    }

    if let Some(image) = req.docker_image.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let suggested_name = req
            .project_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .unwrap_or_else(|| sanitize_project_name(image));
        return Ok(DeployIntentPlanResponse {
            source_kind: "docker_image".to_string(),
            suggested_name,
            detected_runtime: "Container Image".to_string(),
            build_strategy: format!("Pull & run `{image}` directly (zero build)"),
            exposed_port: 8080,
            required_databases: vec![],
            suggested_env_keys: vec![],
            summary: format!("Deploy prebuilt container image `{image}` on port 8080."),
            warnings: vec![],
        });
    }

    Err((
        "https://web.casa/probs/missing-plan-source",
        "Missing Deployment Source",
        "Provide one of repo_url, compose_yaml, or docker_image to generate a deployment plan."
            .to_string(),
    ))
}

#[utoipa::path(
    post,
    path = "/deployments/plan",
    request_body = DeployIntentPlanRequest,
    responses(
        (status = 200, description = "Read-only deployment intent plan generated without cloning or mutating state", body = DeployIntentPlanResponse),
        (status = 400, description = "Bad request: unsupported URL, oversized compose YAML, or missing input"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    tag = "Deployments",
    security(("bearer_auth" = []))
)]
pub async fn plan_deployment_intent(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DeployIntentState>>,
    Json(req): Json<DeployIntentPlanRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, ProjectsRead);

    compute_deploy_intent_plan(state.db.as_ref(), &auth, &req)
        .await
        .map(Json)
        .map_err(|(prob_type, title, detail)| {
            ErrorBuilder::new(StatusCode::BAD_REQUEST)
                .type_(prob_type)
                .title(title)
                .detail(detail)
                .build()
        })
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PublicGitRepo {
    pub provider: &'static str,
    pub host: &'static str,
    pub owner_path: String,
    pub repo_name: String,
}

pub(crate) fn parse_public_git_repo_url(raw: &str) -> Result<PublicGitRepo, String> {
    let url = Url::parse(raw).map_err(|e| format!("invalid URL: {e}"))?;
    if url.scheme() != "https" {
        return Err("only https:// public GitHub and GitLab repository URLs are supported".into());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("repository URL must not contain embedded credentials".into());
    }
    let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
    let (provider, canonical_host) = match host.as_str() {
        "github.com" => ("github", "api.github.com"),
        "gitlab.com" => ("gitlab", "gitlab.com"),
        _ => {
            return Err(
                "zero-clone planning supports public github.com and gitlab.com URLs only; \
                 use a connected Git provider for private/self-hosted repositories"
                    .into(),
            );
        }
    };
    let segments: Vec<&str> = url
        .path_segments()
        .map(|s| s.filter(|seg| !seg.is_empty()).collect())
        .unwrap_or_default();
    if segments.len() < 2 {
        return Err("repository URL must include owner and repository name".into());
    }
    let repo_name = segments[segments.len() - 1]
        .trim_end_matches(".git")
        .to_string();
    let owner_path = segments[..segments.len() - 1].join("/");
    if owner_path.is_empty() || repo_name.is_empty() {
        return Err("repository URL must include non-empty owner and repo name".into());
    }
    Ok(PublicGitRepo {
        provider,
        host: canonical_host,
        owner_path,
        repo_name,
    })
}

async fn fetch_public_api_json_bounded(host: &str, url: &str) -> Result<serde_json::Value, String> {
    let resolved: Vec<SocketAddr> = tokio::time::timeout(
        REMOTE_FETCH_TIMEOUT,
        tokio::net::lookup_host((host, 443)),
    )
    .await
    .map_err(|_| "DNS lookup timed out".to_string())?
    .map_err(|e| format!("DNS lookup failed: {e}"))?
    .collect();

    if resolved.is_empty() {
        return Err("DNS returned no addresses".to_string());
    }
    for addr in &resolved {
        validate_outbound_ip(addr.ip())
            .map_err(|e| format!("outbound IP rejected by SSRF guard: {e}"))?;
    }

    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(REMOTE_FETCH_TIMEOUT)
        .user_agent("webcasa-deploy-planner/2.0")
        .resolve_to_addrs(host, &resolved)
        .build()
        .map_err(|e| format!("HTTP client build failed: {e}"))?;

    let resp = client
        .get(url)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("remote metadata request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("remote API returned HTTP {}", resp.status().as_u16()));
    }

    let mut buf = Vec::new();
    let mut stream = resp.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| format!("stream read error: {e}"))?;
        if buf.len() + chunk.len() > MAX_REMOTE_API_BYTES {
            return Err("remote API response exceeded 512 KiB safety cap".to_string());
        }
        buf.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&buf).map_err(|e| format!("invalid JSON response: {e}"))
}

async fn plan_from_public_repo(
    repo: &PublicGitRepo,
    branch: Option<&str>,
    name_override: Option<&str>,
    existing_services: &[ExistingManagedServiceCandidate],
) -> DeployIntentPlanResponse {
    let suggested_name = name_override
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| sanitize_project_name(&repo.repo_name));

    let mut warnings = Vec::new();
    let mut file_names: BTreeSet<String> = BTreeSet::new();

    if repo.provider == "github" {
        let mut api_url = format!(
            "https://api.github.com/repos/{}/{}/contents",
            repo.owner_path, repo.repo_name
        );
        if let Some(b) = branch.map(str::trim).filter(|s| !s.is_empty()) {
            api_url.push_str(&format!("?ref={}", percent_encode_component(b)));
        }
        match fetch_public_api_json_bounded(repo.host, &api_url).await {
            Ok(serde_json::Value::Array(entries)) => {
                for entry in entries {
                    if let Some(name) = entry.get("name").and_then(|v| v.as_str()) {
                        file_names.insert(name.to_ascii_lowercase());
                    }
                }
            }
            Ok(_) => warnings.push("Unexpected GitHub contents response shape.".to_string()),
            Err(err) => warnings.push(format!(
                "Could not inspect repository files remotely ({err}); using safe defaults."
            )),
        }
    } else {
        let project_path =
            percent_encode_component(&format!("{}/{}", repo.owner_path, repo.repo_name));
        let mut api_url = format!(
            "https://gitlab.com/api/v4/projects/{project_path}/repository/tree?per_page=100"
        );
        if let Some(b) = branch.map(str::trim).filter(|s| !s.is_empty()) {
            api_url.push_str(&format!("&ref={}", percent_encode_component(b)));
        }
        match fetch_public_api_json_bounded(repo.host, &api_url).await {
            Ok(serde_json::Value::Array(entries)) => {
                for entry in entries {
                    if let Some(name) = entry.get("name").and_then(|v| v.as_str()) {
                        file_names.insert(name.to_ascii_lowercase());
                    }
                }
            }
            Ok(_) => warnings.push("Unexpected GitLab tree response shape.".to_string()),
            Err(err) => warnings.push(format!(
                "Could not inspect repository files remotely ({err}); using safe defaults."
            )),
        }
    }

    let (detected_runtime, build_strategy, exposed_port) = if file_names.contains("docker-compose.yml")
        || file_names.contains("docker-compose.yaml")
        || file_names.contains("compose.yml")
    {
        ("Docker Compose", "Compose Stack deployment", 8080)
    } else if file_names.contains("dockerfile") {
        ("Dockerfile", "Dockerfile build", 8080)
    } else if file_names.contains("next.config.ts")
        || file_names.contains("next.config.mjs")
        || file_names.contains("next.config.js")
    {
        ("Next.js", "Nixpacks / Node.js preset", 3000)
    } else if file_names.contains("package.json") {
        ("Node.js", "Nixpacks / Node.js preset", 3000)
    } else if file_names.contains("cargo.toml") {
        ("Rust", "Nixpacks / Rust preset", 8080)
    } else if file_names.contains("go.mod") {
        ("Go", "Nixpacks / Go preset", 8080)
    } else if file_names.contains("pyproject.toml") || file_names.contains("requirements.txt") {
        ("Python", "Nixpacks / Python preset", 8000)
    } else {
        ("Auto-detect", "Nixpacks auto-detection", 8080)
    };

    let mut suggested_env_keys = Vec::new();
    if file_names.contains(".env.example") || file_names.contains(".env.sample") {
        suggested_env_keys.push("Review .env.example keys before first deploy".to_string());
    }

    let required_databases = if file_names.contains("prisma") || file_names.contains("drizzle.config.ts") {
        vec![build_db_requirement(
            "postgres",
            "Detected ORM schema (Prisma / Drizzle)",
            existing_services,
        )]
    } else {
        vec![]
    };

    DeployIntentPlanResponse {
        source_kind: format!("public_{}_repo", repo.provider),
        suggested_name,
        detected_runtime: detected_runtime.to_string(),
        build_strategy: build_strategy.to_string(),
        exposed_port,
        required_databases,
        suggested_env_keys,
        summary: format!(
            "Deploy {}/{} using {} (port {}).",
            repo.owner_path, repo.repo_name, detected_runtime, exposed_port
        ),
        warnings,
    }
}

pub(crate) fn plan_from_compose_yaml(
    yaml: &str,
    name_override: Option<&str>,
    existing_services: &[ExistingManagedServiceCandidate],
) -> DeployIntentPlanResponse {
    let lower = yaml.to_ascii_lowercase();
    let mut dbs = Vec::new();
    let mut env_keys = BTreeSet::new();

    for (needle, svc_type, reason, env_key) in [
        ("postgres", "postgres", "Referenced PostgreSQL image/service in Compose YAML", "DATABASE_URL"),
        ("mariadb", "mariadb", "Referenced MariaDB image/service in Compose YAML", "DATABASE_URL"),
        ("mysql", "mysql", "Referenced MySQL image/service in Compose YAML", "DATABASE_URL"),
        ("wodenbase", "wodenbase", "Referenced WodenBase image/service in Compose YAML", "DATABASE_URL"),
        ("valkey", "valkey", "Referenced Valkey image/service in Compose YAML", "REDIS_URL"),
        ("redis", "redis", "Referenced Redis image/service in Compose YAML", "REDIS_URL"),
        ("mongo", "mongodb", "Referenced MongoDB image/service in Compose YAML", "MONGODB_URI"),
    ] {
        if lower.contains(needle) {
            dbs.push(build_db_requirement(svc_type, reason, existing_services));
            env_keys.insert(env_key.to_string());
        }
    }

    let exposed_port = extract_first_compose_port(yaml).unwrap_or(8080);
    let suggested_name = name_override
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| "compose-app".to_string());

    DeployIntentPlanResponse {
        source_kind: "compose_yaml".to_string(),
        suggested_name,
        detected_runtime: "Docker Compose".to_string(),
        build_strategy: "Compose Stack (zero-clone)".to_string(),
        exposed_port,
        required_databases: dbs,
        suggested_env_keys: env_keys.into_iter().collect(),
        summary: format!(
            "Deploy Docker Compose stack exposing port {} with {} detected database dependency(ies).",
            exposed_port,
            if lower.contains("postgres")
                || lower.contains("mysql")
                || lower.contains("mariadb")
                || lower.contains("wodenbase")
                || lower.contains("redis")
                || lower.contains("valkey")
                || lower.contains("mongo")
                || lower.contains("libsql")
            {
                "managed"
            } else {
                "0"
            }
        ),
        warnings: vec![],
    }
}

fn build_db_requirement(
    service_type: &str,
    reason: &str,
    existing_services: &[ExistingManagedServiceCandidate],
) -> DeployIntentDatabaseRequirement {
    let existing_candidates = existing_services
        .iter()
        .filter(|s| s.service_type == service_type)
        .cloned()
        .collect();
    DeployIntentDatabaseRequirement {
        service_type: service_type.to_string(),
        reason: reason.to_string(),
        existing_candidates,
    }
}

fn extract_first_compose_port(yaml: &str) -> Option<u16> {
    for line in yaml.lines() {
        let trimmed = line.trim().trim_start_matches('-').trim().trim_matches('"').trim_matches('\'');
        if let Some((_, right)) = trimmed.rsplit_once(':') {
            let port_part = right.split('/').next().unwrap_or(right);
            if let Ok(port) = port_part.parse::<u16>() {
                if port >= 80 {
                    return Some(port);
                }
            }
        }
    }
    None
}

fn percent_encode_component(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{:02X}", byte));
        }
    }
    out
}

fn sanitize_project_name(raw: &str) -> String {
    let tail = raw.rsplit('/').next().unwrap_or(raw);
    let base = tail.split(':').next().unwrap_or(tail);
    let cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "webcasa-app".to_string()
    } else {
        trimmed.to_string()
    }
}

#[derive(OpenApi)]
#[openapi(
    paths(get_project_diagnostic_bundle, plan_deployment_intent),
    components(schemas(
        DiagnosticBundleQuery,
        DiagnosticBundleJobSummary,
        DiagnosticBundleContainerSummary,
        ProjectDiagnosticBundleResponse,
        DeployIntentPlanRequest,
        ExistingManagedServiceCandidate,
        DeployIntentDatabaseRequirement,
        DeployIntentPlanResponse,
    )),
    tags((name = "Deployments", description = "Zero-clone deployment intent planner and redacted AI diagnostic bundles"))
)]
pub struct DeployIntentApiDoc;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redact_diagnostic_text_strips_pem_cookies_jwt_and_prefixed_tokens() {
        let raw = "\
-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7
-----END PRIVATE KEY-----
Set-Cookie: session=supersecret123; HttpOnly
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U
token=wc_1234567890abcdef token2=tk_abcdef1234567890 token3=dt_9876543210abcdef";

        let redacted = redact_diagnostic_text(raw);
        assert!(!redacted.contains("MIIEvQIBADAN"));
        assert!(!redacted.contains("supersecret123"));
        assert!(!redacted.contains("dozjgNryP4J3jVmNHl0w5N"));
        assert!(!redacted.contains("wc_1234567890abcdef"));
        assert!(!redacted.contains("tk_abcdef1234567890"));
        assert!(!redacted.contains("dt_9876543210abcdef"));
        assert!(redacted.contains("[REDACTED"));
        assert!(redacted.contains("[REDACTED_COOKIE]"));
    }

    #[test]
    fn parse_public_git_repo_url_enforces_https_and_provider_allowlist() {
        let gh = parse_public_git_repo_url("https://github.com/example-org/demo-app.git")
            .expect("valid github url");
        assert_eq!(gh.provider, "github");
        assert_eq!(gh.owner_path, "example-org");
        assert_eq!(gh.repo_name, "demo-app");

        let gl = parse_public_git_repo_url("https://gitlab.com/group/sub/service")
            .expect("valid gitlab url");
        assert_eq!(gl.provider, "gitlab");
        assert_eq!(gl.owner_path, "group/sub");
        assert_eq!(gl.repo_name, "service");

        for bad in [
            "http://github.com/org/repo",
            "https://user:pass@github.com/org/repo",
            "https://127.0.0.1/org/repo",
            "https://internal.corp.local/org/repo",
            "https://github.com/only-owner",
        ] {
            assert!(
                parse_public_git_repo_url(bad).is_err(),
                "URL `{bad}` must be rejected"
            );
        }
    }

    #[test]
    fn compose_yaml_planner_detects_databases_and_matches_existing_candidates() {
        let yaml = r#"
services:
  web:
    image: node:22
    ports:
      - "3000:3000"
  db:
    image: postgres:18
  cache:
    image: valkey/valkey:9.2
"#;
        let existing = vec![ExistingManagedServiceCandidate {
            id: 5,
            name: "prod-pg".to_string(),
            service_type: "postgres".to_string(),
            status: "running".to_string(),
        }];
        let plan = plan_from_compose_yaml(yaml, Some("my-saas"), &existing);
        assert_eq!(plan.suggested_name, "my-saas");
        assert_eq!(plan.exposed_port, 3000);
        assert_eq!(plan.required_databases.len(), 2);
        let pg = plan
            .required_databases
            .iter()
            .find(|d| d.service_type == "postgres")
            .expect("postgres detected");
        assert_eq!(pg.existing_candidates.len(), 1);
        assert_eq!(pg.existing_candidates[0].id, 5);
    }
}
