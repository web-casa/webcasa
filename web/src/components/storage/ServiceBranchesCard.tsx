// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  AlertTriangle,
  Clock,
  Database,
  GitBranch,
  Loader2,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface BranchSummary {
  service_id: number
  service_name: string
  service_type: string
  service_status: string
  parent_service_id: number
  parent_service_name?: string | null
  branch_name: string
  clone_mode: string
  expires_at?: string | null
  created_at: string
}

interface BranchOverview {
  service_id: number
  service_type: string
  supported: boolean
  unsupported_reason?: string | null
  current_branch?: BranchSummary | null
  child_branches: BranchSummary[]
}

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

interface ServiceBranchesCardProps {
  serviceId: number
  serviceType: string
  serviceStatus: string
}

function formatExpiry(iso: string | null | undefined, isZh: boolean): string {
  if (!iso) return isZh ? '永久保留' : 'Permanent'
  const diffMs = new Date(iso).getTime() - Date.now()
  if (diffMs <= 0) return isZh ? '即将回收' : 'Expiring soon'
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return isZh ? `剩余 ${mins} 分钟` : `${mins}m left`
  const hrs = Math.floor(mins / 60)
  if (hrs < 48) return isZh ? `剩余 ${hrs} 小时` : `${hrs}h left`
  const days = Math.floor(hrs / 24)
  return isZh ? `剩余 ${days} 天` : `${days}d left`
}

export function ServiceBranchesCard(props: ServiceBranchesCardProps) {
  if (props.serviceType !== 'postgres' && props.serviceType !== 'mariadb') {
    return null
  }
  return <ServiceBranchesCardInner key={props.serviceId} {...props} />
}

function ServiceBranchesCardInner({
  serviceId,
  serviceType,
  serviceStatus,
}: ServiceBranchesCardProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const queryClient = useQueryClient()

  const queryKey = ['external-service-branches', serviceId]
  const { data, isLoading } = useQuery({
    queryKey,
    enabled: serviceType === 'postgres' || serviceType === 'mariadb',
    queryFn: async () => {
      const res = await client.get<BranchOverview>({
        url: '/external-services/{id}/branches',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error('Failed to load database branches')
      }
      return res.data
    },
  })

  const [branchName, setBranchName] = useState('')
  const [cloneMode, setCloneMode] = useState<'full' | 'schema_only'>('full')
  const [ttlOption, setTtlOption] = useState<string>('1440')

  const [showReadonly, setShowReadonly] = useState(false)
  const [sqlText, setSqlText] = useState('SELECT 1 AS ok')
  const [queryResult, setQueryResult] = useState<ReadonlyQueryResult | null>(null)
  const [schemaOverview, setSchemaOverview] = useState<SchemaOverview | null>(null)

  const trimmedBranch = branchName.trim().toLowerCase()
  const branchNameValid =
    trimmedBranch.length >= 1 &&
    trimmedBranch.length <= 32 &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(trimmedBranch)

  const createBranchMutation = useMutation({
    mutationFn: async () => {
      const ttl = ttlOption === 'permanent' ? null : Number.parseInt(ttlOption, 10)
      const res = await client.post<BranchSummary>({
        url: '/external-services/{id}/branches',
        path: { id: serviceId },
        body: {
          branch_name: branchName.trim(),
          clone_mode: cloneMode,
          ttl_minutes: ttl,
        },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '创建数据库分支失败'
              : 'Failed to create database branch'
        throw new Error(detail)
      }
      return res.data
    },
    onSuccess: (created) => {
      setBranchName('')
      void queryClient.invalidateQueries({ queryKey })
      toast.success(
        isZh
          ? `分支 ${created.service_name} 已克隆就绪`
          : `Branch ${created.service_name} cloned and ready`
      )
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const extendMutation = useMutation({
    mutationFn: async (addMinutes: number) => {
      const res = await client.post<BranchSummary>({
        url: '/external-services/{id}/branch/extend',
        path: { id: serviceId },
        body: { add_minutes: addMinutes },
      })
      if (res.error || !res.data) {
        throw new Error(isZh ? '延长 TTL 失败' : 'Failed to extend TTL')
      }
      return res.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey })
      toast.success(isZh ? '分支有效期已延长 24 小时' : 'Branch TTL extended by 24h')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const promoteMutation = useMutation({
    mutationFn: async () => {
      const res = await client.post<BranchSummary>({
        url: '/external-services/{id}/branch/promote',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error(isZh ? '升级为永久库失败' : 'Failed to promote branch')
      }
      return res.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey })
      toast.success(isZh ? '已升级为永久独立数据库' : 'Branch promoted to permanent')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const readonlyQueryMutation = useMutation({
    mutationFn: async () => {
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
      const res = await client.get<SchemaOverview>({
        url: '/external-services/{id}/schema-overview',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error(isZh ? '读取表结构失败' : 'Failed to load schema overview')
      }
      return res.data
    },
    onSuccess: (res) => setSchemaOverview(res),
    onError: (err: Error) => toast.error(err.message),
  })

  if (serviceType !== 'postgres' && serviceType !== 'mariadb') {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <GitBranch className="h-4 w-4 text-primary" />
              <span>
                {isZh
                  ? '数据库分支（Branching & TTL）与 AI 只读沙箱'
                  : 'Database Branching (TTL) & AI Read-Only Sandbox'}
              </span>
              {data?.current_branch && (
                <Badge variant="secondary">
                  {isZh
                    ? `分支：${data.current_branch.branch_name}`
                    : `Branch: ${data.current_branch.branch_name}`}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {isZh
                ? '一键克隆隔离的 PR/测试/AI 分支库并自动按 TTL 回收；同时为 MCP/AI 提供由数据库引擎强制执行的 READ ONLY 查询接口。'
                : 'Clone isolated preview/AI database branches with automatic TTL reaping, plus engine-enforced READ ONLY SQL & schema introspection for MCP agents.'}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowReadonly((v) => !v)}
          >
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
            {showReadonly
              ? isZh
                ? '收起只读 SQL 验证台'
                : 'Hide Read-Only SQL'
              : isZh
                ? 'AI 强制只读 SQL 验证台'
                : 'AI Read-Only SQL'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{isZh ? '加载分支状态…' : 'Loading branch status…'}</span>
          </div>
        ) : data && !data.supported ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{isZh ? '当前服务不支持分支' : 'Branching Unavailable'}</AlertTitle>
            <AlertDescription>{data.unsupported_reason}</AlertDescription>
          </Alert>
        ) : (
          <>
            {data?.current_branch && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/30 p-3">
                <div className="space-y-0.5 text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <span>
                      {isZh ? '派生自主库：' : 'Branched from:'}{' '}
                      <Link
                        to={`/storage/${data.current_branch.parent_service_id}`}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {data.current_branch.parent_service_name ??
                          `#${data.current_branch.parent_service_id}`}
                      </Link>
                    </span>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {data.current_branch.clone_mode}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{formatExpiry(data.current_branch.expires_at, isZh)}</span>
                  </div>
                </div>
                {data.current_branch.expires_at && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={extendMutation.isPending}
                      onClick={() => extendMutation.mutate(1440)}
                    >
                      {isZh ? '延长 +24h' : 'Extend +24h'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={promoteMutation.isPending}
                      onClick={() => promoteMutation.mutate()}
                    >
                      <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                      {isZh ? '升级为永久库' : 'Promote Permanent'}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor={`branch-name-${serviceId}`}>
                  {isZh ? '新分支标识（小写字母/数字/短横线）' : 'New Branch Name'}
                </Label>
                <Input
                  id={`branch-name-${serviceId}`}
                  placeholder="pr-42"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`branch-mode-${serviceId}`}>
                  {isZh ? '克隆模式' : 'Clone Mode'}
                </Label>
                <select
                  id={`branch-mode-${serviceId}`}
                  className="flex h-9 w-full min-w-[168px] rounded-md border border-input bg-background py-1 pl-3 pr-8 text-sm shadow-xs"
                  value={cloneMode}
                  onChange={(e) =>
                    setCloneMode(e.target.value === 'schema_only' ? 'schema_only' : 'full')
                  }
                >
                  <option value="full">{isZh ? '全量数据 (full)' : 'Full (schema + data)'}</option>
                  <option value="schema_only">
                    {isZh ? '仅表结构 (schema_only)' : 'Schema Only'}
                  </option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`branch-ttl-${serviceId}`}>
                  {isZh ? '自动过期 TTL' : 'Auto-Expire TTL'}
                </Label>
                <select
                  id={`branch-ttl-${serviceId}`}
                  className="flex h-9 w-full min-w-[180px] rounded-md border border-input bg-background py-1 pl-3 pr-8 text-sm shadow-xs"
                  value={ttlOption}
                  onChange={(e) => setTtlOption(e.target.value)}
                >
                  <option value="60">{isZh ? '1 小时后自动销毁' : '1 hour'}</option>
                  <option value="360">{isZh ? '6 小时后自动销毁' : '6 hours'}</option>
                  <option value="1440">{isZh ? '24 小时后自动销毁' : '24 hours'}</option>
                  <option value="10080">{isZh ? '7 天后自动销毁' : '7 days'}</option>
                  <option value="permanent">{isZh ? '永久保留' : 'Permanent'}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={
                  createBranchMutation.isPending ||
                  !branchNameValid ||
                  serviceStatus !== 'running'
                }
                onClick={() => createBranchMutation.mutate()}
              >
                {createBranchMutation.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                {isZh ? '创建隔离分支库' : 'Create Isolated Branch'}
              </Button>
            </div>

            {data && data.child_branches.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  {isZh
                    ? `已派生的子分支 (${data.child_branches.length})`
                    : `Child Branches (${data.child_branches.length})`}
                </Label>
                <div className="divide-y rounded-md border">
                  {data.child_branches.map((b) => (
                    <div
                      key={b.service_id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Database className="h-3.5 w-3.5 text-muted-foreground" />
                        <Link
                          to={`/storage/${b.service_id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {b.service_name}
                        </Link>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {b.branch_name}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {b.clone_mode}
                        </Badge>
                      </div>
                      <span className="text-muted-foreground">
                        {formatExpiry(b.expires_at, isZh)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {showReadonly && (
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
                    disabled={schemaMutation.isPending || serviceStatus !== 'running'}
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
                  disabled={readonlyQueryMutation.isPending || serviceStatus !== 'running'}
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
                                    <span className="text-muted-foreground">NULL</span>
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
                              ({t.columns.map((c) => `${c.name}:${c.data_type}`).join(', ')})
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
