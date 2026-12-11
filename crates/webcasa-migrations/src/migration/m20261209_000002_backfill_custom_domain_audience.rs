// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Backfill empty `project_custom_domains.audience` (and `projects.shield_mode`)
//! rows created on embedded Turso / SQLite installs prior to adding explicit
//! column defaults on the Sea-ORM entities.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        db.execute_unprepared(
            "UPDATE project_custom_domains SET audience = 'public' \
             WHERE audience = '' OR audience IS NULL",
        )
        .await?;
        db.execute_unprepared(
            "UPDATE projects SET shield_mode = 'log' \
             WHERE shield_mode = '' OR shield_mode IS NULL",
        )
        .await?;
        Ok(())
    }

    async fn down(&self, _manager: &SchemaManager) -> Result<(), DbErr> {
        // Data repair migration; empty audience values are invalid and must not
        // be restored on rollback.
        Ok(())
    }
}
