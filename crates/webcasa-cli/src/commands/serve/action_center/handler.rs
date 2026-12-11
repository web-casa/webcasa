// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handler for `GET /system/action-items`.

use std::sync::Arc;

use axum::{
    extract::{Extension, Query, State},
    http::StatusCode,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use webcasa_auth::RequireAuth;
use webcasa_core::problemdetails::{self, Problem};
use utoipa::{IntoParams, OpenApi};

use super::service::{
    ActionCenterError, ActionItem, ActionItemKind, ActionItemSeverity, ActionItemsResponse,
    ActionItemsService,
};

#[derive(Clone)]
pub(super) struct ActionCenterAppState {
    pub(super) service: Arc<ActionItemsService>,
}

#[derive(Debug, Deserialize, IntoParams)]
pub(super) struct ListActionItemsQuery {
    /// Maximum items to return (default 20, max 100).
    pub limit: Option<usize>,
}

impl From<ActionCenterError> for Problem {
    fn from(err: ActionCenterError) -> Self {
        match err {
            ActionCenterError::Database { .. } => {
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("Action Center Unavailable")
                    .with_detail(err.to_string())
            }
            ActionCenterError::ProjectAccessCheck { .. } => {
                problemdetails::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .with_title("Authorization Check Failed")
                    .with_detail(err.to_string())
            }
        }
    }
}

#[utoipa::path(
    tag = "System",
    get,
    path = "/system/action-items",
    params(ListActionItemsQuery),
    responses(
        (status = 200, description = "Authorized action items needing operator attention", body = ActionItemsResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 500, description = "Internal server error")
    ),
    security(("bearer_auth" = []))
)]
pub(super) async fn list_action_items(
    State(state): State<Arc<ActionCenterAppState>>,
    RequireAuth(auth): RequireAuth,
    ai_call: Option<Extension<webcasa_core::ai_tool_call::AiToolCall>>,
    Query(query): Query<ListActionItemsQuery>,
) -> Result<impl IntoResponse, Problem> {
    webcasa_auth::deny_deployment_token!(auth);
    webcasa_core::ai_tool_call::require_human_caller(
        ai_call.as_ref().map(|ext| &ext.0),
        "list_action_items",
    )?;

    let response = state.service.list_for_caller(&auth, query.limit).await?;
    Ok(Json(response))
}

pub(super) fn configure_routes(service: Arc<ActionItemsService>) -> Router {
    let state = Arc::new(ActionCenterAppState { service });
    Router::new()
        .route("/system/action-items", get(list_action_items))
        .with_state(state)
}

#[derive(OpenApi)]
#[openapi(
    paths(list_action_items),
    components(schemas(
        ActionItemKind,
        ActionItemSeverity,
        ActionItem,
        ActionItemsResponse,
    )),
    info(
        title = "Action Center API",
        description = "Authorized console inbox aggregating pending SSH approvals, active alarms, recent failed deployments, and expiring or failing TLS certificates.",
        version = "1.0.0"
    )
)]
pub(super) struct ActionCenterApiDoc;
