// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { HighlightedCode } from '@/components/ui/code-block'

/**
 * ServiceQueryPerformance — dedicated Query Performance page for Postgres
 * external services.
 *
 * Route: /storage/:id/query-performance
 *
 * Layout: left mini-sidebar with section links, main content area.
 * Currently one section: Slow Queries (pg_stat_statements).
 * Built to accept additional sections (e.g. Index Usage, Vacuum Stats)
 * without restructuring.
 */

import {
  externalServiceResetPgStatStatementsMutation,
  getServiceOptions,
  getSlowQueriesOptions,
  getSlowQueriesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type { SlowQueryRow } from '@/api/client/types.gen'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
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
import { useI18n, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Database,
  Loader2,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PageState } from '@temps-sdk/ds'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { toast } from 'sonner'

// ---------------------------------------------------------------------------
// Section registry — add new sections here without restructuring the page
// ---------------------------------------------------------------------------

type SectionId = 'slow-queries'

interface Section {
  id: SectionId
  labelKey: TranslationKey
}

const SECTIONS: Section[] = [
  {
    id: 'slow-queries',
    labelKey: 'serviceQueryPerf.sections.slowQueries',
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function metricsErrorText(err: unknown): string {
  if (err == null) return ''
  if (typeof err === 'string') return err
  if (err instanceof Error) return err.message
  if (typeof err === 'object' && 'detail' in err) {
    return String((err as Record<string, unknown>).detail)
  }
  return JSON.stringify(err)
}

// ---------------------------------------------------------------------------
// ExtensionNotAvailable — error state with optional self-service restart
// ---------------------------------------------------------------------------

function isExtensionNotAvailableError(err: unknown): boolean {
  const msg = metricsErrorText(err).toLowerCase()
  return msg.includes('not available') || msg.includes('shared_preload')
}

function ExtensionNotAvailable({
  error,
  serviceTopology,
  onEnable,
  isEnabling,
}: {
  error: unknown
  serviceTopology: string
  onEnable: () => void
  isEnabling: boolean
}) {
  const { t } = useI18n()
  const isExtensionError = isExtensionNotAvailableError(error)
  const isStandalone = serviceTopology === 'standalone'

  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed py-10 text-center">
      <Zap className="size-6 text-muted-foreground" />

      {isExtensionError ? (
        <>
          <div className="max-w-sm space-y-1">
            <p className="text-sm font-medium">
              {t('serviceQueryPerf.extension.notLoadedTitle')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('serviceQueryPerf.extension.requiresPreloadPrefix')}{' '}
              <code className="font-mono">
                shared_preload_libraries=pg_stat_statements
              </code>{' '}
              {t('serviceQueryPerf.extension.requiresPreloadSuffix')}
            </p>
          </div>

          {isStandalone ? (
            <div className="flex flex-col items-center gap-2">
              <Button size="sm" onClick={onEnable} disabled={isEnabling}>
                {isEnabling ? (
                  <>
                    <Loader2 className="mr-2 size-3.5 animate-spin" />
                    {t('serviceQueryPerf.extension.restarting')}
                  </>
                ) : (
                  t('serviceQueryPerf.extension.enableAndRestart')
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t('serviceQueryPerf.extension.orRestartManually')}
              </p>
            </div>
          ) : (
            <div className="max-w-sm space-y-1 text-left rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                {t('serviceQueryPerf.extension.manualRollingRestartTitle')}
              </p>
              <p>
                {t('serviceQueryPerf.extension.manualRollingRestartPrefix')}{' '}
                <code className="font-mono">
                  shared_preload_libraries=pg_stat_statements
                </code>{' '}
                {t('serviceQueryPerf.extension.manualRollingRestartSuffix')}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="max-w-sm text-sm text-muted-foreground">
          {metricsErrorText(error)}
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SlowQueriesContent
// ---------------------------------------------------------------------------

type SlowQuerySortKey =
  | 'calls'
  | 'total_exec_time_ms'
  | 'mean_exec_time_ms'
  | 'rows'
  | 'cache_hit_ratio'
type SortOrder = 'asc' | 'desc'

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100]

function SlowQueriesContent({
  serviceId,
  serviceName,
  serviceTopology,
}: {
  serviceId: number
  serviceName: string
  serviceTopology: string
}) {
  const { t, formatNumber } = useI18n()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  // Default matches the backend default (mean_exec_time_ms desc) so the
  // header arrow reflects the order actually applied on first load.
  const [sortKey, setSortKey] = useState<SlowQuerySortKey | null>(
    'mean_exec_time_ms'
  )
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [selectedRow, setSelectedRow] = useState<SlowQueryRow | null>(null)
  const [enableConfirmOpen, setEnableConfirmOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)

  // Reset to page 1 when page size changes
  const handlePageSizeChange = (val: string) => {
    setPageSize(Number(val))
    setPage(1)
  }

  // Sorting is applied server-side (see the sort_by/sort_order query params
  // below) so the ordering stays consistent across pages — sorting only the
  // rows already fetched for the current page would show a different "top"
  // query depending on where the page boundary happened to fall.
  const handleSort = (key: SlowQuerySortKey) => {
    setPage(1)
    if (sortKey !== key) {
      setSortKey(key)
      setSortOrder('asc')
    } else if (sortOrder === 'asc') {
      setSortOrder('desc')
    } else {
      setSortKey(null)
    }
  }

  const queryParams = {
    page,
    page_size: pageSize,
    ...(sortKey != null ? { sort_by: sortKey, sort_order: sortOrder } : {}),
  }

  const { data, isLoading, error, isFetching } = useQuery({
    ...getSlowQueriesOptions({
      path: { service_id: serviceId },
      query: queryParams,
    }),
    staleTime: 30_000,
    retry: (failureCount, err) => {
      const msg = metricsErrorText(err).toLowerCase()
      if (msg.includes('not available') || msg.includes('shared_preload')) {
        return false
      }
      return failureCount < 2
    },
  })

  const handleRefresh = () => {
    queryClient.invalidateQueries({
      queryKey: getSlowQueriesQueryKey({
        path: { service_id: serviceId },
        query: queryParams,
      }),
    })
  }

  const enableMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(
        `/api/external-services/${serviceId}/pg-stat-statements/enable`,
        { method: 'POST', credentials: 'include' }
      )
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(
          body.detail ?? t('serviceQueryPerf.toast.enableFailedFallback')
        )
      }
      return response.json() as Promise<{ message: string }>
    },
    onSuccess: (data) => {
      toast.success(t('serviceQueryPerf.toast.restartedTitle'), {
        description:
          data.message ?? t('serviceQueryPerf.toast.restartedDescFallback'),
      })
      // Give the container a moment, then refetch.
      setTimeout(() => handleRefresh(), 3000)
    },
    onError: (err: Error) => {
      toast.error(t('serviceQueryPerf.toast.enableFailedTitle'), {
        description: err.message,
      })
    },
  })

  const resetMutation = useMutation({
    ...externalServiceResetPgStatStatementsMutation(),
    onSuccess: (data) => {
      setPage(1)
      queryClient.invalidateQueries({
        queryKey: [{ _id: 'getSlowQueries' }],
      })
      toast.success(t('serviceQueryPerf.toast.resetSuccessTitle'), {
        description:
          data.message ?? t('serviceQueryPerf.toast.resetSuccessDescFallback'),
      })
    },
    onError: (err) => {
      toast.error(t('serviceQueryPerf.toast.resetFailedTitle'), {
        description: metricsErrorText(err),
      })
    },
  })

  const queries = data?.queries ?? []

  const totalCount = data?.total_count ?? 0
  const totalPages =
    pageSize > 0 ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1
  const startRow = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const endRow = Math.min(page * pageSize, totalCount)

  const SORT_COLUMNS: Array<{
    key: SlowQuerySortKey
    label: string
    className?: string
  }> = [
    { key: 'calls', label: t('serviceQueryPerf.columns.calls') },
    { key: 'total_exec_time_ms', label: t('serviceQueryPerf.columns.totalMs') },
    { key: 'mean_exec_time_ms', label: t('serviceQueryPerf.columns.meanMs') },
    {
      key: 'rows',
      label: t('serviceQueryPerf.columns.rows'),
      className: 'hidden md:table-cell',
    },
    {
      key: 'cache_hit_ratio',
      label: t('serviceQueryPerf.columns.cacheHit'),
      className: 'hidden md:table-cell',
    },
  ]

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">
            {t('serviceQueryPerf.slowQueries.title')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('serviceQueryPerf.slowQueries.description')}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-destructive hover:text-destructive"
            onClick={() => setResetConfirmOpen(true)}
            disabled={isLoading || error != null || resetMutation.isPending}
          >
            {resetMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            <span className="max-sm:sr-only">
              {t('serviceQueryPerf.actions.resetStatistics')}
            </span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleRefresh}
            disabled={isFetching}
          >
            <RefreshCw
              className={cn('size-3.5', isFetching && 'animate-spin')}
            />
            <span className="max-sm:sr-only">{t('common.refresh')}</span>
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2 rounded-lg border p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      ) : error != null ? (
        <ExtensionNotAvailable
          error={error}
          serviceTopology={serviceTopology}
          onEnable={() => setEnableConfirmOpen(true)}
          isEnabling={enableMutation.isPending}
        />
      ) : queries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center">
          <Zap className="size-6 text-muted-foreground" />
          <p className="max-w-xs text-sm text-muted-foreground">
            {t('serviceQueryPerf.empty.prefix')}{' '}
            <code className="font-mono text-xs">pg_stat_statements</code>{' '}
            {t('serviceQueryPerf.empty.suffix')}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[220px]">
                    {t('serviceQueryPerf.columns.query')}
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    {t('serviceQueryPerf.columns.database')}
                  </TableHead>
                  {SORT_COLUMNS.map(({ key, label, className }) => (
                    <TableHead
                      key={key}
                      className={cn('tabular-nums', className)}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSort(key)}
                        className="-ml-3 h-8"
                      >
                        {label}
                        {sortKey === key ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="ml-1 size-3.5" />
                          ) : (
                            <ArrowDown className="ml-1 size-3.5" />
                          )
                        ) : null}
                      </Button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {queries.map((row, i) => (
                  <TableRow
                    key={i}
                    className="cursor-pointer even:bg-muted/30 hover:bg-accent/40"
                    onClick={() => setSelectedRow(row)}
                  >
                    <TableCell className="max-w-xs">
                      <span className="block truncate font-mono text-xs text-foreground">
                        {row.query}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-sm md:table-cell">
                      {row.database}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {formatNumber(row.calls)}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {row.total_exec_time_ms.toFixed(2)}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {row.mean_exec_time_ms.toFixed(2)}
                    </TableCell>
                    <TableCell className="hidden tabular-nums text-sm md:table-cell">
                      {formatNumber(row.rows)}
                    </TableCell>
                    <TableCell className="hidden tabular-nums text-sm md:table-cell">
                      {row.cache_hit_ratio != null
                        ? `${(row.cache_hit_ratio * 100).toFixed(1)}%`
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination controls */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="hidden sm:inline">
                {t('serviceQueryPerf.pagination.showing', {
                  start: formatNumber(startRow),
                  end: formatNumber(endRow),
                  total: formatNumber(totalCount),
                })}
              </span>
              <span className="sm:hidden">
                {page} / {totalPages}
              </span>
              <span className="hidden sm:inline text-muted-foreground">·</span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs">
                  {t('serviceQueryPerf.pagination.perPage')}
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={handlePageSizeChange}
                >
                  <SelectTrigger className="h-7 w-16 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                aria-label={t('serviceQueryPerf.pagination.previousPage')}
                variant="outline"
                size="icon"
                className="size-8"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-[4rem] text-center text-sm tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                aria-label={t('serviceQueryPerf.pagination.nextPage')}
                variant="outline"
                size="icon"
                className="size-8"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Detail sheet */}
      <QueryDetailSheet
        row={selectedRow}
        open={selectedRow !== null}
        onClose={() => setSelectedRow(null)}
      />

      {/* Enable & Restart confirmation dialog */}
      <AlertDialog open={enableConfirmOpen} onOpenChange={setEnableConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('serviceQueryPerf.enableDialog.title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('serviceQueryPerf.enableDialog.descriptionPart1')}{' '}
              <strong>{serviceName}</strong>{' '}
              {t('serviceQueryPerf.enableDialog.descriptionPart2')}{' '}
              <code>pg_stat_statements</code>
              {t('serviceQueryPerf.enableDialog.descriptionPart3')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setEnableConfirmOpen(false)
                enableMutation.mutate()
              }}
            >
              {enableMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  {t('serviceQueryPerf.extension.restarting')}
                </>
              ) : (
                t('serviceQueryPerf.extension.enableAndRestart')
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset statistics confirmation dialog */}
      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('serviceQueryPerf.resetDialog.title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('serviceQueryPerf.resetDialog.descriptionPart1')}{' '}
              <code>pg_stat_statements</code>{' '}
              {t('serviceQueryPerf.resetDialog.descriptionPart2')}{' '}
              <strong>{serviceName}</strong>
              {t('serviceQueryPerf.resetDialog.descriptionPart3')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetMutation.isPending}>
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={resetMutation.isPending}
              onClick={() => {
                setResetConfirmOpen(false)
                resetMutation.mutate({
                  path: { service_id: serviceId },
                  body: { confirm: true },
                })
              }}
            >
              {resetMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  {t('serviceQueryPerf.resetDialog.resetting')}
                </>
              ) : (
                t('serviceQueryPerf.resetDialog.confirm')
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ---------------------------------------------------------------------------
// QueryDetailSheet — full query text + all stats
// ---------------------------------------------------------------------------

function QueryDetailSheet({
  row,
  open,
  onClose,
}: {
  row: SlowQueryRow | null
  open: boolean
  onClose: () => void
}) {
  const { t, formatNumber } = useI18n()

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader className="mb-4">
          <SheetTitle>{t('serviceQueryPerf.detail.title')}</SheetTitle>
          <SheetDescription>
            {t('serviceQueryPerf.detail.description')}
          </SheetDescription>
        </SheetHeader>

        {row && (
          <div className="space-y-6">
            {/* Full query text */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {t('serviceQueryPerf.detail.queryHeading')}
              </p>
              <pre
                tabIndex={0}
                className="overflow-x-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all"
              >
                <HighlightedCode code={row.query} language="sql" />
              </pre>
            </div>

            {/* Stats grid */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {t('serviceQueryPerf.detail.statisticsHeading')}
              </p>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCell
                  label={t('serviceQueryPerf.columns.calls')}
                  value={formatNumber(row.calls)}
                />
                <StatCell
                  label={t('serviceQueryPerf.detail.totalTime')}
                  value={`${row.total_exec_time_ms.toFixed(3)} ms`}
                />
                <StatCell
                  label={t('serviceQueryPerf.detail.meanTime')}
                  value={`${row.mean_exec_time_ms.toFixed(3)} ms`}
                />
                <StatCell
                  label={t('serviceQueryPerf.columns.rows')}
                  value={formatNumber(row.rows)}
                />
                <StatCell
                  label={t('serviceQueryPerf.detail.rowsPerCall')}
                  value={
                    row.calls > 0 ? (row.rows / row.calls).toFixed(1) : '—'
                  }
                />
                <StatCell
                  label={t('serviceQueryPerf.detail.cacheHitRatio')}
                  value={
                    row.cache_hit_ratio != null
                      ? `${(row.cache_hit_ratio * 100).toFixed(2)}%`
                      : '—'
                  }
                  badge={
                    row.cache_hit_ratio != null
                      ? row.cache_hit_ratio >= 0.95
                        ? 'good'
                        : row.cache_hit_ratio >= 0.8
                          ? 'warn'
                          : 'bad'
                      : undefined
                  }
                />
              </dl>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function StatCell({
  label,
  value,
  badge,
}: {
  label: string
  value: string
  badge?: 'good' | 'warn' | 'bad'
}) {
  const { t } = useI18n()

  return (
    <div className="rounded-lg border bg-card p-3">
      <dt className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 flex items-center gap-2">
        <span className="tabular-nums text-sm font-semibold">{value}</span>
        {badge === 'good' && (
          <Badge
            variant="outline"
            className="text-[10px] text-green-700 dark:text-green-400 border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/30"
          >
            {t('serviceQueryPerf.detail.cacheGood')}
          </Badge>
        )}
        {badge === 'warn' && (
          <Badge
            variant="outline"
            className="text-[10px] text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30"
          >
            {t('serviceQueryPerf.detail.cacheLow')}
          </Badge>
        )}
        {badge === 'bad' && (
          <Badge
            variant="outline"
            className="text-[10px] text-red-700 dark:text-red-400 border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30"
          >
            {t('serviceQueryPerf.detail.cachePoor')}
          </Badge>
        )}
      </dd>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ServiceQueryPerformance — page root
// ---------------------------------------------------------------------------

export function ServiceQueryPerformance() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { t } = useI18n()

  const serviceId = id ? parseInt(id, 10) : 0

  const [activeSection, setActiveSection] = useState<SectionId>('slow-queries')

  const {
    data: serviceData,
    isLoading: serviceLoading,
    error: serviceError,
  } = useQuery({
    ...getServiceOptions({ path: { id: serviceId } }),
    enabled: !!serviceId,
  })

  const serviceName =
    serviceData?.service?.name ?? t('serviceQueryPerf.fallbackServiceName')

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.databases'), href: '/storage' },
      { label: serviceName, href: `/storage/${serviceId}` },
      { label: t('serviceQueryPerf.breadcrumb') },
    ])
  }, [setBreadcrumbs, serviceName, serviceId, t])

  usePageTitle(
    serviceData?.service?.name
      ? t('serviceQueryPerf.pageTitleWithService', {
          name: serviceData.service.name,
        })
      : t('serviceQueryPerf.pageTitle')
  )

  return (
    <div className="flex min-h-full flex-col">
      {/* Body: sidebar + content */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Mini sidebar */}
        <nav
          aria-label={t('serviceQueryPerf.navAria')}
          className="shrink-0 border-b lg:w-52 lg:border-b-0 lg:border-r"
        >
          <ul className="flex flex-row gap-1 overflow-x-auto p-2 lg:flex-col lg:overflow-visible">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={cn(
                    'w-full rounded-md px-3 py-2 text-left text-sm transition-colors',
                    activeSection === section.id
                      ? 'bg-accent font-medium text-accent-foreground'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                  )}
                >
                  {t(section.labelKey)}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Main content */}
        <main className="flex-1 overflow-auto p-4 sm:p-6">
          {serviceLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-72" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : isVerifiedNotFound(serviceError) ? (
            <PageState
              variant="empty"
              icon={Database}
              title={t('serviceQueryPerf.notFound.title')}
              description={t('serviceQueryPerf.notFound.description', {
                id: id ?? '',
              })}
              action={
                <Button onClick={() => navigate('/storage')}>
                  {t('serviceQueryPerf.notFound.action')}
                </Button>
              }
            />
          ) : activeSection === 'slow-queries' ? (
            <SlowQueriesContent
              serviceId={serviceId}
              serviceName={serviceName}
              serviceTopology={serviceData?.service?.topology ?? 'standalone'}
            />
          ) : null}
        </main>
      </div>
    </div>
  )
}
