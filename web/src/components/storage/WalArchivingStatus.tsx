// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Continuous WAL archiving on the PostgreSQL service page: when WAL last
 * reached the archive, the last failure and the segment it failed on, how
 * much WAL is waiting, a "Test archive target" action, and whether the
 * archiving alarms would reach anyone.
 */
import {
  getNotificationDeliveryCoverageOptions,
  testWalArchiveTargetMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ArchiveTargetTestResponse,
  NotificationDeliveryCoverageResponse,
  PostgresWalHealth,
} from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail, problemSetupPath } from '@/lib/api-problem'
import { locationPath, withReturnTo } from '@/lib/safe-return-to'
import {
  archivingState,
  formatBytes,
  type ArchivingState,
} from '@/lib/wal-health'
import { Callout } from '@temps-sdk/ds'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { toast } from 'sonner'

const linkClass = 'font-medium underline underline-offset-4'

function archivingStateLabel(state: ArchivingState, t: TranslateFn): string {
  switch (state) {
    case 'archiving':
      return t('walHealth.archiving.state.archiving')
    case 'failing':
      return t('walHealth.archiving.state.failing')
    case 'waiting':
      return t('walHealth.archiving.state.waiting')
    case 'discarding':
      return t('walHealth.archiving.state.discarding')
    case 'no_command':
      return t('walHealth.archiving.state.noCommand')
  }
}

const STATE_CLASS: Record<ArchivingState, string> = {
  archiving: 'text-emerald-700 dark:text-emerald-400',
  failing: 'text-destructive',
  waiting: 'text-muted-foreground',
  discarding: 'text-amber-700 dark:text-amber-400',
  no_command: 'text-amber-700 dark:text-amber-400',
}

interface Props {
  serviceId: number
  snapshot: PostgresWalHealth
}

/**
 * Keyed by service: the page stays mounted when only its `:id` changes, and
 * a check's result (or one still running) belongs to the service it ran on.
 */
export function WalArchivingStatus(props: Props) {
  return <WalArchivingStatusForService key={props.serviceId} {...props} />
}

function WalArchivingStatusForService({ serviceId, snapshot }: Props) {
  const { t } = useI18n()
  const location = useLocation()
  const coverage = useQuery({
    ...getNotificationDeliveryCoverageOptions({
      query: { severity: 'critical' },
    }),
    retry: false,
  })
  const test = useMutation({
    ...testWalArchiveTargetMutation(),
    onSuccess: (result) => {
      if (!result.ok) toast.error(t('walHealth.archiving.test.failedTitle'))
      else if (result.live_settings_drift)
        toast.warning(t('walHealth.archiving.test.driftToast'))
      else toast.success(t('walHealth.archiving.test.okTitle'))
    },
    onError: (error) => {
      toast.error(
        problemDetail(error, t('walHealth.archiving.test.couldNotTest'))
      )
    },
  })

  return (
    <WalArchivingStatusView
      snapshot={snapshot}
      coverage={coverage.data}
      returnTo={locationPath(location)}
      testing={test.isPending}
      result={test.data}
      testError={
        test.isError
          ? {
              message: problemDetail(
                test.error,
                t('walHealth.archiving.test.couldNotTest')
              ),
              setupPath: problemSetupPath(test.error),
            }
          : undefined
      }
      onTest={() => test.mutate({ path: { id: serviceId } })}
    />
  )
}

function WaitingSegments({ snapshot }: { snapshot: PostgresWalHealth }) {
  const { t, tPlural } = useI18n()
  if (snapshot.archive_status_unreadable)
    return <>{t('walHealth.archiving.waiting.unreadable')}</>
  const segments = tPlural(
    snapshot.archive_backlog,
    'walHealth.archiving.waiting.segmentOne',
    'walHealth.archiving.waiting.segmentOther'
  )
  if (snapshot.archive_oldest_ready_age_secs) {
    return (
      <>
        {t('walHealth.archiving.waiting.withOldest', {
          segments,
          minutes: Math.round(snapshot.archive_oldest_ready_age_secs / 60),
        })}
      </>
    )
  }
  return <>{segments}</>
}

interface ViewProps {
  snapshot: PostgresWalHealth
  coverage?: NotificationDeliveryCoverageResponse
  returnTo: string
  testing: boolean
  result?: ArchiveTargetTestResponse
  testError?: { message: string; setupPath?: string }
  onTest: () => void
}

export function WalArchivingStatusView({
  snapshot,
  coverage,
  returnTo,
  testing,
  result,
  testError,
  onTest,
}: ViewProps) {
  const { t } = useI18n()
  const state = archivingState(snapshot)
  return (
    <section
      aria-label={t('walHealth.archiving.sectionAria')}
      className="space-y-3 rounded-md border p-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium">
          {t('walHealth.archiving.headingPrefix')}{' '}
          <span className={STATE_CLASS[state]}>
            {archivingStateLabel(state, t)}
          </span>
        </p>
        <Button size="sm" variant="outline" onClick={onTest} disabled={testing}>
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t('walHealth.archiving.testButton')}
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs md:grid-cols-3 xl:grid-cols-5">
        <Fact label={t('walHealth.archiving.facts.lastArchived')}>
          {snapshot.archiver_last_archived_at ? (
            <TimeAgo date={snapshot.archiver_last_archived_at} />
          ) : (
            t('walHealth.archiving.facts.never')
          )}
        </Fact>
        <Fact label={t('walHealth.archiving.facts.lastFailure')}>
          {snapshot.archiver_last_failed_at ? (
            <TimeAgo date={snapshot.archiver_last_failed_at} />
          ) : (
            t('walHealth.archiving.facts.none')
          )}
        </Fact>
        <Fact label={t('walHealth.archiving.facts.failedSegment')}>
          <span className="font-mono [overflow-wrap:anywhere]">
            {snapshot.archiver_last_failed_wal ?? '—'}
          </span>
        </Fact>
        <Fact label={t('walHealth.archiving.facts.waiting')}>
          <WaitingSegments snapshot={snapshot} />
        </Fact>
        <Fact label="pg_wal">
          {t('walHealth.archiving.facts.pgWalUsage', {
            used: formatBytes(snapshot.pg_wal_bytes),
            max: formatBytes(snapshot.max_wal_size_bytes),
          })}
        </Fact>
      </dl>

      {result ? <TestResult result={result} /> : null}
      {testError ? (
        <Callout
          tone="error"
          title={t('walHealth.archiving.test.errorCalloutTitle')}
        >
          {testError.message}
          {testError.setupPath ? (
            <>
              {' '}
              <Link to={testError.setupPath} className={linkClass}>
                {t('walHealth.archiving.test.fixHere')}
              </Link>
            </>
          ) : null}
        </Callout>
      ) : null}

      {coverage && !coverage.configured ? (
        <Callout tone="warning" title={t('walHealth.archiving.coverage.title')}>
          {t('walHealth.archiving.coverage.stillFire', {
            reason:
              coverage.reason ??
              t('walHealth.archiving.coverage.defaultReason'),
          })}{' '}
          <Link
            to={withReturnTo(
              coverage.setup_path ?? '/settings/notifications/new',
              returnTo
            )}
            className={linkClass}
          >
            {t('walHealth.archiving.coverage.addProvider')}
          </Link>{' '}
          {t('walHealth.archiving.coverage.addProviderSuffix')}
        </Callout>
      ) : null}
    </section>
  )
}

function Fact({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function TestResult({ result }: { result: ArchiveTargetTestResponse }) {
  const { t } = useI18n()
  return (
    <>
      <TestOutcome result={result} />
      {result.live_settings_drift ? (
        <Callout
          tone="warning"
          title={t('walHealth.archiving.test.driftTitle')}
        >
          <span className="block [overflow-wrap:anywhere]">
            {result.live_settings_drift}
          </span>
        </Callout>
      ) : null}
    </>
  )
}

function TestOutcome({ result }: { result: ArchiveTargetTestResponse }) {
  const { t } = useI18n()
  return (
    <Callout
      tone={result.ok ? 'success' : 'error'}
      title={
        result.ok
          ? t('walHealth.archiving.test.okTitle')
          : t('walHealth.archiving.test.failedTitle')
      }
    >
      <span className="block [overflow-wrap:anywhere]">
        {t('walHealth.archiving.test.details', {
          endpoint: result.endpoint,
          scheme: result.scheme,
          pathStyle: result.force_path_style
            ? t('walHealth.archiving.test.pathStyleOn')
            : t('walHealth.archiving.test.pathStyleOff'),
          reason: result.path_style_reason,
          sourceName: result.s3_source_name,
        })}
      </span>
      <span className="mt-1 block font-mono text-xs [overflow-wrap:anywhere]">
        {result.message}
      </span>
      <span className="mt-1 block text-xs text-muted-foreground">
        {t('walHealth.archiving.test.checkedPrefix')}{' '}
        <TimeAgo date={result.checked_at} />
      </span>
    </Callout>
  )
}
