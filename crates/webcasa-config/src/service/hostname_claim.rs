// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! What a hostname claim reads of the settings, and regression tests proving
//! `ConfigService::update_settings` serializes on hostname-claim locks.

use sea_orm::{ConnectionTrait, DbErr, EntityTrait};
use webcasa_entities::settings;

use super::ConfigService;
use crate::AppSettings;

impl ConfigService {
    /// The settings as committed, read on the caller's connection: for a writer
    /// that holds the hostname-claim lock and must see a console or ingress
    /// hostname saved while it waited. The settings cache could predate it.
    pub async fn settings_on<C: ConnectionTrait>(conn: &C) -> Result<AppSettings, DbErr> {
        Ok(settings::Entity::find_by_id(1)
            .one(conn)
            .await?
            .map(|row| AppSettings::from_json(row.data))
            .unwrap_or_default())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm::{DatabaseBackend, MockDatabase};
    use std::sync::Arc;
    use std::time::Duration;

    #[tokio::test]
    async fn update_settings_serializes_console_and_ingress_hostname_claims() {
        let db = Arc::new(MockDatabase::new(DatabaseBackend::Sqlite).into_connection());
        let service = Arc::new(ConfigService::new(super::super::tests::test_config(), db.clone()));

        let held_console = webcasa_entities::status_page_domains::lock_hostname_claim(
            db.as_ref(),
            "console-lock.console-claim.test",
        )
        .await
        .expect("acquire console hostname lock");

        let settings = AppSettings {
            external_url: Some("https://console-lock.console-claim.test".to_string()),
            public_ingress_url: Some("https://ingress-lock.ingress-claim.test".to_string()),
            preview_domain: String::new(),
            ..AppSettings::default()
        };

        let svc = Arc::clone(&service);
        let mut task = tokio::spawn(async move { svc.update_settings(settings).await });

        assert!(
            tokio::time::timeout(Duration::from_millis(60), &mut task)
                .await
                .is_err(),
            "update_settings must block while the candidate console hostname lock is held"
        );

        let held_ingress = webcasa_entities::status_page_domains::lock_hostname_claim(
            db.as_ref(),
            "ingress-lock.ingress-claim.test",
        )
        .await
        .expect("acquire ingress hostname lock");
        drop(held_console);

        assert!(
            tokio::time::timeout(Duration::from_millis(60), &mut task)
                .await
                .is_err(),
            "update_settings must also block while the candidate ingress hostname lock is held"
        );

        drop(held_ingress);
        // Once both locks are released, update_settings proceeds to the
        // MockDatabase transaction (which has no queued results and returns an
        // error, proving it moved past the lock wait).
        let outcome = tokio::time::timeout(Duration::from_secs(2), task)
            .await
            .expect("update_settings must resume after locks are dropped")
            .expect("task must not panic");
        assert!(outcome.is_err());
    }
}
