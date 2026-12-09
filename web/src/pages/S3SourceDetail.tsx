// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import type { PathStyleReason } from '@/lib/s3-endpoint'
import {
  deleteBackupScheduleMutation,
  disableBackupScheduleMutation,
  enableBackupScheduleMutation,
  getBackupOptions,
  getS3SourceOptions,
  getS3SourceQueryKey,
  listBackupSchedulesOptions,
  listBackupSchedulesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import {
  BackupScheduleResponse,
  S3SourceResponse,
} from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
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
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { RefreshButton } from '@/components/ui/refresh-button'
import { readFailureServerDetail } from '@/lib/read-failure'
import { queryKeyPrefix } from '@/lib/refresh'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn } from '@/i18n'
import { testS3SourceConnection } from '@/lib/s3-sources'
import { FoundInS3Badge } from './service-restore/FoundInS3Badge'
import {
  mergeDiscovery,
  visibleOrphans,
  type SourceDiscovery,
} from './service-restore/source-discovery'
import { restoreSourceBackupsQuery } from './service-restore/restore-queries'
import { runScheduleNow } from '@/lib/schedule-runs'
import { cn, isPitrCapableFormat } from '@/lib/utils'
import {
  iconForServiceType,
  serviceTypeRouteForEngine,
} from '@/lib/serviceIcons'
import { ServiceLogo } from '@/components/ui/service-logo'
import { Input } from '@/components/ui/input'
import {
  Button,
  Detail,
  PageState,
  fmtBytes,
  fmtDate,
  fmtDateTime,
  fmtRelativeTime,
  useUrlBoundText,
  useUrlState,
  type DetailFact,
} from '@temps-sdk/ds'
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  DatabaseBackup,
  HardDrive,
  Loader2,
  MoreHorizontal,
  Pencil,
  Play,
  Plug,
  Plus,
  Radio,
  ScanSearch,
  Search,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  ACTIVE_LIST_POLL_MS,
  inProgressBackupIds,
  isBackupInProgress,
  withSettledBackupStates,
  refetchOnFocusWhenStale,
  sourceBackupsRefetchInterval,
} from '@/lib/live-refetch'

function BackupRow({
  href,
  children,
}: {
  href?: string
  children: React.ReactNode
}) {
  if (!href) return <div>{children}</div>
  return (
    <Link
      to={href}
      className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
    >
      {children}
    </Link>
  )
}

/** Format a wall-clock timeout from seconds into a human-readable string.
 * Mirrors the helper in `BackupDetail.tsx`; if this gets copied a third
 * time it should move to `lib/utils.ts`. */
function formatTimeoutSecs(secs: number): string {
  if (secs <= 0) return '—'
  const hours = Math.floor(secs / 3600)
  const minutes = Math.floor((secs % 3600) / 60)
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  return `${minutes}m`
}

function localizedPathStyleReason(
  reason: PathStyleReason,
  t: TranslateFn
): string {
  switch (reason) {
    case 'ip_address_endpoint':
      return t('s3SourceDetail.pathStyleReason.ipAddressEndpoint')
    case 'managed_object_store':
      return t('s3SourceDetail.pathStyleReason.managedObjectStore')
    case 'configured':
      return t('s3SourceDetail.pathStyleReason.configured')
  }
}

function localizedBackupType(type: string, t: TranslateFn): string {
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

function WorkerCredentialsFact({ source }: { source: S3SourceResponse }) {
  const { t } = useI18n()
  const presentation = source.managed_by_cloud
    ? {
        label: t('s3SourceDetail.workerCreds.cloud.label'),
        description: t('s3SourceDetail.workerCreds.cloud.description'),
        warning: false,
      }
    : source.worker_credentials === 'allow_full'
      ? {
          label: t('s3SourceDetail.workerCreds.allowFull.label'),
          description: t('s3SourceDetail.workerCreds.allowFull.description'),
          warning: true,
        }
      : {
          label: t('s3SourceDetail.workerCreds.scoped.label'),
          description: t('s3SourceDetail.workerCreds.scoped.description'),
          warning: false,
        }
  return (
    <div className="min-w-0">
      <dt className="text-base font-medium text-muted-foreground sm:text-sm">
        {t('s3SourceDetail.connection.workerCredentials')}
      </dt>
      <dd className="space-y-1 text-base sm:text-sm">
        <Badge variant={presentation.warning ? 'warning-subtle' : 'secondary'}>
          {presentation.label}
        </Badge>
        <p className="text-sm text-muted-foreground">
          {presentation.description}
        </p>
      </dd>
    </div>
  )
}

function sourceFacts(source: S3SourceResponse, t: TranslateFn): DetailFact[] {
  return [
    {
      label: t('s3SourceDetail.fact.bucket'),
      value: <span className="font-mono">{source.bucket_name}</span>,
    },
    { label: t('s3SourceDetail.fact.region'), value: source.region },
    {
      label: t('s3SourceDetail.fact.source'),
      value: source.managed_by_cloud
        ? t('s3SourceDetail.fact.sourceCloud')
        : source.is_default
          ? t('s3SourceDetail.fact.sourceDefault')
          : t('s3SourceDetail.fact.sourceManual'),
    },
    {
      label: t('s3SourceDetail.fact.created'),
      value: (
        <span title={fmtDateTime(source.created_at)}>
          {fmtRelativeTime(source.created_at)}
        </span>
      ),
    },
  ]
}

export function S3SourceDetail() {
  const { id } = useParams<{ id: string }>()
  const sourceId = id ? parseInt(id) : undefined
  const { setBreadcrumbs } = useBreadcrumbs()
  const { t, tPlural } = useI18n()
  const navigate = useNavigate()

  const [scheduleToDelete, setScheduleToDelete] =
    useState<BackupScheduleResponse | null>(null)

  const { data: source, isLoading: isLoadingSource } = useQuery({
    ...getS3SourceOptions({
      path: { id: sourceId! },
    }),
    enabled: !!sourceId,
  })

  const queryClient = useQueryClient()
  const { data: backupIndex, isLoading: isLoadingBackups } = useQuery({
    ...restoreSourceBackupsQuery(sourceId!, false),
    enabled: !!sourceId,
    refetchOnWindowFocus: refetchOnFocusWhenStale,
    refetchInterval: (query) =>
      sourceBackupsRefetchInterval(query.state.data?.backups),
  })
  // Discovery runs only through this source's button. Navigating while a scan
  // is in flight leaves its results and diagnostics with the original source.
  const discoveryQuery = useQuery({
    queryKey: ['source-backup-discovery', sourceId] as const,
    enabled: false,
    retry: false,
    queryFn: async ({ queryKey }) => {
      const id = queryKey[1]
      if (!id) throw new Error(t('s3SourceDetail.discovery.selectSourceError'))
      const result = await queryClient.fetchQuery({
        ...restoreSourceBackupsQuery(id, true),
        staleTime: 0,
      })
      return mergeDiscovery(
        queryClient.getQueryData<SourceDiscovery>(queryKey),
        result
      )
    },
  })
  const discovery = discoveryQuery.data
  const discoveryErrors = discoveryQuery.error
    ? [
        readFailureServerDetail(discoveryQuery.error) ||
          discoveryQuery.error.message ||
          t('s3SourceDetail.discovery.fallbackError'),
      ]
    : (discovery?.errors ?? [])

  // Follow each running backup on its own record (O(running)) instead of
  // re-reading the whole listing every few seconds, and refetch the listing
  // once when one of them settles so its row shows the final state.
  const runningBackupIds = useMemo(
    () => inProgressBackupIds(backupIndex?.backups),
    [backupIndex]
  )
  const runningBackupQueries = useQueries({
    queries: runningBackupIds.map((backupId) => ({
      ...getBackupOptions({ path: { id: backupId } }),
      // Stop once the record is terminal (its cached state still feeds the
      // overlay below); the listing refetch that follows drops it from here.
      refetchInterval: (query: {
        state: { data: { state: string } | undefined }
      }) =>
        query.state.data && !isBackupInProgress(query.state.data)
          ? (false as const)
          : ACTIVE_LIST_POLL_MS,
    })),
  })
  const settledRunningBackups = runningBackupQueries
    .map((result) => result.data)
    .filter((backup) => backup && !isBackupInProgress(backup))
    .map((backup) => backup!.backup_id)
    .join(',')

  const {
    data: schedules = [],
    refetch: refetchSchedules,
    isLoading: isLoadingSchedules,
  } = useQuery({
    ...listBackupSchedulesOptions(),
  })

  const scheduledForSource = useMemo(
    () => schedules.filter((s) => s.s3_source_id === sourceId),
    [schedules, sourceId]
  )

  // Probes the S3 source's credentials, region, and bucket reachability
  // via the existing POST /backups/s3-sources/{id}/test endpoint.
  // Surfaces the server's `{ ok, message }` verbatim in a toast so operators
  // can confirm a source works before relying on it for backups.
  const testConnectionMutation = useMutation({
    mutationFn: () => {
      if (!sourceId) {
        return Promise.reject(
          new Error(t('s3SourceDetail.toast.unknownSourceId'))
        )
      }
      return testS3SourceConnection(sourceId)
    },
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(t('s3SourceDetail.toast.connectionSucceeded'), {
          description: result.message,
        })
      } else {
        toast.error(t('s3SourceDetail.toast.connectionFailed'), {
          description: result.message,
        })
      }
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : t('backupDetail.unknownError')
      toast.error(t('s3SourceDetail.toast.connectionTestFailed'), {
        description: message,
      })
    },
  })

  const deleteMutation = useMutation({
    ...deleteBackupScheduleMutation(),
    meta: { errorTitle: t('s3SourceDetail.toast.deleteScheduleError') },
    onSuccess: () => {
      refetchSchedules()
      toast.success(t('s3SourceDetail.toast.deleteScheduleSuccess'))
    },
    onSettled: () => {
      setScheduleToDelete(null)
    },
  })

  useEffect(() => {
    if (!settledRunningBackups || !sourceId) return
    void queryClient.invalidateQueries({
      queryKey: restoreSourceBackupsQuery(sourceId, false).queryKey,
      exact: true,
    })
  }, [settledRunningBackups, sourceId, queryClient])

  const disableMutation = useMutation({
    ...disableBackupScheduleMutation(),
    meta: { errorTitle: t('s3SourceDetail.toast.disableScheduleError') },
    onSuccess: () => {
      refetchSchedules()
      toast.success(t('s3SourceDetail.toast.disableScheduleSuccess'))
    },
  })

  const enableMutation = useMutation({
    ...enableBackupScheduleMutation(),
    meta: { errorTitle: t('s3SourceDetail.toast.enableScheduleError') },
    onSuccess: () => {
      refetchSchedules()
      toast.success(t('s3SourceDetail.toast.enableScheduleSuccess'))
    },
  })

  const runNowMutation = useMutation({
    mutationFn: (scheduleId: number) => runScheduleNow(scheduleId),
    onSuccess: (_data, scheduleId) => {
      toast.success(t('s3SourceDetail.toast.runEnqueued'))
      void navigate(`/backups/schedules/${scheduleId}`)
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : t('backupDetail.unknownError')
      toast.error(t('s3SourceDetail.toast.runStartFailed'), {
        description: message,
      })
    },
  })

  useEffect(() => {
    setBreadcrumbs([
      { label: t('backups.title'), href: '/backups' },
      { label: source?.name || t('s3SourceDetail.fallbackTitle') },
    ])
  }, [setBreadcrumbs, source?.name, t])

  usePageTitle(source?.name || t('s3SourceDetail.fallbackTitle'))

  // Rows of a backup that has settled on its own record show the final state
  // even when the listing refetch that follows has not (yet) succeeded.
  const sortedBackups = useMemo(
    () =>
      [
        ...withSettledBackupStates(
          backupIndex?.backups ?? [],
          runningBackupQueries.map((result) => result.data)
        ),
        ...visibleOrphans(backupIndex?.backups ?? [], discovery),
      ].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    [backupIndex, runningBackupQueries, discovery]
  )

  // Client-side filter + pagination over the recent-backups list. The list
  // is DB-first (ADR-014 §"Fast listings") but the endpoint returns every
  // retained backup, not a capped page, so filtering here is only fine while
  // the history is small. That is also why idle polling above stops past a few
  // hundred rows (see `sourceBackupsRefetchInterval`). Once the endpoint takes
  // `?page=&page_size=`, swap this for server-side paging. Search text and page
  // number live in the URL (not local state) so a filtered/paged view can be
  // shared or survive a refresh.
  const { get: getBackupsUrlState, patch: patchBackupsUrlState } = useUrlState<
    'q' | 'page'
  >()
  const backupSearch = getBackupsUrlState('q') ?? ''
  const backupPage = Number(getBackupsUrlState('page') ?? '1') || 1
  // Search text and the page reset it implies are one URL update; the box
  // keeps what was typed locally so a router transition can't drop keystrokes.
  const commitBackupSearch = useCallback(
    (value: string) =>
      patchBackupsUrlState({ q: value || undefined, page: undefined }),
    [patchBackupsUrlState]
  )
  const [backupSearchText, setBackupSearchText] = useUrlBoundText(
    backupSearch,
    commitBackupSearch
  )
  const setBackupPage = (value: number | ((current: number) => number)) => {
    const next = typeof value === 'function' ? value(backupPage) : value
    patchBackupsUrlState({ page: next > 1 ? next : undefined })
  }
  const BACKUP_PAGE_SIZE = 10

  const filteredBackups = useMemo(() => {
    const q = backupSearch.trim().toLowerCase()
    if (!q) return sortedBackups
    return sortedBackups.filter((b) => {
      // Match on the user-visible fields so a user can find a backup by
      // service name, engine, state, format, or any prefix of the UUID.
      return (
        b.name.toLowerCase().includes(q) ||
        (b.origin_service_name ?? '').toLowerCase().includes(q) ||
        (b.engine ?? '').toLowerCase().includes(q) ||
        b.state.toLowerCase().includes(q) ||
        b.backup_id.toLowerCase().includes(q) ||
        (b.format ?? '').toLowerCase().includes(q)
      )
    })
  }, [sortedBackups, backupSearch])

  const backupTotalPages = Math.max(
    1,
    Math.ceil(filteredBackups.length / BACKUP_PAGE_SIZE)
  )
  // Clamp the page if the filter just shrunk the result set below the
  // current page.
  useEffect(() => {
    if (backupPage > backupTotalPages) {
      patchBackupsUrlState({
        page: backupTotalPages > 1 ? backupTotalPages : undefined,
      })
    }
  }, [backupPage, backupTotalPages, patchBackupsUrlState])

  const pagedBackups = useMemo(() => {
    const start = (backupPage - 1) * BACKUP_PAGE_SIZE
    return filteredBackups.slice(start, start + BACKUP_PAGE_SIZE)
  }, [filteredBackups, backupPage])

  const backupRangeStart =
    filteredBackups.length === 0 ? 0 : (backupPage - 1) * BACKUP_PAGE_SIZE + 1
  const backupRangeEnd = Math.min(
    backupPage * BACKUP_PAGE_SIZE,
    filteredBackups.length
  )

  const handleToggleSchedule = (schedule: BackupScheduleResponse) => {
    if (schedule.enabled) {
      disableMutation.mutate({ path: { id: schedule.id } })
    } else {
      enableMutation.mutate({ path: { id: schedule.id } })
    }
  }

  const confirmDeleteSchedule = () => {
    if (!scheduleToDelete) return
    deleteMutation.mutate({ path: { id: scheduleToDelete.id } })
  }

  const backAction = (
    <Button variant="outline" size="sm" asChild>
      <Link to="/backups">
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t('s3SourceDetail.backToBackups')}
      </Link>
    </Button>
  )

  if (isLoadingSource) {
    return (
      <Detail
        title={<Skeleton className="h-7 w-48" />}
        actions={backAction}
        facts={[0, 1, 2, 3].map(() => ({
          label: <Skeleton className="h-3 w-16" />,
          value: <Skeleton className="h-4 w-24" />,
        }))}
        main={<Skeleton className="h-64 w-full" />}
        aside={<Skeleton className="h-48 w-full rounded-lg" />}
      />
    )
  }

  if (!source) {
    return (
      <PageState
        variant="empty"
        icon={AlertCircle}
        title={t('s3SourceDetail.notFoundTitle')}
        description={t('s3SourceDetail.notFoundDesc')}
        action={backAction}
      />
    )
  }

  const detail = (
    <Detail
      title={source.name}
      actions={
        <>
          <RefreshButton
            queryKeys={[
              getS3SourceQueryKey({ path: { id: sourceId! } }),
              restoreSourceBackupsQuery(sourceId!, false).queryKey,
              queryKeyPrefix(listBackupSchedulesQueryKey),
            ]}
          />
          {backAction}
          <Button
            variant="outline"
            size="sm"
            onClick={() => testConnectionMutation.mutate()}
            busy={testConnectionMutation.isPending}
            busyLabel={t('s3SourceDetail.action.testing')}
            disabled={!sourceId}
          >
            <Plug className="mr-2 h-4 w-4" />
            {t('s3SourceDetail.action.testConnection')}
          </Button>
        </>
      }
      facts={sourceFacts(source, t)}
      main={
        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden shadow-none">
            <CardHeader className="border-b px-5 py-4 flex flex-row items-start justify-between gap-3 space-y-0">
              <div className="min-w-0">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 shrink-0" />
                  {t('s3SourceDetail.schedules.title')}
                </CardTitle>
                <CardDescription>
                  {t('s3SourceDetail.schedules.description')}
                </CardDescription>
              </div>
              <Button
                size="sm"
                className="shrink-0"
                asChild
                aria-label={t('s3SourceDetail.schedules.newAria')}
                title={t('s3SourceDetail.schedules.newAria')}
              >
                <Link to={`/backups/s3-sources/${sourceId}/schedules/new`}>
                  <Plus className="h-4 w-4 sm:mr-2" />
                  <span className="max-sm:sr-only">
                    {t('s3SourceDetail.schedules.newButton')}
                  </span>
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-5">
              {isLoadingSchedules ? (
                <div className="flex items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : scheduledForSource.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title={t('s3SourceDetail.schedules.emptyTitle')}
                  description={t('s3SourceDetail.schedules.emptyDesc')}
                  action={
                    <Button asChild>
                      <Link
                        to={`/backups/s3-sources/${sourceId}/schedules/new`}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t('s3SourceDetail.schedules.emptyAction')}
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <div className="-mx-6 overflow-x-auto">
                  <Table className="min-w-[640px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          {t('s3SourceDetail.schedules.col.name')}
                        </TableHead>
                        <TableHead className="hidden sm:table-cell">
                          {t('s3SourceDetail.schedules.col.type')}
                        </TableHead>
                        <TableHead>
                          {t('s3SourceDetail.schedules.col.schedule')}
                        </TableHead>
                        <TableHead>
                          {t('s3SourceDetail.schedules.col.status')}
                        </TableHead>
                        <TableHead className="hidden md:table-cell">
                          {t('s3SourceDetail.schedules.col.retention')}
                        </TableHead>
                        <TableHead className="hidden lg:table-cell">
                          {t('s3SourceDetail.schedules.col.timeout')}
                        </TableHead>
                        <TableHead className="hidden md:table-cell">
                          {t('s3SourceDetail.schedules.col.lastRun')}
                        </TableHead>
                        <TableHead className="hidden lg:table-cell">
                          {t('s3SourceDetail.schedules.col.nextRun')}
                        </TableHead>
                        <TableHead className="w-12 text-right">
                          <span className="sr-only">
                            {t('s3SourceDetail.schedules.col.actions')}
                          </span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scheduledForSource.map((schedule) => (
                        <TableRow
                          key={schedule.id}
                          className={cn(
                            'transition-colors hover:bg-accent/50',
                            !schedule.enabled && 'text-muted-foreground'
                          )}
                        >
                          <TableCell className="max-w-[200px] sm:max-w-[280px]">
                            {/* Anchor — supports ⌘-click / middle-click /
                              right-click "Open in new tab". The whole-row
                              click fallback got replaced because <a>
                              inside <tr> with onClick eats modifier-key
                              navigation. */}
                            <Link
                              to={`/backups/schedules/${schedule.id}`}
                              className="flex min-w-0 items-center gap-3 hover:underline"
                            >
                              <DatabaseBackup
                                className={cn(
                                  'h-4 w-4 shrink-0',
                                  !schedule.enabled &&
                                    'text-muted-foreground/60'
                                )}
                              />
                              <div className="min-w-0">
                                <div className="truncate font-medium">
                                  {schedule.name}
                                </div>
                                {schedule.description && (
                                  <div
                                    className={cn(
                                      'truncate text-base sm:text-sm',
                                      !schedule.enabled
                                        ? 'text-muted-foreground'
                                        : 'text-muted-foreground'
                                    )}
                                    title={schedule.description}
                                  >
                                    {schedule.description}
                                  </div>
                                )}
                                {/* Mobile-only inline meta so users see Type
                                  even when the column is hidden. */}
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground sm:hidden">
                                  <Badge
                                    variant="outline"
                                    className="font-normal"
                                  >
                                    {localizedBackupType(
                                      schedule.backup_type,
                                      t
                                    )}
                                  </Badge>
                                </div>
                              </div>
                            </Link>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge variant="outline">
                              {localizedBackupType(schedule.backup_type, t)}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-xs">
                            {schedule.schedule_expression}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                schedule.enabled ? 'default' : 'secondary'
                              }
                            >
                              {schedule.enabled
                                ? t('s3SourceDetail.schedules.statusEnabled')
                                : t('s3SourceDetail.schedules.statusDisabled')}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap md:table-cell">
                            {tPlural(
                              schedule.retention_period,
                              's3SourceDetail.schedules.retentionDays.one',
                              's3SourceDetail.schedules.retentionDays.other'
                            )}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                            {schedule.max_runtime_secs
                              ? formatTimeoutSecs(schedule.max_runtime_secs)
                              : t('s3SourceDetail.schedules.engineDefault')}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap md:table-cell">
                            {schedule.last_run
                              ? fmtDateTime(schedule.last_run)
                              : '-'}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap lg:table-cell">
                            {schedule.next_run
                              ? fmtDateTime(schedule.next_run)
                              : '-'}
                          </TableCell>
                          <TableCell
                            className="w-12 p-0 pr-2 text-right align-middle"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 shrink-0"
                                  aria-label={t(
                                    's3SourceDetail.schedules.actionsAria',
                                    { name: schedule.name }
                                  )}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() =>
                                    runNowMutation.mutate(schedule.id)
                                  }
                                  disabled={
                                    !schedule.enabled ||
                                    runNowMutation.isPending
                                  }
                                >
                                  <Play className="mr-2 h-4 w-4" />
                                  {t('s3SourceDetail.schedules.runNow')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                  <Link
                                    to={`/backups/s3-sources/${sourceId}/schedules/${schedule.id}/edit`}
                                  >
                                    <Pencil className="mr-2 h-4 w-4" />
                                    {t('common.edit')}
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleToggleSchedule(schedule)}
                                  disabled={
                                    disableMutation.isPending ||
                                    enableMutation.isPending
                                  }
                                >
                                  {schedule.enabled
                                    ? t('s3SourceDetail.schedules.disable')
                                    : t('s3SourceDetail.schedules.enable')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setScheduleToDelete(schedule)}
                                  className="text-destructive"
                                  disabled={deleteMutation.isPending}
                                >
                                  {t('common.delete')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="overflow-hidden shadow-none">
            <CardHeader className="border-b px-5 py-4 flex flex-row items-start justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="text-base font-semibold">
                  {t('s3SourceDetail.backups.title')}
                </CardTitle>
                <CardDescription>
                  {t('s3SourceDetail.backups.description')}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void discoveryQuery.refetch()}
                disabled={discoveryQuery.isFetching || !sourceId}
                title={t('s3SourceDetail.backups.searchS3Title')}
              >
                {discoveryQuery.isFetching ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ScanSearch className="mr-2 h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {t('s3SourceDetail.backups.searchS3Full')}
                </span>
                <span className="sm:hidden">
                  {t('s3SourceDetail.backups.searchS3Short')}
                </span>
              </Button>
            </CardHeader>
            <CardContent className="p-5">
              {discoveryErrors.length > 0 ? (
                <div role="alert" className="mb-4 text-sm text-destructive">
                  <strong>{t('s3SourceDetail.discovery.incomplete')}</strong>
                  <ul>
                    {discoveryErrors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                discovery && (
                  <p
                    role="status"
                    className="mb-4 text-sm text-muted-foreground"
                  >
                    {discovery.orphans.length === 0
                      ? t('s3SourceDetail.discovery.noneFound')
                      : tPlural(
                          discovery.orphans.length,
                          's3SourceDetail.discovery.found.one',
                          's3SourceDetail.discovery.found.other'
                        )}
                  </p>
                )
              )}
              {/* Search bar — instant client filter across name, service,
                engine, state, UUID, format. */}
              {!isLoadingBackups && sortedBackups.length > 0 && (
                <div className="relative mb-4">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder={t('s3SourceDetail.backups.searchPlaceholder')}
                    value={backupSearchText}
                    onChange={(e) => setBackupSearchText(e.target.value)}
                    className="pl-9"
                  />
                </div>
              )}

              {isLoadingBackups ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-lg border bg-muted/40"
                    />
                  ))}
                </div>
              ) : sortedBackups.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('s3SourceDetail.backups.empty')}
                </p>
              ) : filteredBackups.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('s3SourceDetail.backups.noMatch', { query: backupSearch })}
                </p>
              ) : (
                <div className="space-y-2">
                  {pagedBackups.map((backup) => {
                    // The same `state` strings the BackupDetail page uses.
                    const state = backup.state || 'unknown'
                    const isCompleted = state === 'completed'
                    const isFailed = state === 'failed'
                    const isRunning = state === 'running' || state === 'pending'
                    const isOrphan = backup.source === 's3_scan'

                    // Prefer the friendly service name; fall back to the
                    // engine label so users always see *something* useful.
                    const displayName =
                      backup.origin_service_name ||
                      backup.engine ||
                      backup.name ||
                      t('s3SourceDetail.backups.fallbackName')

                    // Per-row icon. Prefer the real brand logo
                    // (`<ServiceLogo>`) when the engine maps to a known
                    // service type — Postgres elephant, Redis cube, etc. —
                    // so backups visually match the storage-list rows. Fall
                    // back to the generic Lucide icon (`ServerCog` for the
                    // control plane, `Database` for unknown engines) in a
                    // muted square so something is always shown.
                    const brandService = serviceTypeRouteForEngine(
                      backup.engine
                    )
                    const FallbackIcon = iconForServiceType(backup.engine)

                    return (
                      <BackupRow
                        key={`${backup.source}-${backup.backup_id || backup.location}-${backup.created_at}`}
                        href={
                          isOrphan
                            ? undefined
                            : `/backups/s3-sources/${id}/backups/${backup.backup_id}`
                        }
                      >
                        <div className="flex flex-col gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                          {/* Left: name + meta */}
                          <div className="flex min-w-0 items-center gap-3">
                            {brandService ? (
                              <ServiceLogo
                                service={brandService}
                                className="size-8 shrink-0"
                              />
                            ) : (
                              <div
                                className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-muted-foreground"
                                aria-hidden
                              >
                                <FallbackIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate font-medium">
                                  {displayName}
                                </span>
                                {backup.engine ? (
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-xs"
                                  >
                                    {backup.engine}
                                  </Badge>
                                ) : null}
                                {isPitrCapableFormat(backup.format) ? (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    PITR
                                  </Badge>
                                ) : null}
                                {isOrphan ? <FoundInS3Badge /> : null}
                                {isOrphan &&
                                  (discoveryQuery.isError ||
                                    discovery?.staleLocations.has(
                                      backup.location
                                    )) && (
                                    <Badge variant="outline">
                                      {t(
                                        's3SourceDetail.backups.fromEarlierScan'
                                      )}
                                    </Badge>
                                  )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                <span className="font-mono">
                                  {fmtDateTime(backup.created_at)}
                                </span>
                                {backup.size_bytes != null &&
                                backup.size_bytes > 0 ? (
                                  <span className="inline-flex items-center gap-1">
                                    <HardDrive className="h-3 w-3" />
                                    {fmtBytes(backup.size_bytes)}
                                  </span>
                                ) : null}
                                {backup.expires_at ? (
                                  <span
                                    title={t(
                                      's3SourceDetail.backups.retainedUntilTitle',
                                      {
                                        dateTime: fmtDateTime(
                                          backup.expires_at
                                        ),
                                      }
                                    )}
                                  >
                                    {t('s3SourceDetail.backups.retainedUntil', {
                                      date: fmtDate(backup.expires_at),
                                    })}
                                  </span>
                                ) : (
                                  <span
                                    title={t(
                                      's3SourceDetail.backups.keptUntilDeletedTitle'
                                    )}
                                  >
                                    {t(
                                      's3SourceDetail.backups.keptUntilDeleted'
                                    )}
                                  </span>
                                )}
                                {backup.backup_id ? (
                                  <span className="font-mono">
                                    #{backup.backup_id.slice(0, 8)}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {/* Right: status badge. Same vocabulary as the
                            BackupDetail StatusBadge so users can scan both
                            pages with the same mental model. */}
                          <div className="flex items-center gap-2 sm:shrink-0">
                            {isCompleted ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {t('backupDetail.state.completed')}
                              </Badge>
                            ) : isFailed ? (
                              <Badge variant="destructive" className="gap-1">
                                <XCircle className="h-3 w-3" />
                                {t('backupDetail.state.failed')}
                              </Badge>
                            ) : isRunning ? (
                              <Badge variant="secondary" className="gap-1">
                                <Radio className="h-3 w-3 animate-pulse" />
                                {state === 'pending'
                                  ? t('backupDetail.state.pending')
                                  : t('backupDetail.state.running')}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs">
                                {state === 'cancelled'
                                  ? t('backupDetail.state.cancelled')
                                  : state === 'unknown'
                                    ? t('common.unknown')
                                    : state}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </BackupRow>
                    )
                  })}
                </div>
              )}

              {/* Pagination footer — only when more than one page. */}
              {filteredBackups.length > BACKUP_PAGE_SIZE && (
                <div className="mt-4 flex flex-col items-center justify-between gap-2 border-t pt-4 sm:flex-row">
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {t('s3SourceDetail.pagination.showing', {
                      start: backupRangeStart,
                      end: backupRangeEnd,
                      total: filteredBackups.length,
                    })}
                  </span>
                  <span className="text-xs text-muted-foreground sm:hidden">
                    {backupPage} / {backupTotalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setBackupPage((p) => Math.max(1, p - 1))}
                      disabled={backupPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span className="max-sm:sr-only">
                        {t('s3SourceDetail.pagination.previous')}
                      </span>
                    </Button>
                    <span className="hidden text-xs text-muted-foreground sm:inline">
                      {t('s3SourceDetail.pagination.pageOf', {
                        page: backupPage,
                        total: backupTotalPages,
                      })}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setBackupPage((p) => Math.min(backupTotalPages, p + 1))
                      }
                      disabled={backupPage === backupTotalPages}
                    >
                      <span className="max-sm:sr-only">
                        {t('s3SourceDetail.pagination.next')}
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      }
      aside={
        <Card className="overflow-hidden shadow-none">
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-base font-semibold flex min-w-0 items-center gap-2">
              <Database className="h-5 w-5 shrink-0" />
              {t('s3SourceDetail.connection.title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <dl className="divide-y [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 [&_dt]:mb-1">
              {source.endpoint && (
                <div className="min-w-0">
                  <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                    {t('s3SourceDetail.connection.endpointUrl')}
                  </dt>
                  <dd className="break-all text-base sm:text-sm">
                    {source.effective_endpoint ?? source.endpoint}
                  </dd>
                </div>
              )}
              <div className="min-w-0">
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('s3SourceDetail.connection.forcePathStyle')}
                </dt>
                <dd className="space-y-1 text-base sm:text-sm">
                  <Badge
                    variant={
                      source.effective_force_path_style
                        ? 'default'
                        : 'secondary'
                    }
                  >
                    {source.effective_force_path_style
                      ? t('s3SourceDetail.schedules.statusEnabled')
                      : t('s3SourceDetail.schedules.statusDisabled')}
                  </Badge>
                  {source.path_style_reason !== 'configured' && (
                    <p className="text-xs text-muted-foreground">
                      {localizedPathStyleReason(source.path_style_reason, t)}
                    </p>
                  )}
                </dd>
              </div>
              <WorkerCredentialsFact source={source} />
              <div className="min-w-0">
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('s3SourceDetail.connection.accessKeyId')}
                </dt>
                <dd className="truncate font-mono text-base sm:text-sm">
                  &bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-base font-medium text-muted-foreground sm:text-sm">
                  {t('s3SourceDetail.connection.secretKey')}
                </dt>
                <dd className="truncate font-mono text-base sm:text-sm">
                  &bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      }
    />
  )

  return (
    <>
      {detail}
      <ConfirmDeleteDialog
        open={scheduleToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setScheduleToDelete(null)
        }}
        resourceType={t('backupSchedule.delete.resourceType')}
        resourceName={scheduleToDelete?.name ?? ''}
        consequences={t('s3SourceDetail.deleteSchedule.consequences')}
        confirmLabel={t('backupSchedule.delete.confirmLabel')}
        isPending={deleteMutation.isPending}
        onConfirm={confirmDeleteSchedule}
      />
    </>
  )
}
