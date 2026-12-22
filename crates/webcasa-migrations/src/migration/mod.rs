// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

pub use sea_orm_migration::prelude::*;

mod m20261204_000001_webcasa_v01_baseline;
mod m20261204_000002_webcasa_v01_runtime_health_and_builds;
mod m20261204_000003_webcasa_ssh_and_ai_memory;
mod m20261207_000001_ssh_deployment_targets;
mod m20261207_000002_ssh_phase2_compose_and_settings;
mod m20261208_000001_repair_legacy_automatic_http_checks;
mod m20261209_000001_deployment_pinned;
pub(crate) mod m20261209_000002_backfill_custom_domain_audience;
mod m20261213_000001_ai_action_approvals;
mod m20261213_000002_security_baseline_and_deletion_locks;
mod m20261214_000001_api_key_mcp_autonomy;
mod m20261214_000002_external_service_public_endpoints;
mod m20261214_000003_public_endpoint_pooler;
mod m20261214_000004_external_service_branches;
mod m20261214_000005_dbaas_api_gateway;
pub(crate) mod m20261221_000001_ingress_endpoints_and_secret_history;
mod m20261222_000001_proxy_logs_timestamp_index;

pub struct Migrator;

#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![
            Box::new(m20261204_000001_webcasa_v01_baseline::Migration),
            Box::new(m20261204_000002_webcasa_v01_runtime_health_and_builds::Migration),
            Box::new(m20261204_000003_webcasa_ssh_and_ai_memory::Migration),
            Box::new(m20261207_000001_ssh_deployment_targets::Migration),
            Box::new(m20261207_000002_ssh_phase2_compose_and_settings::Migration),
            Box::new(m20261208_000001_repair_legacy_automatic_http_checks::Migration),
            Box::new(m20261209_000001_deployment_pinned::Migration),
            Box::new(m20261209_000002_backfill_custom_domain_audience::Migration),
            Box::new(m20261213_000001_ai_action_approvals::Migration),
            Box::new(m20261213_000002_security_baseline_and_deletion_locks::Migration),
            Box::new(m20261214_000001_api_key_mcp_autonomy::Migration),
            Box::new(m20261214_000002_external_service_public_endpoints::Migration),
            Box::new(m20261214_000003_public_endpoint_pooler::Migration),
            Box::new(m20261214_000004_external_service_branches::Migration),
            Box::new(m20261214_000005_dbaas_api_gateway::Migration),
            Box::new(m20261221_000001_ingress_endpoints_and_secret_history::Migration),
            Box::new(m20261222_000001_proxy_logs_timestamp_index::Migration),
        ]
    }
}
