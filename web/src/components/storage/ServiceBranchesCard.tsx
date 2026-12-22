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
  Plus,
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

export interface ServiceBranchesCardProps {
  serviceId: number
  serviceType: string
  serviceStatus: string
  /** Backend-computed capability flag (`capabilities.supports_branches`). */
  supported?: boolean
  /** Backend-computed reason when branching is unavailable for this service. */
  unsupportedReason?: string | null
}

const SQL_BRANCH_ENGINES = new Set(['postgres', 'mariadb', 'mysql', 'wodenbase'])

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
  const isSupported =
    props.supported ??
    (props.serviceType === 'postgres' || props.serviceType === 'mariadb')
  if (!isSupported) {
    if (SQL_BRANCH_ENGINES.has(props.serviceType) && props.unsupportedReason) {
      return (
        <ServiceBranchesUnavailableCard reason={props.unsupportedReason} />
      )
    }
    return null
  }
  return <ServiceBranchesCardInner key={props.serviceId} {...props} />
}

function ServiceBranchesUnavailableCard({ reason }: { reason: string }) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  return (
    <Card>
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="h-4 w-4 text-muted-foreground" />
            <span>
              {isZh
                ? '数据库分支（Branching & TTL）'
                : 'Database Branching (TTL)'}
            </span>
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {isZh ? '当前服务不支持分支' : 'Branching Unavailable'}
          </AlertTitle>
          <AlertDescription>{reason}</AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  )
}

function ServiceBranchesCardInner({
  serviceId,
  serviceStatus,
}: ServiceBranchesCardProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const queryClient = useQueryClient()

  const queryKey = ['external-service-branches', serviceId]
  const { data, isLoading } = useQuery({
    queryKey,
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

  return (
    <Card>
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="h-4 w-4 text-primary" />
            <span>
              {isZh
                ? '数据库分支（Branching & TTL）'
                : 'Database Branching (TTL)'}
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
              ? '一键克隆隔离的 PR/测试/AI 分支库并自动按 TTL 回收。'
              : 'Clone isolated preview, test, or AI database branches with automatic TTL reaping.'}
          </CardDescription>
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
          </>
        )}
      </CardContent>
    </Card>
  )
}
