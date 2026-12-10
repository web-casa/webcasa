// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { HelpPopover } from '@temps-sdk/ds'
import { useQuery } from '@tanstack/react-query'
import { Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  formatNodeStateLag,
  formatNodeStateStreamSummary,
  getNodeStateStatus,
  NODE_STATE_LAG_WARNING_MS,
  nodeStateStatusQueryKey,
  type NodeStateStatus,
  type NodeStateTone,
} from '@/lib/node-workload'
import { refetchUnlessRefused } from '@/lib/query-retry'
import { isForbiddenRead } from '@/lib/read-failure'

const TONE_VARIANT: Record<
  NodeStateTone,
  'success-subtle' | 'warning-subtle' | 'neutral-subtle'
> = {
  ok: 'success-subtle',
  warning: 'warning-subtle',
  off: 'neutral-subtle',
}

function Metric({
  name,
  value,
  children,
}: {
  name: string
  value: string
  children: string
}) {
  return (
    <div>
      <dt className="flex items-baseline justify-between gap-3 text-foreground">
        <span>{name}</span>
        <span className="font-medium tabular-nums">{value}</span>
      </dt>
      <dd className="text-xs">{children}</dd>
    </div>
  )
}

function StreamHelp({ status }: { status: NodeStateStatus | undefined }) {
  const { t, locale, formatNumber } = useI18n()
  return (
    <HelpPopover label={t('nodesLifecycle.stateStream.aboutLabel')} icon={Info}>
      <p>{t('nodesLifecycle.stateStream.aboutIntro')}</p>
      {status?.configured && (
        <>
          <p>{formatNodeStateStreamSummary(status, t, locale).detail}</p>
          <dl className="space-y-2">
            <Metric
              name={t('nodesLifecycle.stateStream.metricDelay')}
              value={formatNodeStateLag(status.watermark_lag_ms, t, locale)}
            >
              {t('nodesLifecycle.stateStream.metricDelayHelp', {
                seconds: formatNumber(NODE_STATE_LAG_WARNING_MS / 1000),
              })}
            </Metric>
            <Metric
              name={t('nodesLifecycle.stateStream.metricRequests')}
              value={formatNumber(status.reads)}
            >
              {t('nodesLifecycle.stateStream.metricRequestsHelp')}
            </Metric>
            <Metric
              name={t('nodesLifecycle.stateStream.metricFullRefreshes')}
              value={formatNumber(status.full_snapshots)}
            >
              {t('nodesLifecycle.stateStream.metricFullRefreshesHelp')}
            </Metric>
          </dl>
        </>
      )}
    </HelpPopover>
  )
}

/**
 * One compact line with the node state stream's status (ADR-055 §7). A healthy
 * stream shows only its verdict, with what it means and its numbers a click
 * away; a problem says what is wrong right here.
 */
export function NodeStateStreamStatus() {
  const { t, locale } = useI18n()
  const query = useQuery({
    queryKey: nodeStateStatusQueryKey,
    queryFn: getNodeStateStatus,
    refetchInterval: refetchUnlessRefused(15_000),
    meta: { errorTitle: t('nodesLifecycle.stateStream.loadErrorTitle') },
  })
  const summary = query.data
    ? formatNodeStateStreamSummary(query.data, t, locale)
    : undefined

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <div
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
        role="status"
        aria-live="polite"
      >
        <span className="shrink-0 text-muted-foreground">
          {t('nodesLifecycle.stateStream.label')}
        </span>
        {query.isPending ? (
          <Skeleton className="h-5 w-20" />
        ) : query.isError ? (
          <span className="text-muted-foreground">
            {isForbiddenRead(query.error)
              ? t('nodesLifecycle.stateStream.forbidden')
              : problemDetail(
                  query.error,
                  t('nodesLifecycle.stateStream.readErrorFallback')
                )}
          </span>
        ) : (
          summary && (
            <>
              <Badge variant={TONE_VARIANT[summary.tone]}>
                {summary.label}
              </Badge>
              {summary.tone !== 'ok' && (
                <span className="min-w-0 text-muted-foreground">
                  {summary.detail}
                </span>
              )}
            </>
          )
        )}
      </div>
      <StreamHelp status={query.data} />
    </div>
  )
}
