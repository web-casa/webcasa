// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn, type TranslationKey } from '@/i18n'
import type { MetricGroup } from './mariadb-metrics'

export type { MetricGroup }

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

type MetricGroupDefinition = {
  id: string
  titleKey: TranslationKey
  metrics: string[]
}

/** Metrics the WodenBase collector reports under the independent
 *  `wodenbase.*` namespace, including native `SHOW WB MEMORY` readings. */
const WODENBASE_METRIC_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'wodenbase.connections',
    titleKey: 'wodenbaseMetrics.group.connections',
    metrics: [
      'wodenbase.connections',
      'wodenbase.max_connections',
      'wodenbase.connections_used_ratio',
      'wodenbase.max_used_connections',
      'wodenbase.threads_running',
      'wodenbase.threads_cached',
      'wodenbase.connections_created_total',
      'wodenbase.aborted_connects_total',
      'wodenbase.aborted_clients_total',
      'wodenbase.access_denied_errors_total',
      'wodenbase.connections_refused_total',
    ],
  },
  {
    id: 'wodenbase.queries',
    titleKey: 'wodenbaseMetrics.group.queries',
    metrics: [
      'wodenbase.queries_total',
      'wodenbase.statements_select_total',
      'wodenbase.statements_insert_total',
      'wodenbase.statements_update_total',
      'wodenbase.statements_delete_total',
      'wodenbase.slow_queries_total',
    ],
  },
  {
    id: 'wodenbase.transactionsRows',
    titleKey: 'wodenbaseMetrics.group.transactionsRows',
    metrics: [
      'wodenbase.commits_total',
      'wodenbase.rollbacks_total',
      'wodenbase.rows_read_total',
      'wodenbase.rows_inserted_total',
      'wodenbase.rows_updated_total',
      'wodenbase.rows_deleted_total',
    ],
  },
  {
    id: 'wodenbase.memoryBufferPool',
    titleKey: 'wodenbaseMetrics.group.memoryBufferPool',
    metrics: [
      'wodenbase.controlled_memory_bytes',
      'wodenbase.controlled_memory_limit_bytes',
      'wodenbase.controlled_memory_usage_ratio',
      'wodenbase.process_rss_bytes',
      'wodenbase.query_execution_memory_bytes',
      'wodenbase.buffer_pool_hit_ratio',
      'wodenbase.buffer_pool_size_bytes',
      'wodenbase.buffer_pool_used_bytes',
      'wodenbase.buffer_pool_usage_ratio',
      'wodenbase.buffer_pool_data_bytes',
      'wodenbase.buffer_pool_index_bytes',
      'wodenbase.buffer_pool_vector_bytes',
      'wodenbase.buffer_pool_zone_map_bytes',
      'wodenbase.buffer_pool_read_requests',
    ],
  },
  {
    id: 'wodenbase.networkServer',
    titleKey: 'wodenbaseMetrics.group.networkServer',
    metrics: [
      'wodenbase.network_received_bytes_total',
      'wodenbase.network_sent_bytes_total',
      'wodenbase.uptime_seconds',
    ],
  },
]

const WODENBASE_PER_DATABASE_GROUP_DEFS: MetricGroupDefinition[] = [
  {
    id: 'wodenbase.perDb.storage',
    titleKey: 'wodenbaseMetrics.group.storage',
    metrics: [
      'wodenbase.database_size_bytes',
      'wodenbase.data_size_bytes',
      'wodenbase.index_size_bytes',
      'wodenbase.data_free_bytes',
    ],
  },
  {
    id: 'wodenbase.perDb.contents',
    titleKey: 'wodenbaseMetrics.group.contents',
    metrics: ['wodenbase.tables', 'wodenbase.rows_estimated'],
  },
]

/** Build localized instance-wide WodenBase metric groups. */
export function getWodenbaseMetricGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return WODENBASE_METRIC_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Build localized per-database WodenBase metric groups. */
export function getWodenbasePerDatabaseGroups(
  t: TranslateFn = defaultT
): MetricGroup[] {
  return WODENBASE_PER_DATABASE_GROUP_DEFS.map((group) => ({
    id: group.id,
    title: t(group.titleKey),
    metrics: group.metrics,
  }))
}

/** Instance-wide WodenBase metrics. Per-database metrics live in
 *  {@link WODENBASE_PER_DATABASE_GROUPS} so a per-database sum never sits
 *  unlabelled next to a true instance metric. */
export const WODENBASE_METRIC_GROUPS: MetricGroup[] =
  getWodenbaseMetricGroups()

/** Metrics reported once per database plus an instance total. */
export const WODENBASE_PER_DATABASE_GROUPS: MetricGroup[] =
  getWodenbasePerDatabaseGroups()

/** Every WodenBase metric, instance-wide and per database. */
export const WODENBASE_METRICS: string[] = [
  ...WODENBASE_METRIC_GROUPS,
  ...WODENBASE_PER_DATABASE_GROUPS,
].flatMap((group) => group.metrics)

const WODENBASE_METRIC_LABEL_KEYS: Record<string, TranslationKey> = {
  // Connections
  'wodenbase.connections': 'wodenbaseMetrics.label.connections',
  'wodenbase.max_connections': 'wodenbaseMetrics.label.maxConnections',
  'wodenbase.connections_used_ratio':
    'wodenbaseMetrics.label.connectionsUsedRatio',
  'wodenbase.max_used_connections': 'wodenbaseMetrics.label.maxUsedConnections',
  'wodenbase.threads_running': 'wodenbaseMetrics.label.threadsRunning',
  'wodenbase.threads_cached': 'wodenbaseMetrics.label.threadsCached',
  'wodenbase.connections_created_total':
    'wodenbaseMetrics.label.connectionsCreatedTotal',
  'wodenbase.aborted_connects_total':
    'wodenbaseMetrics.label.abortedConnectsTotal',
  'wodenbase.aborted_clients_total':
    'wodenbaseMetrics.label.abortedClientsTotal',
  'wodenbase.access_denied_errors_total':
    'wodenbaseMetrics.label.accessDeniedErrorsTotal',
  'wodenbase.connections_refused_total':
    'wodenbaseMetrics.label.connectionsRefusedTotal',
  // Queries & Throughput
  'wodenbase.queries_total': 'wodenbaseMetrics.label.queriesTotal',
  'wodenbase.statements_select_total':
    'wodenbaseMetrics.label.statementsSelectTotal',
  'wodenbase.statements_insert_total':
    'wodenbaseMetrics.label.statementsInsertTotal',
  'wodenbase.statements_update_total':
    'wodenbaseMetrics.label.statementsUpdateTotal',
  'wodenbase.statements_delete_total':
    'wodenbaseMetrics.label.statementsDeleteTotal',
  'wodenbase.slow_queries_total': 'wodenbaseMetrics.label.slowQueriesTotal',
  // Transactions & Rows
  'wodenbase.commits_total': 'wodenbaseMetrics.label.commitsTotal',
  'wodenbase.rollbacks_total': 'wodenbaseMetrics.label.rollbacksTotal',
  'wodenbase.rows_read_total': 'wodenbaseMetrics.label.rowsReadTotal',
  'wodenbase.rows_inserted_total': 'wodenbaseMetrics.label.rowsInsertedTotal',
  'wodenbase.rows_updated_total': 'wodenbaseMetrics.label.rowsUpdatedTotal',
  'wodenbase.rows_deleted_total': 'wodenbaseMetrics.label.rowsDeletedTotal',
  // Memory & Buffer Pool
  'wodenbase.controlled_memory_bytes':
    'wodenbaseMetrics.label.controlledMemoryBytes',
  'wodenbase.controlled_memory_limit_bytes':
    'wodenbaseMetrics.label.controlledMemoryLimitBytes',
  'wodenbase.controlled_memory_usage_ratio':
    'wodenbaseMetrics.label.controlledMemoryUsageRatio',
  'wodenbase.process_rss_bytes': 'wodenbaseMetrics.label.processRssBytes',
  'wodenbase.query_execution_memory_bytes':
    'wodenbaseMetrics.label.queryExecutionMemoryBytes',
  'wodenbase.buffer_pool_hit_ratio': 'wodenbaseMetrics.label.bufferPoolHitRatio',
  'wodenbase.buffer_pool_size_bytes':
    'wodenbaseMetrics.label.bufferPoolSizeBytes',
  'wodenbase.buffer_pool_used_bytes':
    'wodenbaseMetrics.label.bufferPoolUsedBytes',
  'wodenbase.buffer_pool_usage_ratio':
    'wodenbaseMetrics.label.bufferPoolUsageRatio',
  'wodenbase.buffer_pool_data_bytes':
    'wodenbaseMetrics.label.bufferPoolDataBytes',
  'wodenbase.buffer_pool_index_bytes':
    'wodenbaseMetrics.label.bufferPoolIndexBytes',
  'wodenbase.buffer_pool_vector_bytes':
    'wodenbaseMetrics.label.bufferPoolVectorBytes',
  'wodenbase.buffer_pool_zone_map_bytes':
    'wodenbaseMetrics.label.bufferPoolZoneMapBytes',
  'wodenbase.buffer_pool_read_requests':
    'wodenbaseMetrics.label.bufferPoolReadRequests',
  // Network & Server
  'wodenbase.network_received_bytes_total':
    'wodenbaseMetrics.label.networkReceivedBytesTotal',
  'wodenbase.network_sent_bytes_total':
    'wodenbaseMetrics.label.networkSentBytesTotal',
  'wodenbase.uptime_seconds': 'wodenbaseMetrics.label.uptimeSeconds',
  // Per-database
  'wodenbase.database_size_bytes': 'wodenbaseMetrics.label.databaseSizeBytes',
  'wodenbase.data_size_bytes': 'wodenbaseMetrics.label.dataSizeBytes',
  'wodenbase.index_size_bytes': 'wodenbaseMetrics.label.indexSizeBytes',
  'wodenbase.data_free_bytes': 'wodenbaseMetrics.label.dataFreeBytes',
  'wodenbase.tables': 'wodenbaseMetrics.label.tables',
  'wodenbase.rows_estimated': 'wodenbaseMetrics.label.rowsEstimated',
}

/** Localized display label for a WodenBase metric, or `undefined` if unknown. */
export function getWodenbaseMetricLabel(
  name: string,
  t: TranslateFn = defaultT
): string | undefined {
  const key = WODENBASE_METRIC_LABEL_KEYS[name]
  return key ? t(key) : undefined
}

/** Localized display label for a WodenBase metric with a readable fallback. */
export function formatWodenbaseMetricLabel(
  name: string,
  t: TranslateFn = defaultT
): string {
  const known = getWodenbaseMetricLabel(name, t)
  if (known) return known
  const bare = name.replace(/^wodenbase\./, '')
  return bare.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** English display names for WodenBase metrics. */
export const WODENBASE_METRIC_LABELS: Record<string, string> =
  Object.fromEntries(
    Object.entries(WODENBASE_METRIC_LABEL_KEYS).map(([metric, key]) => [
      metric,
      translate('en', key),
    ])
  )
