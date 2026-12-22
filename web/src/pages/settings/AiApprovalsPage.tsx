// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  RefreshCw,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageContainer'
import {
  SshApprovalResultDialog,
  type SshApprovalResultView,
} from '@/components/servers/SshApprovalResultDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useI18n } from '@/i18n'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import {
  formatSshApprovalSummary,
  isSshApprovalFailed,
  normalizeSshApprovalSummary,
} from '@/lib/ssh-approval-format'

interface AiApprovalItem {
  id: string
  action_kind: string
  tool_name: string
  risk_tier: string
  project_id: number | null
  requested_by_user_id: number
  requested_by_key_id: number | null
  redacted_preview: unknown
  payload_sha256: string
  status: string
  expires_at: string
  decided_by_user_id: number | null
  decided_at: string | null
  result_summary: string | null
  created_at: string
  updated_at: string
}

interface AiApprovalListResponse {
  approvals: AiApprovalItem[]
  total: number
  pending_count: number
}

interface SshApprovalItem {
  id: string
  server_id: number
  server_name?: string | null
  action_type: string
  summary?: Record<string, unknown> | null
  summary_json?: string
  requested_by_user_id: number
  requested_via: string
  status: string
  result?: {
    exit_code: number
    stdout: string
    stderr: string
    truncated: boolean
  } | null
  error_message?: string | null
  expires_at: string
  created_at: string
}

interface SshApprovalListResponse {
  items?: SshApprovalItem[]
  approvals?: SshApprovalItem[]
  total?: number
}

const STATUS_FILTERS = [
  'all',
  'pending',
  'executed',
  'rejected',
  'expired',
  'failed',
] as const

type StatusFilter = (typeof STATUS_FILTERS)[number]

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    let body: Record<string, unknown> | null = null
    try {
      const parsed: unknown = await res.json()
      if (parsed && typeof parsed === 'object') {
        body = parsed as Record<string, unknown>
      }
    } catch {
      // keep status text
    }
    if (body) {
      // Preserve RFC 7807 Problem Details fields (error_code, extensions, detail)
      // so useSensitiveActionVerification / isStepUpRequired can inspect them.
      const detail =
        (typeof body.detail === 'string' && body.detail) ||
        (typeof body.title === 'string' && body.title) ||
        `HTTP ${res.status}`
      throw Object.assign(new Error(detail), body, { status: res.status })
    }
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

function statusBadgeVariant(
  status: string
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'pending':
      return 'default'
    case 'executed':
    case 'approved':
      return 'secondary'
    case 'rejected':
    case 'failed':
    case 'unknown':
      return 'destructive'
    default:
      return 'outline'
  }
}

export function AiApprovalsPage() {
  const { t } = useI18n()
  usePageTitle(t('settings.aiApprovals.title'))
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [resultApproval, setResultApproval] =
    useState<SshApprovalResultView | null>(null)

  const aiApprovalsQuery = useQuery({
    queryKey: ['ai-approvals', statusFilter],
    queryFn: () =>
      fetchJson<AiApprovalListResponse>(
        `/api/ai/approvals?status=${encodeURIComponent(statusFilter)}&page=1&page_size=50`
      ),
  })

  const sshApprovalsQuery = useQuery({
    queryKey: ['ssh-approvals', statusFilter],
    queryFn: () => {
      const statusParam =
        statusFilter === 'all'
          ? ''
          : `status=${encodeURIComponent(statusFilter)}&`
      return fetchJson<SshApprovalListResponse>(
        `/api/ssh-servers/approvals?${statusParam}page=1&page_size=50`
      )
    },
    retry: false,
  })

  const sshPendingCountQuery = useQuery({
    queryKey: ['ssh-approvals-pending-count'],
    queryFn: () =>
      fetchJson<SshApprovalListResponse>(
        '/api/ssh-servers/approvals?status=pending&page=1&page_size=1'
      ),
    retry: false,
  })

  const aiApproveMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson<AiApprovalItem>(
        `/api/ai/approvals/${encodeURIComponent(id)}/approve`,
        { method: 'POST' }
      ),
    onSuccess: () => {
      toast.success(t('settings.aiApprovals.toast.approved'))
      void queryClient.invalidateQueries({ queryKey: ['ai-approvals'] })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard-ai-approvals-pending'],
      })
    },
    onError: (err: unknown, id: string) => {
      if (handleSensitiveActionError(err, () => aiApproveMutation.mutate(id))) {
        return
      }
      toast.error(
        err instanceof Error ? err.message : t('settings.aiApprovals.toast.failed')
      )
    },
  })

  const aiRejectMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson<AiApprovalItem>(
        `/api/ai/approvals/${encodeURIComponent(id)}/reject`,
        { method: 'POST', body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      toast.success(t('settings.aiApprovals.toast.rejected'))
      void queryClient.invalidateQueries({ queryKey: ['ai-approvals'] })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard-ai-approvals-pending'],
      })
    },
    onError: (err: unknown, id: string) => {
      if (handleSensitiveActionError(err, () => aiRejectMutation.mutate(id))) {
        return
      }
      toast.error(
        err instanceof Error ? err.message : t('settings.aiApprovals.toast.failed')
      )
    },
  })

  const sshDecisionMutation = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string
      decision: 'approve' | 'reject'
    }) =>
      fetchJson<SshApprovalItem>(
        `/api/ssh-servers/approvals/${encodeURIComponent(id)}/${decision}`,
        { method: 'POST', body: JSON.stringify({}) }
      ),
    onSuccess: (data, vars) => {
      if (vars.decision === 'approve') {
        if (isSshApprovalFailed(data)) {
          const reason =
            data.error_message?.trim() ||
            data.result?.stderr?.trim() ||
            t('ssh.approval.defaultFailureReason')
          const exitCode = data.result?.exit_code
          toast.error(
            typeof exitCode === 'number'
              ? t('ssh.approval.toastFailedWithCode', {
                  code: String(exitCode),
                  reason,
                })
              : t('ssh.approval.toastFailed', { reason })
          )
        } else {
          toast.success(t('settings.aiApprovals.toast.approved'))
        }
        const normalizedSummary = normalizeSshApprovalSummary(
          data.summary,
          data.summary_json
        )
        setResultApproval({
          ...data,
          summary: normalizedSummary,
        })
      } else {
        toast.success(t('settings.aiApprovals.toast.rejected'))
      }
      void queryClient.invalidateQueries({
        queryKey: ['ssh-approvals'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['ssh-approvals-pending-count'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard-ai-approvals-pending'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard-ssh-approvals-pending'],
      })
    },
    onError: (err: unknown, vars) => {
      if (
        handleSensitiveActionError(err, () => sshDecisionMutation.mutate(vars))
      ) {
        return
      }
      toast.error(
        err instanceof Error ? err.message : t('settings.aiApprovals.toast.failed')
      )
    },
  })

  const aiRows = aiApprovalsQuery.data?.approvals ?? []
  const aiPendingCount = aiApprovalsQuery.data?.pending_count ?? 0
  const sshRows =
    sshApprovalsQuery.data?.items ?? sshApprovalsQuery.data?.approvals ?? []
  const sshPendingCount =
    statusFilter === 'pending'
      ? (sshApprovalsQuery.data?.total ?? sshRows.length)
      : (sshPendingCountQuery.data?.total ??
        sshRows.filter((row) => row.status === 'pending').length)
  const aiTotalCount = aiApprovalsQuery.data?.total ?? 0
  const sshTotalCount = sshApprovalsQuery.data?.total ?? sshRows.length
  const totalPending = aiPendingCount + sshPendingCount
  const totalRecords = aiTotalCount + sshTotalCount

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const translateStatus = (status: string) => {
    switch (status) {
      case 'pending':
        return t('settings.aiApprovals.status.pending')
      case 'approved':
        return t('settings.aiApprovals.status.approved')
      case 'executing':
        return t('settings.aiApprovals.status.executing')
      case 'executed':
        return t('settings.aiApprovals.status.executed')
      case 'rejected':
        return t('settings.aiApprovals.status.rejected')
      case 'expired':
        return t('settings.aiApprovals.status.expired')
      case 'failed':
        return t('settings.aiApprovals.status.failed')
      case 'unknown':
        return t('settings.aiApprovals.status.unknown')
      default:
        return status
    }
  }

  const translateFilter = (filter: StatusFilter) => {
    switch (filter) {
      case 'all':
        return t('settings.aiApprovals.filter.all')
      case 'pending':
        return t('settings.aiApprovals.filter.pending')
      case 'executed':
        return t('settings.aiApprovals.filter.executed')
      case 'rejected':
        return t('settings.aiApprovals.filter.rejected')
      case 'expired':
        return t('settings.aiApprovals.filter.expired')
      case 'failed':
        return t('settings.aiApprovals.filter.failed')
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title={t('settings.aiApprovals.title')}
        description={t('settings.aiApprovals.subtitle')}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void aiApprovalsQuery.refetch()
              void sshApprovalsQuery.refetch()
              void sshPendingCountQuery.refetch()
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('settings.aiApprovals.refresh')}
          </Button>
        }
      />

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t('settings.aiApprovals.stat.pending')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {totalPending}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t('settings.aiApprovals.stat.aiPending')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {aiPendingCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t('settings.aiApprovals.stat.sshPending')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {sshPendingCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t('settings.aiApprovals.stat.total')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {totalRecords}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {t('settings.aiApprovals.stat.totalBreakdown', {
                ai: String(aiTotalCount),
                ssh: String(sshTotalCount),
              })}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Guarded AI Writes */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              {t('settings.aiApprovals.section.ai')}
            </CardTitle>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((filter) => (
              <Button
                key={filter}
                size="sm"
                variant={statusFilter === filter ? 'default' : 'outline'}
                onClick={() => setStatusFilter(filter)}
              >
                {translateFilter(filter)}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {aiApprovalsQuery.isError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
              {aiApprovalsQuery.error instanceof Error
                ? aiApprovalsQuery.error.message
                : t('settings.aiApprovals.toast.failed')}
            </div>
          ) : aiRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('settings.aiApprovals.emptyAi')}
            </p>
          ) : (
            aiRows.map((item) => {
              const isExpanded = Boolean(expandedIds[item.id])
              return (
                <div
                  key={item.id}
                  className="rounded-lg border p-4 space-y-3 bg-card"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-sm font-semibold">
                          {item.tool_name}
                        </code>
                        <Badge variant={statusBadgeVariant(item.status)}>
                          {translateStatus(item.status)}
                        </Badge>
                        <Badge variant="outline">{item.risk_tier}</Badge>
                        {item.project_id !== null && (
                          <Badge variant="secondary">
                            {t('settings.aiApprovals.projectLabel', {
                              id: String(item.project_id),
                            })}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>
                          {t('settings.aiApprovals.requestedBy', {
                            userId: String(item.requested_by_user_id),
                          })}
                        </span>
                        {item.requested_by_key_id !== null && (
                          <span>
                            {t('settings.aiApprovals.keyId', {
                              keyId: String(item.requested_by_key_id),
                            })}
                          </span>
                        )}
                        <span>
                          {t('settings.aiApprovals.expiresAt', {
                            time: new Date(item.expires_at).toLocaleString(),
                          })}
                        </span>
                      </div>
                    </div>

                    {item.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          disabled={
                            aiApproveMutation.isPending ||
                            aiRejectMutation.isPending
                          }
                          onClick={() => aiApproveMutation.mutate(item.id)}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          {aiApproveMutation.isPending
                            ? t('settings.aiApprovals.approving')
                            : t('settings.aiApprovals.approveBtn')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            aiApproveMutation.isPending ||
                            aiRejectMutation.isPending
                          }
                          onClick={() => aiRejectMutation.mutate(item.id)}
                        >
                          <XCircle className="mr-1.5 h-4 w-4" />
                          {aiRejectMutation.isPending
                            ? t('settings.aiApprovals.rejecting')
                            : t('settings.aiApprovals.rejectBtn')}
                        </Button>
                      </div>
                    )}
                  </div>

                  {item.result_summary && (
                    <p className="text-xs text-muted-foreground break-all rounded bg-muted/50 px-2.5 py-1.5">
                      {item.result_summary}
                    </p>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      {t('settings.aiApprovals.previewToggle')}
                    </button>
                    {isExpanded && (
                      <pre
                        tabIndex={0}
                        className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs font-mono"
                      >
                        {JSON.stringify(item.redacted_preview, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Remote SSH Approvals (aggregated from ssh_action_approvals) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Terminal className="h-4 w-4 text-sky-500" />
            {t('settings.aiApprovals.section.ssh')}
          </CardTitle>
          <CardDescription>{t('settings.desc.aiApprovals')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sshApprovalsQuery.isError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
              {sshApprovalsQuery.error instanceof Error
                ? sshApprovalsQuery.error.message
                : t('settings.aiApprovals.toast.failed')}
            </div>
          ) : sshRows.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {statusFilter === 'pending'
                ? t('settings.aiApprovals.emptySsh')
                : t('ssh.approvalsEmptyFilter')}
            </p>
          ) : (
            sshRows.map((item) => {
              const summaryObj = normalizeSshApprovalSummary(
                item.summary,
                item.summary_json
              )
              const failed = isSshApprovalFailed(item)
              const executedOk = !failed && item.status === 'executed'
              const hasResult =
                item.result != null ||
                Boolean(item.error_message) ||
                item.status === 'executed' ||
                item.status === 'failed'
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="text-sm font-semibold">
                        {item.action_type}
                      </code>
                      <Badge
                        variant={
                          failed
                            ? 'destructive'
                            : executedOk
                              ? 'default'
                              : statusBadgeVariant(item.status)
                        }
                        className={
                          executedOk
                            ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                            : undefined
                        }
                      >
                        {translateStatus(failed ? 'failed' : item.status)}
                      </Badge>
                      <Badge variant="secondary">
                        {item.server_name ??
                          t('settings.aiApprovals.serverLabel', {
                            id: String(item.server_id),
                          })}
                      </Badge>
                      <Badge variant="outline">{item.requested_via}</Badge>
                    </div>
                    {summaryObj ? (
                      <>
                        <p className="text-sm font-medium text-foreground">
                          {formatSshApprovalSummary(
                            { ...item, summary: summaryObj },
                            t
                          )}
                        </p>
                        <details className="text-xs">
                          <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                            {t('ssh.approval.rawPayloadToggle')}
                          </summary>
                          <pre
                            tabIndex={0}
                            className="mt-1.5 max-h-48 overflow-auto rounded-md bg-muted p-2.5 font-mono text-xs whitespace-pre-wrap break-words"
                          >
                            {JSON.stringify(summaryObj, null, 2)}
                          </pre>
                        </details>
                      </>
                    ) : (
                      <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
                        {t('ssh.approval.missingSummaryWarning')}
                      </div>
                    )}
                    {item.error_message && (
                      <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs text-destructive whitespace-pre-wrap break-words">
                        {item.error_message}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      {t('settings.aiApprovals.expiresAt', {
                        time: new Date(item.expires_at).toLocaleString(),
                      })}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          disabled={sshDecisionMutation.isPending || !summaryObj}
                          onClick={() =>
                            sshDecisionMutation.mutate({
                              id: item.id,
                              decision: 'approve',
                            })
                          }
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          {t('settings.aiApprovals.approveBtn')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={sshDecisionMutation.isPending}
                          onClick={() =>
                            sshDecisionMutation.mutate({
                              id: item.id,
                              decision: 'reject',
                            })
                          }
                        >
                          <XCircle className="mr-1.5 h-4 w-4" />
                          {t('settings.aiApprovals.rejectBtn')}
                        </Button>
                      </>
                    )}
                    {hasResult && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setResultApproval({
                            ...item,
                            summary: summaryObj,
                          })
                        }
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        {t('ssh.approval.viewResult')}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
      <SshApprovalResultDialog
        approval={resultApproval}
        open={resultApproval !== null}
        onOpenChange={(open) => {
          if (!open) setResultApproval(null)
        }}
      />
      {verificationDialog}
    </div>
  )
}

export default AiApprovalsPage
