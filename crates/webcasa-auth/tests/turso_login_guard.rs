// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use sea_orm::ConnectionTrait;
use webcasa_auth::login_guard::{
    probe_missing_account, record_success, reserve_attempt, Admission, LOCKOUT_THRESHOLD,
};

const CREATE_LOGIN_GUARDS_SQL: &str = r#"
CREATE TABLE user_login_guards (
    user_id INTEGER PRIMARY KEY,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)
"#;

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn turso_login_guard_throttles_at_threshold_and_resets_on_success() {
    let db = webcasa_database::connect_without_migrations(":memory:")
        .await
        .expect("open in-memory Turso");
    db.execute_unprepared(CREATE_LOGIN_GUARDS_SQL)
        .await
        .expect("create user_login_guards");

    probe_missing_account(db.as_ref())
        .await
        .expect("probe_missing_account succeeds");

    for expected in 1..=LOCKOUT_THRESHOLD {
        let admission = reserve_attempt(db.as_ref(), 42)
            .await
            .expect("reserve_attempt");
        assert_eq!(admission, Admission::Admitted { attempts: expected });
    }

    // Attempt past threshold must be throttled.
    let throttled = reserve_attempt(db.as_ref(), 42)
        .await
        .expect("throttled attempt");
    assert!(
        matches!(throttled, Admission::Throttled { .. }),
        "expected Throttled after {LOCKOUT_THRESHOLD} attempts, got {throttled:?}"
    );

    // Recording success clears failed_attempts and unlocks the account.
    record_success(db.as_ref(), 42)
        .await
        .expect("record_success");
    let after_reset = reserve_attempt(db.as_ref(), 42)
        .await
        .expect("reserve after reset");
    assert_eq!(after_reset, Admission::Admitted { attempts: 1 });
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn turso_login_guard_serializes_concurrent_reserve_and_success_reset() {
    let db = webcasa_database::connect_without_migrations(":memory:")
        .await
        .expect("open in-memory Turso");
    db.execute_unprepared(CREATE_LOGIN_GUARDS_SQL)
        .await
        .expect("create user_login_guards");

    // Push user to one attempt below lockout.
    for _ in 1..LOCKOUT_THRESHOLD {
        let _ = reserve_attempt(db.as_ref(), 99)
            .await
            .expect("prime attempts");
    }

    // Interleave concurrent reservations and a success reset under the same
    // per-user advisory lock; none may fail and a final reset must always
    // leave the next reservation at attempts == 1.
    let mut handles = Vec::new();
    for _ in 0..4 {
        let db_clone = db.clone();
        handles.push(tokio::spawn(async move {
            reserve_attempt(db_clone.as_ref(), 99)
                .await
                .expect("concurrent reserve")
        }));
    }
    let db_clone = db.clone();
    let reset_handle = tokio::spawn(async move {
        record_success(db_clone.as_ref(), 99)
            .await
            .expect("concurrent record_success")
    });

    for h in handles {
        let _ = h.await.expect("join reserve");
    }
    reset_handle.await.expect("join reset");

    // Final reset guarantees clean state regardless of task scheduling order.
    record_success(db.as_ref(), 99)
        .await
        .expect("final record_success");
    let next = reserve_attempt(db.as_ref(), 99)
        .await
        .expect("reserve after final reset");
    assert_eq!(next, Admission::Admitted { attempts: 1 });
}
