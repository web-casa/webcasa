// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! `TempsPlugin` wiring for the application-layer Global Action Center.

use std::sync::Arc;

use webcasa_core::plugin::{PluginContext, PluginError, PluginRoutes, ServiceRegistrationContext};
use webcasa_core::ProjectAccessChecker;
use webcasa_database::DbConnection;
use utoipa::OpenApi;

use super::{handler, service::ActionItemsService};

pub(crate) struct ActionCenterPlugin;

impl ActionCenterPlugin {
    pub(crate) fn new() -> Self {
        Self
    }
}

impl Default for ActionCenterPlugin {
    fn default() -> Self {
        Self::new()
    }
}

impl webcasa_core::plugin::TempsPlugin for ActionCenterPlugin {
    fn name(&self) -> &'static str {
        "action-center"
    }

    fn register_services<'a>(
        &'a self,
        context: &'a ServiceRegistrationContext,
    ) -> std::pin::Pin<
        Box<
            dyn std::prelude::rust_2024::Future<
                    Output = webcasa_core::anyhow::Result<(), PluginError>,
                > + Send
                + 'a,
        >,
    > {
        Box::pin(async move {
            let db = context.require_service::<DbConnection>();
            let checker = context.get_service::<dyn ProjectAccessChecker>();
            let service = Arc::new(ActionItemsService::new(db, checker));
            context.register_service(service);
            Ok(())
        })
    }

    fn configure_routes(&self, context: &PluginContext) -> Option<PluginRoutes> {
        let db = context.get_service::<DbConnection>()?;
        let checker = context.get_service::<dyn ProjectAccessChecker>();
        // Rebuild with the resolved ProjectAccessChecker because other plugins
        // (such as TeamsPlugin) may register it after `register_services`.
        let service = Arc::new(ActionItemsService::new(db, checker));
        Some(PluginRoutes::new(handler::configure_routes(service)))
    }

    fn openapi_schema(&self) -> Option<utoipa::openapi::OpenApi> {
        Some(handler::ActionCenterApiDoc::openapi())
    }

    fn configure_middleware(
        &self,
        _context: &PluginContext,
    ) -> Option<webcasa_core::plugin::PluginMiddlewareCollection> {
        None
    }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    use std::sync::Arc;

    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use chrono::{Duration, Utc};
    use sea_orm::{ActiveModelTrait, ConnectionTrait, Set, Statement};
    use webcasa_auth::{ApiKeyScope, AuthContext, Permission, Role};
    use webcasa_core::plugin::TempsPlugin;
    use webcasa_core::ProjectAccessChecker;
    use webcasa_entities::{
        alarms, deployments, domains, environments, preset::Preset, projects,
        upstream_config::UpstreamList, users,
    };
    use webcasa_test_utils::TestDatabase;
    use tower::ServiceExt;

    use super::super::handler::configure_routes;
    use super::super::service::{ActionItemKind, ActionItemsResponse, ActionItemsService};
    use super::ActionCenterPlugin;

    struct StaticProjectAccessChecker {
        allowed_project_id: i32,
    }

    #[async_trait::async_trait]
    impl ProjectAccessChecker for StaticProjectAccessChecker {
        async fn user_can_access_project(
            &self,
            _user_id: i32,
            project_id: i32,
        ) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
            Ok(project_id == self.allowed_project_id)
        }

        async fn user_can_access_projects(
            &self,
            _user_id: i32,
            project_ids: &[i32],
        ) -> Result<BTreeMap<i32, bool>, Box<dyn std::error::Error + Send + Sync>> {
            Ok(project_ids
                .iter()
                .map(|&id| (id, id == self.allowed_project_id))
                .collect())
        }
    }

    fn test_user(id: i32) -> users::Model {
        let now = Utc::now();
        users::Model {
            id,
            name: "Operator".to_string(),
            email: "operator@example.test".to_string(),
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
            oidc_subject: None,
            oidc_provider_id: None,
            created_at: now,
            updated_at: now,
        }
    }

    #[test]
    fn plugin_exposes_action_items_openapi_route() {
        let plugin = ActionCenterPlugin::new();
        assert_eq!(plugin.name(), "action-center");
        let schema = plugin.openapi_schema().expect("openapi schema");
        assert!(schema.paths.paths.contains_key("/system/action-items"));
    }

    #[tokio::test]
    async fn action_items_enforce_cross_project_system_token_and_ai_isolation() {
        let test_db = TestDatabase::with_migrations()
            .await
            .expect("migrated test db");
        let db = test_db.db.clone();
        let now = Utc::now();

        // Seed two projects: p1 (allowed for non-admin user) and p2 (forbidden for non-admin user).
        let p1 = projects::ActiveModel {
            name: Set("Alpha App".to_string()),
            slug: Set("alpha-app".to_string()),
            repo_name: Set("alpha".to_string()),
            repo_owner: Set("org".to_string()),
            preset: Set(Preset::NextJs),
            main_branch: Set("main".to_string()),
            directory: Set("/".to_string()),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert p1");

        let p2 = projects::ActiveModel {
            name: Set("Secret Beta".to_string()),
            slug: Set("secret-beta".to_string()),
            repo_name: Set("beta".to_string()),
            repo_owner: Set("org".to_string()),
            preset: Set(Preset::NextJs),
            main_branch: Set("main".to_string()),
            directory: Set("/".to_string()),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert p2");

        let env1 = environments::ActiveModel {
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("alpha".to_string()),
            host: Set("alpha.example.test".to_string()),
            upstreams: Set(UpstreamList::default()),
            project_id: Set(p1.id),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert env1");

        let env2 = environments::ActiveModel {
            name: Set("production".to_string()),
            slug: Set("production".to_string()),
            subdomain: Set("beta".to_string()),
            host: Set("beta.example.test".to_string()),
            upstreams: Set(UpstreamList::default()),
            project_id: Set(p2.id),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert env2");

        // Latest failed deployment on p1 and p2.
        deployments::ActiveModel {
            project_id: Set(p1.id),
            environment_id: Set(env1.id),
            slug: Set("alpha-1".to_string()),
            state: Set("failed".to_string()),
            cancelled_reason: Set(Some("Build failed".to_string())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert failed d1");

        deployments::ActiveModel {
            project_id: Set(p2.id),
            environment_id: Set(env2.id),
            slug: Set("beta-1".to_string()),
            state: Set("failed".to_string()),
            cancelled_reason: Set(Some("Build failed".to_string())),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert failed d2");

        // System alarm (project_id IS NULL) + project alarms for p1 and p2.
        alarms::ActiveModel {
            project_id: Set(None),
            alarm_type: Set("disk_space".to_string()),
            severity: Set("critical".to_string()),
            status: Set("firing".to_string()),
            title: Set("Root disk above 90%".to_string()),
            message: Set(Some("Free space is low".to_string())),
            fired_at: Set(now),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert sys alarm");

        alarms::ActiveModel {
            project_id: Set(Some(p2.id)),
            alarm_type: Set("container_crash".to_string()),
            severity: Set("critical".to_string()),
            status: Set("firing".to_string()),
            title: Set("Secret Beta container crash".to_string()),
            fired_at: Set(now),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert p2 alarm");

        // Expiring domain + healthy domain with NULL expiration_time.
        domains::ActiveModel {
            domain: Set("expiring.example.test".to_string()),
            status: Set("active".to_string()),
            expiration_time: Set(Some(now + Duration::days(2))),
            is_wildcard: Set(false),
            verification_method: Set("http-01".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert expiring domain");

        domains::ActiveModel {
            domain: Set("pending-null-exp.example.test".to_string()),
            status: Set("pending".to_string()),
            expiration_time: Set(None),
            is_wildcard: Set(false),
            verification_method: Set("http-01".to_string()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        }
        .insert(db.as_ref())
        .await
        .expect("insert pending domain");

        // Pending SSH approval.
        let now_str = now.to_rfc3339();
        let exp_str = (now + Duration::minutes(15)).to_rfc3339();
        db.execute_raw(Statement::from_sql_and_values(
            db.get_database_backend(),
            "INSERT INTO ssh_servers (name, host, port, username, auth_type, encrypted_credential, status, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            [
                "edge-01".into(),
                "10.0.1.5".into(),
                22i32.into(),
                "ops".into(),
                "private_key".into(),
                "enc:dummy".into(),
                "online".into(),
                now_str.clone().into(),
                now_str.clone().into(),
            ],
        ))
        .await
        .expect("insert ssh server");
        db.execute_raw(Statement::from_sql_and_values(
            db.get_database_backend(),
            "INSERT INTO ssh_action_approvals (id, server_id, action_type, payload_sha256, summary_json, requested_by_user_id, requested_via, status, expires_at, created_at, updated_at) VALUES (?1, 1, 'compose_up', 'abc123', '{}', 1, 'mcp', 'pending', ?2, ?3, ?4)",
            [
                "appr-100".into(),
                exp_str.into(),
                now_str.clone().into(),
                now_str.into(),
            ],
        ))
        .await
        .expect("insert ssh approval");

        let checker: Arc<dyn ProjectAccessChecker> = Arc::new(StaticProjectAccessChecker {
            allowed_project_id: p1.id,
        });
        let service = Arc::new(ActionItemsService::new(db, Some(checker)));
        let app = configure_routes(service.clone());

        // 1. Unauthenticated -> 401
        let unauth_resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/system/action-items")
                    .body(Body::empty())
                    .expect("req"),
            )
            .await
            .expect("resp");
        assert_eq!(unauth_resp.status(), StatusCode::UNAUTHORIZED);

        // 2. AiToolCall -> 403
        let mut ai_req = Request::builder()
            .uri("/system/action-items")
            .body(Body::empty())
            .expect("req");
        ai_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(1), Role::Admin));
        ai_req
            .extensions_mut()
            .insert(webcasa_core::ai_tool_call::AiToolCall);
        let ai_resp = app.clone().oneshot(ai_req).await.expect("resp");
        assert_eq!(ai_resp.status(), StatusCode::FORBIDDEN);

        // 3. Deployment token -> 403
        let mut dt_req = Request::builder()
            .uri("/system/action-items")
            .body(Body::empty())
            .expect("req");
        dt_req
            .extensions_mut()
            .insert(AuthContext::new_deployment_token(
                p1.id,
                Some(env1.id),
                None,
                1,
                "dt".to_string(),
                vec![],
            ));
        let dt_resp = app.clone().oneshot(dt_req).await.expect("resp");
        assert_eq!(dt_resp.status(), StatusCode::FORBIDDEN);

        // 4. Non-admin user with access ONLY to p1 sees ONLY p1's failed deployment
        //    (no SSH approvals, no system alarms, no p2 items, no domains).
        let mut user_req = Request::builder()
            .uri("/system/action-items")
            .body(Body::empty())
            .expect("req");
        user_req.extensions_mut().insert(
            AuthContext::new_api_key(
                test_user(2),
                None,
                Some(vec![Permission::DeploymentsRead]),
                "team-key".to_string(),
                10,
            ),
        );
        let user_resp = app.clone().oneshot(user_req).await.expect("resp");
        assert_eq!(user_resp.status(), StatusCode::OK);
        let user_bytes = axum::body::to_bytes(user_resp.into_body(), 64 * 1024)
            .await
            .expect("bytes");
        let user_body: ActionItemsResponse = serde_json::from_slice(&user_bytes).expect("json");
        assert_eq!(user_body.total_visible, 1);
        assert_eq!(user_body.items[0].kind, ActionItemKind::FailedDeployment);
        assert_eq!(user_body.items[0].project_id, Some(p1.id));
        assert!(user_body.items[0].action_href.starts_with("/projects/alpha-app/deployments/"));

        // 5. Project-scoped Admin API key for p1 is rejected at the HTTP layer (403 on `/system/*`)
        //    AND even if invoked at the service layer, defense-in-depth scope filtering ensures
        //    it cannot see system alarms, SSH approvals, domains, or other projects.
        let scoped_auth = AuthContext::new_api_key(
            test_user(1),
            Some(Role::Admin),
            None,
            "scoped-key".to_string(),
            11,
        )
        .with_api_key_scope(Some(ApiKeyScope {
            project_id: p1.id,
            environment_id: None,
        }));
        let mut scoped_req = Request::builder()
            .uri("/system/action-items")
            .body(Body::empty())
            .expect("req");
        scoped_req.extensions_mut().insert(scoped_auth.clone());
        let scoped_resp = app.clone().oneshot(scoped_req).await.expect("resp");
        assert_eq!(scoped_resp.status(), StatusCode::FORBIDDEN);

        let scoped_body = service
            .list_for_caller(&scoped_auth, None)
            .await
            .expect("service defense-in-depth");
        assert_eq!(scoped_body.total_visible, 1);
        assert_eq!(scoped_body.items[0].project_id, Some(p1.id));

        // 6. Full instance admin sees all 6 authorized items (1 SSH, 1 sys alarm, 1 p2 alarm, 2 failed deployments, 1 expiring cert; excludes pending-null-exp).
        let mut admin_req = Request::builder()
            .uri("/system/action-items")
            .body(Body::empty())
            .expect("req");
        admin_req
            .extensions_mut()
            .insert(AuthContext::new_session(test_user(1), Role::Admin));
        let admin_resp = app.oneshot(admin_req).await.expect("resp");
        assert_eq!(admin_resp.status(), StatusCode::OK);
        let admin_bytes = axum::body::to_bytes(admin_resp.into_body(), 64 * 1024)
            .await
            .expect("bytes");
        let admin_body: ActionItemsResponse = serde_json::from_slice(&admin_bytes).expect("json");
        assert_eq!(admin_body.total_visible, 6);
        assert_eq!(admin_body.critical_count, 4);
        assert_eq!(admin_body.warning_count, 2);
        assert!(!admin_body
            .items
            .iter()
            .any(|i| i.title.contains("pending-null-exp")));
    }

    struct NarrowedProjectPermissionChecker {
        narrowed_project_id: i32,
        allowed_project_id: i32,
        hidden_project_id: i32,
    }

    #[async_trait::async_trait]
    impl ProjectAccessChecker for NarrowedProjectPermissionChecker {
        async fn user_can_access_project(
            &self,
            _user_id: i32,
            project_id: i32,
        ) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
            Ok(project_id == self.narrowed_project_id || project_id == self.allowed_project_id)
        }

        async fn effective_project_permissions(
            &self,
            _user_id: i32,
            project_id: i32,
        ) -> Result<Option<Vec<String>>, Box<dyn std::error::Error + Send + Sync>> {
            if project_id == self.narrowed_project_id {
                // Member belongs to the team, but project role excludes `deployments:read`.
                Ok(Some(vec!["projects:read".to_string()]))
            } else if project_id == self.allowed_project_id {
                Ok(Some(vec!["deployments:read".to_string()]))
            } else {
                Ok(Some(Vec::new()))
            }
        }

        async fn hidden_project_ids(
            &self,
            _user_id: i32,
        ) -> Result<Option<Vec<i32>>, Box<dyn std::error::Error + Send + Sync>> {
            Ok(Some(vec![self.hidden_project_id]))
        }
    }

    #[tokio::test]
    async fn action_items_enforce_fine_grained_project_permissions_and_hidden_pushdown() {
        let test_db = TestDatabase::with_migrations().await.expect("test db");
        let db = test_db.db.clone();
        let now = Utc::now();

        let make_project = |slug: &str| projects::ActiveModel {
            name: Set(slug.to_string()),
            slug: Set(slug.to_string()),
            repo_name: Set(slug.to_string()),
            repo_owner: Set("org".to_string()),
            directory: Set("/".to_string()),
            main_branch: Set("main".to_string()),
            preset: Set(Preset::Dockerfile),
            source_type: Set(webcasa_entities::source_type::SourceType::Git),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };

        let p_narrowed = make_project("narrowed-app")
            .insert(db.as_ref())
            .await
            .expect("p_narrowed");
        let p_allowed = make_project("allowed-app")
            .insert(db.as_ref())
            .await
            .expect("p_allowed");
        let p_hidden = make_project("hidden-noisy-app")
            .insert(db.as_ref())
            .await
            .expect("p_hidden");

        let make_env = |pid: i32, slug: &str| environments::ActiveModel {
            project_id: Set(pid),
            name: Set("prod".to_string()),
            slug: Set("prod".to_string()),
            subdomain: Set(slug.to_string()),
            host: Set(format!("{slug}.example.test")),
            upstreams: Set(UpstreamList::new()),
            created_at: Set(now),
            updated_at: Set(now),
            ..Default::default()
        };
        let env_narrowed = make_env(p_narrowed.id, "narrowed-prod")
            .insert(db.as_ref())
            .await
            .expect("env_narrowed");
        let env_allowed = make_env(p_allowed.id, "allowed-prod")
            .insert(db.as_ref())
            .await
            .expect("env_allowed");

        // 1. Seed 105 newer alarms on the hidden project (more than one 100-row page!)
        for i in 0..105 {
            alarms::ActiveModel {
                project_id: Set(Some(p_hidden.id)),
                environment_id: Set(None),
                deployment_id: Set(None),
                container_id: Set(None),
                alarm_type: Set("cpu_high".to_string()),
                severity: Set("critical".to_string()),
                status: Set("firing".to_string()),
                title: Set(format!("Hidden noisy alarm #{i}")),
                message: Set(Some("Should be excluded by SQL pushdown".to_string())),
                metadata: Set(None),
                fired_at: Set(now - Duration::seconds(i)),
                acknowledged_at: Set(None),
                acknowledged_by: Set(None),
                resolved_at: Set(None),
                silenced_until: Set(None),
                created_at: Set(now),
                updated_at: Set(now),
                ..Default::default()
            }
            .insert(db.as_ref())
            .await
            .expect("hidden alarm");
        }

        // 2. Seed an older alarm on the allowed project AND an alarm on the narrowed project
        for (pid, title, mins_ago) in [
            (p_narrowed.id, "Narrowed project alarm", 10),
            (p_allowed.id, "Allowed project older alarm", 60),
        ] {
            alarms::ActiveModel {
                project_id: Set(Some(pid)),
                environment_id: Set(None),
                deployment_id: Set(None),
                container_id: Set(None),
                alarm_type: Set("memory_high".to_string()),
                severity: Set("critical".to_string()),
                status: Set("firing".to_string()),
                title: Set(title.to_string()),
                message: Set(Some("Details".to_string())),
                metadata: Set(None),
                fired_at: Set(now - Duration::minutes(mins_ago)),
                acknowledged_at: Set(None),
                acknowledged_by: Set(None),
                resolved_at: Set(None),
                silenced_until: Set(None),
                created_at: Set(now),
                updated_at: Set(now),
                ..Default::default()
            }
            .insert(db.as_ref())
            .await
            .expect("alarm");
        }

        // 3. Seed failed deployments on both narrowed and allowed projects
        for (pid, eid, slug) in [
            (p_narrowed.id, env_narrowed.id, "narrowed-fail"),
            (p_allowed.id, env_allowed.id, "allowed-fail"),
        ] {
            deployments::ActiveModel {
                project_id: Set(pid),
                environment_id: Set(eid),
                slug: Set(slug.to_string()),
                state: Set("failed".to_string()),
                created_at: Set(now - Duration::minutes(5)),
                updated_at: Set(now - Duration::minutes(5)),
                ..Default::default()
            }
            .insert(db.as_ref())
            .await
            .expect("dep");
        }

        let checker: Arc<dyn ProjectAccessChecker> = Arc::new(NarrowedProjectPermissionChecker {
            narrowed_project_id: p_narrowed.id,
            allowed_project_id: p_allowed.id,
            hidden_project_id: p_hidden.id,
        });
        let service = ActionItemsService::new(db, Some(checker));

        let user_auth = AuthContext::new_api_key(
            test_user(42),
            None,
            Some(vec![Permission::DeploymentsRead]),
            "narrowed-key".to_string(),
            99,
        );
        let res = service
            .list_for_caller(&user_auth, None)
            .await
            .expect("list for caller");

        // Must see BOTH allowed-project items (even behind 105 hidden alarms),
        // and ZERO items from the narrowed project or hidden project.
        assert_eq!(res.total_visible, 2);
        assert!(!res.counts_capped);
        assert!(res
            .items
            .iter()
            .all(|item| item.project_id == Some(p_allowed.id)));
    }
}
