// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { listShieldEventsOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ShieldEventResponse } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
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
import { ipDetailPath } from '@/lib/ip-detail'
import {
  formatSolveMs,
  SHIELD_MODES,
  shieldEventKindLabel,
  shieldModeLabel,
  shieldVerdictBadge,
  shieldVerdictBadgeLabel,
  type ShieldModeValue,
} from '@/lib/shield'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { ShieldEnvironmentPath } from './EnvironmentShieldView'
import { ShieldSection } from './ShieldSection'

/** How many events the Shield tab shows; the rest are in the full list. */
export const PREVIEW_SIZE = 10

const KNOWN_MODES = new Set<string>(SHIELD_MODES.map((m) => m.value))

/**
 * The newest Shield events, on the environment's Shield tab. Every event,
 * with filters and paging, is in the full list (`ShieldEventsList`).
 */
export function ShieldEventsPanel({
  path,
  onShowAll,
}: {
  path: ShieldEnvironmentPath
  onShowAll: () => void
}) {
  const { t } = useI18n()
  const events = useQuery({
    ...listShieldEventsOptions({ path, query: { limit: PREVIEW_SIZE } }),
  })
  const rows = events.data?.events ?? []

  return (
    <ShieldSection
      id="shield-events"
      title={t('envShield.events.recentTitle')}
      description={t('envShield.events.recentDescription', {
        count: PREVIEW_SIZE,
      })}
      actions={
        <Button type="button" variant="outline" size="sm" onClick={onShowAll}>
          {t('envShield.events.allEvents')}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      }
    >
      {events.error && (
        <div className="p-4">
          <ReadFailure
            resource={t('envShield.events.resource')}
            error={events.error}
            cached={events.data !== undefined}
            onRetry={() => events.refetch()}
            retrying={events.isFetching}
            embedded
          />
        </div>
      )}
      {events.data === undefined ? (
        events.error ? null : (
          <EventsSkeleton />
        )
      ) : rows.length === 0 ? (
        <EmptyState
          size="compact"
          icon={ShieldCheck}
          title={t('envShield.events.emptyTitle')}
          description={t('envShield.events.emptyDescription')}
        />
      ) : (
        <EventsTable rows={rows} />
      )}
    </ShieldSection>
  )
}

export function EventsTable({ rows }: { rows: ShieldEventResponse[] }) {
  const { t } = useI18n()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('envShield.events.colTime')}</TableHead>
          <TableHead>{t('envShield.events.colEvent')}</TableHead>
          <TableHead>{t('envShield.events.colClient')}</TableHead>
          <TableHead className="hidden md:table-cell">
            {t('envShield.events.colRequest')}
          </TableHead>
          <TableHead className="hidden lg:table-cell">
            {t('envShield.events.colWhy')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((event, index) => (
          <EventRow
            key={`${event.request_id}-${event.kind}-${index}`}
            event={event}
          />
        ))}
      </TableBody>
    </Table>
  )
}

function EventRow({ event }: { event: ShieldEventResponse }) {
  const { t, locale, formatDate } = useI18n()
  const displayMode = KNOWN_MODES.has(event.mode)
    ? locale === 'en'
      ? event.mode
      : shieldModeLabel(event.mode as ShieldModeValue, t)
    : event.mode
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm text-muted-foreground tabular-nums">
        {formatDate(event.timestamp, 'dateTimeSeconds') || event.timestamp}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={shieldVerdictBadge(event.verdict)}>
            {shieldVerdictBadgeLabel(event.verdict, t)}
          </Badge>
          <span className="text-sm">{shieldEventKindLabel(event.kind, t)}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t('envShield.events.modeDetail', { mode: displayMode })}
          {event.solve_ms != null &&
            t('envShield.events.solvedIn', {
              duration: formatSolveMs(event.solve_ms),
            })}
          {event.difficulty != null &&
            t('envShield.events.difficulty', { difficulty: event.difficulty })}
        </p>
      </TableCell>
      {/* IPv4 fits on one line; only an IPv6 address may wrap. */}
      <TableCell
        className={`font-mono text-xs ${event.ip.includes(':') ? 'break-all' : 'whitespace-nowrap'}`}
      >
        <Link
          to={ipDetailPath(event.ip)}
          className="underline-offset-4 hover:underline"
          title={t('envShield.events.ipTooltip', { ip: event.ip })}
        >
          {event.ip}
        </Link>
      </TableCell>
      <TableCell className="hidden max-w-[18rem] md:table-cell">
        <p className="truncate text-sm" title={`${event.host}${event.path}`}>
          <span className="text-muted-foreground">{event.host}</span>
          {event.path}
        </p>
        {event.user_agent && (
          <p
            className="truncate text-xs text-muted-foreground"
            title={event.user_agent}
          >
            {event.user_agent}
          </p>
        )}
      </TableCell>
      <TableCell className="hidden min-w-[14rem] lg:table-cell">
        <ul className="space-y-0.5">
          {event.reasons.map((reason) => (
            <li
              key={reason}
              className="font-mono text-xs [overflow-wrap:anywhere]"
            >
              {reason}
            </li>
          ))}
          {/* A signature match is usually a reason already ("CVE-… on /…"). */}
          {event.signature &&
            !event.reasons.some((reason) =>
              reason.startsWith(event.signature ?? '')
            ) && (
              <li className="font-mono text-xs [overflow-wrap:anywhere]">
                {event.signature}
              </li>
            )}
        </ul>
      </TableCell>
    </TableRow>
  )
}

export function EventsSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('envShield.events.loadingAria')}
      className="space-y-2 p-4"
    >
      {[0, 1, 2, 3].map((item) => (
        <Skeleton key={item} className="h-10 w-full" />
      ))}
    </div>
  )
}
