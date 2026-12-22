// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useQuery } from '@tanstack/react-query'
import { Database, Lock, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { fetchDomainCertificateAudits } from '@/api/pqc'
import { Badge } from '@/components/ui/badge'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useNodeCapability } from '@/hooks/useNodeCapability'
import { useI18n } from '@/i18n'
import { databaseState } from '@/lib/entity-tree'
import { serverDatabasesQuery } from '@/lib/server-databases'

interface BaselineSummary {
  score: number
  passed_count: number
  total_count: number
}

interface AiApprovalsSummary {
  pending_count: number
}

interface SshApprovalsSummary {
  total: number
}

export const APPROVALS_STALE_TIME_MS = 15_000
export const APPROVALS_REFETCH_INTERVAL_MS = 30_000

export function ThreeSecondStatusBar() {
  const { t } = useI18n()
  const isAdmin = useIsInstanceAdmin()

  const baselineQuery = useQuery({
    queryKey: ['dashboard-security-baseline'],
    queryFn: async () => {
      const res = await fetch('/api/security/baseline', {
        credentials: 'include',
      })
      if (!res.ok) return null
      return (await res.json()) as BaselineSummary
    },
    enabled: isAdmin,
    staleTime: 60_000,
    retry: false,
  })

  const aiApprovalsQuery = useQuery({
    queryKey: ['dashboard-ai-approvals-pending'],
    queryFn: async () => {
      const res = await fetch(
        '/api/ai/approvals?status=pending&page=1&page_size=1',
        { credentials: 'include' }
      )
      if (!res.ok) return null
      return (await res.json()) as AiApprovalsSummary
    },
    enabled: isAdmin,
    staleTime: APPROVALS_STALE_TIME_MS,
    refetchInterval: APPROVALS_REFETCH_INTERVAL_MS,
    retry: false,
  })

  const sshApprovalsQuery = useQuery({
    queryKey: ['dashboard-ssh-approvals-pending'],
    queryFn: async () => {
      const res = await fetch(
        '/api/ssh-servers/approvals?status=pending&page=1&page_size=1',
        { credentials: 'include' }
      )
      if (!res.ok) return null
      return (await res.json()) as SshApprovalsSummary
    },
    enabled: isAdmin,
    staleTime: APPROVALS_STALE_TIME_MS,
    refetchInterval: APPROVALS_REFETCH_INTERVAL_MS,
    retry: false,
  })

  const pqcQuery = useQuery({
    queryKey: ['domains-certificate-audit-summary'],
    queryFn: () => fetchDomainCertificateAudits(1, 1),
    staleTime: 60_000,
    retry: false,
  })

  const servicesQuery = useQuery({
    ...serverDatabasesQuery(),
    staleTime: 60_000,
    retry: false,
  })

  const capabilityQuery = useNodeCapability()

  const score = baselineQuery.data?.score
  const schedulable = capabilityQuery.data?.schedulable
  const servicesLoaded =
    !servicesQuery.isPending &&
    !servicesQuery.isError &&
    servicesQuery.data !== undefined
  const services = servicesLoaded ? servicesQuery.data : []
  const servicesCount = services.length
  const runningCount = services.filter(
    (s) => databaseState(s.status)?.tone === 'ok'
  ).length

  let databasesText = '—'
  if (servicesLoaded) {
    if (servicesCount > 0) {
      databasesText =
        runningCount === servicesCount
          ? t('dashboard.statusBar.databasesActive', {
              count: String(servicesCount),
            })
          : t('dashboard.statusBar.databasesPartialActive', {
              running: String(runningCount),
              total: String(servicesCount),
            })
    } else if (schedulable === false) {
      databasesText = t('dashboard.statusBar.databasesRequiresWorker')
    } else if (schedulable === true) {
      databasesText = t('dashboard.statusBar.databasesReadyToProvision')
    }
  }
  const pendingAi = aiApprovalsQuery.data?.pending_count
  const pendingSsh = sshApprovalsQuery.data?.total
  const aiFailed = aiApprovalsQuery.isError || aiApprovalsQuery.data === null
  const sshFailed = sshApprovalsQuery.isError || sshApprovalsQuery.data === null
  const hasBoth = pendingAi !== undefined && pendingSsh !== undefined
  const hasAnyLoaded = pendingAi !== undefined || pendingSsh !== undefined
  const knownTotal = (pendingAi ?? 0) + (pendingSsh ?? 0)

  let totalDisplay = '—'
  let showActionRequired = false
  let breakdownDisplay: string | null = null

  if (hasBoth) {
    totalDisplay = String(knownTotal)
    showActionRequired = knownTotal > 0
    if (knownTotal > 0) {
      breakdownDisplay = t('dashboard.statusBar.approvalsBreakdown', {
        ai: String(pendingAi),
        ssh: String(pendingSsh),
      })
    }
  } else if (hasAnyLoaded) {
    if (knownTotal > 0) {
      totalDisplay = `${knownTotal}+`
      showActionRequired = true
    } else {
      totalDisplay = '—'
    }
    if (aiFailed || sshFailed || knownTotal > 0) {
      breakdownDisplay = t('dashboard.statusBar.approvalsBreakdown', {
        ai: pendingAi !== undefined ? String(pendingAi) : '—',
        ssh: pendingSsh !== undefined ? String(pendingSsh) : '—',
      })
    }
  }
  const pqcSummary = pqcQuery.data?.summary
  const pqcAlerts = pqcSummary
    ? pqcSummary.action_required_count + pqcSummary.attention_count
    : undefined

  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      <Link
        to="/settings/security"
        className="flex items-center justify-between rounded-lg border bg-card px-3.5 py-2.5 transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {t('dashboard.statusBar.security')}
          </div>
          <div className="text-base font-semibold tabular-nums">
            {score !== undefined ? `${score} / 100` : '—'}
          </div>
        </div>
        <ShieldCheck
          className={
            score === undefined
              ? 'h-4 w-4 text-muted-foreground shrink-0'
              : score >= 80
                ? 'h-4 w-4 text-emerald-500 shrink-0'
                : score >= 60
                  ? 'h-4 w-4 text-amber-500 shrink-0'
                  : 'h-4 w-4 text-destructive shrink-0'
          }
        />
      </Link>

      <Link
        to="/settings/ai-approvals"
        className="flex items-center justify-between rounded-lg border bg-card px-3.5 py-2.5 transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {t('dashboard.statusBar.aiApprovals')}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-base font-semibold tabular-nums">
              {totalDisplay}
            </span>
            {showActionRequired && (
              <Badge variant="default" className="text-[10px] px-1.5 py-0">
                {t('dashboard.statusBar.actionRequired')}
              </Badge>
            )}
            {breakdownDisplay !== null && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {breakdownDisplay}
              </span>
            )}
          </div>
        </div>
        <ShieldAlert
          className={
            showActionRequired
              ? 'h-4 w-4 text-amber-500 shrink-0'
              : 'h-4 w-4 text-muted-foreground shrink-0'
          }
        />
      </Link>

      <Link
        to="/settings/pqc"
        className="flex items-center justify-between rounded-lg border bg-card px-3.5 py-2.5 transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {t('dashboard.statusBar.pqc')}
          </div>
          <div className="text-sm font-semibold">
            {pqcAlerts === undefined
              ? '—'
              : pqcAlerts === 0
                ? t('dashboard.statusBar.pqcReady')
                : t('dashboard.statusBar.pqcAlerts', {
                    count: String(pqcAlerts),
                  })}
          </div>
        </div>
        <Lock className="h-4 w-4 text-sky-500 shrink-0" />
      </Link>

      <Link
        to="/storage"
        className="flex items-center justify-between rounded-lg border bg-card px-3.5 py-2.5 transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {t('dashboard.statusBar.databases')}
          </div>
          <div className="text-sm font-semibold">{databasesText}</div>
        </div>
        <Database
          className={
            !servicesLoaded
              ? 'h-4 w-4 text-muted-foreground shrink-0'
              : servicesCount > 0
                ? runningCount === servicesCount
                  ? 'h-4 w-4 text-indigo-500 shrink-0'
                  : runningCount === 0
                    ? 'h-4 w-4 text-destructive shrink-0'
                    : 'h-4 w-4 text-amber-500 shrink-0'
                : schedulable === false
                  ? 'h-4 w-4 text-amber-500 shrink-0'
                  : schedulable === true
                    ? 'h-4 w-4 text-indigo-500 shrink-0'
                    : 'h-4 w-4 text-muted-foreground shrink-0'
          }
        />
      </Link>
    </div>
  )
}
