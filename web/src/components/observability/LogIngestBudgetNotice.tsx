// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Callout } from '@temps-sdk/ds'
import { Link } from 'react-router'
import {
  useLogIngestBudget,
  type LogIngestBudgetStatus,
  type ThrottledLogSource,
} from '@/hooks/useGlobalLogs'
import { useI18n, type TranslateFn } from '@/i18n'

/** How many throttled containers are itemized; the title counts them all. */
const LISTED = 5

function formatRate(bytesPerSec: number): string {
  const units = ['B/s', 'KiB/s', 'MiB/s', 'GiB/s']
  let value = bytesPerSec
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`
}

function describeBudget(
  budget: Pick<LogIngestBudgetStatus, 'lines_per_sec' | 'bytes_per_sec'>,
  t: TranslateFn,
  formatNumber: (value: number) => string
): string {
  const lines =
    budget.lines_per_sec > 0
      ? t('projectLogBudget.notice.linesPerSec', {
          count: formatNumber(budget.lines_per_sec),
        })
      : null
  const bytes =
    budget.bytes_per_sec > 0 ? formatRate(budget.bytes_per_sec) : null
  if (lines && bytes) {
    return t('projectLogBudget.notice.budgetJoin', { lines, bytes })
  }
  return lines ?? bytes ?? t('projectLogBudget.notice.noLimit')
}

function sourceName(
  source: ThrottledLogSource,
  projectLabels: Record<string, string>,
  t: TranslateFn
): string {
  const owner =
    source.project_id != null
      ? (projectLabels[String(source.project_id)] ??
        t('projectLogBudget.notice.projectFallback', { id: source.project_id }))
      : t('projectLogBudget.notice.databaseService')
  if (source.node_name) {
    return t('projectLogBudget.notice.sourceWithNode', {
      service: source.service,
      owner,
      node: source.node_name,
    })
  }
  return t('projectLogBudget.notice.sourceWithoutNode', {
    service: source.service,
    owner,
  })
}

/* eslint-disable react-refresh/only-export-components */
/** `?settings=` value that opens a managed service's log settings on its
    Logs page. */
export const SERVICE_LOG_SETTINGS_PARAM = 'log-ingestion'

/** A managed service's log settings, on its Logs page. */
export function serviceLogSettingsPath(serviceId: number): string {
  return `/storage/${serviceId}/logs?settings=${SERVICE_LOG_SETTINGS_PARAM}`
}
/* eslint-enable react-refresh/only-export-components */

export type LogIngestScope =
  | { projectId: number; externalServiceId?: undefined }
  | { externalServiceId: number; projectId?: undefined }

function inScope(
  source: ThrottledLogSource,
  scope: LogIngestScope | undefined
): boolean {
  if (!scope) return true
  if (scope.externalServiceId != null) {
    return source.external_service_id === scope.externalServiceId
  }
  return (
    source.external_service_id == null && source.project_id === scope.projectId
  )
}

/**
 * Names every container that is logging faster than its ingestion budget.
 * Their excess lines are dropped rather than stored, so without this the
 * operator sees gaps in a noisy service's history and nothing explaining
 * them. Renders nothing when no container is over budget.
 */
export function LogIngestBudgetNotice({
  budget,
  projectLabels = {},
  scope,
  className,
}: {
  budget: LogIngestBudgetStatus | undefined
  /** Project names by id, as the log explorer resolves them. */
  projectLabels?: Record<string, string>
  /** Only containers of this project or external service. */
  scope?: LogIngestScope
  className?: string
}) {
  const { t, tPlural, formatDate, formatNumber } = useI18n()
  const throttled = (budget?.throttled ?? []).filter((source) =>
    inScope(source, scope)
  )
  if (!budget || throttled.length === 0) return null
  const count = throttled.length
  const hidden = count - LISTED
  return (
    <Callout
      tone="warning"
      className={className}
      title={tPlural(
        count,
        'projectLogBudget.notice.title.one',
        'projectLogBudget.notice.title.other'
      )}
    >
      <p>
        {t('projectLogBudget.notice.summary', {
          budget: describeBudget(budget, t, formatNumber),
          burstSeconds: budget.burst_seconds,
        })}
      </p>
      <ul className="mt-2 space-y-1">
        {throttled.slice(0, LISTED).map((source) => (
          <li key={source.container_id} className="text-xs">
            <span className="font-medium text-foreground">
              {sourceName(source, projectLabels, t)}
            </span>{' '}
            <code className="text-[11px]">
              {source.container_id.slice(0, 12)}
            </code>
            {' · '}
            {source.offered_lines_per_sec > 0
              ? t('projectLogBudget.notice.loggingRate', {
                  lines: formatNumber(source.offered_lines_per_sec),
                  bytes: formatRate(source.offered_bytes_per_sec),
                })
              : t('projectLogBudget.notice.quietNow')}
            {' · '}
            {t('projectLogBudget.notice.droppedSince', {
              count: formatNumber(source.dropped_lines),
              time: formatDate(source.throttled_since, 'time'),
            })}
            {source.limit_overridden
              ? t('projectLogBudget.notice.ownBudget', {
                  budget: describeBudget(
                    {
                      lines_per_sec: source.lines_per_sec_limit,
                      bytes_per_sec: source.bytes_per_sec_limit,
                    },
                    t,
                    formatNumber
                  ),
                })
              : null}
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <p className="mt-1 text-xs">
          {t('projectLogBudget.notice.andMore', { count: hidden })}
        </p>
      ) : null}
      {scope?.externalServiceId != null ? (
        <p className="mt-2 text-xs">
          {t('projectLogBudget.notice.serviceActionBefore')}
          <Link
            to={serviceLogSettingsPath(scope.externalServiceId)}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {t('projectLogBudget.notice.serviceActionLink')}
          </Link>
          {t('projectLogBudget.notice.serviceActionAfter')}
        </p>
      ) : (
        <p className="mt-2 text-xs">
          {t('projectLogBudget.notice.globalActionBefore')}
          <Link
            to={budget.setup_path}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {t('projectLogBudget.notice.globalActionLink')}
          </Link>
          {t('projectLogBudget.notice.globalActionAfter')}
        </p>
      )}
    </Callout>
  )
}

/**
 * The notice with its data: polls the ingestion budget status for a log
 * view, optionally narrowed to one project or external service.
 */
export function LogIngestBudgetWarning({
  scope,
  label,
  projectLabels,
  className,
}: {
  scope?: LogIngestScope
  /** How to name the scoped project in each line. */
  label?: string
  /** Project names by id, for an unscoped view. */
  projectLabels?: Record<string, string>
  className?: string
}) {
  const status = useLogIngestBudget()
  return (
    <LogIngestBudgetNotice
      budget={status.data}
      scope={scope}
      className={className}
      projectLabels={
        label && scope?.projectId != null
          ? { [String(scope.projectId)]: label }
          : projectLabels
      }
    />
  )
}
