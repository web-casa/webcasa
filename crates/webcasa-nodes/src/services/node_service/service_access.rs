// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use super::{NodeError, NodeService};
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseTransaction, Statement};

impl NodeService {
    /// Called under the node-removal transaction's node lock, after all live
    /// workloads have been excluded. Foreign keys prevent new registrations or
    /// runtimes from racing removal. Keep runtime-before-authority lock order,
    /// matching consent and the renewal scheduler, without loading IDs into RAM.
    pub(super) async fn remove_service_access_on(
        tx: &DatabaseTransaction,
        node_id: i32,
    ) -> Result<(), NodeError> {
        for sql in [
            "SELECT id FROM sandbox_access_runtime_records WHERE node_id=$1 ORDER BY id",
            // Destroyed sandboxes can retain both open and closed incarnations.
            // Their authorizations cascade; the delete trigger emits retirement
            // tombstones and advances the authority before its keys are removed.
            "DELETE FROM sandbox_access_runtime_records WHERE node_id=$1",
            "DELETE FROM sandbox_access_authorities WHERE node_id=$1",
        ] {
            tx.execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                sql,
                [node_id.into()],
            ))
            .await?;
        }
        let now = chrono::Utc::now();
        tx.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE sandbox_access_delivery SET completed_at=$2,claim_id=NULL,claimed_until=NULL WHERE node_id=$1 AND completed_at IS NULL",
            [node_id.into(), now.into()],
        ))
        .await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests;
