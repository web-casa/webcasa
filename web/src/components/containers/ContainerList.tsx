// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  containerHealthStateLabel,
  containerWorkload,
} from './container-workload'
import { ContainerInfoResponse, ProjectResponse } from '@/api/client'
import {
  getContainerMetricsOptions,
  listContainersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { useI18n } from '@/i18n'
import { formatCpuUsage } from '@/lib/cpu-format'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ResourceStat, Status, fmtBytes, fmtPercent } from '@temps-sdk/ds'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronRight,
  Cpu,
  ExternalLink,
  HardDrive,
  MoreHorizontal,
  Play,
  RotateCw,
  ServerIcon,
  Square,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ContainerMetricHistory } from './ContainerMetricHistory'
import { useHasContainerMetricHistory } from './use-container-metric-history'
import { ContainerEmptyState } from './ContainerEmptyState'
import { ContainerRuntimeBadge, ContainerRuntimeLogo } from './ContainerRuntime'
import { containerPublicUrls } from './container-public-urls'
import { formatUptimeCompact, uptimeStart } from './container-uptime'

const CPU_METRIC = 'container.cpu_percent'
const MEMORY_METRIC = 'container.memory_used_bytes'

interface ContainerListProps {
  project: ProjectResponse
  environmentId: string
  onAction?: (containerId: string, action: 'start' | 'stop' | 'restart') => void
}

export function ContainerList({
  project,
  environmentId,
  onAction,
}: ContainerListProps) {
  const { t } = useI18n()
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    ...listContainersOptions({
      path: {
        project_id: project.id,
        environment_id: parseInt(environmentId),
      },
    }),
    staleTime: 5000,
  })

  const containers = data?.containers ?? []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <p className="text-sm text-muted-foreground">
          {t('containers.loading')}
        </p>
      </div>
    )
  }

  if (containers.length === 0) {
    return <ContainerEmptyState projectSlug={project.slug} />
  }

  return (
    <div className="rounded-lg border border-neutral-950/10 bg-white divide-y divide-neutral-950/10 dark:border-white/10 dark:bg-neutral-900/40 dark:divide-white/10 overflow-hidden">
      {containers.map((container) => (
        <ContainerRow
          key={container.container_id}
          project={project}
          environmentId={environmentId}
          container={container}
          onClick={() =>
            navigate(
              `/projects/${project.slug}/environments/containers/${container.container_id}?env=${environmentId}`
            )
          }
          onAction={(action) => onAction?.(container.container_id, action)}
        />
      ))}
    </div>
  )
}

interface ContainerRowProps {
  project: ProjectResponse
  environmentId: string
  container: ContainerInfoResponse
  onClick: () => void
  onAction?: (action: 'start' | 'stop' | 'restart') => void
}

function ContainerRow({
  project,
  environmentId,
  container,
  onClick,
  onAction,
}: ContainerRowProps) {
  const { t } = useI18n()
  const running = container.status === 'running'
  const errored = container.status === 'error'
  const publicUrls = containerPublicUrls(container)
  const statusText = errored
    ? t('containers.status.error')
    : running
      ? t('containers.status.running')
      : container.status || t('containers.status.stopped')
  const statusTone = errored
    ? 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30'
    : running
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30'
      : 'bg-neutral-100 text-neutral-700 ring-neutral-950/10 dark:bg-white/5 dark:text-neutral-300 dark:ring-white/10'

  const { data: metrics } = useQuery({
    ...getContainerMetricsOptions({
      path: {
        project_id: project.id,
        environment_id: parseInt(environmentId),
        container_id: container.container_id,
      },
    }),
    enabled: running,
    refetchInterval: running ? 5000 : false,
    staleTime: 4000,
  })
  // From `lg` up the row charts CPU and memory beside the text. A value the
  // chart already shows is not repeated in the line under the name, which
  // would otherwise wrap onto a second line. A metric with no history yet
  // has no chart, so its value stays in the line.
  const history = {
    projectId: project.id,
    environmentId: parseInt(environmentId),
    containerId: container.container_id,
    enabled: running,
  }
  const cpuCharted = useHasContainerMetricHistory({
    ...history,
    metric: CPU_METRIC,
  })
  const memoryCharted = useHasContainerMetricHistory({
    ...history,
    metric: MEMORY_METRIC,
  })

  const cpuUsage = metrics
    ? formatCpuUsage(metrics.cpu_percent, metrics.cpu_limit_cores, t)
    : undefined
  const memoryLimit =
    metrics &&
    (metrics.memory_limit_bytes ?? 0) > 0 &&
    metrics.memory_percent != null
      ? ` / ${fmtPercent(metrics.memory_percent / 100, 0)}`
      : undefined
  const memoryUsage = metrics
    ? `${fmtBytes(metrics.memory_bytes)}${memoryLimit ?? ''}`
    : undefined

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className="group flex items-center gap-4 px-4 py-4 cursor-pointer hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors"
    >
      <div className="shrink-0 flex size-10 items-center justify-center rounded-md bg-neutral-100 text-neutral-600 dark:bg-white/5 dark:text-neutral-300">
        <ContainerRuntimeLogo container={container} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold text-neutral-900 dark:text-white">
            {container.service_name || container.container_name}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusTone}`}
          >
            <span
              className={`size-1.5 rounded-full ${errored ? 'bg-red-500' : running ? 'bg-emerald-500' : 'bg-neutral-400'} ${running ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            {statusText}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400">
          <code className="font-mono truncate max-w-[24rem]">
            {container.image_name}
          </code>
          <ContainerRuntimeBadge container={container} />
          {container.node_name && (
            <span className="inline-flex items-center gap-1">
              <ServerIcon className="size-3" aria-hidden="true" />
              {container.node_name}
            </span>
          )}
          {containerWorkload(container) === 'worker' && (
            <span
              className="inline-flex items-center gap-2"
              title={
                container.health_detail ?? t('containers.worker.healthTooltip')
              }
            >
              {t('containers.worker.label')}
              <Status
                tone={
                  container.health_state === 'healthy'
                    ? 'ok'
                    : container.health_state === 'unhealthy'
                      ? 'error'
                      : 'idle'
                }
                label={containerHealthStateLabel(container.health_state, t)}
              />
              <span>{t('containers.worker.atDeploy')}</span>
            </span>
          )}
          {container.container_port != null &&
            uptimeStart(container.status, container.created_at) && (
              <UptimeInline createdAt={container.created_at} />
            )}
          {running && metrics && (
            <>
              <ResourceStat
                icon={Cpu}
                className={cpuCharted ? 'lg:sr-only' : undefined}
                value={cpuUsage ?? ''}
              />
              <ResourceStat
                icon={HardDrive}
                className={memoryCharted ? 'lg:sr-only' : undefined}
                value={fmtBytes(metrics.memory_bytes)}
                limit={memoryLimit}
              />
            </>
          )}
        </div>
      </div>

      <ContainerMetricHistory
        projectId={project.id}
        environmentId={parseInt(environmentId)}
        containerId={container.container_id}
        metric={CPU_METRIC}
        label={t('containers.metric.cpu')}
        format={(v) => `${v.toFixed(1)}%`}
        currentValue={metrics?.cpu_percent}
        detail={cpuUsage}
        hideWithoutHistory
        enabled={running}
        className="hidden lg:flex"
      />
      <ContainerMetricHistory
        projectId={project.id}
        environmentId={parseInt(environmentId)}
        containerId={container.container_id}
        metric={MEMORY_METRIC}
        label={t('containers.metric.mem')}
        format={fmtBytes}
        currentValue={metrics?.memory_bytes}
        detail={memoryUsage}
        hideWithoutHistory
        enabled={running}
        className="hidden lg:flex"
      />

      <div
        className="flex items-center gap-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {publicUrls.map(({ port, url }) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={url}
            className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-neutral-950/10 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            {publicUrls.length > 1 && port
              ? t('containers.visitPort', { port })
              : t('containers.visit')}
          </a>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t('containers.actionsAria')}
              className="inline-flex size-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {running ? (
              <>
                <DropdownMenuItem onSelect={() => onAction?.('restart')}>
                  <RotateCw className="mr-2 size-4" aria-hidden="true" />
                  {t('containers.action.restart')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => onAction?.('stop')}
                  className="text-red-700 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                >
                  <Square className="mr-2 size-4" aria-hidden="true" />
                  {t('containers.action.stop')}
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onSelect={() => onAction?.('start')}>
                <Play className="mr-2 size-4" aria-hidden="true" />
                {t('containers.action.start')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <ChevronRight
          className="size-4 text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-300"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}

function UptimeInline({ createdAt }: { createdAt: string }) {
  const { t } = useI18n()
  // The label is derived from `createdAt` at render time; the interval only
  // forces a periodic re-render so the elapsed time stays fresh.
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])
  const duration = formatUptimeCompact(createdAt, t)
  if (!duration) return null
  return (
    <span className="tabular-nums">
      {t('containers.uptimeInline', { duration })}
    </span>
  )
}
