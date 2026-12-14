// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers for DBaaS Phase 3B:
//! - PostgreSQL Performance & Index Advisor (`GET /external-services/{id}/performance-advisor`)
//! - Studio Lite Controlled Row Editor (`POST/PATCH/DELETE /external-services/{id}/tables/{schema}/{table}/rows`)
//! - Register S3-restored child service as tracked TTL branch
//!   (`POST /external-services/{id}/branches/register-restored`)

use std::sync::Arc;

use axum::{
    extract::{DefaultBodyLimit, Extension, Path, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use tracing::error;
use utoipa::{OpenApi, ToSchema};
use webcasa_auth::{permission_guard, Permission, RequireAuth};
use webcasa_core::error_builder::ErrorBuilder;
use webcasa_core::problemdetails::Problem;
use webcasa_core::{AuditContext, AuditOperation, RequestMetadata};

use crate::branch_service::DatabaseBranchService;
use crate::handlers::dbaas_phase2_handlers::BranchSummaryResponse;
use crate::handlers::types::AppState;
use crate::pg_advisor_service::{
    BloatCandidate, PgAdvisorError, PgAdvisorService, PgPerformanceAdvisorReport,
    SeqScanCandidate, SlowQueryAggregateSummary, UnusedIndexCandidate,
};
use crate::row_editor_service::{
    DeleteRowRequest, InsertRowRequest, RowEditorError, RowEditorService, RowMutationResult,
    UpdateRowRequest, ROW_EDITOR_MAX_BODY_BYTES,
};

#[derive(Clone)]
pub struct DbaasPhase3bState {
    pub app: Arc<AppState>,
    pub advisor: Arc<PgAdvisorService>,
    pub row_editor: Arc<RowEditorService>,
    pub branches: Arc<DatabaseBranchService>,
}

// ---------------------------------------------------------------------------
// Audit Operations (metadata only — never log column or PK values!)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
struct StudioRowMutationAudit {
    context: AuditContext,
    service_id: i32,
    schema: String,
    table: String,
    action: String,
    affected_rows: u64,
}

impl AuditOperation for StudioRowMutationAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_STUDIO_ROW_MUTATED".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

#[derive(Debug, Clone, Serialize)]
struct RestoredBranchRegisteredAudit {
    context: AuditContext,
    parent_service_id: i32,
    child_service_id: i32,
    branch_name: String,
}

impl AuditOperation for RestoredBranchRegisteredAudit {
    fn operation_type(&self) -> String {
        "EXTERNAL_SERVICE_RESTORED_BRANCH_REGISTERED".to_string()
    }
    fn user_id(&self) -> Option<i32> {
        Some(self.context.user_id)
    }
    fn ip_address(&self) -> Option<String> {
        self.context.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.context.user_agent
    }
    fn serialize(&self) -> webcasa_core::AuditResult<String> {
        webcasa_core::serialize_audit_operation(self)
    }
}

// ---------------------------------------------------------------------------
// Request DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Deserialize, ToSchema)]
pub struct RegisterRestoredBranchRequest {
    pub child_service_id: i32,
    pub branch_name: String,
    #[serde(default)]
    pub ttl_minutes: Option<i64>,
}

// ---------------------------------------------------------------------------
// Exhaustive Error Mapping
// ---------------------------------------------------------------------------

impl From<PgAdvisorError> for Problem {
    fn from(err: PgAdvisorError) -> Self {
        match err {
            PgAdvisorError::ServiceNotFound { .. } => ErrorBuilder::new(StatusCode::NOT_FOUND)
                .title("Service Not Found")
                .detail(err.to_string())
                .build(),
            PgAdvisorError::Unsupported { .. } | PgAdvisorError::NotRunning { .. } => {
                ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .title("Performance Advisor Unavailable")
                    .detail(err.to_string())
                    .build()
            }
            PgAdvisorError::Timeout { .. } => ErrorBuilder::new(StatusCode::GATEWAY_TIMEOUT)
                .title("Performance Advisor Timeout")
                .detail(err.to_string())
                .build(),
            PgAdvisorError::Engine { .. } => ErrorBuilder::new(StatusCode::BAD_GATEWAY)
                .title("PostgreSQL Inspection Failed")
                .detail(err.to_string())
                .build(),
            PgAdvisorError::Database { service_id, source } => {
                error!(service_id, error = %source, "Performance advisor database error");
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .title("Internal Server Error")
                    .detail("Failed loading service metadata for performance advisor.")
                    .build()
            }
        }
    }
}

impl From<RowEditorError> for Problem {
    fn from(err: RowEditorError) -> Self {
        match err {
            RowEditorError::ServiceNotFound { .. } | RowEditorError::RowNotFound { .. } => {
                ErrorBuilder::new(StatusCode::NOT_FOUND)
                    .title("Resource Not Found")
                    .detail(err.to_string())
                    .build()
            }
            RowEditorError::Unsupported { .. } | RowEditorError::Validation(_) => {
                ErrorBuilder::new(StatusCode::BAD_REQUEST)
                    .title("Invalid Row Edit Request")
                    .detail(err.to_string())
                    .build()
            }
            RowEditorError::Conflict { .. } => ErrorBuilder::new(StatusCode::CONFLICT)
                .title("Row Mutation Conflict")
                .detail(err.to_string())
                .build(),
            RowEditorError::Timeout { .. } => ErrorBuilder::new(StatusCode::GATEWAY_TIMEOUT)
                .title("Row Editor Timeout")
                .detail(err.to_string())
                .build(),
            RowEditorError::Engine { .. } => ErrorBuilder::new(StatusCode::BAD_GATEWAY)
                .title("PostgreSQL Row Edit Failed")
                .detail(err.to_string())
                .build(),
            RowEditorError::Database { service_id, source } => {
                error!(service_id, error = %source, "Row editor database error");
                ErrorBuilder::new(StatusCode::INTERNAL_SERVER_ERROR)
                    .title("Internal Server Error")
                    .detail("Failed loading service metadata for row editor.")
                    .build()
            }
        }
    }
}

fn build_audit_context(auth: &RequireAuth, metadata: &RequestMetadata) -> AuditContext {
    AuditContext {
        user_id: auth.0.user_id(),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
    }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

#[utoipa::path(
    tag = "External Services",
    get,
    path = "/external-services/{id}/performance-advisor",
    params(("id" = i32, Path, description = "External service ID")),
    responses(
        (status = 200, description = "PostgreSQL performance & index advisor report (no raw SQL text)", body = PgPerformanceAdvisorReport),
        (status = 400, description = "Unsupported service or service not running"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Service not found"),
        (status = 500, description = "Internal server error"),
        (status = 502, description = "PostgreSQL engine error"),
        (status = 504, description = "Advisor query timed out")
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_service_performance_advisor(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3bState>>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesRead);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesRead,
    )
    .await?;
    let report = state.advisor.analyze(id).await?;
    Ok((StatusCode::OK, Json(report)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/tables/{schema}/{table}/rows",
    params(
        ("id" = i32, Path, description = "External service ID"),
        ("schema" = String, Path, description = "PostgreSQL schema name"),
        ("table" = String, Path, description = "PostgreSQL table name")
    ),
    request_body = InsertRowRequest,
    responses(
        (status = 201, description = "Row inserted", body = RowMutationResult),
        (status = 400, description = "Invalid row payload or non-editable table"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Service not found"),
        (status = 409, description = "Constraint violation"),
        (status = 413, description = "Payload exceeds 256 KiB limit"),
        (status = 500, description = "Internal server error"),
        (status = 502, description = "PostgreSQL engine error"),
        (status = 504, description = "Row mutation timed out")
    ),
    security(("bearer_auth" = []))
)]
pub async fn insert_service_table_row(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3bState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path((id, schema, table)): Path<(i32, String, String)>,
    Json(req): Json<InsertRowRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    permission_guard!(auth, SecretsRead);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    let result = state.row_editor.insert_row(id, &schema, &table, &req).await?;
    let audit = StudioRowMutationAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        schema: result.schema.clone(),
        table: result.table.clone(),
        action: result.action.clone(),
        affected_rows: result.affected_rows,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing studio row insert audit log");
    }
    Ok((StatusCode::CREATED, Json(result)))
}

#[utoipa::path(
    tag = "External Services",
    patch,
    path = "/external-services/{id}/tables/{schema}/{table}/rows",
    params(
        ("id" = i32, Path, description = "External service ID"),
        ("schema" = String, Path, description = "PostgreSQL schema name"),
        ("table" = String, Path, description = "PostgreSQL table name")
    ),
    request_body = UpdateRowRequest,
    responses(
        (status = 200, description = "Row updated", body = RowMutationResult),
        (status = 400, description = "Invalid PK or column values"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Row or service not found"),
        (status = 409, description = "Constraint violation or mutation affected more than 1 row"),
        (status = 413, description = "Payload exceeds 256 KiB limit"),
        (status = 500, description = "Internal server error"),
        (status = 502, description = "PostgreSQL engine error"),
        (status = 504, description = "Row mutation timed out")
    ),
    security(("bearer_auth" = []))
)]
pub async fn update_service_table_row(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3bState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path((id, schema, table)): Path<(i32, String, String)>,
    Json(req): Json<UpdateRowRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    permission_guard!(auth, SecretsRead);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    let result = state.row_editor.update_row(id, &schema, &table, &req).await?;
    let audit = StudioRowMutationAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        schema: result.schema.clone(),
        table: result.table.clone(),
        action: result.action.clone(),
        affected_rows: result.affected_rows,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing studio row update audit log");
    }
    Ok((StatusCode::OK, Json(result)))
}

#[utoipa::path(
    tag = "External Services",
    delete,
    path = "/external-services/{id}/tables/{schema}/{table}/rows",
    params(
        ("id" = i32, Path, description = "External service ID"),
        ("schema" = String, Path, description = "PostgreSQL schema name"),
        ("table" = String, Path, description = "PostgreSQL table name")
    ),
    request_body = DeleteRowRequest,
    responses(
        (status = 200, description = "Row deleted", body = RowMutationResult),
        (status = 400, description = "Invalid PK"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Row or service not found"),
        (status = 409, description = "Constraint violation or deletion affected more than 1 row"),
        (status = 413, description = "Payload exceeds 256 KiB limit"),
        (status = 500, description = "Internal server error"),
        (status = 502, description = "PostgreSQL engine error"),
        (status = 504, description = "Row mutation timed out")
    ),
    security(("bearer_auth" = []))
)]
pub async fn delete_service_table_row(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3bState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path((id, schema, table)): Path<(i32, String, String)>,
    Json(req): Json<DeleteRowRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    permission_guard!(auth, SecretsRead);
    crate::handlers::assert_service_permission_for_caller(
        id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    let result = state.row_editor.delete_row(id, &schema, &table, &req).await?;
    let audit = StudioRowMutationAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        service_id: id,
        schema: result.schema.clone(),
        table: result.table.clone(),
        action: result.action.clone(),
        affected_rows: result.affected_rows,
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(service_id = id, error = %e, "Failed writing studio row delete audit log");
    }
    Ok((StatusCode::OK, Json(result)))
}

#[utoipa::path(
    tag = "External Services",
    post,
    path = "/external-services/{id}/branches/register-restored",
    params(("id" = i32, Path, description = "Parent external service ID")),
    request_body = RegisterRestoredBranchRequest,
    responses(
        (status = 201, description = "Registered S3-restored service as tracked branch", body = BranchSummaryResponse),
        (status = 400, description = "Invalid branch name/TTL, cycle, or engine mismatch"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Parent or child service not found"),
        (status = 409, description = "Child already registered or branch name already exists"),
        (status = 500, description = "Internal server error")
    ),
    security(("bearer_auth" = []))
)]
pub async fn register_restored_service_branch(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<DbaasPhase3bState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(parent_id): Path<i32>,
    Json(req): Json<RegisterRestoredBranchRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ExternalServicesWrite);
    crate::handlers::assert_service_permission_for_caller(
        parent_id,
        &auth,
        &state.app,
        Permission::ExternalServicesWrite,
    )
    .await?;
    // Setting a TTL schedules the child service for automatic deletion by the
    // branch reaper, so require ExternalServicesDelete on the child when TTL is set.
    let child_perm = if req.ttl_minutes.is_some() {
        permission_guard!(auth, ExternalServicesDelete);
        Permission::ExternalServicesDelete
    } else {
        Permission::ExternalServicesWrite
    };
    crate::handlers::assert_service_permission_for_caller(
        req.child_service_id,
        &auth,
        &state.app,
        child_perm,
    )
    .await?;

    let summary = state
        .branches
        .register_restored_branch(
            parent_id,
            req.child_service_id,
            &req.branch_name,
            req.ttl_minutes,
            Some(auth.user_id()),
        )
        .await?;

    let audit = RestoredBranchRegisteredAudit {
        context: build_audit_context(&RequireAuth(auth), &metadata),
        parent_service_id: parent_id,
        child_service_id: req.child_service_id,
        branch_name: summary.branch_name.clone(),
    };
    if let Err(e) = state.app.audit_service.create_audit_log(&audit).await {
        error!(parent_id, error = %e, "Failed writing restored branch audit log");
    }

    Ok((StatusCode::CREATED, Json(BranchSummaryResponse::from(summary))))
}

// ---------------------------------------------------------------------------
// Router & OpenAPI
// ---------------------------------------------------------------------------

pub fn configure_routes() -> Router<Arc<DbaasPhase3bState>> {
    let row_routes = Router::new()
        .route(
            "/external-services/{id}/tables/{schema}/{table}/rows",
            post(insert_service_table_row)
                .patch(update_service_table_row)
                .delete(delete_service_table_row),
        )
        .layer(DefaultBodyLimit::max(ROW_EDITOR_MAX_BODY_BYTES));

    Router::new()
        .route(
            "/external-services/{id}/performance-advisor",
            get(get_service_performance_advisor),
        )
        .route(
            "/external-services/{id}/branches/register-restored",
            post(register_restored_service_branch),
        )
        .merge(row_routes)
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_service_performance_advisor,
        insert_service_table_row,
        update_service_table_row,
        delete_service_table_row,
        register_restored_service_branch,
    ),
    components(schemas(
        PgPerformanceAdvisorReport,
        SeqScanCandidate,
        UnusedIndexCandidate,
        BloatCandidate,
        SlowQueryAggregateSummary,
        InsertRowRequest,
        UpdateRowRequest,
        DeleteRowRequest,
        RowMutationResult,
        RegisterRestoredBranchRequest,
    ))
)]
pub struct DbaasPhase3bApiDoc;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_advisor_and_row_editor_errors_to_expected_http_statuses() {
        let p_nf: Problem = PgAdvisorError::ServiceNotFound { service_id: 7 }.into();
        assert_eq!(p_nf.status_code, StatusCode::NOT_FOUND);

        let p_to: Problem = PgAdvisorError::Timeout {
            service_id: 7,
            secs: 8,
        }
        .into();
        assert_eq!(p_to.status_code, StatusCode::GATEWAY_TIMEOUT);

        let p_eng: Problem = PgAdvisorError::Engine {
            service_id: 7,
            reason: "boom".to_string(),
        }
        .into();
        assert_eq!(p_eng.status_code, StatusCode::BAD_GATEWAY);

        let r_cf: Problem = RowEditorError::Conflict {
            schema: "public".to_string(),
            table: "items".to_string(),
            reason: "dup".to_string(),
        }
        .into();
        assert_eq!(r_cf.status_code, StatusCode::CONFLICT);

        let r_nf: Problem = RowEditorError::RowNotFound {
            schema: "public".to_string(),
            table: "items".to_string(),
        }
        .into();
        assert_eq!(r_nf.status_code, StatusCode::NOT_FOUND);

        let r_val: Problem = RowEditorError::Validation("bad type".to_string()).into();
        assert_eq!(r_val.status_code, StatusCode::BAD_REQUEST);
    }
}
