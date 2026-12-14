// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds DBaaS Phase 1A tables for controlled public database endpoints:
//! - `external_service_public_endpoints`: per-service desired/observed public
//!   TLS gateway state (strictly opt-in, default disabled).
//! - `external_service_public_ports`: unified per-node port lease table with a
//!   global unique constraint on `(node_scope, port)` so direct and pooled
//!   listeners across all services can never claim the same host port.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(ExternalServicePublicEndpoints::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::ServiceId)
                            .integer()
                            .not_null()
                            .unique_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::Enabled)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::HostOverride)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::DirectPort)
                            .integer()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::MaxClientConnections)
                            .integer()
                            .not_null()
                            .default(100),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::AllowedCidrs)
                            .text()
                            .not_null()
                            .default("[]"),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::TlsMode)
                            .text()
                            .not_null()
                            .default("required"),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::PublicRoleName)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::GatewayCertPem)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::GatewayKeyEncrypted)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::GatewayCertFingerprint)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::GatewayCertSans)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::GatewayCertNotAfter)
                            .timestamp_with_time_zone()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::ConfigVersion)
                            .big_integer()
                            .not_null()
                            .default(1),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::LastError)
                            .text()
                            .null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::CreatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicEndpoints::UpdatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_public_endpoints_service")
                            .from(
                                ExternalServicePublicEndpoints::Table,
                                ExternalServicePublicEndpoints::ServiceId,
                            )
                            .to(ExternalServices::Table, ExternalServices::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;

        manager
            .create_table(
                Table::create()
                    .table(ExternalServicePublicPorts::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::ServiceId)
                            .integer()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::NodeScope)
                            .text()
                            .not_null()
                            .default("local"),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::Kind)
                            .text()
                            .not_null()
                            .default("direct"),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::Port)
                            .integer()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(ExternalServicePublicPorts::CreatedAt)
                            .timestamp_with_time_zone()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_public_ports_service")
                            .from(
                                ExternalServicePublicPorts::Table,
                                ExternalServicePublicPorts::ServiceId,
                            )
                            .to(ExternalServices::Table, ExternalServices::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;

        manager
            .create_index(
                Index::create()
                    .name("idx_public_ports_node_port_unique")
                    .table(ExternalServicePublicPorts::Table)
                    .col(ExternalServicePublicPorts::NodeScope)
                    .col(ExternalServicePublicPorts::Port)
                    .unique()
                    .if_not_exists()
                    .to_owned(),
            )
            .await?;

        manager
            .create_index(
                Index::create()
                    .name("idx_public_ports_service_kind_unique")
                    .table(ExternalServicePublicPorts::Table)
                    .col(ExternalServicePublicPorts::ServiceId)
                    .col(ExternalServicePublicPorts::Kind)
                    .unique()
                    .if_not_exists()
                    .to_owned(),
            )
            .await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(
                Table::drop()
                    .table(ExternalServicePublicPorts::Table)
                    .if_exists()
                    .to_owned(),
            )
            .await?;
        manager
            .drop_table(
                Table::drop()
                    .table(ExternalServicePublicEndpoints::Table)
                    .if_exists()
                    .to_owned(),
            )
            .await?;
        Ok(())
    }
}

#[derive(DeriveIden)]
enum ExternalServices {
    Table,
    Id,
}

#[derive(DeriveIden)]
enum ExternalServicePublicEndpoints {
    Table,
    Id,
    ServiceId,
    Enabled,
    HostOverride,
    DirectPort,
    MaxClientConnections,
    AllowedCidrs,
    TlsMode,
    PublicRoleName,
    GatewayCertPem,
    GatewayKeyEncrypted,
    GatewayCertFingerprint,
    GatewayCertSans,
    GatewayCertNotAfter,
    ConfigVersion,
    LastError,
    CreatedAt,
    UpdatedAt,
}

#[derive(DeriveIden)]
enum ExternalServicePublicPorts {
    Table,
    Id,
    ServiceId,
    NodeScope,
    Kind,
    Port,
    CreatedAt,
}
