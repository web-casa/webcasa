// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Recording every outbound connection a workload makes, as OpenTelemetry
 * logs. One card for every kind of workload: the page says which one
 * (`sandboxEgress(id)`, `environmentEgress(projectId, environmentId)`). Off
 * by default. When it cannot work here (no node the workload runs on can
 * record), the card stays visible in an onboarding state that shows what a
 * record looks like and says exactly what is missing, with a link to where
 * it is fixed.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Radar } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import type { EgressRecordingStatus } from './egress-recording'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'

import {
  canToggle,
  egressRecordsKey,
  egressStatusKey,
  EXAMPLE_RECORDS,
  type EgressWorkload,
} from './egress-recording'

const DEFAULT_ENVIRONMENT_APPLIES_NOTE =
  'Applies to containers started after it is turned on: redeploy to start recording. Only HTTPS to public destinations goes through the recorder (plain HTTP stays direct, and a proxy the deployment or its image sets is kept), and those requests depend on the recorder on the node being up until the containers started while recording was on are replaced, even after it is turned off.'

function localizedNoun(noun: string, t: TranslateFn): string {
  if (noun === 'sandbox') return t('projectOutbound.noun.sandbox')
  if (noun === 'environment') return t('projectOutbound.noun.environment')
  return noun
}

export function OutboundRecordingCard({
  workload,
  disabled = false,
  disabledNote,
}: {
  workload: EgressWorkload
  /** A workload that is gone freezes the control. */
  disabled?: boolean
  /** Why it is frozen, e.g. "A destroyed sandbox makes no connections." */
  disabledNote?: string
}) {
  const { t } = useI18n()
  const noun = localizedNoun(workload.noun, t)
  const queryClient = useQueryClient()
  const statusKey = egressStatusKey(workload)
  const status = useQuery({
    queryKey: statusKey,
    queryFn: ({ signal }) => workload.status(signal),
    enabled: !disabled,
  })
  const save = useMutation({
    mutationFn: (enabled: boolean) => workload.setEnabled(enabled),
    meta: { errorTitle: t('projectOutbound.recording.toggleErrorTitle') },
    onSuccess: (next) => {
      queryClient.setQueryData(statusKey, next)
      queryClient.invalidateQueries({ queryKey: egressRecordsKey(workload) })
      for (const queryKey of workload.invalidates ?? []) {
        queryClient.invalidateQueries({ queryKey })
      }
      if (!next.enabled) {
        toast.success(t('projectOutbound.recording.toast.disabled'))
      } else if (!next.configured) {
        toast.warning(
          t('projectOutbound.recording.toast.enabledNotConfigured'),
          {
            description: next.reason ?? undefined,
          }
        )
      } else {
        toast.success(t('projectOutbound.recording.toast.enabled'))
      }
    },
  })

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Radar className="h-4 w-4" aria-hidden />
          {t('projectOutbound.recording.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {disabled ? (
          <p className="text-sm text-muted-foreground">
            {disabledNote ??
              t('projectOutbound.recording.disabledFallback', { noun })}
          </p>
        ) : status.isError ? (
          <ErrorAlert
            title={t('projectOutbound.recording.loadErrorTitle')}
            description={problemDetail(
              status.error,
              t('projectOutbound.recording.loadErrorFallback', { noun })
            )}
            retry={() => status.refetch()}
            retrying={status.isFetching}
          />
        ) : status.data === undefined ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <RecordingBody
            workload={workload}
            noun={noun}
            status={status.data}
            pending={save.isPending}
            onToggle={(enabled) => save.mutate(enabled)}
          />
        )}
      </CardContent>
    </Card>
  )
}

function RecordingBody({
  workload,
  noun,
  status,
  pending,
  onToggle,
}: {
  workload: EgressWorkload
  noun: string
  status: EgressRecordingStatus
  pending: boolean
  onToggle: (enabled: boolean) => void
}) {
  const { t } = useI18n()
  const toggleable = canToggle(status, false) && !pending
  // A workload on several nodes records where a node can; say where not.
  const unrecorded = status.configured
    ? status.nodes.filter((node) => !node.recording)
    : []
  const blockingNode =
    status.nodes.find((node) => !node.recording)?.node_name ??
    t('projectOutbound.recording.theNode')
  const appliesNote =
    workload.appliesNote === DEFAULT_ENVIRONMENT_APPLIES_NOTE
      ? t('projectOutbound.recording.environmentAppliesNote')
      : workload.appliesNote
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <label
          htmlFor="egress-recording-switch"
          className="text-sm [overflow-wrap:anywhere]"
        >
          {t('projectOutbound.recording.switchLabel', { noun })}
        </label>
        <Switch
          id="egress-recording-switch"
          checked={status.enabled}
          disabled={!toggleable}
          onCheckedChange={onToggle}
        />
      </div>

      {!status.configured && (
        <div
          role="status"
          className="space-y-2 rounded-md border border-dashed p-3 text-sm"
        >
          <p className="font-medium">
            {status.enabled
              ? t('projectOutbound.recording.onButNothingRecorded')
              : t('projectOutbound.recording.notAvailable', { noun })}
          </p>
          <p className="text-muted-foreground [overflow-wrap:anywhere]">
            {status.reason}
          </p>
          {status.setup_path && (
            <Link
              to={status.setup_path}
              className="inline-block text-xs underline underline-offset-4"
            >
              {t('projectOutbound.recording.openInNodes', {
                node: blockingNode,
              })}
            </Link>
          )}
          <p className="text-xs text-muted-foreground">
            {t('projectOutbound.recording.exampleIntro')}
          </p>
          <ul className="space-y-1 font-mono text-xs text-muted-foreground">
            {EXAMPLE_RECORDS.map((line) => (
              <li key={line} className="[overflow-wrap:anywhere]">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}

      {appliesNote && status.configured && (
        <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {appliesNote}
        </p>
      )}

      {unrecorded.length > 0 && (
        <ul
          aria-label={t('projectOutbound.recording.unrecordedNodesAria')}
          className="space-y-1 text-xs text-muted-foreground"
        >
          {unrecorded.map((node) => (
            <li key={node.node_id} className="[overflow-wrap:anywhere]">
              {t('projectOutbound.recording.notRecordedOnNode', {
                node: node.node_name,
                reason: node.reason ?? '',
              })}
            </li>
          ))}
        </ul>
      )}

      {status.configured && (
        <p className="text-xs text-muted-foreground">
          {t('projectOutbound.recording.privacyNote')}
          {status.enabled && status.logs_path && (
            <>
              {' '}
              <Link
                to={status.logs_path}
                className="underline underline-offset-4"
              >
                {t('projectOutbound.recording.openRecordedConnections')}
              </Link>
            </>
          )}
        </p>
      )}
    </>
  )
}
