// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  cancelPgUpgrade,
  getPgUpgrade,
  getPgUpgradeLogs,
  getPgUpgradePhaseLabel,
  isTerminal,
  PG_UPGRADE_PHASES,
  phaseIndex,
  retryPgUpgrade,
  rollbackPgUpgrade,
  type PgUpgrade,
  type PgUpgradePhase,
} from '@/lib/pg-upgrades'
import {
  Button,
  Callout,
  Detail,
  PageState,
  Status,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Circle,
  Loader2,
  RefreshCcw,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { httpStatusOf } from '@/lib/http-error-status'

// Mirrors `statusVariant`'s old Badge mapping — the Detail template's single
// verdict, derived from the record's own status field.
function getUpgradeStatusVerdict(
  status: string,
  t: TranslateFn
): { tone: StatusTone; label: string } {
  switch (status) {
    case 'completed':
      return { tone: 'ok', label: t('majorUpgrade.status.completed') }
    case 'failed':
      return { tone: 'error', label: t('majorUpgrade.status.failed') }
    case 'running':
      return { tone: 'running', label: t('majorUpgrade.status.running') }
    case 'cancelled':
      return { tone: 'idle', label: t('majorUpgrade.status.cancelled') }
    case 'pending':
      return { tone: 'idle', label: t('majorUpgrade.status.pending') }
    default:
      return { tone: 'idle', label: status }
  }
}

interface PhaseRowProps {
  phase: PgUpgradePhase
  state: 'done' | 'current' | 'pending' | 'failed'
}

function PhaseRow({ phase, state }: PhaseRowProps) {
  const { t } = useI18n()
  const icon =
    state === 'done' ? (
      <CheckCircle2 className="h-4 w-4 text-success" />
    ) : state === 'current' ? (
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
    ) : state === 'failed' ? (
      <XCircle className="h-4 w-4 text-destructive" />
    ) : (
      <Circle className="h-4 w-4 text-muted-foreground" />
    )

  return (
    <li className="flex items-center gap-3 py-1.5">
      {icon}
      <span
        className={
          state === 'pending'
            ? 'text-sm text-muted-foreground'
            : 'text-sm font-medium'
        }
      >
        {getPgUpgradePhaseLabel(phase, t)}
      </span>
    </li>
  )
}

function MajorUpgradeDetailSkeleton({
  backAction,
}: {
  backAction: React.ReactNode
}) {
  return (
    <Detail
      title={<div className="h-7 w-56 animate-pulse rounded bg-muted" />}
      actions={backAction}
      facts={[0, 1, 2, 3].map(() => ({
        label: <div className="h-3 w-16 animate-pulse rounded bg-muted" />,
        value: <div className="h-4 w-24 animate-pulse rounded bg-muted" />,
      }))}
      main={
        <>
          <div className="h-48 w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </>
      }
      aside={<div className="h-40 w-full animate-pulse rounded-lg bg-muted" />}
    />
  )
}

export function MajorUpgradeDetail() {
  const { id, upgradeId } = useParams<{ id: string; upgradeId: string }>()
  const { t, formatDate, formatRelativeTime } = useI18n()
  const serviceIdNum = id ? parseInt(id, 10) : NaN
  const upgradeIdNum = upgradeId ? parseInt(upgradeId, 10) : NaN
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [showRollbackDialog, setShowRollbackDialog] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  usePageTitle(t('majorUpgrade.detail.pageTitle', { id: upgradeId ?? '' }))

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.databases'), href: '/storage' },
      {
        label: t('majorUpgrade.detail.breadcrumbService', { id: id ?? '' }),
        href: `/storage/${id}`,
      },
      { label: t('majorUpgrade.detail.pageTitle', { id: upgradeId ?? '' }) },
    ])
  }, [id, upgradeId, setBreadcrumbs, t])

  const upgradeQuery = useQuery<PgUpgrade>({
    queryKey: ['pg-upgrades', serviceIdNum, upgradeIdNum],
    queryFn: () => getPgUpgrade(serviceIdNum, upgradeIdNum),
    enabled: Number.isFinite(serviceIdNum) && Number.isFinite(upgradeIdNum),
    refetchInterval: (query) => {
      // Never poll a read that has failed: a refetch of a query that never
      // had data flips it back to "pending", so the page would alternate
      // between the error and the loading skeleton.
      if (query.state.status === 'error' && query.state.data === undefined)
        return false
      const status = query.state.data?.status
      return status && isTerminal(status) ? false : 2000
    },
  })

  const logsQuery = useQuery({
    queryKey: ['pg-upgrades', serviceIdNum, upgradeIdNum, 'logs'],
    queryFn: () => getPgUpgradeLogs(serviceIdNum, upgradeIdNum),
    enabled: Number.isFinite(serviceIdNum) && Number.isFinite(upgradeIdNum),
    refetchInterval: () => {
      if (upgradeQuery.isError && upgradeQuery.data === undefined) return false
      const status = upgradeQuery.data?.status
      return status && isTerminal(status) ? false : 3000
    },
  })

  const retryMutation = useMutation({
    mutationFn: () => retryPgUpgrade(serviceIdNum, upgradeIdNum),
    onSuccess: () => {
      toast.success(t('majorUpgrade.detail.toast.retryScheduled'))
      queryClient.invalidateQueries({
        queryKey: ['pg-upgrades', serviceIdNum, upgradeIdNum],
      })
    },
    onError: (error: Error) => {
      toast.error(t('majorUpgrade.detail.toast.retryFailed'), {
        description: error.message,
      })
    },
  })

  const cancelMutation = useMutation({
    mutationFn: () => cancelPgUpgrade(serviceIdNum, upgradeIdNum),
    onSuccess: () => {
      toast.success(t('majorUpgrade.detail.toast.cancelRequested'))
      queryClient.invalidateQueries({
        queryKey: ['pg-upgrades', serviceIdNum, upgradeIdNum],
      })
    },
    onError: (error: Error) => {
      toast.error(t('majorUpgrade.detail.toast.cancelFailed'), {
        description: error.message,
      })
    },
  })

  const rollbackMutation = useMutation({
    mutationFn: () => rollbackPgUpgrade(serviceIdNum, upgradeIdNum),
    onSuccess: () => {
      toast.success(t('majorUpgrade.detail.toast.rollbackComplete'), {
        description: t('majorUpgrade.detail.toast.rollbackCompleteDesc'),
      })
      queryClient.invalidateQueries({
        queryKey: ['pg-upgrades', serviceIdNum, upgradeIdNum],
      })
      setShowRollbackDialog(false)
    },
    onError: (error: unknown) => {
      if (handleSensitiveActionError(error, () => rollbackMutation.mutate())) {
        setShowRollbackDialog(false)
        return
      }
      const msg =
        error instanceof Error
          ? error.message
          : ((error as { detail?: string })?.detail ??
            t('majorUpgrade.detail.unknownError'))
      toast.error(t('majorUpgrade.detail.toast.rollbackFailed'), {
        description: msg,
      })
    },
  })

  const backAction = (
    <Button variant="ghost" size="icon" asChild>
      <Link
        to={`/storage/${id}`}
        aria-label={t('majorUpgrade.detail.backToStorageAria')}
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>
    </Button>
  )

  if (!Number.isFinite(serviceIdNum) || !Number.isFinite(upgradeIdNum)) {
    return (
      <PageState
        variant="failed"
        icon={XCircle}
        title={t('majorUpgrade.detail.invalidTitle')}
        description={t('majorUpgrade.detail.invalidDescription')}
        action={backAction}
      />
    )
  }

  if (upgradeQuery.isLoading) {
    return <MajorUpgradeDetailSkeleton backAction={backAction} />
  }

  if (httpStatusOf(upgradeQuery.error) === 404) {
    // The icon-only arrow in `backAction` is easy to miss on a page that has
    // nothing else on it, and the service itself may be the missing record,
    // so offer a labelled way out to both the service and the list.
    return (
      <PageState
        variant="failed"
        icon={XCircle}
        title={t('majorUpgrade.detail.notFoundTitle')}
        description={t('majorUpgrade.detail.notFoundDescription', {
          upgradeId: upgradeIdNum,
          serviceId: serviceIdNum,
        })}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild variant="outline">
              <Link to={`/storage/${id}`}>
                {t('majorUpgrade.detail.backToService')}
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/storage">
                {t('majorUpgrade.detail.allStorageServices')}
              </Link>
            </Button>
          </div>
        }
      />
    )
  }

  if (upgradeQuery.isError || !upgradeQuery.data) {
    return (
      <PageState
        variant="failed"
        icon={XCircle}
        title={t('majorUpgrade.detail.loadErrorTitle')}
        description={
          (upgradeQuery.error as Error | undefined)?.message ??
          t('majorUpgrade.detail.loadErrorFallback')
        }
        action={
          <Button
            onClick={() => {
              // The logs read can have failed in the same outage, and polling
              // stays off once the upgrade turns out to be finished.
              void upgradeQuery.refetch()
              void logsQuery.refetch()
            }}
          >
            {t('common.retry')}
          </Button>
        }
      />
    )
  }

  const upgrade = upgradeQuery.data
  const currentPhaseIdx = phaseIndex(upgrade.phase)
  const phaseState = (idx: number): PhaseRowProps['state'] => {
    if (upgrade.status === 'completed') return 'done'
    if (idx < currentPhaseIdx) return 'done'
    if (idx === currentPhaseIdx) {
      if (upgrade.status === 'failed' || upgrade.status === 'cancelled')
        return 'failed'
      return 'current'
    }
    return 'pending'
  }

  const verdict = getUpgradeStatusVerdict(upgrade.status, t)
  const phaseLabel = (PG_UPGRADE_PHASES as readonly string[]).includes(
    upgrade.phase
  )
    ? getPgUpgradePhaseLabel(upgrade.phase as PgUpgradePhase, t)
    : upgrade.phase

  const facts: DetailFact[] = [
    { label: t('majorUpgrade.detail.fact.attempt'), value: upgrade.attempt },
    {
      label: t('majorUpgrade.detail.fact.phase'),
      value: phaseLabel,
    },
    {
      label: t('majorUpgrade.detail.fact.started'),
      value: upgrade.started_at ? (
        <span title={formatDate(upgrade.started_at, 'dateTimeSeconds')}>
          {formatRelativeTime(upgrade.started_at)}
        </span>
      ) : (
        t('majorUpgrade.detail.notStarted')
      ),
    },
    {
      label: t('majorUpgrade.detail.fact.created'),
      value: (
        <span title={formatDate(upgrade.created_at, 'dateTimeSeconds')}>
          {formatRelativeTime(upgrade.created_at)}
        </span>
      ),
    },
  ]

  return (
    <>
      <Detail
        title={t('majorUpgrade.detail.title', { id: upgrade.id })}
        description={`PostgreSQL ${upgrade.from_version} → ${upgrade.to_version}`}
        verdict={<Status tone={verdict.tone} label={verdict.label} />}
        facts={facts}
        actions={
          <>
            {backAction}
            {upgrade.status === 'pending' || upgrade.status === 'running' ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => cancelMutation.mutate()}
                busy={cancelMutation.isPending}
                busyLabel={t('majorUpgrade.detail.cancelling')}
              >
                <Ban className="h-4 w-4 mr-2" />
                {t('common.cancel')}
              </Button>
            ) : null}
            {upgrade.status === 'failed' || upgrade.status === 'cancelled' ? (
              <Button
                size="sm"
                onClick={() => retryMutation.mutate()}
                busy={retryMutation.isPending}
                busyLabel={t('majorUpgrade.detail.retrying')}
              >
                <RefreshCcw className="h-4 w-4 mr-2" />
                {t('common.retry')}
              </Button>
            ) : null}
            {upgrade.status === 'completed' && upgrade.rollback_volume_name ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setShowRollbackDialog(true)}
                disabled={rollbackMutation.isPending}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                {t('majorUpgrade.detail.rollBack')}
              </Button>
            ) : null}
          </>
        }
        main={
          <>
            {upgrade.error_message ? (
              <Callout
                tone="error"
                title={t('majorUpgrade.detail.upgradeErrorTitle')}
              >
                <span className="break-all font-mono text-xs">
                  {upgrade.error_message}
                </span>
              </Callout>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>{t('majorUpgrade.detail.phasesTitle')}</CardTitle>
                <CardDescription>
                  {t('majorUpgrade.detail.phasesDescription')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {PG_UPGRADE_PHASES.map((phase, idx) => (
                    <PhaseRow
                      key={phase}
                      phase={phase}
                      state={phaseState(idx)}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('majorUpgrade.detail.logsTitle')}</CardTitle>
                <CardDescription>
                  {t('majorUpgrade.detail.logsStreamPrefix')} (
                  <code className="text-xs">{upgrade.log_id}</code>) ·{' '}
                  {isTerminal(upgrade.status)
                    ? t('majorUpgrade.detail.logsStopped')
                    : t('majorUpgrade.detail.logsAutoRefresh')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre
                  tabIndex={0}
                  className="text-xs bg-muted rounded-md p-3 max-h-[480px] overflow-auto whitespace-pre-wrap break-all"
                >
                  {logsQuery.data?.content?.trim() ||
                    t('majorUpgrade.detail.noLogOutput')}
                </pre>
              </CardContent>
            </Card>
          </>
        }
        aside={
          <>
            <Card>
              <CardHeader>
                <CardTitle>{t('majorUpgrade.detail.imagesTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t('majorUpgrade.detail.imageFrom')}
                  </p>
                  <code className="text-xs break-all">
                    {upgrade.from_image}
                  </code>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t('majorUpgrade.detail.imageTo')}
                  </p>
                  <code className="text-xs break-all">{upgrade.to_image}</code>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {t('majorUpgrade.detail.rollbackInfoTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <div>
                  <span className="text-muted-foreground">
                    {t('majorUpgrade.detail.preUpgradeBackupLabel')}{' '}
                  </span>
                  {upgrade.pre_upgrade_backup_id ? (
                    <span className="font-mono">
                      #{upgrade.pre_upgrade_backup_id}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      {t('majorUpgrade.detail.notTakenYet')}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t('majorUpgrade.detail.rollbackVolumeLabel')}{' '}
                  </span>
                  {upgrade.rollback_volume_name ? (
                    <code className="text-xs">
                      {upgrade.rollback_volume_name}
                    </code>
                  ) : (
                    <span className="text-muted-foreground">
                      {t('majorUpgrade.detail.notCreatedYet')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('majorUpgrade.detail.rollbackRetentionNote')}
                </p>
              </CardContent>
            </Card>
          </>
        }
      />

      <AlertDialog
        open={showRollbackDialog}
        onOpenChange={(open: boolean) => {
          if (!rollbackMutation.isPending) setShowRollbackDialog(open)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('majorUpgrade.detail.rollbackDialogTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('majorUpgrade.detail.rollbackDialogDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rollbackMutation.isPending}>
              {t('majorUpgrade.detail.keepUpgradedVersion')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e: { preventDefault: () => void }) => {
                e.preventDefault()
                rollbackMutation.mutate()
              }}
              disabled={rollbackMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {rollbackMutation.isPending
                ? t('majorUpgrade.detail.rollingBack')
                : t('majorUpgrade.detail.rollBack')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {verificationDialog}
    </>
  )
}
