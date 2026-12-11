// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Automatic-check maintenance shared by environment variables and secrets.
use super::*;
use sea_orm::DatabaseTransaction;
use webcasa_credential_checks::AutomaticCheck;

/// SQL identifiers that differ between credential subjects. These are
/// interpolated into statements, so they must only ever be static literals.
pub(super) struct Subject {
    pub column: &'static str,
    pub suppressions: &'static str,
}
pub(super) const VARIABLE: Subject = Subject {
    column: "env_var_id",
    suppressions: "env_check_suppressions",
};
pub(super) const SECRET: Subject = Subject {
    column: "secret_id",
    suppressions: "secret_check_suppressions",
};

impl HttpChecksService {
    /// Creates, replaces or removes the automatic check for one credential.
    /// Manual checks take precedence, explicit deletions (suppressions) are
    /// honoured, and a paused automatic check stays paused.
    pub(super) async fn apply_automatic_check(
        &self,
        tx: &DatabaseTransaction,
        subject: &Subject,
        project_id: i32,
        id: i32,
        key: &str,
        value: &str,
    ) -> Result<(), HttpChecksError> {
        let Subject {
            column,
            suppressions,
        } = subject;
        tx.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            format!("DELETE FROM http_checks WHERE {column}=$1 AND automatic_provider IS NOT NULL AND EXISTS(SELECT 1 FROM http_checks manual WHERE manual.{column}=$1 AND manual.automatic_provider IS NULL)"),
            [id.into()],
        ))
        .await
        .map_err(|e| db_error(project_id, "replace automatic check with custom check", e))?;
        let candidates = self.detector.detect(key, value);
        let Some(check) = webcasa_credential_checks::automatic_check(&candidates, value) else {
            // A renamed/replaced credential must never keep being sent to its former issuer.
            tx.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "DELETE FROM http_checks WHERE {column}=$1 AND automatic_provider IS NOT NULL"
                ),
                [id.into()],
            ))
            .await
            .map_err(|e| db_error(project_id, "remove obsolete automatic check", e))?;
            return Ok(());
        };
        let spec = match &check {
            AutomaticCheck::Http(preset) => serde_json::to_string(&preset.spec),
            AutomaticCheck::Local(spec) => serde_json::to_string(spec),
        }
        .map_err(|_| HttpChecksError::Stored { id })?;
        let encrypted = self
            .encryption
            .encrypt_string(&spec)
            .map_err(|_| HttpChecksError::Encryption { project_id })?;
        let now = Utc::now();
        let has_manual = tx
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "SELECT 1 AS ok FROM http_checks WHERE {column}=$1 AND automatic_provider IS NULL LIMIT 1"
                ),
                [id.into()],
            ))
            .await
            .map_err(|e| db_error(project_id, "check manual http check", e))?
            .is_some();
        if has_manual {
            return Ok(());
        }
        let suppressed = tx
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "SELECT 1 AS ok FROM {suppressions} WHERE {column}=$1 AND automatic_provider IN ($2,'*') LIMIT 1"
                ),
                [id.into(), check.provider().to_owned().into()],
            ))
            .await
            .map_err(|e| db_error(project_id, "check automatic suppression", e))?
            .is_some();
        if suppressed {
            // A credential rotated to a suppressed provider must not leave behind an
            // obsolete automatic check from a previous provider; manual checks stand.
            tx.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "DELETE FROM http_checks WHERE {column}=$1 AND automatic_provider IS NOT NULL"
                ),
                [id.into()],
            ))
            .await
            .map_err(|e| db_error(project_id, "remove obsolete automatic check", e))?;
            return Ok(());
        }
        let existing = tx
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "SELECT id FROM http_checks WHERE {column}=$1 AND automatic_provider IS NOT NULL LIMIT 1"
                ),
                [id.into()],
            ))
            .await
            .map_err(|e| db_error(project_id, "lookup automatic check", e))?;
        if let Some(row) = existing {
            let existing_id: i32 = row
                .try_get("", "id")
                .map_err(|e| db_error(project_id, "read automatic check id", e))?;
            // On any credential rotation (provider changed or same provider renewed),
            // clear the previous result and any in-flight lease and schedule an
            // immediate check while preserving `enabled` so paused checks stay paused.
            tx.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "UPDATE http_checks SET automatic_provider=$1,kind=$2,encrypted_spec=$3,name=$4,interval_seconds=CASE WHEN interval_seconds <= 0 THEN $5 ELSE interval_seconds END,last_result=NULL,last_checked_at=NULL,lease_token=NULL,lease_until=NULL,next_check_at=$6,updated_at=$6 WHERE id=$7",
                [
                    check.provider().to_owned().into(),
                    check.kind().as_str().into(),
                    encrypted.into(),
                    check.check_name().into(),
                    DEFAULT_INTERVAL_SECONDS.into(),
                    now.into(),
                    existing_id.into(),
                ],
            ))
            .await
            .map_err(|e| db_error(project_id, "update automatic check", e))?;
        } else {
            tx.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                format!(
                    "INSERT INTO http_checks(project_id,{column},kind,name,encrypted_spec,automatic_provider,enabled,interval_seconds,next_check_at,last_notified_fingerprint,consecutive_unknowns,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)"
                ),
                [
                    project_id.into(),
                    id.into(),
                    check.kind().as_str().into(),
                    check.check_name().into(),
                    encrypted.into(),
                    check.provider().to_owned().into(),
                    true.into(),
                    DEFAULT_INTERVAL_SECONDS.into(),
                    now.into(),
                    "".into(),
                    0_i32.into(),
                    now.into(),
                    now.into(),
                ],
            ))
            .await
            .map_err(|e| db_error(project_id, "create automatic check", e))?;
        }
        Ok(())
    }
}
