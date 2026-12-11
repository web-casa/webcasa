// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Web.Casa 2.0 v0.1 baseline schema for embedded Turso Database.
//!
//! Creates every retained control-plane entity table using SQLite/Turso-native DDL,
//! plus Web.Casa lightweight summary/metrics/vector tables and essential indexes.

use sea_orm::{ColumnTrait, ColumnType, DbBackend, EntityTrait, Iterable, PrimaryKeyToColumn, Schema};
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

fn build_entity_table_stmt<E: EntityTrait>(schema: &Schema, entity: E) -> TableCreateStatement {
    let mut stmt = schema.create_table_from_entity(entity);
    stmt.if_not_exists();

    let pk_names: std::collections::HashSet<String> = E::PrimaryKey::iter()
        .map(|pk| pk.into_column().to_string())
        .collect();
    let mut default_by_col: std::collections::HashMap<String, SimpleExpr> =
        std::collections::HashMap::new();
    for col in E::Column::iter() {
        let name = col.to_string();
        if pk_names.contains(&name) {
            continue;
        }
        let col_def = col.def();
        if col_def.get_column_default().is_some() || col_def.is_null() {
            continue;
        }
        let fallback = match (entity.table_name(), name.as_str()) {
            ("project_telemetry_write_intervals", "reason") => {
                Some(SimpleExpr::Value("operator".into()))
            }
            ("sandbox_access_delivery", "operation") => {
                Some(SimpleExpr::Value("reconcile".into()))
            }
            ("sandboxes", "preview_access") => Some(SimpleExpr::Value("temps_login".into())),
            _ => match col_def.get_column_type() {
                ColumnType::Boolean => Some(SimpleExpr::Value(0i32.into())),
                ColumnType::TinyInteger
                | ColumnType::SmallInteger
                | ColumnType::Integer
                | ColumnType::BigInteger
                | ColumnType::TinyUnsigned
                | ColumnType::SmallUnsigned
                | ColumnType::Unsigned
                | ColumnType::BigUnsigned
                | ColumnType::Float
                | ColumnType::Double
                | ColumnType::Decimal(_) => Some(SimpleExpr::Value(0i32.into())),
                ColumnType::Json | ColumnType::JsonBinary => Some(SimpleExpr::Value("{}".into())),
                ColumnType::Array(_) => Some(SimpleExpr::Value("[]".into())),
                ColumnType::Timestamp
                | ColumnType::TimestampWithTimeZone
                | ColumnType::DateTime => Some(Expr::current_timestamp().into()),
                ColumnType::String(_)
                | ColumnType::Text
                | ColumnType::Char(_)
                | ColumnType::Enum { .. } => Some(SimpleExpr::Value("".into())),
                _ => None,
            },
        };
        if let Some(expr) = fallback {
            default_by_col.insert(name, expr);
        }
    }

    let mut nullable_cols: std::collections::HashMap<String, bool> =
        std::collections::HashMap::new();
    for col in E::Column::iter() {
        let def = col.def();
        nullable_cols.insert(col.to_string(), def.is_null());
    }

    let needs_fk_default = stmt
        .get_foreign_key_create_stmts()
        .iter()
        .any(|fk| fk.get_foreign_key().get_on_delete().is_none());
    let has_array_col = stmt
        .get_columns()
        .iter()
        .any(|c| matches!(c.get_column_type(), Some(ColumnType::Array(_))));

    if default_by_col.is_empty() && !needs_fk_default && !has_array_col {
        return stmt;
    }

    let mut rebuilt = Table::create();
    rebuilt.table(entity.table_ref()).if_not_exists();
    for mut col_def in stmt.get_columns().iter().cloned() {
        if matches!(col_def.get_column_type(), Some(ColumnType::Array(_))) {
            col_def.text();
        }
        let col_name = col_def.get_column_name();
        if let Some(default_expr) = default_by_col.get(&col_name) {
            col_def.default(default_expr.clone());
        }
        rebuilt.col(&mut col_def);
    }
    for idx in stmt.get_indexes() {
        rebuilt.index(&mut idx.clone());
    }
    for fk in stmt.get_foreign_key_create_stmts() {
        let mut fk_stmt = fk.clone();
        if fk_stmt.get_foreign_key().get_on_delete().is_none() {
            let from_cols = fk_stmt.get_foreign_key().get_columns();
            let all_from_nullable = !from_cols.is_empty()
                && from_cols
                    .iter()
                    .all(|c| nullable_cols.get(c).copied().unwrap_or(false));
            let action = if all_from_nullable {
                ForeignKeyAction::SetNull
            } else {
                ForeignKeyAction::Cascade
            };
            fk_stmt.on_delete(action);
        }
        rebuilt.foreign_key(&mut fk_stmt);
    }
    rebuilt
}

async fn create_entity_table<E: EntityTrait>(
    manager: &SchemaManager<'_>,
    schema: &Schema,
    entity: E,
) -> Result<(), DbErr> {
    let stmt = build_entity_table_stmt(schema, entity);
    manager.create_table(stmt).await
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        let schema = Schema::new(DbBackend::Sqlite);

        // Disable FK enforcement while creating all tables in alphabetical order.
        let _ = db.execute_unprepared("PRAGMA foreign_keys = OFF;").await;

        create_entity_table(manager, &schema, webcasa_entities::access_bundles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::access_service_audit_scopes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::access_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::access_vault_links::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::access_vault_service_history::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::access_vaults::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::acme_accounts::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::acme_orders::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::address_tailnet_principals::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::agent_run_logs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::agent_runs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ai_pending_actions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ai_provider_keys::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ai_provider_models::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ai_usage_logs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::alarms::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::analytics_ingest_keys::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::api_keys::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::audit_logs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::backup_alerts::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::backup_schedule_services::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::backup_schedules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::backups::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::challenge_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::cli_login_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::cloudflare_access_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::compose_placements::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::compose_security_legacy_migrations::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::compose_security_policies::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::compose_security_policy_changes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::compose_validation_reports::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::cron_executions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::crons::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::custom_routes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deleted_project_images::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::delivery_profiles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployment_container_logs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployment_containers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployment_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployment_jobs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployment_tokens::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::deployments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_instance_identity::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_managed_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_managed_record_states::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_name_claims::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_name_conflicts::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_query_log::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_reconciliation_runs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::dns_resolver_reports::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::domain_certificate_settings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::domain_delivery_bindings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::domain_delivery_previews::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::durable_job_deliveries::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::durable_jobs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::email_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::email_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::emails::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::env_var_environments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::env_var_history::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::env_vars::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::environment_delivery_settings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::environment_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::environments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::error_alert_fires::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::error_alert_rules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::error_events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::error_groups::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_images::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_plugin_actors::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_service_backups::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_service_health_checks::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_service_tls::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::external_services::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::functions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::funnel_steps::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::funnels::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::gate_codes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::gate_keys::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::gate_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::git_provider_connections::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::git_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::github_manifest_states::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::http_checks::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::identical_builds::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::image_ownership_identity::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ingress_access_policies::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ingress_connector_nodes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ingress_connectors::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ingress_endpoints::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ingress_login_grants::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::internal_access_grants::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::internal_access_sandbox_grants::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ip_access_control::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::ip_geolocations::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::log_saved_searches::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::managed_service_certificate_authorities::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::mesh_links::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::metric_alert_rules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::monitoring_alert_rules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::network_config::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_dns_state::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_enrollment_tokens::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_mesh_reports::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_pairings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_public_ingress::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_route_state::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::node_ssh_enrollments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::nodes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::notification_preferences::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::notification_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::notification_route_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::notification_routes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::notifications::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::oauth_states::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::oidc_login_states::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::oidc_providers::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::oidc_role_mappings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::on_demand_cert_attempts::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::performance_metrics::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::plugin_service_reservations::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::postgres_major_upgrades::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_agents::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_custom_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_data_purges::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_delivery_settings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_deployment_counters::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_dsns::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_edge_rules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_group_env_vars::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_group_members::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_group_routes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_groups::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_ip_access_rules::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_services::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_team_access::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::project_telemetry_write_intervals::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::projects::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::proxy_logs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::renewal_attempts::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::repositories::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::request_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::restore_runs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::roles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::s3_sources::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sandbox_access_authorities::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sandbox_access_delivery::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sandbox_access_services::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sandbox_service_grants::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sandboxes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::schedule_runs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::secret_compose_services::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::secret_environments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::secret_history::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::secrets::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::service_data_imports::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::service_endpoints::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::service_members::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::session_replay_events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::session_replay_sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::sessions::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::settings::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_bypass_tokens::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_observed::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_operator_entries::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_snapshots::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::shield_sources::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::source_bundles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::stateless_control_plane::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::static_asset_cache::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::static_bundles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_checks::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_incident_updates::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_incidents::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_monitors::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_page_domains::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_page_maintenance_monitors::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_page_maintenances::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_page_monitors::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::status_pages::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::surveys::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::tailnet_serve_entries::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::tailnet_serve_refs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::team_members::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::teams::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::template_instantiations::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::tls_acme_certificates::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::traefik_discovered_routes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::traefik_route_certificates::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::user_login_guards::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::user_mfa_guards::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::user_roles::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::users::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::visitor::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::vulnerabilities::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::vulnerability_scans::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::webhook_deliveries::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::webhooks::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workflow_events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workflow_runs::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workflow_steps::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workload_events::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workload_instances::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workload_volume_attachments::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workload_volumes::Entity).await?;
        create_entity_table(manager, &schema, webcasa_entities::workloads::Entity).await?;

        // Columns accessed through Sea-ORM partial-projection entities (`environment_workload_isolation`,
        // `node_resource_settings`) on `environments` and `nodes`.
        let extra_columns: &[(&str, &str, &str)] = &[
            ("environments", "workload_isolation", "TEXT NOT NULL DEFAULT 'process'"),
            ("nodes", "resource_policy", "TEXT NOT NULL DEFAULT 'best_effort'"),
            ("nodes", "system_reserved", "TEXT NOT NULL DEFAULT '{}'"),
        ];
        for (table, column, col_def) in extra_columns {
            let exists = db
                .query_one_raw(sea_orm::Statement::from_sql_and_values(
                    DbBackend::Sqlite,
                    format!("SELECT 1 AS ok FROM pragma_table_info('{table}') WHERE name = ?1"),
                    [(*column).into()],
                ))
                .await?
                .is_some();
            if !exists {
                db.execute_unprepared(&format!(
                    "ALTER TABLE \"{table}\" ADD COLUMN \"{column}\" {col_def}"
                ))
                .await?;
            }
        }

        // Web.Casa v0.1 lightweight Turso tables (metrics, proxy rollups, AI ops memory).
        let extra_ddl: &[&str] = &[
            r#"CREATE TABLE IF NOT EXISTS "proxy_log_summaries" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "bucket_start" TEXT NOT NULL,
                "project_id" INTEGER,
                "environment_id" INTEGER,
                "status_class" TEXT NOT NULL,
                "request_count" INTEGER NOT NULL DEFAULT 0,
                "error_count" INTEGER NOT NULL DEFAULT 0,
                "total_bytes" INTEGER NOT NULL DEFAULT 0,
                "avg_latency_ms" REAL NOT NULL DEFAULT 0.0,
                "updated_at" TEXT NOT NULL,
                UNIQUE("bucket_start", "project_id", "environment_id", "status_class")
            )"#,
            r#"CREATE TABLE IF NOT EXISTS "container_metric_points" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "recorded_at" TEXT NOT NULL,
                "container_id" TEXT NOT NULL,
                "project_id" INTEGER NOT NULL,
                "environment_id" INTEGER NOT NULL,
                "deployment_id" INTEGER,
                "cpu_percent" REAL NOT NULL DEFAULT 0.0,
                "memory_bytes" INTEGER NOT NULL DEFAULT 0,
                "memory_limit_bytes" INTEGER NOT NULL DEFAULT 0,
                "network_rx_bytes" INTEGER NOT NULL DEFAULT 0,
                "network_tx_bytes" INTEGER NOT NULL DEFAULT 0,
                "disk_read_bytes" INTEGER NOT NULL DEFAULT 0,
                "disk_write_bytes" INTEGER NOT NULL DEFAULT 0
            )"#,
            r#"CREATE INDEX IF NOT EXISTS idx_container_metric_points_lookup ON container_metric_points (project_id, environment_id, recorded_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_container_metric_points_container_time ON container_metric_points (container_id, recorded_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_container_metric_points_recorded_at ON container_metric_points (recorded_at)"#,
            r#"CREATE TABLE IF NOT EXISTS "metric_points" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "recorded_at" TEXT NOT NULL,
                "source_kind" TEXT NOT NULL,
                "source_id" INTEGER NOT NULL,
                "name" TEXT NOT NULL,
                "labels_json" TEXT NOT NULL DEFAULT '{}',
                "value" REAL NOT NULL DEFAULT 0.0
            )"#,
            r#"CREATE INDEX IF NOT EXISTS idx_metric_points_lookup ON metric_points (source_kind, source_id, name, recorded_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_metric_points_recorded_at ON metric_points (recorded_at)"#,
            r#"CREATE TABLE IF NOT EXISTS "ai_ops_memory" (
                "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                "project_id" INTEGER,
                "kind" TEXT NOT NULL,
                "title" TEXT NOT NULL,
                "content" TEXT NOT NULL,
                "metadata_json" TEXT,
                "embedding" F32_BLOB(384),
                "created_at" TEXT NOT NULL,
                "updated_at" TEXT NOT NULL
            )"#,
            // Raw-SQL control-plane tables not backed by Sea-ORM DeriveEntityModel
            r#"CREATE TABLE IF NOT EXISTS host_git_imports (
                provider TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS cluster_certificate_history (
                ca_key TEXT PRIMARY KEY
            )"#,
            r#"CREATE TABLE IF NOT EXISTS cluster_certificate_addresses (
                ca_key TEXT NOT NULL,
                address TEXT NOT NULL,
                PRIMARY KEY (ca_key, address)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS cron_monitors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id INTEGER NOT NULL,
                environment_id INTEGER,
                slug TEXT NOT NULL,
                config TEXT NOT NULL,
                managed_config INTEGER NOT NULL DEFAULT 0,
                enabled INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'unknown',
                consecutive_failures INTEGER NOT NULL DEFAULT 0,
                consecutive_successes INTEGER NOT NULL DEFAULT 0,
                alarm_id INTEGER,
                alarm_pending INTEGER NOT NULL DEFAULT 0,
                next_expected_at TEXT NOT NULL,
                next_check_at TEXT NOT NULL,
                last_check_in_at TEXT NOT NULL
            )"#,
            r#"CREATE TABLE IF NOT EXISTS cron_monitor_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                monitor_id INTEGER NOT NULL,
                check_in_id TEXT NOT NULL,
                status TEXT NOT NULL,
                started_at TEXT NOT NULL,
                finished_at TEXT,
                deadline_at TEXT,
                duration REAL,
                release TEXT,
                environment TEXT,
                deployment_id INTEGER,
                trace_id TEXT,
                span_id TEXT,
                UNIQUE(monitor_id, check_in_id)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS env_check_detection (
                env_var_id INTEGER PRIMARY KEY,
                observed_updated_at TEXT NOT NULL,
                retry_after TEXT
            )"#,
            r#"CREATE TABLE IF NOT EXISTS env_check_suppressions (
                env_var_id INTEGER NOT NULL,
                automatic_provider TEXT NOT NULL,
                PRIMARY KEY (env_var_id, automatic_provider)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS secret_check_detection (
                secret_id INTEGER PRIMARY KEY,
                observed_updated_at TEXT NOT NULL,
                retry_after TEXT
            )"#,
            r#"CREATE TABLE IF NOT EXISTS secret_check_suppressions (
                secret_id INTEGER NOT NULL,
                automatic_provider TEXT NOT NULL,
                PRIMARY KEY (secret_id, automatic_provider)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS project_ip_access_rule_tombstones (
                revision INTEGER PRIMARY KEY,
                rule_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                environment_id INTEGER,
                deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS node_state_changes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                node_id INTEGER,
                object_kind TEXT NOT NULL,
                object_id INTEGER NOT NULL,
                xid INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS node_state_acks (
                node_id INTEGER NOT NULL,
                object_kind TEXT NOT NULL,
                acked_xid INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (node_id, object_kind)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS node_state_retention (
                id INTEGER PRIMARY KEY,
                horizon INTEGER NOT NULL DEFAULT 0,
                swept_at TEXT
            )"#,
            r#"INSERT INTO node_state_retention (id, horizon) VALUES (1, 0) ON CONFLICT (id) DO NOTHING"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_revisions (
                id TEXT PRIMARY KEY,
                deployment_id INTEGER NOT NULL UNIQUE,
                environment_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                configuration TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_coordinator (
                singleton INTEGER PRIMARY KEY DEFAULT 1,
                owner TEXT NOT NULL,
                term INTEGER NOT NULL DEFAULT 1,
                expires_at TEXT NOT NULL
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_collections (
                node_key INTEGER PRIMARY KEY,
                coordinator TEXT NOT NULL,
                epoch INTEGER NOT NULL DEFAULT 1,
                last_success_at TEXT
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_assignments (
                id TEXT PRIMARY KEY,
                revision_id TEXT NOT NULL,
                container_record_id INTEGER NOT NULL UNIQUE,
                node_id INTEGER,
                epoch INTEGER NOT NULL DEFAULT 1,
                renewal INTEGER NOT NULL DEFAULT 0,
                last_sequence INTEGER NOT NULL DEFAULT 0,
                execution_owner TEXT,
                session TEXT,
                lease_until TEXT,
                valid_until TEXT,
                activated_at TEXT,
                retired_at TEXT,
                observed_at TEXT,
                state TEXT NOT NULL DEFAULT 'unknown',
                reason TEXT NOT NULL DEFAULT 'not_checked',
                next_reconcile_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                failure_streak INTEGER NOT NULL DEFAULT 0,
                recovery_streak INTEGER NOT NULL DEFAULT 0,
                monitoring_lost INTEGER NOT NULL DEFAULT 0,
                unknown_since TEXT DEFAULT CURRENT_TIMESTAMP,
                alarm_state TEXT NOT NULL DEFAULT 'unknown',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_alarm_outbox (
                id TEXT PRIMARY KEY,
                assignment_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ready_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                delivered_at TEXT,
                attempts INTEGER NOT NULL DEFAULT 0
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_samples (
                assignment_id TEXT NOT NULL,
                epoch INTEGER NOT NULL,
                sequence INTEGER NOT NULL,
                received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                observed_at TEXT,
                valid_until TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                state TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT 'ok',
                latency_ms INTEGER,
                PRIMARY KEY (assignment_id, epoch, sequence)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_environments (
                environment_id INTEGER PRIMARY KEY,
                revision_id TEXT,
                state TEXT NOT NULL DEFAULT 'unknown',
                reason TEXT NOT NULL DEFAULT 'not_checked',
                valid_until TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                accounted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                eligible_since TEXT,
                enabled INTEGER NOT NULL DEFAULT 1,
                paused INTEGER NOT NULL DEFAULT 0,
                required_healthy INTEGER,
                accounted_excluded INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS runtime_health_buckets (
                environment_id INTEGER NOT NULL,
                revision_id TEXT NOT NULL,
                bucket_at TEXT NOT NULL,
                healthy_seconds INTEGER NOT NULL DEFAULT 0,
                unhealthy_seconds INTEGER NOT NULL DEFAULT 0,
                unknown_seconds INTEGER NOT NULL DEFAULT 0,
                excluded_seconds INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (environment_id, revision_id, bucket_at)
            )"#,
            r#"CREATE TABLE IF NOT EXISTS service_metrics_status (
                service_id INTEGER PRIMARY KEY,
                last_collected_at TEXT,
                status TEXT NOT NULL DEFAULT 'unknown',
                error_message TEXT
            )"#,
            // Required singleton rows for control-plane startup
            r#"INSERT INTO network_config (
                id, compute_pool_cidr, subnet_prefix_len, transport, vxlan_vni, vxlan_port,
                underlay_mtu, control_plane_overlay_ready, control_plane_setup_generation,
                wireguard_enabled, wireguard_cidr, wireguard_port, mesh_hub_control_plane,
                docker_network_name, updated_at
            ) VALUES (
                1, '10.202.0.0/16', 24, 'vxlan', 42, 4789,
                1500, 0, 0,
                0, '10.201.0.0/16', 51820, 0,
                'temps0', CURRENT_TIMESTAMP
            ) ON CONFLICT (id) DO NOTHING"#,
            r#"CREATE TABLE IF NOT EXISTS route_generation (
                id INTEGER PRIMARY KEY,
                current INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS dns_generation (
                id INTEGER PRIMARY KEY,
                current INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"CREATE TABLE IF NOT EXISTS node_route_state (
                node_id INTEGER PRIMARY KEY,
                applied_generation INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"#,
            r#"INSERT INTO route_generation (id, current, updated_at) VALUES (1, 0, CURRENT_TIMESTAMP) ON CONFLICT (id) DO NOTHING"#,
            r#"INSERT INTO dns_generation (id, current, updated_at) VALUES (1, 0, CURRENT_TIMESTAMP) ON CONFLICT (id) DO NOTHING"#,
            // Required unique indexes for ON CONFLICT targets and referential integrity
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email ON users (email)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_projects_slug ON projects (slug)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_visitor_id_project ON visitor (visitor_id, project_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_request_sessions_session_id ON request_sessions (session_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_domains_domain ON domains (domain)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_tls_acme_certificates_domain ON tls_acme_certificates (domain)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_acme_orders_order_url ON acme_orders (order_url)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_dns_name_claims_fqdn ON dns_name_claims (fqdn)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_dns_name_claims_owner ON dns_name_claims (fqdn, owner_kind, owner_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_service_endpoints_triple ON service_endpoints (fqdn, record_type, target_ip)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_dns_managed_record_states_key ON dns_managed_record_states (provider_id, zone, name, record_type, controller)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_mesh_links_pair ON mesh_links (key_a, key_b)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_deployment_jobs_dep_job ON deployment_jobs (deployment_id, job_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_identical_builds_dep_job ON identical_builds (deployment_id, job_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_identical_builds_active_queue_key ON identical_builds (queue_key) WHERE state = 'building'"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_shield_observed_kind_subject ON shield_observed (kind, subject)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_shield_sources_name ON shield_sources (name)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_user_mfa_guards_user_id ON user_mfa_guards (user_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_compose_validation_reports_project_id ON compose_validation_reports (project_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_compose_security_policies_project_id ON compose_security_policies (project_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_compose_placements_environment_id ON compose_placements (environment_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_environment_delivery_settings_environment_id ON environment_delivery_settings (environment_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_node_mesh_reports_node_id ON node_mesh_reports (node_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_node_public_ingress_node_id ON node_public_ingress (node_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_workload_volume_attachments_volume_id ON workload_volume_attachments (volume_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_cron_executions_workflow_run_id ON cron_executions (workflow_run_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_traefik_discovered_routes_host ON traefik_discovered_routes (host)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_domain_certificate_settings_domain_id ON domain_certificate_settings (domain_id)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_managed_service_ca_purpose ON managed_service_certificate_authorities (purpose)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_cron_monitors_scope ON cron_monitors (project_id, COALESCE(environment_id, 0), slug)"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_project_ip_access_rules_scope ON project_ip_access_rules (project_id, COALESCE(environment_id, 0))"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_http_checks_automatic_env ON http_checks (env_var_id) WHERE automatic_provider IS NOT NULL"#,
            r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_http_checks_automatic_secret ON http_checks (secret_id) WHERE automatic_provider IS NOT NULL"#,
            // Essential lookup indexes for control-plane queries
            r#"CREATE INDEX IF NOT EXISTS idx_environments_project_slug ON environments (project_id, slug)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_deployments_project_env ON deployments (project_id, environment_id, created_at)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_external_services_name ON external_services (name)"#,
            r#"CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at)"#,
        ];

        for stmt in extra_ddl {
            db.execute_unprepared(stmt).await?;
        }

        let _ = db.execute_unprepared("PRAGMA foreign_keys = ON;").await;
        Ok(())
    }

    async fn down(&self, _manager: &SchemaManager) -> Result<(), DbErr> {
        Ok(())
    }
}
