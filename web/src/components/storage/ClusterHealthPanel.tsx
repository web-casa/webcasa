// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Per-cluster Members table for the Postgres HA cluster detail page.
 *
 * Polls `GET /external-services/{id}/cluster-health` every 5 seconds via
 * Tanstack Query. Each row shows a member's reported state, sync state,
 * and replay lag — all read from pg_auto_failover's monitor + the current
 * primary's `pg_stat_replication`. The monitor is the source of truth so
 * we don't need to probe each member ourselves.
 *
 * If the monitor is briefly unreachable (mid-failover), the panel shows a
 * banner instead of the table. No fallback to stale data — we'd rather
 * show "monitor unreachable" than misleading green dots.
 */

import { useQuery } from '@tanstack/react-query'
import { Loader2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'

import { getClusterHealthOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ClusterProtectionResponse } from '@/api/client'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { TimeAgo } from '@/components/utils/TimeAgo'
import {
  bucketMemberHealth,
  describeProtection,
  isTransitioning,
  type ClusterMemberHealth,
  type MemberHealthBucket,
} from '@/lib/cluster-health'
import { ScrollRegion } from '@/components/ui/scroll-region'
import { useI18n, type TranslateFn } from '@/i18n'

interface Props {
  serviceId: number
  /**
   * Polling interval in ms. 5 s matches the role reconciler's tick — any
   * shorter just hammers the monitor with no extra signal. Caller can
   * disable polling for off-screen tabs by passing `false`.
   */
  refetchInterval?: number | false
}

const DOT_CLASS: Record<MemberHealthBucket, string> = {
  healthy: 'bg-emerald-500',
  degraded: 'bg-amber-500',
  down: 'bg-rose-500',
  unreachable: 'bg-zinc-500',
}

function dotLabel(bucket: MemberHealthBucket, t: TranslateFn): string {
  switch (bucket) {
    case 'healthy':
      return t('clusterHealth.health.healthy')
    case 'degraded':
      return t('clusterHealth.health.degraded')
    case 'down':
      return t('clusterHealth.health.down')
    case 'unreachable':
      return t('clusterHealth.health.unreachable')
  }
}

/** Compact "no report for X" summary for a stale row. */
function formatLastSeen(seconds: number, t: TranslateFn): string {
  if (seconds < 60)
    return t('clusterHealth.lastSeen.seconds', { count: seconds })
  if (seconds < 3600)
    return t('clusterHealth.lastSeen.minutes', {
      count: Math.floor(seconds / 60),
    })
  return t('clusterHealth.lastSeen.hours', {
    count: Math.floor(seconds / 3600),
  })
}

/** Format `replay_lag_ms` for the "Lag" column. */
function formatLag(lagMs?: number | null): string {
  if (lagMs == null) return '—'
  if (lagMs < 1) return '<1 ms'
  if (lagMs < 1000) return `${Math.round(lagMs)} ms`
  return `${(lagMs / 1000).toFixed(1)} s`
}

function syncStateBadgeVariant(
  syncState?: string | null
): 'default' | 'secondary' | 'outline' {
  switch (syncState) {
    case 'sync':
    case 'quorum':
      return 'default'
    case 'async':
      return 'outline'
    default:
      return 'secondary'
  }
}

function reportedStateBadgeVariant(
  state: string
): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (state) {
    case 'primary':
    case 'single':
      return 'default'
    case 'secondary':
      return 'secondary'
    case 'catchingup':
    case 'apply_settings':
    case 'wait_primary':
      return 'outline'
    default:
      return 'destructive'
  }
}

export function ClusterHealthPanel({
  serviceId,
  refetchInterval = 5000,
}: Props) {
  const { t } = useI18n()
  const {
    data: report,
    error,
    isLoading,
    isFetching,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    ...getClusterHealthOptions({ path: { id: serviceId } }),
    // Poll every `refetchInterval` ms regardless of focus. The cluster's
    // role can flip mid-failover and ops needs to see it immediately.
    refetchInterval,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    // Treat data as stale immediately so refetches always re-render
    // (otherwise Tanstack can short-circuit identical-looking responses).
    staleTime: 0,
  })

  // Loading skeleton on first load only — subsequent refetches keep the
  // last good data visible (no flicker).
  if (isLoading && !report) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('clusterHealth.title')}</CardTitle>
          <CardDescription>{t('clusterHealth.loading')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  // Hard error talking to the API endpoint itself (auth, 5xx, network).
  // Distinct from monitor_error which is the API succeeding but the
  // pg_auto_failover monitor being unreachable.
  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('clusterHealth.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertDescription>
              {t('clusterHealth.loadError', {
                message: clusterHealthErrorMessage(error, t),
              })}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  if (!report) return null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>{t('clusterHealth.title')}</CardTitle>
            <CardDescription>
              {refetchInterval
                ? t('clusterHealth.descriptionPolling', {
                    seconds: refetchInterval / 1000,
                  })
                : t('clusterHealth.descriptionManual')}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right text-xs text-muted-foreground">
              <div>
                {t('clusterHealth.updatedPrefix')}{' '}
                <TimeAgo
                  date={
                    dataUpdatedAt
                      ? new Date(dataUpdatedAt).toISOString()
                      : report.checked_at
                  }
                />
              </div>
              <div>
                {t('clusterHealth.monitorRtt', {
                  ms: report.monitor_response_ms,
                })}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              title={t('clusterHealth.refreshTitle')}
            >
              {isFetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span className="ml-1.5">{t('clusterHealth.refresh')}</span>
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {report.protection && (
          <ProtectionBanner protection={report.protection} />
        )}
        {report.monitor_error ? (
          <Alert variant="destructive">
            <AlertDescription>
              {t('clusterHealth.monitorUnreachable', {
                error: report.monitor_error,
              })}
            </AlertDescription>
          </Alert>
        ) : report.members.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('clusterHealth.emptyMembers')}
          </p>
        ) : (
          <ScrollRegion regionLabel={t('clusterHealth.tableScrollLabel')}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">
                    {t('clusterHealth.columns.health')}
                  </th>
                  <th className="py-2 pr-3 font-medium">
                    {t('clusterHealth.columns.node')}
                  </th>
                  <th className="py-2 pr-3 font-medium">
                    {t('clusterHealth.columns.state')}
                  </th>
                  <th className="py-2 pr-3 font-medium">
                    {t('clusterHealth.columns.sync')}
                  </th>
                  <th className="py-2 pr-3 font-medium text-right">
                    {t('clusterHealth.columns.lag')}
                  </th>
                  <th className="py-2 pr-3 font-medium text-right">
                    {t('clusterHealth.columns.quorum')}
                  </th>
                  <th className="py-2 pr-3 font-medium text-right">
                    {t('clusterHealth.columns.priority')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.members.map((m) => (
                  <MemberRow key={m.nodename} member={m} />
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        )}
      </CardContent>
    </Card>
  )
}

/** The API's problem detail, or the thrown error's message. */
function clusterHealthErrorMessage(error: unknown, t: TranslateFn): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object') {
    const problem = error as { detail?: unknown; title?: unknown }
    if (typeof problem.detail === 'string') return problem.detail
    if (typeof problem.title === 'string') return problem.title
  }
  return t('clusterHealth.unknownError')
}

/**
 * Whether a standby could take over now. A new cluster accepts SQL before
 * its first standby is `secondary`; this keeps it from looking ready.
 */
function ProtectionBanner({
  protection,
}: {
  protection: ClusterProtectionResponse
}) {
  const { t } = useI18n()
  const { tone, title, body } = describeProtection(protection, t)
  if (tone === 'unknown') return null
  if (tone === 'protected') {
    return (
      <p className="flex items-center gap-1.5 text-sm text-success-strong">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{protection.detail}</span>
      </p>
    )
  }
  return (
    <Alert variant="warning">
      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{body}</AlertDescription>
    </Alert>
  )
}

function MemberRow({ member }: { member: ClusterMemberHealth }) {
  const { t } = useI18n()
  const bucket = bucketMemberHealth(member)
  const transitioning = isTransitioning(member)
  const lastSeen = formatLastSeen(member.seconds_since_report, t)
  const dotTitle =
    bucket === 'unreachable'
      ? t('clusterHealth.member.unreachableTitle', { lastSeen })
      : dotLabel(bucket, t)
  return (
    <tr className="border-b border-border last:border-b-0">
      <td className="py-2.5 pr-3">
        <div className="flex items-center gap-2">
          <span
            role="img"
            className={`h-2.5 w-2.5 rounded-full ${DOT_CLASS[bucket]}`}
            aria-label={dotTitle}
            title={dotTitle}
          />
          <span className="sr-only">{dotTitle}</span>
        </div>
      </td>
      <td className="py-2.5 pr-3">
        <div className="flex flex-col">
          <span className="font-mono text-sm">{member.nodename}</span>
          <span className="text-xs text-muted-foreground">
            {member.nodehost}:{member.nodeport}
            {bucket === 'unreachable' && (
              <>
                {' · '}
                <span className="text-rose-700 dark:text-rose-400">
                  {t('clusterHealth.member.noReport', { lastSeen })}
                </span>
              </>
            )}
          </span>
        </div>
      </td>
      <td className="py-2.5 pr-3">
        <div className="flex items-center gap-1.5">
          {/* When stale-but-claiming-primary, strike through the badge so the
              user can see the schema's last self-report without trusting it. */}
          <Badge
            variant={reportedStateBadgeVariant(member.reported_state)}
            className={`capitalize ${
              bucket === 'unreachable' ? 'line-through opacity-60' : ''
            }`}
          >
            {member.reported_state.replace(/_/g, ' ')}
          </Badge>
          {transitioning && (
            <>
              <span
                role="img"
                className="text-muted-foreground"
                aria-label={t('clusterHealth.member.transitioningTo')}
              >
                →
              </span>
              <Badge
                variant={reportedStateBadgeVariant(member.goal_state)}
                className="capitalize"
                title={t('clusterHealth.member.goalStateTitle', {
                  state: member.goal_state,
                })}
              >
                {member.goal_state.replace(/_/g, ' ')}
              </Badge>
            </>
          )}
        </div>
      </td>
      <td className="py-2.5 pr-3">
        {member.sync_state ? (
          <Badge variant={syncStateBadgeVariant(member.sync_state)}>
            {member.sync_state}
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
      <td className="py-2.5 pr-3 text-right tabular-nums">
        {formatLag(member.replay_lag_ms)}
      </td>
      <td className="py-2.5 pr-3 text-right">
        {/*
          Quorum membership is a node *setting*, not a live signal.
          A stopped node still has `replicationquorum = true` in the
          monitor row — but it can't actually contribute to a quorum
          while it's unreachable. Show that as a hollow circle so the
          dot doesn't misrepresent live capacity.
        */}
        {bucket === 'unreachable' ? (
          <span
            className="text-muted-foreground"
            title={t('clusterHealth.member.quorumUnreachable')}
          >
            ○
          </span>
        ) : member.replication_quorum ? (
          <span
            className="text-emerald-700 dark:text-emerald-500"
            title={t('clusterHealth.member.quorumMember')}
          >
            ●
          </span>
        ) : (
          <span
            className="text-muted-foreground"
            title={t('clusterHealth.member.quorumNonMember')}
          >
            ○
          </span>
        )}
      </td>
      <td className="py-2.5 pr-3 text-right tabular-nums text-muted-foreground">
        {member.candidate_priority}
      </td>
    </tr>
  )
}
