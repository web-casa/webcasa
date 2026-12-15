// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Bounded in-memory MCP & Skills connection telemetry and in-process
//! component diagnostics.

use std::collections::HashMap;
use std::sync::{Arc, RwLock};
use std::time::Instant;

use axum::{extract::State, http::HeaderMap, response::IntoResponse, Extension, Json};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa::{OpenApi, ToSchema};

use webcasa_authz::{permission_guard, RequireAuth};
use webcasa_core::{problemdetails::Problem, RequestMetadata};

use crate::error::McpError;
use crate::handlers::{execute_selftest_read_tool, handle_initialize_for_selftest};
use crate::McpHandlerState;

/// Hard upper bound on tracked `(user_id, key_id)` buckets in memory
/// (1 vCPU / 2 GB friendly).
const MAX_TRACKED_ENTRIES: usize = 1000;

/// Maximum input bytes scanned before sanitization to bound CPU cost.
const MAX_RAW_SCAN_BYTES: usize = 256;

/// Maximum length accepted for client / tool / skill strings stored in memory.
const MAX_LABEL_LEN: usize = 64;

/// Per-user MCP handshake, tool call, and self-reported skill telemetry snapshot.
#[derive(Debug, Clone, Default, Serialize, Deserialize, ToSchema)]
pub struct UserMcpTelemetry {
    pub last_initialize_at: Option<DateTime<Utc>>,
    pub last_client_name: Option<String>,
    pub last_client_version: Option<String>,
    pub last_tools_list_at: Option<DateTime<Utc>>,
    pub last_tool_call_at: Option<DateTime<Utc>>,
    pub last_tool_name: Option<String>,
    pub last_tool_error_at: Option<DateTime<Utc>>,
    pub last_write_enabled: bool,
    pub last_key_id: Option<i32>,
    pub last_skill_seen_at: Option<DateTime<Utc>>,
    pub last_skill_name: Option<String>,
    pub total_initialize_count: u64,
    pub total_tool_calls: u64,
    pub total_tool_errors: u64,
    #[serde(skip)]
    last_activity_at: Option<DateTime<Utc>>,
}

/// Bounded in-memory tracker recording live MCP & Skill activity per
/// `(user_id, key_id)` bucket so concurrent API keys for the same user never
/// overwrite or leak each other's telemetry.
#[derive(Debug, Default)]
pub struct McpTelemetryTracker {
    entries: RwLock<HashMap<(i32, Option<i32>), UserMcpTelemetry>>,
}

impl McpTelemetryTracker {
    pub fn new() -> Self {
        Self::default()
    }

    /// Return telemetry scoped to `caller_key_id`.
    /// - When `caller_key_id` is `Some(kid)`, only that exact `(user_id, Some(kid))` bucket is returned.
    /// - When `caller_key_id` is `None` (interactive console session), all buckets belonging to
    ///   `user_id` are aggregated into a single overview.
    pub fn snapshot(&self, user_id: i32, caller_key_id: Option<i32>) -> Option<UserMcpTelemetry> {
        let map = self.entries.read().ok()?;
        if let Some(kid) = caller_key_id {
            return map.get(&(user_id, Some(kid))).cloned();
        }
        let mut merged: Option<UserMcpTelemetry> = None;
        for ((uid, _), entry) in map.iter() {
            if *uid != user_id {
                continue;
            }
            match &mut merged {
                None => merged = Some(entry.clone()),
                Some(acc) => {
                    acc.total_initialize_count = acc
                        .total_initialize_count
                        .saturating_add(entry.total_initialize_count);
                    acc.total_tool_calls = acc
                        .total_tool_calls
                        .saturating_add(entry.total_tool_calls);
                    acc.total_tool_errors = acc
                        .total_tool_errors
                        .saturating_add(entry.total_tool_errors);
                    if entry.last_initialize_at > acc.last_initialize_at {
                        acc.last_initialize_at = entry.last_initialize_at;
                        if entry.last_client_name.is_some() {
                            acc.last_client_name = entry.last_client_name.clone();
                        }
                        if entry.last_client_version.is_some() {
                            acc.last_client_version = entry.last_client_version.clone();
                        }
                    }
                    if entry.last_tools_list_at > acc.last_tools_list_at {
                        acc.last_tools_list_at = entry.last_tools_list_at;
                    }
                    if entry.last_tool_call_at > acc.last_tool_call_at {
                        acc.last_tool_call_at = entry.last_tool_call_at;
                        if entry.last_tool_name.is_some() {
                            acc.last_tool_name = entry.last_tool_name.clone();
                        }
                    }
                    if entry.last_tool_error_at > acc.last_tool_error_at {
                        acc.last_tool_error_at = entry.last_tool_error_at;
                    }
                    if entry.last_skill_seen_at > acc.last_skill_seen_at {
                        acc.last_skill_seen_at = entry.last_skill_seen_at;
                        if entry.last_skill_name.is_some() {
                            acc.last_skill_name = entry.last_skill_name.clone();
                        }
                    }
                    if entry.last_activity_at > acc.last_activity_at {
                        acc.last_activity_at = entry.last_activity_at;
                        acc.last_write_enabled = entry.last_write_enabled;
                        if entry.last_key_id.is_some() {
                            acc.last_key_id = entry.last_key_id;
                        }
                    }
                }
            }
        }
        merged
    }

    pub fn record_initialize(
        &self,
        user_id: i32,
        key_id: Option<i32>,
        client_name: Option<&str>,
        client_version: Option<&str>,
        write_enabled: bool,
        skill_source: Option<String>,
    ) {
        let clean_name = client_name.and_then(sanitize_label);
        let clean_ver = client_version.and_then(sanitize_label);
        let now = Utc::now();
        self.mutate_entry(user_id, key_id, now, |entry| {
            entry.last_initialize_at = Some(now);
            entry.total_initialize_count = entry.total_initialize_count.saturating_add(1);
            if let Some(name) = clean_name {
                entry.last_client_name = Some(name);
            }
            if let Some(ver) = clean_ver {
                entry.last_client_version = Some(ver);
            }
            entry.last_write_enabled = write_enabled;
            if key_id.is_some() {
                entry.last_key_id = key_id;
            }
            if let Some(skill) = skill_source {
                entry.last_skill_seen_at = Some(now);
                entry.last_skill_name = Some(skill);
            }
        });
    }

    pub fn record_tools_list(
        &self,
        user_id: i32,
        key_id: Option<i32>,
        write_enabled: bool,
        skill_source: Option<String>,
    ) {
        let now = Utc::now();
        self.mutate_entry(user_id, key_id, now, |entry| {
            entry.last_tools_list_at = Some(now);
            entry.last_write_enabled = write_enabled;
            if key_id.is_some() {
                entry.last_key_id = key_id;
            }
            if let Some(skill) = skill_source {
                entry.last_skill_seen_at = Some(now);
                entry.last_skill_name = Some(skill);
            }
        });
    }

    pub fn record_tool_call_success(
        &self,
        user_id: i32,
        key_id: Option<i32>,
        tool_name: &str,
        write_enabled: bool,
        skill_source: Option<String>,
    ) {
        let clean_tool = sanitize_label(tool_name);
        let now = Utc::now();
        self.mutate_entry(user_id, key_id, now, |entry| {
            entry.last_tool_call_at = Some(now);
            entry.total_tool_calls = entry.total_tool_calls.saturating_add(1);
            if let Some(tool) = clean_tool {
                entry.last_tool_name = Some(tool);
            }
            entry.last_write_enabled = write_enabled;
            if key_id.is_some() {
                entry.last_key_id = key_id;
            }
            if let Some(skill) = skill_source {
                entry.last_skill_seen_at = Some(now);
                entry.last_skill_name = Some(skill);
            }
        });
    }

    pub fn record_tool_call_failure(&self, user_id: i32, key_id: Option<i32>) {
        let now = Utc::now();
        self.mutate_entry(user_id, key_id, now, |entry| {
            entry.last_tool_error_at = Some(now);
            entry.total_tool_errors = entry.total_tool_errors.saturating_add(1);
            if key_id.is_some() {
                entry.last_key_id = key_id;
            }
        });
    }

    fn mutate_entry<F>(&self, user_id: i32, key_id: Option<i32>, now: DateTime<Utc>, f: F)
    where
        F: FnOnce(&mut UserMcpTelemetry),
    {
        let Ok(mut map) = self.entries.write() else {
            return;
        };
        let bucket = (user_id, key_id);
        if !map.contains_key(&bucket) && map.len() >= MAX_TRACKED_ENTRIES {
            if let Some((&oldest_key, _)) = map.iter().min_by_key(|(_, v)| v.last_activity_at) {
                map.remove(&oldest_key);
            }
        }
        let entry = map.entry(bucket).or_default();
        entry.last_activity_at = Some(now);
        f(entry);
    }
}

fn sanitize_label(raw: &str) -> Option<String> {
    let prefix = if raw.len() > MAX_RAW_SCAN_BYTES {
        let mut end = MAX_RAW_SCAN_BYTES;
        while end > 0 && !raw.is_char_boundary(end) {
            end -= 1;
        }
        &raw[..end]
    } else {
        raw
    };
    let trimmed = prefix.trim();
    if trimmed.is_empty() {
        return None;
    }
    let clean: String = trimmed
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | ':' | '/' | ' '))
        .take(MAX_LABEL_LEN)
        .collect();
    let clean = clean.trim().to_string();
    if clean.is_empty() {
        None
    } else {
        Some(clean)
    }
}

/// Detect whether an MCP request declared an explicit `X-WebCasa-Skill`
/// header or a known AI agent / CLI client (`clientInfo.name` / `User-Agent`).
/// Note: these identifiers are self-reported by the caller.
pub fn detect_skill_source(
    headers: &HeaderMap,
    client_name: Option<&str>,
    user_agent: Option<&str>,
) -> Option<String> {
    if let Some(explicit) = headers
        .get("x-webcasa-skill")
        .and_then(|v| v.to_str().ok())
        .and_then(sanitize_label)
    {
        return Some(explicit);
    }

    const KNOWN_AGENTS: &[(&str, &str)] = &[
        ("webcasa-cli", "webcasa-cli"),
        ("claude-code", "claude-code"),
        ("claude-desktop", "claude-desktop"),
        ("codex", "codex"),
        ("cursor", "cursor"),
        ("windsurf", "windsurf"),
        ("antigravity", "antigravity"),
        ("opencode", "opencode"),
        ("vscode", "vscode"),
        ("zed", "zed"),
    ];

    for candidate in [client_name, user_agent].into_iter().flatten() {
        let bounded = if candidate.len() > MAX_RAW_SCAN_BYTES {
            let mut end = MAX_RAW_SCAN_BYTES;
            while end > 0 && !candidate.is_char_boundary(end) {
                end -= 1;
            }
            &candidate[..end]
        } else {
            candidate
        };
        let lower = bounded.to_ascii_lowercase();
        for (needle, canonical) in KNOWN_AGENTS {
            if lower.contains(needle) {
                return Some((*canonical).to_string());
            }
        }
    }

    None
}

/// Diagnostics overview returned by `GET /api/ai/mcp/diagnostics`.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct McpDiagnosticsResponse {
    pub mcp_enabled: bool,
    pub write_enabled: bool,
    pub approval_queue_registered: bool,
    pub read_tool_count: usize,
    /// Number of additional tools advertised only when write mode is enabled.
    pub write_only_tool_count: usize,
    pub extension_count: usize,
    pub extension_tool_names: Vec<String>,
    pub user_telemetry: Option<UserMcpTelemetry>,
    pub setup_path: String,
}

/// Individual check step inside `POST /api/ai/mcp/selftest`.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct McpSelfTestStep {
    pub id: String,
    pub label: String,
    pub passed: bool,
    pub skipped: bool,
    pub latency_ms: u64,
    pub detail: String,
}

/// Result of `POST /api/ai/mcp/selftest`.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct McpSelfTestResponse {
    pub passed: bool,
    pub checked_at: DateTime<Utc>,
    pub total_latency_ms: u64,
    pub steps: Vec<McpSelfTestStep>,
}

#[derive(OpenApi)]
#[openapi(
    paths(get_mcp_diagnostics, run_mcp_selftest),
    components(schemas(
        UserMcpTelemetry,
        McpDiagnosticsResponse,
        McpSelfTestStep,
        McpSelfTestResponse
    )),
    tags((name = "MCP Diagnostics", description = "MCP & Skills connection telemetry and in-process component diagnostics"))
)]
pub struct McpDiagnosticsApiDoc;

/// `GET /api/ai/mcp/diagnostics` — live MCP server readiness and per-user
/// handshake / tool-call / declared-skill telemetry.
#[utoipa::path(
    tag = "MCP Diagnostics",
    get,
    path = "/ai/mcp/diagnostics",
    responses(
        (status = 200, description = "MCP diagnostics snapshot", body = McpDiagnosticsResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Insufficient permissions"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_mcp_diagnostics(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<McpHandlerState>>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, SettingsRead);

    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;

    let read_tools = state.collect_tools(&[], false);
    let write_tools = state.collect_tools(&[], true);
    let write_only_tool_count = write_tools.len().saturating_sub(read_tools.len());
    let exts = state.extensions.load();
    let mut extension_tool_names = Vec::new();
    for ext in exts.iter() {
        for tool in ext.tools(true) {
            extension_tool_names.push(tool.name);
        }
    }

    // Scope personal telemetry: interactive sessions see an aggregated view
    // across their own buckets; API-key callers only see their own key bucket.
    let caller_key_id = auth.api_key_info().map(|(_, id)| id);
    let user_telemetry = state.telemetry.snapshot(auth.user_id(), caller_key_id);

    let response = McpDiagnosticsResponse {
        mcp_enabled: settings.mcp_server.enabled,
        write_enabled: settings.mcp_server.is_write_enabled(),
        approval_queue_registered: state.approval_service.is_some(),
        read_tool_count: read_tools.len(),
        write_only_tool_count,
        extension_count: exts.len(),
        extension_tool_names,
        user_telemetry,
        setup_path: "/settings/mcp-server".to_string(),
    };

    Ok(Json(response))
}

/// `POST /api/ai/mcp/selftest` — run an in-process MCP component check
/// (`feature_flag` -> `initialize` -> `tools/list` -> read-only `webcasa --help`
/// -> `approval_queue`). Short-circuits dependent steps when MCP is disabled.
#[utoipa::path(
    tag = "MCP Diagnostics",
    post,
    path = "/ai/mcp/selftest",
    responses(
        (status = 200, description = "In-process MCP self-test result", body = McpSelfTestResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Insufficient permissions"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn run_mcp_selftest(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<McpHandlerState>>,
    Extension(metadata): Extension<RequestMetadata>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, SettingsRead);

    let overall_start = Instant::now();
    let mut steps = Vec::with_capacity(5);

    // Step 1: Feature flag & write gate
    let step1_start = Instant::now();
    let settings = state
        .config_service
        .get_settings()
        .await
        .map_err(|e| McpError::Config(e.to_string()))?;
    let mcp_enabled = settings.mcp_server.enabled;
    let write_enabled = settings.mcp_server.is_write_enabled();
    steps.push(McpSelfTestStep {
        id: "feature_flag".to_string(),
        label: "MCP Server Feature Flag".to_string(),
        passed: mcp_enabled,
        skipped: false,
        latency_ms: step1_start.elapsed().as_millis() as u64,
        detail: if mcp_enabled {
            if write_enabled {
                "MCP enabled (read + write gate open for ?write=1)".to_string()
            } else {
                "MCP enabled (read-only mode; write gate disabled)".to_string()
            }
        } else {
            "MCP server is disabled in Settings -> MCP Server (/settings/mcp-server)".to_string()
        },
    });

    if !mcp_enabled {
        for (id, label) in [
            ("initialize", "MCP JSON-RPC Initialize"),
            ("tools_list", "MCP Tool Discovery"),
            ("read_tool_call", "Read-Only Tool Execution"),
            ("approval_queue", "AI Approval Queue Registration"),
        ] {
            steps.push(McpSelfTestStep {
                id: id.to_string(),
                label: label.to_string(),
                passed: false,
                skipped: true,
                latency_ms: 0,
                detail: "Skipped because MCP server is disabled".to_string(),
            });
        }
        return Ok(Json(McpSelfTestResponse {
            passed: false,
            checked_at: Utc::now(),
            total_latency_ms: overall_start.elapsed().as_millis() as u64,
            steps,
        }));
    }

    // Step 2: Protocol initialize handshake
    let step2_start = Instant::now();
    match handle_initialize_for_selftest() {
        Ok(init) => steps.push(McpSelfTestStep {
            id: "initialize".to_string(),
            label: "MCP JSON-RPC Initialize".to_string(),
            passed: true,
            skipped: false,
            latency_ms: step2_start.elapsed().as_millis() as u64,
            detail: format!(
                "Protocol {} ({} {})",
                init.protocol_version, init.server_info.name, init.server_info.version
            ),
        }),
        Err(e) => steps.push(McpSelfTestStep {
            id: "initialize".to_string(),
            label: "MCP JSON-RPC Initialize".to_string(),
            passed: false,
            skipped: false,
            latency_ms: step2_start.elapsed().as_millis() as u64,
            detail: e.to_string(),
        }),
    }

    // Step 3: Tool discovery (built-in + extensions)
    let step3_start = Instant::now();
    let read_tools = state.collect_tools(&[], false);
    let write_tools = state.collect_tools(&[], true);
    let write_only_count = write_tools.len().saturating_sub(read_tools.len());
    let ext_count = state.extensions.load().len();
    let tools_ok = !read_tools.is_empty();
    steps.push(McpSelfTestStep {
        id: "tools_list".to_string(),
        label: "MCP Tool Discovery".to_string(),
        passed: tools_ok,
        skipped: false,
        latency_ms: step3_start.elapsed().as_millis() as u64,
        detail: format!(
            "{} read tools, +{} write-only tools, {} extension provider(s) registered",
            read_tools.len(),
            write_only_count,
            ext_count
        ),
    });

    // Step 4: Read-only tool execution (`webcasa --help`)
    let step4_start = Instant::now();
    match execute_selftest_read_tool(&auth, &metadata, &state).await {
        Ok(summary) => steps.push(McpSelfTestStep {
            id: "read_tool_call".to_string(),
            label: "Read-Only Tool Execution".to_string(),
            passed: true,
            skipped: false,
            latency_ms: step4_start.elapsed().as_millis() as u64,
            detail: summary,
        }),
        Err(err) => steps.push(McpSelfTestStep {
            id: "read_tool_call".to_string(),
            label: "Read-Only Tool Execution".to_string(),
            passed: false,
            skipped: false,
            latency_ms: step4_start.elapsed().as_millis() as u64,
            detail: err.to_string(),
        }),
    }

    // Step 5: Out-of-band human approval queue registration & DB reachability
    let step5_start = Instant::now();
    match state.approval_service.as_ref() {
        Some(approval_service) => match approval_service
            .list_approvals(&auth, Some("pending"), 1, 1)
            .await
        {
            Ok(list) => steps.push(McpSelfTestStep {
                id: "approval_queue".to_string(),
                label: "AI Approval Queue Registration".to_string(),
                passed: true,
                skipped: false,
                latency_ms: step5_start.elapsed().as_millis() as u64,
                detail: format!(
                    "AiApprovalService registered and reachable ({} pending approval(s))",
                    list.total
                ),
            }),
            Err(err) => steps.push(McpSelfTestStep {
                id: "approval_queue".to_string(),
                label: "AI Approval Queue Registration".to_string(),
                passed: false,
                skipped: false,
                latency_ms: step5_start.elapsed().as_millis() as u64,
                detail: format!("AiApprovalService query failed: {err}"),
            }),
        },
        None => steps.push(McpSelfTestStep {
            id: "approval_queue".to_string(),
            label: "AI Approval Queue Registration".to_string(),
            passed: false,
            skipped: false,
            latency_ms: step5_start.elapsed().as_millis() as u64,
            detail: "AiApprovalService is not registered; guarded writes will fail closed"
                .to_string(),
        }),
    }

    let passed = steps.iter().all(|s| s.passed);
    Ok(Json(McpSelfTestResponse {
        passed,
        checked_at: Utc::now(),
        total_latency_ms: overall_start.elapsed().as_millis() as u64,
        steps,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn detect_skill_source_prefers_explicit_header_and_falls_back_to_known_clients() {
        let mut headers = HeaderMap::new();
        headers.insert("x-webcasa-skill", HeaderValue::from_static("webcasa/v2"));
        assert_eq!(
            detect_skill_source(&headers, Some("claude-code"), Some("curl/8.0")),
            Some("webcasa/v2".to_string())
        );

        let empty = HeaderMap::new();
        assert_eq!(
            detect_skill_source(&empty, Some("Claude-Code-CLI"), None),
            Some("claude-code".to_string())
        );
        assert_eq!(
            detect_skill_source(&empty, None, Some("webcasa-cli/2.0.0")),
            Some("webcasa-cli".to_string())
        );
        assert_eq!(
            detect_skill_source(&empty, Some("custom-script"), Some("reqwest/0.12")),
            None
        );
    }

    #[test]
    fn telemetry_tracker_records_success_failure_and_evicts_oldest_at_cap() {
        let tracker = McpTelemetryTracker::new();
        tracker.record_initialize(
            7,
            Some(42),
            Some("cursor"),
            Some("1.2.3"),
            true,
            Some("cursor".to_string()),
        );
        tracker.record_tools_list(7, Some(42), true, None);
        tracker.record_tool_call_failure(7, Some(42));
        let after_fail = tracker
            .snapshot(7, Some(42))
            .expect("user telemetry present");
        assert!(after_fail.last_tool_call_at.is_none());
        assert!(after_fail.last_tool_error_at.is_some());
        assert_eq!(after_fail.total_tool_errors, 1);

        tracker.record_tool_call_success(
            7,
            Some(42),
            "webcasa",
            true,
            Some("webcasa".to_string()),
        );
        let snap = tracker
            .snapshot(7, Some(42))
            .expect("user telemetry present");
        assert!(snap.last_tool_call_at.is_some());
        assert_eq!(snap.last_tool_name.as_deref(), Some("webcasa"));
        assert_eq!(snap.total_tool_calls, 1);

        // Fill beyond MAX_TRACKED_ENTRIES and assert bounded size + eviction.
        for uid in 1000..(1000 + MAX_TRACKED_ENTRIES as i32 + 5) {
            tracker.record_tools_list(uid, None, false, None);
        }
        let len = tracker.entries.read().expect("lock").len();
        assert_eq!(len, MAX_TRACKED_ENTRIES);
    }

    #[test]
    fn telemetry_tracker_isolates_multiple_api_keys_for_same_user() {
        let tracker = McpTelemetryTracker::new();
        tracker.record_initialize(9, Some(101), Some("cursor"), Some("1.0"), false, None);
        tracker.record_tool_call_success(9, Some(101), "projects", false, None);

        tracker.record_initialize(9, Some(202), Some("claude-code"), Some("2.0"), true, None);
        tracker.record_tool_call_success(9, Some(202), "deployments", true, None);
        tracker.record_tool_call_failure(9, Some(202));

        let key_101 = tracker.snapshot(9, Some(101)).expect("key 101 bucket");
        assert_eq!(key_101.last_client_name.as_deref(), Some("cursor"));
        assert_eq!(key_101.last_tool_name.as_deref(), Some("projects"));
        assert_eq!(key_101.total_tool_calls, 1);
        assert_eq!(key_101.total_tool_errors, 0);

        let key_202 = tracker.snapshot(9, Some(202)).expect("key 202 bucket");
        assert_eq!(key_202.last_client_name.as_deref(), Some("claude-code"));
        assert_eq!(key_202.last_tool_name.as_deref(), Some("deployments"));
        assert_eq!(key_202.total_tool_calls, 1);
        assert_eq!(key_202.total_tool_errors, 1);

        assert!(tracker.snapshot(9, Some(303)).is_none());

        let interactive = tracker.snapshot(9, None).expect("aggregated user snapshot");
        assert_eq!(interactive.total_initialize_count, 2);
        assert_eq!(interactive.total_tool_calls, 2);
        assert_eq!(interactive.total_tool_errors, 1);
    }
}
