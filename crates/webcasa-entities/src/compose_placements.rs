// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! The host a Compose environment's stack lives on (see the
//! `m20261028_000002_compose_placements` and
//! `m20261207_000002_ssh_phase2_compose_and_settings` migrations).

use sea_orm::entity::prelude::*;

/// Mutually exclusive durable placement target for a Docker Compose stack.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum ComposePlacementTarget {
    ControlPlane,
    Worker(i32),
    SshServer(i32),
}

impl ComposePlacementTarget {
    /// Decode `(node_id, ssh_server_id)` into a typed placement target.
    /// When both are unexpectedly populated (legacy/corrupted data), prefer
    /// `SshServer` only if `node_id` is absent; callers validate exclusivity on
    /// write.
    pub fn from_columns(node_id: Option<i32>, ssh_server_id: Option<i32>) -> Self {
        match (node_id, ssh_server_id) {
            (Some(id), _) => Self::Worker(id),
            (None, Some(id)) => Self::SshServer(id),
            (None, None) => Self::ControlPlane,
        }
    }

    /// Encode into mutually exclusive `(node_id, ssh_server_id)` columns.
    pub fn to_columns(self) -> (Option<i32>, Option<i32>) {
        match self {
            Self::ControlPlane => (None, None),
            Self::Worker(id) => (Some(id), None),
            Self::SshServer(id) => (None, Some(id)),
        }
    }

    pub fn node_id(self) -> Option<i32> {
        match self {
            Self::Worker(id) => Some(id),
            Self::ControlPlane | Self::SshServer(_) => None,
        }
    }

    pub fn ssh_server_id(self) -> Option<i32> {
        match self {
            Self::SshServer(id) => Some(id),
            Self::ControlPlane | Self::Worker(_) => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq)]
#[sea_orm(table_name = "compose_placements")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub environment_id: i32,
    /// The stack's worker node home when running on an agent worker.
    /// `None` together with `ssh_server_id = None` is the control plane.
    pub node_id: Option<i32>,
    /// The stack's agentless SSH server home. Mutually exclusive with `node_id`.
    pub ssh_server_id: Option<i32>,
    /// When the stack first started on this home.
    pub pinned_at: DateTimeUtc,
    /// A move was requested and the old host still runs the stack.
    pub vacate_pending: bool,
    /// The old worker node to stop on the next deployment when `vacate_pending`.
    pub vacate_node_id: Option<i32>,
    /// The old agentless SSH server to stop on the next deployment when
    /// `vacate_pending`. Mutually exclusive with `vacate_node_id`.
    pub vacate_ssh_server_id: Option<i32>,
    pub updated_at: DateTimeUtc,
}

impl Model {
    /// The durable home target for this stack.
    pub fn home_target(&self) -> ComposePlacementTarget {
        ComposePlacementTarget::from_columns(self.node_id, self.ssh_server_id)
    }

    /// The host the next deployment must stop first when a move is pending.
    pub fn pending_vacate_target(&self) -> Option<ComposePlacementTarget> {
        self.vacate_pending
            .then(|| ComposePlacementTarget::from_columns(self.vacate_node_id, self.vacate_ssh_server_id))
    }

    /// Legacy worker/control-plane helper preserved for existing callers.
    pub fn pending_vacate(&self) -> Option<Option<i32>> {
        self.vacate_pending.then_some(self.vacate_node_id)
    }
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {
    #[sea_orm(
        belongs_to = "super::environments::Entity",
        from = "Column::EnvironmentId",
        to = "super::environments::Column::Id",
        on_update = "Cascade",
        on_delete = "Cascade"
    )]
    Environment,
    #[sea_orm(
        belongs_to = "super::nodes::Entity",
        from = "Column::NodeId",
        to = "super::nodes::Column::Id",
        on_update = "Cascade",
        on_delete = "Restrict"
    )]
    Node,
}

impl Related<super::environments::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::Environment.def()
    }
}

impl Related<super::nodes::Entity> for Entity {
    fn to() -> RelationDef {
        Relation::Node.def()
    }
}

impl ActiveModelBehavior for ActiveModel {}

#[cfg(test)]
mod tests {
    use super::*;

    fn placement(
        node_id: Option<i32>,
        ssh_server_id: Option<i32>,
        vacate_pending: bool,
        vacate_node_id: Option<i32>,
        vacate_ssh_server_id: Option<i32>,
    ) -> Model {
        Model {
            environment_id: 1,
            node_id,
            ssh_server_id,
            pinned_at: chrono::Utc::now(),
            vacate_pending,
            vacate_node_id,
            vacate_ssh_server_id,
            updated_at: chrono::Utc::now(),
        }
    }

    #[test]
    fn a_pending_vacate_distinguishes_all_three_host_kinds() {
        assert_eq!(
            placement(Some(3), None, false, Some(2), None).pending_vacate_target(),
            None
        );
        assert_eq!(
            placement(Some(3), None, true, None, None).pending_vacate_target(),
            Some(ComposePlacementTarget::ControlPlane)
        );
        assert_eq!(
            placement(Some(3), None, true, Some(2), None).pending_vacate_target(),
            Some(ComposePlacementTarget::Worker(2))
        );
        assert_eq!(
            placement(None, Some(9), true, None, Some(7)).pending_vacate_target(),
            Some(ComposePlacementTarget::SshServer(7))
        );
        assert_eq!(
            placement(None, Some(9), false, None, None).home_target(),
            ComposePlacementTarget::SshServer(9)
        );
    }
}
