// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import {
  attachScheduleServicesMutation,
  deleteBackupScheduleMutation,
  detachScheduleServiceMutation,
  disableBackupScheduleMutation,
  enableBackupScheduleMutation,
  getBackupScheduleOptions,
  getBackupScheduleQueryKey,
  getS3SourceOptions,
  listScheduleServicesOptions,
  listScheduleServicesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import {
  BackupScheduleResponse,
  ExternalServiceSummary,
} from '@/api/client/types.gen'
import { ScheduleServicesSelector } from '@/components/backups/ScheduleServicesSelector'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
import { RefreshButton } from '@/components/ui/refresh-button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  cleanupExpiredBackups,
  type RetentionCleanupReport,
} from '@/lib/backup-cleanup'
import {
  listScheduleRunsOptions,
  runScheduleNow,
  type ScheduleRunSummary,
} from '@/lib/schedule-runs'
import {
  Button,
  Detail,
  PageState,
  Status,
  fmtDateTime,
  useUrlState,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'
import { coverageSummary } from '@/lib/backup-coverage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  DatabaseBackup,
  Eraser,
  HardDrive,
  Loader2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

// ── Local helpers ─────────────────────────────────────────────────────────────

/** Duration from ms: "1h 5m", "32m 10s", "45s", or "—" for invalid. */
function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const remSeconds = seconds % 60
  if (minutes < 60)
    return remSeconds ? `${minutes}m ${remSeconds}s` : `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const remMinutes = minutes % 60
  return remMinutes ? `${hours}h ${remMinutes}m` : `${hours}h`
}

/** Wall-clock timeout from seconds: "4h", "1h 30m", "20m". */
function formatTimeoutSecs(secs: number): string {
  if (secs <= 0) return '—'
  const hours = Math.floor(secs / 3600)
  const minutes = Math.floor((secs % 3600) / 60)
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  return `${minutes}m`
}

function stateBadgeVariant(
  state: string
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (state) {
    case 'completed':
      return 'default'
    case 'failed':
      return 'destructive'
    case 'running':
    case 'pending':
      return 'secondary'
    default:
      return 'outline'
  }
}

function runStateLabel(state: string, t: TranslateFn): string {
  switch (state) {
    case 'completed':
      return t('backupSchedule.runState.completed')
    case 'failed':
      return t('backupSchedule.runState.failed')
    case 'running':
      return t('backupSchedule.runState.running')
    case 'pending':
      return t('backupSchedule.runState.pending')
    case 'cancelled':
      return t('backupSchedule.runState.cancelled')
    default:
      return state
  }
}

function triggerLabel(trigger: string, t: TranslateFn): string {
  switch (trigger) {
    case 'scheduled':
      return t('backupSchedule.trigger.scheduled')
    case 'manual':
      return t('backupSchedule.trigger.manual')
    case 'cron':
      return t('backupSchedule.trigger.cron')
    default:
      return trigger
  }
}

function backupTypeLabel(type: string, t: TranslateFn): string {
  switch (type) {
    case 'scheduled':
      return t('backupDetail.backupType.scheduled')
    case 'manual':
      return t('backupDetail.backupType.manual')
    case 'full':
      return t('backupDetail.backupType.full')
    case 'incremental':
      return t('backupDetail.backupType.incremental')
    default:
      return type
  }
}

/**
 * One row in the run-history table. Renders the per-tick summary and lazily
 * fetches the child job list when expanded.
 */
function RunRow({ run }: { run: ScheduleRunSummary }) {
  const { t } = useI18n()
  // Negative `run_id` are synthetic legacy rows (pre-fan-out backups). They
  // have no run-detail page, so render as a plain non-linked row.
  const isLegacy = run.run_id < 0

  const durationMs =
    run.started_at && run.finished_at
      ? new Date(run.finished_at).getTime() - new Date(run.started_at).getTime()
      : null

  const detailUrl = `/backups/schedules/${run.schedule_id}/runs/${run.run_id}`

  return (
    <TableRow className="hover:bg-muted/50">
      <TableCell className="font-mono text-xs">
        {isLegacy ? (
          fmtDateTime(run.started_at)
        ) : (
          <Link to={detailUrl} className="hover:underline">
            {fmtDateTime(run.started_at)}
          </Link>
        )}
      </TableCell>

      <TableCell className="hidden text-base text-muted-foreground sm:table-cell sm:text-sm">
        {durationMs !== null
          ? formatDuration(durationMs)
          : run.aggregate_state === 'running' ||
              run.aggregate_state === 'pending'
            ? '…'
            : '—'}
      </TableCell>

      <TableCell>
        <Badge variant={stateBadgeVariant(run.aggregate_state)}>
          {runStateLabel(run.aggregate_state, t)}
        </Badge>
      </TableCell>

      <TableCell className="hidden text-base text-muted-foreground md:table-cell md:text-sm">
        {triggerLabel(run.triggered_by, t)}
      </TableCell>

      <TableCell className="text-base sm:text-sm">
        {run.failed_jobs > 0 ? (
          <span className="text-destructive">
            {run.completed_jobs} / {run.total_jobs}
            <span className="hidden sm:inline">
              {' '}
              (
              <span className="font-medium">
                {t('backupSchedule.detail.failedCount', {
                  count: run.failed_jobs,
                })}
              </span>
              )
            </span>
            <span className="ml-1 font-medium sm:hidden">
              ·{' '}
              {t('backupSchedule.detail.failedCount', {
                count: run.failed_jobs,
              })}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">
            {run.completed_jobs} / {run.total_jobs}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ScheduleDetail() {
  const { id } = useParams<{ id: string }>()
  const scheduleId = id ? parseInt(id) : undefined
  const navigate = useNavigate()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { t, tPlural, locale } = useI18n()
  const queryClient = useQueryClient()

  // Run-history pagination lives in the URL (RULES.md "the URL is the
  // state") so a refreshed or shared link reproduces the same page.
  const { get: getRunsUrlState, patch: patchRunsUrlState } =
    useUrlState<'page'>()
  const page = Math.max(1, Number(getRunsUrlState('page') ?? '1') || 1)
  const setPage = (next: number) =>
    patchRunsUrlState({ page: next <= 1 ? undefined : next })
  const pageSize = 20

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showCleanupDialog, setShowCleanupDialog] = useState(false)
  const [confirmCleanupOpen, setConfirmCleanupOpen] = useState(false)
  const [detachTarget, setDetachTarget] =
    useState<ExternalServiceSummary | null>(null)
  const [cleanupReport, setCleanupReport] =
    useState<RetentionCleanupReport | null>(null)
  const [showAttachDialog, setShowAttachDialog] = useState(false)
  const [pendingAttachIds, setPendingAttachIds] = useState<number[]>([])

  // ── Data fetching ──────────────────────────────────────────────────────────

  const {
    data: schedule,
    isLoading: isLoadingSchedule,
    error: scheduleError,
    refetch: refetchSchedule,
  } = useQuery({
    ...getBackupScheduleOptions({ path: { id: scheduleId! } }),
    enabled: !!scheduleId,
  })

  const { data: s3Source } = useQuery({
    ...getS3SourceOptions({ path: { id: schedule?.s3_source_id ?? 0 } }),
    enabled: !!schedule?.s3_source_id,
  })

  const { data: runsData, isLoading: isLoadingRuns } = useQuery({
    ...listScheduleRunsOptions(scheduleId, page, pageSize),
  })

  // ── Mutations ──────────────────────────────────────────────────────────────

  const runNowMutation = useMutation({
    mutationFn: () => runScheduleNow(scheduleId!),
    onSuccess: (data) => {
      toast.success(t('backupSchedule.detail.toast.runEnqueuedTitle'), {
        description: tPlural(
          data.jobs.length,
          'backupSchedule.detail.toast.runEnqueuedDesc.one',
          'backupSchedule.detail.toast.runEnqueuedDesc.other',
          { runId: data.schedule_run_id }
        ),
      })
      void queryClient.invalidateQueries({
        queryKey: ['schedule-runs', scheduleId],
      })
      // Navigate to the new run detail page so the user sees per-job progress.
      navigate(`/backups/schedules/${scheduleId}/runs/${data.schedule_run_id}`)
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : t('backupDetail.unknownError')
      toast.error(t('backupSchedule.detail.toast.enqueueFailed'), {
        description: message,
      })
    },
  })

  const disableMutation = useMutation({
    ...disableBackupScheduleMutation(),
    onSuccess: () => {
      toast.success(t('backupSchedule.detail.toast.disabled'))
      void queryClient.invalidateQueries({
        queryKey: getBackupScheduleOptions({ path: { id: scheduleId! } })
          .queryKey,
      })
    },
    onError: () => toast.error(t('backupSchedule.detail.toast.disableFailed')),
  })

  const enableMutation = useMutation({
    ...enableBackupScheduleMutation(),
    onSuccess: () => {
      toast.success(t('backupSchedule.detail.toast.enabled'))
      void queryClient.invalidateQueries({
        queryKey: getBackupScheduleOptions({ path: { id: scheduleId! } })
          .queryKey,
      })
    },
    onError: () => toast.error(t('backupSchedule.detail.toast.enableFailed')),
  })

  const deleteMutation = useMutation({
    ...deleteBackupScheduleMutation(),
    onSuccess: () => {
      toast.success(t('backupSchedule.detail.toast.deleted'))
      navigate('/backups')
    },
    onError: () => toast.error(t('backupSchedule.detail.toast.deleteFailed')),
    onSettled: () => setShowDeleteDialog(false),
  })

  const cleanupPreviewMutation = useMutation({
    mutationFn: () =>
      cleanupExpiredBackups({ dryRun: true, scheduleId: scheduleId! }),
    onSuccess: setCleanupReport,
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : t('backupDetail.unknownError')
      toast.error(t('backupSchedule.detail.toast.cleanupPreviewFailed'), {
        description: message,
      })
    },
  })

  const cleanupExecuteMutation = useMutation({
    mutationFn: (expectedBackupIds: string[]) =>
      cleanupExpiredBackups({ scheduleId: scheduleId!, expectedBackupIds }),
    onSuccess: (report) => {
      setCleanupReport(report)
      if (report.failed === 0) {
        toast.success(t('backupSchedule.detail.toast.cleanupDeletedTitle'), {
          description: tPlural(
            report.deleted,
            'backupSchedule.detail.toast.cleanupDeletedDesc.one',
            'backupSchedule.detail.toast.cleanupDeletedDesc.other'
          ),
        })
      } else {
        toast.warning(t('backupSchedule.detail.toast.cleanupPartialTitle'), {
          description: t('backupSchedule.detail.toast.cleanupPartialDesc', {
            deleted: report.deleted,
            failed: report.failed,
          }),
        })
      }
      void queryClient.invalidateQueries({
        queryKey: ['schedule-runs', scheduleId],
      })
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : t('backupDetail.unknownError')
      toast.error(t('backupSchedule.detail.toast.cleanupFailed'), {
        description: message,
      })
    },
  })

  const openCleanupDialog = () => {
    setCleanupReport(null)
    setShowCleanupDialog(true)
    cleanupPreviewMutation.mutate()
  }

  // ── Service attachment ────────────────────────────────────────────────────

  const {
    data: attachedServices,
    isLoading: isLoadingServices,
    isError: isServicesError,
    error: servicesError,
    isFetching: isFetchingServices,
    refetch: refetchServices,
  } = useQuery({
    ...listScheduleServicesOptions({ path: { id: scheduleId! } }),
    enabled: !!scheduleId,
  })

  const attachMutation = useMutation({
    ...attachScheduleServicesMutation(),
    meta: { errorTitle: t('backupSchedule.detail.toast.attachError') },
    onSuccess: () => {
      toast.success(t('backupSchedule.detail.toast.attachSuccess'))
      void queryClient.invalidateQueries({
        queryKey: listScheduleServicesQueryKey({
          path: { id: scheduleId! },
        }),
      })
      setShowAttachDialog(false)
      setPendingAttachIds([])
    },
  })

  const detachMutation = useMutation({
    ...detachScheduleServiceMutation(),
    meta: { errorTitle: t('backupSchedule.detail.toast.detachError') },
    // Not onError: a local onError replaces the app-wide error toast.
    onSettled: () => setDetachTarget(null),
    onSuccess: () => {
      toast.success(t('backupSchedule.detail.toast.detachSuccess'))
      void queryClient.invalidateQueries({
        queryKey: listScheduleServicesQueryKey({
          path: { id: scheduleId! },
        }),
      })
    },
  })

  // ── Breadcrumbs ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!schedule) return
    setBreadcrumbs([
      { label: t('backups.title'), href: '/backups' },
      {
        label:
          s3Source?.name ??
          t('backupSchedule.detail.s3SourceFallback', {
            id: schedule.s3_source_id,
          }),
        href: `/backups/s3-sources/${schedule.s3_source_id}`,
      },
      { label: schedule.name },
    ])
  }, [setBreadcrumbs, schedule, s3Source, t])

  usePageTitle(schedule?.name ?? t('backupSchedule.detail.fallbackTitle'))

  // ── Pagination helpers ─────────────────────────────────────────────────────

  const total = runsData?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rangeStart = (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, total)

  // ── Render helpers ─────────────────────────────────────────────────────────

  // The record recipe's facts grid already covers cron/backup type/retention/
  // last run/next run (title -> verdict -> facts), so this card sticks to
  // the config that didn't fit the 6-fact ceiling — no duplicated values.
  function renderScheduleConfigCard(s: BackupScheduleResponse) {
    return (
      <Card className="overflow-hidden shadow-none">
        <CardHeader className="border-b px-5 py-4">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <CalendarDays className="h-5 w-5" />
            {t('backupSchedule.detail.config.title')}
          </CardTitle>
          <CardDescription>
            {t('backupSchedule.detail.config.description')}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5">
          <dl className="divide-y [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 [&_dt]:mb-1">
            <div>
              <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                {t('backupSchedule.detail.config.maxRuntime')}
              </dt>
              <dd className="text-base text-muted-foreground sm:text-sm">
                {s.max_runtime_secs
                  ? formatTimeoutSecs(s.max_runtime_secs)
                  : t('s3SourceDetail.schedules.engineDefault')}
              </dd>
            </div>
            {s.description && (
              <div className="sm:col-span-2">
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('backupSchedule.detail.config.descriptionLabel')}
                </dt>
                <dd className="text-base sm:text-sm">{s.description}</dd>
              </div>
            )}
            {s3Source && (
              <div>
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('backupSchedule.detail.config.s3Source')}
                </dt>
                <dd>
                  <Link
                    to={`/backups/s3-sources/${s.s3_source_id}`}
                    className="text-base text-primary hover:underline sm:text-sm"
                  >
                    {s3Source.name}
                  </Link>
                </dd>
              </div>
            )}
            {(s.target_all_services || attachedServices) && (
              <div className="sm:col-span-2">
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('backupSchedule.detail.config.backsUp')}
                </dt>
                <dd className="text-base sm:text-sm">
                  {coverageSummary(s, attachedServices?.length ?? 0, t, locale)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                {t('backupSchedule.detail.config.controlPlane')}
              </dt>
              <dd className="text-base sm:text-sm">
                {s.include_control_plane ? (
                  <span>
                    {t('backupSchedule.detail.config.included')}{' '}
                    <span className="text-muted-foreground">
                      {t('backupSchedule.detail.config.includedNote')}
                    </span>
                  </span>
                ) : (
                  <span>
                    {t('backupSchedule.detail.config.skipped')}{' '}
                    <span className="text-muted-foreground">
                      {t('backupSchedule.detail.config.skippedNote')}
                    </span>
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    )
  }

  // ── Loading state ──────────────────────────────────────────────────────────

  const backAction = (
    <Button variant="ghost" size="sm" asChild>
      <Link to="/backups">
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t('s3SourceDetail.backToBackups')}
      </Link>
    </Button>
  )

  if (isLoadingSchedule) {
    return (
      <Detail
        title={<Skeleton className="h-7 w-56" />}
        actions={backAction}
        facts={[0, 1, 2, 3].map(() => ({
          label: <Skeleton className="h-3 w-16" />,
          value: <Skeleton className="h-4 w-24" />,
        }))}
        main={<Skeleton className="h-96 w-full" />}
        aside={<Skeleton className="h-64 w-full" />}
      />
    )
  }

  if (scheduleError && !schedule) {
    return (
      <PageState
        variant="failed"
        icon={AlertCircle}
        title={t('backupSchedule.detail.loadErrorTitle')}
        description={
          scheduleError instanceof Error
            ? scheduleError.message
            : t('backupDetail.unexpectedError')
        }
        action={
          <div className="flex gap-2">
            <Button onClick={() => void refetchSchedule()}>
              {t('common.retry')}
            </Button>
            {backAction}
          </div>
        }
      />
    )
  }

  if (!schedule) {
    return (
      <PageState
        variant="failed"
        icon={AlertCircle}
        title={t('backupSchedule.notFoundTitle')}
        description={t('backupSchedule.detail.notFoundDesc')}
        action={backAction}
      />
    )
  }

  // ── Main render ────────────────────────────────────────────────────────────

  const SCHEDULE_STATUS_VERDICT: Record<
    'enabled' | 'disabled',
    { tone: StatusTone; label: string }
  > = {
    enabled: { tone: 'ok', label: t('s3SourceDetail.schedules.statusEnabled') },
    disabled: {
      tone: 'idle',
      label: t('s3SourceDetail.schedules.statusDisabled'),
    },
  }
  const verdict =
    SCHEDULE_STATUS_VERDICT[schedule.enabled ? 'enabled' : 'disabled']

  const facts: DetailFact[] = [
    {
      label: t('backupSchedule.detail.fact.cron'),
      value: (
        <code className="font-mono text-xs break-all">
          {schedule.schedule_expression}
        </code>
      ),
    },
    {
      label: t('backupSchedule.detail.fact.backupType'),
      value: (
        <Badge variant="outline">
          {backupTypeLabel(schedule.backup_type, t)}
        </Badge>
      ),
    },
    {
      label: t('backupSchedule.detail.fact.retention'),
      value: tPlural(
        schedule.retention_period,
        's3SourceDetail.schedules.retentionDays.one',
        's3SourceDetail.schedules.retentionDays.other'
      ),
    },
    {
      label: t('backupSchedule.detail.fact.lastRun'),
      value: schedule.last_run ? fmtDateTime(schedule.last_run) : '—',
    },
    {
      label: t('backupSchedule.detail.fact.nextRun'),
      value: schedule.next_run ? fmtDateTime(schedule.next_run) : '—',
    },
  ]

  const cleanupCandidateCount = cleanupReport?.candidate_backup_ids.length ?? 0

  return (
    <TooltipProvider>
      <Detail
        title={schedule.name}
        verdict={<Status tone={verdict.tone} label={verdict.label} />}
        facts={facts}
        actions={
          <>
            <RefreshButton
              queryKeys={[
                getBackupScheduleQueryKey({ path: { id: scheduleId! } }),
                ['schedule-runs', scheduleId],
                listScheduleServicesQueryKey({ path: { id: scheduleId! } }),
              ]}
            />
            {backAction}
            <Button
              variant="default"
              size="sm"
              className="shrink-0"
              disabled={!schedule.enabled}
              onClick={() => runNowMutation.mutate()}
              aria-label={t('s3SourceDetail.schedules.runNow')}
              busy={runNowMutation.isPending}
              busyLabel={t('backupSchedule.detail.action.running')}
              title={
                !schedule.enabled
                  ? t('backupSchedule.detail.action.runNowDisabledTitle')
                  : t('backupSchedule.detail.action.runNowTitle')
              }
            >
              <Play className="h-4 w-4 sm:mr-2" />
              <span className="max-sm:sr-only">
                {t('s3SourceDetail.schedules.runNow')}
              </span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              asChild
              title={t('backupSchedule.detail.action.editSchedule')}
            >
              <Link
                to={`/backups/s3-sources/${schedule.s3_source_id}/schedules/${schedule.id}/edit`}
                aria-label={t('backupSchedule.detail.action.editSchedule')}
              >
                <Pencil className="h-4 w-4 sm:mr-2" />
                <span className="max-sm:sr-only">{t('common.edit')}</span>
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  aria-label={t('backupSchedule.detail.action.moreActions')}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    if (schedule.enabled) {
                      disableMutation.mutate({ path: { id: schedule.id } })
                    } else {
                      enableMutation.mutate({ path: { id: schedule.id } })
                    }
                  }}
                  disabled={
                    disableMutation.isPending || enableMutation.isPending
                  }
                >
                  {schedule.enabled
                    ? t('s3SourceDetail.schedules.disable')
                    : t('s3SourceDetail.schedules.enable')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={openCleanupDialog}
                  disabled={cleanupPreviewMutation.isPending}
                >
                  <Eraser className="mr-2 h-4 w-4" />
                  {t('backupSchedule.detail.action.cleanupExpired')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('common.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
        main={
          <>
            {/* ── Run history table ── */}
            <Card className="overflow-hidden shadow-none">
              <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-base font-semibold">
                  {t('backupSchedule.detail.runs.title')}
                </CardTitle>
                <CardDescription>
                  {t('backupSchedule.detail.runs.description')}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {isLoadingRuns ? (
                  <div className="space-y-3 p-6">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : !runsData || runsData.runs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center text-base text-muted-foreground sm:text-sm">
                    <DatabaseBackup className="mb-3 h-8 w-8 opacity-40" />
                    {t('backupSchedule.detail.runs.empty')}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="min-w-[480px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>
                            {t('backupSchedule.detail.runs.col.started')}
                          </TableHead>
                          <TableHead className="hidden sm:table-cell">
                            {t('backupSchedule.detail.runs.col.duration')}
                          </TableHead>
                          <TableHead>
                            {t('backupSchedule.detail.runs.col.state')}
                          </TableHead>
                          <TableHead className="hidden md:table-cell">
                            {t('backupSchedule.detail.runs.col.trigger')}
                          </TableHead>
                          <TableHead>
                            {t('backupSchedule.detail.runs.col.jobs')}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {runsData.runs.map((run) => (
                          <RunRow key={run.run_id} run={run} />
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* ── Pagination ── */}
                {runsData && runsData.total > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6 sm:py-4">
                    <span className="hidden text-sm text-muted-foreground sm:inline">
                      {t('s3SourceDetail.pagination.showing', {
                        start: rangeStart,
                        end: rangeEnd,
                        total,
                      })}
                    </span>
                    <span className="text-base text-muted-foreground sm:hidden sm:text-sm">
                      {page} / {totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage(Math.max(1, page - 1))}
                        aria-label={t(
                          'backupSchedule.detail.pagination.prevAria'
                        )}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span className="hidden sm:ml-1 sm:inline">
                          {t('s3SourceDetail.pagination.previous')}
                        </span>
                      </Button>
                      <span className="hidden text-sm sm:inline">
                        {page} / {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page >= totalPages}
                        onClick={() => setPage(Math.min(totalPages, page + 1))}
                        aria-label={t(
                          'backupSchedule.detail.pagination.nextAria'
                        )}
                      >
                        <span className="hidden sm:mr-1 sm:inline">
                          {t('s3SourceDetail.pagination.next')}
                        </span>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>{' '}
            {/* ── Backup targets card ── */}
            {/*
             * In 'all databases' mode the join table is irrelevant — the
             * fan-out targets every external service at run time. Show a
             * hint instead of the attach/detach UI to avoid implying that
             * any of those buttons would change behaviour. In 'specific'
             * mode we surface the editable list.
             */}
            {schedule.target_all_services ? (
              <Card className="overflow-hidden shadow-none">
                <CardHeader className="border-b px-5 py-4">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Database className="h-5 w-5" />
                    {t('backupSchedule.detail.targets.title')}
                  </CardTitle>
                  <CardDescription>
                    {t('backupSchedule.detail.targets.allDesc')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5">
                  <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    {t('backupSchedule.detail.targets.allHintBefore')}
                    <strong>
                      {t('backupSchedule.detail.targets.allHintStrong')}
                    </strong>
                    {t('backupSchedule.detail.targets.allHintAfter')}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="overflow-hidden shadow-none">
                <CardHeader className="border-b px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Database className="h-5 w-5" />
                      {t('backupSchedule.detail.targets.title')}
                    </CardTitle>
                    <CardDescription>
                      {t('backupSchedule.detail.targets.specificDescBefore')}
                      <strong>
                        {t('backupSchedule.detail.targets.specificDescStrong')}
                      </strong>
                      {t('backupSchedule.detail.targets.specificDescAfter')}
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPendingAttachIds([])
                      setShowAttachDialog(true)
                    }}
                    className="shrink-0"
                  >
                    <Plus className="h-4 w-4 sm:mr-2" />
                    <span className="max-sm:sr-only">
                      {t('backupSchedule.detail.targets.attachService')}
                    </span>
                  </Button>
                </CardHeader>
                <CardContent className="p-5">
                  {isLoadingServices ? (
                    <div className="space-y-2">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : isServicesError && !attachedServices ? (
                    // Never report "Control plane only" or "Nothing to back
                    // up" from a list that did not load.
                    <ReadFailure
                      resource={t(
                        'backupSchedule.detail.targets.readFailureResource'
                      )}
                      error={servicesError}
                      onRetry={() => void refetchServices()}
                      retrying={isFetchingServices}
                      embedded
                    />
                  ) : !attachedServices || attachedServices.length === 0 ? (
                    schedule.include_control_plane ? (
                      <EmptyState
                        icon={Database}
                        title={t(
                          'backupSchedule.detail.targets.controlPlaneOnlyTitle'
                        )}
                        description={
                          <>
                            {t(
                              'backupSchedule.detail.targets.controlPlaneOnlyDescBefore'
                            )}
                            <strong>
                              {t('backupSchedule.detail.targets.attachService')}
                            </strong>
                            {t(
                              'backupSchedule.detail.targets.controlPlaneOnlyDescAfter'
                            )}
                          </>
                        }
                      />
                    ) : (
                      <EmptyState
                        icon={Database}
                        title={t('backupSchedule.detail.targets.nothingTitle')}
                        description={
                          <>
                            {t(
                              'backupSchedule.detail.targets.nothingDescBefore'
                            )}
                            <strong>
                              {t('backupSchedule.detail.targets.attachService')}
                            </strong>
                            {t(
                              'backupSchedule.detail.targets.nothingDescAfter'
                            )}
                          </>
                        }
                      />
                    )
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {attachedServices.map((svc) => {
                        // Without the control plane, the last database is
                        // all the schedule backs up; the server refuses to
                        // detach it.
                        const lastRequiredTarget =
                          !schedule.include_control_plane &&
                          attachedServices.length === 1
                        const Icon =
                          svc.service_type === 's3' ? HardDrive : Database
                        return (
                          <li
                            key={svc.id}
                            className="flex items-center gap-3 px-3 py-2 text-sm"
                          >
                            <Icon
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden
                            />
                            <span className="flex-1 truncate">{svc.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {svc.service_type}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              disabled={
                                detachMutation.isPending || lastRequiredTarget
                              }
                              title={
                                lastRequiredTarget
                                  ? t(
                                      'backupSchedule.detail.targets.lastRequiredTitle'
                                    )
                                  : undefined
                              }
                              onClick={() => setDetachTarget(svc)}
                              aria-label={t(
                                'backupSchedule.detail.targets.detachAria',
                                { name: svc.name }
                              )}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        }
        aside={renderScheduleConfigCard(schedule)}
      />

      {/* ── Attach services dialog ── */}
      <Dialog open={showAttachDialog} onOpenChange={setShowAttachDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t('backupSchedule.detail.attachDialog.title')}
            </DialogTitle>
            <DialogDescription>
              {t('backupSchedule.detail.attachDialog.description')}
            </DialogDescription>
          </DialogHeader>
          <ScheduleServicesSelector
            value={pendingAttachIds}
            onChange={setPendingAttachIds}
            excludeIds={attachedServices?.map((s) => s.id) ?? []}
            disabled={attachMutation.isPending}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAttachDialog(false)}
              disabled={attachMutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() =>
                attachMutation.mutate({
                  path: { id: scheduleId! },
                  body: { service_ids: pendingAttachIds },
                })
              }
              disabled={
                attachMutation.isPending || pendingAttachIds.length === 0
              }
            >
              {attachMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {t('backupSchedule.detail.attachDialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Retention cleanup preview and confirmation ── */}
      <Dialog
        open={showCleanupDialog}
        onOpenChange={(open) => {
          if (!cleanupExecuteMutation.isPending) setShowCleanupDialog(open)
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t('backupSchedule.detail.action.cleanupExpired')}
            </DialogTitle>
            <DialogDescription>
              {tPlural(
                schedule.retention_period,
                'backupSchedule.detail.cleanup.description.one',
                'backupSchedule.detail.cleanup.description.other'
              )}
            </DialogDescription>
          </DialogHeader>

          {cleanupPreviewMutation.isPending && !cleanupReport ? (
            <div className="flex items-center justify-center gap-3 rounded-lg border border-dashed py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('backupSchedule.detail.cleanup.checking')}
            </div>
          ) : cleanupReport?.dry_run ? (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/40 p-4">
                <p className="text-sm font-medium">
                  {cleanupReport.expired === 0
                    ? t('backupSchedule.detail.cleanup.nothingTitle')
                    : tPlural(
                        cleanupReport.expired,
                        'backupSchedule.detail.cleanup.foundTitle.one',
                        'backupSchedule.detail.cleanup.foundTitle.other'
                      )}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {cleanupReport.expired === 0
                    ? t('backupSchedule.detail.cleanup.withinWindow')
                    : t('backupSchedule.detail.cleanup.dryRunNote')}
                </p>
              </div>

              {cleanupReport.candidate_backup_ids.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t('backupSchedule.detail.cleanup.backupsToDelete')}
                  </p>
                  <ul
                    tabIndex={0}
                    className="max-h-48 divide-y overflow-y-auto rounded-md border bg-background font-mono text-xs"
                  >
                    {cleanupReport.candidate_backup_ids.map((backupId) => (
                      <li key={backupId} className="break-all px-3 py-2">
                        {backupId}
                      </li>
                    ))}
                  </ul>
                  {cleanupReport.candidate_backup_ids_truncated && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t('backupSchedule.detail.cleanup.truncatedNote')}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : cleanupReport ? (
            <div className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
              <p className="font-medium">
                {t('backupSchedule.detail.cleanup.finishedTitle')}
              </p>
              <p className="text-muted-foreground">
                {t('backupSchedule.detail.toast.cleanupPartialDesc', {
                  deleted: cleanupReport.deleted,
                  failed: cleanupReport.failed,
                })}
              </p>
              {cleanupReport.failures.map((failure) => (
                <p key={failure.backup_id} className="text-destructive">
                  {failure.backup_id}: {failure.reason}
                </p>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              {t('backupSchedule.detail.cleanup.previewError')}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCleanupDialog(false)}
              disabled={cleanupExecuteMutation.isPending}
            >
              {cleanupReport && !cleanupReport.dry_run
                ? t('common.close')
                : t('common.cancel')}
            </Button>
            {cleanupReport?.dry_run && cleanupReport.expired > 0 && (
              <Button
                variant="destructive"
                onClick={() => setConfirmCleanupOpen(true)}
                disabled={cleanupExecuteMutation.isPending}
              >
                {cleanupExecuteMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-2 h-4 w-4" />
                )}
                {tPlural(
                  cleanupCandidateCount,
                  'backupSchedule.detail.cleanup.deleteShown.one',
                  'backupSchedule.detail.cleanup.deleteShown.other'
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirmation dialogs ── */}
      <ConfirmDeleteDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        resourceType={t('backupSchedule.delete.resourceType')}
        resourceName={schedule.name}
        consequences={t('backupSchedule.detail.deleteScheduleConsequences')}
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate({ path: { id: schedule.id } })}
      />
      <ConfirmDeleteDialog
        open={detachTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetachTarget(null)
        }}
        resourceType={t('backupSchedule.detach.resourceType')}
        resourceName={detachTarget?.name ?? ''}
        verb={t('backupSchedule.detach.verb')}
        confirmLabel={t('backupSchedule.detach.confirmLabel')}
        irreversible={false}
        consequences={t('backupSchedule.detach.consequences', {
          name: schedule.name,
        })}
        isPending={detachMutation.isPending}
        onConfirm={() => {
          if (detachTarget)
            detachMutation.mutate({
              path: { id: scheduleId!, service_id: detachTarget.id },
            })
        }}
      />
      <ConfirmDeleteDialog
        open={confirmCleanupOpen}
        onOpenChange={setConfirmCleanupOpen}
        resourceType={t('backupSchedule.cleanupConfirm.resourceType')}
        resourceName={schedule.name}
        confirmLabel={tPlural(
          cleanupCandidateCount,
          'backupSchedule.cleanupConfirm.confirmLabel.one',
          'backupSchedule.cleanupConfirm.confirmLabel.other'
        )}
        consequences={tPlural(
          cleanupCandidateCount,
          'backupSchedule.cleanupConfirm.consequences.one',
          'backupSchedule.cleanupConfirm.consequences.other',
          { days: schedule.retention_period }
        )}
        isPending={cleanupExecuteMutation.isPending}
        onConfirm={() => {
          if (cleanupReport)
            cleanupExecuteMutation.mutate(cleanupReport.candidate_backup_ids, {
              onSettled: () => setConfirmCleanupOpen(false),
            })
        }}
      />
    </TooltipProvider>
  )
}
