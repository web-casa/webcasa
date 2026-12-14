// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds DBaaS Phase 3A schema: `external_service_api_gateways` table storing
//! per-service PostgREST auto-REST sidecar configuration (encrypted secrets,
//! CORS allowlist, row caps, anonymous-access guard) and Edge / Serverless
//! HTTP SQL gateway configuration (hashed bearer token, explicit read_only vs
//! read_write mode, dedicated PG role credentials, timeout & row limits).

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(ExternalServiceApiGateways::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::ServiceId)
                            .integer()
                            .not_null()
                            .unique_key(),
                    )
                    // ── PostgREST Auto REST API ──
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestEnabled)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestAllowUnauthenticated)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestSchemas)
                            .text()
                            .not_null()
                            .default("public"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestAnonRole)
                            .text()
                            .not_null()
                            .default("wc_anon"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestAuthenticatorRole)
                            .text()
                            .not_null()
                            .default("wc_authenticator"),
                    )
                    .col(
                        ColumnDef::new(
                            ExternalServiceApiGateways::PostgrestAuthenticatorPasswordEncrypted,
                        )
                        .text()
                        .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestJwtSecretEncrypted)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestMaxRows)
                            .integer()
                            .not_null()
                            .default(1000),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestContainerId)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::PostgrestListenPort)
                            .integer()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::CorsAllowedOrigins)
                            .text()
                            .not_null()
                            .default("[]"),
                    )
                    // ── Edge / Serverless HTTP SQL Gateway ──
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlEnabled)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlMode)
                            .text()
                            .not_null()
                            .default("read_only"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlTokenHash)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlTokenPrefix)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlRoleName)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlRolePasswordEncrypted)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlStatementTimeoutMs)
                            .integer()
                            .not_null()
                            .default(10000),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::HttpSqlMaxRows)
                            .integer()
                            .not_null()
                            .default(1000),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::AllowedCidrs)
                            .text()
                            .not_null()
                            .default("[]"),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::CreatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .col(
                        ColumnDef::new(ExternalServiceApiGateways::UpdatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_external_service_api_gateways_service")
                            .from(
                                ExternalServiceApiGateways::Table,
                                ExternalServiceApiGateways::ServiceId,
                            )
                            .to(ExternalServices::Table, ExternalServices::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(
                Table::drop()
                    .table(ExternalServiceApiGateways::Table)
                    .if_exists()
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum ExternalServiceApiGateways {
    Table,
    Id,
    ServiceId,
    PostgrestEnabled,
    PostgrestAllowUnauthenticated,
    PostgrestSchemas,
    PostgrestAnonRole,
    PostgrestAuthenticatorRole,
    PostgrestAuthenticatorPasswordEncrypted,
    PostgrestJwtSecretEncrypted,
    PostgrestMaxRows,
    PostgrestContainerId,
    PostgrestListenPort,
    CorsAllowedOrigins,
    HttpSqlEnabled,
    HttpSqlMode,
    HttpSqlTokenHash,
    HttpSqlTokenPrefix,
    HttpSqlRoleName,
    HttpSqlRolePasswordEncrypted,
    HttpSqlStatementTimeoutMs,
    HttpSqlMaxRows,
    AllowedCidrs,
    CreatedAt,
    UpdatedAt,
}

#[derive(DeriveIden)]
enum ExternalServices {
    Table,
    Id,
}
