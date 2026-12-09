// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { DeploymentResponse, ProjectResponse } from '@/api/client'
import {
  containerMetricsGetHistoryOptions,
  containerMetricsGetHistoryQueryKey,
  getEnvironmentsOptions,
  getEnvironmentsQueryKey,
  getLastDeploymentQueryKey,
  getProjectDeploymentsQueryKey,
  listContainerHistoryOptions,
  listContainerHistoryQueryKey,
  listCustomDomainsForProjectOptions,
  listCustomDomainsForProjectQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { PageHeader } from '@/components/layout/PageContainer'
import { ThresholdLineChart } from '@/components/charts/threshold-line-chart'
import { LastDeployment } from '@/components/deployments/LastDeployment'
import { RecentDeployments } from '@/components/deployments/RecentDeployments'
import { ProjectFailureBanner } from '@/components/project/ProjectFailureBanner'
import { ClusterDnsStaleBanner } from '@/components/settings/ClusterDnsCoverage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { RefreshButton } from '@/components/ui/refresh-button'
import { queryKeyPrefix } from '@/lib/refresh'
import { Skeleton } from '@/components/ui/skeleton'
import { useQueries, useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ArrowRight, ExternalLink, Globe, Layers, Rocket } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { formatAxisNumber } from '@/lib/chart-axis-ticks'
import { useI18n } from '@/i18n'
import { useProjectDeploy } from './project-deploy-context'

interface ProjectOverviewProps {
  project: ProjectResponse
  lastDeployment?: DeploymentResponse
  /** Environment whose health to show; defaults to the first one returned. */
  environmentId?: number
}

function toExternalHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

export function ProjectOverview({
  project,
  lastDeployment,
  environmentId,
}: ProjectOverviewProps) {
  const { t } = useI18n()
  const deploy = useProjectDeploy()
  const external =
    project.hosting === 'external' || project.source_type === 'external'

  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: project.id } }),
    enabled: !!project.id,
  })
  const domainsQuery = useQuery({
    ...listCustomDomainsForProjectOptions({ path: { project_id: project.id } }),
    enabled: !!project.id,
  })

  const environments = environmentsQuery.data ?? []
  const domains = domainsQuery.data?.domains ?? []

  return (
    <>
      <PageHeader
        title={t('projectOverview.title')}
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton
              queryKeys={[
                queryKeyPrefix(getProjectDeploymentsQueryKey),
                getLastDeploymentQueryKey({ path: { id: project.id } }),
                getEnvironmentsQueryKey({ path: { project_id: project.id } }),
                listCustomDomainsForProjectQueryKey({
                  path: { project_id: project.id },
                }),
                queryKeyPrefix(listContainerHistoryQueryKey),
                queryKeyPrefix(containerMetricsGetHistoryQueryKey),
              ]}
            />
            {!external && deploy && (
              <Button
                size="sm"
                onClick={() => deploy.openDeploy({ environmentId })}
              >
                <Rocket className="size-4 shrink-0" />
                {t('projectBar.deploy')}
              </Button>
            )}
          </div>
        }
      />
      <ProjectFailureBanner project={project} lastDeployment={lastDeployment} />
      <ClusterDnsStaleBanner projectId={project.id} />

      <div className="@container/overview space-y-4">
        <div className="grid grid-cols-1 gap-4 @5xl/overview:grid-cols-5">
          <Card className="@5xl/overview:col-span-3">
            <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold">
                  {t('projectOverview.environmentsTitle')}
                </h2>
                <p className="text-base text-pretty text-muted-foreground sm:text-sm">
                  {t('projectOverview.environmentsDescription')}
                </p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/projects/${project.slug}/environments`}>
                  {t('projectOverview.manage')}
                  <ArrowRight className="size-4 shrink-0" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {environmentsQuery.isPending ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : environmentsQuery.isError ? (
                <SignalError
                  message={t('projectOverview.environmentsUnavailable')}
                />
              ) : environments.length === 0 ? (
                <CompactEmpty label={t('projectOverview.noEnvironments')} />
              ) : (
                <ul className="divide-y divide-border/60">
                  {environments.map((env) => {
                    const liveUrl = env.main_url?.trim()
                    return (
                      <li
                        key={env.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Layers className="size-4 shrink-0 text-muted-foreground" />
                            <Link
                              to={`/projects/${project.slug}/environments?env=${encodeURIComponent(env.slug)}`}
                              className="truncate font-medium hover:underline"
                            >
                              {env.name}
                            </Link>
                            {env.is_preview && (
                              <Badge variant="outline">
                                {t('projectOverview.badgePreview')}
                              </Badge>
                            )}
                            {env.sleeping ? (
                              <Badge variant="secondary">
                                {t('projectOverview.badgeSleeping')}
                              </Badge>
                            ) : env.current_deployment_id ? (
                              <Badge variant="default">
                                {t('projectOverview.badgeLive')}
                              </Badge>
                            ) : (
                              <Badge variant="outline">
                                {t('projectOverview.badgeNotDeployed')}
                              </Badge>
                            )}
                          </div>
                          {env.branch && (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {t('projectOverview.branchPrefix')}{' '}
                              <span className="font-mono">{env.branch}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {liveUrl && (
                            <Button variant="outline" size="sm" asChild>
                              <a
                                href={toExternalHref(liveUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="size-3.5 shrink-0" />
                                {t('projectOverview.visit')}
                              </a>
                            </Button>
                          )}
                          {!external && deploy && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                deploy.openDeploy({ environmentId: env.id })
                              }
                            >
                              <Rocket className="size-3.5 shrink-0" />
                              {t('projectBar.deploy')}
                            </Button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="@5xl/overview:col-span-2">
            <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold">
                  {t('projectOverview.domainsTitle')}
                </h2>
                <p className="text-base text-pretty text-muted-foreground sm:text-sm">
                  {t('projectOverview.domainsDescription')}
                </p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/projects/${project.slug}/domains`}>
                  {t('projectOverview.configure')}
                  <ArrowRight className="size-4 shrink-0" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {domainsQuery.isPending ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : domainsQuery.isError ? (
                <SignalError
                  message={t('projectOverview.domainsUnavailable')}
                />
              ) : domains.length === 0 ? (
                <div className="flex flex-col items-start gap-3 rounded-md border border-dashed p-4">
                  <p className="text-sm text-muted-foreground">
                    {t('projectOverview.noDomains')}
                  </p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/projects/${project.slug}/domains`}>
                      {t('projectOverview.addDomain')}
                    </Link>
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {domains.slice(0, 6).map((domain) => (
                    <li
                      key={domain.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Globe className="size-4 shrink-0 text-muted-foreground" />
                        <a
                          href={toExternalHref(domain.domain)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate font-mono text-sm hover:underline"
                        >
                          {domain.domain}
                        </a>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {domain.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 @5xl/overview:grid-cols-5">
          <EnvironmentHealthCard
            project={project}
            environmentId={environmentId}
          />
        </div>
      </div>

      <div className="mt-4 sm:mt-6">
        {lastDeployment && (
          <LastDeployment
            deployment={lastDeployment}
            projectName={project.slug}
          />
        )}
      </div>

      <div className="mt-6 sm:mt-8">
        <RecentDeployments project={project} />
      </div>
    </>
  )
}

function EnvironmentHealthCard({
  project,
  environmentId,
}: {
  project: ProjectResponse
  environmentId?: number
}) {
  const { t, tPlural } = useI18n()
  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: project.id } }),
    enabled: !!project.id,
  })
  const environment =
    (environmentId !== undefined
      ? environmentsQuery.data?.find((env) => env.id === environmentId)
      : undefined) ?? environmentsQuery.data?.[0]

  const historyQuery = useQuery({
    ...listContainerHistoryOptions({
      path: { project_id: project.id, environment_id: environment?.id ?? 0 },
    }),
    enabled: !!environment?.id,
  })

  const currentContainers = useMemo(
    () => (historyQuery.data?.containers ?? []).filter((c) => c.is_current),
    [historyQuery.data]
  )

  const historyOptionsFor = (containerId: string, metric: string) => ({
    ...containerMetricsGetHistoryOptions({
      path: {
        project_id: project.id,
        environment_id: environment?.id ?? 0,
        container_id: containerId,
      },
      query: { metric, range: '1h' },
    }),
    enabled: !!environment?.id,
    staleTime: 30_000,
    retry: false,
  })

  const cpuQueries = useQueries({
    queries: currentContainers.map((c) =>
      historyOptionsFor(c.container_id, 'container.cpu_percent')
    ),
  })
  const memQueries = useQueries({
    queries: currentContainers.map((c) =>
      historyOptionsFor(c.container_id, 'container.memory_used_bytes')
    ),
  })

  const cpuData = useMemo(
    () =>
      sumMetricSeries(cpuQueries.map((q) => q.data ?? [])).map((point) => ({
        time: format(new Date(point.time), 'HH:mm'),
        value: point.value,
      })),
    [cpuQueries]
  )
  const memData = useMemo(
    () =>
      sumMetricSeries(memQueries.map((q) => q.data ?? [])).map((point) => ({
        time: format(new Date(point.time), 'HH:mm'),
        value: point.value == null ? null : point.value / (1024 * 1024),
      })),
    [memQueries]
  )

  const isLoading =
    environmentsQuery.isPending || (!!environment?.id && historyQuery.isPending)
  const notConfigured =
    currentContainers.length > 0 &&
    cpuQueries.length === currentContainers.length &&
    cpuQueries.every(
      (q) =>
        q.isError &&
        metricsErrorDetail(q.error).toLowerCase().includes('not enabled')
    )
  const cpuSamples = cpuData.filter((p) => p.value != null).length
  const memSamples = memData.filter((p) => p.value != null).length
  const hasCpuTrend = cpuSamples >= 4
  const hasMemTrend = memSamples >= 4

  return (
    <Card className="@5xl/overview:col-span-5">
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">
            {environment
              ? t('projectOverview.envHealthTitle', { name: environment.name })
              : t('projectOverview.envHealthDefaultTitle')}
          </h2>
          <p className="text-base text-pretty text-muted-foreground sm:text-sm">
            {currentContainers.length === 0
              ? t('projectOverview.envHealthEmptySubtitle')
              : tPlural(
                  currentContainers.length,
                  'projectOverview.envHealthContainers.one',
                  'projectOverview.envHealthContainers.other'
                )}
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to={`/projects/${project.slug}/environments?view=metrics`}>
            {t('projectOverview.explore')}
            <ArrowRight className="size-4 shrink-0" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-52 w-full" />
        ) : !environment ? (
          <SignalError message={t('projectOverview.noEnvironmentsFound')} />
        ) : notConfigured ? (
          <div className="flex h-52 flex-col items-start justify-center gap-3 rounded-md border border-dashed p-5">
            <div>
              <p className="font-medium">
                {t('projectOverview.metricsDisabledTitle')}
              </p>
              <p className="mt-1 text-base text-pretty text-muted-foreground sm:text-sm">
                {t('projectOverview.metricsDisabledDescription', {
                  name: environment.name,
                })}
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/settings/metrics-monitoring">
                {t('projectOverview.enableMetrics')}
              </Link>
            </Button>
          </div>
        ) : currentContainers.length === 0 ? (
          <CompactEmpty label={t('projectOverview.noRunningContainers')} />
        ) : (
          <div className="grid gap-5 @3xl/overview:grid-cols-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-medium">
                {t('projectOverview.cpuUsage')}
              </h3>
              {hasCpuTrend ? (
                <ThresholdLineChart
                  data={cpuData}
                  xKey="time"
                  series={{
                    dataKey: 'value',
                    label: t('projectOverview.cpuLabel'),
                    tone: 'neutral',
                  }}
                  height={150}
                  connectNulls={false}
                  yTickFormatter={(value, ctx) =>
                    `${formatAxisNumber(value, ctx.decimals)}%`
                  }
                  tooltipValueFormatter={(value) => `${value.toFixed(1)}%`}
                  emptyMessage={
                    <CompactEmpty label={t('projectOverview.noCpuSamples')} />
                  }
                />
              ) : (
                <SparseTrendState
                  samples={cpuSamples}
                  label={t('projectOverview.cpuLabel')}
                />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-medium">
                {t('projectOverview.memoryUsage')}
              </h3>
              {hasMemTrend ? (
                <ThresholdLineChart
                  data={memData}
                  xKey="time"
                  series={{
                    dataKey: 'value',
                    label: t('projectOverview.memoryLabel'),
                    tone: 'neutral',
                  }}
                  height={150}
                  connectNulls={false}
                  yTickFormatter={(value, ctx) =>
                    `${formatAxisNumber(value, ctx.decimals)} MB`
                  }
                  tooltipValueFormatter={(value) => `${value.toFixed(0)} MB`}
                  emptyMessage={
                    <CompactEmpty
                      label={t('projectOverview.noMemorySamples')}
                    />
                  }
                />
              ) : (
                <SparseTrendState
                  samples={memSamples}
                  label={t('projectOverview.memoryLabelLower')}
                />
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CompactEmpty({ label }: { label: string }) {
  return <p className="text-sm text-muted-foreground">{label}</p>
}

function SparseTrendState({
  samples,
  label,
}: {
  samples: number
  label: string
}) {
  const { t, tPlural } = useI18n()
  return (
    <div className="flex h-[190px] flex-col items-center justify-center rounded-md border border-dashed px-5 text-center">
      <p className="text-sm font-medium">{t('projectOverview.sparseTitle')}</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {samples === 0
          ? t('projectOverview.sparseZero', { label })
          : tPlural(
              samples,
              'projectOverview.sparseCount.one',
              'projectOverview.sparseCount.other'
            )}
      </p>
    </div>
  )
}

function SignalError({ message }: { message: string }) {
  return (
    <div className="flex h-36 items-center justify-center rounded-md border border-dashed px-5 text-center">
      <p className="text-base text-muted-foreground sm:text-sm">{message}</p>
    </div>
  )
}

function sumMetricSeries(
  seriesList: { time: string; value?: number | null }[][]
): { time: string; value: number | null }[] {
  const sums = new Map<string, number | null>()
  for (const points of seriesList) {
    for (const point of points) {
      const previous = sums.get(point.time) ?? null
      sums.set(
        point.time,
        point.value == null ? previous : (previous ?? 0) + point.value
      )
    }
  }
  return Array.from(sums.entries())
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
}

function metricsErrorDetail(err: unknown): string {
  if (err == null) return ''
  if (typeof err === 'string') return err
  if (err instanceof Error) return err.message
  const problem = err as { detail?: string; title?: string }
  return problem.detail ?? problem.title ?? ''
}
