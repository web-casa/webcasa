// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  cancelDataImportMutation,
  listDataImportsOptions,
  listDataImportsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type { DataImportRunResponse } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useI18n } from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RecordLink, RecordRow } from '@temps-sdk/ds'
import { DatabaseZap, Loader2, XCircle } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  importPollInterval,
  importRunPath,
  isRunActive,
  newlySettledRuns,
  problemDetail,
  resultSummary,
  runningLabel,
  statusLabel,
  statusVariant,
} from './import-state'

const PAGE_SIZE = 20

interface DataImportRunsCardProps {
  serviceId: number
  /** Singular noun for the engine's data containers ("table"). */
  objectNoun: string
}

export function DataImportRunsCard({
  serviceId,
  objectNoun,
}: DataImportRunsCardProps) {
  const { locale, t } = useI18n()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const options = listDataImportsOptions({
    path: { id: serviceId },
    query: { page, page_size: PAGE_SIZE },
  })
  const runsQuery = useQuery({
    ...options,
    refetchInterval: (query) => importPollInterval(query.state.data?.items),
  })
  const runs = runsQuery.data?.items

  // Announce runs that finish while the page is open.
  const previousRuns = useRef<DataImportRunResponse[] | undefined>(undefined)
  useEffect(() => {
    for (const run of newlySettledRuns(previousRuns.current, runs)) {
      if (run.status === 'succeeded') {
        toast.success(
          t('serviceDataImport.toast.finishedTitle', {
            target: run.target_database,
          }),
          {
            description: resultSummary(run, objectNoun, t) ?? undefined,
          }
        )
      } else {
        const label = statusLabel(run.status, t)
        toast.error(
          t('serviceDataImport.toast.settledOtherTitle', {
            target: run.target_database,
            status: locale === 'en' ? label.toLowerCase() : label,
          }),
          { description: run.error_message?.split('\n')[0] ?? undefined }
        )
      }
    }
    previousRuns.current = runs
  }, [runs, objectNoun, locale, t])

  const cancel = useMutation({
    ...cancelDataImportMutation(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: listDataImportsQueryKey({ path: { id: serviceId } }),
      })
      toast.info(t('serviceDataImport.toast.cancellingTitle'), {
        description: t('serviceDataImport.toast.cancellingDesc'),
      })
    },
    onError: (error) => {
      toast.error(t('serviceDataImport.toast.cancelFailedTitle'), {
        description: problemDetail(error, t),
      })
    },
  })

  const total = runsQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-lg">
          {t('serviceDataImport.history.title')}
        </CardTitle>
        <CardDescription>
          {t('serviceDataImport.history.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <RunsBody
          serviceId={serviceId}
          isPending={runsQuery.isPending}
          isError={runsQuery.isError}
          error={runsQuery.error}
          retrying={runsQuery.isFetching}
          onRetry={() => void runsQuery.refetch()}
          runs={runs}
          objectNoun={objectNoun}
          cancellingId={
            cancel.isPending ? cancel.variables?.path.run_id : undefined
          }
          onCancel={(runId) =>
            cancel.mutate({ path: { id: serviceId, run_id: runId } })
          }
        />
        {total > PAGE_SIZE && (
          <ResponsivePagination
            className="mt-4"
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            ariaLabel={t('serviceDataImport.history.paginationAria')}
          />
        )}
      </CardContent>
    </Card>
  )
}

interface RunsBodyProps {
  serviceId: number
  isPending: boolean
  isError: boolean
  error: unknown
  retrying: boolean
  onRetry: () => void
  runs: DataImportRunResponse[] | undefined
  objectNoun: string
  cancellingId: number | undefined
  onCancel: (runId: number) => void
}

function RunsBody({
  serviceId,
  isPending,
  isError,
  error,
  retrying,
  onRetry,
  runs,
  objectNoun,
  cancellingId,
  onCancel,
}: RunsBodyProps) {
  const { t, formatDate, formatRelativeTime } = useI18n()

  if (isPending) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    )
  }
  const failure = isError ? (
    <ReadFailure
      resource={t('serviceDataImport.readFailure.history')}
      error={error}
      cached={Boolean(runs && runs.length > 0)}
      onRetry={onRetry}
      retrying={retrying}
      embedded
    />
  ) : null
  // A failed refresh keeps the rows already loaded on screen, with the
  // error above them; only a first load that failed shows the error alone.
  if (isError && (!runs || runs.length === 0)) {
    return failure
  }
  if (!runs || runs.length === 0) {
    return (
      <EmptyState
        icon={DatabaseZap}
        title={t('serviceDataImport.history.emptyTitle')}
        description={t('serviceDataImport.history.emptyDescription')}
        size="compact"
      />
    )
  }
  return (
    <div className="space-y-4">
      {failure}
      <div className="min-w-0 overflow-x-auto">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead>{t('serviceDataImport.history.colTarget')}</TableHead>
              <TableHead>{t('serviceDataImport.history.colStarted')}</TableHead>
              <TableHead className="hidden md:table-cell">
                {t('serviceDataImport.history.colSource')}
              </TableHead>
              <TableHead>{t('serviceDataImport.history.colStatus')}</TableHead>
              <TableHead>{t('serviceDataImport.history.colResult')}</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((run) => (
              <Fragment key={run.id}>
                <RecordRow>
                  <TableCell className="font-mono text-sm">
                    <RecordLink
                      to={importRunPath(serviceId, run.id)}
                      aria-label={t(
                        'serviceDataImport.history.viewImportAria',
                        {
                          id: run.id,
                          target: run.target_database,
                        }
                      )}
                    >
                      {run.target_database}
                    </RecordLink>
                    {run.replace_existing && (
                      <Badge variant="outline" className="ml-2">
                        {t('serviceDataImport.history.replacedBadge')}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span
                      title={
                        formatDate(run.started_at, 'dateTimeSeconds') ||
                        run.started_at
                      }
                    >
                      {formatRelativeTime(run.started_at) || '—'}
                    </span>
                  </TableCell>
                  <TableCell className="hidden max-w-[280px] truncate font-mono text-xs text-muted-foreground md:table-cell">
                    {run.source}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(run.status)}>
                      {statusLabel(run.status, t)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    <RunResult run={run} objectNoun={objectNoun} />
                  </TableCell>
                  <TableCell>
                    {isRunActive(run) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          run.cancel_requested || cancellingId === run.id
                        }
                        aria-label={t('serviceDataImport.run.cancelAria', {
                          id: run.id,
                          target: run.target_database,
                        })}
                        onClick={() => onCancel(run.id)}
                      >
                        <XCircle className="h-4 w-4 sm:mr-2" />
                        <span className="max-sm:sr-only">
                          {t('common.cancel')}
                        </span>
                      </Button>
                    )}
                  </TableCell>
                </RecordRow>
                {run.error_message && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="pt-0">
                      <p className="mb-1 font-mono text-xs text-muted-foreground md:hidden">
                        {run.source}
                      </p>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {run.error_message}
                      </p>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function RunResult({
  run,
  objectNoun,
}: {
  run: DataImportRunResponse
  objectNoun: string
}) {
  const { t } = useI18n()

  if (isRunActive(run)) {
    return (
      <span className="inline-flex items-center gap-2">
        <Loader2 className="h-3 w-3 animate-spin" />
        {runningLabel(run, t)}
      </span>
    )
  }
  if (run.status === 'succeeded') {
    return (
      <>
        {resultSummary(run, objectNoun, t) ??
          t('serviceDataImport.headline.imported')}
      </>
    )
  }
  return <>—</>
}
