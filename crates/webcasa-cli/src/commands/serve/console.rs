// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use argon2::{Argon2, PasswordHasher};
use axum::body::Body;
use axum::extract::Request;
use axum::http::{header, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Router;
use chrono;
use colored::Colorize;
use futures::FutureExt;
use include_dir::{include_dir, Dir};
use rand::RngExt;
use sea_orm::{ActiveModelTrait, EntityTrait, Set};
use std::io::{self, Write};
use std::path::PathBuf;
use std::sync::Arc;
use webcasa_ai_api_tools::allowlists::{ai_read_allowlist, ai_read_safe_posts, ai_write_allowlist};
use webcasa_audit::AuditPlugin;
use webcasa_auth::{ApiKeyPlugin, AuthPlugin};
use webcasa_backup::BackupPlugin;
use webcasa_config::ServerConfig;
use webcasa_config_handlers::ConfigPlugin;
use webcasa_core::plugin::{PluginManager, TempsPlugin};
// `TempsPlugin` is used both directly (extra_plugins field) and through
// `dyn TempsPlugin` in `ConsoleApiParams`.
use super::action_center::ActionCenterPlugin;
use super::static_files::StaticFilesPlugin;
use webcasa_core::{CookieCrypto, EncryptionService};
use webcasa_database::DbConnection;
use webcasa_deployer::plugin::DeployerPlugin;
use webcasa_deployer::traefik_discovery::DriftAlarmSink;
use webcasa_deployment_logs::LogsPlugin;
use webcasa_deployments::DeploymentsPlugin;
use webcasa_dns::DnsPlugin;
use webcasa_domains::DomainsPlugin;
use webcasa_entities::users;
use webcasa_environments::EnvironmentsPlugin;
use webcasa_git::GitPlugin;
use webcasa_import::ImportPlugin;
use webcasa_infra::InfraPlugin;
use webcasa_mcp_server::{McpHandlerState, McpServerPlugin};
use webcasa_monitoring::{
    AlarmService, ContainerHealthConfig, ContainerHealthMonitor, ContainerRuntimeResolver,
    DiskSpaceMonitor, MonitoringPlugin, OutageDetectionService,
};
use webcasa_notifications::NotificationsPlugin;
use webcasa_presets::templates::TemplateService;
use webcasa_project_groups::ProjectGroupsPlugin;
use webcasa_projects::ProjectsPlugin;
use webcasa_providers::ProvidersPlugin;
use webcasa_proxy::ProxyPlugin;
use webcasa_queue::QueuePlugin;
use webcasa_teams::TeamsPlugin;
use webcasa_webhooks::WebhooksPlugin;
use webcasa_mcp::WebcasaMcpPlugin;
use webcasa_ssh::WebcasaSshPlugin;
use tokio::net::TcpListener;
use tracing::{debug, info, warn};

// Multi-node support
use webcasa_deployments::handlers::nodes::NodeAppState;
use webcasa_deployments::jobs::node_health_check::{
    check_control_plane_resources, check_drain_completion, check_node_health, check_node_resources,
    failover_due_nodes, notify_nodes_offline, refresh_control_plane_metrics,
    restore_recovered_replicas, spawn_node_alarm_recovery, HeartbeatWatch, NodeResourceWatch,
};
use webcasa_deployments::services::node_service::NodeService;
use utoipa_swagger_ui::SwaggerUi;

// Embed the dist directory at compile time
static WEBSITE: Dir = include_dir!("$CARGO_MANIFEST_DIR/dist");

/// Optional replacement UI bundle supplied by an embedding binary (EE or
/// another downstream build) via [`crate::set_embedded_ui`] before `dispatch`. When
/// set, the SPA fallback serves this bundle at the document root instead of
/// the OSS console. The OSS console's API surface is unaffected.
static WEBSITE_OVERRIDE: std::sync::OnceLock<&'static Dir<'static>> = std::sync::OnceLock::new();

pub(crate) fn set_embedded_ui(dir: &'static Dir<'static>) -> Result<(), &'static str> {
    WEBSITE_OVERRIDE
        .set(dir)
        .map_err(|_| "embedded UI override already set")
}

/// Optional extra listener that serves the ORIGINAL temps console (admin API
/// and original SPA bundle) when the document root has been overridden by an
/// embedding binary. A separate listener — not a path prefix — because the
/// console SPA assumes it owns its origin (absolute asset paths, client-side
/// routing). Bind to loopback unless you mean to expose it.
static PLATFORM_CONSOLE_ADDR: std::sync::OnceLock<String> = std::sync::OnceLock::new();

pub(crate) fn set_platform_console_addr(addr: String) -> Result<(), &'static str> {
    PLATFORM_CONSOLE_ADDR
        .set(addr)
        .map_err(|_| "platform console address already set")
}

fn website() -> &'static Dir<'static> {
    WEBSITE_OVERRIDE.get().copied().unwrap_or(&WEBSITE)
}

async fn track_server_errors(
    req: axum::extract::Request,
    next: axum::middleware::Next,
) -> axum::response::Response {
    let route = req
        .extensions()
        .get::<axum::extract::MatchedPath>()
        .map(|matched| matched.as_str().to_owned());
    let method = req.method().as_str().to_owned();
    let response = next.run(req).await;
    if response.status().is_server_error() {
        webcasa_core::error_metrics::record_http_5xx(
            &method,
            route.as_deref().unwrap_or("unmatched"),
            response.status().as_u16(),
        );
    }
    response
}

/// This user is referenced by webhook-created resources (e.g., GitHub App installations)
/// that don't have an authenticated user context.
async fn ensure_system_user(db: &sea_orm::DatabaseConnection) -> anyhow::Result<()> {
    let system_user_exists = users::Entity::find_by_id(0)
        .one(db)
        .await
        .map_err(|e| anyhow::anyhow!("Failed to check system user: {}", e))?
        .is_some();

    if !system_user_exists {
        let now = chrono::Utc::now();
        let system_user = users::ActiveModel {
            id: Set(0),
            name: Set("System".to_string()),
            email: Set("system@localhost".to_string()),
            password_hash: Set(None),
            email_verified: Set(true),
            email_verification_token: Set(None),
            email_verification_expires: Set(None),
            password_reset_token: Set(None),
            password_reset_expires: Set(None),
            must_change_password: Set(false),
            deleted_at: Set(None),
            mfa_enabled: Set(false),
            mfa_secret: Set(None),
            mfa_recovery_codes: Set(None),
            oidc_subject: Set(None),
            oidc_provider_id: Set(None),
            created_at: Set(now),
            updated_at: Set(now),
        };

        system_user
            .insert(db)
            .await
            .map_err(|e| anyhow::anyhow!("Failed to create system user: {}", e))?;
        debug!("Created system user (id=0)");
    }

    Ok(())
}

fn generate_secure_password() -> String {
    const CHARSET: &[u8] =
        b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
    let mut rng = rand::rng();
    (0..16)
        .map(|_| {
            let idx = rng.random_range(0..CHARSET.len());
            CHARSET[idx] as char
        })
        .collect()
}

async fn create_initial_admin_user(
    conn: &sea_orm::DatabaseConnection,
    email: &str,
    configured_password: Option<&str>,
) -> Result<(), InitialAdminBootstrapError> {
    use sea_orm::{ActiveModelTrait, ColumnTrait, QueryFilter, TransactionTrait};

    // Check if user with this email already exists (normalize to lowercase)
    let email_lower = email.to_lowercase();
    let existing_user = users::Entity::find()
        .filter(users::Column::Email.eq(&email_lower))
        .one(conn)
        .await
        .map_err(|source| InitialAdminBootstrapError::LookupUser {
            email: email_lower.clone(),
            source,
        })?;

    if let Some(existing_user) = existing_user {
        ensure_existing_initial_admin_is_active(existing_user.deleted_at.is_some(), &email_lower)?;
        info!("User with email {} already exists", email_lower);
        println!();
        println!(
            "{}",
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_yellow()
        );
        println!(
            "{}",
            "   ⚠️  Admin account already exists!"
                .bright_yellow()
                .bold()
        );
        println!(
            "{}",
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_yellow()
        );
        println!();
        println!(
            "{} {}",
            "Email:".bright_white().bold(),
            email_lower.bright_cyan()
        );
        println!();
        println!(
            "{}",
            "This admin account was created previously.".bright_white()
        );
        println!(
            "{}",
            "If you forgot the password, use the reset command:".bright_white()
        );
        println!();
        println!(
            "  {} {}",
            "$".bright_cyan(),
            "webcasa reset-admin-password".bright_green()
        );
        println!();
        println!(
            "{}",
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_yellow()
        );
        println!();
        return Ok(());
    }

    let password = configured_password
        .map(str::to_owned)
        .unwrap_or_else(generate_secure_password);

    // Hash the password using Argon2
    let argon2 = Argon2::default();
    let password_hash = argon2
        .hash_password(password.as_bytes())
        .map_err(|error| InitialAdminBootstrapError::HashPassword {
            email: email_lower.clone(),
            reason: error.to_string(),
        })?
        .to_string();

    // Resolve the role before creating anything so a missing role cannot leave
    // partial bootstrap state.
    let admin_role = webcasa_entities::roles::Entity::find()
        .filter(webcasa_entities::roles::Column::Name.eq("admin"))
        .one(conn)
        .await
        .map_err(|source| InitialAdminBootstrapError::LookupAdminRole {
            email: email_lower.clone(),
            source,
        })?
        .ok_or_else(|| InitialAdminBootstrapError::AdminRoleNotFound {
            email: email_lower.clone(),
        })?;

    // Create the user and role assignment atomically. A partial bootstrap would
    // leave a non-deleted user that suppresses future bootstrap attempts but
    // cannot administer the instance.
    let transaction =
        conn.begin()
            .await
            .map_err(|source| InitialAdminBootstrapError::BeginTransaction {
                email: email_lower.clone(),
                source,
            })?;

    // Create the user with normalized email
    let new_user = users::ActiveModel {
        email: Set(email_lower.clone()),
        name: Set("Admin".to_string()),
        password_hash: Set(Some(password_hash)),
        email_verified: Set(true), // Admin email is verified since provided interactively
        mfa_enabled: Set(false),
        mfa_secret: Set(None),
        mfa_recovery_codes: Set(None),
        deleted_at: Set(None),
        email_verification_token: Set(None),
        email_verification_expires: Set(None),
        password_reset_token: Set(None),
        password_reset_expires: Set(None),
        created_at: Set(chrono::Utc::now()),
        updated_at: Set(chrono::Utc::now()),
        ..Default::default()
    };

    let user = new_user.insert(&transaction).await.map_err(|source| {
        InitialAdminBootstrapError::CreateUser {
            email: email_lower.clone(),
            source,
        }
    })?;

    // Assign admin role to the user
    let user_role = webcasa_entities::user_roles::ActiveModel {
        user_id: Set(user.id),
        role_id: Set(admin_role.id),
        created_at: Set(chrono::Utc::now()),
        updated_at: Set(chrono::Utc::now()),
        ..Default::default()
    };

    user_role.insert(&transaction).await.map_err(|source| {
        InitialAdminBootstrapError::AssignAdminRole {
            email: email_lower.clone(),
            user_id: user.id,
            role_id: admin_role.id,
            source,
        }
    })?;
    transaction
        .commit()
        .await
        .map_err(|source| InitialAdminBootstrapError::CommitTransaction {
            email: email_lower.clone(),
            source,
        })?;

    println!();
    println!(
        "{}",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_green()
    );
    println!(
        "{}",
        "   🎉 Admin account created successfully!"
            .bright_white()
            .bold()
    );
    println!(
        "{}",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_green()
    );
    println!();
    println!(
        "{} {}",
        "Email:".bright_white().bold(),
        email_lower.bright_cyan()
    );
    if configured_password.is_none() {
        println!(
            "{} {}",
            "Password:".bright_white().bold(),
            password.bright_yellow().bold()
        );
        println!();
        println!(
            "{}",
            "⚠️  IMPORTANT: Save this password now!"
                .bright_yellow()
                .bold()
        );
        println!(
            "{}",
            "This is the only time it will be displayed.".bright_white()
        );
        println!(
            "{}",
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_green()
        );
        println!();

        // Interactive starts pause so the operator can save the generated password.
        // Guard against non-TTY / piped EOF so we never spin in a 100% CPU loop.
        if !std::io::IsTerminal::is_terminal(&io::stdin()) {
            warn!(
                email = %email_lower,
                "stdin is not a terminal; skipping interactive password confirmation pause"
            );
        } else {
            loop {
                print!(
                    "{} ",
                    "Have you saved the password? (y/n):".bright_white().bold()
                );
                io::stdout().flush().map_err(|source| {
                    InitialAdminBootstrapError::InteractivePrompt {
                        email: email_lower.clone(),
                        operation: "flush password confirmation prompt",
                        source,
                    }
                })?;

                let mut response = String::new();
                let bytes_read = io::stdin().read_line(&mut response).map_err(|source| {
                    InitialAdminBootstrapError::InteractivePrompt {
                        email: email_lower.clone(),
                        operation: "read password confirmation",
                        source,
                    }
                })?;
                if bytes_read == 0 {
                    warn!(
                        email = %email_lower,
                        "stdin reached EOF during password confirmation; continuing server startup"
                    );
                    break;
                }
                let response = response.trim().to_lowercase();

                if response == "y" || response == "yes" {
                    println!();
                    println!("{}", "✅ Great! Starting the server...".bright_green());
                    println!();
                    break;
                } else if response == "n" || response == "no" {
                    println!();
                    println!(
                        "{}",
                        "Please save the password before continuing.".bright_yellow()
                    );
                    println!(
                        "{} {}",
                        "Password:".bright_white().bold(),
                        password.bright_yellow().bold()
                    );
                    println!();
                } else {
                    println!(
                        "{}",
                        "Please enter 'y' for yes or 'n' for no.".bright_white()
                    );
                }
            }
        }
    } else {
        info!("Initial admin created from TEMPS_ADMIN_EMAIL and password secret file");
    }

    debug!("Created initial admin user with email: {}", email);

    Ok(())
}

#[derive(Debug, thiserror::Error)]
enum InitialAdminBootstrapError {
    #[error("failed to look up initial admin '{email}': {source}")]
    LookupUser {
        email: String,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("failed to hash password for initial admin '{email}': {reason}")]
    HashPassword { email: String, reason: String },
    #[error("failed to look up admin role while bootstrapping '{email}': {source}")]
    LookupAdminRole {
        email: String,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("admin role not found while bootstrapping initial admin '{email}'")]
    AdminRoleNotFound { email: String },
    #[error("failed to begin initial-admin transaction for '{email}': {source}")]
    BeginTransaction {
        email: String,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("failed to create initial admin user '{email}': {source}")]
    CreateUser {
        email: String,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error(
        "failed to assign admin role {role_id} to initial admin '{email}' (user {user_id}): {source}"
    )]
    AssignAdminRole {
        email: String,
        user_id: i32,
        role_id: i32,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("failed to commit initial-admin transaction for '{email}': {source}")]
    CommitTransaction {
        email: String,
        #[source]
        source: sea_orm::DbErr,
    },
    #[error("failed to {operation} for initial admin '{email}': {source}")]
    InteractivePrompt {
        email: String,
        operation: &'static str,
        #[source]
        source: std::io::Error,
    },
    #[error(transparent)]
    Configuration(#[from] InitialAdminConfigError),
}

#[derive(Debug, thiserror::Error)]
pub(crate) enum InitialAdminConfigError {
    #[error("TEMPS_ADMIN_EMAIL must be a valid email address")]
    InvalidEmail,
    #[error("TEMPS_ADMIN_EMAIL and TEMPS_ADMIN_PASSWORD_FILE must be configured together")]
    IncompleteCredentials,
    #[error("failed to read initial admin password file '{path}': {source}")]
    ReadPasswordFile {
        path: PathBuf,
        #[source]
        source: std::io::Error,
    },
    #[error("initial admin password in '{path}' does not meet complexity requirements: {reason}")]
    InvalidPassword { path: PathBuf, reason: String },
    #[error(
        "initial admin '{email}' is soft-deleted; restore it or choose a different TEMPS_ADMIN_EMAIL"
    )]
    DeletedUser { email: String },
    #[error("environment variable {name} is not valid Unicode: {source}")]
    InvalidEnvironment {
        name: &'static str,
        #[source]
        source: std::env::VarError,
    },
}

fn optional_environment_variable(
    name: &'static str,
) -> Result<Option<String>, InitialAdminConfigError> {
    optional_environment_variable_result(name, std::env::var(name))
}

fn optional_environment_variable_result(
    name: &'static str,
    result: Result<String, std::env::VarError>,
) -> Result<Option<String>, InitialAdminConfigError> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(std::env::VarError::NotPresent) => Ok(None),
        Err(source @ std::env::VarError::NotUnicode(_)) => {
            Err(InitialAdminConfigError::InvalidEnvironment { name, source })
        }
    }
}

fn normalize_configured_admin_email(value: &str) -> Result<String, InitialAdminConfigError> {
    let email = value.trim().to_lowercase();
    if !(email.contains('@') && !email.contains(char::is_whitespace)) {
        return Err(InitialAdminConfigError::InvalidEmail);
    }

    Ok(email)
}

fn configured_initial_admin(
    email: Option<&str>,
    password_file: Option<&str>,
) -> Result<Option<(String, String)>, InitialAdminConfigError> {
    let (Some(email), Some(password_file)) = (email, password_file) else {
        return if email.is_none() && password_file.is_none() {
            Ok(None)
        } else {
            Err(InitialAdminConfigError::IncompleteCredentials)
        };
    };

    let email = normalize_configured_admin_email(email)?;
    let path = PathBuf::from(password_file);
    let password_file_contents = std::fs::read_to_string(&path).map_err(|source| {
        InitialAdminConfigError::ReadPasswordFile {
            path: path.clone(),
            source,
        }
    })?;
    let password = password_file_contents
        .trim_end_matches(['\r', '\n'])
        .to_string();
    webcasa_auth::validate_password_complexity(&password).map_err(|error| {
        InitialAdminConfigError::InvalidPassword {
            path,
            reason: error.to_string(),
        }
    })?;

    Ok(Some((email, password)))
}

fn ensure_existing_initial_admin_is_active(
    is_deleted: bool,
    email: &str,
) -> Result<(), InitialAdminConfigError> {
    if is_deleted {
        return Err(InitialAdminConfigError::DeletedUser {
            email: email.to_string(),
        });
    }
    Ok(())
}

fn prompt_for_admin_email() -> anyhow::Result<Option<String>> {
    println!();
    println!(
        "{}",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_cyan()
    );
    println!(
        "{}",
        "           🚀 Welcome to Web.Casa!".bright_white().bold()
    );
    println!(
        "{}",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_cyan()
    );
    println!();
    println!(
        "{}",
        "No users found. Let's set up your admin account!".bright_yellow()
    );
    println!();
    println!("{}", "This email will be used for:".bright_white());
    println!("  {} Admin account access", "•".bright_cyan());
    println!("  {} Let's Encrypt SSL certificates", "•".bright_cyan());
    println!("  {} Important system notifications", "•".bright_cyan());
    println!();

    print!(
        "{} ",
        "Please enter your email address:".bright_white().bold()
    );
    io::stdout().flush()?;

    let mut email = String::new();
    io::stdin().read_line(&mut email)?;
    let email = email.trim().to_lowercase();

    if !(email.contains('@') && !email.contains(char::is_whitespace)) {
        println!();
        println!(
            "{}",
            "⚠️  Invalid email address. Please provide a valid email.".bright_red()
        );
        return Ok(None);
    }

    println!();
    println!(
        "{} {}",
        "✅ Email configured:".bright_green(),
        email.bright_white()
    );
    println!(
        "{}",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━".bright_cyan()
    );
    println!();

    Ok(Some(email))
}

fn create_openapi(plugin_manager: &PluginManager) -> anyhow::Result<utoipa::openapi::OpenApi> {
    let mut api_doc = plugin_manager
        .get_unified_openapi()
        .map_err(|e| anyhow::anyhow!("Failed to build unified OpenAPI schema: {}", e))?;

    // Merge node registration endpoints (not part of the plugin system)
    let nodes_doc = <webcasa_deployments::handlers::nodes::NodesApiDoc as utoipa::OpenApi>::openapi();
    api_doc.merge(nodes_doc);

    // Merge admin-gate management endpoints (also not part of the plugin system)
    let gate_doc = <super::admin_gate_handler::AdminGateApiDoc as utoipa::OpenApi>::openapi();
    api_doc.merge(gate_doc);

    Ok(api_doc)
}

/// Axum middleware that rejects unauthenticated requests to the Swagger UI
/// and OpenAPI JSON endpoint. The auth middleware stack must have already run
/// (i.e. be an outer layer) so the `AuthContext` extension is present for
/// authenticated callers. Anonymous callers — with no valid session cookie or
/// Bearer token — receive a 401 with a WWW-Authenticate hint.
async fn require_auth_for_docs(
    req: axum::extract::Request,
    next: axum::middleware::Next,
) -> axum::response::Response {
    use axum::http::header::WWW_AUTHENTICATE;
    if req.extensions().get::<webcasa_auth::AuthContext>().is_some() {
        next.run(req).await
    } else {
        Response::builder()
            .status(StatusCode::UNAUTHORIZED)
            .header(WWW_AUTHENTICATE, "Bearer realm=\"webcasa\"")
            .header(header::CONTENT_TYPE, "application/problem+json")
            .body(Body::from(
                r#"{"type":"about:blank","title":"Unauthorized","status":401,"detail":"Authentication required to access the API documentation."}"#,
            ))
            .unwrap_or_else(|_| Response::new(Body::empty()))
    }
}

fn create_swagger_router(plugin_manager: &PluginManager) -> anyhow::Result<Router> {
    let api_doc = create_openapi(plugin_manager)?;
    // Build the raw Swagger router, then add the auth-guard as an inner layer
    // (applied after the outer auth middleware has already run and injected the
    // `AuthContext` extension). Axum applies `.layer()` calls in reverse order:
    // the *last* `.layer()` wraps outermost (runs first).  Because
    // `apply_middleware_to_router` is called after we add the guard here,
    // the plugin auth middleware is the outermost shell → runs first →
    // populates `AuthContext` → then the guard reads it.
    let swagger =
        Router::new().merge(SwaggerUi::new("/swagger-ui").url("/api-docs/openapi.json", api_doc));
    // Add the auth-guard as the innermost layer (runs after auth middleware).
    let swagger_guarded = swagger.layer(axum::middleware::from_fn(require_auth_for_docs));
    // Wrap with the full plugin middleware stack (auth context injection, etc.).
    Ok(plugin_manager.apply_middleware_to_router(swagger_guarded, plugin_manager.get_middleware()))
}

/// Static file handler for embedded website
/// `GET /_temps/gate/authorize` (ADR 065 D8). Without a console session
async fn serve_static_file(req: Request) -> Response {
    with_console_security_headers(serve_static_from(website(), req))
}

/// Same, but always the ORIGINAL console bundle (for the platform-console
/// listener when the root bundle has been overridden by an embedding binary).
async fn serve_original_console(req: Request) -> Response {
    with_console_security_headers(serve_static_from(&WEBSITE, req))
}

/// Security headers every console UI (SPA fallback) response carries,
/// independent of the per-project `SecurityHeadersSettings` (which govern
/// *deployed apps* behind the proxy and default to off).
///
/// Scoped to the SPA/static fallback on purpose, not to `/api`: the console
/// frames plugin UIs served same-origin from `/api/x/{plugin}/ui/`, so a
/// blanket `X-Frame-Options: DENY` on the API would break them.
///
/// The CSP is deliberately non-restrictive about script/style/connect/img
/// sources so the SPA keeps working unchanged; it only forbids framing of the
/// console (clickjacking), `<base>` hijacking, and plugin content.
///
/// HSTS is intentionally not sent here: whether the console is reached over
/// TLS is only known from `X-Forwarded-Proto`, which a client can influence,
/// and pinning HTTPS on a plain-HTTP install would lock operators out.
const CONSOLE_SECURITY_HEADERS: &[(&str, &str)] = &[
    ("x-frame-options", "DENY"),
    ("x-content-type-options", "nosniff"),
    ("referrer-policy", "strict-origin-when-cross-origin"),
    (
        "content-security-policy",
        "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    ),
];

/// Add [`CONSOLE_SECURITY_HEADERS`] to `response`, never overriding a value
/// the handler already set.
fn with_console_security_headers(mut response: Response) -> Response {
    let headers = response.headers_mut();
    for (name, value) in CONSOLE_SECURITY_HEADERS {
        let name = header::HeaderName::from_static(name);
        if !headers.contains_key(&name) {
            headers.insert(name, header::HeaderValue::from_static(value));
        }
    }
    response
}

/// Whether a request path must never fall through to the SPA, and if so the
/// hint to add to its route-not-found problem (`Some(None)` for none).
fn unmatched_api_hint(path: &str) -> Option<Option<&'static str>> {
    if path == "/api" || path.starts_with("/api/") {
        Some(None)
    } else {
        None
    }
}

fn serve_static_from(site: &'static Dir<'static>, req: Request) -> Response {
    let raw_path = req.uri().path();

    // Never serve the SPA for /api/ paths — those should 404 if unmatched
    // by any API router (including external plugin proxies).
    if let Some(hint) = unmatched_api_hint(raw_path) {
        let mut response =
            webcasa_core::api_problems::route_not_found_with_hint(req.method(), raw_path, hint)
                .into_response();
        response.headers_mut().insert(
            header::CACHE_CONTROL,
            header::HeaderValue::from_static("no-store"),
        );
        return response;
    }

    // Remove leading slash
    let path = raw_path.strip_prefix('/').unwrap_or(raw_path);

    // Default to index.html for directory requests or root
    let path = if path.is_empty() || path.ends_with('/') {
        "index.html"
    } else {
        path
    };

    debug!("Attempting to serve static file: {}", path);

    match site.get_file(path) {
        Some(file) => {
            let mime_type = mime_guess::from_path(path)
                .first_or_octet_stream()
                .to_string();

            // Hashed assets (JS/CSS bundles from Rsbuild) get aggressive caching.
            // index.html and other non-hashed files must revalidate every time so
            // deploying a new Temps version immediately picks up new bundle references.
            let cache_control = if path == "index.html" || path == "/" {
                "no-cache, no-store, must-revalidate"
            } else if path.starts_with("static/") || path.starts_with("assets/") {
                "public, max-age=31536000, immutable"
            } else {
                "public, max-age=0, must-revalidate"
            };

            // `mime_guess` only yields valid header values; if one ever were
            // not, axum answers 500 instead of panicking the worker.
            (
                StatusCode::OK,
                [
                    (header::CONTENT_TYPE, mime_type),
                    (header::CACHE_CONTROL, cache_control.to_string()),
                ],
                Body::from(file.contents()),
            )
                .into_response()
        }
        None => {
            // If file not found, try serving index.html (for SPA routing)
            if let Some(index) = site.get_file("index.html") {
                debug!("File not found, serving index.html for SPA routing");
                (
                    StatusCode::OK,
                    [
                        (header::CONTENT_TYPE, "text/html"),
                        (header::CACHE_CONTROL, "no-cache"),
                    ],
                    Body::from(index.contents()),
                )
                    .into_response()
            } else {
                debug!("File not found and no index.html available: {}", path);
                (StatusCode::NOT_FOUND, Body::from("404 Not Found")).into_response()
            }
        }
    }
}
/// Groups the dependencies needed by [`start_console_api`] to keep the
/// function signature under clippy's argument limit.
pub struct ConsoleApiParams {
        pub db: Arc<DbConnection>,
    pub config: Arc<ServerConfig>,
    pub cookie_crypto: Arc<CookieCrypto>,
    pub encryption_service: Arc<EncryptionService>,
    pub route_table: Arc<webcasa_proxy::CachedPeerTable>,
    /// The process runtime context (host or container), registered for
    /// plugins that resolve a deployment container's internal address.
    pub runtime_context: Arc<webcasa_core::RuntimeContext>,
    pub queue: Arc<dyn webcasa_core::JobQueue>,
    /// Fires once, right after plugin two-phase init completes (see the call
    /// site in `start_console_api`) — earlier and narrower than `/readyz`,
    /// which additionally waits for routers/middleware/listeners. The caller
    /// (`commands/serve/mod.rs`, single-binary mode) blocks the proxy's
    /// startup on this specifically to know whether the `project_ip_gate`
    /// slot has been claimed before serving any proxied traffic.
    pub ready_signal: Option<tokio::sync::oneshot::Sender<()>>,
    pub additional_templates: Vec<std::path::PathBuf>,
    pub on_demand_waker: Option<Arc<dyn webcasa_core::OnDemandWaker>>,
    /// The process's activator (ADR-055 phase 10), shared with the
    /// on-demand manager that registers environments with it.
    pub activator: Arc<webcasa_workload_activator::Activator>,
    /// Extra control-plane runtime drivers for the workload plane. Empty
    /// today.
    pub local_drivers: Arc<webcasa_workload_plane::LocalDrivers>,
    /// Additional plugins registered by an external entrypoint (e.g. the
    /// EE binary). Registered immediately before `initialize_plugins`, so
    /// they observe every OSS service in the registry and can wrap or
    /// extend them. OSS callers pass an empty Vec.
    pub extra_plugins: Vec<Box<dyn TempsPlugin>>,
    /// Pre-built admin-gate service (when the caller wired the gate up
    /// outside the console). When `None`, the console builds its own.
    pub admin_gate_service: Option<super::admin_gate_service::AdminGateService>,
    /// Pre-built admin-gate handle. When `None`, the console derives one
    /// from the freshly-constructed service above.
    pub admin_gate_handle: Option<webcasa_core::admin_gate::AdminGateHandle>,
    /// Shared retention-resolver slot (see `temps_core::retention`). Owned by
    /// the caller (`commands/serve/mod.rs`) so the SAME instance can also be
    /// handed to `start_proxy_server` — the live Pingora proxy builds its own
    /// isolated plugin context (`temps-proxy/src/server.rs::setup_proxy_plugins`,
    /// only `ConfigPlugin`+`GeoPlugin`) and can never see a resolver registered
    /// here via the console's plugin manager otherwise. Pre-registered into the
    /// service registry below (before any plugin's `register_services` runs) so
    /// `ProxyPlugin` uses this exact object rather than creating its own.
    ///
    /// **Security guardrail — shared-slot pattern:**
    /// This is the only object that is deliberately pre-registered in the
    /// console's service registry AND passed directly to `start_proxy_server` as
    /// a constructor argument. That cross-context sharing is necessary here
    /// because the Pingora proxy runs in a wholly separate plugin context and
    /// cannot reach anything registered in the console's registry.
    ///
    /// This pattern MUST NOT be used for any object that affects the proxy's
    /// security decisions (authentication, TLS/cert issuance, IP blocklists,
    /// rate limiting, or routing). It is acceptable for `RetentionResolverSlot`
    /// exclusively because its sole effect is a per-row metadata value
    /// (`retention_days`) with no bearing on request routing, authorization, or
    /// connection handling. Any future object shared this same way requires an
    /// explicit security review before being added here.
    pub retention_resolver_slot: Arc<webcasa_core::RetentionResolverSlot>,
    /// Shared per-project/environment IP-restriction gate. Uses the exact
    /// same cross-context shared-slot mechanism as `retention_resolver_slot`
    /// immediately above — for the same structural reason: the Pingora
    /// proxy bootstraps in a wholly separate plugin context and has no
    /// other way to see something a plugin registered into the console's
    /// registry.
    ///
    /// **This is explicitly the category of object the guardrail above says
    /// requires review, not an exception to it.** `ProjectIpGate` decides
    /// which requests reach a deployed project/environment at all — it is a
    /// routing/authorization decision, not inert metadata. It is wired this
    /// way pending a security review, not because the guardrail was judged
    /// not to apply. Do not treat this as a second precedent for adding
    /// further objects to the shared-slot pattern without their own review.
    pub project_ip_gate_slot: Arc<webcasa_core::ProjectIpGateSlot>,
    pub request_policy_gate_slot: Arc<webcasa_core::RequestPolicyGateSlot>,
    /// Resolver address published by the proxy-owned DNS listener. The
    /// deployer reads this slot for each new container and never assumes that
    /// an enabled setting means a listener actually started.
    pub overlay_dns_slot: webcasa_dns::OverlayDnsSlot,
    /// Node 0's network policy view. `NetworkPolicyPlugin`'s enforcer
    /// stores a snapshot after each pass; the proxy-owned resolver answers
    /// restricted workloads from the same slot.
    pub dns_policy_slot: webcasa_dns::DnsPolicySlot,
            /// Startup-resolved state of Traefik label discovery. Built by
    /// `commands/serve/mod.rs` (which decides whether the watcher actually
    /// runs) and registered into the service registry below so
    /// `GET /traefik-discovery/status` can report the truth — including
    /// `configured: false` plus the reason and the env vars that would enable
    /// it, rather than the endpoint disappearing on a default install.
    ///
    /// Read-only status metadata: it never influences routing, auth, or
    /// connection handling. The watcher's writes reach the route table through
    /// the `route_table_changes` NOTIFY path, not through this handle.
    pub traefik_discovery: Arc<webcasa_deployer::traefik_discovery::TraefikDiscoveryHandle>,
        /// Whether this process runs workloads itself. Decides which plugins are
    /// constructed at all — see `register_local_workload_plugins` — and is
    /// published to clients through `GET /api/platform/features`.
    pub profile: super::ServeProfile,
    /// Shared with the in-process proxy. Marked running here when the
    /// listeners start; the caller records the failure if this function
    /// returns an error, so the proxy can explain it on the console URL.
    pub startup_state: Arc<webcasa_core::console_startup::ConsoleStartupState>,
    /// `true` when running in `--role=console` split-process mode (the Pingora
    /// HTTPS listener lives in a separate `webcasa proxy` process).
    pub is_split_topology: bool,
    /// Shared update-notifier slot populated by `update_notifier_loop` in
    /// `commands/serve/mod.rs` and exposed via `GET /settings/update-status`.
    pub update_status: Arc<webcasa_core::UpdateStatusSlot>,
}

/// The backlog `TcpListener::bind` uses, so a reserved port behaves the same.
const RESERVED_LISTENER_BACKLOG: u32 = 1024;

/// Bind a console listener, naming the address in the error so the startup
/// status page can tell the operator which address is taken. A port the server
/// picked for itself is already held, and starts listening here.
async fn bind_console_listener(
    address: &str,
) -> Result<TcpListener, super::startup_failure::ConsoleStartupError> {
    let bound = match webcasa_config::loopback_reservation::take_reserved_socket(address) {
        Some(socket) => socket.listen(RESERVED_LISTENER_BACKLOG),
        None => TcpListener::bind(address).await,
    };
    bound.map_err(
        |source| super::startup_failure::ConsoleStartupError::ListenerBind {
            address: address.to_string(),
            source,
        },
    )
}

/// Storage backend selection error for the log aggregator. Owned by
/// `temps-file-store`, the single reader of the `TEMPS_LOG_S3_*` connection.
pub use webcasa_file_store::s3_config::LogStorageConfigError;

/// Resolve the log-aggregator storage backend.
///
/// Delegates to `temps_file_store::s3_config::resolve_log_storage_backend_for`
/// so the `TEMPS_LOG_STORAGE_BACKEND` / `TEMPS_LOG_S3_*` connection has one
/// reader shared with static-site/CAS storage and stateless startup, instead
/// which is the earliest point the `project_ip_gate` slot's fate is settled,
/// well before routers/listeners are ready.
fn health_router(ready: Arc<std::sync::atomic::AtomicBool>) -> Router {
    use axum::routing::get;

    let readyz = {
        let ready = ready.clone();
        move || async move {
            if ready.load(std::sync::atomic::Ordering::Relaxed) {
                (StatusCode::OK, "ready")
            } else {
                (StatusCode::SERVICE_UNAVAILABLE, "initializing")
            }
        }
    };

    Router::new()
        .route("/healthz", get(|| async { (StatusCode::OK, "ok") }))
        .route("/readyz", get(readyz))
}

/// Test-only: every API operation must be exposed to the assistant or withheld
/// with a reason, so a new endpoint cannot be invisible by accident.
#[cfg(test)]
mod ai_tool_policy;

/// Test-only: every request field that takes a credential must be flagged in
/// the spec, so the assistant can take it through a secret slot.
#[cfg(test)]
mod ai_secret_fields;

mod startup;
pub use startup::start_console_api;

/// Test-only: the allowlists in `temps_ai_api_tools::allowlists` checked
/// against the real API documents this binary serves.

/// The console's public surface and nothing else (ADR-051 D4).
///
/// Serves the health probes and the public router under `/api`. It has no
/// admin routes, no MCP endpoint and no dashboard fallback, so a request that
/// reaches it cannot execute an admin handler or receive the SPA whatever its
/// path, `Host`, forwarding headers or cookies: the boundary is what is
/// mounted here, not a path match. The proxy sends it the public ingress
/// hostname and every request the admin gate denies.
///
/// Handlers on `public_router` authenticate the request (a provider
/// signature, a capability token in the path, a scoped API key), never the
/// session — they have to work for callers that hold no cookie at all.
fn public_only_app(health: Router, public_router: Router) -> Router {
    Router::new()
        .merge(health)
        .nest("/api", public_router)
        .fallback(public_only_not_found)
        .layer(axum::middleware::from_fn(public_only_problem_details))
        .layer(axum::middleware::from_fn(track_server_errors))
}

/// Whether this listener hides which platform serves it (the default), read
/// from the settings the request carries.
fn hides_platform_identity(req: &Request) -> bool {
    req.extensions()
        .get::<Arc<webcasa_config::ConfigService>>()
        .is_none_or(|settings| !settings.expose_platform_identity())
}

/// [`temps_core::api_problems::problem_details_for_unhandled`] when the
/// operator exposes the platform identity. Its problem types name the
/// platform (`https://web.casa/probs/method-not-allowed`), so a hidden
/// listener answers an unsupported method or a malformed body with the
/// framework's bare response instead, as it answers an unknown path.
async fn public_only_problem_details(req: Request, next: axum::middleware::Next) -> Response {
    if hides_platform_identity(&req) {
        return next.run(req).await;
    }
    webcasa_core::api_problems::problem_details_for_unhandled(req, next).await
}

/// Serve the public-only app until shutdown. Resolves immediately when this
/// process has no such listener (a split console started without
/// `--console-ingress-address`), so callers can join it unconditionally.
async fn serve_public_only(
    ingress: Option<(TcpListener, Router)>,
    shutdown: impl std::future::Future<Output = ()> + Send + 'static,
) -> std::io::Result<()> {
    match ingress {
        Some((listener, app)) => {
            axum::serve(
                listener,
                app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .with_graceful_shutdown(shutdown)
            .await
        }
        None => Ok(()),
    }
}

/// 404 for everything that is not a public route. A browser gets the same
/// branded page the proxy renders for an unknown host, so a non-allowlisted
/// visitor sees exactly what they saw before this listener existed. An API
/// client gets the route-not-found problem every other listener answers with
/// when the platform identity is exposed, and an empty body otherwise.
async fn public_only_not_found(req: Request) -> Response {
    use axum::response::IntoResponse;

    let hide_identity = hides_platform_identity(&req);
    let headers = req.headers();
    let wants_html = !req.uri().path().starts_with("/api/")
        && headers
            .get(header::ACCEPT)
            .and_then(|value| value.to_str().ok())
            .is_some_and(|accept| accept.contains("text/html"));
    if !wants_html {
        // The route-not-found problem names the platform, which this
        // listener hides unless the operator chose to expose it.
        if hide_identity {
            return (StatusCode::NOT_FOUND, [(header::CACHE_CONTROL, "no-store")]).into_response();
        }
        return webcasa_core::api_problems::api_route_not_found(req).await;
    }
    let host = headers
        .get(header::HOST)
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default();
    let request_id = headers
        .get("x-request-id")
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default();
    (
        StatusCode::NOT_FOUND,
        [
            (header::CACHE_CONTROL, "no-store"),
            (header::CONTENT_TYPE, "text/html; charset=utf-8"),
        ],
        webcasa_proxy::branded_404::render_with_identity(host, request_id, hide_identity),
    )
        .into_response()
}
