// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Real Turso/SQLite integration tests for tri-state `ComposePlacementService`
//! (`ControlPlane | Worker(i32) | SshServer(i32)`), enforcing `acknowledge_data_loss`
//! on every cross-host move and atomic CAS vacate completion.

use chrono::Utc;
use sea_orm::{ConnectionTrait, Statement};
use sea_orm_migration::MigratorTrait;
use webcasa_entities::compose_placements::ComposePlacementTarget;
use webcasa_nodes::services::compose_placement::{ComposePlacementError, ComposePlacementService};

#[tokio::test]
async fn tri_state_compose_placement_pin_move_data_loss_guard_and_cas_vacate_on_turso() {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("compose_placement.db");
    let db = webcasa_database::connect_without_migrations(db_path.to_str().expect("utf8"))
        .await
        .expect("connect turso");
    webcasa_migrations::Migrator::up(db.as_ref(), None)
        .await
        .expect("migrate");

    let backend = db.get_database_backend();
    let now = Utc::now().to_rfc3339();
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "INSERT INTO projects (id, name, slug, repo_name, repo_owner, directory, main_branch, preset, created_at, updated_at, is_deleted)
         VALUES (1, 'stack', 'stack', 'repo', 'owner', '.', 'main', 'docker-compose', ?1, ?1, 0)",
        [now.clone().into()],
    ))
    .await
    .expect("seed project");
    db.execute_raw(Statement::from_sql_and_values(
        backend,
        "INSERT INTO environments (id, name, slug, subdomain, last_deployment, host, upstreams, created_at, updated_at, project_id, branch)
         VALUES (10, 'prod', 'prod', 'prod', NULL, 'prod.example.test', '[]', ?1, ?1, 1, 'main')",
        [now.clone().into()],
    ))
    .await
    .expect("seed env");
    for (id, name, host) in [(7, "ssh-a", "10.0.1.7"), (8, "ssh-b", "10.0.1.8")] {
        db.execute_raw(Statement::from_sql_and_values(
            backend,
            "INSERT INTO ssh_servers
             (id, name, host, port, username, auth_type, encrypted_credential, host_key_algorithm, host_key_fingerprint, host_key_verified_at, config_version, status, tags_json, created_at, updated_at)
             VALUES (?1, ?2, ?3, 22, 'ops', 'password', 'enc', 'ssh-ed25519', 'SHA256:abc', ?4, 1, 'online', '[]', ?4, ?4)",
            [id.into(), name.into(), host.into(), now.clone().into()],
        ))
        .await
        .expect("seed ssh server");
    }

    let svc = ComposePlacementService::new(db.clone());

    // 1. Pin to SSH server 7.
    svc.pin_target(10, ComposePlacementTarget::SshServer(7))
        .await
        .expect("pin to ssh 7");

    let status = svc.status(1, 10).await.expect("status");
    assert!(status.pinned);
    assert_eq!(status.home_kind.as_deref(), Some("ssh_server"));
    assert_eq!(status.home_ssh_server_id, Some(7));
    assert_eq!(status.home_node_id, None);
    assert_eq!(status.home_node_name.as_deref(), Some("ssh-a"));

    // 2. Concurrent pin to another target fails with PinnedConcurrently.
    let err = svc
        .pin_target(10, ComposePlacementTarget::ControlPlane)
        .await
        .expect_err("concurrent pin must fail");
    assert!(matches!(err, ComposePlacementError::PinnedConcurrently { .. }));

    // 3. Moving SSH 7 -> SSH 8 without acknowledge_data_loss fails closed.
    let err = svc
        .move_stack_target(1, 10, ComposePlacementTarget::SshServer(8), false)
        .await
        .expect_err("data loss must be acknowledged");
    assert!(matches!(
        err,
        ComposePlacementError::DataLossNotAcknowledged { .. }
    ));

    // 4. Moving SSH 7 -> SSH 8 with acknowledgement sets pending vacate on SSH 7.
    let (moved, previous) = svc
        .move_stack_target(1, 10, ComposePlacementTarget::SshServer(8), true)
        .await
        .expect("move to ssh 8");
    assert_eq!(previous, Some(ComposePlacementTarget::SshServer(7)));
    assert_eq!(moved.home_kind.as_deref(), Some("ssh_server"));
    assert_eq!(moved.home_ssh_server_id, Some(8));
    assert_eq!(moved.moving_from_kind.as_deref(), Some("ssh_server"));
    assert_eq!(moved.moving_from_ssh_server_id, Some(7));

    // 5. Expect exact tri-state placement succeeds, wrong expectation fails.
    svc.expect_target_placement(
        10,
        99,
        ComposePlacementTarget::SshServer(8),
        Some(ComposePlacementTarget::SshServer(7)),
    )
    .await
    .expect("matching expectation");
    assert!(svc
        .expect_target_placement(10, 99, ComposePlacementTarget::ControlPlane, None)
        .await
        .is_err());

    // 6. Complete vacate atomically clears pending vacate; second attempt fails CAS.
    svc.complete_target_vacate(
        10,
        99,
        ComposePlacementTarget::SshServer(8),
        ComposePlacementTarget::SshServer(7),
    )
    .await
    .expect("complete vacate");
    assert!(svc
        .complete_target_vacate(
            10,
            99,
            ComposePlacementTarget::SshServer(8),
            ComposePlacementTarget::SshServer(7),
        )
        .await
        .is_err());

    let final_status = svc.status(1, 10).await.expect("final status");
    assert_eq!(final_status.home_ssh_server_id, Some(8));
    assert_eq!(final_status.moving_from_ssh_server_id, None);
    assert_eq!(final_status.moving_from_kind, None);
}
