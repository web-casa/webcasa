// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `McpToolExtension` implementation exposing Web.Casa SSH operations and
//! Turso `F32_BLOB(384)` AI Ops Memory tools over `POST /mcp`.
//!
//! Security boundary:
//! - Read-only tools (`webcasa_ssh_list_servers`, `webcasa_ssh_inspect_server`,
//!   `webcasa_memory_search`) are advertised in all modes and enforce RBAC +
//!   row-level tenant isolation.
//! - Write-capable tools (`webcasa_memory_record`, `webcasa_ssh_request_action`)
//!   are ONLY advertised and callable when `write_enabled == true` (both persistent
//!   `AppSettings.mcp_server.write_enabled == true` and per-request `?write=1`).
//! - `webcasa_ssh_request_action` NEVER executes remote commands directly: it only
//!   creates a `pending` row in `ssh_action_approvals` and returns the approval ID
//!   and console URL for a human administrator to approve via browser session.

use std::sync::Arc;

use async_trait::async_trait;
use serde::Serialize;
use serde_json::json;
use webcasa_authz::{AuthContext, Permission};
use webcasa_core::{AuditLogger, AuditOperation, ProjectAccessChecker, RequestMetadata};
use webcasa_mcp_server::error::McpError;
use webcasa_mcp_server::protocol::{McpTool, McpToolResult};
use webcasa_mcp_server::McpToolExtension;
use webcasa_ssh::client::RemoteDockerAction;
use webcasa_ssh::service::SshServerService;

use crate::advisor::{
    DeployPlanInput, DiagnoseProjectInput, OpsAdvisorService, VerifyProductionInput,
};
use crate::error::{OpsAdvisorError, OpsMemoryError};
use crate::memory::{OpsMemoryService, RecordMemoryInput};
use crate::scope::{authorize_project_read, authorize_record_memory, resolve_read_scope};

pub const TOOL_SSH_LIST_SERVERS: &str = "webcasa_ssh_list_servers";
pub const TOOL_SSH_INSPECT_SERVER: &str = "webcasa_ssh_inspect_server";
pub const TOOL_MEMORY_SEARCH: &str = "webcasa_memory_search";
pub const TOOL_MEMORY_RECORD: &str = "webcasa_memory_record";
pub const TOOL_SSH_REQUEST_ACTION: &str = "webcasa_ssh_request_action";
pub const TOOL_PROJECT_DIAGNOSE: &str = "webcasa_project_diagnose";
pub const TOOL_VERIFY_PRODUCTION: &str = "webcasa_verify_production";
pub const TOOL_DEPLOY_PLAN: &str = "webcasa_deploy_plan";

#[derive(Debug, Serialize)]
struct McpExtensionAuditEvent {
    operation_type: String,
    user_id: Option<i32>,
    ip_address: Option<String>,
    user_agent: String,
    details: serde_json::Value,
}

impl AuditOperation for McpExtensionAuditEvent {
    fn operation_type(&self) -> String {
        self.operation_type.clone()
    }
    fn user_id(&self) -> Option<i32> {
        self.user_id
    }
    fn ip_address(&self) -> Option<String> {
        self.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.user_agent
    }
    fn serialize(&self) -> Result<String, webcasa_core::AuditError> {
        serde_json::to_string(self)
            .map_err(|e| webcasa_core::AuditError::serialize(&self.operation_type, e))
    }
}

/// Web.Casa AI-native MCP tool provider registered on `temps_mcp_server::McpHandlerState`.
pub struct WebcasaMcpExtension {
    ssh_service: Arc<SshServerService>,
    memory_service: Arc<OpsMemoryService>,
    advisor_service: Arc<OpsAdvisorService>,
    audit_service: Arc<dyn AuditLogger>,
    project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
}

impl WebcasaMcpExtension {
    pub fn new(
        ssh_service: Arc<SshServerService>,
        memory_service: Arc<OpsMemoryService>,
        advisor_service: Arc<OpsAdvisorService>,
        audit_service: Arc<dyn AuditLogger>,
        project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
    ) -> Self {
        Self {
            ssh_service,
            memory_service,
            advisor_service,
            audit_service,
            project_access_checker,
        }
    }

    async fn record_audit(
        &self,
        op: &str,
        auth: &AuthContext,
        metadata: &RequestMetadata,
        details: serde_json::Value,
    ) {
        let event = McpExtensionAuditEvent {
            operation_type: op.to_string(),
            user_id: auth.user_id_opt(),
            ip_address: Some(metadata.ip_address.clone()),
            user_agent: metadata.user_agent.clone(),
            details,
        };
        if let Err(err) = self.audit_service.create_audit_log(&event).await {
            tracing::warn!(operation = op, %err, "Failed to write MCP extension audit log");
        }
    }
}

#[async_trait]
impl McpToolExtension for WebcasaMcpExtension {
    fn tool_risk_tier(&self, name: &str) -> webcasa_mcp_server::AiActionRiskTier {
        match name {
            TOOL_SSH_LIST_SERVERS
            | TOOL_SSH_INSPECT_SERVER
            | TOOL_MEMORY_SEARCH
            | TOOL_PROJECT_DIAGNOSE
            | TOOL_VERIFY_PRODUCTION
            | TOOL_DEPLOY_PLAN => webcasa_mcp_server::AiActionRiskTier::Read,
            TOOL_MEMORY_RECORD => webcasa_mcp_server::AiActionRiskTier::SafeWrite,
            // `webcasa_ssh_request_action` creates a pending row in `ssh_action_approvals`
            // (its own authoritative human-approval table) and never executes directly.
            TOOL_SSH_REQUEST_ACTION => webcasa_mcp_server::AiActionRiskTier::GuardedWrite,
            _ => webcasa_mcp_server::AiActionRiskTier::Forbidden,
        }
    }

    fn tools(&self, write_enabled: bool) -> Vec<McpTool> {
        let mut list = vec![
            McpTool {
                name: TOOL_SSH_LIST_SERVERS.to_string(),
                description: "List managed agentless SSH servers (masked metadata, status, tags, and latest inspection summary). Requires system:read."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "page": { "type": "integer", "minimum": 1, "default": 1 },
                        "page_size": { "type": "integer", "minimum": 1, "maximum": 100, "default": 20 }
                    },
                    "additionalProperties": false
                }),
            },
            McpTool {
                name: TOOL_SSH_INSPECT_SERVER.to_string(),
                description: "Run a bounded read-only SSH inspection on a host-key-verified server and return OS, CPU, RAM, disk, Docker version, and container summaries. Requires system:read."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "server_id": { "type": "integer", "minimum": 1 }
                    },
                    "required": ["server_id"],
                    "additionalProperties": false
                }),
            },
            McpTool {
                name: TOOL_MEMORY_SEARCH.to_string(),
                description: "Search Web.Casa AI Ops Memory using Turso F32_BLOB(384) hybrid vector + keyword retrieval within the caller's authorized project scope."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "query": { "type": "string", "minLength": 1 },
                        "project_id": { "type": "integer", "minimum": 1 },
                        "limit": { "type": "integer", "minimum": 1, "maximum": 50, "default": 10 }
                    },
                    "required": ["query"],
                    "additionalProperties": false
                }),
            },
            McpTool {
                name: TOOL_PROJECT_DIAGNOSE.to_string(),
                description: "Aggregate a project's latest (or specified) deployment state, container health/OOM signals, bounded redacted job tail logs, and related AI Ops Memory incidents into a single root-cause diagnosis bundle. Requires projects:read and deployments:read."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "project_id": { "type": "integer", "minimum": 1 },
                        "environment_id": { "type": "integer", "minimum": 1 },
                        "deployment_id": { "type": "integer", "minimum": 1 },
                        "log_tail_lines": { "type": "integer", "minimum": 1, "maximum": 200, "default": 80 }
                    },
                    "required": ["project_id"],
                    "additionalProperties": false
                }),
            },
            McpTool {
                name: TOOL_VERIFY_PRODUCTION.to_string(),
                description: "Verify production readiness of a project environment: deployment state, active container health, routing configuration, recent job errors, and an SSRF-safe local HTTP probe (relative health_path only, no redirects, bounded body). Requires projects:read and deployments:read."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "project_id": { "type": "integer", "minimum": 1 },
                        "environment_id": { "type": "integer", "minimum": 1 },
                        "health_path": { "type": "string", "default": "/" },
                        "expected_status": { "type": "integer", "minimum": 100, "maximum": 599 },
                        "timeout_secs": { "type": "integer", "minimum": 1, "maximum": 15, "default": 5 }
                    },
                    "required": ["project_id"],
                    "additionalProperties": false
                }),
            },
            McpTool {
                name: TOOL_DEPLOY_PLAN.to_string(),
                description: "Generate a read-only deployment and managed-service orchestration plan. Either pass `project_id` to inspect an existing project (bound vs missing Postgres/MariaDB/MySQL/WodenBase/MongoDB/Redis/Valkey, env var key names only, optional SSH headroom), OR pass one of `repo_url` / `compose_yaml` / `docker_image` for zero-clone pre-creation intent planning with reusable managed-database matching. Requires projects:read."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "project_id": { "type": "integer", "minimum": 1 },
                        "environment_id": { "type": "integer", "minimum": 1 },
                        "target_ssh_server_id": { "type": "integer", "minimum": 1 },
                        "required_services": {
                            "type": "array",
                            "items": { "type": "string", "enum": ["postgres", "mariadb", "mysql", "wodenbase", "mongodb", "redis", "valkey"] }
                        },
                        "repo_url": { "type": "string", "description": "Optional public GitHub/GitLab HTTPS URL for zero-clone intent planning" },
                        "branch": { "type": "string", "description": "Optional branch name when repo_url is provided" },
                        "compose_yaml": { "type": "string", "description": "Optional docker-compose.yml content (<= 256 KiB) for zero-clone intent planning" },
                        "docker_image": { "type": "string", "description": "Optional OCI image reference (e.g. ghcr.io/usememos/memos:latest) for zero-clone intent planning" },
                        "project_name": { "type": "string", "description": "Optional project name override for zero-clone planning" }
                    },
                    "additionalProperties": false
                }),
            },
        ];

        if write_enabled {
            list.push(McpTool {
                name: TOOL_MEMORY_RECORD.to_string(),
                description: "Record an operational runbook, incident postmortem, server note, or deployment memory into Turso F32_BLOB(384) vector memory. Global memories (omitted project_id) require unscoped system:admin."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "project_id": { "type": "integer", "minimum": 1 },
                        "category": {
                            "type": "string",
                            "enum": ["incident", "runbook", "deployment", "server", "note"],
                            "default": "note"
                        },
                        "title": { "type": "string", "minLength": 1, "maxLength": 200 },
                        "content": { "type": "string", "minLength": 1, "maxLength": 16384 },
                        "metadata": { "type": "object" }
                    },
                    "required": ["title", "content"],
                    "additionalProperties": false
                }),
            });

            list.push(McpTool {
                name: TOOL_SSH_REQUEST_ACTION.to_string(),
                description: "Propose a structured remote Docker/Compose action on a verified SSH server. NEVER executes immediately — creates a pending human-approval ticket in ssh_action_approvals and returns its approval_id and console review URL. Requires unscoped system:admin."
                    .to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "server_id": { "type": "integer", "minimum": 1 },
                        "action_type": {
                            "type": "string",
                            "enum": ["container_restart", "container_logs", "compose_up", "compose_down", "compose_pull"]
                        },
                        "container": { "type": "string" },
                        "tail": { "type": "integer", "minimum": 1, "maximum": 1000, "default": 100 },
                        "project_slug": { "type": "string" },
                        "compose_yaml": { "type": "string" }
                    },
                    "required": ["server_id", "action_type"],
                    "additionalProperties": false
                }),
            });
        }

        list
    }

    async fn call_tool(
        &self,
        name: &str,
        args: &serde_json::Value,
        auth: &AuthContext,
        metadata: &RequestMetadata,
        write_enabled: bool,
    ) -> Result<McpToolResult, McpError> {
        match name {
            TOOL_SSH_LIST_SERVERS => self.call_ssh_list(args, auth).await,
            TOOL_SSH_INSPECT_SERVER => self.call_ssh_inspect(args, auth).await,
            TOOL_MEMORY_SEARCH => self.call_memory_search(args, auth).await,
            TOOL_PROJECT_DIAGNOSE => self.call_project_diagnose(args, auth).await,
            TOOL_VERIFY_PRODUCTION => self.call_verify_production(args, auth).await,
            TOOL_DEPLOY_PLAN => self.call_deploy_plan(args, auth).await,
            TOOL_MEMORY_RECORD => {
                if !write_enabled {
                    return Err(McpError::WriteNotEnabled);
                }
                self.call_memory_record(args, auth, metadata).await
            }
            TOOL_SSH_REQUEST_ACTION => {
                if !write_enabled {
                    return Err(McpError::WriteNotEnabled);
                }
                self.call_ssh_request_action(args, auth, metadata).await
            }
            other => Err(McpError::UnknownTool {
                name: other.to_string(),
            }),
        }
    }
}

impl WebcasaMcpExtension {
    async fn call_ssh_list(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        if auth.is_deployment_token()
            || auth.project_id().is_some()
            || !auth.has_permission(&Permission::SystemRead)
        {
            return Err(McpError::PermissionDenied {
                tool: TOOL_SSH_LIST_SERVERS.to_string(),
                reason: "Requires unscoped system:read permission".to_string(),
            });
        }

        let page = args
            .get("page")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(1);
        let page_size = args
            .get("page_size")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(20);

        let (items, total) = self
            .ssh_service
            .list_servers(page, page_size)
            .await
            .map_err(|e| McpError::ExtensionFailure {
                tool: TOOL_SSH_LIST_SERVERS.to_string(),
                reason: e.to_string(),
            })?;

        let payload = serde_json::to_string_pretty(&json!({
            "items": items,
            "total": total,
            "page": page.max(1),
            "page_size": page_size.clamp(1, 100),
        }))?;
        Ok(McpToolResult::text(payload))
    }

    async fn call_ssh_inspect(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        if auth.is_deployment_token()
            || auth.project_id().is_some()
            || !auth.has_permission(&Permission::SystemRead)
        {
            return Err(McpError::PermissionDenied {
                tool: TOOL_SSH_INSPECT_SERVER.to_string(),
                reason: "Requires unscoped system:read permission".to_string(),
            });
        }

        let server_id = args
            .get("server_id")
            .and_then(serde_json::Value::as_i64)
            .and_then(|v| i32::try_from(v).ok())
            .filter(|&v| v > 0)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "server_id".to_string(),
                tool: TOOL_SSH_INSPECT_SERVER.to_string(),
            })?;

        let view = self
            .ssh_service
            .inspect_server(server_id)
            .await
            .map_err(|e| McpError::ExtensionFailure {
                tool: TOOL_SSH_INSPECT_SERVER.to_string(),
                reason: e.to_string(),
            })?;

        let payload = serde_json::to_string_pretty(&view)?;
        Ok(McpToolResult::text(payload))
    }

    async fn call_memory_search(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        let query = args
            .get("query")
            .and_then(serde_json::Value::as_str)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "query".to_string(),
                tool: TOOL_MEMORY_SEARCH.to_string(),
            })?;

        let project_id = parse_optional_project_id(args, TOOL_MEMORY_SEARCH)?;
        let limit = args
            .get("limit")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(10);

        let scope = resolve_read_scope(
            auth,
            &self.memory_service,
            self.project_access_checker.as_ref(),
            project_id,
        )
        .await
        .map_err(|e| map_memory_error(TOOL_MEMORY_SEARCH, e))?;

        let result = self
            .memory_service
            .search_memories(&scope, project_id, query, limit)
            .await
            .map_err(|e| map_memory_error(TOOL_MEMORY_SEARCH, e))?;

        let payload = serde_json::to_string_pretty(&result)?;
        Ok(McpToolResult::text(payload))
    }

    async fn call_memory_record(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
        metadata: &RequestMetadata,
    ) -> Result<McpToolResult, McpError> {
        let title = args
            .get("title")
            .and_then(serde_json::Value::as_str)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "title".to_string(),
                tool: TOOL_MEMORY_RECORD.to_string(),
            })?
            .to_string();
        let content = args
            .get("content")
            .and_then(serde_json::Value::as_str)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "content".to_string(),
                tool: TOOL_MEMORY_RECORD.to_string(),
            })?
            .to_string();
        let category = args
            .get("category")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("note")
            .to_string();
        let project_id = parse_optional_project_id(args, TOOL_MEMORY_RECORD)?;
        let record_metadata = args.get("metadata").cloned();

        authorize_record_memory(auth, self.project_access_checker.as_ref(), project_id)
            .await
            .map_err(|e| map_memory_error(TOOL_MEMORY_RECORD, e))?;

        let created = self
            .memory_service
            .record_memory(
                RecordMemoryInput {
                    project_id,
                    category,
                    title,
                    content,
                    metadata: record_metadata,
                },
                auth.user_id(),
            )
            .await
            .map_err(|e| map_memory_error(TOOL_MEMORY_RECORD, e))?;

        self.record_audit(
            "MCP_OPS_MEMORY_RECORD",
            auth,
            metadata,
            json!({
                "memory_id": created.id,
                "project_id": created.project_id,
                "category": created.category,
                "embedding_space": created.embedding_space,
            }),
        )
        .await;

        let payload = serde_json::to_string_pretty(&created)?;
        Ok(McpToolResult::text(payload))
    }

    async fn call_ssh_request_action(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
        metadata: &RequestMetadata,
    ) -> Result<McpToolResult, McpError> {
        if auth.is_deployment_token()
            || auth.project_id().is_some()
            || !auth.has_permission(&Permission::SystemAdmin)
        {
            return Err(McpError::PermissionDenied {
                tool: TOOL_SSH_REQUEST_ACTION.to_string(),
                reason: "Requires unscoped system:admin permission".to_string(),
            });
        }

        let server_id = args
            .get("server_id")
            .and_then(serde_json::Value::as_i64)
            .and_then(|v| i32::try_from(v).ok())
            .filter(|&v| v > 0)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "server_id".to_string(),
                tool: TOOL_SSH_REQUEST_ACTION.to_string(),
            })?;

        let action = parse_remote_docker_action(args)?;

        let approval = self
            .ssh_service
            .request_action_approval(server_id, action, auth.user_id(), "mcp")
            .await
            .map_err(|e| McpError::ExtensionFailure {
                tool: TOOL_SSH_REQUEST_ACTION.to_string(),
                reason: e.to_string(),
            })?;

        self.record_audit(
            "MCP_SSH_ACTION_REQUEST",
            auth,
            metadata,
            json!({
                "approval_id": approval.id,
                "server_id": approval.server_id,
                "action_type": approval.action_type,
                "payload_sha256": approval.payload_sha256,
            }),
        )
        .await;

        let console_url = format!("/servers/ssh?approval={}", approval.id);
        let payload = serde_json::to_string_pretty(&json!({
            "status": approval.status,
            "approval_id": approval.id,
            "server_id": approval.server_id,
            "server_name": approval.server_name,
            "action_type": approval.action_type,
            "payload_sha256": approval.payload_sha256,
            "summary": approval.summary,
            "expires_at": approval.expires_at,
            "console_approval_path": console_url,
            "instructions": "Action was NOT executed. A human administrator must review and approve it in the Web.Casa console using an interactive browser session.",
        }))?;
        Ok(McpToolResult::text(payload))
    }

    async fn call_project_diagnose(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        let project_id = parse_required_positive_i32(args, "project_id", TOOL_PROJECT_DIAGNOSE)?;
        let environment_id =
            parse_optional_positive_i32(args, "environment_id", TOOL_PROJECT_DIAGNOSE)?;
        let deployment_id =
            parse_optional_positive_i32(args, "deployment_id", TOOL_PROJECT_DIAGNOSE)?;
        let log_tail_lines = args
            .get("log_tail_lines")
            .and_then(serde_json::Value::as_u64)
            .and_then(|v| usize::try_from(v).ok());

        let effective_env_id = authorize_project_read(
            auth,
            self.project_access_checker.as_ref(),
            project_id,
            environment_id,
            true,
        )
        .await
        .map_err(|e| map_memory_error(TOOL_PROJECT_DIAGNOSE, e))?;

        let memory_scope = resolve_read_scope(
            auth,
            &self.memory_service,
            self.project_access_checker.as_ref(),
            Some(project_id),
        )
        .await
        .map_err(|e| map_memory_error(TOOL_PROJECT_DIAGNOSE, e))?;

        let report = self
            .advisor_service
            .diagnose_project(
                DiagnoseProjectInput {
                    project_id,
                    environment_id: effective_env_id,
                    deployment_id,
                    log_tail_lines,
                },
                &memory_scope,
            )
            .await
            .map_err(|e| map_advisor_error(TOOL_PROJECT_DIAGNOSE, e))?;

        Ok(McpToolResult::text(serde_json::to_string_pretty(&report)?))
    }

    async fn call_verify_production(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        let project_id = parse_required_positive_i32(args, "project_id", TOOL_VERIFY_PRODUCTION)?;
        let environment_id =
            parse_optional_positive_i32(args, "environment_id", TOOL_VERIFY_PRODUCTION)?;
        let health_path = args
            .get("health_path")
            .and_then(serde_json::Value::as_str)
            .map(str::to_string);
        let expected_status = args
            .get("expected_status")
            .and_then(serde_json::Value::as_u64)
            .and_then(|v| u16::try_from(v).ok());
        let timeout_secs = args.get("timeout_secs").and_then(serde_json::Value::as_u64);

        let effective_env_id = authorize_project_read(
            auth,
            self.project_access_checker.as_ref(),
            project_id,
            environment_id,
            true,
        )
        .await
        .map_err(|e| map_memory_error(TOOL_VERIFY_PRODUCTION, e))?;

        let report = self
            .advisor_service
            .verify_production(VerifyProductionInput {
                project_id,
                environment_id: effective_env_id,
                health_path,
                expected_status,
                timeout_secs,
            })
            .await
            .map_err(|e| map_advisor_error(TOOL_VERIFY_PRODUCTION, e))?;

        Ok(McpToolResult::text(serde_json::to_string_pretty(&report)?))
    }

    async fn call_deploy_plan(
        &self,
        args: &serde_json::Value,
        auth: &AuthContext,
    ) -> Result<McpToolResult, McpError> {
        let repo_url = args.get("repo_url").and_then(serde_json::Value::as_str).map(str::to_string);
        let compose_yaml = args.get("compose_yaml").and_then(serde_json::Value::as_str).map(str::to_string);
        let docker_image = args.get("docker_image").and_then(serde_json::Value::as_str).map(str::to_string);
        let has_zero_clone_source = [&repo_url, &compose_yaml, &docker_image]
            .iter()
            .any(|v| v.as_deref().is_some_and(|s| !s.trim().is_empty()));

        if has_zero_clone_source {
            if auth.is_deployment_token() || !auth.has_permission(&Permission::ProjectsRead) {
                return Err(McpError::PermissionDenied {
                    tool: TOOL_DEPLOY_PLAN.to_string(),
                    reason: "Zero-clone deployment planning requires projects:read permission"
                        .to_string(),
                });
            }
            let req = crate::deploy_intent::DeployIntentPlanRequest {
                repo_url,
                branch: args.get("branch").and_then(serde_json::Value::as_str).map(str::to_string),
                compose_yaml,
                docker_image,
                project_name: args.get("project_name").and_then(serde_json::Value::as_str).map(str::to_string),
            };
            let plan = self
                .advisor_service
                .plan_zero_clone_intent(auth, &req)
                .await
                .map_err(|detail| McpError::InvalidArgument {
                    arg: "repo_url|compose_yaml|docker_image".to_string(),
                    reason: detail,
                })?;
            return Ok(McpToolResult::text(serde_json::to_string_pretty(&plan)?));
        }

        let project_id = parse_required_positive_i32(args, "project_id", TOOL_DEPLOY_PLAN)?;
        let environment_id =
            parse_optional_positive_i32(args, "environment_id", TOOL_DEPLOY_PLAN)?;
        let target_ssh_server_id =
            parse_optional_positive_i32(args, "target_ssh_server_id", TOOL_DEPLOY_PLAN)?;

        let effective_env_id = authorize_project_read(
            auth,
            self.project_access_checker.as_ref(),
            project_id,
            environment_id,
            false,
        )
        .await
        .map_err(|e| map_memory_error(TOOL_DEPLOY_PLAN, e))?;

        let confined_environment_id = auth
            .api_key_scope()
            .and_then(|scope| scope.environment_id);

        if target_ssh_server_id.is_some()
            && (auth.is_deployment_token()
                || auth.project_id().is_some()
                || !auth.has_permission(&Permission::SystemRead))
        {
            return Err(McpError::PermissionDenied {
                tool: TOOL_DEPLOY_PLAN.to_string(),
                reason: "Inspecting target_ssh_server_id requires unscoped system:read permission"
                    .to_string(),
            });
        }

        let required_services: Vec<String> = args
            .get("required_services")
            .and_then(serde_json::Value::as_array)
            .map(|arr| {
                arr.iter()
                    .filter_map(serde_json::Value::as_str)
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default();

        let include_ssh_server_details = !auth.is_deployment_token()
            && auth.project_id().is_none()
            && auth.has_permission(&Permission::SystemRead);

        let report = self
            .advisor_service
            .plan_deployment(DeployPlanInput {
                project_id,
                environment_id: effective_env_id,
                confined_environment_id,
                target_ssh_server_id,
                required_services,
                include_ssh_server_details,
            })
            .await
            .map_err(|e| map_advisor_error(TOOL_DEPLOY_PLAN, e))?;

        Ok(McpToolResult::text(serde_json::to_string_pretty(&report)?))
    }
}

fn parse_required_positive_i32(
    args: &serde_json::Value,
    field: &str,
    tool: &str,
) -> Result<i32, McpError> {
    args.get(field)
        .and_then(serde_json::Value::as_i64)
        .and_then(|v| i32::try_from(v).ok())
        .filter(|&v| v > 0)
        .ok_or_else(|| McpError::InvalidArgument {
            arg: field.to_string(),
            reason: format!("'{tool}' requires {field} to be a positive integer"),
        })
}

fn parse_optional_positive_i32(
    args: &serde_json::Value,
    field: &str,
    tool: &str,
) -> Result<Option<i32>, McpError> {
    let Some(val) = args.get(field) else {
        return Ok(None);
    };
    if val.is_null() {
        return Ok(None);
    }
    let id = val
        .as_i64()
        .and_then(|v| i32::try_from(v).ok())
        .filter(|&v| v > 0)
        .ok_or_else(|| McpError::InvalidArgument {
            arg: field.to_string(),
            reason: format!("'{tool}' requires {field} to be a positive integer"),
        })?;
    Ok(Some(id))
}

fn parse_optional_project_id(
    args: &serde_json::Value,
    tool: &str,
) -> Result<Option<i32>, McpError> {
    let Some(val) = args.get("project_id") else {
        return Ok(None);
    };
    if val.is_null() {
        return Ok(None);
    }
    let id = val
        .as_i64()
        .and_then(|v| i32::try_from(v).ok())
        .filter(|&v| v > 0)
        .ok_or_else(|| McpError::InvalidArgument {
            arg: "project_id".to_string(),
            reason: format!("'{tool}' requires project_id to be a positive integer"),
        })?;
    Ok(Some(id))
}

fn parse_remote_docker_action(args: &serde_json::Value) -> Result<RemoteDockerAction, McpError> {
    let action_type = args
        .get("action_type")
        .and_then(serde_json::Value::as_str)
        .ok_or_else(|| McpError::MissingArgument {
            arg: "action_type".to_string(),
            tool: TOOL_SSH_REQUEST_ACTION.to_string(),
        })?;

    match action_type {
        "container_restart" => {
            let container = required_str(args, "container")?;
            Ok(RemoteDockerAction::ContainerRestart { container })
        }
        "container_logs" => {
            let container = required_str(args, "container")?;
            let tail = args
                .get("tail")
                .and_then(serde_json::Value::as_u64)
                .and_then(|v| u32::try_from(v).ok())
                .unwrap_or(100)
                .clamp(1, 1000);
            Ok(RemoteDockerAction::ContainerLogs { container, tail })
        }
        "compose_up" => {
            let project_slug = required_str(args, "project_slug")?;
            let compose_yaml = required_str(args, "compose_yaml")?;
            Ok(RemoteDockerAction::ComposeUp {
                project_slug,
                compose_yaml,
            })
        }
        "compose_down" => {
            let project_slug = required_str(args, "project_slug")?;
            Ok(RemoteDockerAction::ComposeDown { project_slug })
        }
        "compose_pull" => {
            let project_slug = required_str(args, "project_slug")?;
            let compose_yaml = required_str(args, "compose_yaml")?;
            Ok(RemoteDockerAction::ComposePull {
                project_slug,
                compose_yaml,
            })
        }
        other => Err(McpError::InvalidArgument {
            arg: "action_type".to_string(),
            reason: format!(
                "Unsupported action_type '{other}'; expected container_restart, container_logs, compose_up, compose_down, or compose_pull"
            ),
        }),
    }
}

fn required_str(args: &serde_json::Value, key: &str) -> Result<String, McpError> {
    args.get(key)
        .and_then(serde_json::Value::as_str)
        .map(str::to_string)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| McpError::MissingArgument {
            arg: key.to_string(),
            tool: TOOL_SSH_REQUEST_ACTION.to_string(),
        })
}

fn map_memory_error(tool: &str, err: OpsMemoryError) -> McpError {
    match err {
        OpsMemoryError::Forbidden { reason, .. } => McpError::PermissionDenied {
            tool: tool.to_string(),
            reason,
        },
        OpsMemoryError::Validation { field, reason } => McpError::InvalidArgument {
            arg: field.to_string(),
            reason,
        },
        other => McpError::ExtensionFailure {
            tool: tool.to_string(),
            reason: other.to_string(),
        },
    }
}

fn map_advisor_error(tool: &str, err: OpsAdvisorError) -> McpError {
    match err {
        OpsAdvisorError::Forbidden { reason, .. } => McpError::PermissionDenied {
            tool: tool.to_string(),
            reason,
        },
        OpsAdvisorError::Validation { field, reason } => McpError::InvalidArgument {
            arg: field.to_string(),
            reason,
        },
        other => McpError::ExtensionFailure {
            tool: tool.to_string(),
            reason: other.to_string(),
        },
    }
}
