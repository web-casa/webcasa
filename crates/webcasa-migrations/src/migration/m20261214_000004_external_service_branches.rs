// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds DBaaS Phase 2 schema:
//! 1. `external_service_branches` table tracking database branches, parent
//!    lineage (`ON DELETE SET NULL` so deleting a parent never orphans child
//!    TTL tracking), lifecycle `status` (`creating` / `ready` / `reaping`),
//!    and optional TTL expiration.
//! 2. `managed_dns_*` columns on `external_service_public_endpoints` with
//!    per-column existence checks for idempotent embedded Turso/SQLite retries.

use sea_orm_migration::prelude::*;
use sea_orm_migration::sea_orm::{DatabaseBackend, Statement};

/// Cross-backend column existence check (`SchemaManager::has_column` is not
/// implemented for SQLite/Turso in SeaORM).
async fn table_has_column(
    manager: &SchemaManager<'_>,
    table: &str,
    column: &str,
) -> Result<bool, DbErr> {
    match manager.get_database_backend() {
        DatabaseBackend::Sqlite => {
            let sql = format!("PRAGMA table_info(\"{}\")", table.replace('"', "\"\""));
            let rows = manager
                .get_connection()
                .query_all_raw(Statement::from_string(DatabaseBackend::Sqlite, sql))
                .await?;
            for row in rows {
                if let Ok(name) = row.try_get::<String>("", "name") {
                    if name == column {
                        return Ok(true);
                    }
                }
            }
            Ok(false)
        }
        _ => manager.has_column(table, column).await,
    }
}

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(ExternalServiceBranches::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(ExternalServiceBranches::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::ServiceId)
                            .integer()
                            .not_null()
                            .unique_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::ParentServiceId)
                            .integer()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::BranchName)
                            .text()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::CloneMode)
                            .text()
                            .not_null()
                            .default("full"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::Status)
                            .text()
                            .not_null()
                            .default("ready"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::ExpiresAt)
                            .timestamp_with_time_zone()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::CreatedByUserId)
                            .integer()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::CreatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceBranches::UpdatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_external_service_branches_service")
                            .from(
                                ExternalServiceBranches::Table,
                                ExternalServiceBranches::ServiceId,
                            )
                            .to(ExternalServices::Table, ExternalServices::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_external_service_branches_parent")
                            .from(
                                ExternalServiceBranches::Table,
                                ExternalServiceBranches::ParentServiceId,
                            )
                            .to(ExternalServices::Table, ExternalServices::Id)
                            .on_delete(ForeignKeyAction::SetNull),
                    )
                    .to_owned(),
            )
            .await?;

        manager
            .create_index(
                Index::create()
                    .if_not_exists()
                    .name("idx_external_service_branches_parent")
                    .table(ExternalServiceBranches::Table)
                    .col(ExternalServiceBranches::ParentServiceId)
                    .to_owned(),
            )
            .await?;

        manager
            .create_index(
                Index::create()
                    .if_not_exists()
                    .unique()
                    .name("uq_external_service_branches_parent_name")
                    .table(ExternalServiceBranches::Table)
                    .col(ExternalServiceBranches::ParentServiceId)
                    .col(ExternalServiceBranches::BranchName)
                    .to_owned(),
            )
            .await?;

        manager
            .create_index(
                Index::create()
                    .if_not_exists()
                    .name("idx_external_service_branches_expires_at")
                    .table(ExternalServiceBranches::Table)
                    .col(ExternalServiceBranches::ExpiresAt)
                    .to_owned(),
            )
            .await?;

        // Check column existence explicitly so Turso/SQLite retries remain idempotent.
        let dns_cols: Vec<(&str, ColumnDef)> = vec![
            (
                "managed_dns_hostname",
                ColumnDef::new(ExternalServicePublicEndpoints::ManagedDnsHostname)
                    .text()
                    .null()
                    .to_owned(),
            ),
            (
                "managed_dns_record_type",
                ColumnDef::new(ExternalServicePublicEndpoints::ManagedDnsRecordType)
                    .text()
                    .null()
                    .to_owned(),
            ),
            (
                "managed_dns_target_ip",
                ColumnDef::new(ExternalServicePublicEndpoints::ManagedDnsTargetIp)
                    .text()
                    .null()
                    .to_owned(),
            ),
        ];
        for (col_name, mut col_def) in dns_cols {
            if !table_has_column(manager, "external_service_public_endpoints", col_name).await? {
                manager
                    .alter_table(
                        Table::alter()
                            .table(ExternalServicePublicEndpoints::Table)
                            .add_column(&mut col_def)
                            .to_owned(),
                    )
                    .await?;
            }
        }

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for (col_name, col_iden) in [
            (
                "managed_dns_target_ip",
                ExternalServicePublicEndpoints::ManagedDnsTargetIp,
            ),
            (
                "managed_dns_record_type",
                ExternalServicePublicEndpoints::ManagedDnsRecordType,
            ),
            (
                "managed_dns_hostname",
                ExternalServicePublicEndpoints::ManagedDnsHostname,
            ),
        ] {
            if table_has_column(manager, "external_service_public_endpoints", col_name).await? {
                manager
                    .alter_table(
                        Table::alter()
                            .table(ExternalServicePublicEndpoints::Table)
                            .drop_column(col_iden)
                            .to_owned(),
                    )
                    .await?;
            }
        }

        manager
            .drop_table(
                Table::drop()
                    .table(ExternalServiceBranches::Table)
                    .if_exists()
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum ExternalServiceBranches {
    Table,
    Id,
    ServiceId,
    ParentServiceId,
    BranchName,
    CloneMode,
    Status,
    ExpiresAt,
    CreatedByUserId,
    CreatedAt,
    UpdatedAt,
}

#[derive(DeriveIden)]
enum ExternalServices {
    Table,
    Id,
}

#[derive(DeriveIden)]
enum ExternalServicePublicEndpoints {
    Table,
    ManagedDnsHostname,
    ManagedDnsRecordType,
    ManagedDnsTargetIp,
}
