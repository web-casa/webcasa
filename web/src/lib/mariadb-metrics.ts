// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn, type TranslationKey } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Metrics the MariaDB collector reports (see
 *  `crates/temps-metrics/src/collector/mariadb.rs`), grouped for display. */
export type MetricGroup = {
  id?: string
  title: string
  metrics: string[]
}

type MetricGroupDefinition = {
  id: string
  titleKey: TranslationKey
  metrics: string[]
}

const MARIADB_METRIC_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'mariadb.connections',
    titleKey: 'mariadbMetrics.group.connections',
    metrics: [
      'mariadb.connections',
      'mariadb.max_connections',
      'mariadb.connections_used_ratio',
      'mariadb.connections_active',
      'mariadb.connections_idle',
      'mariadb.max_used_connections',
      'mariadb.threads_running',
      'mariadb.threads_cached',
      'mariadb.connections_created_total',
      'mariadb.threads_created_total',
      'mariadb.aborted_connects_total',
      'mariadb.aborted_clients_total',
      'mariadb.access_denied_errors_total',
      'mariadb.connections_refused_total',
    ],
  },
  {
    id: 'mariadb.queries',
    titleKey: 'mariadbMetrics.group.queries',
    metrics: [
      'mariadb.queries_total',
      'mariadb.statements_select_total',
      'mariadb.statements_insert_total',
      'mariadb.statements_update_total',
      'mariadb.statements_delete_total',
      'mariadb.slow_queries_total',
      'mariadb.queries_long_running',
      'mariadb.oldest_query_seconds',
      'mariadb.statements_timed_out_total',
      'mariadb.full_scans_total',
      'mariadb.full_joins_total',
      'mariadb.tmp_tables_total',
      'mariadb.tmp_disk_tables_total',
      'mariadb.sort_merge_passes_total',
    ],
  },
  {
    id: 'mariadb.transactionsLocks',
    titleKey: 'mariadbMetrics.group.transactionsLocks',
    metrics: [
      'mariadb.commits_total',
      'mariadb.rollbacks_total',
      'mariadb.transactions_open',
      'mariadb.oldest_transaction_seconds',
      'mariadb.history_list_length',
      'mariadb.deadlocks_total',
      'mariadb.row_lock_waits_total',
      'mariadb.row_lock_waits_current',
      'mariadb.row_lock_wait_ms_total',
      'mariadb.table_locks_waited_total',
    ],
  },
  {
    id: 'mariadb.rows',
    titleKey: 'mariadbMetrics.group.rows',
    metrics: [
      'mariadb.rows_read_total',
      'mariadb.rows_inserted_total',
      'mariadb.rows_updated_total',
      'mariadb.rows_deleted_total',
    ],
  },
  {
    id: 'mariadb.bufferPool',
    titleKey: 'mariadbMetrics.group.bufferPool',
    metrics: [
      'mariadb.buffer_pool_hit_ratio',
      'mariadb.buffer_pool_size_bytes',
      'mariadb.buffer_pool_data_bytes',
      'mariadb.buffer_pool_usage_ratio',
      'mariadb.buffer_pool_dirty_bytes',
      'mariadb.buffer_pool_dirty_ratio',
      'mariadb.buffer_pool_wait_free_total',
      'mariadb.buffer_pool_read_requests',
    ],
  },
  {
    id: 'mariadb.diskIoRedoLog',
    titleKey: 'mariadbMetrics.group.diskIoRedoLog',
    metrics: [
      'mariadb.innodb_data_read_bytes_total',
      'mariadb.innodb_data_written_bytes_total',
      'mariadb.redo_log_written_bytes_total',
      'mariadb.redo_log_size_bytes',
      'mariadb.checkpoint_age_bytes',
      'mariadb.checkpoint_age_ratio',
      'mariadb.redo_log_waits_total',
      'mariadb.binlog_written_bytes_total',
    ],
  },
  {
    id: 'mariadb.network',
    titleKey: 'mariadbMetrics.group.network',
    metrics: [
      'mariadb.network_received_bytes_total',
      'mariadb.network_sent_bytes_total',
    ],
  },
  {
    id: 'mariadb.server',
    titleKey: 'mariadbMetrics.group.server',
    metrics: [
      'mariadb.uptime_seconds',
      'mariadb.memory_used_bytes',
      'mariadb.open_tables',
      'mariadb.table_open_cache',
      'mariadb.table_open_cache_usage_ratio',
      'mariadb.tables_opened_total',
      'mariadb.open_files',
      'mariadb.open_files_limit',
      'mariadb.open_files_usage_ratio',
    ],
  },
  {
    id: 'mariadb.replication',
    titleKey: 'mariadbMetrics.group.replication',
    metrics: [
      'mariadb.replication_lag_seconds',
      'mariadb.replica_io_running',
      'mariadb.replica_sql_running',
    ],
  },
]

const MARIADB_PER_DATABASE_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'mariadb.perDb.storage',
    titleKey: 'mariadbMetrics.group.storage',
    metrics: [
      'mariadb.database_size_bytes',
      'mariadb.data_size_bytes',
      'mariadb.index_size_bytes',
      'mariadb.data_free_bytes',
    ],
  },
  {
    id: 'mariadb.perDb.contents',
    titleKey: 'mariadbMetrics.group.contents',
    metrics: ['mariadb.tables', 'mariadb.rows_estimated'],
  },
]

/** Build localized instance-wide MariaDB metric groups. */
export function getMariadbMetricGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return MARIADB_METRIC_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Build localized per-schema MariaDB metric groups. */
export function getMariadbPerDatabaseGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return MARIADB_PER_DATABASE_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Instance-wide MariaDB metrics. Per-schema metrics live in
 *  {@link MARIADB_PER_DATABASE_GROUPS} so a per-schema sum never sits
 *  unlabelled next to a true instance metric. */
export const MARIADB_METRIC_GROUPS: MetricGroup[] = getMariadbMetricGroups()

/** Metrics reported once per schema (label `schema`) plus an instance total.
 *  Must stay in sync with `MARIADB_PER_DATABASE_METRICS` in
 *  `crates/temps-providers/src/handlers/metrics_handlers.rs`. */
export const MARIADB_PER_DATABASE_GROUPS: MetricGroup[] =
  getMariadbPerDatabaseGroups()

/** Every MariaDB metric, instance-wide and per schema. */
export const MARIADB_METRICS: string[] = [
  ...MARIADB_METRIC_GROUPS,
  ...MARIADB_PER_DATABASE_GROUPS,
].flatMap((group) => group.metrics)

/** 1/0 flags, shown as Yes/No rather than as a number. */
export const MARIADB_FLAG_METRICS: ReadonlySet<string> = new Set([
  'mariadb.replica_io_running',
  'mariadb.replica_sql_running',
])

/**
 * "Yes"/"No" for an exact 1/0 flag, `null` otherwise. Range queries average
 * gauges, so a bucket spanning both states reads 0.5; that must be shown as a
 * number, not rounded to a state it was not.
 */
export function formatFlagValue(
  value: number,
  t: TranslateFn = defaultT
): string | null {
  if (value === 1) return t('mariadbMetrics.flag.yes')
  if (value === 0) return t('mariadbMetrics.flag.no')
  return null
}

const MARIADB_METRIC_LABEL_KEYS: Record<string, TranslationKey> = {
  'mariadb.connections': 'mariadbMetrics.label.connections',
  'mariadb.max_connections': 'mariadbMetrics.label.maxConnections',
  'mariadb.connections_used_ratio': 'mariadbMetrics.label.connectionsUsedRatio',
  'mariadb.connections_active': 'mariadbMetrics.label.connectionsActive',
  'mariadb.connections_idle': 'mariadbMetrics.label.connectionsIdle',
  'mariadb.max_used_connections': 'mariadbMetrics.label.maxUsedConnections',
  'mariadb.threads_running': 'mariadbMetrics.label.threadsRunning',
  'mariadb.threads_cached': 'mariadbMetrics.label.threadsCached',
  'mariadb.connections_created_total':
    'mariadbMetrics.label.connectionsCreatedTotal',
  'mariadb.threads_created_total': 'mariadbMetrics.label.threadsCreatedTotal',
  'mariadb.aborted_connects_total': 'mariadbMetrics.label.abortedConnectsTotal',
  'mariadb.aborted_clients_total': 'mariadbMetrics.label.abortedClientsTotal',
  'mariadb.access_denied_errors_total':
    'mariadbMetrics.label.accessDeniedErrorsTotal',
  'mariadb.connections_refused_total':
    'mariadbMetrics.label.connectionsRefusedTotal',
  'mariadb.queries_total': 'mariadbMetrics.label.queriesTotal',
  'mariadb.statements_select_total':
    'mariadbMetrics.label.statementsSelectTotal',
  'mariadb.statements_insert_total':
    'mariadbMetrics.label.statementsInsertTotal',
  'mariadb.statements_update_total':
    'mariadbMetrics.label.statementsUpdateTotal',
  'mariadb.statements_delete_total':
    'mariadbMetrics.label.statementsDeleteTotal',
  'mariadb.slow_queries_total': 'mariadbMetrics.label.slowQueriesTotal',
  'mariadb.queries_long_running': 'mariadbMetrics.label.queriesLongRunning',
  'mariadb.oldest_query_seconds': 'mariadbMetrics.label.oldestQuerySeconds',
  'mariadb.statements_timed_out_total':
    'mariadbMetrics.label.statementsTimedOutTotal',
  'mariadb.full_scans_total': 'mariadbMetrics.label.fullScansTotal',
  'mariadb.full_joins_total': 'mariadbMetrics.label.fullJoinsTotal',
  'mariadb.tmp_tables_total': 'mariadbMetrics.label.tmpTablesTotal',
  'mariadb.tmp_disk_tables_total': 'mariadbMetrics.label.tmpDiskTablesTotal',
  'mariadb.sort_merge_passes_total':
    'mariadbMetrics.label.sortMergePassesTotal',
  'mariadb.commits_total': 'mariadbMetrics.label.commitsTotal',
  'mariadb.rollbacks_total': 'mariadbMetrics.label.rollbacksTotal',
  'mariadb.transactions_open': 'mariadbMetrics.label.transactionsOpen',
  'mariadb.oldest_transaction_seconds':
    'mariadbMetrics.label.oldestTransactionSeconds',
  'mariadb.history_list_length': 'mariadbMetrics.label.historyListLength',
  'mariadb.deadlocks_total': 'mariadbMetrics.label.deadlocksTotal',
  'mariadb.row_lock_waits_total': 'mariadbMetrics.label.rowLockWaitsTotal',
  'mariadb.row_lock_waits_current': 'mariadbMetrics.label.rowLockWaitsCurrent',
  'mariadb.row_lock_wait_ms_total': 'mariadbMetrics.label.rowLockWaitMsTotal',
  'mariadb.table_locks_waited_total':
    'mariadbMetrics.label.tableLocksWaitedTotal',
  'mariadb.rows_read_total': 'mariadbMetrics.label.rowsReadTotal',
  'mariadb.rows_inserted_total': 'mariadbMetrics.label.rowsInsertedTotal',
  'mariadb.rows_updated_total': 'mariadbMetrics.label.rowsUpdatedTotal',
  'mariadb.rows_deleted_total': 'mariadbMetrics.label.rowsDeletedTotal',
  'mariadb.buffer_pool_hit_ratio': 'mariadbMetrics.label.bufferPoolHitRatio',
  'mariadb.buffer_pool_size_bytes': 'mariadbMetrics.label.bufferPoolSizeBytes',
  'mariadb.buffer_pool_data_bytes': 'mariadbMetrics.label.bufferPoolDataBytes',
  'mariadb.buffer_pool_usage_ratio':
    'mariadbMetrics.label.bufferPoolUsageRatio',
  'mariadb.buffer_pool_dirty_bytes':
    'mariadbMetrics.label.bufferPoolDirtyBytes',
  'mariadb.buffer_pool_dirty_ratio':
    'mariadbMetrics.label.bufferPoolDirtyRatio',
  'mariadb.buffer_pool_wait_free_total':
    'mariadbMetrics.label.bufferPoolWaitFreeTotal',
  'mariadb.buffer_pool_read_requests':
    'mariadbMetrics.label.bufferPoolReadRequests',
  'mariadb.innodb_data_read_bytes_total':
    'mariadbMetrics.label.innodbDataReadBytesTotal',
  'mariadb.innodb_data_written_bytes_total':
    'mariadbMetrics.label.innodbDataWrittenBytesTotal',
  'mariadb.redo_log_written_bytes_total':
    'mariadbMetrics.label.redoLogWrittenBytesTotal',
  'mariadb.redo_log_size_bytes': 'mariadbMetrics.label.redoLogSizeBytes',
  'mariadb.checkpoint_age_bytes': 'mariadbMetrics.label.checkpointAgeBytes',
  'mariadb.checkpoint_age_ratio': 'mariadbMetrics.label.checkpointAgeRatio',
  'mariadb.redo_log_waits_total': 'mariadbMetrics.label.redoLogWaitsTotal',
  'mariadb.binlog_written_bytes_total':
    'mariadbMetrics.label.binlogWrittenBytesTotal',
  'mariadb.network_received_bytes_total':
    'mariadbMetrics.label.networkReceivedBytesTotal',
  'mariadb.network_sent_bytes_total':
    'mariadbMetrics.label.networkSentBytesTotal',
  'mariadb.uptime_seconds': 'mariadbMetrics.label.uptimeSeconds',
  'mariadb.memory_used_bytes': 'mariadbMetrics.label.memoryUsedBytes',
  'mariadb.open_tables': 'mariadbMetrics.label.openTables',
  'mariadb.table_open_cache': 'mariadbMetrics.label.tableOpenCache',
  'mariadb.table_open_cache_usage_ratio':
    'mariadbMetrics.label.tableOpenCacheUsageRatio',
  'mariadb.tables_opened_total': 'mariadbMetrics.label.tablesOpenedTotal',
  'mariadb.open_files': 'mariadbMetrics.label.openFiles',
  'mariadb.open_files_limit': 'mariadbMetrics.label.openFilesLimit',
  'mariadb.open_files_usage_ratio': 'mariadbMetrics.label.openFilesUsageRatio',
  'mariadb.replication_lag_seconds':
    'mariadbMetrics.label.replicationLagSeconds',
  'mariadb.replica_io_running': 'mariadbMetrics.label.replicaIoRunning',
  'mariadb.replica_sql_running': 'mariadbMetrics.label.replicaSqlRunning',
  'mariadb.database_size_bytes': 'mariadbMetrics.label.databaseSizeBytes',
  'mariadb.data_size_bytes': 'mariadbMetrics.label.dataSizeBytes',
  'mariadb.index_size_bytes': 'mariadbMetrics.label.indexSizeBytes',
  'mariadb.data_free_bytes': 'mariadbMetrics.label.dataFreeBytes',
  'mariadb.tables': 'mariadbMetrics.label.tables',
  'mariadb.rows_estimated': 'mariadbMetrics.label.rowsEstimated',
}

/** Localized display label for a MariaDB metric, or `undefined` if unknown. */
export function getMariadbMetricLabel(
  name: string,
  t: TranslateFn = defaultT
): string | undefined {
  const key = MARIADB_METRIC_LABEL_KEYS[name]
  return key ? t(key) : undefined
}

/** Display names where the generic `snake_case` → Title Case is unclear. */
export const MARIADB_METRIC_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(MARIADB_METRIC_LABEL_KEYS).map(([metric, key]) => [
    metric,
    translate('en', key),
  ])
)
