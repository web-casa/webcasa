// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * ServiceMonitoring — full-page metrics dashboard for a single external service.
 *
 * Route: /storage/:id/monitoring
 *
 * Sections (per engine):
 *   - Hero stat row: key headline numbers
 *   - Categorised metric grids (connections, performance, activity, storage, …)
 *   - Multi-chart panel: click any metric card to inspect its time-series
 *   - Alert rules section
 */

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_LABEL_STYLE,
  createChartTickFormatter,
  createChartTooltipLabelFormatter,
} from '@/lib/chart-tooltip'
import { yAxisTickProps } from '@/lib/chart-axis-ticks'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getServiceOptions,
  externalServiceMetricsStatusOptions,
  externalServiceMetricsByDatabaseOptions,
  externalServiceMetricsGetLatestOptions,
  externalServiceMetricsGetRangeOptions,
  externalServiceMetricsGetAlertRulesOptions,
  externalServiceMetricsGetAlertRulesQueryKey,
  externalServiceMetricsCreateAlertRuleMutation,
  externalServiceMetricsDeleteAlertRuleMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ServiceAlertRuleResponse } from '@/api/client/types.gen'
import { Activity, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PageHeader } from '@/components/layout/PageContainer'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { toast } from 'sonner'
import { getErrorMessage } from '@/utils/errorHandling'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { formatBytes } from '@/lib/utils'
import {
  getServiceAlertComparatorOptions,
  type ServiceAlertComparator,
} from '@/lib/service-alert-comparator'
import { telemetryFreshnessSummary } from '@/lib/telemetry-freshness'
import {
  CONTAINER_CPU_METRIC,
  CONTAINER_CPU_UTILIZATION_METRIC,
  alertableMetrics,
  containerCpuAxisWidth,
  containerCpuChartMetric,
  containerCpuHistoryMetric,
  containerCpuMetricLabel,
  containerCpuTileHint,
  containerCpuTileLabel,
  containerCpuTileText,
  formatContainerCpuMetric,
  withCpuHistory,
} from '@/lib/container-cpu'
import {
  PG_CACHE_HIT_RATIO_METRIC,
  formatPgCacheHitRatio,
  metricTileValue,
  pgCacheHitRatioDescription,
  pgCacheHitRatioLabel,
  pgCacheHitRatioScopedLabel,
  type PgCacheHitScope,
} from '@/lib/pg-cache-hit'
import {
  serviceMetricsEngine,
  type ServiceMetricsEngine,
} from '@/lib/service-metrics-engine'
import {
  MARIADB_FLAG_METRICS,
  MARIADB_METRIC_GROUPS,
  MARIADB_PER_DATABASE_GROUPS,
  formatFlagValue,
  getMariadbMetricGroups,
  getMariadbMetricLabel,
  getMariadbPerDatabaseGroups,
  type MetricGroup,
} from '@/lib/mariadb-metrics'
import {
  MYSQL_FLAG_METRICS,
  MYSQL_METRIC_GROUPS,
  MYSQL_PER_DATABASE_GROUPS,
  getMysqlMetricGroups,
  getMysqlMetricLabel,
  getMysqlPerDatabaseGroups,
} from '@/lib/mysql-metrics'
import {
  WODENBASE_METRIC_GROUPS,
  WODENBASE_PER_DATABASE_GROUPS,
  getWodenbaseMetricGroups,
  getWodenbaseMetricLabel,
  getWodenbasePerDatabaseGroups,
} from '@/lib/wodenbase-metrics'

// ---------------------------------------------------------------------------
// View-model types (derived from the generated SDK responses)
// ---------------------------------------------------------------------------

/** A single metric reading — normalised from the `{ name: value }` map the
 *  `metrics/latest` endpoint returns. */
type MetricLatest = { name: string; value: number }

/** Alert-rule form-state union for `severity`. The API accepts it as a plain
 *  string; this constrains the UI select to the supported values.
 *  `comparator` has its own type — see `@/lib/service-alert-comparator`. */
type Severity = 'warning' | 'critical'

/** Extract a comparable message from whatever the SDK throws on a failed
 *  request. `@hey-api/client-fetch` throws the parsed RFC 7807 Problem body
 *  ({ detail, title, status }). */
function metricsErrorText(err: unknown): string {
  if (err == null) return ''
  if (typeof err === 'string') return err
  if (err instanceof Error) return err.message
  const problem = err as { detail?: string; title?: string; status?: number }
  return problem.detail ?? problem.title ?? `HTTP ${problem.status ?? ''}`
}

/** Whether an error means metrics are permanently unavailable for this service
 *  (disabled / not found / store offline) and polling should stop. */
function isMonitoringUnavailable(err: unknown): boolean {
  const msg = metricsErrorText(err).toLowerCase()
  return (
    msg.includes('not enabled') ||
    msg.includes('not found') ||
    msg.includes('unavailable') ||
    msg.includes('http 404') ||
    msg.includes('http 503')
  )
}

// ---------------------------------------------------------------------------
// Metric metadata per engine
// ---------------------------------------------------------------------------

type EngineKind = ServiceMetricsEngine

type MetricGroupDef = {
  id: string
  titleKey: TranslationKey
  metrics: string[]
}

// NOTE (Postgres scope): metrics split into two buckets.
//   * GLOBAL (here, in ENGINE_GROUP_DEFS): instance-wide stats that have no
//     per-database breakdown — connection/lock state (`pg_stat_activity` is
//     cluster-wide), table-level tuple/scan stats (aggregated across all user
//     tables), and WAL/replication (single cluster-wide stream).
//   * PER-DATABASE (PG_PER_DATABASE_GROUP_DEFS): emitted once per `datname`
//     plus an instance aggregate. Shown in the dedicated "Databases" section
//     with a database selector, NOT in these top tiles, so a per-db sum never
//     sits unlabelled next to a true global metric.
const ENGINE_GROUP_DEFS: Partial<Record<EngineKind, MetricGroupDef[]>> = {
  postgres: [
    {
      id: 'postgres.connections',
      titleKey: 'serviceMonitoring.group.connections',
      metrics: [
        'pg.connections',
        'pg.connections_active',
        'pg.connections_idle',
        'pg.connections_idle_in_transaction',
        'pg.connections_other',
        'pg.queries_long_running',
        'pg.queries_blocked',
        'pg.locks_waiting',
      ],
    },
    {
      id: 'postgres.tables',
      titleKey: 'serviceMonitoring.group.tables',
      metrics: [
        'pg.tuples_live',
        'pg.tuples_dead',
        'pg.dead_tuple_ratio',
        'pg.seq_scans_total',
        'pg.idx_scans_total',
      ],
    },
    {
      id: 'postgres.wal',
      titleKey: 'serviceMonitoring.group.wal',
      metrics: [
        'pg.wal_bytes_total',
        'pg.wal_records_total',
        'pg.wal_fpi_total',
        'pg.wal_buffers_full_total',
        'pg.checkpoints_timed_total',
        'pg.checkpoints_req_total',
        'pg.checkpoint_rate',
      ],
    },
    {
      id: 'postgres.replication',
      titleKey: 'serviceMonitoring.group.replication',
      metrics: [
        'pg.replication_write_lag_seconds',
        'pg.replication_replay_lag_seconds',
      ],
    },
  ],
  redis: [
    {
      id: 'redis.clients',
      titleKey: 'serviceMonitoring.group.clients',
      metrics: ['redis.connected_clients', 'redis.blocked_clients'],
    },
    {
      id: 'redis.memory',
      titleKey: 'serviceMonitoring.group.memory',
      metrics: [
        'redis.memory_used_bytes',
        'redis.memory_peak_bytes',
        'redis.memory_fragmentation_ratio',
      ],
    },
    {
      id: 'redis.cache',
      titleKey: 'serviceMonitoring.group.cache',
      metrics: [
        'redis.keyspace_hit_ratio',
        'redis.keyspace_hits_total',
        'redis.keyspace_misses_total',
        'redis.evicted_keys_total',
        'redis.expired_keys_total',
      ],
    },
    {
      id: 'redis.operations',
      titleKey: 'serviceMonitoring.group.operations',
      metrics: [
        'redis.ops_per_second',
        'redis.commands_processed_total',
        'redis.connections_received_total',
      ],
    },
    {
      id: 'redis.network',
      titleKey: 'serviceMonitoring.group.network',
      metrics: ['redis.net_input_bytes_total', 'redis.net_output_bytes_total'],
    },
    {
      id: 'redis.persistence',
      titleKey: 'serviceMonitoring.group.persistence',
      metrics: ['redis.rdb_last_save_duration_ms'],
    },
    {
      id: 'redis.replication',
      titleKey: 'serviceMonitoring.group.replication',
      metrics: ['redis.replication_offset_lag'],
    },
  ],
  valkey: [
    {
      id: 'valkey.clients',
      titleKey: 'serviceMonitoring.group.clients',
      metrics: ['redis.connected_clients', 'redis.blocked_clients'],
    },
    {
      id: 'valkey.memory',
      titleKey: 'serviceMonitoring.group.memory',
      metrics: [
        'redis.memory_used_bytes',
        'redis.memory_peak_bytes',
        'redis.memory_fragmentation_ratio',
      ],
    },
    {
      id: 'valkey.cache',
      titleKey: 'serviceMonitoring.group.cache',
      metrics: [
        'redis.keyspace_hit_ratio',
        'redis.keyspace_hits_total',
        'redis.keyspace_misses_total',
        'redis.evicted_keys_total',
        'redis.expired_keys_total',
      ],
    },
    {
      id: 'valkey.operations',
      titleKey: 'serviceMonitoring.group.operations',
      metrics: [
        'redis.ops_per_second',
        'redis.commands_processed_total',
        'redis.connections_received_total',
      ],
    },
    {
      id: 'valkey.network',
      titleKey: 'serviceMonitoring.group.network',
      metrics: ['redis.net_input_bytes_total', 'redis.net_output_bytes_total'],
    },
    {
      id: 'valkey.persistence',
      titleKey: 'serviceMonitoring.group.persistence',
      metrics: ['redis.rdb_last_save_duration_ms'],
    },
    {
      id: 'valkey.replication',
      titleKey: 'serviceMonitoring.group.replication',
      metrics: ['redis.replication_offset_lag'],
    },
  ],
  mongodb: [
    {
      id: 'mongodb.connections',
      titleKey: 'serviceMonitoring.group.connections',
      metrics: ['mongo.connections_current', 'mongo.connections_available'],
    },
    {
      id: 'mongodb.operations',
      titleKey: 'serviceMonitoring.group.operations',
      metrics: [
        'mongo.op_insert_total',
        'mongo.op_query_total',
        'mongo.op_update_total',
        'mongo.op_delete_total',
        'mongo.op_getmore_total',
        'mongo.op_command_total',
      ],
    },
    {
      id: 'mongodb.network',
      titleKey: 'serviceMonitoring.group.network',
      metrics: [
        'mongo.network_bytes_in_total',
        'mongo.network_bytes_out_total',
        'mongo.network_requests_total',
      ],
    },
    {
      id: 'mongodb.lockQueue',
      titleKey: 'serviceMonitoring.group.lockQueue',
      metrics: [
        'mongo.active_reads',
        'mongo.active_writes',
        'mongo.queued_reads',
        'mongo.queued_writes',
      ],
    },
    {
      id: 'mongodb.documents',
      titleKey: 'serviceMonitoring.group.documents',
      metrics: [
        'mongo.document_inserted_total',
        'mongo.document_returned_total',
        'mongo.document_updated_total',
        'mongo.document_deleted_total',
        'mongo.cursor_open_total',
        'mongo.cursor_timed_out_total',
      ],
    },
    {
      id: 'mongodb.cache',
      titleKey: 'serviceMonitoring.group.cache',
      metrics: [
        'mongo.wiredtiger_cache_ratio',
        'mongo.wiredtiger_cache_dirty_ratio',
        'mongo.wiredtiger_cache_bytes_used',
        'mongo.wiredtiger_cache_bytes_max',
        'mongo.wiredtiger_evicted_pages_total',
      ],
    },
    {
      id: 'mongodb.replication',
      titleKey: 'serviceMonitoring.group.replication',
      metrics: ['mongo.replication_buffer_ratio'],
    },
  ],
  s3: [
    {
      id: 's3.storage',
      titleKey: 'serviceMonitoring.group.storage',
      metrics: [
        's3.bucket_count',
        's3.object_count',
        's3.total_size_bytes',
        's3.capacity_usable_total_bytes',
        's3.capacity_usable_free_bytes',
      ],
    },
    {
      id: 's3.cluster',
      titleKey: 'serviceMonitoring.group.cluster',
      metrics: ['s3.nodes_online', 's3.nodes_offline'],
    },
  ],
  rustfs: [
    {
      id: 'rustfs.storage',
      titleKey: 'serviceMonitoring.group.storage',
      metrics: [
        'rustfs_cluster_buckets_total',
        'rustfs_cluster_objects_total',
        'rustfs_cluster_capacity_usable_total_bytes',
        'rustfs_cluster_capacity_used_bytes',
        'rustfs_cluster_capacity_free_bytes',
        'rustfs_cluster_capacity_raw_total_bytes',
        'rustfs_node_disk_total_bytes',
        'rustfs_node_disk_used_bytes',
        'rustfs_node_disk_free_bytes',
        's3.bucket_count',
      ],
    },
    {
      id: 'rustfs.operations',
      titleKey: 'serviceMonitoring.group.operations',
      metrics: [
        'rustfs_s3_operations_total',
        'rustfs.api.requests.total',
        'rustfs.request.body.bytes_total',
      ],
    },
    {
      id: 'rustfs.process',
      titleKey: 'serviceMonitoring.group.process',
      metrics: [
        'rustfs_process_cpu_percent',
        'rustfs_process_memory_bytes',
        'rustfs_process_uptime_seconds',
        'rustfs_system_process_cpu_usage',
        'rustfs_system_process_resident_memory_bytes',
      ],
    },
  ],
  // Only the engine-agnostic Resources group exists for these.
  unsupported: [],
}

// Container resource metrics — CPU/memory of the docker container(s) backing
// the service, sampled every ~30s by the health monitor. Engine-agnostic, so
// this group is shown for every engine (prepended in MonitoringDashboard).
const RESOURCES_GROUP_DEF: MetricGroupDef = {
  id: 'container.resources',
  titleKey: 'serviceMonitoring.group.resources',
  metrics: [
    CONTAINER_CPU_METRIC,
    CONTAINER_CPU_UTILIZATION_METRIC,
    'container.memory_used_bytes',
    'container.memory_percent',
  ],
}

// Per-database Postgres metric groups, shown in the dedicated "Databases"
// section with a database selector. Each metric is emitted once per `datname`
// plus an instance-wide aggregate (selector value "All databases"). Order /
// titles mirror the old Performance + Throughput tile groups.
const PG_PER_DATABASE_GROUP_DEFS: MetricGroupDef[] = [
  {
    id: 'postgres.perDb.storage',
    titleKey: 'serviceMonitoring.group.storage',
    metrics: ['pg.database_size_bytes'],
  },
  {
    id: 'postgres.perDb.performance',
    titleKey: 'serviceMonitoring.group.performance',
    metrics: [
      'pg.cache_hit_ratio',
      'pg.tuple_fetch_ratio',
      'pg.commits_total',
      'pg.rollbacks_total',
      'pg.deadlocks_total',
      'pg.temp_files_total',
      'pg.temp_bytes_total',
    ],
  },
  {
    id: 'postgres.perDb.writeActivity',
    titleKey: 'serviceMonitoring.group.writeActivity',
    metrics: [
      'pg.tuples_inserted_total',
      'pg.tuples_updated_total',
      'pg.tuples_deleted_total',
    ],
  },
]

function materializeGroups(
  defs: MetricGroupDef[],
  t: TranslateFn
): MetricGroup[] {
  return defs.map((def) => ({
    id: def.id,
    title: t(def.titleKey),
    metrics: def.metrics,
  }))
}

function getResourcesGroup(t: TranslateFn): MetricGroup {
  return {
    id: RESOURCES_GROUP_DEF.id,
    title: t(RESOURCES_GROUP_DEF.titleKey),
    metrics: RESOURCES_GROUP_DEF.metrics,
  }
}

function getEngineGroups(engine: EngineKind, t: TranslateFn): MetricGroup[] {
  if (engine === 'mariadb') return getMariadbMetricGroups(t)
  if (engine === 'mysql') return getMysqlMetricGroups(t)
  if (engine === 'wodenbase') return getWodenbaseMetricGroups(t)
  return materializeGroups(ENGINE_GROUP_DEFS[engine] ?? [], t)
}

function getPerDatabaseGroups(
  engine: EngineKind,
  t: TranslateFn
): MetricGroup[] | undefined {
  if (engine === 'postgres')
    return materializeGroups(PG_PER_DATABASE_GROUP_DEFS, t)
  if (engine === 'mariadb') return getMariadbPerDatabaseGroups(t)
  if (engine === 'mysql') return getMysqlPerDatabaseGroups(t)
  if (engine === 'wodenbase') return getWodenbasePerDatabaseGroups(t)
  return undefined
}

// All known metrics for alert rule creation: the global metrics
// and, where the engine has them, the per-database metrics so
// alert rules can target either scope.
const ENGINE_METRICS: Record<EngineKind, string[]> = {
  postgres: [
    ...(ENGINE_GROUP_DEFS.postgres ?? []).flatMap((g) => g.metrics),
    ...PG_PER_DATABASE_GROUP_DEFS.flatMap((g) => g.metrics),
  ],
  redis: (ENGINE_GROUP_DEFS.redis ?? []).flatMap((g) => g.metrics),
  valkey: (ENGINE_GROUP_DEFS.valkey ?? []).flatMap((g) => g.metrics),
  mongodb: (ENGINE_GROUP_DEFS.mongodb ?? []).flatMap((g) => g.metrics),
  mariadb: [
    ...MARIADB_METRIC_GROUPS.flatMap((g) => g.metrics),
    ...MARIADB_PER_DATABASE_GROUPS.flatMap((g) => g.metrics),
  ],
  mysql: [
    ...MYSQL_METRIC_GROUPS.flatMap((g) => g.metrics),
    ...MYSQL_PER_DATABASE_GROUPS.flatMap((g) => g.metrics),
  ],
  wodenbase: [
    ...WODENBASE_METRIC_GROUPS.flatMap((g) => g.metrics),
    ...WODENBASE_PER_DATABASE_GROUPS.flatMap((g) => g.metrics),
  ],
  s3: (ENGINE_GROUP_DEFS.s3 ?? []).flatMap((g) => g.metrics),
  rustfs: (ENGINE_GROUP_DEFS.rustfs ?? []).flatMap((g) => g.metrics),
  unsupported: [],
}

const ALL_METRICS: Record<EngineKind, string[]> = Object.fromEntries(
  Object.entries(ENGINE_METRICS).map(([engine, metrics]) => [
    engine,
    [...RESOURCES_GROUP_DEF.metrics, ...metrics],
  ])
) as Record<EngineKind, string[]>

// Headline metrics shown in the hero row
const HERO_METRICS: Record<EngineKind, string[]> = {
  postgres: [
    'pg.connections',
    'pg.cache_hit_ratio',
    'pg.deadlocks_total',
    'pg.database_size_bytes',
  ],
  redis: [
    'redis.connected_clients',
    'redis.memory_used_bytes',
    'redis.keyspace_hit_ratio',
    'redis.evicted_keys_total',
  ],
  valkey: [
    'redis.connected_clients',
    'redis.memory_used_bytes',
    'redis.keyspace_hit_ratio',
    'redis.evicted_keys_total',
  ],
  mongodb: [
    'mongo.connections_current',
    'mongo.wiredtiger_cache_ratio',
    'mongo.op_query_total',
    'mongo.replication_buffer_ratio',
  ],
  mariadb: [
    'mariadb.connections',
    'mariadb.queries_total',
    'mariadb.buffer_pool_hit_ratio',
    'mariadb.database_size_bytes',
  ],
  mysql: [
    'mysql.connections',
    'mysql.queries_total',
    'mysql.buffer_pool_hit_ratio',
    'mysql.database_size_bytes',
  ],
  wodenbase: [
    'wodenbase.connections',
    'wodenbase.queries_total',
    'wodenbase.buffer_pool_hit_ratio',
    'wodenbase.controlled_memory_bytes',
  ],
  s3: [
    's3.bucket_count',
    's3.total_size_bytes',
    's3.capacity_usable_total_bytes',
    's3.object_count',
  ],
  rustfs: [
    'rustfs_cluster_buckets_total',
    'rustfs_cluster_capacity_used_bytes',
    'rustfs_cluster_capacity_free_bytes',
    'rustfs_s3_operations_total',
  ],
  unsupported: [
    CONTAINER_CPU_METRIC,
    CONTAINER_CPU_UTILIZATION_METRIC,
    'container.memory_used_bytes',
    'container.memory_percent',
  ],
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function formatMetricValue(
  name: string,
  value: number,
  t: TranslateFn
): string {
  if (name === PG_CACHE_HIT_RATIO_METRIC) return formatPgCacheHitRatio(value)
  const cpu = formatContainerCpuMetric(name, value, t)
  if (cpu !== null) return cpu
  if (MARIADB_FLAG_METRICS.has(name) || MYSQL_FLAG_METRICS.has(name)) {
    const flag = formatFlagValue(value, t)
    if (flag !== null) return flag
  }
  if (name.endsWith('_bytes') || name.endsWith('_bytes_total'))
    return formatBytes(value)
  if (name.endsWith('_ratio')) return `${(value * 100).toFixed(1)}%`
  if (name.endsWith('_percent') || name.endsWith('_usage'))
    return `${value.toFixed(1)}%`
  if (name.endsWith('_seconds') || name.endsWith('_sec'))
    return `${value.toFixed(2)}s`
  if (name.endsWith('_ms')) return `${value.toFixed(0)}ms`
  // Counters and totals are event counts — always display as integers
  if (
    name.endsWith('_total') ||
    name.endsWith('.total') ||
    name.endsWith('_count') ||
    name.endsWith('.count')
  )
    return Math.round(value).toString()
  if (Number.isInteger(value)) return value.toString()
  return value.toFixed(2)
}

const METRIC_LABEL_KEYS: Record<string, TranslationKey> = {
  // Container memory
  'container.memory_used_bytes':
    'serviceMonitoring.metric.container.memoryUsedBytes',
  'container.memory_percent':
    'serviceMonitoring.metric.container.memoryPercent',
  // Postgres
  'pg.connections': 'serviceMonitoring.metric.pg.connections',
  'pg.connections_active': 'serviceMonitoring.metric.pg.connectionsActive',
  'pg.connections_idle': 'serviceMonitoring.metric.pg.connectionsIdle',
  'pg.connections_idle_in_transaction':
    'serviceMonitoring.metric.pg.connectionsIdleInTransaction',
  'pg.connections_other': 'serviceMonitoring.metric.pg.connectionsOther',
  'pg.queries_long_running': 'serviceMonitoring.metric.pg.queriesLongRunning',
  'pg.queries_blocked': 'serviceMonitoring.metric.pg.queriesBlocked',
  'pg.locks_waiting': 'serviceMonitoring.metric.pg.locksWaiting',
  'pg.tuples_live': 'serviceMonitoring.metric.pg.tuplesLive',
  'pg.tuples_dead': 'serviceMonitoring.metric.pg.tuplesDead',
  'pg.dead_tuple_ratio': 'serviceMonitoring.metric.pg.deadTupleRatio',
  'pg.seq_scans_total': 'serviceMonitoring.metric.pg.seqScansTotal',
  'pg.idx_scans_total': 'serviceMonitoring.metric.pg.idxScansTotal',
  'pg.wal_bytes_total': 'serviceMonitoring.metric.pg.walBytesTotal',
  'pg.wal_records_total': 'serviceMonitoring.metric.pg.walRecordsTotal',
  'pg.wal_fpi_total': 'serviceMonitoring.metric.pg.walFpiTotal',
  'pg.wal_buffers_full_total':
    'serviceMonitoring.metric.pg.walBuffersFullTotal',
  'pg.checkpoints_timed_total':
    'serviceMonitoring.metric.pg.checkpointsTimedTotal',
  'pg.checkpoints_req_total': 'serviceMonitoring.metric.pg.checkpointsReqTotal',
  'pg.checkpoint_rate': 'serviceMonitoring.metric.pg.checkpointRate',
  'pg.replication_write_lag_seconds':
    'serviceMonitoring.metric.pg.replicationWriteLagSeconds',
  'pg.replication_replay_lag_seconds':
    'serviceMonitoring.metric.pg.replicationReplayLagSeconds',
  'pg.database_size_bytes': 'serviceMonitoring.metric.pg.databaseSizeBytes',
  'pg.tuple_fetch_ratio': 'serviceMonitoring.metric.pg.tupleFetchRatio',
  'pg.commits_total': 'serviceMonitoring.metric.pg.commitsTotal',
  'pg.rollbacks_total': 'serviceMonitoring.metric.pg.rollbacksTotal',
  'pg.deadlocks_total': 'serviceMonitoring.metric.pg.deadlocksTotal',
  'pg.temp_files_total': 'serviceMonitoring.metric.pg.tempFilesTotal',
  'pg.temp_bytes_total': 'serviceMonitoring.metric.pg.tempBytesTotal',
  'pg.tuples_inserted_total': 'serviceMonitoring.metric.pg.tuplesInsertedTotal',
  'pg.tuples_updated_total': 'serviceMonitoring.metric.pg.tuplesUpdatedTotal',
  'pg.tuples_deleted_total': 'serviceMonitoring.metric.pg.tuplesDeletedTotal',
  // Redis
  'redis.connected_clients': 'serviceMonitoring.metric.redis.connectedClients',
  'redis.blocked_clients': 'serviceMonitoring.metric.redis.blockedClients',
  'redis.memory_used_bytes': 'serviceMonitoring.metric.redis.memoryUsedBytes',
  'redis.memory_peak_bytes': 'serviceMonitoring.metric.redis.memoryPeakBytes',
  'redis.memory_fragmentation_ratio':
    'serviceMonitoring.metric.redis.memoryFragmentationRatio',
  'redis.keyspace_hit_ratio': 'serviceMonitoring.metric.redis.keyspaceHitRatio',
  'redis.keyspace_hits_total':
    'serviceMonitoring.metric.redis.keyspaceHitsTotal',
  'redis.keyspace_misses_total':
    'serviceMonitoring.metric.redis.keyspaceMissesTotal',
  'redis.evicted_keys_total': 'serviceMonitoring.metric.redis.evictedKeysTotal',
  'redis.expired_keys_total': 'serviceMonitoring.metric.redis.expiredKeysTotal',
  'redis.ops_per_second': 'serviceMonitoring.metric.redis.opsPerSecond',
  'redis.commands_processed_total':
    'serviceMonitoring.metric.redis.commandsProcessedTotal',
  'redis.connections_received_total':
    'serviceMonitoring.metric.redis.connectionsReceivedTotal',
  'redis.net_input_bytes_total':
    'serviceMonitoring.metric.redis.netInputBytesTotal',
  'redis.net_output_bytes_total':
    'serviceMonitoring.metric.redis.netOutputBytesTotal',
  'redis.rdb_last_save_duration_ms':
    'serviceMonitoring.metric.redis.rdbLastSaveDurationMs',
  'redis.replication_offset_lag':
    'serviceMonitoring.metric.redis.replicationOffsetLag',
  // MongoDB
  'mongo.connections_current':
    'serviceMonitoring.metric.mongo.connectionsCurrent',
  'mongo.connections_available':
    'serviceMonitoring.metric.mongo.connectionsAvailable',
  'mongo.connections_total_created':
    'serviceMonitoring.metric.mongo.connectionsTotalCreated',
  'mongo.op_insert_total': 'serviceMonitoring.metric.mongo.opInsertTotal',
  'mongo.op_query_total': 'serviceMonitoring.metric.mongo.opQueryTotal',
  'mongo.op_update_total': 'serviceMonitoring.metric.mongo.opUpdateTotal',
  'mongo.op_delete_total': 'serviceMonitoring.metric.mongo.opDeleteTotal',
  'mongo.op_getmore_total': 'serviceMonitoring.metric.mongo.opGetmoreTotal',
  'mongo.op_command_total': 'serviceMonitoring.metric.mongo.opCommandTotal',
  'mongo.network_bytes_in_total':
    'serviceMonitoring.metric.mongo.networkBytesInTotal',
  'mongo.network_bytes_out_total':
    'serviceMonitoring.metric.mongo.networkBytesOutTotal',
  'mongo.network_requests_total':
    'serviceMonitoring.metric.mongo.networkRequestsTotal',
  'mongo.active_reads': 'serviceMonitoring.metric.mongo.activeReads',
  'mongo.active_writes': 'serviceMonitoring.metric.mongo.activeWrites',
  'mongo.queued_reads': 'serviceMonitoring.metric.mongo.queuedReads',
  'mongo.queued_writes': 'serviceMonitoring.metric.mongo.queuedWrites',
  'mongo.document_inserted_total':
    'serviceMonitoring.metric.mongo.documentInsertedTotal',
  'mongo.document_returned_total':
    'serviceMonitoring.metric.mongo.documentReturnedTotal',
  'mongo.document_updated_total':
    'serviceMonitoring.metric.mongo.documentUpdatedTotal',
  'mongo.document_deleted_total':
    'serviceMonitoring.metric.mongo.documentDeletedTotal',
  'mongo.cursor_open_total': 'serviceMonitoring.metric.mongo.cursorOpenTotal',
  'mongo.cursor_timed_out_total':
    'serviceMonitoring.metric.mongo.cursorTimedOutTotal',
  'mongo.wiredtiger_cache_ratio':
    'serviceMonitoring.metric.mongo.wiredtigerCacheRatio',
  'mongo.wiredtiger_cache_dirty_ratio':
    'serviceMonitoring.metric.mongo.wiredtigerCacheDirtyRatio',
  'mongo.wiredtiger_cache_bytes_used':
    'serviceMonitoring.metric.mongo.wiredtigerCacheBytesUsed',
  'mongo.wiredtiger_cache_bytes_max':
    'serviceMonitoring.metric.mongo.wiredtigerCacheBytesMax',
  'mongo.wiredtiger_evicted_pages_total':
    'serviceMonitoring.metric.mongo.wiredtigerEvictedPagesTotal',
  'mongo.replication_buffer_ratio':
    'serviceMonitoring.metric.mongo.replicationBufferRatio',
  // S3
  's3.bucket_count': 'serviceMonitoring.metric.s3.bucketCount',
  's3.object_count': 'serviceMonitoring.metric.s3.objectCount',
  's3.total_size_bytes': 'serviceMonitoring.metric.s3.totalSizeBytes',
  's3.capacity_usable_total_bytes':
    'serviceMonitoring.metric.s3.capacityUsableTotalBytes',
  's3.capacity_usable_free_bytes':
    'serviceMonitoring.metric.s3.capacityUsableFreeBytes',
  's3.nodes_online': 'serviceMonitoring.metric.s3.nodesOnline',
  's3.nodes_offline': 'serviceMonitoring.metric.s3.nodesOffline',
  // RustFS
  rustfs_cluster_buckets_total:
    'serviceMonitoring.metric.rustfs.clusterBucketsTotal',
  rustfs_cluster_objects_total:
    'serviceMonitoring.metric.rustfs.clusterObjectsTotal',
  rustfs_cluster_capacity_usable_total_bytes:
    'serviceMonitoring.metric.rustfs.clusterCapacityUsableTotalBytes',
  rustfs_cluster_capacity_used_bytes:
    'serviceMonitoring.metric.rustfs.clusterCapacityUsedBytes',
  rustfs_cluster_capacity_free_bytes:
    'serviceMonitoring.metric.rustfs.clusterCapacityFreeBytes',
  rustfs_cluster_capacity_raw_total_bytes:
    'serviceMonitoring.metric.rustfs.clusterCapacityRawTotalBytes',
  rustfs_node_disk_total_bytes:
    'serviceMonitoring.metric.rustfs.nodeDiskTotalBytes',
  rustfs_node_disk_used_bytes:
    'serviceMonitoring.metric.rustfs.nodeDiskUsedBytes',
  rustfs_node_disk_free_bytes:
    'serviceMonitoring.metric.rustfs.nodeDiskFreeBytes',
  rustfs_process_cpu_percent:
    'serviceMonitoring.metric.rustfs.processCpuPercent',
  rustfs_process_memory_bytes:
    'serviceMonitoring.metric.rustfs.processMemoryBytes',
  rustfs_process_uptime_seconds:
    'serviceMonitoring.metric.rustfs.processUptimeSeconds',
  rustfs_s3_operations_total:
    'serviceMonitoring.metric.rustfs.s3OperationsTotal',
  'rustfs.api.requests.total':
    'serviceMonitoring.metric.rustfs.apiRequestsTotal',
  'rustfs.request.body.bytes_total':
    'serviceMonitoring.metric.rustfs.requestBodyBytesTotal',
  rustfs_system_process_cpu_usage:
    'serviceMonitoring.metric.rustfs.systemProcessCpuUsage',
  rustfs_system_process_resident_memory_bytes:
    'serviceMonitoring.metric.rustfs.systemProcessResidentMemoryBytes',
}

function labelForMetric(name: string, t: TranslateFn): string {
  const cpuLabel = containerCpuMetricLabel(name, t)
  if (cpuLabel) return cpuLabel
  if (name === PG_CACHE_HIT_RATIO_METRIC) return pgCacheHitRatioLabel(t)
  const mariadbLabel = getMariadbMetricLabel(name, t)
  if (mariadbLabel) return mariadbLabel
  const mysqlLabel = getMysqlMetricLabel(name, t)
  if (mysqlLabel) return mysqlLabel
  const wodenbaseLabel = getWodenbaseMetricLabel(name, t)
  if (wodenbaseLabel) return wodenbaseLabel
  const key = METRIC_LABEL_KEYS[name]
  if (key) return t(key)
  const bare = name.replace(/^[a-z0-9]+[._]/, '')
  return bare.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function severityLabel(severity: string, t: TranslateFn): string {
  if (severity === 'critical')
    return t('serviceMonitoring.alerts.severity.critical')
  if (severity === 'warning')
    return t('serviceMonitoring.alerts.severity.warning')
  return severity
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RANGE_OPTIONS: { labelKey: TranslationKey; value: string }[] = [
  { labelKey: 'serviceMonitoring.range.1h', value: '1h' },
  { labelKey: 'serviceMonitoring.range.6h', value: '6h' },
  { labelKey: 'serviceMonitoring.range.24h', value: '24h' },
  { labelKey: 'serviceMonitoring.range.7d', value: '7d' },
]

const CHART_LINE_COLOR = '#2563eb'

// ---------------------------------------------------------------------------
// Auto-refresh interval — shared across all monitoring queries on the page.
// `null` means auto-refresh is off (manual Refresh only).
// ---------------------------------------------------------------------------

const REFRESH_OPTIONS: { labelKey: TranslationKey; value: number | null }[] = [
  { labelKey: 'serviceMonitoring.refresh.off', value: null },
  { labelKey: 'serviceMonitoring.refresh.5s', value: 5_000 },
  { labelKey: 'serviceMonitoring.refresh.10s', value: 10_000 },
  { labelKey: 'serviceMonitoring.refresh.30s', value: 30_000 },
  { labelKey: 'serviceMonitoring.refresh.1m', value: 60_000 },
]

const REFRESH_STORAGE_KEY = 'temps:monitoring:refresh-interval'

/** Refetch interval in ms, or `false` to disable (React Query's convention). */
const RefreshIntervalContext = createContext<number | false>(30_000)

/** Read the active refetch interval for monitoring queries. */
function useRefreshInterval(): number | false {
  return useContext(RefreshIntervalContext)
}

function loadStoredRefreshInterval(): number | null {
  try {
    const raw = localStorage.getItem(REFRESH_STORAGE_KEY)
    if (raw === null) return 30_000
    if (raw === 'off') return null
    const n = parseInt(raw, 10)
    return Number.isFinite(n) ? n : 30_000
  } catch {
    return 30_000
  }
}

function storeRefreshInterval(value: number | null): void {
  try {
    localStorage.setItem(
      REFRESH_STORAGE_KEY,
      value === null ? 'off' : String(value)
    )
  } catch {
    // ignore — non-critical
  }
}

// ---------------------------------------------------------------------------
// MetricTile — a single stat item rendered inside a <dl> grid; clickable when
// it has an `onClick`, plain otherwise
// ---------------------------------------------------------------------------

type MetricTileProps = {
  name: string
  value: number | undefined
  selected: boolean
  /** Omit for a tile with no action, so it is not rendered as a button. */
  onClick?: () => void
  alert?: 'warning' | 'critical'
  size?: 'hero' | 'group'
  /** Databases the value covers, named in the label of a per-database
   *  metric such as the cache hit ratio. */
  scope?: PgCacheHitScope
  /** Text to show instead of the formatted `value`, for a tile that reads
   *  more than one metric (CPU used against the CPU limit). */
  display?: string
}

/** The label and tooltip of a tile, naming its scope where it matters. */
function metricTileText(
  name: string,
  t: TranslateFn,
  scope?: PgCacheHitScope
): { label: string; hint?: string } {
  if (name === PG_CACHE_HIT_RATIO_METRIC && scope) {
    return {
      label: pgCacheHitRatioScopedLabel(scope, t),
      hint: pgCacheHitRatioDescription(scope, t),
    }
  }
  if (name === CONTAINER_CPU_METRIC) {
    return { label: containerCpuTileLabel(t), hint: containerCpuTileHint(t) }
  }
  return { label: labelForMetric(name, t) }
}

/** A tile's text when it reads more than its own metric. */
function metricTileDisplay(
  name: string,
  lookup: (metric: string) => number | undefined,
  cluster: boolean,
  t: TranslateFn
): string | undefined {
  if (name === CONTAINER_CPU_METRIC)
    return containerCpuTileText(lookup, cluster, t)
  return undefined
}

/** One metric's latest value, clickable to chart it. */
export function MetricTile({
  name,
  value,
  selected,
  onClick,
  alert,
  size = 'group',
  scope,
  display,
}: MetricTileProps) {
  const { t } = useI18n()
  const isHero = size === 'hero'
  const { label, hint } = metricTileText(name, t, scope)
  const className = [
    'flex flex-col text-left transition-colors',
    isHero ? 'gap-1 px-4 py-4' : 'gap-0.5 px-4 py-3',
    onClick
      ? 'hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary'
      : '',
    selected ? 'bg-primary/5 ring-1 ring-inset ring-primary/30' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const content = (
    <>
      <dt
        className={[
          'flex items-center gap-1.5 truncate font-medium text-muted-foreground',
          isHero ? 'text-[11px]' : 'text-[11px]',
        ].join(' ')}
      >
        {alert === 'critical' && (
          <span className="inline-block size-1.5 shrink-0 rounded-full bg-destructive" />
        )}
        {alert === 'warning' && (
          <span className="inline-block size-1.5 shrink-0 rounded-full bg-amber-400" />
        )}
        <span className="truncate" title={hint ?? label}>
          {label}
        </span>
      </dt>
      <dd
        className={[
          'font-semibold tabular-nums text-foreground',
          isHero ? 'text-2xl' : 'text-lg',
        ].join(' ')}
      >
        {display ?? (value != null ? formatMetricValue(name, value, t) : '—')}
      </dd>
    </>
  )
  if (!onClick) return <div className={className}>{content}</div>
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  )
}

// ---------------------------------------------------------------------------
// MetricChart — single time-series line chart
// ---------------------------------------------------------------------------

type MetricChartProps = {
  serviceId: number
  metricName: string
  /** Charted before `metricName` has readings; see `withCpuHistory`. */
  historyMetric?: string
  range: string
}

function MetricChart({
  serviceId,
  metricName,
  historyMetric,
  range,
}: MetricChartProps) {
  const { t, locale } = useI18n()
  const tickFormatter = useMemo(
    () => createChartTickFormatter(locale),
    [locale]
  )
  const tooltipLabelFormatter = useMemo(
    () => createChartTooltipLabelFormatter(locale),
    [locale]
  )
  const refetchInterval = useRefreshInterval()
  const { data, isLoading } = useQuery({
    ...externalServiceMetricsGetRangeOptions({
      path: { id: serviceId },
      query: { metric: metricName, range },
    }),
    staleTime: 15_000,
    refetchInterval,
  })
  const { data: historyData, isLoading: historyLoading } = useQuery({
    ...externalServiceMetricsGetRangeOptions({
      path: { id: serviceId },
      query: { metric: historyMetric ?? metricName, range },
    }),
    enabled: historyMetric != null,
    staleTime: 15_000,
    refetchInterval,
  })

  const points = historyMetric
    ? withCpuHistory(data ?? [], historyData ?? [])
    : (data ?? [])
  const chartData = points.map((p) => ({
    time: new Date(p.time).getTime(),
    value: p.value,
  }))

  if (isLoading || (historyMetric != null && historyLoading)) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
        {t('common.loading')}
      </div>
    )
  }

  // Every bucket of the range is returned; `null` ones are gaps the line
  // breaks at, so "no data" means no bucket holds a sample.
  if (!chartData.some((p) => p.value != null)) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        {t('serviceMonitoring.chart.noData')}
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      {/* Right margin leaves room so the last data point isn't flush against
          the panel edge — otherwise its hover tooltip renders past the edge and
          gets clipped by the scroll container. */}
      <LineChart
        data={chartData}
        margin={{ top: 4, right: 24, left: 0, bottom: 0 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgba(128,128,128,0.15)"
          vertical={false}
        />
        <XAxis
          dataKey="time"
          type="number"
          domain={['dataMin', 'dataMax']}
          tick={{ fontSize: 10, fill: 'rgba(156,163,175,0.9)' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={tickFormatter}
        />
        <YAxis
          tick={{ fontSize: 10, fill: 'rgba(156,163,175,0.9)' }}
          tickLine={false}
          axisLine={false}
          width={
            containerCpuAxisWidth(metricName) ??
            (metricName.endsWith('_ratio') || metricName.endsWith('_percent')
              ? 52
              : metricName.endsWith('_bytes') ||
                  metricName.endsWith('_bytes_total')
                ? 70
                : 44)
          }
          {...yAxisTickProps(
            chartData.map((p) => p.value),
            { format: (v) => formatMetricValue(metricName, v, t) }
          )}
        />
        <Tooltip
          wrapperStyle={{ zIndex: 50 }}
          allowEscapeViewBox={{ x: true, y: true }}
          contentStyle={TOOLTIP_CONTENT_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
          itemStyle={{ color: CHART_LINE_COLOR }}
          cursor={{ stroke: 'rgba(128,128,128,0.3)', strokeWidth: 1 }}
          labelFormatter={(label) => tooltipLabelFormatter(Number(label))}
          formatter={(v) => [
            formatMetricValue(metricName, Number(v), t),
            labelForMetric(metricName, t),
          ]}
        />
        <Line
          type="monotone"
          dataKey="value"
          dot={false}
          strokeWidth={2}
          stroke={CHART_LINE_COLOR}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

// ---------------------------------------------------------------------------
// AddAlertRuleDialog
// ---------------------------------------------------------------------------

type AddAlertRuleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceId: number
  engine: EngineKind
  onSuccess: () => void
}

function AddAlertRuleDialog({
  open,
  onOpenChange,
  serviceId,
  engine,
  onSuccess,
}: AddAlertRuleDialogProps) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  // CPU alerts threshold the share of the limit, never cores × 100.
  const alertMetrics = alertableMetrics(ALL_METRICS[engine])
  const [metricName, setMetricName] = useState(alertMetrics[0] ?? '')
  const [threshold, setThreshold] = useState('0')
  const [comparator, setComparator] = useState<ServiceAlertComparator>('>')
  const [severity, setSeverity] = useState<Severity>('warning')
  const comparatorOptions = getServiceAlertComparatorOptions(t)

  const create = useMutation({
    ...externalServiceMetricsCreateAlertRuleMutation(),
    onSuccess: () => {
      toast.success(t('serviceMonitoring.alerts.toast.created'))
      onSuccess()
      onOpenChange(false)
      setName('')
      setThreshold('0')
    },
    onError: (err: Error) =>
      toast.error(t('serviceMonitoring.alerts.toast.createFailed'), {
        description: metricsErrorText(err),
      }),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('serviceMonitoring.alerts.dialog.title')}
          </DialogTitle>
          <DialogDescription>
            {t('serviceMonitoring.alerts.dialog.description')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <label
              htmlFor="alert-rule-name"
              className="text-sm font-medium text-foreground"
            >
              {t('serviceMonitoring.alerts.field.name')}
            </label>
            <Input
              id="alert-rule-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('serviceMonitoring.alerts.field.namePlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="alert-rule-metric"
              className="text-sm font-medium text-foreground"
            >
              {t('serviceMonitoring.alerts.field.metric')}
            </label>
            <Select value={metricName} onValueChange={setMetricName}>
              <SelectTrigger
                id="alert-rule-metric"
                aria-label={t('serviceMonitoring.alerts.field.metric')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {alertMetrics.map((m) => (
                  <SelectItem key={m} value={m}>
                    {labelForMetric(m, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-3">
            <div className="w-32 space-y-1.5">
              <label
                htmlFor="alert-rule-comparator"
                className="text-sm font-medium text-foreground"
              >
                {t('serviceMonitoring.alerts.field.comparator')}
              </label>
              <Select
                value={comparator}
                onValueChange={(v) =>
                  setComparator(v as ServiceAlertComparator)
                }
              >
                <SelectTrigger
                  id="alert-rule-comparator"
                  aria-label={t('serviceMonitoring.alerts.field.comparator')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {comparatorOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="alert-rule-threshold"
                className="text-sm font-medium text-foreground"
              >
                {t('serviceMonitoring.alerts.field.threshold')}
              </label>
              <Input
                id="alert-rule-threshold"
                type="number"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="alert-rule-severity"
              className="text-sm font-medium text-foreground"
            >
              {t('serviceMonitoring.alerts.field.severity')}
            </label>
            <Select
              value={severity}
              onValueChange={(v) => setSeverity(v as Severity)}
            >
              <SelectTrigger
                id="alert-rule-severity"
                aria-label={t('serviceMonitoring.alerts.field.severity')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="warning">
                  {t('serviceMonitoring.alerts.severity.warning')}
                </SelectItem>
                <SelectItem value="critical">
                  {t('serviceMonitoring.alerts.severity.critical')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              create.mutate({
                path: { id: serviceId },
                body: {
                  name,
                  metric_name: metricName,
                  comparator,
                  threshold: parseFloat(threshold),
                  severity,
                },
              })
            }
            disabled={create.isPending || !name.trim()}
          >
            {create.isPending && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}
            {t('serviceMonitoring.alerts.addRule')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// DatabasesSection — per-database breakdown (Postgres databases, MariaDB
// schemas)
// ---------------------------------------------------------------------------

// Sentinel for the "All databases" selector option (instance-wide aggregate).
const ALL_DATABASES = '__all__'

type DatabasesSectionProps = {
  serviceId: number
  /** The engine's per-database metric groups. */
  groups: MetricGroup[]
  /** Instance-wide aggregate values (from query_latest) for "All databases". */
  aggregateByName: Map<string, number>
}

/**
 * Per-database metrics with a database selector.
 *
 * A Postgres or MariaDB instance can host many unrelated databases; these
 * metrics (`pg_stat_database` + size, or MariaDB per-schema storage) are
 * emitted once per database. The selector
 * chooses "All databases" (the instance aggregate) or a single database, and
 * the tile grids re-render for that scope. Kept separate from the global tiles
 * so a per-db sum is never shown unlabelled next to a true instance metric.
 */
function DatabasesSection({
  serviceId,
  groups,
  aggregateByName,
}: DatabasesSectionProps) {
  const { t } = useI18n()
  const refetchInterval = useRefreshInterval()
  const [selected, setSelected] = useState<string>(ALL_DATABASES)

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    ...externalServiceMetricsByDatabaseOptions({ path: { id: serviceId } }),
    refetchInterval,
  })

  const databases = data?.databases ?? []

  // A request that is still loading, or failed, says nothing about whether
  // there are databases, so neither may fall through to the "none" case below.
  if (isLoading) return <Skeleton className="h-40 w-full" />
  // Failed request: say why, and offer a retry. With earlier data the values
  // stay on screen under the same notice, so a failed refresh neither hides
  // the failure nor throws the user's place away.
  const failure = isError ? (
    <div className="space-y-2 rounded-lg border border-border p-4">
      <p className="text-sm text-muted-foreground">
        {data
          ? t('serviceMonitoring.databases.refreshFailed', {
              error: metricsErrorText(error),
            })
          : t('serviceMonitoring.databases.loadFailed', {
              error: metricsErrorText(error),
            })}
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => refetch()}
        disabled={isFetching}
      >
        <RefreshCw className="mr-2 size-4" />
        {t('common.retry')}
      </Button>
    </div>
  ) : null
  if (isError && !data) {
    return (
      <div className="space-y-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t('serviceMonitoring.databases.title')}
        </h2>
        {failure}
      </div>
    )
  }

  // Nothing to break down until at least one database has reported.
  if (databases.length === 0) return null

  // Resolve the value map for the current selection.
  const valuesForSelection = (): Map<string, number> => {
    if (selected === ALL_DATABASES) return aggregateByName
    const db = databases.find((d) => d.database === selected)
    const m = new Map<string, number>()
    if (db?.metrics) {
      for (const [name, value] of Object.entries(db.metrics)) m.set(name, value)
    }
    return m
  }
  const values = valuesForSelection()

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t('serviceMonitoring.databases.title')}
        </h2>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="w-full sm:w-[260px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DATABASES}>
              {t('serviceMonitoring.databases.all')}
            </SelectItem>
            {databases.map((db) => (
              <SelectItem key={db.database} value={db.database}>
                {db.database}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {failure}

      {groups.map((group) => (
        <div key={group.id ?? group.title}>
          <div className="mb-2">
            <h3 className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              {group.title}
            </h3>
          </div>
          <dl className="grid grid-cols-2 divide-x divide-y divide-border rounded-lg border border-border sm:grid-cols-3 lg:grid-cols-4">
            {group.metrics.map((name) => (
              <MetricTile
                key={name}
                name={name}
                value={metricTileValue(name, (m) => values.get(m))}
                selected={false}
                scope={
                  selected === ALL_DATABASES ? 'all' : { database: selected }
                }
              />
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// AlertRulesSection
// ---------------------------------------------------------------------------

type AlertRulesSectionProps = {
  serviceId: number
  engine: EngineKind
}

function AlertRulesSection({ serviceId, engine }: AlertRulesSectionProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const refetchInterval = useRefreshInterval()
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [ruleToDelete, setRuleToDelete] =
    useState<ServiceAlertRuleResponse | null>(null)

  const { data: rules, isLoading } = useQuery({
    ...externalServiceMetricsGetAlertRulesOptions({ path: { id: serviceId } }),
    staleTime: 30_000,
    refetchInterval,
  })

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: externalServiceMetricsGetAlertRulesQueryKey({
        path: { id: serviceId },
      }),
    })

  const removeRule = useMutation({
    ...externalServiceMetricsDeleteAlertRuleMutation(),
    onSuccess: () => {
      toast.success(t('serviceMonitoring.alerts.toast.deleted'))
      setRuleToDelete(null)
      invalidate()
    },
    onError: (err) =>
      toast.error(t('serviceMonitoring.alerts.toast.deleteFailed'), {
        description: getErrorMessage(err),
      }),
  })

  // The backend does not surface a per-rule firing state, so the badge count
  // stays at zero (same as before — `status` was never populated).
  const firingCount = 0

  return (
    <>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              {t('serviceMonitoring.alerts.title')}
            </h2>
            {firingCount > 0 && (
              <Badge variant="destructive" className="text-xs">
                {t('serviceMonitoring.alerts.firingBadge', {
                  count: firingCount,
                })}
              </Badge>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setAddDialogOpen(true)}
          >
            <Plus className="size-3.5" />
            {t('serviceMonitoring.alerts.addRule')}
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
            {t('serviceMonitoring.alerts.loading')}
          </div>
        ) : !rules || rules.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-10 text-center">
            <Activity className="size-6 text-muted-foreground" />
            <p className="max-w-xs text-sm text-muted-foreground">
              {t('serviceMonitoring.alerts.empty')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    {t('serviceMonitoring.alerts.col.name')}
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {t('serviceMonitoring.alerts.col.metric')}
                  </TableHead>
                  <TableHead>
                    {t('serviceMonitoring.alerts.col.condition')}
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {t('serviceMonitoring.alerts.col.severity')}
                  </TableHead>
                  <TableHead>
                    {t('serviceMonitoring.alerts.col.status')}
                  </TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id} className="even:bg-muted/30">
                    <TableCell className="font-medium text-foreground">
                      {rule.name}
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                      {rule.metric_name}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums text-foreground">
                      {rule.comparator}{' '}
                      {formatMetricValue(rule.metric_name, rule.threshold, t)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge
                        variant={
                          rule.severity === 'critical'
                            ? 'destructive'
                            : rule.severity === 'warning'
                              ? 'outline'
                              : 'secondary'
                        }
                        className="text-xs"
                      >
                        {severityLabel(rule.severity, t)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {t('serviceMonitoring.alerts.status.ok')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        aria-label={t('serviceMonitoring.alerts.deleteAria')}
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => setRuleToDelete(rule)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <AddAlertRuleDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        serviceId={serviceId}
        engine={engine}
        onSuccess={invalidate}
      />

      <Dialog
        open={!!ruleToDelete}
        onOpenChange={(o) => {
          if (!o) setRuleToDelete(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('serviceMonitoring.alerts.deleteDialog.title')}
            </DialogTitle>
            <DialogDescription>
              {t('serviceMonitoring.alerts.deleteDialog.prefix')}
              <span className="font-medium text-foreground">
                {ruleToDelete?.name}
              </span>
              {t('serviceMonitoring.alerts.deleteDialog.suffix')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRuleToDelete(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={removeRule.isPending}
              onClick={() =>
                ruleToDelete &&
                removeRule.mutate({
                  path: { id: serviceId, rule_id: ruleToDelete.id },
                })
              }
            >
              {removeRule.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------------------
// MonitoringDashboard — the main content once data is available
// ---------------------------------------------------------------------------

type MonitoringDashboardProps = {
  serviceId: number
  engine: EngineKind
  /** Raw service type, named in the notice for engines without a collector. */
  serviceType: string
  latestMetrics: MetricLatest[]
  /** The service runs as a cluster; see `containerCpuTileText`. */
  cluster: boolean
}

function MonitoringDashboard({
  serviceId,
  engine,
  serviceType,
  latestMetrics,
  cluster,
}: MonitoringDashboardProps) {
  const { t, tPlural } = useI18n()
  const refetchInterval = useRefreshInterval()
  // Container CPU/memory first — resource saturation is the first thing an
  // operator checks — then the engine-specific groups.
  const groups = [getResourcesGroup(t), ...getEngineGroups(engine, t)]
  const heroMetrics = HERO_METRICS[engine]
  const perDatabaseGroups = getPerDatabaseGroups(engine, t)

  const [selectedMetric, setSelectedMetric] = useState(
    heroMetrics[0] ?? groups[0]?.metrics[0] ?? ''
  )
  const [range, setRange] = useState('1h')
  // The series behind the selected tile.
  const chartMetric = containerCpuChartMetric(selectedMetric, cluster)
  const historyMetric = containerCpuHistoryMetric(selectedMetric, chartMetric)

  const latestByName = new Map<string, number>()
  for (const m of latestMetrics) {
    latestByName.set(m.name, m.value)
  }

  // Keep the alert rules warm so the section opens instantly. The backend does
  // not surface a per-rule firing state, so no tile/banner callouts fire (same
  // behaviour as before — `status` was never populated).
  useQuery({
    ...externalServiceMetricsGetAlertRulesOptions({ path: { id: serviceId } }),
    staleTime: 30_000,
    refetchInterval,
  })

  const firingBySeverity = new Map<string, 'warning' | 'critical'>()

  const firingCount = 0

  return (
    <div className="space-y-8">
      {/* Firing alert banner */}
      {firingCount > 0 && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive ring-1 ring-inset ring-destructive/20">
          <span className="inline-block size-1.5 shrink-0 rounded-full bg-destructive" />
          <span className="font-medium">
            {tPlural(
              firingCount,
              'serviceMonitoring.banner.firingOne',
              'serviceMonitoring.banner.firingOther'
            )}
          </span>
          <Link
            to="/monitoring/alarms"
            className="ml-auto text-xs underline underline-offset-2 hover:no-underline"
          >
            {t('serviceMonitoring.banner.viewAll')}
          </Link>
        </div>
      )}

      {engine === 'unsupported' && (
        <div className="rounded-lg border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('serviceMonitoring.unsupported.title', { serviceType })}
          </span>{' '}
          {t('serviceMonitoring.unsupported.body')}
        </div>
      )}

      {/* Hero stats */}
      <div>
        <div className="mb-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            {t('serviceMonitoring.section.overview')}
          </h2>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y divide-border rounded-lg border border-border sm:grid-cols-4 sm:divide-y-0">
          {heroMetrics.map((name) => (
            <MetricTile
              key={name}
              name={name}
              value={metricTileValue(name, (m) => latestByName.get(m))}
              display={metricTileDisplay(
                name,
                (m) => latestByName.get(m),
                cluster,
                t
              )}
              selected={selectedMetric === name}
              onClick={() => setSelectedMetric(name)}
              alert={firingBySeverity.get(name)}
              size="hero"
              scope="all"
            />
          ))}
        </dl>
      </div>

      {/* Chart panel */}
      <div className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {labelForMetric(chartMetric, t)}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
              {chartMetric}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            {RANGE_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                variant={range === opt.value ? 'default' : 'outline'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setRange(opt.value)}
              >
                {t(opt.labelKey)}
              </Button>
            ))}
          </div>
        </div>
        <div className="h-56 px-2 py-4 overflow-visible">
          <MetricChart
            serviceId={serviceId}
            metricName={chartMetric}
            historyMetric={historyMetric}
            range={range}
          />
        </div>
      </div>

      {/* Grouped metric sections */}
      {groups.map((group) => (
        <div key={group.id ?? group.title}>
          <div className="mb-2">
            <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              {group.title}
            </h2>
          </div>
          <dl className="grid grid-cols-2 divide-x divide-y divide-border rounded-lg border border-border sm:grid-cols-3 lg:grid-cols-4">
            {group.metrics.map((name) => (
              <MetricTile
                key={name}
                name={name}
                value={metricTileValue(name, (m) => latestByName.get(m))}
                display={metricTileDisplay(
                  name,
                  (m) => latestByName.get(m),
                  cluster,
                  t
                )}
                selected={selectedMetric === name}
                onClick={() => setSelectedMetric(name)}
                alert={firingBySeverity.get(name)}
              />
            ))}
          </dl>
        </div>
      ))}

      {/* Per-database breakdown (Postgres databases, MariaDB schemas) */}
      {perDatabaseGroups && (
        <DatabasesSection
          serviceId={serviceId}
          groups={perDatabaseGroups}
          aggregateByName={latestByName}
        />
      )}

      {/* Slow queries moved to the dedicated Query Performance page */}

      {/* Alert rules */}
      <AlertRulesSection serviceId={serviceId} engine={engine} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// ServiceMonitoring — page root
// ---------------------------------------------------------------------------

export function ServiceMonitoring() {
  const { t, formatRelativeTime, formatDate } = useI18n()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Auto-refresh interval (ms) or null = off. Persisted in localStorage so the
  // user's choice survives navigation/reload.
  const [refreshMs, setRefreshMs] = useState<number | null>(
    loadStoredRefreshInterval
  )
  const refetchInterval: number | false = refreshMs ?? false

  const serviceId = id ? parseInt(id) : 0

  const { data: serviceData, isLoading: serviceLoading } = useQuery({
    ...getServiceOptions({ path: { id: serviceId } }),
    enabled: !!serviceId,
  })

  const engine = serviceMetricsEngine(
    serviceData?.service?.service_type ?? '',
    serviceData?.current_parameters?.docker_image
  )

  usePageTitle(
    serviceData?.service?.name
      ? t('serviceMonitoring.pageTitleWithService', {
          name: serviceData.service.name,
        })
      : t('serviceMonitoring.pageTitle')
  )

  const {
    data: latestMetrics,
    isLoading: metricsLoading,
    error: metricsError,
    refetch,
    isFetching,
  } = useQuery({
    ...externalServiceMetricsGetLatestOptions({ path: { id: serviceId } }),
    // Normalise the `{ name: value }` map into the array shape the dashboard
    // consumes.
    select: (map): MetricLatest[] =>
      Object.entries(map).map(([name, value]) => ({ name, value })),
    enabled: !!serviceId,
    staleTime: 15_000,
    refetchInterval: (query) => {
      // Stop polling on permanent errors (monitoring disabled on the server or
      // this service, service not found) — otherwise we poll forever.
      if (query.state.error && isMonitoringUnavailable(query.state.error)) {
        return false
      }
      return refetchInterval
    },
    retry: (failureCount, err) => {
      if (isMonitoringUnavailable(err)) return false
      return failureCount < 2
    },
  })

  const isDisabled =
    metricsError != null && isMonitoringUnavailable(metricsError)

  const serviceName =
    serviceData?.service?.name ?? t('serviceMonitoring.fallbackServiceName')
  const { setBreadcrumbs } = useBreadcrumbs()
  useEffect(() => {
    setBreadcrumbs([
      { label: t('serviceMonitoring.breadcrumbs.databases'), href: '/storage' },
      { label: serviceName, href: `/storage/${id}` },
      { label: t('serviceMonitoring.breadcrumbs.monitoring') },
    ])
  }, [setBreadcrumbs, serviceName, id, t])

  // Freshness status — cheap O(1) lookup of when metrics were last received.
  const { data: statusData } = useQuery({
    ...externalServiceMetricsStatusOptions({ path: { id: serviceId } }),
    enabled: !!serviceId && !isDisabled,
    refetchInterval,
  })
  const lastReceivedAt = statusData?.last_received_at ?? null
  const lastReceivedRelative = lastReceivedAt
    ? formatRelativeTime(lastReceivedAt) || null
    : null
  const lastReceivedExact = lastReceivedAt
    ? formatDate(lastReceivedAt, 'dateTimeSeconds') || undefined
    : undefined
  const freshnessSummary = telemetryFreshnessSummary(
    engine,
    latestMetrics?.map((metric) => metric.name) ?? [],
    lastReceivedRelative,
    t
  )

  const handleRefresh = () => {
    refetch()
    queryClient.invalidateQueries({
      queryKey: externalServiceMetricsGetAlertRulesQueryKey({
        path: { id: serviceId },
      }),
    })
  }

  return (
    <RefreshIntervalContext.Provider value={refetchInterval}>
      <div className="flex-1 overflow-auto">
        <div className="p-4 space-y-6 md:p-6">
          {/* Page header */}
          <PageHeader
            title={<span className="break-all">{serviceName}</span>}
            description={
              <>
                {t('serviceMonitoring.description')}
                {freshnessSummary && (
                  <span title={lastReceivedExact}> · {freshnessSummary}</span>
                )}
              </>
            }
            actions={
              <>
                {/* Auto-refresh interval */}
                <Select
                  value={refreshMs === null ? 'off' : String(refreshMs)}
                  onValueChange={(v) => {
                    const next = v === 'off' ? null : parseInt(v, 10)
                    setRefreshMs(next)
                    storeRefreshInterval(next)
                  }}
                >
                  <SelectTrigger
                    aria-label={t('serviceMonitoring.refresh.ariaLabel')}
                    className="h-8 min-w-[88px] w-auto gap-1.5 text-xs"
                  >
                    <RefreshCw className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REFRESH_OPTIONS.map((opt) => (
                      <SelectItem
                        key={opt.value === null ? 'off' : String(opt.value)}
                        value={opt.value === null ? 'off' : String(opt.value)}
                      >
                        {t(opt.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleRefresh}
                  disabled={isFetching}
                >
                  <RefreshCw
                    className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
                  />
                  <span>{t('common.refresh')}</span>
                </Button>
              </>
            }
          />

          {/* Body */}
          {serviceLoading || metricsLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {t('serviceMonitoring.loading')}
              </p>
            </div>
          ) : isDisabled ? (
            <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-12 text-center">
              <Activity className="size-8 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {t('serviceMonitoring.disabled.title')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('serviceMonitoring.disabled.description')}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => navigate(`/storage/${id}`)}
              >
                {t('serviceMonitoring.disabled.goToService')}
              </Button>
            </div>
          ) : !latestMetrics || latestMetrics.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-6">
              <span className="relative flex size-3">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex size-3 rounded-full bg-primary" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {t('serviceMonitoring.collecting.title')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('serviceMonitoring.collecting.description')}
                </p>
              </div>
            </div>
          ) : (
            <MonitoringDashboard
              serviceId={serviceId}
              engine={engine}
              serviceType={serviceData?.service?.service_type ?? ''}
              latestMetrics={latestMetrics}
              cluster={serviceData?.service?.topology === 'cluster'}
            />
          )}
        </div>
      </div>
    </RefreshIntervalContext.Provider>
  )
}
