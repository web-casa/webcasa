// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Tests for [`super`], covering MariaDB and MySQL collectors and shared URL
//! parsing/snapshot builders.

use super::*;
use crate::store::SourceKind;
use std::time::Duration;

fn replica(lag: Option<f64>, io: bool, sql: bool) -> ReplicaStatus {
    ReplicaStatus {
        lag_seconds: lag,
        io_running: io,
        sql_running: sql,
    }
}

#[test]
fn aggregate_replicas_is_none_for_a_server_that_is_not_a_replica() {
    assert_eq!(aggregate_replicas(&[]), None);
}

#[test]
fn aggregate_replicas_passes_a_single_source_through() {
    let source = replica(Some(3.0), true, true);
    assert_eq!(aggregate_replicas(&[source]), Some(source));
}

#[test]
fn aggregate_replicas_reports_the_worst_of_several_sources() {
    let merged = aggregate_replicas(&[
        replica(Some(2.0), true, true),
        replica(Some(40.0), true, false),
        replica(None, false, true),
    ]);
    assert_eq!(merged, Some(replica(Some(40.0), false, false)));
}

#[test]
fn aggregate_replicas_has_no_lag_while_every_source_is_stopped() {
    let merged = aggregate_replicas(&[replica(None, false, false), replica(None, true, false)]);
    assert_eq!(merged, Some(replica(None, false, false)));
}

fn config() -> CollectorConfig {
    CollectorConfig::new(9, SourceKind::Database, "mysql://unused")
        .with_environment("production")
        .with_node_id(3)
}

fn rows(pairs: &[(&str, &str)]) -> Vec<(String, String)> {
    pairs
        .iter()
        .map(|(n, v)| (n.to_string(), v.to_string()))
        .collect()
}

fn full_status() -> HashMap<String, f64> {
    parse_name_value_rows(rows(&[
        ("Threads_connected", "12"),
        ("Threads_running", "3"),
        ("Max_used_connections", "40"),
        ("Uptime", "86400"),
        ("Open_tables", "200"),
        ("Open_files", "50"),
        ("Innodb_checkpoint_age", "25165824"),
        ("Questions", "123456"),
        ("Slow_queries", "7"),
        ("Com_select", "9000"),
        ("Handler_commit", "800"),
        ("Handler_rollback", "6"),
        ("Innodb_deadlocks", "1"),
        ("Created_tmp_disk_tables", "11"),
        ("Bytes_sent", "1048576"),
        ("Aborted_connects", "2"),
        ("Aborted_clients", "5"),
        ("Handler_read_key", "600"),
        ("Handler_read_next", "300"),
        ("Handler_read_rnd_next", "100"),
        ("Handler_write", "200"),
        ("Handler_update", "30"),
        ("Handler_delete", "4"),
        ("Innodb_buffer_pool_read_requests", "10000"),
        ("Innodb_buffer_pool_reads", "100"),
        ("Innodb_buffer_pool_pages_total", "8000"),
        ("Innodb_buffer_pool_pages_free", "2000"),
        ("Innodb_buffer_pool_pages_dirty", "400"),
    ]))
}

fn full_variables() -> HashMap<String, f64> {
    parse_name_value_rows(rows(&[
        ("max_connections", "150"),
        ("innodb_buffer_pool_size", "134217728"),
        ("table_open_cache", "2000"),
        ("open_files_limit", "1000"),
        ("innodb_log_file_size", "100663296"),
    ]))
}

fn point<'a>(points: &'a [MetricPoint], name: &str) -> Option<&'a MetricPoint> {
    points
        .iter()
        .find(|p| p.name == name && !p.labels.contains_key("schema"))
}

fn schema(name: &str, data_bytes: u64) -> SchemaStats {
    SchemaStats {
        name: name.to_string(),
        data_bytes,
        ..Default::default()
    }
}

#[test]
fn parse_mysql_url_decodes_special_passwords_and_ipv6() {
    let parsed =
        parse_mysql_url("mysql://app_user:p%40ss%3A%2F%23%25word@127.0.0.1:33061/").unwrap();
    assert_eq!(parsed.username, "app_user");
    assert_eq!(parsed.password, "p@ss:/#%word");
    assert_eq!(parsed.host, "127.0.0.1");
    assert_eq!(parsed.port, 33061);

    let ipv6 = parse_mysql_url("mysql://root:s3cr%2Bet@[::1]:8738/db?ssl=true").unwrap();
    assert_eq!(ipv6.host, "::1");
    assert_eq!(ipv6.port, 8738);
    assert_eq!(ipv6.password, "s3cr+et");

    let defaults = parse_mysql_url("mariadb://reader@db.internal").unwrap();
    assert_eq!(defaults.host, "db.internal");
    assert_eq!(defaults.port, 3306);
    assert_eq!(defaults.username, "reader");
    assert_eq!(defaults.password, "");
}

#[test]
fn parse_mysql_url_errors_never_leak_password() {
    let secret = "SuperSecret!123";
    for bad in [
        format!("postgres://user:{secret}@localhost:3306/"),
        format!("mysql://user:{secret}%ZZ@localhost:3306/"),
        format!("mysql://user:{secret}@localhost:notaport/"),
    ] {
        let err = parse_mysql_url(&bad).expect_err("must reject invalid URL");
        assert!(!err.contains(secret), "error leaked secret: {err}");
    }
}

#[test]
fn status_rows_are_keyed_lowercase_and_non_numeric_values_dropped() {
    let parsed = parse_name_value_rows(rows(&[
        ("Threads_connected", "12"),
        ("Uptime", " 3600 "),
        (
            "Innodb_buffer_pool_dump_status",
            "Dumping of buffer pool not started",
        ),
        ("Ssl_cipher", ""),
        ("Rpl_status", "OFF"),
    ]));

    assert_eq!(parsed.get("threads_connected"), Some(&12.0));
    assert_eq!(parsed.get("uptime"), Some(&3600.0));
    assert_eq!(
        parsed.len(),
        2,
        "non-numeric values must be dropped: {parsed:?}"
    );
}

#[test]
fn status_query_requests_every_variable_it_reads() {
    let query = status_query();
    for (variable, _) in STATUS_COUNTERS.iter().chain(STATUS_GAUGES) {
        assert!(
            query.contains(&format!("'{variable}'")),
            "{variable} missing"
        );
    }
    for variable in HANDLER_READS.iter().chain(DERIVED_ONLY_STATUS) {
        assert!(
            query.contains(&format!("'{variable}'")),
            "{variable} missing"
        );
    }
    for (used, _, _) in USAGE_RATIOS {
        assert!(query.contains(&format!("'{used}'")), "{used} missing");
    }
}

#[test]
fn variables_query_requests_every_limit_it_reads() {
    let query = variables_query();
    for (variable, _) in VARIABLE_GAUGES {
        assert!(
            query.contains(&format!("'{variable}'")),
            "{variable} missing"
        );
    }
    for (_, limit, _) in USAGE_RATIOS {
        assert!(query.contains(&format!("'{limit}'")), "{limit} missing");
    }
}

#[test]
fn every_metric_name_is_unique() {
    let mut names: Vec<&str> = STATUS_COUNTERS
        .iter()
        .chain(STATUS_GAUGES)
        .chain(VARIABLE_GAUGES)
        .map(|(_, metric)| *metric)
        .chain(USAGE_RATIOS.iter().map(|(_, _, metric)| *metric))
        .chain(SCHEMA_METRICS.iter().map(|(metric, _)| *metric))
        .collect();
    let count = names.len();
    names.sort_unstable();
    names.dedup();
    assert_eq!(names.len(), count, "a metric name is mapped twice");
}

#[test]
fn builds_gauges_counters_and_derived_ratios() {
    let snapshot = MariaDbSnapshot {
        status: full_status(),
        variables: full_variables(),
        ..Default::default()
    };

    let points = build_points(&snapshot, &config());

    let value = |name: &str| point(&points, name).map(|p| p.value);
    let kind = |name: &str| point(&points, name).map(|p| p.kind.clone());

    for (name, expected) in [
        ("mariadb.connections", 12.0),
        ("mariadb.max_connections", 150.0),
        ("mariadb.connections_used_ratio", 12.0 / 150.0),
        ("mariadb.threads_running", 3.0),
        ("mariadb.uptime_seconds", 86400.0),
        ("mariadb.buffer_pool_hit_ratio", 0.99),
        ("mariadb.buffer_pool_read_requests", 10000.0),
        ("mariadb.buffer_pool_size_bytes", 134217728.0),
        ("mariadb.buffer_pool_usage_ratio", 0.75),
        ("mariadb.buffer_pool_dirty_ratio", 0.05),
        ("mariadb.table_open_cache_usage_ratio", 0.1),
        ("mariadb.open_files_usage_ratio", 0.05),
        ("mariadb.checkpoint_age_ratio", 0.25),
    ] {
        assert_eq!(value(name), Some(expected), "{name}");
        assert_eq!(kind(name), Some(MetricKind::Gauge), "{name}");
    }

    for (name, expected) in [
        ("mariadb.queries_total", 123456.0),
        ("mariadb.slow_queries_total", 7.0),
        ("mariadb.statements_select_total", 9000.0),
        ("mariadb.commits_total", 800.0),
        ("mariadb.rollbacks_total", 6.0),
        ("mariadb.deadlocks_total", 1.0),
        ("mariadb.tmp_disk_tables_total", 11.0),
        ("mariadb.network_sent_bytes_total", 1048576.0),
        ("mariadb.aborted_connects_total", 2.0),
        ("mariadb.aborted_clients_total", 5.0),
        ("mariadb.rows_read_total", 1000.0),
        ("mariadb.rows_inserted_total", 200.0),
        ("mariadb.rows_updated_total", 30.0),
        ("mariadb.rows_deleted_total", 4.0),
    ] {
        assert_eq!(value(name), Some(expected), "{name}");
        assert_eq!(
            kind(name),
            Some(MetricKind::Counter),
            "{name} is cumulative and must be delta-ed by the scraper"
        );
    }

    for absent in [
        "mariadb.replication_lag_seconds",
        "mariadb.replica_io_running",
        "mariadb.connections_active",
        "mariadb.transactions_open",
    ] {
        assert!(
            point(&points, absent).is_none(),
            "{absent} needs data this snapshot does not have"
        );
    }
    let first = &points[0];
    assert_eq!(first.source_id, 9);
    assert_eq!(first.node_id, Some(3));
    assert_eq!(first.engine.as_deref(), Some("mariadb"));
    assert_eq!(
        first.labels.get("environment").map(String::as_str),
        Some("production")
    );
}

#[test]
fn mysql_collector_uses_independent_mysql_namespace_and_skips_missing_vars() {
    let mut status = full_status();
    status.remove("innodb_checkpoint_age");
    status.remove("memory_used");
    let mut variables = full_variables();
    variables.remove("innodb_log_file_size");
    let snapshot = MariaDbSnapshot {
        status,
        variables,
        schemas: vec![schema("shop", 4096)],
        replica: Some(replica(Some(5.0), true, true)),
        ..Default::default()
    };

    let points = build_mysql_family_points(MySqlMetricEngine::MySql, &snapshot, &config());
    assert!(!points.is_empty());
    for p in &points {
        assert!(
            p.name.starts_with("mysql."),
            "expected mysql.* namespace, got {}",
            p.name
        );
        assert_eq!(p.engine.as_deref(), Some("mysql"));
        assert_eq!(p.labels.get("engine").map(String::as_str), Some("mysql"));
        assert_eq!(
            crate::store::is_monotonic_counter(&p.name),
            p.kind == MetricKind::Counter,
            "{} naming must match its kind",
            p.name
        );
    }
    assert_eq!(point(&points, "mysql.connections").map(|p| p.value), Some(12.0));
    assert_eq!(
        point(&points, "mysql.connections_used_ratio").map(|p| p.value),
        Some(12.0 / 150.0)
    );
    assert_eq!(
        point(&points, "mysql.buffer_pool_hit_ratio").map(|p| p.value),
        Some(0.99)
    );
    assert_eq!(
        point(&points, "mysql.buffer_pool_read_requests").map(|p| p.value),
        Some(10000.0)
    );
    assert_eq!(
        point(&points, "mysql.database_size_bytes").map(|p| p.value),
        Some(4096.0)
    );
    assert_eq!(
        point(&points, "mysql.replica_io_running").map(|p| p.value),
        Some(1.0)
    );
    assert_eq!(
        point(&points, "mysql.replica_sql_running").map(|p| p.value),
        Some(1.0)
    );
    assert!(point(&points, "mysql.checkpoint_age_ratio").is_none());
    assert!(point(&points, "mysql.redo_log_size_bytes").is_none());
    assert_eq!(MySqlCollector::new().engine(), "mysql");
    assert_eq!(MYSQL_REPLICA_STATUS_QUERIES, &["SHOW REPLICA STATUS", "SHOW SLAVE STATUS"]);
}

#[test]
fn gauge_names_are_not_treated_as_monotonic_counters() {
    let status: HashMap<String, f64> = STATUS_COUNTERS
        .iter()
        .chain(STATUS_GAUGES)
        .map(|(variable, _)| *variable)
        .chain(HANDLER_READS.iter().copied())
        .chain(DERIVED_ONLY_STATUS.iter().copied())
        .map(|variable| (variable.to_string(), 1.0))
        .collect();
    let variables: HashMap<String, f64> = VARIABLE_GAUGES
        .iter()
        .map(|(variable, _)| (variable.to_string(), 2.0))
        .collect();
    let snapshot = MariaDbSnapshot {
        status,
        variables,
        schemas: vec![schema("app", 1)],
        schema_totals: None,
        activity: Some(ActivityStats {
            transactions: Some(TransactionStats::default()),
            ..Default::default()
        }),
        replica: Some(ReplicaStatus {
            lag_seconds: Some(1.0),
            io_running: true,
            sql_running: true,
        }),
    };
    let points = build_points(&snapshot, &config());
    let expected_metrics = STATUS_COUNTERS.len()
        + STATUS_GAUGES.len()
        + VARIABLE_GAUGES.len()
        + USAGE_RATIOS.len()
        + 2 * SCHEMA_METRICS.len()
        + 1
        + 4
        + 6
        + 3;
    assert_eq!(points.len(), expected_metrics);
    for p in points {
        assert_eq!(
            crate::store::is_monotonic_counter(&p.name),
            p.kind == MetricKind::Counter,
            "{} naming must match its kind",
            p.name
        );
    }
}

#[test]
fn missing_variables_skip_only_the_metrics_that_need_them() {
    let status = parse_name_value_rows(rows(&[
        ("Threads_connected", "4"),
        ("Questions", "10"),
        ("Innodb_buffer_pool_read_requests", "50"),
        ("Innodb_buffer_pool_pages_total", "0"),
        ("Innodb_buffer_pool_pages_free", "0"),
    ]));
    let snapshot = MariaDbSnapshot {
        status,
        ..Default::default()
    };

    let points = build_points(&snapshot, &config());
    let names: Vec<&str> = points.iter().map(|p| p.name.as_str()).collect();

    assert_eq!(names, vec!["mariadb.connections", "mariadb.queries_total"]);
}

#[test]
fn buffer_pool_hit_ratio_is_full_before_any_read() {
    let status = parse_name_value_rows(rows(&[
        ("Innodb_buffer_pool_read_requests", "0"),
        ("Innodb_buffer_pool_reads", "0"),
    ]));
    let snapshot = MariaDbSnapshot {
        status,
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    assert_eq!(
        point(&points, "mariadb.buffer_pool_hit_ratio").map(|p| p.value),
        Some(1.0)
    );
}

#[test]
fn startup_disk_reads_do_not_report_a_zero_hit_ratio() {
    let status = parse_name_value_rows(rows(&[
        ("Innodb_buffer_pool_read_requests", "75"),
        ("Innodb_buffer_pool_reads", "152"),
    ]));
    let snapshot = MariaDbSnapshot {
        status,
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    assert!(point(&points, "mariadb.buffer_pool_hit_ratio").is_none());
    assert_eq!(
        point(&points, "mariadb.buffer_pool_read_requests").map(|p| p.value),
        Some(75.0),
        "the volume behind the ratio is still reported"
    );
}

#[test]
fn row_operations_come_from_handler_counters() {
    let status = parse_name_value_rows(rows(&[
        ("Handler_read_first", "1"),
        ("Handler_read_key", "20"),
        ("Handler_read_rnd_next", "54"),
        ("Handler_write", "2"),
        ("Handler_update", "0"),
        ("Handler_delete", "0"),
    ]));
    let snapshot = MariaDbSnapshot {
        status,
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    let value = |name: &str| point(&points, name).map(|p| p.value);
    assert_eq!(value("mariadb.rows_read_total"), Some(75.0));
    assert_eq!(value("mariadb.rows_inserted_total"), Some(2.0));
    assert_eq!(value("mariadb.rows_updated_total"), Some(0.0));
    assert_eq!(value("mariadb.rows_deleted_total"), Some(0.0));
}

#[test]
fn zero_limits_emit_no_usage_ratio() {
    let snapshot = MariaDbSnapshot {
        status: parse_name_value_rows(rows(&[("Threads_connected", "1"), ("Open_files", "5")])),
        variables: HashMap::from([
            ("max_connections".to_string(), 0.0),
            ("open_files_limit".to_string(), 0.0),
        ]),
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    assert!(point(&points, "mariadb.connections_used_ratio").is_none());
    assert!(point(&points, "mariadb.open_files_usage_ratio").is_none());
}

#[test]
fn connection_activity_is_reported_with_the_process_privilege() {
    let snapshot = MariaDbSnapshot {
        activity: Some(ActivityStats {
            connections_active: 4.0,
            connections_idle: 20.0,
            queries_long_running: 1.0,
            oldest_query_seconds: 95.0,
            transactions: Some(TransactionStats {
                open: 2.0,
                oldest_seconds: 700.0,
            }),
        }),
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    let value = |name: &str| point(&points, name).map(|p| p.value);
    assert_eq!(value("mariadb.connections_active"), Some(4.0));
    assert_eq!(value("mariadb.connections_idle"), Some(20.0));
    assert_eq!(value("mariadb.queries_long_running"), Some(1.0));
    assert_eq!(value("mariadb.oldest_query_seconds"), Some(95.0));
    assert_eq!(value("mariadb.transactions_open"), Some(2.0));
    assert_eq!(value("mariadb.oldest_transaction_seconds"), Some(700.0));
}

#[test]
fn replication_lag_and_thread_state_are_reported_for_replicas() {
    let snapshot = MariaDbSnapshot {
        replica: Some(ReplicaStatus {
            lag_seconds: Some(42.0),
            io_running: true,
            sql_running: true,
        }),
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    let value = |name: &str| point(&points, name).map(|p| p.value);
    assert_eq!(value("mariadb.replication_lag_seconds"), Some(42.0));
    assert_eq!(value("mariadb.replica_io_running"), Some(1.0));
    assert_eq!(value("mariadb.replica_sql_running"), Some(1.0));
}

#[test]
fn a_stopped_replica_reports_its_threads_without_lag() {
    let snapshot = MariaDbSnapshot {
        replica: Some(ReplicaStatus {
            lag_seconds: None,
            io_running: true,
            sql_running: false,
        }),
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    let value = |name: &str| point(&points, name).map(|p| p.value);
    assert_eq!(value("mariadb.replication_lag_seconds"), None);
    assert_eq!(value("mariadb.replica_io_running"), Some(1.0));
    assert_eq!(value("mariadb.replica_sql_running"), Some(0.0));
}

#[test]
fn schema_statistics_are_per_schema_plus_instance_totals() {
    let snapshot = MariaDbSnapshot {
        schemas: vec![
            SchemaStats {
                name: "app".to_string(),
                data_bytes: 2000,
                index_bytes: 1000,
                free_bytes: 500,
                tables: 3,
                rows_estimated: 120,
            },
            SchemaStats {
                name: "analytics".to_string(),
                data_bytes: 1000,
                index_bytes: 0,
                free_bytes: 0,
                tables: 1,
                rows_estimated: 30,
            },
            schema("fresh", 0),
        ],
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    let value_of = |name: &str, schema: Option<&str>| {
        points
            .iter()
            .find(|p| p.name == name && p.labels.get("schema").map(String::as_str) == schema)
            .map(|p| p.value)
    };
    assert_eq!(
        value_of("mariadb.database_size_bytes", Some("app")),
        Some(3000.0)
    );
    assert_eq!(
        value_of("mariadb.data_size_bytes", Some("app")),
        Some(2000.0)
    );
    assert_eq!(
        value_of("mariadb.index_size_bytes", Some("app")),
        Some(1000.0)
    );
    assert_eq!(
        value_of("mariadb.data_free_bytes", Some("app")),
        Some(500.0)
    );
    assert_eq!(value_of("mariadb.tables", Some("app")), Some(3.0));
    assert_eq!(value_of("mariadb.rows_estimated", Some("app")), Some(120.0));
    assert_eq!(
        value_of("mariadb.database_size_bytes", Some("analytics")),
        Some(1000.0)
    );
    assert_eq!(value_of("mariadb.tables", Some("fresh")), Some(0.0));

    assert_eq!(value_of("mariadb.database_size_bytes", None), Some(4000.0));
    assert_eq!(value_of("mariadb.tables", None), Some(4.0));
    assert_eq!(value_of("mariadb.rows_estimated", None), Some(150.0));
}

#[test]
fn schemas_without_tables_are_added_with_zeros() {
    let measured = vec![SchemaStats {
        name: "app".to_string(),
        data_bytes: 10,
        tables: 2,
        ..Default::default()
    }];
    let merged = with_empty_schemas(
        measured,
        ["app".to_string(), "fresh".to_string(), "fresh".to_string()],
    );
    let names: Vec<&str> = merged.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(names, vec!["app", "fresh"]);
    assert_eq!(merged[0].data_bytes, 10);
    assert_eq!(
        merged[1],
        SchemaStats {
            name: "fresh".to_string(),
            ..Default::default()
        }
    );
}

#[test]
fn schema_series_are_capped_but_the_totals_cover_every_schema() {
    let schemas: Vec<SchemaStats> = (0..(MAX_SCHEMA_SERIES as u64 + 20))
        .map(|i| schema(&format!("tenant_{i:04}"), i + 1))
        .collect();
    let expected_total: u64 = schemas.iter().map(|s| s.data_bytes).sum();
    let snapshot = MariaDbSnapshot {
        schemas,
        ..Default::default()
    };

    let points = build_points(&snapshot, &config());
    let labelled: Vec<&MetricPoint> = points
        .iter()
        .filter(|p| p.name == "mariadb.database_size_bytes" && p.labels.contains_key("schema"))
        .collect();

    assert_eq!(labelled.len(), MAX_SCHEMA_SERIES);
    assert_eq!(
        points
            .iter()
            .filter(|p| p.labels.contains_key("schema"))
            .count(),
        MAX_SCHEMA_SERIES * SCHEMA_METRICS.len()
    );
    assert!(
        labelled.iter().all(|p| p.value > 20.0),
        "the smallest schemas are the ones dropped"
    );
    assert_eq!(
        point(&points, "mariadb.database_size_bytes").map(|p| p.value),
        Some(expected_total as f64)
    );
}

#[test]
fn schema_queries_exclude_recyclebin_only_when_requested() {
    assert!(!schema_names_query(false).contains("__wb_recyclebin__"));
    assert!(!schema_stats_query(false).contains("__wb_recyclebin__"));
    assert!(!schema_totals_query(false).contains("__wb_recyclebin__"));
    assert!(schema_names_query(true).contains("'__wb_recyclebin__'"));
    assert!(schema_stats_query(true).contains("'__wb_recyclebin__'"));
    assert!(schema_totals_query(true).contains("'__wb_recyclebin__'"));
}

#[test]
fn schema_queries_bound_rows_and_aggregate_totals_in_sql() {
    let limit_clause = format!("LIMIT {MAX_SCHEMA_SERIES}");
    for exclude in [false, true] {
        let stats = schema_stats_query(exclude);
        assert!(
            stats.contains(
                "ORDER BY (COALESCE(SUM(DATA_LENGTH), 0) + COALESCE(SUM(INDEX_LENGTH), 0)) DESC, TABLE_SCHEMA ASC"
            ),
            "{stats}"
        );
        assert!(stats.ends_with(&limit_clause), "{stats}");
        let names = schema_names_query(exclude);
        assert!(names.ends_with(&limit_clause), "{names}");
        let totals = schema_totals_query(exclude);
        assert!(!totals.contains("GROUP BY"), "{totals}");
        assert!(totals.contains("SUM(DATA_LENGTH)"), "{totals}");
    }
}

#[test]
fn schema_totals_override_top_k_sum() {
    let top_two = vec![schema("big", 2000), schema("mid", 1000)];
    let exact_totals = SchemaStats {
        name: String::new(),
        data_bytes: 5000,
        index_bytes: 700,
        free_bytes: 300,
        tables: 42,
        rows_estimated: 9999,
    };
    let snapshot = MariaDbSnapshot {
        schemas: top_two,
        schema_totals: Some(exact_totals),
        ..Default::default()
    };
    let points = build_points(&snapshot, &config());
    assert_eq!(
        point(&points, "mariadb.database_size_bytes").map(|p| p.value),
        Some(5700.0)
    );
    assert_eq!(
        point(&points, "mariadb.data_size_bytes").map(|p| p.value),
        Some(5000.0)
    );
    assert_eq!(
        point(&points, "mariadb.index_size_bytes").map(|p| p.value),
        Some(700.0)
    );
    assert_eq!(
        point(&points, "mariadb.data_free_bytes").map(|p| p.value),
        Some(300.0)
    );
    assert_eq!(point(&points, "mariadb.tables").map(|p| p.value), Some(42.0));
    assert_eq!(
        point(&points, "mariadb.rows_estimated").map(|p| p.value),
        Some(9999.0)
    );
}

#[test]
fn parse_f64_bytes_handles_decimal_scientific_and_invalid_inputs() {
    assert_eq!(parse_f64_bytes(b"123.456789"), Some(123.456789));
    assert_eq!(parse_f64_bytes(b" 42.5 \n"), Some(42.5));
    assert_eq!(parse_f64_bytes(b"1.5e-3"), Some(0.0015));
    assert_eq!(parse_f64_bytes(b"2.5E+6"), Some(2_500_000.0));
    assert_eq!(
        parse_f64_bytes(b"18446744073709551615"),
        Some(18_446_744_073_709_551_615.0)
    );
    assert_eq!(parse_f64_bytes(b""), None);
    assert_eq!(parse_f64_bytes(b"   "), None);
    assert_eq!(parse_f64_bytes(b"NaN"), None);
    assert_eq!(parse_f64_bytes(b"inf"), None);
    assert_eq!(parse_f64_bytes(b"-inf"), None);
    assert_eq!(parse_f64_bytes(&[0xff, 0xfe]), None);
}

#[test]
fn detects_missing_process_privilege_errors() {
    assert!(is_missing_process_privilege(Some(1227), "Access denied"));
    assert!(is_missing_process_privilege(None, "ERROR 1227 (42000): denied"));
    assert!(is_missing_process_privilege(
        None,
        "you need at least one of the process privilege(s)"
    ));
    assert!(!is_missing_process_privilege(Some(1064), "syntax error"));
    assert!(!is_missing_process_privilege(None, "connection reset"));
}

#[test]
fn mysql_connect_options_select_ssl_mode_from_require_tls() {
    let parsed = parse_mysql_url("mysql://wc_metrics:pw@127.0.0.1:8738/").unwrap();
    for engine in [
        MySqlMetricEngine::MariaDb,
        MySqlMetricEngine::MySql,
        MySqlMetricEngine::WodenBase,
    ] {
        let required = build_mysql_connect_options(&parsed, engine, true);
        assert!(matches!(required.get_ssl_mode(), MySqlSslMode::Required));
        let preferred = build_mysql_connect_options(&parsed, engine, false);
        assert!(matches!(preferred.get_ssl_mode(), MySqlSslMode::Preferred));
    }
}

#[test]
fn engine_name() {
    assert_eq!(MariaDbCollector::new().engine(), "mariadb");
    assert_eq!(MySqlCollector::new().engine(), "mysql");
}

#[tokio::test]
async fn returns_empty_on_refused_connection() {
    let config = CollectorConfig::new(
        1,
        SourceKind::Database,
        "mysql://nobody:secret@127.0.0.1:19998/",
    )
    .with_timeout(Duration::from_secs(3));
    let result = MariaDbCollector::new()
        .with_fallback_connection_string("mysql://app:secret@127.0.0.1:19998/")
        .collect(&config)
        .await;
    assert!(matches!(result, Ok(points) if points.is_empty()));
}

#[tokio::test]
async fn returns_empty_on_timeout() {
    let config =
        CollectorConfig::new(2, SourceKind::Database, "mysql://nobody:x@192.0.2.1:3306/")
            .with_timeout(Duration::from_millis(100));
    let started = std::time::Instant::now();
    let result = MariaDbCollector::new().collect(&config).await;
    assert!(matches!(result, Ok(points) if points.is_empty()));
    assert!(started.elapsed() < Duration::from_secs(2));
}
