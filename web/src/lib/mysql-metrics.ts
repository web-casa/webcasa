// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn, type TranslationKey } from '@/i18n'
import { formatFlagValue, type MetricGroup } from './mariadb-metrics'

export type { MetricGroup }
export { formatFlagValue }

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

type MetricGroupDefinition = {
  id: string
  titleKey: TranslationKey
  metrics: string[]
}

/** Metrics the MySQL collector reports under the independent `mysql.*`
 *  namespace, symmetric with MariaDB. */
const MYSQL_METRIC_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'mysql.connections',
    titleKey: 'mysqlMetrics.group.connections',
    metrics: [
      'mysql.connections',
      'mysql.max_connections',
      'mysql.connections_used_ratio',
      'mysql.connections_active',
      'mysql.connections_idle',
      'mysql.max_used_connections',
      'mysql.threads_running',
      'mysql.threads_cached',
      'mysql.connections_created_total',
      'mysql.threads_created_total',
      'mysql.aborted_connects_total',
      'mysql.aborted_clients_total',
      'mysql.access_denied_errors_total',
      'mysql.connections_refused_total',
    ],
  },
  {
    id: 'mysql.queries',
    titleKey: 'mysqlMetrics.group.queries',
    metrics: [
      'mysql.queries_total',
      'mysql.statements_select_total',
      'mysql.statements_insert_total',
      'mysql.statements_update_total',
      'mysql.statements_delete_total',
      'mysql.slow_queries_total',
      'mysql.queries_long_running',
      'mysql.oldest_query_seconds',
      'mysql.statements_timed_out_total',
      'mysql.full_scans_total',
      'mysql.full_joins_total',
      'mysql.tmp_tables_total',
      'mysql.tmp_disk_tables_total',
      'mysql.sort_merge_passes_total',
    ],
  },
  {
    id: 'mysql.transactionsLocks',
    titleKey: 'mysqlMetrics.group.transactionsLocks',
    metrics: [
      'mysql.commits_total',
      'mysql.rollbacks_total',
      'mysql.transactions_open',
      'mysql.oldest_transaction_seconds',
      'mysql.history_list_length',
      'mysql.deadlocks_total',
      'mysql.row_lock_waits_total',
      'mysql.row_lock_waits_current',
      'mysql.row_lock_wait_ms_total',
      'mysql.table_locks_waited_total',
    ],
  },
  {
    id: 'mysql.rows',
    titleKey: 'mysqlMetrics.group.rows',
    metrics: [
      'mysql.rows_read_total',
      'mysql.rows_inserted_total',
      'mysql.rows_updated_total',
      'mysql.rows_deleted_total',
    ],
  },
  {
    id: 'mysql.bufferPool',
    titleKey: 'mysqlMetrics.group.bufferPool',
    metrics: [
      'mysql.buffer_pool_hit_ratio',
      'mysql.buffer_pool_size_bytes',
      'mysql.buffer_pool_data_bytes',
      'mysql.buffer_pool_usage_ratio',
      'mysql.buffer_pool_dirty_bytes',
      'mysql.buffer_pool_dirty_ratio',
      'mysql.buffer_pool_wait_free_total',
      'mysql.buffer_pool_read_requests',
    ],
  },
  {
    id: 'mysql.diskIoRedoLog',
    titleKey: 'mysqlMetrics.group.diskIoRedoLog',
    metrics: [
      'mysql.innodb_data_read_bytes_total',
      'mysql.innodb_data_written_bytes_total',
      'mysql.redo_log_written_bytes_total',
      'mysql.redo_log_size_bytes',
      'mysql.checkpoint_age_bytes',
      'mysql.checkpoint_age_ratio',
      'mysql.redo_log_waits_total',
      'mysql.binlog_written_bytes_total',
    ],
  },
  {
    id: 'mysql.network',
    titleKey: 'mysqlMetrics.group.network',
    metrics: [
      'mysql.network_received_bytes_total',
      'mysql.network_sent_bytes_total',
    ],
  },
  {
    id: 'mysql.server',
    titleKey: 'mysqlMetrics.group.server',
    metrics: [
      'mysql.uptime_seconds',
      'mysql.memory_used_bytes',
      'mysql.open_tables',
      'mysql.table_open_cache',
      'mysql.table_open_cache_usage_ratio',
      'mysql.tables_opened_total',
      'mysql.open_files',
      'mysql.open_files_limit',
      'mysql.open_files_usage_ratio',
    ],
  },
  {
    id: 'mysql.replication',
    titleKey: 'mysqlMetrics.group.replication',
    metrics: [
      'mysql.replication_lag_seconds',
      'mysql.replica_io_running',
      'mysql.replica_sql_running',
    ],
  },
]

const MYSQL_PER_DATABASE_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'mysql.perDb.storage',
    titleKey: 'mysqlMetrics.group.storage',
    metrics: [
      'mysql.database_size_bytes',
      'mysql.data_size_bytes',
      'mysql.index_size_bytes',
      'mysql.data_free_bytes',
    ],
  },
  {
    id: 'mysql.perDb.contents',
    titleKey: 'mysqlMetrics.group.contents',
    metrics: ['mysql.tables', 'mysql.rows_estimated'],
  },
]

/** Build localized instance-wide MySQL metric groups. */
export function getMysqlMetricGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return MYSQL_METRIC_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Build localized per-schema MySQL metric groups. */
export function getMysqlPerDatabaseGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return MYSQL_PER_DATABASE_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Instance-wide MySQL metrics. Per-schema metrics live in
 *  {@link MYSQL_PER_DATABASE_GROUPS} so a per-schema sum never sits
 *  unlabelled next to a true instance metric. */
export const MYSQL_METRIC_GROUPS: MetricGroup[] = getMysqlMetricGroups()

/** Metrics reported once per schema plus an instance total. */
export const MYSQL_PER_DATABASE_GROUPS: MetricGroup[] =
  getMysqlPerDatabaseGroups()

/** Every MySQL metric, instance-wide and per schema. */
export const MYSQL_METRICS: string[] = [
  ...MYSQL_METRIC_GROUPS,
  ...MYSQL_PER_DATABASE_GROUPS,
].flatMap((group) => group.metrics)

/** 1/0 flags, shown as Yes/No rather than as a number. */
export const MYSQL_FLAG_METRICS: ReadonlySet<string> = new Set([
  'mysql.replica_io_running',
  'mysql.replica_sql_running',
])

const MYSQL_METRIC_LABEL_KEYS: Record<string, TranslationKey> = {
  'mysql.connections': 'mysqlMetrics.label.connections',
  'mysql.max_connections': 'mysqlMetrics.label.maxConnections',
  'mysql.connections_used_ratio': 'mysqlMetrics.label.connectionsUsedRatio',
  'mysql.connections_active': 'mysqlMetrics.label.connectionsActive',
  'mysql.connections_idle': 'mysqlMetrics.label.connectionsIdle',
  'mysql.max_used_connections': 'mysqlMetrics.label.maxUsedConnections',
  'mysql.threads_running': 'mysqlMetrics.label.threadsRunning',
  'mysql.threads_cached': 'mysqlMetrics.label.threadsCached',
  'mysql.connections_created_total':
    'mysqlMetrics.label.connectionsCreatedTotal',
  'mysql.threads_created_total': 'mysqlMetrics.label.threadsCreatedTotal',
  'mysql.aborted_connects_total': 'mysqlMetrics.label.abortedConnectsTotal',
  'mysql.aborted_clients_total': 'mysqlMetrics.label.abortedClientsTotal',
  'mysql.access_denied_errors_total':
    'mysqlMetrics.label.accessDeniedErrorsTotal',
  'mysql.connections_refused_total':
    'mysqlMetrics.label.connectionsRefusedTotal',
  'mysql.queries_total': 'mysqlMetrics.label.queriesTotal',
  'mysql.statements_select_total': 'mysqlMetrics.label.statementsSelectTotal',
  'mysql.statements_insert_total': 'mysqlMetrics.label.statementsInsertTotal',
  'mysql.statements_update_total': 'mysqlMetrics.label.statementsUpdateTotal',
  'mysql.statements_delete_total': 'mysqlMetrics.label.statementsDeleteTotal',
  'mysql.slow_queries_total': 'mysqlMetrics.label.slowQueriesTotal',
  'mysql.queries_long_running': 'mysqlMetrics.label.queriesLongRunning',
  'mysql.oldest_query_seconds': 'mysqlMetrics.label.oldestQuerySeconds',
  'mysql.statements_timed_out_total':
    'mysqlMetrics.label.statementsTimedOutTotal',
  'mysql.full_scans_total': 'mysqlMetrics.label.fullScansTotal',
  'mysql.full_joins_total': 'mysqlMetrics.label.fullJoinsTotal',
  'mysql.tmp_tables_total': 'mysqlMetrics.label.tmpTablesTotal',
  'mysql.tmp_disk_tables_total': 'mysqlMetrics.label.tmpDiskTablesTotal',
  'mysql.sort_merge_passes_total': 'mysqlMetrics.label.sortMergePassesTotal',
  'mysql.commits_total': 'mysqlMetrics.label.commitsTotal',
  'mysql.rollbacks_total': 'mysqlMetrics.label.rollbacksTotal',
  'mysql.transactions_open': 'mysqlMetrics.label.transactionsOpen',
  'mysql.oldest_transaction_seconds':
    'mysqlMetrics.label.oldestTransactionSeconds',
  'mysql.history_list_length': 'mysqlMetrics.label.historyListLength',
  'mysql.deadlocks_total': 'mysqlMetrics.label.deadlocksTotal',
  'mysql.row_lock_waits_total': 'mysqlMetrics.label.rowLockWaitsTotal',
  'mysql.row_lock_waits_current': 'mysqlMetrics.label.rowLockWaitsCurrent',
  'mysql.row_lock_wait_ms_total': 'mysqlMetrics.label.rowLockWaitMsTotal',
  'mysql.table_locks_waited_total': 'mysqlMetrics.label.tableLocksWaitedTotal',
  'mysql.rows_read_total': 'mysqlMetrics.label.rowsReadTotal',
  'mysql.rows_inserted_total': 'mysqlMetrics.label.rowsInsertedTotal',
  'mysql.rows_updated_total': 'mysqlMetrics.label.rowsUpdatedTotal',
  'mysql.rows_deleted_total': 'mysqlMetrics.label.rowsDeletedTotal',
  'mysql.buffer_pool_hit_ratio': 'mysqlMetrics.label.bufferPoolHitRatio',
  'mysql.buffer_pool_size_bytes': 'mysqlMetrics.label.bufferPoolSizeBytes',
  'mysql.buffer_pool_data_bytes': 'mysqlMetrics.label.bufferPoolDataBytes',
  'mysql.buffer_pool_usage_ratio': 'mysqlMetrics.label.bufferPoolUsageRatio',
  'mysql.buffer_pool_dirty_bytes': 'mysqlMetrics.label.bufferPoolDirtyBytes',
  'mysql.buffer_pool_dirty_ratio': 'mysqlMetrics.label.bufferPoolDirtyRatio',
  'mysql.buffer_pool_wait_free_total':
    'mysqlMetrics.label.bufferPoolWaitFreeTotal',
  'mysql.buffer_pool_read_requests':
    'mysqlMetrics.label.bufferPoolReadRequests',
  'mysql.innodb_data_read_bytes_total':
    'mysqlMetrics.label.innodbDataReadBytesTotal',
  'mysql.innodb_data_written_bytes_total':
    'mysqlMetrics.label.innodbDataWrittenBytesTotal',
  'mysql.redo_log_written_bytes_total':
    'mysqlMetrics.label.redoLogWrittenBytesTotal',
  'mysql.redo_log_size_bytes': 'mysqlMetrics.label.redoLogSizeBytes',
  'mysql.checkpoint_age_bytes': 'mysqlMetrics.label.checkpointAgeBytes',
  'mysql.checkpoint_age_ratio': 'mysqlMetrics.label.checkpointAgeRatio',
  'mysql.redo_log_waits_total': 'mysqlMetrics.label.redoLogWaitsTotal',
  'mysql.binlog_written_bytes_total':
    'mysqlMetrics.label.binlogWrittenBytesTotal',
  'mysql.network_received_bytes_total':
    'mysqlMetrics.label.networkReceivedBytesTotal',
  'mysql.network_sent_bytes_total': 'mysqlMetrics.label.networkSentBytesTotal',
  'mysql.uptime_seconds': 'mysqlMetrics.label.uptimeSeconds',
  'mysql.memory_used_bytes': 'mysqlMetrics.label.memoryUsedBytes',
  'mysql.open_tables': 'mysqlMetrics.label.openTables',
  'mysql.table_open_cache': 'mysqlMetrics.label.tableOpenCache',
  'mysql.table_open_cache_usage_ratio':
    'mysqlMetrics.label.tableOpenCacheUsageRatio',
  'mysql.tables_opened_total': 'mysqlMetrics.label.tablesOpenedTotal',
  'mysql.open_files': 'mysqlMetrics.label.openFiles',
  'mysql.open_files_limit': 'mysqlMetrics.label.openFilesLimit',
  'mysql.open_files_usage_ratio': 'mysqlMetrics.label.openFilesUsageRatio',
  'mysql.replication_lag_seconds': 'mysqlMetrics.label.replicationLagSeconds',
  'mysql.replica_io_running': 'mysqlMetrics.label.replicaIoRunning',
  'mysql.replica_sql_running': 'mysqlMetrics.label.replicaSqlRunning',
  'mysql.database_size_bytes': 'mysqlMetrics.label.databaseSizeBytes',
  'mysql.data_size_bytes': 'mysqlMetrics.label.dataSizeBytes',
  'mysql.index_size_bytes': 'mysqlMetrics.label.indexSizeBytes',
  'mysql.data_free_bytes': 'mysqlMetrics.label.dataFreeBytes',
  'mysql.tables': 'mysqlMetrics.label.tables',
  'mysql.rows_estimated': 'mysqlMetrics.label.rowsEstimated',
}

/** Localized display label for a MySQL metric, or `undefined` if unknown. */
export function getMysqlMetricLabel(
  name: string,
  t: TranslateFn = defaultT
): string | undefined {
  const key = MYSQL_METRIC_LABEL_KEYS[name]
  return key ? t(key) : undefined
}

/** Localized display label for a MySQL metric with a readable fallback. */
export function formatMysqlMetricLabel(
  name: string,
  t: TranslateFn = defaultT
): string {
  const known = getMysqlMetricLabel(name, t)
  if (known) return known
  const bare = name.replace(/^mysql\./, '')
  return bare.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** English display names for MySQL metrics. */
export const MYSQL_METRIC_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(MYSQL_METRIC_LABEL_KEYS).map(([metric, key]) => [
    metric,
    translate('en', key),
  ])
)
