// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeInfoResponse } from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import {
  CONTROL_PLANE_PLACEMENT,
  placementFieldView,
  type StandalonePlacement,
  type WorkerListLoad,
} from '@/lib/service-placement'
import { Loader2, Server } from 'lucide-react'
import { Link } from 'react-router'

interface ServicePlacementFieldProps {
  placement: StandalonePlacement
  workers: readonly NodeInfoResponse[]
  /** Where the worker list stands; "no machine" is only said once it loaded. */
  workersLoad: WorkerListLoad
  onRetryWorkers: () => void
  retryingWorkers: boolean
  onChange: (value: string) => void
  disabled?: boolean
}

/**
 * "Runs on" picker for the inline create form. Hidden when the control
 * plane is the only choice (nothing to decide); otherwise always shown, and
 * it explains itself when no machine can run the service.
 */
export function ServicePlacementField({
  placement,
  workers,
  workersLoad,
  onRetryWorkers,
  retryingWorkers,
  onChange,
  disabled,
}: ServicePlacementFieldProps) {
  const { t } = useI18n()
  const view = placementFieldView(placement, workers.length, workersLoad)
  if (view === 'hidden') return null
  if (view === 'loading') {
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-9 w-full" />
      </div>
    )
  }
  if (view === 'load-error') {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('serviceCreate.placement.loadErrorTitle')}</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>{t('serviceCreate.placement.loadErrorBody')}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetryWorkers}
            disabled={retryingWorkers}
          >
            {retryingWorkers && (
              <Loader2 className="mr-2 h-3 w-3 animate-spin" />
            )}
            {t('serviceCreate.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  if (view === 'no-target') {
    return (
      <Alert variant="destructive">
        <AlertTitle>
          {t('serviceCreate.placement.noTargetDatabaseTitle')}
        </AlertTitle>
        <AlertDescription>
          {t('serviceCreate.placement.noTargetPrefix')}{' '}
          <Link to="/settings/nodes" className="underline">
            {t('serviceCreate.placement.joinWorkerLink')}
          </Link>{' '}
          {t('serviceCreate.placement.noTargetSuffix')}
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <div className="space-y-2">
      <Label htmlFor="service-placement">
        {t('serviceCreate.placement.runsOn')}
      </Label>
      <Select
        value={placement.value ?? undefined}
        onValueChange={onChange}
        disabled={disabled}
      >
        <SelectTrigger id="service-placement">
          <SelectValue
            placeholder={t('serviceCreate.placement.selectMachine')}
          />
        </SelectTrigger>
        <SelectContent>
          {placement.offerControlPlane && (
            <SelectItem value={CONTROL_PLANE_PLACEMENT}>
              <div className="flex items-center gap-2">
                <Server className="h-3 w-3" />
                {t('serviceCreate.placement.controlPlane')}
              </div>
            </SelectItem>
          )}
          {workers.map((node) => (
            <SelectItem key={node.id} value={String(node.id)}>
              <div className="flex items-center gap-2">
                <Server className="h-3 w-3" />
                {node.name}
                <span className="text-muted-foreground text-xs">
                  ({node.private_address})
                </span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {placement.chosenUnavailable ? (
        <p className="text-sm text-destructive">
          {t('serviceCreate.placement.chosenUnavailableInline')}
        </p>
      ) : (
        !placement.offerControlPlane && (
          <p className="text-xs text-muted-foreground">
            {t('serviceCreate.placement.workerOnlyHint')}
          </p>
        )
      )}
    </div>
  )
}
