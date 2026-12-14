// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use async_trait::async_trait;
use sea_orm::entity::prelude::*;
use sea_orm::{ActiveValue::Set, ConnectionTrait, DbErr};
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "external_service_branches")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    #[sea_orm(unique)]
    pub service_id: i32,
    /// Parent service ID (`None` if the parent was deleted; child TTL remains intact).
    pub parent_service_id: Option<i32>,
    pub branch_name: String,
    /// `"full"` (schema + data) or `"schema_only"`.
    pub clone_mode: String,
    /// Lifecycle state: `"creating"`, `"ready"`, or `"reaping"`.
    pub status: String,
    /// Optional TTL expiration; `None` means a promoted/permanent branch.
    pub expires_at: Option<DBDateTime>,
    pub created_by_user_id: Option<i32>,
    pub created_at: DBDateTime,
    pub updated_at: DBDateTime,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {
    #[sea_orm(
        belongs_to = "super::external_services::Entity",
        from = "Column::ServiceId",
        to = "super::external_services::Column::Id",
        on_update = "NoAction",
        on_delete = "Cascade"
    )]
    Service,
    #[sea_orm(
        belongs_to = "super::external_services::Entity",
        from = "Column::ParentServiceId",
        to = "super::external_services::Column::Id",
        on_update = "NoAction",
        on_delete = "SetNull"
    )]
    ParentService,
}

#[async_trait]
impl ActiveModelBehavior for ActiveModel {
    async fn before_save<C>(mut self, _db: &C, insert: bool) -> Result<Self, DbErr>
    where
        C: ConnectionTrait,
    {
        let now = chrono::Utc::now();
        if insert {
            if self.created_at.is_not_set() {
                self.created_at = Set(now);
            }
            if self.updated_at.is_not_set() {
                self.updated_at = Set(now);
            }
        } else {
            self.updated_at = Set(now);
        }
        Ok(self)
    }
}
