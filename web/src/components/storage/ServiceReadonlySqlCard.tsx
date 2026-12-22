// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { AlertTriangle, Loader2, Play, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { client } from '@/api/client/client.gen'
import { useI18n } from '@/i18n'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

interface ReadonlyQueryResult {
  service_id: number
  service_type: string
  database: string
  columns: string[]
  rows: (string | null)[][]
  row_count: number
  truncated: boolean
  duration_ms: number
  enforcement: string
}

interface SchemaOverview {
  service_id: number
  service_type: string
  database: string
  tables: {
    schema: string
    name: string
    columns: { name: string; data_type: string; nullable: boolean }[]
  }[]
  truncated: boolean
}

export interface ServiceReadonlySqlCardProps {
  serviceId: number
  serviceType: string
  serviceStatus: string
  /** Backend-computed capability flag (`capabilities.supports_readonly_sql`). */
  supported?: boolean
  /** Reason shown when the backend marks read-only SQL unavailable. */
  unsupportedReason?: string | null
  /** Optional setup route shown as a deep link when unavailable. */
  setupPath?: string | null
}

const SQL_SERVICE_TYPES = new Set(['postgres', 'mariadb', 'mysql', 'wodenbase'])

export function ServiceReadonlySqlCard(props: ServiceReadonlySqlCardProps) {
  const isSqlEngine = SQL_SERVICE_TYPES.has(props.serviceType)
  const isSupported = props.supported ?? isSqlEngine
  const showUnavailable =
    !isSupported && (isSqlEngine || Boolean(props.setupPath))

  if (!isSupported && !showUnavailable) {
    return null
  }

  return (
    <ServiceReadonlySqlCardInner
      key={props.serviceId}
      {...props}
      isSupported={isSupported}
    />
  )
}

function ServiceReadonlySqlCardInner({
  serviceId,
  serviceStatus,
  isSupported,
  unsupportedReason,
  setupPath,
}: ServiceReadonlySqlCardProps & { isSupported: boolean }) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'

  const [sqlText, setSqlText] = useState('SELECT 1 AS ok')
  const [queryResult, setQueryResult] = useState<ReadonlyQueryResult | null>(
    null
  )
  const [schemaOverview, setSchemaOverview] = useState<SchemaOverview | null>(
    null
  )

  const readonlyQueryMutation = useMutation({
    mutationFn: async () => {
      if (!isSupported) {
        throw new Error(
          unsupportedReason ??
            (isZh
              ? '当前服务不支持只读 SQL 查询'
              : 'Read-only SQL is unavailable for this service')
        )
      }
      const res = await client.post<ReadonlyQueryResult>({
        url: '/external-services/{id}/readonly-query',
        path: { id: serviceId },
        body: { sql: sqlText, limit_rows: 100 },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '只读查询被引擎拒绝'
              : 'Read-only query rejected'
        throw new Error(detail)
      }
      return res.data
    },
    onSuccess: (res) => setQueryResult(res),
    onError: (err: Error) => toast.error(err.message),
  })

  const schemaMutation = useMutation({
    mutationFn: async () => {
      if (!isSupported) {
        throw new Error(
          unsupportedReason ??
            (isZh
              ? '当前服务不支持表结构概览'
              : 'Schema overview is unavailable for this service')
        )
      }
      const res = await client.get<SchemaOverview>({
        url: '/external-services/{id}/schema-overview',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error(
          isZh ? '读取表结构失败' : 'Failed to load schema overview'
        )
      }
      return res.data
    },
    onSuccess: (res) => setSchemaOverview(res),
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <Card>
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>
              {isZh
                ? 'AI 强制只读 SQL 与表结构浏览器'
                : 'AI Read-Only SQL Sandbox & Schema Browser'}
            </span>
          </CardTitle>
          <CardDescription>
            {isZh
              ? '为 MCP/AI 和运维排查提供由数据库引擎强制执行的 READ ONLY 查询接口与表结构概览（5s 超时，最多返回 200 行）。'
              : 'Engine-enforced READ ONLY SQL queries and schema introspection for MCP agents and diagnostics (5s timeout, max 200 rows).'}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {!isSupported ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>
              {isZh
                ? '当前实例暂不可使用只读 SQL'
                : 'Read-Only SQL Unavailable'}
            </AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                {unsupportedReason ??
                  (isZh
                    ? '当前数据库实例不支持引擎级只读 SQL 查询。'
                    : 'Engine-enforced read-only SQL is not available for this database instance.')}
              </p>
              {setupPath ? (
                <Link
                  to={setupPath}
                  className="inline-block font-medium text-primary underline-offset-4 hover:underline"
                >
                  {isZh ? '前往配置 →' : 'Configure →'}
                </Link>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium">
                {isZh
                  ? '引擎层强制只读 SQL（READ ONLY 事务 + 5s 超时 + 最多 200 行）'
                  : 'Engine-Enforced Read-Only SQL (READ ONLY tx + 5s timeout + max 200 rows)'}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  schemaMutation.isPending || serviceStatus !== 'running'
                }
                onClick={() => schemaMutation.mutate()}
              >
                {schemaMutation.isPending && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                {isZh ? '加载表结构概览' : 'Load Schema Overview'}
              </Button>
            </div>
            <Textarea
              rows={3}
              className="font-mono text-xs"
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              placeholder="SELECT table_name FROM information_schema.tables LIMIT 20"
            />
            <Button
              type="button"
              size="sm"
              disabled={
                readonlyQueryMutation.isPending || serviceStatus !== 'running'
              }
              onClick={() => readonlyQueryMutation.mutate()}
            >
              {readonlyQueryMutation.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="mr-1.5 h-3.5 w-3.5" />
              )}
              {isZh ? '执行只读查询' : 'Run Read-Only Query'}
            </Button>

            {queryResult && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="outline" className="font-mono">
                    {queryResult.enforcement}
                  </Badge>
                  <span>
                    {queryResult.row_count} rows · {queryResult.duration_ms}ms
                    {queryResult.truncated ? ' (truncated)' : ''}
                  </span>
                </div>
                <div className="max-h-56 overflow-auto rounded border bg-background">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="border-b bg-muted/50">
                      <tr>
                        {queryResult.columns.map((c) => (
                          <th key={c} className="px-2 py-1">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {queryResult.rows.map((r, idx) => (
                        <tr key={idx}>
                          {r.map((cell, ci) => (
                            <td key={ci} className="px-2 py-1">
                              {cell === null ? (
                                <span className="text-muted-foreground">
                                  NULL
                                </span>
                              ) : (
                                cell
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {schemaOverview && (
              <div className="space-y-1.5 text-xs">
                <div className="font-medium text-muted-foreground">
                  {isZh
                    ? `表结构概览（${schemaOverview.tables.length} 张表）`
                    : `Schema Overview (${schemaOverview.tables.length} tables)`}
                </div>
                <div className="max-h-48 space-y-1 overflow-auto rounded border bg-background p-2 font-mono text-[11px]">
                  {schemaOverview.tables.length === 0 ? (
                    <span className="text-muted-foreground">
                      {isZh ? '暂无用户表' : 'No user tables yet'}
                    </span>
                  ) : (
                    schemaOverview.tables.map((t) => (
                      <div key={`${t.schema}.${t.name}`}>
                        <span className="font-semibold">
                          {t.schema}.{t.name}
                        </span>
                        <span className="text-muted-foreground">
                          {' '}
                          (
                          {t.columns
                            .map((c) => `${c.name}:${c.data_type}`)
                            .join(', ')}
                          )
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
