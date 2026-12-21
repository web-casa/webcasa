// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Coverage policy for the assistant's API tools.
//!
//! Every operation in the published OpenAPI document must be in exactly one of
//! four places: the read allowlist, the read-only-POST list, the write
//! allowlist (all in the parent module), or [`EXCLUDED`] below with the reason
//! it is withheld from the assistant. A new endpoint that is none of those
//! fails `every_operation_is_classified`, so an endpoint can no longer be
//! invisible to the assistant by accident, which is how the model came to tell
//! a user that the platform had no setting for something it did have.
//!
//! This is test-only data: moving an operation out of [`EXCLUDED`] and into an
//! allowlist is the product and security decision, and it is made in review.

use std::collections::{BTreeMap, BTreeSet, HashSet};

use super::{ai_read_allowlist, ai_read_safe_posts, ai_write_allowlist};

/// Operations withheld from the assistant, grouped by the reason they are.
pub(super) const EXCLUDED: &[(&str, &[&str])] = &[
    (
        "irreversible data loss or an availability risk; the console shows the user the plan first",
        &[
            "ExternalServiceEnablePgStatStatements",
            "admin_delete_environment_volume",
            "admin_detach_environment_volume",
            // *Make it reachable*: changes DNS records, tunnels and
            // certificates for a live address, and can take a Cloudflare token
            // again on resume. The console shows the plan and asks.
            // Recreates a managed database's container to apply new
            // healthcheck timings; it restarts briefly, and the console
            // confirms first.
            "apply_service_healthcheck",
            "cancel_data_import",
            "cancel_pg_upgrade",
            "cancel_restore_run",
            "cleanup_expired_backups",
            "delete_backup",
            "delete_connection",
            "delete_delivery_profile",
            "delete_dns_provider",
            "delete_domain",
            "delete_environment",
            "delete_environment_ip_access",
            // Starts a Compose stack on another node with empty volumes; the
            // user acknowledges the data loss in the console's Move dialog.
            "move_compose_stack",
            "delete_git_provider",
            "delete_project",
            "get_project_deletion_preview",
            "pin_deployment",
            "list_action_items",
            "delete_project_group",
            "delete_project_ip_access",
            "delete_provider_safely",
            "delete_s3_source",
            "delete_static_bundle",
            "plan_restore",
            "promote_cluster_member",
            // Drops the asset versions the proxy keeps for pages still open
            // on an older deployment, which then fail to load their scripts;
            // the console asks before purging.
            "purge_asset_cache",
            "purge_environment_asset_cache",
            "put_environment_ip_access",
            "put_project_ip_access",
            "recreate_from_workload_spec",
            "remove_cluster_member",
            "repointContinuousArchiveSource",
            "retry_pg_upgrade",
            "rollback_pg_upgrade",
            // Makes every environment publicly reachable under a tunnel's zone
            // and publishes DNS records; a user decision behind step-up.
            "set_project_hosting",
            "start_data_import",
            "start_pg_upgrade",
            "start_restore",
            "teardown_deployment",
            "teardown_environment",
            "upgrade_project_service_template",
            "upgrade_service",
        ],
    ),
    (
        "serving private addresses from this machine changes which network the proxy answers on; the operator decides it in the console or CLI",
        &["delete_private_ingress", "put_private_ingress"],
    ),
    (
        "the first-run record is the operator's own progress through the welcome flow, which the console writes",
        &["update_onboarding"],
    ),
    (
        "removes monitoring silently, so a human must do it (same rule as delete_alert)",
        &[
            "ExternalServiceMetricsDeleteAlertRule",
            "NodeMetricsDeleteAlertRule",
        ],
    ),
    (
        "cluster topology and node enrollment; operator only",
        &[
            // Moves every node's overlay to a new VXLAN network ID, pausing
            // cross-node traffic until each has rebuilt; behind step-up.
            "ClusterNetworkIdChange",
            "ClusterNetworkUpdate",
            "NodePairingCancel",
            "NodePairingCreate",
            "NodeSshEnrollmentCreate",
            "NodeSshEnrollmentGet",
            "NodeSshEnrollmentList",
            "NodeSshHostKey",
            "WireguardMeshDisable",
            "WireguardMeshEnable",
            "WireguardMeshHubSet",
            "admin_attach_environment_volume",
            "admin_check_node_public_ingress",
            "admin_create_environment_volume",
            "admin_drain_node",
            "admin_remove_node",
            "admin_set_node_build_limits",
            "admin_set_node_public_ingress",
            "admin_set_node_resources",
            "admin_undrain_node",
            "admin_update_node_public_ingress_lease",
            "admin_update_node_public_ingress_settings",
            "list_peers",
        ],
    ),
    (
        "node-agent, mesh, streaming or websocket endpoint, not a tool call",
        &[
            "WireguardMeshHandshakesReport",
            "WireguardMeshRegister",
            "ack_node_state",
            "get_dns_changes",
            "mesh_enroll",
            "node_heartbeat",
            "node_instance_env",
            "plane_identity",
            "post_dns_ack",
            "read_node_state",
            "register_node",
            "stream_container_metrics",
        ],
    ),
    (
        "identity, session or API-credential management; console only",
        &[
            "activate_api_key",
            "assign_role",
            "change_password_self",
            "change_required_password",
            "cli_device_approve",
            "cli_device_deny",
            "cli_device_lookup",
            "cli_device_poll",
            "cli_device_start",
            "cli_logout",
            "createProjectSecret",
            "create_api_key",
            "create_ai_preset_api_key",
            // Log ingest keys (ADR 108 D1): creation returns the key in
            // plaintext once; revoking one cuts off a collector.
            "create_oidc_provider",
            "create_oidc_role_mapping",
            // Returns a Shield bypass token in plaintext.
            "create_shield_token",
            "create_user",
            "deactivate_api_key",
            "deleteProjectSecret",
            "delete_api_key",
            "delete_oidc_provider",
            "delete_oidc_role_mapping",
            "delete_user",
            "disable_mfa",
            "get_admin_gate",
            "get_auth_captcha_challenge",
            "list_users",
            "get_user",
            "login",
            "logout",
            "oidc_callback",
            "patch_admin_gate",
            "remove_role",
            "request_password_reset",
            "reset_password",
            "reset_user_mfa",
            "reset_user_password",
            "restore_user",
            "revoke_shield_token",
            "rotate_api_key",
            "setup_mfa",
            "start_managed_cloud_login",
            "start_oidc_login_by_slug",
            "test_oidc_provider",
            "updateProjectSecret",
            "update_api_key",
            "update_oidc_provider",
            "update_self",
            "update_user",
            "verify_and_enable_mfa",
            "verify_email",
            "verify_mfa_challenge",
            "verify_step_up",
        ],
    ),
    (
        "changes who can access the platform; a prompt injection could escalate privilege",
        &[
            "add_team_member",
            "approve_shield_proposal",
            "create_ip_access_control",
            "create_platform_shield_entry",
            "create_project_shield_entry",
            "create_team",
            "delete_ip_access_control",
            "delete_platform_shield_entry",
            "delete_project_shield_entry",
            "delete_team",
            "grant_project_access",
            "reject_shield_proposal",
            "remove_team_member",
            "revoke_project_access",
            "update_compose_security",
            "update_ingress_settings",
            "update_ip_access_control",
            "update_project_access",
            "update_platform_shield_entry",
            "update_project_shield_entry",
            "update_shield_settings",
            "update_team",
            "update_team_member_role",
        ],
    ),
    (
        "reviewed and kept out: the response carries raw, unredacted content",
        &[
            "aggregate_api_traffic",
            "get_api_traffic_proxy_log_access",
            "get_data_import",
            "get_data_import_availability",
            // Raw property values of visitors' events, e.g. the URLs they clicked.
            "get_proxy_log_by_id",
            "get_proxy_log_by_request_id",
            "get_proxy_logs",
            "list_data_imports",
            "list_shield_events",
            "list_shield_proposals",
        ],
    ),
    (
        "multipart upload, file download or binary body; not expressible as a tool call",
        &[
            "deploy_from_uploaded_source",
            "download_object",
            "get_file",
            "inspect_drop_archive",
            "upload_static_bundle",
        ],
    ),
    (
        "untyped config: a credential inside it is invisible to the secret-slot layer and would be typed into the chat; the assistant uses the typed create_*_provider / update_*_provider operations, whose credentials are SecretString",
        &["create_notification_provider", "update_notification_provider"],
    ),
    (
        "replaces a Git connection's token by id without binding the connection to the caller, unlike the repository operations; it stays in the console until the service scopes it",
        &["update_connection_token"],
    ),
    (
        "payload carries a credential; it must be entered in the console until sealed secret input exists",
        &[
            "createHttpCheck",
            "create_git_provider",
            "create_plan",
            "discover_workloads",
            "execute_import",
            "import_external_service",
            "updateHttpCheck",
            "update_project_deployment_config",
            "update_service",
            "update_settings",
        ],
    ),
    (
        "host-level operator policy or cluster edge routing, not a per-project setting",
        &[
            "admin_set_environment_workload_isolation",
            "admin_set_environment_workload_mode",
            "create_route",
            "deauthorize_discovered_route_cert",
            "delete_route",
            "get_compose_status",
            "get_public_ingress_status",
            "import_traefik_acme_json",
            "request_discovered_route_cert",
            "set_traefik_discovered_route_enabled",
            "update_route",
            "update_workload_mode",
        ],
    ),
    (
        "the node platform's own platform lifecycle and trust root; operator only",
        &[
            "check_for_update",
            "generate_join_token",
            "mint_enrollment_token",
            "refresh_route_table",
            "revoke_enrollment_token",
            "revoke_join_token",
            "rotate_cluster_ca",
            "start_update",
        ],
    ),
    (
        "response returns a plaintext secret or mints a credential",
        &[
            "create_ingress_login_grant",
            "create_sandbox_preview_session",
            "detectEnvCredential",
            "detectSecretCredential",
            "get_challenge_token",
            "get_container_environment_variable",
            "get_environment_variable_value",
            "get_resolved_environment_variable_value",
            "get_service_environment_variable",
            "get_settings",
            "issue_runtime_credentials",
            "listSecretHistory",
            "listVariableHistory",
            "mint_http_sql_token",
            "mint_postgrest_tokens",
            "mint_public_postgres_credential",
            "reveal_group_env_var",
            "reveal_notification_provider_config",
            "reveal_service_environment_variables",
            "reveal_service_parameter",
        ],
    ),
    (
        "OAuth credential replacement requires the owner's browser consent and step-up; one-time codes must not pass through the assistant",
        &["complete_connection_reauthorization", "reauthorize_connection"],
    ),
    (
        "browser OAuth callback",
        &[
            "create_gitlab_oauth_provider",
            "handle_git_provider_oauth_callback",
            "start_git_provider_oauth",
        ],
    ),
    (
        "starts a browser flow: the state it issues is a credential for the setup flow, so it must not pass through the assistant",
        &["start_github_manifest_flow"],
    ),
    (
        "static bundles and image archives need an upload the assistant cannot perform",
        &[
            "deploy_from_image_upload",
            "deploy_from_static",
            "execute_deployment_operation",
        ],
    ),
    (
        "can send data to an arbitrary external destination",
        &[
            "push_external_image",
            "send_failure_report",
            "trigger_weekly_digest",
        ],
    ),
    (
        "the console's POST form of read_entity_rows; the assistant reads rows through the GET form",
        &[
            "query_data",
        ],
    ),
    (
        "moves a domain between projects; the tool layer does not scope its source_project_id selector, so a human does it",
        &[
            "reassign_project_custom_domain",
        ],
    ),
    (
        "added on main while the assistant branch was open; withheld until it is reviewed for the assistant",
        &[
            "add_project_to_group",
            "clear_group_repository",
            "createCronMonitor",
            "create_group_env_var",
            "create_group_route",
            "create_project_group",
            "deleteCronMonitor",
            "delete_group_env_var",
            "delete_group_route",
            "external_service_backup_preflight",
            "getCronMonitor",
            "get_environment_ip_access",
            "get_group_repository",
            "get_inherited_env_vars",
            "get_instantiation",
            "get_project_compose_validation",
            "get_project_group",
            "get_project_group_by_slug",
            "get_project_group_membership",
            "get_project_ip_access",
            "get_project_runtime_health",
            "get_runtime_health",
            "import_project_services",
            "instantiate_template",
            "listCronMonitorRuns",
            "listCronMonitors",
            "list_group_env_vars",
            "get_group_env_var",
            "list_group_routes",
            "list_instantiations",
            "list_project_groups",
            "migrate_s3_service",
            "remove_project_from_group",
            "retry_instantiation",
            "run_deployment_compose_check",
            "set_group_repository",
            "set_repository_inheritance",
            "test_environment_ip_access",
            "test_project_ip_access",
            "unsilenceAlarm",
            "unsilenceSystemAlarm",
            "updateCronMonitor",
            "update_group_env_var",
            "update_project_group",
            "update_runtime_health",
        ],
    ),
    (
        "SSH action approval decisions require explicit human operator review; assistants must never approve or reject their own requests",
        &["approve_action", "reject_action"],
    ),
    (
        "AI action approval queue requires explicit human operator review; assistants must never list, approve or reject their own escalated requests",
        &["approve_ai_action", "list_ai_approvals", "reject_ai_action"],
    ),
    (
        "direct database row mutations (Studio Lite) and TTL branch registration require explicit operator confirmation and SecretsRead; not exposed to the assistant",
        &[
            "delete_service_table_row",
            "insert_service_table_row",
            "register_restored_service_branch",
            "update_service_table_row",
        ],
    ),
    (
        "security posture, deletion-lock, certificate-audit, MCP diagnostic and deploy-intent endpoints newly exported to openapi.json; withheld until reviewed for the assistant",
        &[
            "fix_security_baseline_check",
            "get_mcp_diagnostics",
            "get_pqc_runtime",
            "get_project_diagnostic_bundle",
            "get_security_baseline",
            "list_certificate_audits",
            "list_deletion_locks",
            "plan_deployment_intent",
            "probe_domain_pqc",
            "run_mcp_selftest",
            "set_deletion_lock",
        ],
    ),
    (
        "SSH target credentials, host-key probing and remote server actions are managed via the console or the dedicated Web.Casa MCP surface",
        &[
            "create_ssh_server",
            "delete_ssh_server",
            "get_ssh_server",
            "get_ssh_server_deletion_preview",
            "inspect_ssh_server",
            "list_approvals",
            "list_ssh_servers",
            "probe_host_key",
            "request_action_approval",
            "test_ssh_server_connection",
            "update_ssh_server",
        ],
    ),
    (
        "Ops memory records and embedding provider credentials are managed via the console settings and the dedicated Web.Casa MCP surface",
        &[
            "delete_ops_memory",
            "get_embedding_settings",
            "get_ops_memory_capability",
            "list_ops_memories",
            "record_ops_memory",
            "reindex_ops_memories",
            "search_ops_memories",
            "update_embedding_settings",
        ],
    ),
];

/// Allowlisted ids that are served by a plugin and so are not in the published
/// document. They are kept because the live router does serve them.
const SERVED_OUTSIDE_THE_PUBLISHED_SPEC: &[&str] = &[];

pub(super) const PUBLISHED_SPEC: &str =
    include_str!("../../../../../../apps/webcasa-cli/openapi.json");

/// `operation_id` -> upper-case HTTP method for every operation in the spec.
pub(super) fn published_operations() -> BTreeMap<String, String> {
    let doc: serde_json::Value =
        serde_json::from_str(PUBLISHED_SPEC).expect("committed openapi.json must parse");
    let mut operations = BTreeMap::new();
    let paths = doc["paths"].as_object().expect("spec has paths");
    for item in paths.values() {
        let Some(item) = item.as_object() else {
            continue;
        };
        for (method, operation) in item {
            if !matches!(method.as_str(), "get" | "post" | "put" | "patch" | "delete") {
                continue;
            }
            if let Some(id) = operation["operationId"].as_str() {
                operations.insert(id.to_string(), method.to_uppercase());
            }
        }
    }
    operations
}

fn excluded_ids() -> HashSet<&'static str> {
    EXCLUDED
        .iter()
        .flat_map(|(_, ids)| ids.iter().copied())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The one rule this module exists for. The failure message says exactly
    /// what to do, because the person who hits it just added an endpoint.
    #[test]
    fn every_operation_is_classified() {
        let reads: HashSet<String> = ai_read_allowlist().into_iter().collect();
        let safe: HashSet<String> = ai_read_safe_posts().into_iter().collect();
        let writes: HashSet<String> = ai_write_allowlist().into_iter().collect();
        let excluded = excluded_ids();

        let mut unclassified = Vec::new();
        let mut ambiguous = Vec::new();
        for (id, method) in published_operations() {
            let homes = [
                reads.contains(&id),
                safe.contains(&id),
                writes.contains(&id),
                excluded.contains(id.as_str()),
            ]
            .iter()
            .filter(|present| **present)
            .count();
            match homes {
                0 => unclassified.push(format!("{method} {id}")),
                1 => {}
                _ => ambiguous.push(format!("{method} {id}")),
            }
        }

        assert!(
            unclassified.is_empty(),
            "{} operation(s) are not classified for the assistant: {unclassified:#?}\n\
             Add each to `ai_read_allowlist`, `ai_read_safe_posts` or `ai_write_allowlist` in \
             console.rs, or to `EXCLUDED` in ai_tool_policy.rs with the reason it is withheld. \
             Reads must not return a plaintext secret; writes must not take a credential.",
            unclassified.len()
        );
        assert!(
            ambiguous.is_empty(),
            "operation(s) are in more than one place, which hides which decision is real: \
             {ambiguous:#?}"
        );
    }

    /// An allowlisted or excluded id that is not in the spec is dead weight, and
    /// is how a typo silently drops an operation.
    #[test]
    fn no_entry_refers_to_an_operation_that_does_not_exist() {
        let operations = published_operations();
        let known: BTreeSet<&str> = SERVED_OUTSIDE_THE_PUBLISHED_SPEC.iter().copied().collect();
        let mut stale = Vec::new();
        let lists = [
            ("read", ai_read_allowlist()),
            ("safe_post", ai_read_safe_posts()),
            ("write", ai_write_allowlist()),
        ];
        for (name, ids) in &lists {
            for id in ids {
                if !operations.contains_key(id) && !known.contains(id.as_str()) {
                    stale.push(format!("{name}: {id}"));
                }
            }
        }
        for id in excluded_ids() {
            if !operations.contains_key(id) {
                stale.push(format!("excluded: {id}"));
            }
        }
        assert!(
            stale.is_empty(),
            "entries that match no operation in apps/webcasa-cli/openapi.json: {stale:#?}"
        );
    }

    /// The read tool is GET-only, the safe-POST list is POST-only and the write
    /// tool never takes a GET. A mismatch silently drops the operation.
    #[test]
    fn each_list_holds_the_right_kind_of_method() {
        let operations = published_operations();
        for id in ai_read_allowlist() {
            if let Some(method) = operations.get(&id) {
                assert_eq!(
                    method, "GET",
                    "`{id}` is in the read allowlist but is {method}"
                );
            }
        }
        for id in ai_read_safe_posts() {
            if let Some(method) = operations.get(&id) {
                assert_eq!(method, "POST", "`{id}` is a safe POST but is {method}");
            }
        }
        for id in ai_write_allowlist() {
            if let Some(method) = operations.get(&id) {
                assert_ne!(
                    method, "GET",
                    "`{id}` is in the write allowlist but is a GET"
                );
            }
        }
    }

    #[test]
    fn every_exclusion_has_a_reason_and_appears_once() {
        let mut seen = HashSet::new();
        for (reason, ids) in EXCLUDED {
            assert!(
                reason.trim().len() > 10,
                "an exclusion group needs a real reason, got `{reason}`"
            );
            for id in *ids {
                assert!(seen.insert(*id), "`{id}` is excluded more than once");
            }
        }
    }

    /// Human-approval endpoints for SSH remote actions must never enter any
    /// assistant allowlist; otherwise an assistant could approve or reject its
    /// own escalated requests.
    #[test]
    fn ssh_approval_decisions_are_never_in_assistant_allowlists() {
        let reads: HashSet<String> = ai_read_allowlist().into_iter().collect();
        let safe: HashSet<String> = ai_read_safe_posts().into_iter().collect();
        let writes: HashSet<String> = ai_write_allowlist().into_iter().collect();
        let excluded = excluded_ids();

        for operation in ["approve_action", "reject_action"] {
            assert!(
                !reads.contains(operation),
                "{operation} must never be in the read allowlist"
            );
            assert!(
                !safe.contains(operation),
                "{operation} must never be in the safe-POST allowlist"
            );
            assert!(
                !writes.contains(operation),
                "{operation} must never be in the write allowlist"
            );
            assert!(
                excluded.contains(operation),
                "{operation} must remain explicitly excluded"
            );
        }
    }

    /// Prints the coverage figure. Run with `--nocapture` to see it:
    /// `cargo test -p temps-cli ai_tool_policy -- --nocapture`.
    #[test]
    fn report_coverage() {
        let operations = published_operations();
        let reads: HashSet<String> = ai_read_allowlist().into_iter().collect();
        let safe: HashSet<String> = ai_read_safe_posts().into_iter().collect();
        let writes: HashSet<String> = ai_write_allowlist().into_iter().collect();
        let total = operations.len();
        let exposed = operations
            .keys()
            .filter(|id| reads.contains(*id) || safe.contains(*id) || writes.contains(*id))
            .count();
        let withheld = excluded_ids().len();
        println!(
            "assistant API coverage: {exposed}/{total} operations exposed ({:.1}%), \
             {withheld} withheld on purpose",
            100.0 * exposed as f64 / total as f64
        );
        assert!(
            exposed + withheld >= total,
            "some operations are unaccounted for"
        );
    }
}
