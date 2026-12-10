// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { listShieldEventsOptions } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { ReadFailure } from '@/components/ui/read-failure'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'
import { SHIELD_EVENTS_PARAMS } from '@/lib/environment-navigation'
import { shieldEventKindLabel, shieldVerdictLabel } from '@/lib/shield'
import { useUrlSearchText, useUrlState } from '@temps-sdk/ds'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import type { ShieldEnvironmentPath } from './EnvironmentShieldView'
import { EventsSkeleton, EventsTable } from './ShieldEventsPanel'
import { ShieldSection } from './ShieldSection'

const PAGE_SIZE = 50

type UrlKey = (typeof SHIELD_EVENTS_PARAMS)[number]

const ANY = 'any'

const KINDS = [
  'verdict',
  'challenge_issued',
  'challenge_solved',
  'challenge_failed',
] as const

const VERDICTS = ['block', 'challenge', 'log'] as const

/**
 * Every Shield event of one environment, newest first, filtered by kind,
 * verdict and client address. Route: the Shield tab with `?shield=events`.
 */
export function ShieldEventsList({
  path,
  onBack,
}: {
  path: ShieldEnvironmentPath
  onBack: () => void
}) {
  const { t } = useI18n()
  const url = useUrlState<UrlKey>()
  const [ipText, setIpText, ipCommitted] = useUrlSearchText('ip', {
    urlState: url,
  })
  const kind = KINDS.find((value) => value === url.state.kind)
  const verdict = VERDICTS.find((value) => value === url.state.verdict)
  const ip = ipCommitted.trim()

  // A stack of `before` cursors: the last one is the page shown, an empty
  // stack the newest events. A new filter starts again from the newest.
  const filterKey = `${kind ?? ''}|${verdict ?? ''}|${ip}`
  const [paging, setPaging] = useState({ filterKey, cursors: [] as string[] })
  const cursors = paging.filterKey === filterKey ? paging.cursors : []
  const setCursors = (next: (stack: string[]) => string[]) =>
    setPaging({ filterKey, cursors: next(cursors) })
  const before = cursors[cursors.length - 1]

  const events = useQuery({
    ...listShieldEventsOptions({
      path,
      query: {
        limit: PAGE_SIZE,
        ...(before ? { before } : {}),
        ...(kind ? { kind } : {}),
        ...(verdict ? { verdict } : {}),
        ...(ip ? { ip } : {}),
      },
    }),
    placeholderData: keepPreviousData,
    // A malformed address is refused by the server; retrying cannot help.
    retry: false,
  })
  const rows = events.data?.events ?? []
  const nextBefore = events.data?.next_before ?? null
  const isFiltered = kind !== undefined || verdict !== undefined || ip !== ''

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t('envShield.events.backOverview')}
      </Button>
      <ShieldSection
        id="shield-events"
        title={t('envShield.events.allTitle')}
        level={2}
        description={t('envShield.events.allDescription')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cursors.length === 0 || events.isFetching}
              onClick={() => setCursors((stack) => stack.slice(0, -1))}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              {t('envShield.events.newer')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={nextBefore === null || events.isFetching}
              onClick={() => {
                if (nextBefore) setCursors((stack) => [...stack, nextBefore])
              }}
            >
              {t('envShield.events.older')}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={ipText}
              onChange={(event) => setIpText(event.target.value)}
              placeholder={t('envShield.events.clientAddress')}
              aria-label={t('envShield.events.clientAddress')}
              className="pl-8 font-mono"
              maxLength={45}
            />
          </div>
          <Select
            value={kind ?? ANY}
            onValueChange={(value) =>
              url.patch({ kind: value === ANY ? undefined : value })
            }
          >
            <SelectTrigger
              className="w-full sm:w-44"
              aria-label={t('envShield.events.eventKindAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>
                {t('envShield.events.anyEvent')}
              </SelectItem>
              {KINDS.map((value) => (
                <SelectItem key={value} value={value}>
                  {shieldEventKindLabel(value, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={verdict ?? ANY}
            onValueChange={(value) =>
              url.patch({ verdict: value === ANY ? undefined : value })
            }
          >
            <SelectTrigger
              className="w-full sm:w-40"
              aria-label={t('envShield.events.verdictAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>
                {t('envShield.events.anyVerdict')}
              </SelectItem>
              {VERDICTS.map((value) => (
                <SelectItem key={value} value={value}>
                  {shieldVerdictLabel(value, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isFiltered && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIpText('')
                url.patch({
                  kind: undefined,
                  verdict: undefined,
                  ip: undefined,
                })
              }}
            >
              {t('envShield.events.clearFilters')}
            </Button>
          )}
        </div>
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
            title={
              isFiltered
                ? t('envShield.events.emptyFilteredTitle')
                : t('envShield.events.emptyTitle')
            }
            description={
              cursors.length > 0
                ? t('envShield.events.emptyOlderDescription')
                : isFiltered
                  ? t('envShield.events.emptyFilteredDescription')
                  : t('envShield.events.emptyDescription')
            }
          />
        ) : (
          <EventsTable rows={rows} />
        )}
      </ShieldSection>
    </div>
  )
}
