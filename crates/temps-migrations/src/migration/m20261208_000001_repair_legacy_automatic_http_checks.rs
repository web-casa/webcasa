// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Repair legacy automatic `http_checks` rows created on Turso before explicit
//! `enabled = true` and `interval_seconds = 86400` values were supplied on insert.
//!
//! Only touches automatic checks with `interval_seconds <= 0` (the old baseline
//! fallback default), never unpausing checks that already have a valid interval.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .get_connection()
            .execute_unprepared(
                "UPDATE http_checks
                 SET enabled = 1,
                     interval_seconds = 86400
                 WHERE automatic_provider IS NOT NULL
                   AND interval_seconds <= 0",
            )
            .await?;
        Ok(())
    }

    async fn down(&self, _manager: &SchemaManager) -> Result<(), DbErr> {
        // Data repair is intentionally irreversible.
        Ok(())
    }
}
