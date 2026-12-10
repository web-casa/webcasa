// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button, Callout } from '@temps-sdk/ds'
import { Link } from 'react-router'
import type {
  ReadinessNextAction,
  ServiceReadiness,
} from '@/api/client/types.gen'
import { useI18n } from '@/i18n'
import {
  getFailureKindTitle,
  getNextActionCopy,
  readinessView,
  startingProgress,
} from '@/lib/service-readiness'

export interface ServiceReadinessPanelProps {
  serviceId: number
  status: string
  readiness?: ServiceReadiness | null
  /** Start the service again (re-runs the readiness check). */
  onRetry: () => void
  retryPending?: boolean
  /** Open the image-change (upgrade) dialog. */
  onTryAnotherImage: () => void
  /** Open the delete dialog; the operator confirms there. */
  onRecreate: () => void
  /** Clock override for tests. */
  now?: number
}

/**
 * Startup readiness of a service: why it is still `starting`, or why its
 * initialization failed and what to do about it. Renders nothing for a
 * service that is neither.
 */
export function ServiceReadinessPanel({
  serviceId,
  status,
  readiness,
  onRetry,
  retryPending = false,
  onTryAnotherImage,
  onRecreate,
  now,
}: ServiceReadinessPanelProps) {
  const { t } = useI18n()
  const view = readinessView({ status, readiness }, now)

  if (view.kind === 'starting') {
    return (
      <Callout tone="info" title={t('serviceHealth.readiness.startingTitle')}>
        <div className="space-y-1">
          <p>{t('serviceHealth.readiness.startingBody')}</p>
          <p>{startingProgress(view, t)}</p>
          {view.reason ? (
            <p className="break-words">
              {t('serviceHealth.readiness.lastCheck', { reason: view.reason })}
            </p>
          ) : null}
          {view.restartCount > 0 ? (
            <p>
              {t('serviceHealth.readiness.restartCount', {
                count: view.restartCount,
              })}
            </p>
          ) : null}
        </div>
      </Callout>
    )
  }

  if (view.kind === 'failed') {
    const { failure } = view
    return (
      <Callout
        tone="error"
        title={t('serviceHealth.readiness.failedTitle', {
          kind: getFailureKindTitle(failure.kind, t),
        })}
      >
        <div className="space-y-3">
          <p className="break-words">{failure.reason}</p>
          {failure.log_excerpt.length > 0 ? (
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                {t('serviceHealth.readiness.fromContainerLogs')}
              </p>
              <pre
                tabIndex={0}
                className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-2 font-mono text-xs text-foreground"
              >
                {failure.log_excerpt.join('\n')}
              </pre>
            </div>
          ) : null}
          <p>{t('serviceHealth.readiness.notModifiedNote')}</p>
          {failure.next_actions.length > 0 ? (
            <ul className="space-y-2">
              {failure.next_actions.map((action) => {
                const copy = getNextActionCopy(action, t)
                return (
                  <li
                    key={action}
                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {copy.title}
                      </p>
                      <p>{copy.description}</p>
                    </div>
                    <NextActionButton
                      action={action}
                      serviceId={serviceId}
                      onRetry={onRetry}
                      retryPending={retryPending}
                      onTryAnotherImage={onTryAnotherImage}
                      onRecreate={onRecreate}
                    />
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      </Callout>
    )
  }

  return null
}

function NextActionButton({
  action,
  serviceId,
  onRetry,
  retryPending,
  onTryAnotherImage,
  onRecreate,
}: {
  action: ReadinessNextAction
  serviceId: number
  onRetry: () => void
  retryPending: boolean
  onTryAnotherImage: () => void
  onRecreate: () => void
}) {
  const { t } = useI18n()
  const label = getNextActionCopy(action, t).button
  switch (action) {
    case 'view_logs':
      return (
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link to={`/storage/${serviceId}/logs`}>{label}</Link>
        </Button>
      )
    case 'retry':
      return (
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          busy={retryPending}
          busyLabel={t('serviceHealth.readiness.startingBusy')}
          onClick={onRetry}
        >
          {label}
        </Button>
      )
    case 'try_another_image':
      return (
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={onTryAnotherImage}
        >
          {label}
        </Button>
      )
    case 'recreate_with_fresh_volumes':
      return (
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 text-destructive"
          onClick={onRecreate}
        >
          {label}
        </Button>
      )
  }
}
