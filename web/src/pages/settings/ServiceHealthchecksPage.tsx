// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Callout, PageHeader, SettingsGroup } from '@temps-sdk/ds'
import { toast } from 'sonner'
import {
  getHealthcheckDefaultsOptions,
  getHealthcheckDefaultsQueryKey,
  updateHealthcheckDefaultsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { HealthcheckDefaults } from '@/api/client/types.gen'
import { SettingsFormSkeleton } from '@/components/settings/SettingsFormSkeleton'
import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { HealthcheckOverridesForm } from '@/components/storage/HealthcheckOverridesForm'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { usePageTitle } from '@/hooks/usePageTitle'
import { SETTINGS_REFUSAL } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { isForbiddenRead } from '@/lib/read-failure'
import {
  checksPerMinute,
  engineLabel,
  formatHealthcheckValue,
  HEALTHCHECK_FIELDS,
  healthcheckFieldLabel,
  sourceLabel,
} from '@/lib/service-healthcheck'

/** What each engine's containers get with the instance default. */
export function EngineHealthcheckTable({
  defaults,
}: {
  defaults: HealthcheckDefaults
}) {
  const { t } = useI18n()
  return (
    <div className="@container">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('settingsHealthchecks.table.engineCol')}</TableHead>
            {HEALTHCHECK_FIELDS.map((spec) => (
              <TableHead
                key={spec.field}
                className={
                  spec.field === 'interval_secs'
                    ? undefined
                    : 'hidden @xl:table-cell'
                }
              >
                {healthcheckFieldLabel(spec.field, t)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {defaults.engines.map((row) => (
            <TableRow key={row.engine}>
              <TableCell className="font-medium">
                {engineLabel(row.engine)}
                <span className="block text-xs font-normal text-muted-foreground @xl:hidden">
                  {t('settingsHealthchecks.table.compactSummary', {
                    timeout: formatHealthcheckValue(
                      'timeout_secs',
                      row.effective.timings.timeout_secs
                    ),
                    startPeriod: formatHealthcheckValue(
                      'start_period_secs',
                      row.effective.timings.start_period_secs
                    ),
                  })}
                </span>
              </TableCell>
              {HEALTHCHECK_FIELDS.map((spec) => (
                <TableCell
                  key={spec.field}
                  className={
                    spec.field === 'interval_secs'
                      ? undefined
                      : 'hidden @xl:table-cell'
                  }
                >
                  <span className="block">
                    {formatHealthcheckValue(
                      spec.field,
                      row.effective.timings[spec.field]
                    )}
                    {spec.field === 'interval_secs' ? (
                      <span className="text-xs text-muted-foreground">
                        {' '}
                        {t('settingsHealthchecks.table.perMinute', {
                          count: checksPerMinute(
                            row.effective.timings.interval_secs
                          ),
                        })}
                      </span>
                    ) : null}
                  </span>
                  {row.effective.sources[spec.field] !== 'builtin' ? (
                    <Badge variant="outline" className="mt-1 font-normal">
                      {sourceLabel(row.effective.sources[spec.field], t)}
                    </Badge>
                  ) : null}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** The instance-wide default healthcheck of managed service containers. */
export function ServiceHealthchecksPage() {
  const { t } = useI18n()
  const title = t('settingsHealthchecks.pageTitle')
  const { setBreadcrumbs } = useBreadcrumbs()
  const isAdmin = useIsInstanceAdmin()
  const queryClient = useQueryClient()
  const queryKey = getHealthcheckDefaultsQueryKey()
  // Reading the default needs settings:read, which only administrators
  // hold; any other role would be refused every time.
  const query = useQuery({
    ...getHealthcheckDefaultsOptions(),
    enabled: isAdmin,
  })
  const error = isAdmin ? query.error : SETTINGS_REFUSAL

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: title },
    ])
  }, [setBreadcrumbs, t, title])
  usePageTitle(title)

  const save = useMutation({
    ...updateHealthcheckDefaultsMutation(),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result)
      toast.success(t('settingsHealthchecks.page.savedToastTitle'), {
        description: t('settingsHealthchecks.applyOnRecreate'),
      })
    },
    onError: (failure) =>
      toast.error(t('settingsHealthchecks.page.saveErrorTitle'), {
        description: problemDetail(
          failure,
          t('settingsHealthchecks.page.saveErrorFallback')
        ),
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  })

  const builtins = useMemo(
    () =>
      query.data?.engines.map((row) => ({
        timings: row.builtin,
        readinessWaitSecs: row.readiness_wait_secs,
      })) ?? [],
    [query.data]
  )

  const defaults = isAdmin ? query.data : undefined
  // A failed background refresh keeps the loaded form and its edits; only a
  // first load that failed (or a refusal) replaces it.
  if (error && !defaults) {
    return (
      <SettingsLoadFailure
        error={error}
        onRetry={
          isForbiddenRead(error) ? undefined : () => void query.refetch()
        }
      />
    )
  }

  if (!defaults) {
    return (
      <SettingsFormSkeleton
        title={title}
        label={t('settingsHealthchecks.loadingLabel')}
      />
    )
  }

  return (
    <div className="space-y-10">
      <PageHeader title={title} />
      {query.isError ? (
        <Callout
          tone="error"
          title={t('settingsHealthchecks.page.refreshErrorTitle')}
        >
          {problemDetail(
            query.error,
            t('settingsHealthchecks.page.refreshErrorFallback')
          )}
        </Callout>
      ) : null}
      <SettingsGroup
        title={t('settingsHealthchecks.page.groupTitle')}
        description={t('settingsHealthchecks.page.groupDesc')}
      >
        <HealthcheckOverridesForm
          overrides={defaults.overrides}
          inherited={builtins}
          inheritedFrom={t('settingsHealthchecks.page.inheritedFrom')}
          saving={save.isPending}
          saveError={
            save.isError
              ? problemDetail(
                  save.error,
                  t('settingsHealthchecks.page.saveErrorFallback')
                )
              : null
          }
          onEdit={save.reset}
          onSave={(overrides) => save.mutate({ body: overrides })}
        />
      </SettingsGroup>
      <section aria-labelledby="healthcheck-engines" className="space-y-3">
        <h2 id="healthcheck-engines" className="text-lg font-semibold">
          {t('settingsHealthchecks.page.enginesHeading')}
        </h2>
        <EngineHealthcheckTable defaults={defaults} />
      </section>
    </div>
  )
}
