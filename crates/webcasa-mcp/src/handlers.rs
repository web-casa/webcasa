// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! HTTP handlers, typed utoipa DTOs, OpenAPI doc, and security tests for `/ops-memory/*`.

use std::sync::Arc;

use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{delete, get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use webcasa_auth::{deny_deployment_token, permission_guard, AuthContext, RequireAuth};
use webcasa_core::{
    problemdetails::{self, Problem},
    secret_string::SecretString,
    AuditLogger, AuditOperation, ProjectAccessChecker, RequestMetadata,
};
use utoipa::{OpenApi, ToSchema};
use zeroize::Zeroizing;

use crate::memory::{
    EmbeddingSettingsView, OpsMemoryCapabilityView, OpsMemorySearchHit, OpsMemorySearchResponse,
    OpsMemoryService, OpsMemoryView, RecordMemoryInput, ReindexSummary,
    UpdateEmbeddingSettingsInput,
};
use crate::scope::{authorize_record_memory, resolve_delete_scope, resolve_read_scope};

#[derive(Clone)]
pub struct OpsMemoryAppState {
    pub memory_service: Arc<OpsMemoryService>,
    pub audit_service: Arc<dyn AuditLogger>,
    pub project_access_checker: Option<Arc<dyn ProjectAccessChecker>>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ListOpsMemoryQuery {
    pub project_id: Option<i32>,
    #[serde(default = "default_page")]
    pub page: u64,
    #[serde(default = "default_page_size")]
    pub page_size: u64,
}

fn default_page() -> u64 {
    1
}
fn default_page_size() -> u64 {
    20
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct OpsMemoryListResponse {
    pub items: Vec<OpsMemoryView>,
    pub total: u64,
    pub page: u64,
    pub page_size: u64,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct RecordOpsMemoryRequest {
    pub project_id: Option<i32>,
    #[serde(default = "default_category")]
    pub category: String,
    pub title: String,
    pub content: String,
    pub metadata: Option<serde_json::Value>,
}

fn default_category() -> String {
    "note".to_string()
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct SearchOpsMemoryRequest {
    pub query: String,
    pub project_id: Option<i32>,
    #[serde(default = "default_search_limit")]
    pub limit: u64,
}

fn default_search_limit() -> u64 {
    10
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct UpdateEmbeddingSettingsRequest {
    pub enabled: bool,
    pub provider_base_url: Option<String>,
    pub model: Option<String>,
    /// Optional replacement API key; omit or leave empty to preserve existing encrypted key.
    pub api_key: Option<SecretString>,
    /// Must be explicitly `true` when enabling external embedding providers.
    #[serde(default)]
    pub consent_acknowledged: bool,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ReindexOpsMemoryRequest {
    #[serde(default = "default_reindex_batch")]
    pub batch_size: u64,
    /// Optional cursor from a previous `ReindexSummary.next_cursor_id` to advance past failed rows.
    pub after_id: Option<i32>,
}

fn default_reindex_batch() -> u64 {
    50
}

#[derive(Debug, Serialize)]
struct OpsMemoryAuditEvent {
    operation_type: String,
    user_id: Option<i32>,
    ip_address: Option<String>,
    user_agent: String,
    details: serde_json::Value,
}

impl AuditOperation for OpsMemoryAuditEvent {
    fn operation_type(&self) -> String {
        self.operation_type.clone()
    }
    fn user_id(&self) -> Option<i32> {
        self.user_id
    }
    fn ip_address(&self) -> Option<String> {
        self.ip_address.clone()
    }
    fn user_agent(&self) -> &str {
        &self.user_agent
    }
    fn serialize(&self) -> Result<String, webcasa_core::AuditError> {
        serde_json::to_string(self)
            .map_err(|e| webcasa_core::AuditError::serialize(&self.operation_type, e))
    }
}

async fn write_audit(
    audit: &Arc<dyn AuditLogger>,
    operation_type: &str,
    auth: &AuthContext,
    metadata: &RequestMetadata,
    details: serde_json::Value,
) {
    let event = OpsMemoryAuditEvent {
        operation_type: operation_type.to_string(),
        user_id: auth.user_id_opt(),
        ip_address: Some(metadata.ip_address.clone()),
        user_agent: metadata.user_agent.clone(),
        details,
    };
    if let Err(err) = audit.create_audit_log(&event).await {
        tracing::warn!(operation = operation_type, %err, "Failed to write ops-memory audit log");
    }
}

fn require_unscoped_instance_settings(auth: &AuthContext) -> Result<(), Problem> {
    if auth.api_key_scope().is_some() {
        return Err(problemdetails::new(StatusCode::FORBIDDEN)
            .with_title("Instance Scope Required")
            .with_detail(
                "Project-scoped API keys cannot read or modify instance-wide embedding settings.",
            ));
    }
    Ok(())
}

/// `GET /ops-memory/capability` — onboarding & vector-space status.
#[utoipa::path(
    tag = "Ops Memory",
    get,
    path = "/ops-memory/capability",
    responses(
        (status = 200, description = "AI Ops Memory capability and active vector space", body = OpsMemoryCapabilityView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_ops_memory_capability(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ProjectsRead);
    let capability = state.memory_service.get_capability().await?;
    Ok(Json(capability))
}

/// `GET /ops-memory/embedding-settings` — masked external embedding configuration.
#[utoipa::path(
    tag = "Ops Memory",
    get,
    path = "/ops-memory/embedding-settings",
    responses(
        (status = 200, description = "Masked embedding provider settings", body = EmbeddingSettingsView),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn get_embedding_settings(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsRead);
    require_unscoped_instance_settings(&auth)?;
    let view = state.memory_service.get_embedding_settings().await?;
    Ok(Json(view))
}

/// `PUT /ops-memory/embedding-settings` — update optional external OpenAI-compatible embedding provider.
#[utoipa::path(
    tag = "Ops Memory",
    put,
    path = "/ops-memory/embedding-settings",
    request_body = UpdateEmbeddingSettingsRequest,
    responses(
        (status = 200, description = "Updated masked embedding provider settings", body = EmbeddingSettingsView),
        (status = 400, description = "Validation or SSRF policy failure"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn update_embedding_settings(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<UpdateEmbeddingSettingsRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsWrite);
    require_unscoped_instance_settings(&auth)?;

    let updated = state
        .memory_service
        .update_embedding_settings(UpdateEmbeddingSettingsInput {
            enabled: req.enabled,
            provider_base_url: req.provider_base_url,
            model: req.model,
            api_key: req.api_key.map(|s| Zeroizing::new(s.into_exposed())),
            consent_acknowledged: req.consent_acknowledged,
        })
        .await?;

    write_audit(
        &state.audit_service,
        "OPS_MEMORY_EMBEDDING_SETTINGS_UPDATED",
        &auth,
        &metadata,
        serde_json::json!({
            "enabled": updated.enabled,
            "provider_base_url": updated.provider_base_url,
            "model": updated.model,
            "active_embedding_space": updated.active_embedding_space,
            "consent_acknowledged": updated.consent_acknowledged,
        }),
    )
    .await;

    Ok(Json(updated))
}

/// `POST /ops-memory/reindex` — re-embed out-of-space memories in bounded batches.
#[utoipa::path(
    tag = "Ops Memory",
    post,
    path = "/ops-memory/reindex",
    request_body = ReindexOpsMemoryRequest,
    responses(
        (status = 200, description = "Reindex batch summary", body = ReindexSummary),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn reindex_ops_memories(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<ReindexOpsMemoryRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    permission_guard!(auth, SettingsWrite);
    require_unscoped_instance_settings(&auth)?;

    let summary = state
        .memory_service
        .reindex_memories(req.batch_size, req.after_id)
        .await?;

    write_audit(
        &state.audit_service,
        "OPS_MEMORY_REINDEXED",
        &auth,
        &metadata,
        serde_json::json!({
            "target_embedding_space": summary.target_embedding_space,
            "reindexed": summary.reindexed,
            "failed": summary.failed,
            "remaining": summary.remaining,
        }),
    )
    .await;

    Ok(Json(summary))
}

/// `GET /ops-memory` — list memories within caller's row-level tenant scope.
#[utoipa::path(
    tag = "Ops Memory",
    get,
    path = "/ops-memory",
    params(
        ("project_id" = Option<i32>, Query, description = "Optional project filter"),
        ("page" = Option<u64>, Query, description = "Page number (1-indexed)"),
        ("page_size" = Option<u64>, Query, description = "Items per page (default 20, max 100)"),
    ),
    responses(
        (status = 200, description = "Paginated AI ops memories", body = OpsMemoryListResponse),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn list_ops_memories(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Query(query): Query<ListOpsMemoryQuery>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ProjectsRead);
    let scope = resolve_read_scope(
        &auth,
        &state.memory_service,
        state.project_access_checker.as_ref(),
        query.project_id,
    )
    .await?;
    let page = query.page.max(1);
    let page_size = query.page_size.clamp(1, 100);
    let (items, total) = state
        .memory_service
        .list_memories(&scope, query.project_id, page, page_size)
        .await?;
    Ok(Json(OpsMemoryListResponse {
        items,
        total,
        page,
        page_size,
    }))
}

/// `POST /ops-memory` — record a new operational memory with Turso `F32_BLOB(384)` embedding.
#[utoipa::path(
    tag = "Ops Memory",
    post,
    path = "/ops-memory",
    request_body = RecordOpsMemoryRequest,
    responses(
        (status = 201, description = "Created ops memory", body = OpsMemoryView),
        (status = 400, description = "Validation error"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn record_ops_memory(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Json(req): Json<RecordOpsMemoryRequest>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    authorize_record_memory(&auth, state.project_access_checker.as_ref(), req.project_id).await?;

    let created = state
        .memory_service
        .record_memory(
            RecordMemoryInput {
                project_id: req.project_id,
                category: req.category,
                title: req.title,
                content: req.content,
                metadata: req.metadata,
            },
            auth.user_id(),
        )
        .await?;

    write_audit(
        &state.audit_service,
        "OPS_MEMORY_CREATED",
        &auth,
        &metadata,
        serde_json::json!({
            "memory_id": created.id,
            "project_id": created.project_id,
            "category": created.category,
            "embedding_space": created.embedding_space,
        }),
    )
    .await;

    Ok((StatusCode::CREATED, Json(created)))
}

/// `POST /ops-memory/search` — hybrid Turso vector + keyword retrieval within caller scope.
#[utoipa::path(
    tag = "Ops Memory",
    post,
    path = "/ops-memory/search",
    request_body = SearchOpsMemoryRequest,
    responses(
        (status = 200, description = "Ranked ops memory search hits", body = OpsMemorySearchResponse),
        (status = 400, description = "Validation error"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn search_ops_memories(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Json(req): Json<SearchOpsMemoryRequest>,
) -> Result<impl IntoResponse, Problem> {
    permission_guard!(auth, ProjectsRead);
    let scope = resolve_read_scope(
        &auth,
        &state.memory_service,
        state.project_access_checker.as_ref(),
        req.project_id,
    )
    .await?;
    let response = state
        .memory_service
        .search_memories(&scope, req.project_id, &req.query, req.limit)
        .await?;
    Ok(Json(response))
}

/// `DELETE /ops-memory/{id}` — delete one ops memory enforcing row-level tenant isolation.
#[utoipa::path(
    tag = "Ops Memory",
    delete,
    path = "/ops-memory/{id}",
    params(("id" = i32, Path, description = "Ops memory ID")),
    responses(
        (status = 204, description = "Deleted"),
        (status = 401, description = "Unauthorized"),
        (status = 403, description = "Forbidden"),
        (status = 404, description = "Not found"),
    ),
    security(("bearer_auth" = []))
)]
pub async fn delete_ops_memory(
    RequireAuth(auth): RequireAuth,
    State(state): State<Arc<OpsMemoryAppState>>,
    Extension(metadata): Extension<RequestMetadata>,
    Path(id): Path<i32>,
) -> Result<impl IntoResponse, Problem> {
    deny_deployment_token!(auth);
    let scope = resolve_delete_scope(
        &auth,
        &state.memory_service,
        state.project_access_checker.as_ref(),
    )
    .await?;
    state.memory_service.delete_memory(id, &scope).await?;

    write_audit(
        &state.audit_service,
        "OPS_MEMORY_DELETED",
        &auth,
        &metadata,
        serde_json::json!({ "memory_id": id }),
    )
    .await;

    Ok(StatusCode::NO_CONTENT)
}

pub fn configure_routes() -> Router<Arc<OpsMemoryAppState>> {
    Router::new()
        .route("/ops-memory/capability", get(get_ops_memory_capability))
        .route(
            "/ops-memory/embedding-settings",
            get(get_embedding_settings).put(update_embedding_settings),
        )
        .route("/ops-memory/reindex", post(reindex_ops_memories))
        .route(
            "/ops-memory",
            get(list_ops_memories).post(record_ops_memory),
        )
        .route("/ops-memory/search", post(search_ops_memories))
        .route("/ops-memory/{id}", delete(delete_ops_memory))
}

#[derive(OpenApi)]
#[openapi(
    paths(
        get_ops_memory_capability,
        get_embedding_settings,
        update_embedding_settings,
        reindex_ops_memories,
        list_ops_memories,
        record_ops_memory,
        search_ops_memories,
        delete_ops_memory,
    ),
    components(schemas(
        OpsMemoryCapabilityView,
        EmbeddingSettingsView,
        OpsMemoryView,
        OpsMemorySearchHit,
        OpsMemorySearchResponse,
        OpsMemoryListResponse,
        ReindexSummary,
        ListOpsMemoryQuery,
        RecordOpsMemoryRequest,
        SearchOpsMemoryRequest,
        UpdateEmbeddingSettingsRequest,
        ReindexOpsMemoryRequest,
    )),
    tags((name = "Ops Memory", description = "Web.Casa AI Ops Memory (Turso F32_BLOB vector store) and embedding settings"))
)]
pub struct OpsMemoryApiDoc;

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;
    use axum::body::Body;
    use axum::http::{Method, Request};
    use sea_orm_migration::MigratorTrait;
    use webcasa_authz::{ApiKeyScope, Permission, Role};
    use webcasa_core::{EncryptionService, RequestMetadata};
    use webcasa_entities::users;
    use webcasa_mcp_server::McpToolExtension;
    use tower::ServiceExt;
    use webcasa_ssh::handlers::{configure_routes as configure_ssh_routes, SshAppState};
    use webcasa_ssh::service::{CreateSshServerInput, SshAuthType, SshServerService};

    use crate::extension::{
        WebcasaMcpExtension, TOOL_MEMORY_RECORD, TOOL_MEMORY_SEARCH, TOOL_SSH_INSPECT_SERVER,
        TOOL_SSH_LIST_SERVERS, TOOL_SSH_REQUEST_ACTION,
    };

    struct NoopAuditLogger;

    #[async_trait]
    impl AuditLogger for NoopAuditLogger {
        async fn create_audit_log(
            &self,
            _operation: &dyn AuditOperation,
        ) -> Result<(), webcasa_core::AuditError> {
            Ok(())
        }
    }

    struct AllowOnlyProject1Checker;

    #[async_trait]
    impl ProjectAccessChecker for AllowOnlyProject1Checker {
        async fn user_can_access_project(
            &self,
            _user_id: i32,
            project_id: i32,
        ) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
            Ok(project_id == 1)
        }
    }

    fn test_user(id: i32) -> users::Model {
        let now = chrono::Utc::now();
        users::Model {
            id,
            name: format!("User {id}"),
            email: format!("user{id}@example.test"),
            password_hash: None,
            email_verified: true,
            email_verification_token: None,
            email_verification_expires: None,
            password_reset_token: None,
            password_reset_expires: None,
            deleted_at: None,
            mfa_secret: None,
            mfa_enabled: false,
            mfa_recovery_codes: None,
            must_change_password: false,
            oidc_provider_id: None,
            oidc_subject: None,
            created_at: now,
            updated_at: now,
        }
    }

    fn default_metadata() -> RequestMetadata {
        RequestMetadata {
            ip_address: "127.0.0.1".to_string(),
            user_agent: "webcasa-test".to_string(),
            headers: axum::http::HeaderMap::new(),
            visitor_id_cookie: None,
            session_id_cookie: None,
            base_url: "http://localhost:3000".to_string(),
            scheme: "http".to_string(),
            host: "localhost:3000".to_string(),
            is_secure: false,
        }
    }

    async fn setup_test_db() -> (
        tempfile::TempDir,
        Arc<sea_orm::DatabaseConnection>,
        Arc<EncryptionService>,
    ) {
        let dir = tempfile::tempdir().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("open turso"),
        );
        webcasa_migrations::Migrator::up(db.as_ref(), None)
            .await
            .expect("migrations");
        let enc = Arc::new(
            EncryptionService::new("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
                .expect("enc"),
        );
        (dir, db, enc)
    }

    fn build_app(
        db: Arc<sea_orm::DatabaseConnection>,
        enc: Arc<EncryptionService>,
        checker: Option<Arc<dyn ProjectAccessChecker>>,
        auth: Option<AuthContext>,
    ) -> Router {
        let state = Arc::new(OpsMemoryAppState {
            memory_service: Arc::new(OpsMemoryService::new(db, enc)),
            audit_service: Arc::new(NoopAuditLogger),
            project_access_checker: checker,
        });
        let router = configure_routes()
            .with_state(state)
            .layer(Extension(default_metadata()));
        if let Some(ctx) = auth {
            router.layer(Extension(ctx))
        } else {
            router
        }
    }

    #[tokio::test]
    async fn unauthenticated_request_returns_401() {
        let (_dir, db, enc) = setup_test_db().await;
        let app = build_app(db, enc, None, None);
        let resp = app
            .oneshot(
                Request::builder()
                    .uri("/ops-memory")
                    .body(Body::empty())
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn viewer_cannot_update_embedding_settings_or_record_global_memory() {
        let (_dir, db, enc) = setup_test_db().await;
        let viewer = AuthContext::new_session(test_user(2), Role::Reader);

        let app1 = build_app(db.clone(), enc.clone(), None, Some(viewer.clone()));
        let resp = app1
            .oneshot(
                Request::builder()
                    .method(Method::PUT)
                    .uri("/ops-memory/embedding-settings")
                    .header("content-type", "application/json")
                    .body(Body::from(r#"{"enabled":false,"consent_acknowledged":false}"#))
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(resp.status(), StatusCode::FORBIDDEN);

        let app2 = build_app(db, enc, None, Some(viewer));
        let resp2 = app2
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/ops-memory")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        r#"{"project_id":null,"title":"Global note","content":"secret"}"#,
                    ))
                    .expect("req"),
            )
            .await
            .expect("resp2");
        assert_eq!(resp2.status(), StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn cross_project_isolation_blocks_scoped_key_and_unauthorized_team_user() {
        let (_dir, db, enc) = setup_test_db().await;
        let svc = OpsMemoryService::new(db.clone(), enc.clone());
        let p1 = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: Some(1),
                    category: "incident".to_string(),
                    title: "Project 1 redis timeout".to_string(),
                    content: "Redis connection pool saturated on project one".to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("p1");
        let p2 = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: Some(2),
                    category: "incident".to_string(),
                    title: "Project 2 redis timeout".to_string(),
                    content: "Project two confidential database failover details".to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("p2");
        let _global = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: None,
                    category: "server".to_string(),
                    title: "Global kernel tuning".to_string(),
                    content: "Redis vm.overcommit_memory global host setting".to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("global");

        // Project-1 scoped API key is blocked from global REST route by enforce_api_key_path (403)...
        let scoped_key = AuthContext::new_api_key(
            test_user(1),
            Some(Role::Admin),
            None,
            "p1-key".to_string(),
            10,
        )
        .with_api_key_scope(Some(ApiKeyScope {
            project_id: 1,
            environment_id: None,
        }));

        let app = build_app(db.clone(), enc.clone(), None, Some(scoped_key.clone()));
        let resp = app
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/ops-memory/search")
                    .header("content-type", "application/json")
                    .body(Body::from(r#"{"query":"redis timeout","limit":10}"#))
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(resp.status(), StatusCode::FORBIDDEN);

        // ...AND when invoked via MCP extension directly, row-level isolation confines it strictly to project 1.
        let ssh_service = Arc::new(SshServerService::new(db.clone(), enc.clone()));
        let memory_service = Arc::new(OpsMemoryService::new(db.clone(), enc.clone()));
        let log_service = Arc::new(webcasa_deployment_logs::LogService::new(
            _dir.path().join("logs"),
        ));
        let advisor_service = Arc::new(crate::advisor::OpsAdvisorService::new(
            db.clone(),
            enc.clone(),
            log_service,
            memory_service.clone(),
            ssh_service.clone(),
            "http://127.0.0.1:8080",
        ));
        let ext = WebcasaMcpExtension::new(
            ssh_service,
            memory_service,
            advisor_service,
            Arc::new(NoopAuditLogger),
            None,
        );
        let mcp_res = ext
            .call_tool(
                TOOL_MEMORY_SEARCH,
                &serde_json::json!({"query": "redis timeout", "limit": 10}),
                &scoped_key,
                &default_metadata(),
                false,
            )
            .await
            .expect("mcp scoped search");
        let parsed: OpsMemorySearchResponse =
            serde_json::from_str(&mcp_res.content[0].text).expect("json");
        assert_eq!(parsed.hits.len(), 1);
        assert_eq!(parsed.hits[0].memory.id, p1.id);
        assert_eq!(parsed.hits[0].match_mode, "hybrid_vector");

        // Non-admin developer with ProjectAccessChecker allowing only project 1 sees ONLY project 1
        // on REST list & search, and deleting project 2's row returns 404 (row-level WHERE predicate).
        let dev = AuthContext::new_session(test_user(3), Role::User);
        let app_dev_search = build_app(
            db.clone(),
            enc.clone(),
            Some(Arc::new(AllowOnlyProject1Checker)),
            Some(dev.clone()),
        );
        let dev_search_resp = app_dev_search
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/ops-memory/search")
                    .header("content-type", "application/json")
                    .body(Body::from(r#"{"query":"redis timeout","limit":10}"#))
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(dev_search_resp.status(), StatusCode::OK);
        let dev_search_bytes = axum::body::to_bytes(dev_search_resp.into_body(), 1024 * 1024)
            .await
            .expect("body");
        let dev_parsed: OpsMemorySearchResponse =
            serde_json::from_slice(&dev_search_bytes).expect("json");
        assert_eq!(dev_parsed.hits.len(), 1);
        assert_eq!(dev_parsed.hits[0].memory.id, p1.id);

        let app_del = build_app(
            db.clone(),
            enc.clone(),
            Some(Arc::new(AllowOnlyProject1Checker)),
            Some(dev.clone()),
        );
        let del_resp = app_del
            .oneshot(
                Request::builder()
                    .method(Method::DELETE)
                    .uri(format!("/ops-memory/{}", p2.id))
                    .body(Body::empty())
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(del_resp.status(), StatusCode::NOT_FOUND);

        let app_dev = build_app(
            db,
            enc,
            Some(Arc::new(AllowOnlyProject1Checker)),
            Some(dev),
        );
        let list_resp = app_dev
            .oneshot(
                Request::builder()
                    .uri("/ops-memory")
                    .body(Body::empty())
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(list_resp.status(), StatusCode::OK);
        let list_bytes = axum::body::to_bytes(list_resp.into_body(), 1024 * 1024)
            .await
            .expect("body");
        let listed: OpsMemoryListResponse = serde_json::from_slice(&list_bytes).expect("json");
        assert_eq!(listed.total, 1);
        assert_eq!(listed.items[0].id, p1.id);
    }

    #[tokio::test]
    async fn external_embedding_settings_reject_http_private_ip_and_missing_consent() {
        let (_dir, db, enc) = setup_test_db().await;
        let admin = AuthContext::new_session(test_user(1), Role::Admin);

        // Missing consent -> 400
        let app1 = build_app(db.clone(), enc.clone(), None, Some(admin.clone()));
        let r1 = app1
            .oneshot(
                Request::builder()
                    .method(Method::PUT)
                    .uri("/ops-memory/embedding-settings")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        r#"{"enabled":true,"provider_base_url":"https://api.openai.com/v1","model":"text-embedding-3-small","api_key":"sk-test","consent_acknowledged":false}"#,
                    ))
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(r1.status(), StatusCode::BAD_REQUEST);

        // Loopback SSRF -> 400
        let app2 = build_app(db, enc, None, Some(admin));
        let r2 = app2
            .oneshot(
                Request::builder()
                    .method(Method::PUT)
                    .uri("/ops-memory/embedding-settings")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        r#"{"enabled":true,"provider_base_url":"https://127.0.0.1/v1","model":"text-embedding-3-small","api_key":"sk-test","consent_acknowledged":true}"#,
                    ))
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(r2.status(), StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn mcp_extension_gates_write_tools_and_api_key_cannot_approve_ssh_action() {
        let (_dir, db, enc) = setup_test_db().await;
        let ssh_service = Arc::new(SshServerService::new(db.clone(), enc.clone()));
        let memory_service = Arc::new(OpsMemoryService::new(db.clone(), enc.clone()));
        let audit: Arc<dyn AuditLogger> = Arc::new(NoopAuditLogger);
        let log_service = Arc::new(webcasa_deployment_logs::LogService::new(
            _dir.path().join("logs"),
        ));
        let advisor_service = Arc::new(crate::advisor::OpsAdvisorService::new(
            db.clone(),
            enc.clone(),
            log_service,
            memory_service.clone(),
            ssh_service.clone(),
            "http://127.0.0.1:8080",
        ));

        let ext = WebcasaMcpExtension::new(
            ssh_service.clone(),
            memory_service.clone(),
            advisor_service,
            audit.clone(),
            None,
        );

        // Read-only mode exposes ONLY the 6 read-only/advisory tools.
        let ro_names: Vec<String> = ext.tools(false).into_iter().map(|t| t.name).collect();
        assert_eq!(
            ro_names,
            vec![
                TOOL_SSH_LIST_SERVERS,
                TOOL_SSH_INSPECT_SERVER,
                TOOL_MEMORY_SEARCH,
                crate::extension::TOOL_PROJECT_DIAGNOSE,
                crate::extension::TOOL_VERIFY_PRODUCTION,
                crate::extension::TOOL_DEPLOY_PLAN,
            ]
        );
        // Write mode exposes all 8 tools.
        let rw_names: Vec<String> = ext.tools(true).into_iter().map(|t| t.name).collect();
        assert_eq!(
            rw_names,
            vec![
                TOOL_SSH_LIST_SERVERS,
                TOOL_SSH_INSPECT_SERVER,
                TOOL_MEMORY_SEARCH,
                crate::extension::TOOL_PROJECT_DIAGNOSE,
                crate::extension::TOOL_VERIFY_PRODUCTION,
                crate::extension::TOOL_DEPLOY_PLAN,
                TOOL_MEMORY_RECORD,
                TOOL_SSH_REQUEST_ACTION,
            ]
        );

        // Create a verified SSH server so MCP can propose an action on it.
        let server = ssh_service
            .create_server(CreateSshServerInput {
                name: "edge-node".to_string(),
                host: "198.51.100.25".to_string(),
                port: Some(22),
                username: "deploy".to_string(),
                auth_type: SshAuthType::Password,
                credential: Zeroizing::new("secret-password".to_string()),
                passphrase: None,
                host_key_algorithm: Some("ssh-ed25519".to_string()),
                host_key_fingerprint: Some(
                    "SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA".to_string(),
                ),
                tags: vec!["prod".to_string()],
                published_bind_ip: None,
                allow_public_port_bind: false,
                compose_root_dir: None,
            })
            .await
            .expect("create server");

        let admin_api_key = AuthContext::new_api_key(
            test_user(1),
            Some(Role::Admin),
            Some(vec![
                Permission::ProjectsRead,
                Permission::ProjectsWrite,
                Permission::SystemRead,
                Permission::SystemAdmin,
            ]),
            "mcp-agent-key".to_string(),
            99,
        );

        // Calling write tool with write_enabled=false is rejected.
        let denied = ext
            .call_tool(
                TOOL_SSH_REQUEST_ACTION,
                &serde_json::json!({
                    "server_id": server.id,
                    "action_type": "container_restart",
                    "container": "demo-app"
                }),
                &admin_api_key,
                &default_metadata(),
                false,
            )
            .await;
        assert!(denied.is_err());

        // Calling with write_enabled=true creates a pending approval ticket (never executes).
        let res = ext
            .call_tool(
                TOOL_SSH_REQUEST_ACTION,
                &serde_json::json!({
                    "server_id": server.id,
                    "action_type": "container_restart",
                    "container": "demo-app"
                }),
                &admin_api_key,
                &default_metadata(),
                true,
            )
            .await
            .expect("request action");
        let parsed: serde_json::Value =
            serde_json::from_str(&res.content[0].text).expect("tool json");
        assert_eq!(parsed["status"], "pending");
        let approval_id = parsed["approval_id"].as_str().expect("approval_id");
        assert_eq!(
            parsed["console_approval_path"],
            format!("/servers/ssh?approval={approval_id}")
        );

        // Prove the same MCP API key CANNOT self-approve on webcasa-ssh's approval endpoint!
        let ssh_router = configure_ssh_routes()
            .with_state(Arc::new(SshAppState {
                service: ssh_service,
                audit_service: audit,
            }))
            .layer(Extension(default_metadata()))
            .layer(Extension(admin_api_key));

        let approve_resp = ssh_router
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri(format!("/ssh-servers/approvals/{approval_id}/approve"))
                    .header("origin", "http://localhost:3000")
                    .header("host", "localhost:3000")
                    .body(Body::empty())
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(
            approve_resp.status(),
            StatusCode::FORBIDDEN,
            "API keys / MCP agents must NEVER be allowed to approve SSH actions"
        );
    }

    #[tokio::test]
    async fn mcp_ops_advisor_tools_enforce_project_scope_and_ssh_system_read() {
        let (_dir, db, enc) = setup_test_db().await;
        let ssh_service = Arc::new(SshServerService::new(db.clone(), enc.clone()));
        let memory_service = Arc::new(OpsMemoryService::new(db.clone(), enc.clone()));
        let log_service = Arc::new(webcasa_deployment_logs::LogService::new(
            _dir.path().join("logs"),
        ));
        let advisor_service = Arc::new(crate::advisor::OpsAdvisorService::new(
            db.clone(),
            enc.clone(),
            log_service,
            memory_service.clone(),
            ssh_service.clone(),
            "http://127.0.0.1:8080",
        ));

        let ext = WebcasaMcpExtension::new(
            ssh_service,
            memory_service,
            advisor_service,
            Arc::new(NoopAuditLogger),
            Some(Arc::new(AllowOnlyProject1Checker)),
        );

        // Non-admin user allowed only on project 1 MUST be denied on project 2 for all 3 advisor tools.
        let dev = AuthContext::new_session(test_user(3), Role::User);
        for tool in [
            crate::extension::TOOL_PROJECT_DIAGNOSE,
            crate::extension::TOOL_VERIFY_PRODUCTION,
            crate::extension::TOOL_DEPLOY_PLAN,
        ] {
            let err = ext
                .call_tool(
                    tool,
                    &serde_json::json!({ "project_id": 2 }),
                    &dev,
                    &default_metadata(),
                    false,
                )
                .await
                .expect_err("cross-project advisor call must be denied");
            assert!(
                matches!(err, webcasa_mcp_server::error::McpError::PermissionDenied { .. }),
                "expected PermissionDenied for {tool}, got {err:?}"
            );
        }

        // Project-scoped API key (project 1) MUST be denied when asking for target_ssh_server_id.
        let scoped_key = AuthContext::new_api_key(
            test_user(1),
            Some(Role::Admin),
            Some(vec![
                Permission::ProjectsRead,
                Permission::DeploymentsRead,
                Permission::SystemRead,
            ]),
            "project1-key".to_string(),
            55,
        )
        .with_api_key_scope(Some(ApiKeyScope {
            project_id: 1,
            environment_id: Some(10),
        }));
        let ssh_denied = ext
            .call_tool(
                crate::extension::TOOL_DEPLOY_PLAN,
                &serde_json::json!({ "project_id": 1, "target_ssh_server_id": 1 }),
                &scoped_key,
                &default_metadata(),
                false,
            )
            .await
            .expect_err("project-scoped key cannot inspect SSH servers");
        assert!(matches!(
            ssh_denied,
            webcasa_mcp_server::error::McpError::PermissionDenied { .. }
        ));

        // Environment-scoped API key (project 1, env 10) MUST be denied on env 20 across all 3 tools.
        for tool in [
            crate::extension::TOOL_PROJECT_DIAGNOSE,
            crate::extension::TOOL_VERIFY_PRODUCTION,
            crate::extension::TOOL_DEPLOY_PLAN,
        ] {
            let env_denied = ext
                .call_tool(
                    tool,
                    &serde_json::json!({ "project_id": 1, "environment_id": 20 }),
                    &scoped_key,
                    &default_metadata(),
                    false,
                )
                .await
                .expect_err("cross-environment advisor call must be denied");
            assert!(
                matches!(
                    env_denied,
                    webcasa_mcp_server::error::McpError::PermissionDenied { .. }
                ),
                "expected PermissionDenied for {tool} on env 20, got {env_denied:?}"
            );
        }

        // Fail-closed: when project_access_checker is None, a non-admin user MUST be denied.
        let fail_closed_ext = WebcasaMcpExtension::new(
            Arc::new(SshServerService::new(db.clone(), enc.clone())),
            Arc::new(OpsMemoryService::new(db.clone(), enc.clone())),
            Arc::new(crate::advisor::OpsAdvisorService::new(
                db.clone(),
                enc.clone(),
                Arc::new(webcasa_deployment_logs::LogService::new(
                    _dir.path().join("logs2"),
                )),
                Arc::new(OpsMemoryService::new(db.clone(), enc.clone())),
                Arc::new(SshServerService::new(db, enc)),
                "http://127.0.0.1:8080",
            )),
            Arc::new(NoopAuditLogger),
            None,
        );
        let no_checker_denied = fail_closed_ext
            .call_tool(
                crate::extension::TOOL_PROJECT_DIAGNOSE,
                &serde_json::json!({ "project_id": 1 }),
                &dev,
                &default_metadata(),
                false,
            )
            .await
            .expect_err("missing project_access_checker must fail closed for non-admin");
        assert!(matches!(
            no_checker_denied,
            webcasa_mcp_server::error::McpError::PermissionDenied { .. }
        ));
    }
}
