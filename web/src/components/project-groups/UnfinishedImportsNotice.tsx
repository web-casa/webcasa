// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react'
import {
  listInstantiationsOptions,
  retryInstantiationMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { InstantiationResponse, ProjectGroupResponse } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useInvalidateGroups } from './useProjectGroups'

const POLL_INTERVAL_MS = 2000
const DISMISSED_KEY = 'temps.dismissedInstantiations'

function loadDismissed(): Set<number> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY)
    return new Set(raw ? (JSON.parse(raw) as number[]) : [])
  } catch {
    return new Set()
  }
}

/**
 * Imports and template creations into this project that stopped before
 * finishing. The server keeps them, and every step already taken, so they
 * can be continued after the dialog that started them is gone.
 */
export function UnfinishedImportsNotice({
  group,
}: {
  group: ProjectGroupResponse
}) {
  const { t } = useI18n()
  const invalidate = useInvalidateGroups()
  const query = useQuery({
    // The newest page is enough: older unfinished ones were dismissed or
    // retried long ago, and each stays reachable through the CLI.
    ...listInstantiationsOptions({
      query: { group_id: group.id, page: 1, per_page: 20 },
    }),
    // Follow a retry until it finishes.
    refetchInterval: (q) =>
      (q.state.data?.items ?? []).some(
        (item) => item.status === 'running' || item.status === 'pending'
      )
        ? POLL_INTERVAL_MS
        : false,
  })
  const retryImport = useMutation({
    ...retryInstantiationMutation(),
    onError: (err) => {
      toast.error(
        getErrorMessage(err, t('groupImport.unfinished.retryFailed'), t)
      )
    },
    onSettled: () => invalidate(),
  })
  // The import being retried, while its retry request is in flight.
  const retrying = retryImport.isPending
    ? (retryImport.variables?.path.id ?? null)
    : null
  const [dismissed, setDismissed] = useState(loadDismissed)
  const dismiss = (id: number) => {
    const next = new Set(dismissed).add(id)
    setDismissed(next)
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next].slice(-100)))
    } catch {
      // Private mode: dismissed for this page only.
    }
  }

  const items = (query.data?.items ?? []).filter(
    (item) => !dismissed.has(item.id) && item.status !== 'succeeded'
  )

  if (query.isError && !query.data) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <AlertTriangle className="size-3.5" />
        {t('groupImport.unfinished.checkFailed')}
        <Button
          size="sm"
          variant="link"
          className="h-auto p-0 text-xs"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {t('common.retry')}
        </Button>
      </p>
    )
  }
  if (items.length === 0) return null

  const retry = (item: InstantiationResponse) =>
    retryImport.mutate(
      { path: { id: item.id } },
      { onSuccess: () => query.refetch() }
    )

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const done = item.steps.filter((s) => s.status === 'done').length
        const failedStep = item.steps.find((s) => s.status === 'failed')
        const running = item.status === 'running' || item.status === 'pending'
        return (
          <Alert key={item.id} variant={running ? 'default' : 'destructive'}>
            {running ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <AlertTriangle className="size-4" />
            )}
            <AlertTitle>
              {item.status === 'pending'
                ? t('groupImport.unfinished.titlePending', { name: item.name })
                : running
                  ? t('groupImport.unfinished.titleRunning', {
                      name: item.name,
                      done,
                      total: item.steps.length,
                    })
                  : t('groupImport.unfinished.titleStopped', {
                      name: item.name,
                      done,
                      total: item.steps.length,
                    })}
            </AlertTitle>
            <AlertDescription className="space-y-2">
              {!running && (
                <p>
                  {item.status === 'interrupted'
                    ? t('groupImport.unfinished.interruptedReason')
                    : failedStep
                      ? t('groupImport.unfinished.failedStepReason', {
                          label: failedStep.label,
                          error:
                            failedStep.error ??
                            t('groupImport.unfinished.stepFailedWord'),
                        })
                      : (item.error ??
                        t('groupImport.unfinished.genericStepFailed'))}{' '}
                  {t('groupImport.unfinished.retryContinuesHint')}
                </p>
              )}
              {running && <p>{t('groupImport.unfinished.runningHint')}</p>}
              <div className="flex gap-2">
                {!running && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={retrying !== null}
                    onClick={() => retry(item)}
                  >
                    {retrying === item.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <RefreshCw className="size-4" />
                    )}
                    {t('common.retry')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={retrying === item.id}
                  onClick={() => dismiss(item.id)}
                >
                  {t('groupImport.unfinished.dismissAction')}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )
      })}
    </div>
  )
}
