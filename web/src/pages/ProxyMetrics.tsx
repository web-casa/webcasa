// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { DateTimeRange } from '@/components/ui/date-time-range'

/**
 * ProxyMetrics — charts for proxy hot-path traffic.
 *
 * Route: /proxy
 *
 * Two data sources, switched by the project/environment filter:
 *   - "All projects" (default): process-wide proxy.* node metrics of the
 *     node picked in the node selector — the control plane (id 0), a worker's
 *     edge proxy, or all nodes combined (ADR 061). These have no project
 *     dimension by design.
 *   - Project/environment filtered: proxy-log-derived time buckets from
 *     GET /proxy-logs/stats/time-buckets (request/error counts, avg + p50/p95/p99
 *     latency, bandwidth).
 *
 * All data comes from generated SDK bindings — never hand-rolled fetch.
 */

import {
  getEnvironmentsOptions,
  getProjectOptions,
  getProjectsHealthOptions,
  getProjectsHealthQueryKey,
  getProjectsOptions,
  getProjectsQueryKey,
  getTimeBucketStatsOptions,
  getTimeBucketStatsQueryKey,
  nodeMetricsGetClusterRangeQueryKey,
  nodeMetricsGetRangeQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { RefreshButton } from '@/components/ui/refresh-button'
import { keepPreviousWindow, queryKeyPrefix } from '@/lib/refresh'
import {
  NodeReportingNotice,
  NodeScopeSelect,
} from '@/components/monitoring/NodeScopeSelect'
import { useMetricNodeScope } from '@/hooks/useMetricNodeScope'
import { nodeRangeQuery, type NodeScope } from '@/lib/node-scope'
import type { TimeBucketStats } from '@/api/client/types.gen'
import { Link } from 'react-router'
import { ProjectSelect } from '@/components/project/ProjectSelect'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { usePageTitle } from '@/hooks/usePageTitle'
import { NodeMetricsAccessDenied } from '@/components/monitoring/NodeMetricsAccessDenied'
import { refetchUnlessRefused, shouldRetryQuery } from '@/lib/query-retry'
import { TOOLTIP_CONTENT_STYLE, TOOLTIP_LABEL_STYLE } from '@/lib/chart-tooltip'
import {
  formatProxyTimeLabel,
  PROXY_MAX_WINDOW_DAYS,
  PROXY_MAX_WINDOW_DAYS_SCOPED,
  proxyWindowTooWide,
  resolveProxyWindow,
  type ProxyRangeValue,
  type ResolvedProxyWindow,
} from '@/lib/proxy-metrics-window'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useWindowMoves, useWindowQuery } from '@/hooks/useWindowQuery'
import { useI18n, type Locale, type TranslationKey } from '@/i18n'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** One line in a chart panel: data key + display label + stroke color. */
type SeriesDef = {
  dataKey: string
  label: string
  color: string
}

const formatCount = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toFixed(1)}M`
    : v >= 1_000
      ? `${(v / 1_000).toFixed(1)}k`
      : `${Math.round(v)}`

const formatPercent = (v: number) => `${v.toFixed(2)}%`

const formatMs = (v: number) =>
  v >= 1_000 ? `${(v / 1_000).toFixed(2)}s` : `${v.toFixed(1)}ms`

const formatBytesShort = (v: number) => {
  if (v >= 1_073_741_824) return `${(v / 1_073_741_824).toFixed(2)} GB`
  if (v >= 1_048_576) return `${(v / 1_048_576).toFixed(1)} MB`
  if (v >= 1_024) return `${(v / 1_024).toFixed(1)} KB`
  return `${Math.round(v)} B`
}

// ---------------------------------------------------------------------------
// Node-metric panels (unfiltered "All projects" view)
// ---------------------------------------------------------------------------

type NodeSeriesDef = {
  metric: string
  dataKey: string
  color: string
} & ({ labelKey: TranslationKey } | { rawLabel: string })

type NodePanelDef = {
  id: string
  titleKey: TranslationKey
  descriptionKey: TranslationKey
  series: NodeSeriesDef[]
  valueFormatter: (v: number) => string
}

const NODE_PANELS: NodePanelDef[] = [
  {
    id: 'status-class',
    titleKey: 'proxyMetrics.panels.statusClass.title',
    descriptionKey: 'proxyMetrics.panels.statusClass.description',
    series: [
      {
        metric: 'proxy.requests',
        dataKey: 'proxy.requests',
        labelKey: 'proxyMetrics.series.total',
        color: '#2563eb',
      },
      {
        metric: 'proxy.requests_2xx',
        dataKey: 'proxy.requests_2xx',
        rawLabel: '2xx',
        color: '#16a34a',
      },
      {
        metric: 'proxy.requests_4xx',
        dataKey: 'proxy.requests_4xx',
        rawLabel: '4xx',
        color: '#d97706',
      },
      {
        metric: 'proxy.requests_5xx',
        dataKey: 'proxy.requests_5xx',
        rawLabel: '5xx',
        color: '#dc2626',
      },
    ],
    valueFormatter: formatCount,
  },
  {
    id: 'destination',
    titleKey: 'proxyMetrics.panels.destination.title',
    descriptionKey: 'proxyMetrics.panels.destination.description',
    series: [
      {
        metric: 'proxy.requests_project',
        dataKey: 'proxy.requests_project',
        labelKey: 'proxyMetrics.series.service',
        color: '#2563eb',
      },
      {
        metric: 'proxy.requests_console',
        dataKey: 'proxy.requests_console',
        labelKey: 'proxyMetrics.series.console',
        color: '#7c3aed',
      },
      {
        metric: 'proxy.requests_other',
        dataKey: 'proxy.requests_other',
        labelKey: 'proxyMetrics.series.other',
        color: '#6b7280',
      },
    ],
    valueFormatter: formatCount,
  },
  {
    id: 'error-rate',
    titleKey: 'proxyMetrics.panels.errorRate.title',
    descriptionKey: 'proxyMetrics.panels.errorRate.description',
    series: [
      {
        metric: 'proxy.error_rate_percent',
        dataKey: 'proxy.error_rate_percent',
        labelKey: 'proxyMetrics.series.errorRate',
        color: '#dc2626',
      },
    ],
    valueFormatter: formatPercent,
  },
  {
    id: 'latency-percentiles',
    titleKey: 'proxyMetrics.panels.latencyPercentiles.title',
    descriptionKey: 'proxyMetrics.panels.latencyPercentiles.description',
    series: [
      {
        metric: 'proxy.request_duration_p50_ms',
        dataKey: 'proxy.request_duration_p50_ms',
        rawLabel: 'p50',
        color: '#16a34a',
      },
      {
        metric: 'proxy.request_duration_p95_ms',
        dataKey: 'proxy.request_duration_p95_ms',
        rawLabel: 'p95',
        color: '#d97706',
      },
      {
        metric: 'proxy.request_duration_p99_ms',
        dataKey: 'proxy.request_duration_p99_ms',
        rawLabel: 'p99',
        color: '#dc2626',
      },
    ],
    valueFormatter: formatMs,
  },
  {
    id: 'backend-latency',
    titleKey: 'proxyMetrics.panels.backendLatency.title',
    descriptionKey: 'proxyMetrics.panels.backendLatency.description',
    series: [
      {
        metric: 'proxy.upstream_duration_p50_ms',
        dataKey: 'proxy.upstream_duration_p50_ms',
        rawLabel: 'p50',
        color: '#16a34a',
      },
      {
        metric: 'proxy.upstream_duration_p95_ms',
        dataKey: 'proxy.upstream_duration_p95_ms',
        rawLabel: 'p95',
        color: '#d97706',
      },
      {
        metric: 'proxy.upstream_duration_p99_ms',
        dataKey: 'proxy.upstream_duration_p99_ms',
        rawLabel: 'p99',
        color: '#dc2626',
      },
    ],
    valueFormatter: formatMs,
  },
  {
    id: 'latency-breakdown',
    titleKey: 'proxyMetrics.panels.latencyBreakdown.title',
    descriptionKey: 'proxyMetrics.panels.latencyBreakdown.description',
    series: [
      {
        metric: 'proxy.request_duration_avg_ms',
        dataKey: 'proxy.request_duration_avg_ms',
        labelKey: 'proxyMetrics.series.totalAvg',
        color: '#2563eb',
      },
      {
        metric: 'proxy.upstream_duration_avg_ms',
        dataKey: 'proxy.upstream_duration_avg_ms',
        labelKey: 'proxyMetrics.series.backendAvg',
        color: '#d97706',
      },
      {
        metric: 'proxy.self_duration_avg_ms',
        dataKey: 'proxy.self_duration_avg_ms',
        labelKey: 'proxyMetrics.series.proxyAvg',
        color: '#16a34a',
      },
    ],
    valueFormatter: formatMs,
  },
  {
    id: 'proxy-overhead',
    titleKey: 'proxyMetrics.panels.proxyOverhead.title',
    descriptionKey: 'proxyMetrics.panels.proxyOverhead.description',
    series: [
      {
        metric: 'proxy.self_duration_p50_ms',
        dataKey: 'proxy.self_duration_p50_ms',
        rawLabel: 'p50',
        color: '#16a34a',
      },
      {
        metric: 'proxy.self_duration_p95_ms',
        dataKey: 'proxy.self_duration_p95_ms',
        rawLabel: 'p95',
        color: '#d97706',
      },
      {
        metric: 'proxy.self_duration_p99_ms',
        dataKey: 'proxy.self_duration_p99_ms',
        rawLabel: 'p99',
        color: '#dc2626',
      },
    ],
    valueFormatter: formatMs,
  },
  {
    id: 'streaming-sessions',
    titleKey: 'proxyMetrics.panels.streamingSessions.title',
    descriptionKey: 'proxyMetrics.panels.streamingSessions.description',
    series: [
      {
        metric: 'proxy.streaming_sessions',
        dataKey: 'proxy.streaming_sessions',
        labelKey: 'proxyMetrics.series.sessionsClosed',
        color: '#7c3aed',
      },
    ],
    valueFormatter: formatCount,
  },
  {
    id: 'streaming-lifetime',
    titleKey: 'proxyMetrics.panels.streamingLifetime.title',
    descriptionKey: 'proxyMetrics.panels.streamingLifetime.description',
    series: [
      {
        metric: 'proxy.streaming_duration_avg_ms',
        dataKey: 'proxy.streaming_duration_avg_ms',
        labelKey: 'proxyMetrics.series.meanLifetime',
        color: '#7c3aed',
      },
    ],
    valueFormatter: formatMs,
  },
]

/**
 * File-descriptor panels — the socket-exhaustion signal.
 *
 * Every socket the proxy holds is a file descriptor, so these two series are
 * how close the machine is to refusing new connections. They are separate from
 * NODE_PANELS because they describe the host rather than proxy traffic, and
 * they are what the seeded `node.fd_percent` / `node.process_fd_percent` alert
 * rules watch.
 *
 * Linux-only: both are read from `/proc`, so a macOS dev box shows the empty
 * state rather than a broken chart.
 */
const FD_PANELS: NodePanelDef[] = [
  {
    id: 'fd-in-use',
    titleKey: 'proxyMetrics.panels.fdInUse.title',
    descriptionKey: 'proxyMetrics.panels.fdInUse.description',
    series: [
      {
        metric: 'node.fd_percent',
        dataKey: 'node.fd_percent',
        labelKey: 'proxyMetrics.series.systemWide',
        color: '#dc2626',
      },
      {
        metric: 'node.process_fd_percent',
        dataKey: 'node.process_fd_percent',
        labelKey: 'proxyMetrics.series.thisProcess',
        color: '#d97706',
      },
    ],
    valueFormatter: formatPercent,
  },
  {
    id: 'fd-open',
    titleKey: 'proxyMetrics.panels.fdOpen.title',
    descriptionKey: 'proxyMetrics.panels.fdOpen.description',
    series: [
      {
        metric: 'node.fd_allocated',
        dataKey: 'node.fd_allocated',
        labelKey: 'proxyMetrics.series.systemWide',
        color: '#2563eb',
      },
      {
        metric: 'node.process_open_fds',
        dataKey: 'node.process_open_fds',
        labelKey: 'proxyMetrics.series.thisProcess',
        color: '#16a34a',
      },
    ],
    valueFormatter: formatCount,
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Active filter selection. Null project means "All projects" (node metrics). */
type ProxyFilter = {
  projectId: number | null
  environmentId: number | null
}

/** Whether an error is the endpoint's 503 "metrics store not available". */
function isMetricsUnavailable(err: unknown): boolean {
  const problem = err as { status?: number; detail?: string; title?: string }
  if (problem?.status === 503) return true
  const msg = `${problem?.detail ?? ''} ${problem?.title ?? ''}`.toLowerCase()
  return msg.includes('not available') || msg.includes('unavailable')
}

/** Shared query options for one proxy metric series over the node scope. */
function proxySeriesQuery(
  metric: string,
  window: ResolvedProxyWindow,
  scope: NodeScope
) {
  const options = nodeRangeQuery(
    scope,
    window.rangeParam
      ? { metric, range: window.rangeParam }
      : {
          metric,
          start_time: window.startIso,
          end_time: window.endIso,
        }
  )
  return {
    ...options,
    staleTime: 15_000,
    // Refresh moves a preset window: keep the chart on screen meanwhile, but
    // not across another node scope.
    placeholderData: keepPreviousWindow(options.queryKey),
    // A refused read (a role without settings:read) is neither retried nor
    // polled again: the answer cannot change until the role does.
    refetchInterval: refetchUnlessRefused(30_000),
    retry: (failureCount: number, error: unknown) =>
      failureCount < 1 && shouldRetryQuery(failureCount, error),
  }
}

/**
 * Memoized window bounds for the selected range (stable query keys). A new
 * `moves` (Refresh) resolves a preset again from now.
 */
function useResolvedWindow(
  range: ProxyRangeValue,
  custom: DateRange | undefined,
  moves: number
) {
  return useMemo(() => {
    void moves
    return resolveProxyWindow(range, custom, new Date())
  }, [range, custom, moves])
}

/**
 * Proxy-log time buckets for the filtered view. Identical options across the
 * stat cards and every chart panel, so React Query dedupes to one request.
 */
function useBucketStats(window: ResolvedProxyWindow, filter: ProxyFilter) {
  return useWindowQuery({
    ...getTimeBucketStatsOptions({
      query: {
        start_time: window.startIso,
        end_time: window.endIso,
        bucket_interval: window.bucketInterval,
        project_id: filter.projectId ?? undefined,
        environment_id: filter.environmentId ?? undefined,
      },
    }),
    enabled: filter.projectId != null,
    staleTime: 15_000,
    refetchInterval: 30_000,
  })
}

// ---------------------------------------------------------------------------
// Shared presentational chart panel
// ---------------------------------------------------------------------------

type ChartPanelProps = {
  title: string
  description: string
  series: SeriesDef[]
  data: Record<string, string | number | null>[]
  valueFormatter: (v: number) => string
  isPending: boolean
  errorText?: string | null
  emptyText: string
}

function ChartPanel({
  title,
  description,
  series,
  data,
  valueFormatter,
  isPending,
  errorText,
  emptyText,
}: ChartPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[220px] w-full" />
        ) : errorText ? (
          <div className="flex h-[220px] items-center justify-center px-6 text-center text-sm text-muted-foreground">
            {errorText}
          </div>
        ) : !data.some((row) =>
            series.some((s) => typeof row[s.dataKey] === 'number')
          ) ? (
          <div className="flex h-[220px] items-center justify-center px-6 text-center text-sm text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 4, right: 24, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(128,128,128,0.15)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: 'rgba(156,163,175,0.9)' }}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'rgba(156,163,175,0.9)' }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={valueFormatter}
                />
                <Tooltip
                  wrapperStyle={{ zIndex: 50 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  cursor={{ stroke: 'rgba(128,128,128,0.3)', strokeWidth: 1 }}
                  formatter={(v, name) => [valueFormatter(Number(v)), name]}
                />
                {series.map((s) => (
                  <Line
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.label}
                    dot={false}
                    strokeWidth={2}
                    stroke={s.color}
                    // Null buckets are "nothing measured" (the proxy was
                    // down, or the bucket had no timed requests): break the
                    // line instead of interpolating across them.
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {series.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {series.map((s) => (
              <span
                key={s.dataKey}
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Node-metric panel (unfiltered) — one query per series, merged on timestamp
// ---------------------------------------------------------------------------

function NodeMetricPanel({
  panel,
  window,
  scope,
  emptyText,
}: {
  panel: NodePanelDef
  window: ResolvedProxyWindow
  scope: NodeScope
  emptyText?: string
}) {
  const { t, locale } = useI18n()
  const queries = panel.series.map((s) =>
    proxySeriesQuery(s.metric, window, scope)
  )
  useWindowMoves(queries.map((q) => q.queryKey))
  const results = useQueries({ queries })

  const isPending = results.some((r) => r.isPending)
  const errors = results.filter((r) => r.isError).map((r) => r.error)
  const allFailed = errors.length === results.length && errors.length > 0
  const errorText = allFailed
    ? errors.every(isMetricsUnavailable)
      ? t('proxyMetrics.error.metricsUnavailable')
      : t('proxyMetrics.error.loadNodeMetrics')
    : null

  // Merge per-series point arrays into one row per timestamp. Recomputed per
  // render — a few hundred points at most, not worth an unstable memo dep.
  const rows = new Map<string, Record<string, string | number | null>>()
  results.forEach((r, i) => {
    const key = panel.series[i].metric
    for (const p of r.data ?? []) {
      const row = rows.get(p.time) ?? {
        time: p.time,
        label: formatProxyTimeLabel(p.time, window.showDate, locale),
      }
      // Every bucket of the window is returned; one nothing was sampled in
      // is null and stays a gap (request counters already read 0 there).
      row[key] = p.value ?? null
      rows.set(p.time, row)
    }
  })
  const chartData = [...rows.values()].sort((a, b) =>
    String(a.time).localeCompare(String(b.time))
  )

  const resolvedSeries: SeriesDef[] = panel.series.map((s) => ({
    dataKey: s.dataKey,
    label: 'labelKey' in s ? t(s.labelKey) : s.rawLabel,
    color: s.color,
  }))

  return (
    <ChartPanel
      title={t(panel.titleKey)}
      description={t(panel.descriptionKey)}
      series={resolvedSeries}
      data={chartData}
      valueFormatter={panel.valueFormatter}
      isPending={isPending}
      errorText={errorText}
      emptyText={emptyText ?? t('proxyMetrics.empty.nodeMetrics')}
    />
  )
}

// ---------------------------------------------------------------------------
// Filtered charts (proxy-log time buckets)
// ---------------------------------------------------------------------------

function bucketChartRows(
  stats: TimeBucketStats[],
  window: ResolvedProxyWindow,
  locale: Locale
) {
  // The endpoint gap-fills idle buckets with 0 for every column. That is
  // right for the counts, but a latency or error rate of 0 in a bucket with
  // no requests is invented: leave those null so the lines break instead.
  const timed = (b: TimeBucketStats, v: number) =>
    b.latency_count > 0 ? v : null
  return stats.map((b) => ({
    time: b.bucket,
    label: formatProxyTimeLabel(b.bucket, window.showDate, locale),
    request_count: b.request_count,
    error_count: b.error_count,
    error_rate:
      b.request_count > 0 ? (b.error_count / b.request_count) * 100 : null,
    avg_response_time_ms: timed(b, b.avg_response_time_ms),
    p50_response_time_ms: timed(b, b.p50_response_time_ms),
    p95_response_time_ms: timed(b, b.p95_response_time_ms),
    p99_response_time_ms: timed(b, b.p99_response_time_ms),
    total_request_bytes: b.total_request_bytes,
    total_response_bytes: b.total_response_bytes,
  }))
}

function FilteredCharts({
  window,
  filter,
}: {
  window: ResolvedProxyWindow
  filter: ProxyFilter
}) {
  const { t, locale } = useI18n()
  const q = useBucketStats(window, filter)
  const stats = q.data?.stats ?? []
  const data = bucketChartRows(stats, window, locale)

  const shared = {
    data,
    isPending: q.isPending,
    errorText: q.isError ? t('proxyMetrics.error.loadLogStats') : null,
    emptyText: t('proxyMetrics.empty.filteredLogs'),
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ChartPanel
        title={t('proxyMetrics.filtered.requests.title')}
        description={t('proxyMetrics.filtered.requests.description')}
        series={[
          {
            dataKey: 'request_count',
            label: t('proxyMetrics.series.requests'),
            color: '#2563eb',
          },
          {
            dataKey: 'error_count',
            label: t('proxyMetrics.series.errors'),
            color: '#dc2626',
          },
        ]}
        valueFormatter={formatCount}
        {...shared}
      />
      <ChartPanel
        title={t('proxyMetrics.panels.errorRate.title')}
        description={t('proxyMetrics.filtered.errorRate.description')}
        series={[
          {
            dataKey: 'error_rate',
            label: t('proxyMetrics.series.errorRate'),
            color: '#dc2626',
          },
        ]}
        valueFormatter={formatPercent}
        {...shared}
      />
      <ChartPanel
        title={t('proxyMetrics.panels.latencyPercentiles.title')}
        description={t('proxyMetrics.filtered.latencyPercentiles.description')}
        series={[
          {
            dataKey: 'p50_response_time_ms',
            label: 'p50',
            color: '#16a34a',
          },
          {
            dataKey: 'p95_response_time_ms',
            label: 'p95',
            color: '#d97706',
          },
          {
            dataKey: 'p99_response_time_ms',
            label: 'p99',
            color: '#dc2626',
          },
        ]}
        valueFormatter={formatMs}
        {...shared}
      />
      <ChartPanel
        title={t('proxyMetrics.filtered.avgDuration.title')}
        description={t('proxyMetrics.filtered.avgDuration.description')}
        series={[
          {
            dataKey: 'avg_response_time_ms',
            label: t('proxyMetrics.series.avg'),
            color: '#2563eb',
          },
        ]}
        valueFormatter={formatMs}
        {...shared}
      />
      <ChartPanel
        title={t('proxyMetrics.filtered.bandwidth.title')}
        description={t('proxyMetrics.filtered.bandwidth.description')}
        series={[
          {
            dataKey: 'total_request_bytes',
            label: t('proxyMetrics.series.requestBytes'),
            color: '#16a34a',
          },
          {
            dataKey: 'total_response_bytes',
            label: t('proxyMetrics.series.responseBytes'),
            color: '#2563eb',
          },
        ]}
        valueFormatter={formatBytesShort}
        {...shared}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Summary stat cards
// ---------------------------------------------------------------------------

type StatCardProps = {
  title: string
  value: string | null
  isPending: boolean
  /** Optional muted one-liner under the value (e.g. a traffic split). */
  sub?: string | null
}

function StatCard({ title, value, isPending, sub }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <div className="text-2xl font-semibold tracking-tight tabular-nums">
              {value ?? '—'}
            </div>
            {sub && (
              <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

/** Unfiltered stats — computed from the process-wide node metric series. */
function NodeSummaryStats({
  window,
  scope,
}: {
  window: ResolvedProxyWindow
  scope: NodeScope
}) {
  const { t } = useI18n()
  // Same query keys the chart panels use — React Query dedupes the fetches.
  const queries = [
    proxySeriesQuery('proxy.requests', window, scope),
    proxySeriesQuery('proxy.requests_5xx', window, scope),
    proxySeriesQuery('proxy.request_duration_p95_ms', window, scope),
    // Destination split — same options the "Requests by destination"
    // panel uses, so React Query dedupes the fetches.
    proxySeriesQuery('proxy.requests_project', window, scope),
    proxySeriesQuery('proxy.requests_console', window, scope),
    proxySeriesQuery('proxy.requests_other', window, scope),
  ]
  useWindowMoves(queries.map((q) => q.queryKey))
  const [requests, errors5xx, p95, destProject, destConsole, destOther] =
    useQueries({ queries })

  const totalRequests = (requests.data ?? []).reduce(
    (acc, p) => acc + (p.value ?? 0),
    0
  )
  const total5xx = (errors5xx.data ?? []).reduce(
    (acc, p) => acc + (p.value ?? 0),
    0
  )
  const latestP95 = [...(p95.data ?? [])]
    .reverse()
    .find((p) => p.value != null)?.value

  const hasRequests = !requests.isPending && !requests.isError

  // Muted destination split under Total requests — only when we have traffic
  // and all three destination series loaded (they always sum to
  // proxy.requests on the backend).
  const sumSeries = (q: typeof destProject | undefined) =>
    (q?.data ?? []).reduce((acc, p) => acc + (p.value ?? 0), 0)
  const destsReady = [destProject, destConsole, destOther].every(
    (q) => !q.isPending && !q.isError
  )
  const destSplit =
    hasRequests && destsReady && totalRequests > 0
      ? (() => {
          const pct = (n: number) => Math.round((n / totalRequests) * 100)
          return t('proxyMetrics.stats.destSplit', {
            service: pct(sumSeries(destProject)),
            console: pct(sumSeries(destConsole)),
            other: pct(sumSeries(destOther)),
          })
        })()
      : null

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatCard
        title={t('proxyMetrics.stats.requestsPerSec')}
        isPending={requests.isPending}
        value={
          hasRequests
            ? `${(totalRequests / window.durationSeconds).toFixed(2)}/s`
            : null
        }
      />
      <StatCard
        title={t('proxyMetrics.stats.totalRequests')}
        isPending={requests.isPending}
        value={hasRequests ? formatCount(totalRequests) : null}
        sub={destSplit}
      />
      <StatCard
        title={t('proxyMetrics.stats.errorRate')}
        isPending={requests.isPending || errors5xx.isPending}
        value={
          hasRequests && !errors5xx.isError && totalRequests > 0
            ? formatPercent((total5xx / totalRequests) * 100)
            : null
        }
      />
      <StatCard
        title={t('proxyMetrics.stats.p95Latency')}
        isPending={p95.isPending}
        value={latestP95 != null ? formatMs(latestP95) : null}
      />
    </div>
  )
}

/** Filtered stats — computed from the proxy-log time buckets. */
function FilteredSummaryStats({
  window,
  filter,
}: {
  window: ResolvedProxyWindow
  filter: ProxyFilter
}) {
  const { t } = useI18n()
  const q = useBucketStats(window, filter)
  const stats = q.data?.stats ?? []

  const totalRequests = stats.reduce((acc, b) => acc + b.request_count, 0)
  const totalErrors = stats.reduce((acc, b) => acc + b.error_count, 0)
  const latestP95 = [...stats]
    .reverse()
    .find((b) => b.request_count > 0)?.p95_response_time_ms

  const ok = !q.isPending && !q.isError

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatCard
        title={t('proxyMetrics.stats.requestsPerSec')}
        isPending={q.isPending}
        value={
          ok ? `${(totalRequests / window.durationSeconds).toFixed(2)}/s` : null
        }
      />
      <StatCard
        title={t('proxyMetrics.stats.totalRequests')}
        isPending={q.isPending}
        value={ok ? formatCount(totalRequests) : null}
      />
      <StatCard
        title={t('proxyMetrics.stats.clientAndServerErrorRate')}
        isPending={q.isPending}
        value={
          ok && totalRequests > 0
            ? formatPercent((totalErrors / totalRequests) * 100)
            : null
        }
      />
      <StatCard
        title={t('proxyMetrics.stats.p95Latency')}
        isPending={q.isPending}
        value={ok && latestP95 != null ? formatMs(latestP95) : null}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Filter bar (project + environment selects)
// ---------------------------------------------------------------------------

const ALL_SENTINEL = 'all'

function FilterBar({
  filter,
  onChange,
}: {
  filter: ProxyFilter
  onChange: (f: ProxyFilter) => void
}) {
  const { t } = useI18n()
  const environmentsQ = useQuery({
    ...getEnvironmentsOptions({
      path: { project_id: filter.projectId ?? 0 },
    }),
    enabled: filter.projectId != null,
    staleTime: 60_000,
  })

  const environments = environmentsQ.data ?? []

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <ProjectSelect
        ariaLabel={t('proxyMetrics.filter.serviceAria')}
        value={filter.projectId}
        onValueChange={(projectId) =>
          onChange({ projectId, environmentId: null })
        }
      />
      {filter.projectId != null && (
        <Select
          value={
            filter.environmentId != null
              ? String(filter.environmentId)
              : ALL_SENTINEL
          }
          onValueChange={(v) =>
            onChange({
              ...filter,
              environmentId: v === ALL_SENTINEL ? null : Number(v),
            })
          }
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue
              placeholder={t('proxyMetrics.filter.allEnvironments')}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SENTINEL}>
              {t('proxyMetrics.filter.allEnvironments')}
            </SelectItem>
            {environments.map((e) => (
              <SelectItem key={e.id} value={String(e.id)}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Traffic by project (proxy-log request stats per project)
// ---------------------------------------------------------------------------

/** One table row: project identity joined with its proxy-log health stats. */
type ProjectTrafficRow = {
  project_id: number
  project_name: string
  total_requests: number
  total_errors: number
  error_rate: number
  avg_response_time_ms: number
  status: string
}

type TrafficSortKey =
  | 'project_name'
  | 'total_requests'
  | 'total_errors'
  | 'error_rate'
  | 'avg_response_time_ms'
  | 'status'

const TRAFFIC_COLUMNS: {
  key: TrafficSortKey
  labelKey: TranslationKey
  numeric: boolean
  secondary: boolean
}[] = [
  {
    key: 'project_name',
    labelKey: 'proxyMetrics.traffic.columns.service',
    numeric: false,
    secondary: false,
  },
  {
    key: 'total_requests',
    labelKey: 'proxyMetrics.traffic.columns.requests',
    numeric: true,
    secondary: false,
  },
  {
    key: 'total_errors',
    labelKey: 'proxyMetrics.traffic.columns.errors',
    numeric: true,
    secondary: true,
  },
  {
    key: 'error_rate',
    labelKey: 'proxyMetrics.traffic.columns.errorRate',
    numeric: true,
    secondary: false,
  },
  {
    key: 'avg_response_time_ms',
    labelKey: 'proxyMetrics.traffic.columns.avgLatency',
    numeric: true,
    secondary: true,
  },
  {
    key: 'status',
    labelKey: 'proxyMetrics.traffic.columns.status',
    numeric: false,
    secondary: false,
  },
]

const STATUS_STYLES: Record<string, { dot: string; text: string }> = {
  healthy: {
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-600',
  },
  degraded: { dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-600' },
  down: { dot: 'bg-red-500', text: 'text-red-700 dark:text-red-600' },
  unknown: { dot: 'bg-muted-foreground/40', text: 'text-muted-foreground' },
}

const STATUS_LABEL_KEYS: Record<string, TranslationKey> = {
  healthy: 'proxyMetrics.traffic.status.healthy',
  degraded: 'proxyMetrics.traffic.status.degraded',
  down: 'proxyMetrics.traffic.status.down',
  unknown: 'proxyMetrics.traffic.status.unknown',
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n()
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.unknown
  const labelKey = STATUS_LABEL_KEYS[status]
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${style.text}`}>
      <span className={`inline-block h-2 w-2 rounded-full ${style.dot}`} />
      {labelKey ? t(labelKey) : status}
    </span>
  )
}

const TRAFFIC_PAGE_SIZE = 20

function TrafficByProject({
  window,
  filter,
}: {
  window: ResolvedProxyWindow
  filter: ProxyFilter
}) {
  const { t } = useI18n()
  const [sortKey, setSortKey] = useState<TrafficSortKey>('total_requests')
  const [sortDesc, setSortDesc] = useState(true)
  const [page, setPage] = useState(1)
  const { startIso, endIso } = window

  // Defer fetching until the card is actually scrolled into view — on the
  // unfiltered view it sits below the node metrics panels, so a page load
  // that never scrolls this far shouldn't pay for it.
  const containerRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const node = containerRef.current
    if (!node || visible) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px 0px', threshold: 0 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])

  // Reset to page 1 when the project filter changes, without an extra
  // render-then-effect round trip (react.dev/learn/you-might-not-need-an-effect).
  const [prevFilterProjectId, setPrevFilterProjectId] = useState(
    filter.projectId
  )
  if (filter.projectId !== prevFilterProjectId) {
    setPrevFilterProjectId(filter.projectId)
    setPage(1)
  }

  const isFilteredToOneProject = filter.projectId != null

  // Filtered to one project: fetch that project directly instead of paging
  // through the full list looking for it. Unfiltered: page through projects
  // TRAFFIC_PAGE_SIZE at a time instead of pulling up to 100 at once.
  const singleProjectQ = useQuery({
    ...getProjectOptions({ path: { id: filter.projectId ?? 0 } }),
    enabled: visible && isFilteredToOneProject,
  })
  const projectsPageQ = useQuery({
    ...getProjectsOptions({ query: { page, per_page: TRAFFIC_PAGE_SIZE } }),
    enabled: visible && !isFilteredToOneProject,
    staleTime: 60_000,
  })

  const projects = isFilteredToOneProject
    ? singleProjectQ.data
      ? [singleProjectQ.data]
      : []
    : (projectsPageQ.data?.projects ?? [])
  const total = projectsPageQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / TRAFFIC_PAGE_SIZE))

  const idsParam = projects.map((p) => p.id).join(',')
  const healthQ = useWindowQuery({
    ...getProjectsHealthOptions({
      query: {
        project_ids: idsParam,
        start_time: startIso,
        end_time: endIso,
      },
    }),
    enabled: visible && projects.length > 0,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })

  const health = healthQ.data?.projects ?? {}
  const rows: ProjectTrafficRow[] = projects.map((p) => {
    const h = health[String(p.id)]
    return {
      project_id: p.id,
      project_name: p.name,
      total_requests: h?.total_requests ?? 0,
      total_errors: h?.total_errors ?? 0,
      error_rate: h?.error_rate ?? 0,
      avg_response_time_ms: h?.avg_response_time_ms ?? 0,
      status: h?.status ?? 'unknown',
    }
  })

  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey]
    const bv = b[sortKey]
    const cmp =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av ?? '').localeCompare(String(bv ?? ''))
    return sortDesc ? -cmp : cmp
  })

  const onSort = (key: TrafficSortKey) => {
    if (key === sortKey) {
      setSortDesc((d) => !d)
    } else {
      setSortKey(key)
      setSortDesc(true)
    }
  }

  const isLoadingProjects = isFilteredToOneProject
    ? singleProjectQ.isPending
    : projectsPageQ.isPending
  const hasError =
    (isFilteredToOneProject ? singleProjectQ.isError : projectsPageQ.isError) ||
    healthQ.isError
  const isPending =
    !visible || isLoadingProjects || (projects.length > 0 && healthQ.isPending)

  return (
    <Card ref={containerRef}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">
          {t('proxyMetrics.traffic.title')}
        </CardTitle>
        <CardDescription>
          {t('proxyMetrics.traffic.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : hasError ? (
          <div className="py-8 text-center text-sm text-rose-700 dark:text-rose-500">
            {t('proxyMetrics.traffic.loadError')}
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t('proxyMetrics.traffic.empty')}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table className="min-w-[480px]">
                <TableHeader>
                  <TableRow>
                    {TRAFFIC_COLUMNS.map((col) => (
                      <TableHead
                        key={col.key}
                        className={
                          (col.numeric ? 'text-right ' : '') +
                          (col.secondary ? 'hidden md:table-cell' : '')
                        }
                      >
                        <button
                          type="button"
                          onClick={() => onSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          {t(col.labelKey)}
                          {sortKey === col.key && (
                            <span aria-hidden>{sortDesc ? '↓' : '↑'}</span>
                          )}
                        </button>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((row) => (
                    <TableRow
                      key={row.project_id}
                      className={
                        row.total_requests === 0 ? 'text-muted-foreground' : ''
                      }
                    >
                      <TableCell className="font-medium">
                        {row.project_name}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCount(row.total_requests)}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {formatCount(row.total_errors)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPercent(row.error_rate)}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {formatMs(row.avg_response_time_ms)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={row.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {!isFilteredToOneProject && total > TRAFFIC_PAGE_SIZE && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  {t('proxyMetrics.traffic.previous')}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {t('proxyMetrics.traffic.pageOf', { page, totalPages })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  {t('proxyMetrics.traffic.next')}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProxyMetrics() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [range, setRange] = useState<ProxyRangeValue>('1h')
  const [customRange, setCustomRange] = useState<DateRange | undefined>()
  const [filter, setFilter] = useState<ProxyFilter>({
    projectId: null,
    environmentId: null,
  })
  const [windowMoves, moveWindow] = useReducer((n: number) => n + 1, 0)
  const resolved = useResolvedWindow(range, customRange, windowMoves)
  const isFiltered = filter.projectId != null
  const tooWide = proxyWindowTooWide(resolved, isFiltered)
  const maxDays = isFiltered
    ? PROXY_MAX_WINDOW_DAYS_SCOPED
    : PROXY_MAX_WINDOW_DAYS

  useEffect(() => {
    setBreadcrumbs([{ label: t('proxyMetrics.title') }])
  }, [setBreadcrumbs, t])

  usePageTitle(t('proxyMetrics.title'))

  // Node metrics need settings:read, which only instance administrators hold.
  // Everyone else gets one explanation instead of 26 refused series queries.
  const canReadNodeMetrics = useIsInstanceAdmin()
  // ADR 061: one node, or all of them. Hidden with only the control plane.
  const nodes = useMetricNodeScope(canReadNodeMetrics)

  return (
    <div className="flex-1 overflow-auto">
      <PageContainer innerClassName="space-y-6">
        <PageHeader
          title={t('proxyMetrics.title')}
          description={t('proxyMetrics.description')}
          actions={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <RefreshButton
                queryKeys={[
                  queryKeyPrefix(nodeMetricsGetClusterRangeQueryKey),
                  queryKeyPrefix(nodeMetricsGetRangeQueryKey),
                  queryKeyPrefix(getTimeBucketStatsQueryKey),
                  queryKeyPrefix(getProjectsHealthQueryKey),
                  queryKeyPrefix(getProjectsQueryKey, {
                    query: { per_page: TRAFFIC_PAGE_SIZE },
                  }),
                ]}
                onRefresh={moveWindow}
              />
              {/* Per-project views read the control plane's request logs,
                  so the node choice only applies to the unfiltered view. */}
              {!isFiltered && canReadNodeMetrics && (
                <NodeScopeSelect
                  options={nodes.options}
                  scope={nodes.scope}
                  onChange={nodes.setScope}
                />
              )}
              <FilterBar filter={filter} onChange={setFilter} />
              <DateTimeRange
                value={{
                  from: resolved.startIso,
                  to: resolved.endIso,
                  preset: range === '24h' ? '1d' : range,
                }}
                maxRangeDays={maxDays}
                onChange={(next) => {
                  setRange(next.preset === '1d' ? '24h' : next.preset)
                  setCustomRange({
                    from: new Date(next.from),
                    to: new Date(next.to),
                  })
                }}
              />
            </div>
          }
        />

        {tooWide ? (
          <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            {isFiltered
              ? t('proxyMetrics.windowTooWideFiltered', { maxDays })
              : t('proxyMetrics.windowTooWide', { maxDays })}
          </p>
        ) : isFiltered ? (
          <>
            <FilteredSummaryStats window={resolved} filter={filter} />
            <FilteredCharts window={resolved} filter={filter} />
          </>
        ) : !canReadNodeMetrics ? (
          <NodeMetricsAccessDenied />
        ) : !nodes.ready ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            <NodeReportingNotice
              scope={nodes.scope}
              options={nodes.options}
              statuses={nodes.statuses}
            />
            <NodeSummaryStats window={resolved} scope={nodes.scope} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {NODE_PANELS.map((panel) => (
                <NodeMetricPanel
                  key={panel.id}
                  panel={panel}
                  window={resolved}
                  scope={nodes.scope}
                />
              ))}
            </div>
            <div>
              <h3 className="text-lg font-semibold tracking-tight">
                {t('proxyMetrics.fdSection.title')}
              </h3>
              <p className="mb-4 text-sm text-muted-foreground">
                {t('proxyMetrics.fdSection.descriptionPrefix')}
                <Link
                  to="/monitoring/rules"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {t('proxyMetrics.fdSection.linkText')}
                </Link>
                {t('proxyMetrics.fdSection.descriptionSuffix')}
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {FD_PANELS.map((panel) => (
                  <NodeMetricPanel
                    key={panel.id}
                    panel={panel}
                    window={resolved}
                    scope={nodes.scope}
                    emptyText={t('proxyMetrics.fdSection.empty')}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {!tooWide && <TrafficByProject window={resolved} filter={filter} />}
      </PageContainer>
    </div>
  )
}
