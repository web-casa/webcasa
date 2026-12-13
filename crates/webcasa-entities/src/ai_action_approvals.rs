// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Persistent out-of-band human approval queue for guarded AI write operations.

use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};
use webcasa_core::DBDateTime;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Serialize, Deserialize)]
#[sea_orm(table_name = "ai_action_approvals")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    pub action_kind: String,
    pub tool_name: String,
    pub risk_tier: String,
    pub project_id: Option<i32>,
    pub requested_by_user_id: i32,
    pub requested_by_key_id: Option<i32>,
    pub redacted_preview_json: String,
    pub encrypted_payload: Option<String>,
    pub payload_sha256: String,
    pub plugin_revision: Option<String>,
    pub target_state_fingerprint: Option<String>,
    pub status: String,
    pub expires_at: DBDateTime,
    pub decided_by_user_id: Option<i32>,
    pub decided_at: Option<DBDateTime>,
    pub result_summary: Option<String>,
    pub created_at: DBDateTime,
    pub updated_at: DBDateTime,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
