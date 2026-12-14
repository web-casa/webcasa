// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "external_service_api_gateways")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    #[sea_orm(unique)]
    pub service_id: i32,
    pub postgrest_enabled: bool,
    pub postgrest_allow_unauthenticated: bool,
    pub postgrest_schemas: String,
    pub postgrest_anon_role: String,
    pub postgrest_authenticator_role: String,
    #[serde(skip_serializing)]
    pub postgrest_authenticator_password_encrypted: Option<String>,
    #[serde(skip_serializing)]
    pub postgrest_jwt_secret_encrypted: Option<String>,
    pub postgrest_max_rows: i32,
    pub postgrest_container_id: Option<String>,
    pub postgrest_listen_port: Option<i32>,
    pub cors_allowed_origins: String,
    pub http_sql_enabled: bool,
    /// `"read_only"` (default, engine-enforced) or `"read_write"` (CRUD without DDL).
    pub http_sql_mode: String,
    #[serde(skip_serializing)]
    pub http_sql_token_hash: Option<String>,
    pub http_sql_token_prefix: Option<String>,
    pub http_sql_role_name: Option<String>,
    #[serde(skip_serializing)]
    pub http_sql_role_password_encrypted: Option<String>,
    pub http_sql_statement_timeout_ms: i32,
    pub http_sql_max_rows: i32,
    pub allowed_cidrs: String,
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
    ExternalService,
}

impl Related<super::external_services::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::ExternalService.def()
    }
}

impl ActiveModelBehavior for ActiveModel {}
