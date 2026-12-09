// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getEnvironmentsOptions,
  getShieldSummaryOptions,
} from '@/api/client/@tanstack/react-query.gen'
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
import { shieldModeLabel } from '@/lib/shield'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

/**
 * How many of the last 24 hours' requests each environment would have
 * blocked or challenged in selective mode (ADR 066 D11), so the switch is
 * made knowing its effect.
 */
export function ShieldWouldHaveCounts({
  projectId,
  projectSlug,
}: {
  projectId: number
  projectSlug: string
}) {
  const { t, formatNumber } = useI18n()
  const environments = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: projectId } }),
  })
  const list = environments.data ?? []
  const summaries = useQueries({
    queries: list.map((environment) => ({
      ...getShieldSummaryOptions({
        path: { project_id: projectId, environment_id: environment.id },
        query: { window: '24h' },
      }),
    })),
  })

  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-sm font-medium">
          {t('projectShield.counts.heading')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('projectShield.counts.description')}
        </p>
      </div>
      {environments.error ? (
        <ReadFailure
          resource={t('projectShield.counts.resource')}
          error={environments.error}
          onRetry={() => environments.refetch()}
          retrying={environments.isFetching}
          embedded
        />
      ) : environments.data === undefined ? (
        <div
          role="status"
          aria-label={t('projectShield.counts.loadingAria')}
          className="space-y-2"
        >
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('projectShield.counts.noEnvironments')}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('projectShield.counts.colEnvironment')}</TableHead>
              <TableHead>{t('projectShield.counts.colMode')}</TableHead>
              <TableHead className="text-right">
                {t('projectShield.counts.colWouldBlock')}
              </TableHead>
              <TableHead className="text-right">
                {t('projectShield.counts.colWouldChallenge')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((environment, index) => {
              const summary = summaries[index]
              return (
                <TableRow key={environment.id}>
                  <TableCell className="font-medium">
                    <Link
                      className="underline-offset-4 hover:underline"
                      to={`/projects/${projectSlug}/environments?environment=${environment.id}&view=shield`}
                    >
                      {environment.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {summary?.data
                      ? summary.data.mode_source === 'project'
                        ? t('projectShield.counts.modeInherited', {
                            mode: shieldModeLabel(summary.data.mode, t),
                          })
                        : shieldModeLabel(summary.data.mode, t)
                      : '—'}
                  </TableCell>
                  {summary?.data ? (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(summary.data.would_have.blocked)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(summary.data.would_have.challenged)}
                      </TableCell>
                    </>
                  ) : summary?.error ? (
                    <TableCell
                      colSpan={2}
                      className="text-right text-sm text-destructive"
                    >
                      {t('projectShield.counts.unavailable')}
                    </TableCell>
                  ) : (
                    <TableCell colSpan={2} className="text-right">
                      <Skeleton className="ml-auto h-4 w-24" />
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
