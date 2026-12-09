// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  DeploymentRestorePlanResponse,
  RestoreAvailability,
  RestoreStrategy,
  RestoreTargetKind,
} from '@/api/client'
import { getDeploymentRestorePlanOptions } from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GitCommit,
  Info,
  Loader2,
  Pin,
  RotateCcw,
} from 'lucide-react'

export interface RollbackTargetSummary {
  id: number
  environmentName?: string
  pinned?: boolean
}

interface RollbackConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: number
  deployment: RollbackTargetSummary | null
  isRollingBack?: boolean
  onConfirm: (deploymentId: number) => void | Promise<void>
}

function strategyLabelKey(strategy: RestoreStrategy) {
  switch (strategy) {
    case 'reuse_image':
      return 'restorePlan.strategy.reuse_image' as const
    case 'reuse_static':
      return 'restorePlan.strategy.reuse_static' as const
    case 'git_rebuild':
      return 'restorePlan.strategy.git_rebuild' as const
    case 'unavailable':
      return 'restorePlan.strategy.unavailable' as const
  }
}

function availabilityLabelKey(availability: RestoreAvailability) {
  switch (availability) {
    case 'verified':
      return 'restorePlan.availability.verified' as const
    case 'metadata_only':
      return 'restorePlan.availability.metadata_only' as const
    case 'unknown':
      return 'restorePlan.availability.unknown' as const
    case 'unavailable':
      return 'restorePlan.availability.unavailable' as const
  }
}

function targetKindLabelKey(targetKind: RestoreTargetKind) {
  switch (targetKind) {
    case 'local':
      return 'restorePlan.target.local' as const
    case 'worker':
      return 'restorePlan.target.worker' as const
    case 'ssh':
      return 'restorePlan.target.ssh' as const
  }
}

function availabilityBadgeVariant(
  availability: RestoreAvailability
): { variant: 'secondary' | 'destructive' | 'outline'; className: string } {
  switch (availability) {
    case 'verified':
      return {
        variant: 'secondary',
        className:
          'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      }
    case 'metadata_only':
    case 'unknown':
      return {
        variant: 'secondary',
        className:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
      }
    case 'unavailable':
      return {
        variant: 'destructive',
        className: '',
      }
  }
}

function strategyBadgeVariant(
  strategy: RestoreStrategy
): { variant: 'secondary' | 'destructive' | 'outline'; className: string } {
  switch (strategy) {
    case 'reuse_image':
    case 'reuse_static':
      return {
        variant: 'secondary',
        className:
          'bg-blue-500/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
      }
    case 'git_rebuild':
      return {
        variant: 'secondary',
        className:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
      }
    case 'unavailable':
      return {
        variant: 'destructive',
        className: '',
      }
  }
}

function PlanNotice({ plan }: { plan: DeploymentRestorePlanResponse }) {
  const { locale, t } = useI18n()
  const useServerReason = locale === 'en' && Boolean(plan.reason)

  if (!plan.can_rollback) {
    return (
      <div className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <p>
          {useServerReason
            ? plan.reason
            : t('restorePlan.notice.unavailableFallback')}
        </p>
      </div>
    )
  }

  if (plan.requires_rebuild) {
    const localizedRebuild = plan.commit_sha
      ? t('restorePlan.notice.rebuild')
      : t('restorePlan.notice.rebuildBranch')
    return (
      <div className="flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <p>{useServerReason ? plan.reason : localizedRebuild}</p>
      </div>
    )
  }

  if (
    plan.availability === 'metadata_only' ||
    plan.availability === 'unknown'
  ) {
    return (
      <div className="flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          {useServerReason
            ? plan.reason
            : t('restorePlan.notice.remoteHonesty')}
        </p>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-900 dark:text-emerald-200">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      <p>{useServerReason ? plan.reason : t('restorePlan.notice.verified')}</p>
    </div>
  )
}

export function RollbackConfirmDialog({
  open,
  onOpenChange,
  projectId,
  deployment,
  isRollingBack = false,
  onConfirm,
}: RollbackConfirmDialogProps) {
  const { t } = useI18n()

  const {
    data: plan,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    ...getDeploymentRestorePlanOptions({
      path: {
        project_id: projectId,
        deployment_id: deployment?.id ?? 0,
      },
    }),
    enabled: open && deployment !== null,
    staleTime: 0,
  })

  const planMatchesTarget = Boolean(
    plan &&
      deployment &&
      plan.project_id === projectId &&
      plan.deployment_id === deployment.id
  )

  const canConfirm = Boolean(
    deployment &&
      !isLoading &&
      !isFetching &&
      !isError &&
      planMatchesTarget &&
      plan?.can_rollback &&
      !isRollingBack
  )

  const isPinned = Boolean(
    (planMatchesTarget ? plan?.pinned : undefined) ?? deployment?.pinned
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isRollingBack) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="size-4" />
            <span>{t('restorePlan.title')}</span>
            {deployment && (
              <Badge variant="outline" className="font-mono text-xs">
                #{deployment.id}
              </Badge>
            )}
            {isPinned && (
              <Badge
                variant="secondary"
                className="flex items-center gap-1 text-xs"
              >
                <Pin className="size-3" />
                {t('deploymentPin.badge')}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {deployment
              ? t('restorePlan.description', { id: deployment.id })
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {isLoading || (isFetching && !planMatchesTarget) ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>{t('restorePlan.loading')}</span>
            </div>
          ) : isError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm font-medium text-destructive">
                    {t('restorePlan.loadErrorTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {getErrorMessage(
                      error,
                      t('restorePlan.loadErrorFallback')
                    )}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                  >
                    {t('restorePlan.retry')}
                  </Button>
                </div>
              </div>
            </div>
          ) : plan && planMatchesTarget ? (
            <>
              <dl className="grid grid-cols-1 gap-2.5 rounded-md border bg-muted/30 p-3 text-xs sm:grid-cols-2">
                <div className="space-y-1">
                  <dt className="text-muted-foreground">
                    {t('restorePlan.field.strategy')}
                  </dt>
                  <dd>
                    <Badge
                      variant={strategyBadgeVariant(plan.strategy).variant}
                      className={strategyBadgeVariant(plan.strategy).className}
                    >
                      {t(strategyLabelKey(plan.strategy))}
                    </Badge>
                  </dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-muted-foreground">
                    {t('restorePlan.field.availability')}
                  </dt>
                  <dd>
                    <Badge
                      variant={
                        availabilityBadgeVariant(plan.availability).variant
                      }
                      className={
                        availabilityBadgeVariant(plan.availability).className
                      }
                    >
                      {t(availabilityLabelKey(plan.availability))}
                    </Badge>
                  </dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-muted-foreground">
                    {t('restorePlan.field.target')}
                  </dt>
                  <dd className="font-medium text-foreground">
                    {t(targetKindLabelKey(plan.target_kind))}
                    {deployment?.environmentName
                      ? ` · ${deployment.environmentName}`
                      : ''}
                  </dd>
                </div>

                {plan.commit_sha && (
                  <div className="space-y-1">
                    <dt className="text-muted-foreground">
                      {t('restorePlan.field.commit')}
                    </dt>
                    <dd className="flex items-center gap-1 font-mono text-foreground">
                      <GitCommit className="size-3.5 text-muted-foreground" />
                      <span>{plan.commit_sha.slice(0, 7)}</span>
                    </dd>
                  </div>
                )}

                {plan.image_name && (
                  <div className="space-y-1 sm:col-span-2">
                    <dt className="text-muted-foreground">
                      {t('restorePlan.field.image')}
                    </dt>
                    <dd
                      className="truncate font-mono text-foreground"
                      title={plan.image_name}
                    >
                      {plan.image_name}
                    </dd>
                  </div>
                )}
              </dl>

              <PlanNotice plan={plan} />
            </>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isRollingBack}
          >
            {t('restorePlan.cancel')}
          </Button>
          <Button
            onClick={() => {
              if (deployment && canConfirm) {
                void onConfirm(deployment.id)
              }
            }}
            disabled={!canConfirm}
          >
            {isRollingBack && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isRollingBack
              ? t('restorePlan.confirming')
              : t('restorePlan.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
