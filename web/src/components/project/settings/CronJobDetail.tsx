// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getCronByIdOptions,
  getCronByIdQueryKey,
  getCronExecutionsOptions,
  getCronExecutionsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { RefreshButton } from '@/components/ui/refresh-button'
import { queryKeyPrefix } from '@/lib/refresh'
import type { CronExecutionInfo, ProjectResponse } from '@/api/client'
import { useQuery } from '@tanstack/react-query'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@temps-sdk/ui'
import { Clock, ArrowLeft, AlertCircle } from 'lucide-react'
import { useMemo } from 'react'
import {
  Button,
  Callout,
  DataTable,
  PageState,
  Status,
  fmtDuration,
  type DataTableColumn,
} from '@temps-sdk/ds'
import { useParams } from 'react-router'
import { useGoBack } from '@/hooks/useGoBack'
import { useI18n } from '@/i18n'
import { executionStatus } from './cronExecutionStatus'

interface CronJobDetailProps {
  project: ProjectResponse
}

export function CronJobDetail({ project }: CronJobDetailProps) {
  const { t, formatDate } = useI18n()
  const goBack = useGoBack(`/projects/${project.slug}/cron-jobs`)
  const { environmentId, cronId } = useParams<{
    environmentId: string
    cronId: string
  }>()
  const executionColumns = useMemo<DataTableColumn<CronExecutionInfo>[]>(
    () => [
      {
        key: 'time',
        header: t('projectCron.col.time'),
        render: (execution) => formatDate(execution.executed_at, 'dateTime'),
      },
      {
        key: 'status',
        header: t('projectCron.col.status'),
        render: (execution) => <Status {...executionStatus(execution, t)} />,
      },
      {
        key: 'duration',
        header: t('projectCron.col.responseTime'),
        render: (execution) => fmtDuration(execution.response_time_ms),
      },
      {
        key: 'details',
        header: t('projectCron.col.details'),
        render: (execution) => (
          <div className="space-y-1">
            {execution.workflow_run_id ? (
              <div>
                {t('projectCron.details.workflowRun')}{' '}
                <code className="text-xs break-all">
                  {execution.workflow_run_id}
                </code>
              </div>
            ) : execution.state ? null : (
              <div>
                {t('projectCron.details.httpStatus', {
                  code: execution.status_code,
                })}
              </div>
            )}
            {execution.error_message && (
              <div className="text-destructive whitespace-normal break-words">
                {execution.error_message}
              </div>
            )}
          </div>
        ),
      },
    ],
    [t, formatDate]
  )
  const cronPath = {
    project_id: project.id,
    env_id: Number(environmentId),
    cron_id: Number(cronId),
  }
  const cronQuery = useQuery({
    ...getCronByIdOptions({ path: cronPath }),
  })

  const executionsQuery = useQuery({
    ...getCronExecutionsOptions({
      path: cronPath,
      query: {
        page: 1,
        per_page: 10,
      },
    }),
  })

  const cronJob = cronQuery.data
  const executions = executionsQuery.data

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('projectCron.backAria')}
          onClick={() => goBack()}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-medium">{t('projectCron.title')}</h2>
          <p className="text-sm text-muted-foreground">
            {t('projectCron.description')}
          </p>
        </div>
        <RefreshButton
          queryKeys={[
            getCronByIdQueryKey({ path: cronPath }),
            queryKeyPrefix(getCronExecutionsQueryKey, { path: cronPath }),
          ]}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('projectCron.configTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {cronQuery.isError && cronJob && (
            <Callout
              tone="error"
              title={t('projectCron.refreshConfigErrorTitle')}
            >
              {t('projectCron.refreshConfigErrorBody')}{' '}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void cronQuery.refetch()}
                busy={cronQuery.isFetching}
                busyLabel={t('projectCron.retrying')}
              >
                {t('projectCron.retryConfig')}
              </Button>
            </Callout>
          )}
          {cronQuery.isLoading ? (
            <div
              role="status"
              className="grid gap-4 md:grid-cols-2"
              aria-label={t('projectCron.loadingConfigAria')}
            >
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-5 w-40" />
                </div>
              ))}
            </div>
          ) : !cronJob ? (
            <PageState
              variant="failed"
              size="compact"
              icon={AlertCircle}
              title={t('projectCron.loadConfigErrorTitle')}
              description={t('projectCron.loadConfigErrorDescription')}
              action={
                <Button
                  onClick={() => void cronQuery.refetch()}
                  busy={cronQuery.isFetching}
                  busyLabel={t('projectCron.retrying')}
                >
                  {t('projectCron.retryConfig')}
                </Button>
              }
            />
          ) : (
            <dl className="grid gap-4 md:grid-cols-2">
              {cronJob.mode === 'workflow' ? (
                <div>
                  <dt className="text-sm font-medium">
                    {t('projectCron.field.startsWorkflow')}
                  </dt>
                  <dd>
                    <code className="text-sm break-all">
                      {cronJob.workflow}
                    </code>
                    <span className="block text-xs text-muted-foreground">
                      {cronJob.has_workflow_input
                        ? t('projectCron.workflowWithInput', {
                            policy: cronJob.concurrency_policy,
                          })
                        : t('projectCron.workflowWithoutInput', {
                            policy: cronJob.concurrency_policy,
                          })}
                    </span>
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="text-sm font-medium">
                    {t('projectCron.field.path')}
                  </dt>
                  <dd>
                    <code className="text-sm break-all">{cronJob.path}</code>
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-sm font-medium">
                  {t('projectCron.field.schedule')}
                </dt>
                <dd>
                  <code className="text-sm">{cronJob.schedule}</code>
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium">
                  {t('projectCron.field.nextRun')}
                </dt>
                <dd className="text-sm text-muted-foreground">
                  {cronJob.next_run
                    ? formatDate(cronJob.next_run, 'dateTime')
                    : t('projectCron.notScheduled')}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium">
                  {t('projectCron.field.created')}
                </dt>
                <dd className="text-sm text-muted-foreground">
                  {formatDate(cronJob.created_at, 'dateTime')}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('projectCron.executionsTitle')}</CardTitle>
          <CardDescription>
            {t('projectCron.executionsDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {executionsQuery.isError && executions && executions.length > 0 && (
            <Callout
              tone="error"
              title={t('projectCron.refreshExecutionsErrorTitle')}
            >
              {t('projectCron.refreshExecutionsErrorBody')}{' '}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void executionsQuery.refetch()}
                busy={executionsQuery.isFetching}
                busyLabel={t('projectCron.retrying')}
              >
                {t('projectCron.retryExecutions')}
              </Button>
            </Callout>
          )}
          {executionsQuery.isError && !executions?.length ? (
            <PageState
              variant="failed"
              size="compact"
              icon={AlertCircle}
              title={t('projectCron.loadExecutionsErrorTitle')}
              description={t('projectCron.loadExecutionsErrorDescription')}
              action={
                <Button
                  onClick={() => void executionsQuery.refetch()}
                  busy={executionsQuery.isFetching}
                  busyLabel={t('projectCron.retrying')}
                >
                  {t('projectCron.retryExecutions')}
                </Button>
              }
            />
          ) : !executionsQuery.isLoading && !executions?.length ? (
            <PageState
              variant="empty"
              size="compact"
              icon={Clock}
              title={t('projectCron.emptyExecutionsTitle')}
              description={t('projectCron.emptyExecutionsDescription')}
            />
          ) : (
            <DataTable
              aria-label={t('projectCron.executionsTableAria')}
              columns={executionColumns}
              rows={executions ?? []}
              rowKey={(execution) => execution.id}
              isLoading={executionsQuery.isLoading}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
