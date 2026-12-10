// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Callout, Status } from '@temps-sdk/ds'
import { HeartPulse, Loader2, RotateCw } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import {
  applyServiceHealthcheckMutation,
  getServiceHealthcheckOptions,
  getServiceHealthcheckQueryKey,
  updateServiceHealthcheckMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  HealthcheckOverrides,
  ServiceHealthcheck,
} from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  applyNowCopy,
  checksPerMinute,
  formatHealthcheckValue,
  HEALTHCHECK_FIELDS,
  healthcheckFieldLabel,
  sourceLabel,
} from '@/lib/service-healthcheck'
import { HealthcheckOverridesForm } from './HealthcheckOverridesForm'

export const HEALTHCHECK_DEFAULTS_HREF = '/settings/service-healthchecks'

export interface ServiceHealthcheckViewProps {
  healthcheck: ServiceHealthcheck
  saving?: boolean
  applying?: boolean
  onSave: (overrides: HealthcheckOverrides) => void
  /** Called once the operator confirmed the restart. */
  onApply: () => void
  /** Why the last save failed, shown beside Save. */
  saveError?: string | null
  /** Told when a field changes, to clear `saveError`. */
  onEdit?: () => void
  /** Whether the viewer can open the instance default (settings:read). */
  canReadDefaults?: boolean
}

/** A service's effective healthcheck, its overrides and Apply now. */
export function ServiceHealthcheckView({
  healthcheck,
  saving = false,
  applying = false,
  onSave,
  onApply,
  saveError,
  onEdit,
  canReadDefaults = false,
}: ServiceHealthcheckViewProps) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)
  const [dirty, setDirty] = useState(false)
  const inherited = useMemo(
    () =>
      healthcheck.inherited
        ? [
            {
              timings: healthcheck.inherited.timings,
              readinessWaitSecs:
                healthcheck.readiness_wait_secs ??
                healthcheck.inherited.timings.start_period_secs,
            },
          ]
        : [],
    [healthcheck.inherited, healthcheck.readiness_wait_secs]
  )
  const onDirtyChange = useCallback((d: boolean) => setDirty(d), [])
  const { capability, effective, running } = healthcheck

  if (!capability.configurable || !effective) {
    return (
      <Callout tone="info" title={t('serviceHealthcheck.unavailableTitle')}>
        {capability.reason
          ? t('serviceHealthcheck.unavailableWithReason', {
              serviceName: healthcheck.service_name,
              reason: capability.reason,
            })
          : t('serviceHealthcheck.unavailableNoReason', {
              serviceName: healthcheck.service_name,
            })}
      </Callout>
    )
  }

  const copy = applyNowCopy(healthcheck.service_name, t)
  const busy = saving || applying
  const applyBlocked = !capability.can_apply_now
    ? (capability.apply_now_reason ??
      t('serviceHealthcheck.applyBlocked.cannotRecreate'))
    : dirty
      ? t('serviceHealthcheck.applyBlocked.saveFirst')
      : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="status">
        {healthcheck.pending_recreate ? (
          <Status
            tone="warn"
            label={t('serviceHealthcheck.status.pendingRecreate')}
          />
        ) : running ? (
          <Status tone="ok" label={t('serviceHealthcheck.status.applied')} />
        ) : null}
        <span className="text-sm text-muted-foreground">
          {running
            ? t('serviceHealthcheck.runningSummary', {
                interval: formatHealthcheckValue(
                  'interval_secs',
                  running.interval_secs
                ),
                perMinute: checksPerMinute(running.interval_secs),
              })
            : t('settingsHealthchecks.applyOnRecreate')}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
        {HEALTHCHECK_FIELDS.map((spec) => {
          const value = effective.timings[spec.field]
          // A daemon that ignores the start interval does not store it, so
          // the running container has none to show.
          const runningValue =
            spec.field === 'start_interval_secs' &&
            healthcheck.start_interval_supported === false
              ? undefined
              : running?.[spec.field]
          return (
            <div key={spec.field} className="space-y-1">
              <dt className="text-muted-foreground">
                {healthcheckFieldLabel(spec.field, t)}
              </dt>
              <dd className="font-medium">
                {formatHealthcheckValue(spec.field, value)}
              </dd>
              <dd>
                <Badge variant="outline" className="font-normal">
                  {sourceLabel(effective.sources[spec.field], t)}
                </Badge>
              </dd>
              {runningValue !== undefined && runningValue !== value ? (
                <dd className="text-xs text-muted-foreground">
                  {t('serviceHealthcheck.runningValue', {
                    value: formatHealthcheckValue(spec.field, runningValue),
                  })}
                </dd>
              ) : null}
            </div>
          )
        })}
      </dl>

      {healthcheck.overrides_ignored_reason ? (
        <Callout
          tone="warning"
          title={t('serviceHealthcheck.overridesIgnored.title')}
        >
          {t('serviceHealthcheck.overridesIgnored.body', {
            reason: healthcheck.overrides_ignored_reason,
          })}
        </Callout>
      ) : null}

      {healthcheck.start_interval_supported === false ? (
        <Callout
          tone="warning"
          title={t('serviceHealthcheck.startIntervalIgnored.title')}
        >
          {t('serviceHealthcheck.startIntervalIgnored.body', {
            startInterval: formatHealthcheckValue(
              'start_interval_secs',
              effective.timings.start_interval_secs
            ),
            interval: formatHealthcheckValue(
              'interval_secs',
              effective.timings.interval_secs
            ),
          })}
        </Callout>
      ) : null}

      <HealthcheckOverridesForm
        // Another service's page reuses this card: its edits must not carry
        // over into this service's form.
        key={healthcheck.service_id}
        overrides={healthcheck.overrides}
        inherited={inherited}
        inheritedFrom={t('serviceHealthcheck.inheritedFromInstanceDefault')}
        saving={saving}
        disabled={applying}
        submitLabel={t('serviceHealthcheck.saveOverrides')}
        onSave={onSave}
        onDirtyChange={onDirtyChange}
        saveError={saveError}
        onEdit={onEdit}
      />

      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">
            {t('settingsHealthchecks.applyOnRecreate')}
          </p>
          <p className="text-xs text-muted-foreground">
            {applyBlocked ?? t('serviceHealthcheck.applyNowHint')}{' '}
            {canReadDefaults ? (
              <Link
                to={HEALTHCHECK_DEFAULTS_HREF}
                className="text-primary hover:text-primary/80"
              >
                {t('settingsHealthchecks.source.instance_default')}
              </Link>
            ) : (
              t('serviceHealthcheck.adminSetsDefault')
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={busy || applyBlocked !== null}
          onClick={() => setConfirming(true)}
        >
          {applying ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RotateCw className="mr-2 h-4 w-4" />
          )}
          {t('serviceHealthcheck.applyNow')}
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirmLabel}
        destructive={false}
        onConfirm={() => {
          setConfirming(false)
          onApply()
        }}
      />
    </div>
  )
}

/** The Docker healthcheck of a managed service's container. */
export function ServiceHealthcheckCard({
  serviceId,
  serviceName,
  serviceStatus,
}: {
  serviceId: number
  serviceName: string
  /** The service's lifecycle status; a change re-reads whether Apply now
   * is possible (it is not while the service is stopped). */
  serviceStatus?: string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const canReadDefaults = useIsInstanceAdmin()
  const seenStatus = useRef(serviceStatus)
  useEffect(() => {
    if (seenStatus.current === serviceStatus) return
    seenStatus.current = serviceStatus
    void queryClient.invalidateQueries({
      queryKey: getServiceHealthcheckQueryKey({ path: { id: serviceId } }),
    })
  }, [serviceStatus, serviceId, queryClient])
  const queryKey = getServiceHealthcheckQueryKey({ path: { id: serviceId } })
  const query = useQuery(
    getServiceHealthcheckOptions({ path: { id: serviceId } })
  )

  // The card is reused when another service's page opens, and a request
  // still in flight then finishes with this render's callbacks: each one
  // writes to the service it was sent for, captured when it was sent.
  const target = () => ({ serviceName, queryKey })

  const save = useMutation({
    ...updateServiceHealthcheckMutation(),
    onMutate: target,
    onSuccess: (result, _variables, sent) => {
      queryClient.setQueryData(sent.queryKey, result)
      toast.success(
        t('serviceHealthcheck.toast.saved', { serviceName: sent.serviceName }),
        {
          description: t('settingsHealthchecks.applyOnRecreate'),
        }
      )
    },
    onError: (error) =>
      toast.error(t('serviceHealthcheck.toast.saveFailed'), {
        description: problemDetail(
          error,
          t('serviceHealthcheck.toast.saveFailedFallback')
        ),
      }),
    onSettled: (_data, _error, _variables, sent) => {
      if (sent) void queryClient.invalidateQueries({ queryKey: sent.queryKey })
    },
  })

  const apply = useMutation({
    ...applyServiceHealthcheckMutation(),
    onMutate: target,
    onSuccess: (result, _variables, sent) => {
      // Null when it could not be read back; onSettled reads it again.
      if (result.healthcheck)
        queryClient.setQueryData(sent.queryKey, result.healthcheck)
      toast.success(
        t('serviceHealthcheck.toast.recreated', {
          serviceName: sent.serviceName,
        })
      )
    },
    onError: (error, _variables, sent) =>
      toast.error(
        t('serviceHealthcheck.toast.recreateFailed', {
          serviceName: sent?.serviceName ?? serviceName,
        }),
        {
          description: problemDetail(
            error,
            t('serviceHealthcheck.toast.recreateFailedFallback')
          ),
        }
      ),
    onSettled: (_data, _error, _variables, sent) => {
      if (sent) void queryClient.invalidateQueries({ queryKey: sent.queryKey })
    },
  })

  // Another service's page: its form must not show this one's save as
  // pending or failed.
  const { reset: resetSave } = save
  const { reset: resetApply } = apply
  const seenService = useRef(serviceId)
  useEffect(() => {
    if (seenService.current === serviceId) return
    seenService.current = serviceId
    resetSave()
    resetApply()
  }, [serviceId, resetSave, resetApply])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HeartPulse className="h-4 w-4" />
          {t('serviceHealthcheck.cardTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-5 w-72" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {HEALTHCHECK_FIELDS.map((spec) => (
                <Skeleton key={spec.field} className="h-14 w-full" />
              ))}
            </div>
            <Skeleton className="h-9 w-full" />
          </div>
        ) : query.data ? (
          <div className="space-y-4">
            {/* A failed background refresh keeps the form and its edits. */}
            {query.isError ? (
              <Callout
                tone="error"
                title={t('serviceHealthcheck.error.refreshTitle')}
              >
                {problemDetail(
                  query.error,
                  t('serviceHealthcheck.error.refreshFallback')
                )}
              </Callout>
            ) : null}
            <ServiceHealthcheckView
              // Another service's page reuses this card: an open Apply now
              // confirmation must close rather than restart that service.
              key={query.data.service_id}
              healthcheck={query.data}
              saving={save.isPending}
              applying={apply.isPending}
              saveError={
                save.isError
                  ? problemDetail(
                      save.error,
                      t('serviceHealthcheck.toast.saveFailedFallback')
                    )
                  : null
              }
              onEdit={save.reset}
              canReadDefaults={canReadDefaults}
              onSave={(overrides) =>
                save.mutate({ path: { id: serviceId }, body: overrides })
              }
              onApply={() => apply.mutate({ path: { id: serviceId } })}
            />
          </div>
        ) : (
          <ErrorAlert
            title={t('serviceHealthcheck.error.loadTitle')}
            description={problemDetail(
              query.error,
              t('serviceHealthcheck.error.loadFallback')
            )}
            retry={() => query.refetch()}
            retrying={query.isFetching}
          />
        )}
      </CardContent>
    </Card>
  )
}
