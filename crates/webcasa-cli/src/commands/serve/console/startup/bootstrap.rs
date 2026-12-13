// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Step 5: first-boot work that needs the populated service registry:
//! initial admin creation and host git credentials import.

use super::*;

pub(super) struct PostInit;

pub(super) async fn bootstrap_after_init(
    service_context: &webcasa_core::plugin::ServiceRegistrationContext,
    db: &Arc<DbConnection>,
    _config: &ServerConfig,
) -> anyhow::Result<PostInit> {
    if let Some(user_service) = service_context.get_service::<webcasa_auth::UserService>() {
        ensure_system_user(db.as_ref()).await?;

        let users = user_service
            .get_all_users(false)
            .await
            .map_err(|e| anyhow::anyhow!("Failed to get users: {}", e))?;

        if users.is_empty() {
            debug!("No users found, prompting for admin email");

            user_service
                .initialize_roles()
                .await
                .map_err(|e| anyhow::anyhow!("Failed to initialize roles: {}", e))?;
            debug!("Initialized user roles");

            let configured_email = match optional_environment_variable("WEBCASA_ADMIN_EMAIL")? {
                Some(v) => Some(v),
                None => optional_environment_variable("TEMPS_ADMIN_EMAIL")?,
            };
            let configured_password_file =
                match optional_environment_variable("WEBCASA_ADMIN_PASSWORD_FILE")? {
                    Some(v) => Some(v),
                    None => optional_environment_variable("TEMPS_ADMIN_PASSWORD_FILE")?,
                };
            if let Some((admin_email, admin_password)) = configured_initial_admin(
                configured_email.as_deref(),
                configured_password_file.as_deref(),
            )? {
                info!("Creating initial admin from configured email and password secret file");
                create_initial_admin_user(db.as_ref(), &admin_email, Some(&admin_password)).await?;
            } else if let Some(admin_email) = prompt_for_admin_email()? {
                create_initial_admin_user(db.as_ref(), &admin_email, None).await?;
            } else {
                return Err(
                    crate::commands::serve::startup_failure::ConsoleStartupError::AdminEmailRequired
                        .into(),
                );
            }
        }
    } else {
        debug!("UserService not available, skipping user initialization");
    }

    if let Some(manager) = service_context.get_service::<webcasa_git::GitProviderManager>() {
        let db = service_context.require_service::<webcasa_database::DbConnection>();
        let encryption = service_context.require_service::<webcasa_core::EncryptionService>();
        if let Err(error) =
            webcasa_git::services::host_import::import_host_credentials(db, encryption, manager).await
        {
            tracing::warn!(event = "host_git_bootstrap_failed", error = %error);
        }
    }

    Ok(PostInit)
}
