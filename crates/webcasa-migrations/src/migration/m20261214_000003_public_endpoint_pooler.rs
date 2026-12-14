// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Adds DBaaS Phase 1B columns to `external_service_public_endpoints` for
//! PostgreSQL PgDog isolated sidecar connection pooling (`DATABASE_URL` pooled
//! + `DIRECT_URL` direct dual endpoints).
//!
//! Each column is altered in its own `ALTER TABLE` statement because embedded
//! Turso/SQLite does not support multiple alter options in one statement.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let columns: Vec<ColumnDef> = vec![
            ColumnDef::new(ExternalServicePublicEndpoints::PooledEnabled)
                .boolean()
                .not_null()
                .default(false)
                .to_owned(),
            ColumnDef::new(ExternalServicePublicEndpoints::PooledPort)
                .integer()
                .null()
                .to_owned(),
            ColumnDef::new(ExternalServicePublicEndpoints::PoolerEngine)
                .text()
                .not_null()
                .default("pgdog")
                .to_owned(),
            ColumnDef::new(ExternalServicePublicEndpoints::PoolMode)
                .text()
                .not_null()
                .default("transaction")
                .to_owned(),
            ColumnDef::new(ExternalServicePublicEndpoints::DefaultPoolSize)
                .integer()
                .not_null()
                .default(20)
                .to_owned(),
            ColumnDef::new(ExternalServicePublicEndpoints::PublicRolePasswordEncrypted)
                .text()
                .null()
                .to_owned(),
        ];

        for mut col in columns {
            manager
                .alter_table(
                    Table::alter()
                        .table(ExternalServicePublicEndpoints::Table)
                        .add_column_if_not_exists(&mut col)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let columns = [
            ExternalServicePublicEndpoints::PublicRolePasswordEncrypted,
            ExternalServicePublicEndpoints::DefaultPoolSize,
            ExternalServicePublicEndpoints::PoolMode,
            ExternalServicePublicEndpoints::PoolerEngine,
            ExternalServicePublicEndpoints::PooledPort,
            ExternalServicePublicEndpoints::PooledEnabled,
        ];
        for col in columns {
            manager
                .alter_table(
                    Table::alter()
                        .table(ExternalServicePublicEndpoints::Table)
                        .drop_column(col)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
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
