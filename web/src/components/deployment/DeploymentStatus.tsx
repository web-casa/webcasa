// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { DeploymentResponse } from '@/api/client'
import { useI18n, type TranslationKey } from '@/i18n'
import { Loader2 } from 'lucide-react'
import { useState, useEffect } from 'react'

const STATUS_KEYS: Record<string, TranslationKey> = {
  completed: 'deployments.status.completed',
  failed: 'deployments.status.failed',
  pending: 'deployments.status.pending',
  running: 'deployments.status.running',
  cancelled: 'deployments.status.cancelled',
  paused: 'deployments.status.paused',
  stopped: 'deployments.status.stopped',
  superseded: 'deployments.status.superseded',
  building: 'deployments.status.building',
}

interface DeploymentStatusProps {
  deployment: DeploymentResponse
}

export function DeploymentStatus({ deployment }: DeploymentStatusProps) {
  const { t } = useI18n()
  const [elapsedTime, setElapsedTime] = useState<number>(0)
  const statusKey = STATUS_KEYS[deployment.status]
  const statusLabel = statusKey ? t(statusKey) : deployment.status

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | undefined

    if (deployment.status === 'running' && deployment.started_at) {
      // Calculate initial elapsed time
      const startTime = new Date(deployment.started_at).getTime()
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setElapsedTime(Math.round((Date.now() - startTime) / 1000))

      // Update elapsed time every second
      intervalId = setInterval(() => {
        setElapsedTime((prev) => prev + 1)
      }, 1000)
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [deployment.status, deployment.started_at])

  if (deployment.status === 'running') {
    return (
      <>
        <Loader2 className="h-3 w-3 animate-spin mr-1 inline-block" />
        {statusLabel} • {elapsedTime}s
      </>
    )
  }

  return (
    <>
      {statusLabel}
      {deployment.finished_at && deployment.started_at && (
        <>
          {' '}
          •{' '}
          {Math.round(
            (new Date(deployment.finished_at).getTime() -
              new Date(deployment.started_at).getTime()) /
              1000
          )}
          s
        </>
      )}
    </>
  )
}
