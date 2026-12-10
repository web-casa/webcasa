// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { getShieldSummaryOptions } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import { ReadFailure } from '@/components/ui/read-failure'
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
import { useI18n } from '@/i18n'
import {
  formatSolveMs,
  getShieldWindows,
  shieldModeDescription,
  shieldModeEnforces,
  shieldModeLabel,
  shieldWindowLabel,
  type ShieldWindowValue,
} from '@/lib/shield'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, type ReactNode } from 'react'
import type { ShieldEnvironmentPath } from './EnvironmentShieldView'
import { ShieldSection } from './ShieldSection'

/**
 * The summary for one window; every part of the tab shares one request.
 * While another window loads, the previous one stays as placeholder data:
 * the mode (whose sentence names its own window) keeps it, the counts do not.
 */
function useShieldSummary(
  path: ShieldEnvironmentPath,
  timeWindow: ShieldWindowValue
) {
  return useQuery({
    ...getShieldSummaryOptions({ path, query: { window: timeWindow } }),
    placeholderData: keepPreviousData,
  })
}

/** Picks the window the Activity group counts over. */
export function ShieldWindowSelect({
  value,
  onChange,
}: {
  value: ShieldWindowValue
  onChange: (value: ShieldWindowValue) => void
}) {
  const { t } = useI18n()
  const windows = useMemo(() => getShieldWindows(t), [t])
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as ShieldWindowValue)}
    >
      <SelectTrigger
        className="w-full sm:w-[170px]"
        aria-label={t('envShield.summary.timeWindowAria')}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {windows.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * The first thing on the tab: what Shield does with its verdicts here, and,
 * while it only records them, what enforcing would have done. A plain line,
 * not an alert: logging only is a deliberate choice, not a problem.
 */
export function ShieldModeStatus({
  path,
  timeWindow,
  onOpenSettings,
}: {
  path: ShieldEnvironmentPath
  timeWindow: ShieldWindowValue
  onOpenSettings?: () => void
}) {
  const { t, tPlural, locale, formatNumber } = useI18n()
  const query = useShieldSummary(path, timeWindow)
  const summary = query.data
  const summaryWindow = summary
    ? (() => {
        const label = shieldWindowLabel(summary.window, t)
        return locale === 'en' ? label.toLowerCase() : label
      })()
    : ''
  return (
    <section
      aria-labelledby="shield-mode-heading"
      className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-start sm:justify-between"
    >
      {!summary && query.isError ? (
        <div className="min-w-0 space-y-1">
          <h2 id="shield-mode-heading" className="text-lg font-semibold">
            {t('envShield.summary.modeUnknown')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('envShield.summary.modeLoadError')}{' '}
            <button
              type="button"
              className="underline underline-offset-4"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {query.isFetching
                ? t('envShield.summary.retrying')
                : t('common.retry')}
            </button>
          </p>
        </div>
      ) : summary ? (
        <div className="min-w-0 space-y-1">
          <h2 id="shield-mode-heading" className="text-lg font-semibold">
            {t('envShield.summary.modeHeading', {
              mode: shieldModeLabel(summary.mode, t),
            })}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              {summary.mode_source === 'environment'
                ? t('envShield.summary.modeSourceEnvironment')
                : t('envShield.summary.modeSourceProject')}
            </span>
          </h2>
          <p className="text-sm text-muted-foreground">
            {shieldModeDescription(summary.mode, t)}
          </p>
          {!shieldModeEnforces(summary.mode) && (
            <p className="text-sm text-muted-foreground">
              {t('envShield.summary.wouldHavePrefix')}{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(summary.would_have.blocked)}
              </span>{' '}
              {t('envShield.summary.wouldHaveMiddle')}{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(summary.would_have.challenged)}
              </span>{' '}
              {tPlural(
                summary.would_have.challenged,
                'envShield.summary.wouldHaveSuffix.one',
                'envShield.summary.wouldHaveSuffix.other',
                { window: summaryWindow }
              )}
            </p>
          )}
        </div>
      ) : (
        <div
          role="status"
          aria-label={t('envShield.summary.loadingModeAria')}
          className="space-y-2"
        >
          <h2 id="shield-mode-heading" className="sr-only">
            {t('envShield.summary.modeSrHeading')}
          </h2>
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      )}
      {onOpenSettings && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={onOpenSettings}
        >
          {t('envShield.summary.changeMode')}
        </Button>
      )}
    </section>
  )
}

/** Verdict and challenge counts for the window, grouped by what they count. */
export function ShieldVerdictStats({
  path,
  timeWindow,
}: {
  path: ShieldEnvironmentPath
  timeWindow: ShieldWindowValue
}) {
  const { t } = useI18n()
  const summary = useShieldSummary(path, timeWindow)
  // The previous window's counts would read as this window's.
  if (!summary.data || summary.isPlaceholderData)
    return summary.error ? (
      <ReadFailure
        resource={t('envShield.summary.resource')}
        error={summary.error}
        onRetry={() => summary.refetch()}
        retrying={summary.isFetching}
        embedded
      />
    ) : (
      <StatsSkeleton />
    )
  const { verdicts, challenges, solve_times: solveTimes } = summary.data
  return (
    <div className="space-y-4">
      {summary.error != null && (
        <ReadFailure
          resource={t('envShield.summary.resource')}
          error={summary.error}
          cached
          onRetry={() => summary.refetch()}
          embedded
        />
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <StatGroup title={t('envShield.summary.verdictsTitle')}>
          <Stat label={t('envShield.verdict.block')} value={verdicts.block} />
          <Stat
            label={t('envShield.verdict.challenge')}
            value={verdicts.challenge}
          />
          <Stat label={t('envShield.verdict.log')} value={verdicts.log} />
        </StatGroup>
        <StatGroup
          title={t('envShield.summary.challengesTitle')}
          note={
            solveTimes.samples === 0 ? (
              t('envShield.summary.noChallengeSolved')
            ) : (
              <>
                {t('envShield.summary.solveTimesPrefix')}{' '}
                <span className="font-medium text-foreground tabular-nums">
                  {formatSolveMs(solveTimes.median_ms)}
                </span>
                {t('envShield.summary.solveTimesMedian')}
                <span className="font-medium text-foreground tabular-nums">
                  {formatSolveMs(solveTimes.p90_ms)}
                </span>
                {t('envShield.summary.solveTimesP90')}
              </>
            )
          }
        >
          <Stat
            label={t('envShield.summary.challengeIssued')}
            value={challenges.issued}
          />
          <Stat
            label={t('envShield.summary.challengeSolved')}
            value={challenges.solved}
          />
          <Stat
            label={t('envShield.summary.challengeFailed')}
            value={challenges.failed}
          />
        </StatGroup>
      </div>
    </div>
  )
}

/** Requests that matched each Shield source list in the window. */
export function ShieldSources({
  path,
  timeWindow,
}: {
  path: ShieldEnvironmentPath
  timeWindow: ShieldWindowValue
}) {
  const { t, formatNumber } = useI18n()
  // A failed read is reported once, by the counts above.
  const summary = useShieldSummary(path, timeWindow)
  const sources = summary.isPlaceholderData ? undefined : summary.data?.sources
  return (
    <ShieldSection
      id="shield-sources"
      title={t('envShield.summary.sourcesTitle')}
      description={t('envShield.summary.sourcesDescription')}
    >
      {sources === undefined ? (
        <div
          role="status"
          aria-label={t('envShield.summary.loadingSourcesAria')}
          className="p-4"
        >
          <Skeleton className="h-8 w-full" />
        </div>
      ) : sources.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">
          {t('envShield.summary.noSources')}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('envShield.summary.colSource')}</TableHead>
              <TableHead className="text-right">
                {t('envShield.summary.colRequests')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.map((source) => (
              <TableRow key={source.source}>
                <TableCell className="font-mono text-xs">
                  {source.source}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(source.requests)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </ShieldSection>
  )
}

function StatGroup({
  title,
  note,
  children,
}: {
  title: string
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0 space-y-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <dl className="grid grid-cols-3 gap-4">{children}</dl>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  const { formatNumber } = useI18n()
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">
        {formatNumber(value)}
      </dd>
    </div>
  )
}

function StatsSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('envShield.summary.loadingAria')}
      className="grid gap-6 md:grid-cols-2"
    >
      {[0, 1].map((group) => (
        <div key={group} className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <div className="grid grid-cols-3 gap-4">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-7 w-12" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
