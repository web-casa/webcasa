// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Database,
  Gauge,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

interface SeqScanCandidate {
  schema: string
  table: string
  seq_scan: number
  idx_scan: number
  live_tuples: number
  advisory: string
}

interface UnusedIndexCandidate {
  schema: string
  table: string
  index_name: string
  index_size_bytes: number
  suggested_sql: string
  advisory: string
}

interface BloatCandidate {
  schema: string
  table: string
  live_tuples: number
  dead_tuples: number
  dead_tuple_ratio: number
  suggested_sql: string
}

interface SlowQueryAggregateSummary {
  pg_stat_statements_available: boolean
  total_queries_tracked: number
  queries_over_100ms_count: number
  max_mean_exec_time_ms: number
}

interface PgPerformanceAdvisorReport {
  service_id: number
  database: string
  cache_hit_ratio: number
  stats_reset_at?: string | null
  active_connections: number
  deadlocks: number
  temp_bytes: number
  high_seq_scan_tables: SeqScanCandidate[]
  unused_indexes: UnusedIndexCandidate[]
  bloat_candidates: BloatCandidate[]
  slow_query_summary: SlowQueryAggregateSummary
}

class AdvisorHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function fetchAdvisor(serviceId: number): Promise<PgPerformanceAdvisorReport> {
  const resp = await fetch(`/api/external-services/${serviceId}/performance-advisor`, {
    credentials: 'include',
  })
  const text = await resp.text()
  let parsed: Record<string, unknown> | null = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }
  if (!resp.ok) {
    const msg =
      (typeof parsed?.detail === 'string' && parsed.detail) ||
      (typeof parsed?.title === 'string' && parsed.title) ||
      `HTTP ${resp.status}`
    throw new AdvisorHttpError(resp.status, msg)
  }
  return parsed as unknown as PgPerformanceAdvisorReport
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}

interface Props {
  serviceId: number
  serviceType: string
  serviceStatus: string
}

export function ServicePerformanceAdvisorCard({
  serviceId,
  serviceType,
  serviceStatus,
}: Props) {
  const { locale } = useI18n()
  const isZh = locale.startsWith('zh')
  const [copiedSql, setCopiedSql] = useState<string | null>(null)
  const isRunning = serviceStatus === 'running'

  const { data, isLoading, isFetching, error, refetch } =
    useQuery<PgPerformanceAdvisorReport>({
      queryKey: ['external-service-pg-advisor', serviceId],
      queryFn: () => fetchAdvisor(serviceId),
      enabled: serviceType === 'postgres' && isRunning,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: false,
    })

  if (serviceType !== 'postgres') {
    return null
  }

  const copySql = async (sql: string) => {
    try {
      await navigator.clipboard.writeText(sql)
      setCopiedSql(sql)
      setTimeout(() => setCopiedSql(null), 1600)
    } catch {
      toast.error('复制 SQL 失败')
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gauge className="h-4 w-4 text-primary" />
              PostgreSQL 性能体检与索引顾问
            </CardTitle>
            <CardDescription>
              只读分析缓存命中率、高顺序扫描表、零使用索引与表膨胀（同步开放给 MCP 供 AI 自动诊断，不暴露任何原始 SQL 文本）
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={!isRunning || isFetching}
            onClick={() => refetch()}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
            重新体检
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isRunning ? (
          <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            请先启动 PostgreSQL 服务后再运行性能体检。
          </div>
        ) : isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在采集系统统计视图…
          </div>
        ) : error ? (
          error instanceof AdvisorHttpError && error.status === 400 ? (
            <div className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
              当前实例暂不支持本地性能体检：{error.message}
            </div>
          ) : (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
              {(error as Error).message}
            </div>
          )
        ) : data ? (
          <>
            {/* Overview metrics */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">缓存命中率</div>
                <div className="mt-1 text-lg font-semibold">
                  {(data.cache_hit_ratio * 100).toFixed(2)}%
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">当前活跃连接</div>
                <div className="mt-1 text-lg font-semibold">
                  {data.active_connections}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">死锁 / 临时溢出</div>
                <div className="mt-1 text-sm font-medium">
                  {data.deadlocks} 次 / {formatBytes(data.temp_bytes)}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">慢查询统计</div>
                <div className="mt-1 text-sm font-medium">
                  {data.slow_query_summary.pg_stat_statements_available ? (
                    <>
                      {data.slow_query_summary.queries_over_100ms_count} 条 &ge;100ms
                      <span className="ml-1 text-xs text-muted-foreground">
                        (峰值 {data.slow_query_summary.max_mean_exec_time_ms.toFixed(1)}ms)
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">未启用 pg_stat_statements</span>
                  )}
                </div>
              </div>
            </div>

            {data.stats_reset_at && (
              <div className="text-xs text-muted-foreground">
                统计计数窗口起点：{new Date(data.stats_reset_at).toLocaleString()}
              </div>
            )}

            {/* High sequential scan tables */}
            {data.high_seq_scan_tables.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Activity className="h-4 w-4 text-amber-500" />
                  高顺序扫描表（建议排查缺失索引）
                </div>
                <div className="space-y-2">
                  {data.high_seq_scan_tables.map((t) => (
                    <div
                      key={`${t.schema}.${t.table}`}
                      className="rounded-md border p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-semibold">
                          {t.schema}.{t.table}
                        </code>
                        <Badge variant="secondary">
                          seq_scan {t.seq_scan} / idx_scan {t.idx_scan} / ~{t.live_tuples} 行
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">{t.advisory}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unused indexes */}
            {data.unused_indexes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  零使用非唯一索引（请人工复核后再清理）
                </div>
                <div className="space-y-2">
                  {data.unused_indexes.map((idx) => (
                    <div
                      key={`${idx.schema}.${idx.index_name}`}
                      className="rounded-md border p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="font-semibold">
                          {idx.schema}.{idx.index_name}
                        </code>
                        <Badge variant="outline">
                          {formatBytes(idx.index_size_bytes)} · 表 {idx.table}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">{idx.advisory}</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 truncate rounded bg-muted px-2 py-1 font-mono">
                          {idx.suggested_sql}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={
                            copiedSql === idx.suggested_sql
                              ? isZh
                                ? `已复制 ${idx.schema}.${idx.index_name} 建议 SQL`
                                : `Copied SQL for ${idx.schema}.${idx.index_name}`
                              : isZh
                                ? `复制 ${idx.schema}.${idx.index_name} 建议 SQL`
                                : `Copy SQL for ${idx.schema}.${idx.index_name}`
                          }
                          onClick={() => copySql(idx.suggested_sql)}
                        >
                          {copiedSql === idx.suggested_sql ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bloat candidates */}
            {data.bloat_candidates.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Database className="h-4 w-4 text-amber-500" />
                  表膨胀告警（Dead Tuple 占比 &ge; 20%）
                </div>
                <div className="space-y-2">
                  {data.bloat_candidates.map((b) => (
                    <div
                      key={`${b.schema}.${b.table}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-xs"
                    >
                      <div>
                        <code className="font-semibold">
                          {b.schema}.{b.table}
                        </code>
                        <span className="ml-2 text-muted-foreground">
                          dead {b.dead_tuples} / live {b.live_tuples} (
                          {(b.dead_tuple_ratio * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => copySql(b.suggested_sql)}
                      >
                        {copiedSql === b.suggested_sql ? '已复制' : '复制 VACUUM SQL'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.high_seq_scan_tables.length === 0 &&
              data.unused_indexes.length === 0 &&
              data.bloat_candidates.length === 0 && (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-700 dark:text-emerald-400">
                  当前数据库统计健康：未检测到高顺序扫描大表、零使用冗余索引或显著表膨胀。
                </div>
              )}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
