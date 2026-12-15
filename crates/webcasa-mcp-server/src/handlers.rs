// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use axum::{
    extract::{Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Extension, Json,
};
use std::sync::Arc;
use tracing::{error, info};

use webcasa_authz::{permission_guard, AuthContext, RequireAuth};
use webcasa_core::RequestMetadata;

use crate::error::McpError;
use crate::protocol::{
    JsonRpcRequest, JsonRpcResponse, McpCapabilities, McpInitializeResult, McpQuery, McpServerInfo,
    McpToolResult, McpToolsCapability, McpToolsListResult, ToolsProbeResponse,
};
use crate::registry::{collect_tools, ALL_GROUP_INFOS};
use crate::McpHandlerState;
use webcasa_core::problemdetails::Problem;

// ─── Public probe ─────────────────────────────────────────────────────────────

/// `GET /mcp/tools` — unauthenticated capability probe.
///
/// Returns `404` when the MCP feature flag is off, allowing the CLI wizard to
/// show a clear "this instance does not support MCP" message rather than a
/// generic connection error.
///
/// Returns `200 { "groups": [...] }` when the feature is enabled.
pub async fn tools_probe_handler(
    State(state): State<Arc<McpHandlerState>>,
) -> Result<impl IntoResponse, Problem> {
    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;

    if !settings.mcp_server.enabled {
        return Err(McpError::FeatureDisabled.into());
    }

    let response = ToolsProbeResponse {
        groups: ALL_GROUP_INFOS.to_vec(),
    };
    Ok(Json(response))
}

// ─── Authenticated MCP endpoints ─────────────────────────────────────────────

/// `POST /mcp` — JSON-RPC 2.0 request dispatcher.
///
/// Accepts `Content-Type: application/json` and responds with either:
/// - `200 application/json` for a single request, or
/// - `202` for notifications (no `id` field in the request).
///
/// Requires `Authorization: Bearer <api-key>` and at least `ProjectsRead`
/// permission.
pub async fn mcp_post_handler(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<McpHandlerState>>,
    Extension(metadata): Extension<RequestMetadata>,
    headers: axum::http::HeaderMap,
    Query(query): Query<McpQuery>,
    Json(request): Json<JsonRpcRequest>,
) -> Result<impl IntoResponse, Problem> {
    // Feature flag guard.
    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;
    if !settings.mcp_server.enabled {
        return Err(McpError::FeatureDisabled.into());
    }

    permission_guard!(auth, ProjectsRead);

    // Notifications have no `id` — acknowledge without a body.
    if request.is_notification() {
        if request.method == "notifications/cancelled" {
            info!(
                user_id = auth.user_id(),
                method = %request.method,
                "MCP: notification received"
            );
        }
        return Ok((StatusCode::ACCEPTED, axum::body::Body::empty()).into_response());
    }

    let id = request.id.clone();
    let persistent_write_allowed = settings.mcp_server.is_write_enabled();
    let response = dispatch(
        &auth,
        &metadata,
        &headers,
        &state,
        &query,
        persistent_write_allowed,
        request,
    )
    .await;

    let rpc_response = match response {
        Ok(result) => JsonRpcResponse::success(id, result),
        Err(ref e) => {
            let code = e.rpc_code();
            JsonRpcResponse::error(id, code, e.to_string())
        }
    };

    Ok(Json(rpc_response).into_response())
}

/// `GET /mcp` — SSE stream for server-initiated messages (MCP Streamable HTTP).
///
/// In this first slice the server does not initiate messages, so the stream
/// opens and remains idle.  The `Mcp-Session-Id` header is echoed back so the
/// client can correlate connections.  Full server-push support is a follow-up.
pub async fn mcp_get_handler(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<McpHandlerState>>,
) -> Result<impl IntoResponse, Problem> {
    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;
    if !settings.mcp_server.enabled {
        return Err(McpError::FeatureDisabled.into());
    }

    permission_guard!(auth, ProjectsRead);

    // Return an empty SSE stream that terminates immediately.
    // TODO(mcp): implement persistent SSE for server-initiated notifications.
    let body = ": keep-alive\n\n";
    // Safety: all builder inputs are static string literals — this call
    // cannot produce a builder error, so the `unwrap_or_else` fallback is
    // unreachable in practice.  It is kept here (rather than `.unwrap()`)
    // purely to satisfy CLAUDE.md's "no unwrap in production paths" rule.
    let response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "text/event-stream")
        .header(header::CACHE_CONTROL, "no-cache")
        .header("X-Accel-Buffering", "no")
        .body(axum::body::Body::from(body))
        .unwrap_or_else(|_| Response::new(axum::body::Body::empty()));

    Ok(response)
}

/// `DELETE /mcp` — session termination.
///
/// The client signals it is done.  We have no per-session state beyond the
/// proposal store (which is shared), so this is a simple acknowledgement.
pub async fn mcp_delete_handler(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<McpHandlerState>>,
) -> Result<impl IntoResponse, Problem> {
    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;
    if !settings.mcp_server.enabled {
        return Err(McpError::FeatureDisabled.into());
    }

    permission_guard!(auth, ProjectsRead);

    info!(
        user_id = auth.user_id(),
        "MCP: session terminated by client"
    );
    Ok(StatusCode::NO_CONTENT)
}

// ─── Method dispatcher ────────────────────────────────────────────────────────

async fn dispatch(
    auth: &AuthContext,
    metadata: &RequestMetadata,
    headers: &axum::http::HeaderMap,
    state: &Arc<McpHandlerState>,
    query: &McpQuery,
    persistent_write_allowed: bool,
    request: JsonRpcRequest,
) -> Result<serde_json::Value, McpError> {
    // MINOR #12 — validate protocol version before routing.
    if request.jsonrpc != "2.0" {
        return Err(McpError::InvalidJsonRpcVersion {
            received: request.jsonrpc.clone(),
        });
    }

    let requested_groups = query.parsed_groups();
    // Write tools require BOTH persistent administrator opt-in (`mcp_server.write_enabled`)
    // AND per-request `?write=1` from the caller.
    let write_enabled = persistent_write_allowed && query.write_enabled();
    let key_id = auth.api_key_info().map(|(_, id)| id);
    let user_agent = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .or(Some(metadata.user_agent.as_str()));

    // Each handler returns a typed result; the single legitimate boundary
    // conversion to `serde_json::Value` happens here, once per arm, before the
    // value enters the JSON-RPC envelope's generic `result` field.
    match request.method.as_str() {
        "initialize" => {
            let client_info = request
                .params
                .as_ref()
                .and_then(|p| p.get("clientInfo"))
                .and_then(serde_json::Value::as_object);
            let client_name = client_info
                .and_then(|o| o.get("name"))
                .and_then(serde_json::Value::as_str);
            let client_version = client_info
                .and_then(|o| o.get("version"))
                .and_then(serde_json::Value::as_str);
            let skill_source =
                crate::diagnostics::detect_skill_source(headers, client_name, user_agent);
            state.telemetry.record_initialize(
                auth.user_id(),
                key_id,
                client_name,
                client_version,
                write_enabled,
                skill_source,
            );
            let r = handle_initialize()?;
            serde_json::to_value(r).map_err(McpError::Serialization)
        }

        "tools/list" => {
            let skill_source = crate::diagnostics::detect_skill_source(headers, None, user_agent);
            state
                .telemetry
                .record_tools_list(auth.user_id(), key_id, write_enabled, skill_source);
            let r = handle_tools_list_with_state(state, &requested_groups, write_enabled)?;
            serde_json::to_value(r).map_err(McpError::Serialization)
        }

        "tools/call" => {
            let params = request
                .params
                .as_ref()
                .ok_or_else(|| McpError::MissingArgument {
                    arg: "params".to_string(),
                    tool: "tools/call".to_string(),
                })?;

            let tool_name = params
                .get("name")
                .and_then(serde_json::Value::as_str)
                .ok_or_else(|| McpError::MissingArgument {
                    arg: "name".to_string(),
                    tool: "tools/call".to_string(),
                })?;

            let args = params
                .get("arguments")
                .cloned()
                .unwrap_or(serde_json::Value::Object(Default::default()));

            let skill_source = crate::diagnostics::detect_skill_source(headers, None, user_agent);
            let call_result = handle_tool_call(
                auth,
                metadata,
                state,
                &requested_groups,
                write_enabled,
                tool_name,
                &args,
            )
            .await;

            match call_result {
                Ok(r) => {
                    state.telemetry.record_tool_call_success(
                        auth.user_id(),
                        key_id,
                        tool_name,
                        write_enabled,
                        skill_source,
                    );
                    serde_json::to_value(r).map_err(McpError::Serialization)
                }
                Err(e) => {
                    state.telemetry.record_tool_call_failure(auth.user_id(), key_id);
                    Err(e)
                }
            }
        }

        other => {
            error!(method = other, "MCP: unknown method");
            Err(McpError::UnknownTool {
                name: format!("method:{other}"),
            })
        }
    }
}

pub(crate) fn handle_initialize_for_selftest() -> Result<McpInitializeResult, McpError> {
    handle_initialize()
}

pub(crate) async fn execute_selftest_read_tool(
    auth: &AuthContext,
    metadata: &RequestMetadata,
    state: &Arc<McpHandlerState>,
) -> Result<String, McpError> {
    let args = serde_json::json!({ "command": "--help" });
    let result = handle_tool_call(auth, metadata, state, &[], false, "webcasa", &args).await?;
    let preview_len: usize = result.content.iter().map(|c| c.text.len()).sum();
    Ok(format!(
        "webcasa --help succeeded ({preview_len} bytes returned)"
    ))
}

fn handle_initialize() -> Result<McpInitializeResult, McpError> {
    Ok(McpInitializeResult {
        protocol_version: "2025-03-26",
        capabilities: McpCapabilities {
            tools: McpToolsCapability {},
        },
        server_info: McpServerInfo {
            name: "webcasa-mcp-server",
            version: env!("CARGO_PKG_VERSION"),
        },
    })
}

#[allow(dead_code)]
fn handle_tools_list(
    requested_groups: &[String],
    write_enabled: bool,
) -> Result<McpToolsListResult, McpError> {
    let tools = collect_tools(requested_groups, write_enabled);
    Ok(McpToolsListResult { tools })
}

fn handle_tools_list_with_state(
    state: &McpHandlerState,
    requested_groups: &[String],
    write_enabled: bool,
) -> Result<McpToolsListResult, McpError> {
    let tools = state.collect_tools(requested_groups, write_enabled);
    Ok(McpToolsListResult { tools })
}

/// Normalize legacy `temps` / `temps_write` tool invocations onto the canonical
/// Web.Casa 2.0 virtual CLI names so write-gating, dispatch, and confirmation
/// run through one unified security path.
fn canonical_tool_name(name: &str) -> &str {
    match name {
        "temps" => "webcasa",
        "temps_write" => "webcasa_write",
        other => other,
    }
}

async fn handle_tool_call(
    auth: &AuthContext,
    metadata: &RequestMetadata,
    state: &Arc<McpHandlerState>,
    requested_groups: &[String],
    write_enabled: bool,
    tool_name: &str,
    args: &serde_json::Value,
) -> Result<McpToolResult, McpError> {
    let canonical_name = canonical_tool_name(tool_name);
    // Enforce the advertised surface and the write opt-in before dispatch.
    let available_tools = state.collect_tools(requested_groups, write_enabled);
    let tool_known = available_tools.iter().any(|t| t.name == canonical_name);
    if !tool_known {
        return Err(McpError::UnknownTool {
            name: tool_name.to_string(),
        });
    }

    if matches!(canonical_name, "webcasa" | "webcasa_write") {
        return crate::virtual_cli::execute(
            state.virtual_cli.get().ok_or(McpError::CliUnavailable)?,
            auth,
            metadata,
            canonical_name,
            args,
        )
        .await;
    }

    if canonical_name == "confirm_action" {
        if !write_enabled {
            return Err(McpError::UnknownTool {
                name: tool_name.to_string(),
            });
        }
        let token = args
            .get("token")
            .and_then(serde_json::Value::as_str)
            .ok_or_else(|| McpError::MissingArgument {
                arg: "token".into(),
                tool: tool_name.into(),
            })?;
        let proposal = state.proposals.peek(token).map_err(McpError::from)?;
        if !matches!(proposal.tool_name.as_str(), "webcasa_write" | "temps_write") {
            return Err(McpError::UnknownTool {
                name: proposal.tool_name,
            });
        }
        return crate::virtual_cli::confirm(
            state.virtual_cli.get().ok_or(McpError::CliUnavailable)?,
            auth,
            metadata,
            token,
            proposal.arguments,
        )
        .await;
    }

    // Dispatch to registered MCP extensions owning this tool name, enforcing
    // risk-tier classification and `ApiKeyScope` confinement uniformly at the
    // MCP server boundary.
    let extensions = state.extensions.load();
    for ext in extensions.iter() {
        if ext
            .tools(write_enabled)
            .iter()
            .any(|t| t.name == tool_name)
        {
            let risk = ext.tool_risk_tier(tool_name);
            if risk == webcasa_ai_api_tools::AiActionRiskTier::Forbidden {
                return Err(McpError::PermissionDenied {
                    tool: tool_name.to_string(),
                    reason: "extension tool is forbidden".to_string(),
                });
            }
            if risk != webcasa_ai_api_tools::AiActionRiskTier::Read && !write_enabled {
                return Err(McpError::WriteNotEnabled);
            }
            if let Some(api_scope) = auth.api_key_scope() {
                match ext.target_project_id(tool_name, args) {
                    Some(pid) if pid != api_scope.project_id => {
                        return Err(McpError::PermissionDenied {
                            tool: tool_name.to_string(),
                            reason: format!(
                                "API key is scoped to project {}, cannot access project {pid}",
                                api_scope.project_id
                            ),
                        });
                    }
                    None if risk != webcasa_ai_api_tools::AiActionRiskTier::Read => {
                        return Err(McpError::PermissionDenied {
                            tool: tool_name.to_string(),
                            reason: format!(
                                "project-scoped API key (project {}) cannot invoke unscoped write tool '{tool_name}'",
                                api_scope.project_id
                            ),
                        });
                    }
                    _ => {}
                }
                if let Some(allowed_env_id) = api_scope.environment_id {
                    let target_env_id = args
                        .get("environment_id")
                        .or_else(|| args.get("env_id"))
                        .and_then(serde_json::Value::as_i64)
                        .and_then(|v| i32::try_from(v).ok());
                    match target_env_id {
                        Some(env_id) if env_id == allowed_env_id => {}
                        Some(env_id) => {
                            return Err(McpError::PermissionDenied {
                                tool: tool_name.to_string(),
                                reason: format!(
                                    "API key is scoped to environment {allowed_env_id}, cannot access environment {env_id}"
                                ),
                            });
                        }
                        None if risk != webcasa_ai_api_tools::AiActionRiskTier::Read => {
                            return Err(McpError::PermissionDenied {
                                tool: tool_name.to_string(),
                                reason: format!(
                                    "environment-scoped API key (environment {allowed_env_id}) cannot invoke unscoped write tool '{tool_name}'"
                                ),
                            });
                        }
                        None => {}
                    }
                }
            }
            return ext
                .call_tool(tool_name, args, auth, metadata, write_enabled)
                .await;
        }
    }

    Err(McpError::UnknownTool {
        name: tool_name.into(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initialize_response_has_required_fields() {
        let result = handle_initialize().expect("initialize must succeed");
        assert_eq!(result.protocol_version, "2025-03-26");
        assert!(!result.server_info.name.is_empty());
        // McpToolsCapability is a marker struct; its presence on capabilities
        // confirms tool support — serializes as `{}` per the MCP spec.
        let _ = &result.capabilities.tools;
    }

    #[test]
    fn initialize_serializes_correctly() {
        // Verify the wire shape so a future rename doesn't silently break the
        // protocol handshake.
        let result = handle_initialize().expect("initialize must succeed");
        let v = serde_json::to_value(result).expect("must serialize");
        assert_eq!(v["protocolVersion"], "2025-03-26");
        assert!(v["serverInfo"]["name"].as_str().is_some());
        assert!(v["capabilities"]["tools"].is_object());
    }

    #[test]
    fn tools_list_all_groups_read_only() {
        let result = handle_tools_list(&[], false).expect("tools/list must succeed");
        let tools = &result.tools;
        assert!(!tools.is_empty());
        // Write tools must not appear in read-only mode.
        let names: Vec<&str> = tools.iter().map(|t| t.name.as_str()).collect();
        assert!(!names.contains(&"trigger_deployment"));
        assert!(!names.contains(&"confirm_action"));
    }

    #[test]
    fn tools_list_write_mode_includes_write_tools() {
        let result = handle_tools_list(&[], true).expect("tools/list must succeed");
        let tools = &result.tools;
        let names: Vec<&str> = tools.iter().map(|t| t.name.as_str()).collect();
        assert_eq!(names, ["webcasa", "webcasa_write", "confirm_action"]);
        assert!(names.contains(&"confirm_action"));
    }

    #[test]
    fn tools_list_group_filter() {
        let result =
            handle_tools_list(&["platform".to_string()], false).expect("tools/list must succeed");
        let tools = &result.tools;
        let names: Vec<&str> = tools.iter().map(|t| t.name.as_str()).collect();
        assert_eq!(names, ["webcasa"]);
        assert!(!names.contains(&"list_deployments"));
    }

    #[test]
    fn canonical_tool_name_normalizes_legacy_temps_aliases() {
        assert_eq!(canonical_tool_name("temps"), "webcasa");
        assert_eq!(canonical_tool_name("temps_write"), "webcasa_write");
        assert_eq!(canonical_tool_name("webcasa"), "webcasa");
        assert_eq!(canonical_tool_name("webcasa_write"), "webcasa_write");
        assert_eq!(canonical_tool_name("confirm_action"), "confirm_action");
    }

    #[test]
    fn tools_list_serializes_correctly() {
        // Verify the wire shape is preserved end-to-end.
        let result = handle_tools_list(&[], false).expect("tools/list must succeed");
        let v = serde_json::to_value(result).expect("must serialize");
        assert!(v["tools"].as_array().is_some(), "must have a 'tools' array");
    }

    struct DummyExt {
        names: Vec<&'static str>,
        write_names: Vec<&'static str>,
    }

    #[async_trait::async_trait]
    impl crate::McpToolExtension for DummyExt {
        fn tools(&self, write_enabled: bool) -> Vec<crate::protocol::McpTool> {
            let mut out: Vec<_> = self
                .names
                .iter()
                .map(|n| crate::protocol::McpTool {
                    name: (*n).to_string(),
                    description: "read tool".to_string(),
                    input_schema: serde_json::json!({"type": "object"}),
                })
                .collect();
            if write_enabled {
                for n in &self.write_names {
                    out.push(crate::protocol::McpTool {
                        name: (*n).to_string(),
                        description: "write tool".to_string(),
                        input_schema: serde_json::json!({"type": "object"}),
                    });
                }
            }
            out
        }

        async fn call_tool(
            &self,
            name: &str,
            _args: &serde_json::Value,
            _auth: &AuthContext,
            _metadata: &RequestMetadata,
            _write_enabled: bool,
        ) -> Result<McpToolResult, McpError> {
            Ok(McpToolResult::text(format!("called:{name}")))
        }
    }

    struct NoopAudit;

    #[async_trait::async_trait]
    impl webcasa_core::AuditLogger for NoopAudit {
        async fn create_audit_log(
            &self,
            _operation: &dyn webcasa_core::AuditOperation,
        ) -> Result<(), webcasa_core::AuditError> {
            Ok(())
        }
    }

    fn make_test_state() -> Arc<McpHandlerState> {
        let server_config = Arc::new(
            webcasa_config::ServerConfig::new(
                "127.0.0.1:0".to_string(),
                "sqlite::memory:".to_string(),
                None,
                None,
            )
            .expect("server config"),
        );
        let db = Arc::new(sea_orm::DatabaseConnection::default());
        let config_service = Arc::new(webcasa_config::ConfigService::new(server_config, db));
        Arc::new(McpHandlerState {
            virtual_cli: std::sync::OnceLock::new(),
            config_service,
            proposals: Arc::new(crate::proposal::ProposalStore::new()),
            audit_service: Arc::new(NoopAudit),
            approval_service: None,
            extensions: arc_swap::ArcSwap::from_pointee(Vec::new()),
            telemetry: Arc::new(crate::diagnostics::McpTelemetryTracker::new()),
        })
    }

    #[test]
    fn register_extension_rejects_builtin_and_duplicate_names() {
        let state = make_test_state();
        let builtin_clash = Arc::new(DummyExt {
            names: vec!["temps"],
            write_names: vec![],
        });
        assert!(state.register_extension(builtin_clash).is_err());

        let first = Arc::new(DummyExt {
            names: vec!["ext_read"],
            write_names: vec!["ext_write"],
        });
        state.register_extension(first).expect("first ext ok");

        let dup = Arc::new(DummyExt {
            names: vec!["ext_read"],
            write_names: vec![],
        });
        assert!(state.register_extension(dup).is_err());

        // Write tools only appear when write_enabled == true.
        let ro_names: Vec<String> = state
            .collect_tools(&[], false)
            .into_iter()
            .map(|t| t.name)
            .collect();
        assert!(ro_names.contains(&"ext_read".to_string()));
        assert!(!ro_names.contains(&"ext_write".to_string()));

        let rw_names: Vec<String> = state
            .collect_tools(&[], true)
            .into_iter()
            .map(|t| t.name)
            .collect();
        assert!(rw_names.contains(&"ext_write".to_string()));
    }

    #[tokio::test]
    async fn persistent_write_disabled_blocks_write_tools_even_with_write_query() {
        let state = make_test_state();
        state
            .register_extension(Arc::new(DummyExt {
                names: vec!["ext_read"],
                write_names: vec!["ext_write"],
            }))
            .expect("register ext");

        let now = chrono::Utc::now();
        let user = webcasa_entities::users::Model {
            id: 1,
            name: "Admin".to_string(),
            email: "admin@example.test".to_string(),
            password_hash: None,
            email_verified: true,
            email_verification_token: None,
            email_verification_expires: None,
            password_reset_token: None,
            password_reset_expires: None,
            deleted_at: None,
            mfa_secret: None,
            mfa_enabled: false,
            mfa_recovery_codes: None,
            must_change_password: false,
            oidc_provider_id: None,
            oidc_subject: None,
            created_at: now,
            updated_at: now,
        };
        let auth = AuthContext::new_session(user, webcasa_authz::Role::Admin);
        let metadata = RequestMetadata {
            ip_address: "127.0.0.1".to_string(),
            user_agent: "test".to_string(),
            headers: axum::http::HeaderMap::new(),
            visitor_id_cookie: None,
            session_id_cookie: None,
            base_url: "http://localhost:3000".to_string(),
            scheme: "http".to_string(),
            host: "localhost:3000".to_string(),
            is_secure: false,
        };
        let query = McpQuery {
            groups: None,
            write: Some("1".to_string()),
        };
        let list_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(serde_json::json!(1)),
            method: "tools/list".to_string(),
            params: None,
        };

        // Persistent write_enabled = false MUST hide ext_write & temps_write even with ?write=1.
        let empty_headers = axum::http::HeaderMap::new();
        let list_res = dispatch(&auth, &metadata, &empty_headers, &state, &query, false, list_req)
            .await
            .expect("tools/list");
        let names: Vec<&str> = list_res["tools"]
            .as_array()
            .expect("tools array")
            .iter()
            .filter_map(|t| t["name"].as_str())
            .collect();
        assert!(names.contains(&"ext_read"));
        assert!(!names.contains(&"ext_write"));
        assert!(!names.contains(&"webcasa_write"));
        assert!(!names.contains(&"temps_write"));

        let call_write = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(serde_json::json!(2)),
            method: "tools/call".to_string(),
            params: Some(serde_json::json!({
                "name": "ext_write",
                "arguments": {}
            })),
        };
        let err = dispatch(&auth, &metadata, &empty_headers, &state, &query, false, call_write)
            .await
            .expect_err("write tool must be blocked when persistent write_enabled is false");
        assert!(matches!(err, McpError::UnknownTool { .. }));
    }
}
