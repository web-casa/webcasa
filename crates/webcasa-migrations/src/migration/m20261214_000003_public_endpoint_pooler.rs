// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds DBaaS Phase 1B columns to `external_service_public_endpoints` for
//! PostgreSQL PgDog isolated sidecar connection pooling (`DATABASE_URL` pooled
//! + `DIRECT_URL` direct dual endpoints).

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(ExternalServicePublicEndpoints::Table)
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::PooledEnabled)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::PooledPort)
                            .integer()
                            .null(),
                    )
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::PoolerEngine)
                            .text()
                            .not_null()
                            .default("pgdog"),
                    )
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::PoolMode)
                            .text()
                            .not_null()
                            .default("transaction"),
                    )
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::DefaultPoolSize)
                            .integer()
                            .not_null()
                            .default(20),
                    )
                    .add_column_if_not_exists(
                        ColumnDef::new(ExternalServicePublicEndpoints::PublicRolePasswordEncrypted)
                            .text()
                            .null(),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(ExternalServicePublicEndpoints::Table)
                    .drop_column(ExternalServicePublicEndpoints::PublicRolePasswordEncrypted)
                    .drop_column(ExternalServicePublicEndpoints::DefaultPoolSize)
                    .drop_column(ExternalServicePublicEndpoints::PoolMode)
                    .drop_column(ExternalServicePublicEndpoints::PoolerEngine)
                    .drop_column(ExternalServicePublicEndpoints::PooledPort)
                    .drop_column(ExternalServicePublicEndpoints::PooledEnabled)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum ExternalServicePublicEndpoints {
    Table,
    PooledEnabled,
    PooledPort,
    PoolerEngine,
    PoolMode,
    DefaultPoolSize,
    PublicRolePasswordEncrypted,
}
