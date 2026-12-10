// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getServiceRuntimeOptions,
  getServiceStatsOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ContainerRuntimeInfo,
  ContainerStatsSample,
} from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n, type TranslateFn } from '@/i18n'
import { formatBytes, cn } from '@/lib/utils'
import { formatCpuUsage } from '@/lib/cpu-format'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Cpu, MemoryStick, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { EditResourceLimitsDialog } from './EditResourceLimitsDialog'

interface ServiceResourcesPanelProps {
  serviceId: number
  serviceName: string
}

const STATS_POLL_MS = 5_000
// Longer than the poll interval, so a reading stays "live" from one poll to
// the next on a working connection, and goes stale only after missed polls
// (the tab in the background, where polling stops). A request that fails,
// retries included, puts the query in error, which is not live either.
const STATS_FRESH_MS = 2 * STATS_POLL_MS + 2_000

/**
 * Compact runtime + live-stats panel for an external service.
 *
 * Per-member layout is a single horizontal row with inline CPU/memory meters
 * so a standalone service occupies one line and a 3-node cluster occupies
 * three. The OOM alert is the only thing that breaks vertical rhythm — it
 * earns the room because it's the smoking gun for silent crashes.
 */
export function ServiceResourcesPanel({
  serviceId,
  serviceName,
}: ServiceResourcesPanelProps) {
  const { t } = useI18n()
  const [dialogOpen, setDialogOpen] = useState(false)

  const runtimeQuery = useQuery({
    ...getServiceRuntimeOptions({ path: { id: serviceId } }),
    refetchInterval: 30_000,
    staleTime: 25_000,
  })

  const statsQuery = useQuery({
    ...getServiceStatsOptions({ path: { id: serviceId } }),
    refetchInterval: STATS_POLL_MS,
    refetchIntervalInBackground: false,
    staleTime: STATS_FRESH_MS,
  })

  const firstMember = runtimeQuery.data?.members?.[0]
  const currentLimits = firstMember?.resource_limits
  const isLive = statsQuery.isSuccess && !statsQuery.isStale

  return (
    <>
      <Card className="py-0">
        <CardContent className="px-4 py-2 sm:px-6">
          {runtimeQuery.isPending ? (
            <ResourcesSkeleton />
          ) : runtimeQuery.isError ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {t('serviceResources.loadError')}
              </AlertDescription>
            </Alert>
          ) : runtimeQuery.data?.members.length === 0 ? (
            <div className="flex items-center justify-between py-1">
              <p className="text-sm text-muted-foreground">
                {t('serviceResources.noContainers')}
              </p>
              <EditLimitsButton onClick={() => setDialogOpen(true)} />
            </div>
          ) : (
            <ul role="list" className="-mx-2 divide-y divide-border/60">
              {runtimeQuery.data?.members.map((member, idx) => {
                const stats = statsQuery.data?.members.find(
                  (m) => m.container_name === member.container_name
                )
                return (
                  <MemberRow
                    key={member.container_name}
                    member={member}
                    stats={stats}
                    isLive={isLive && idx === 0}
                    statsFresh={isLive}
                    onEditLimits={
                      idx === 0 ? () => setDialogOpen(true) : undefined
                    }
                  />
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <EditResourceLimitsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        serviceId={serviceId}
        serviceName={serviceName}
        currentLimits={currentLimits}
      />
    </>
  )
}

function getMemberRoleLabel(role: string, t: TranslateFn): string {
  switch (role) {
    case 'primary':
      return t('serviceResources.role.primary')
    case 'replica':
      return t('serviceResources.role.replica')
    case 'secondary':
      return t('serviceResources.role.secondary')
    case 'monitor':
      return t('serviceResources.role.monitor')
    case 'standalone':
      return t('serviceResources.role.standalone')
    case 'arbiter':
      return t('serviceResources.role.arbiter')
    case 'sentinel':
      return t('serviceResources.role.sentinel')
    default:
      return role
  }
}

function getContainerStatusLabel(status: string, t: TranslateFn): string {
  switch (status) {
    case 'running':
      return t('serviceResources.status.running')
    case 'exited':
      return t('serviceResources.status.exited')
    case 'dead':
      return t('serviceResources.status.dead')
    case 'restarting':
      return t('serviceResources.status.restarting')
    case 'paused':
      return t('serviceResources.status.paused')
    case 'created':
      return t('serviceResources.status.created')
    case 'removing':
      return t('serviceResources.status.removing')
    default:
      return status
  }
}

// ---------------------------------------------------------------------------
// Member row: identity left, inline meters right, edit-limits trailing on
// the first row. Live pulse rides on the first row's status dot to avoid a
// separate header. OOM alert is full-width because the operator must see it.
// ---------------------------------------------------------------------------
function MemberRow({
  member,
  stats,
  isLive,
  statsFresh,
  onEditLimits,
}: {
  member: ContainerRuntimeInfo
  stats: ContainerStatsSample | undefined
  isLive: boolean
  /** The stats query succeeded and is not stale: readings are current. */
  statsFresh: boolean
  onEditLimits?: () => void
}) {
  const { t, tPlural } = useI18n()
  const restartCount = member.restart_count ?? 0
  const oomKilled = member.oom_killed === true
  const status = member.status ?? null
  const showRestartWarning = restartCount > 0

  return (
    <li className="@container space-y-2 px-2 py-2.5">
      <div className="relative flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:gap-4">
        {/* Identity: name • role • status • limits hint */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 pr-8 @3xl:pr-0">
          <span className="truncate text-sm font-medium">
            {member.container_name}
          </span>
          <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
            {getMemberRoleLabel(member.role, t)}
          </Badge>
          <StatusDot
            status={status}
            live={isLive}
            unknown={Boolean(member.unavailable_reason)}
          />
          <LimitsInline limits={member.resource_limits} />
        </div>

        {/* Live meters — beside the identity when the panel has room for both,
            below it otherwise. */}
        <div className="grid flex-1 grid-cols-2 gap-3 sm:gap-6 @3xl:max-w-[420px] @3xl:flex-none @3xl:shrink-0 @3xl:basis-[420px]">
          <CpuMeter
            sample={stats}
            limits={member.resource_limits}
            fresh={statsFresh}
          />
          <MemoryMeter sample={stats} limits={member.resource_limits} />
        </div>

        {/* Stays on the identity line when the meters drop below it. */}
        {onEditLimits && (
          <div className="absolute top-0 right-0 @3xl:static">
            <EditLimitsButton onClick={onEditLimits} />
          </div>
        )}
      </div>

      <UnavailableNote
        runtimeReason={member.unavailable_reason}
        statsReason={stats?.unavailable_reason}
      />

      {/* Started + restart counter — third-tier metadata, only shown when
          there's a signal worth surfacing (started_at or non-zero restarts). */}
      {(member.started_at || showRestartWarning) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {member.started_at ? (
            <span>
              {t('serviceResources.startedPrefix')}{' '}
              <TimeAgo date={member.started_at} />
            </span>
          ) : null}
          {showRestartWarning && (
            <span className="font-medium text-amber-700 dark:text-amber-400">
              {tPlural(
                restartCount,
                'serviceResources.restarts.one',
                'serviceResources.restarts.other'
              )}
            </span>
          )}
        </div>
      )}

      {oomKilled ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t('serviceResources.oom.title')}</AlertTitle>
          <AlertDescription>
            {t('serviceResources.oom.bodyPrefix')}
            {member.exit_code != null
              ? t('serviceResources.oom.exitCode', { code: member.exit_code })
              : ''}
            {member.finished_at ? (
              <>
                {' '}
                <TimeAgo date={member.finished_at} />
              </>
            ) : null}
            {t('serviceResources.oom.bodySuffix')}
          </AlertDescription>
        </Alert>
      ) : null}
    </li>
  )
}

/**
 * Why the runtime state or the usage meters are empty, when the server could
 * not read them: the container runs on a worker whose agent is unreachable or
 * too old, or this server has no Docker daemon. Without it, an empty row
 * reads as "container missing", which is wrong.
 */
export function UnavailableNote({
  runtimeReason,
  statsReason,
}: {
  runtimeReason?: string | null
  statsReason?: string | null
}) {
  const { t } = useI18n()
  const reasons = [runtimeReason, statsReason].filter(
    (reason, index, all): reason is string =>
      Boolean(reason) && all.indexOf(reason) === index
  )
  if (reasons.length === 0) return null
  return (
    <Alert>
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>
        {runtimeReason
          ? t('serviceResources.unavailable.stateTitle')
          : t('serviceResources.unavailable.usageTitle')}
      </AlertTitle>
      <AlertDescription>
        {reasons.map((reason) => (
          <p key={reason} className="text-xs">
            {reason}
          </p>
        ))}
      </AlertDescription>
    </Alert>
  )
}

// Tiny status pill — saves the horizontal space a full Badge eats. When
// `live` is set on a running container the dot pulses, replacing the
// separate "live" indicator the old card header used to show.
function StatusDot({
  status,
  live = false,
  unknown = false,
}: {
  status: string | null
  live?: boolean
  /** The state could not be read, so an empty status is not "missing". */
  unknown?: boolean
}) {
  const { t } = useI18n()
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full bg-muted-foreground/40" />
        {unknown
          ? t('serviceResources.status.unknown')
          : t('serviceResources.status.missing')}
      </span>
    )
  }
  const tone =
    status === 'running'
      ? 'bg-emerald-500'
      : status === 'exited' || status === 'dead'
        ? 'bg-red-500'
        : 'bg-amber-500'
  return (
    <span className="inline-flex items-center gap-1 text-xs capitalize text-muted-foreground">
      <span className="relative inline-flex size-1.5">
        {live && status === 'running' && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/70" />
        )}
        <span className={cn('relative size-1.5 rounded-full', tone)} />
      </span>
      {getContainerStatusLabel(status, t)}
    </span>
  )
}

// Compact icon-only "Edit limits" trigger — title attribute carries the
// label since the panel header that used to spell it out is gone.
function EditLimitsButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n()
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      title={t('serviceResources.editLimits')}
      aria-label={t('serviceResources.editLimits')}
      className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
    >
      <Settings2 className="size-3.5" />
    </Button>
  )
}

// ---------------------------------------------------------------------------
// CPU meter: inline value + thin bar. Value reads as cores used (and "/ cap"
// when a CPU cap is configured) so a 2-core-pinned container says "2.00 / 2
// cores" rather than the raw "200%" Docker reports — the same reading as the
// Monitoring card's CPU tile, which averages over a longer window. The bar
// fills against the cap when set, otherwise against host cores.
// ---------------------------------------------------------------------------
function CpuMeter({
  sample,
  limits,
  fresh,
}: {
  sample: ContainerStatsSample | undefined
  limits: ContainerRuntimeInfo['resource_limits']
  /** Whether the stats query is current; "live" is shown only then. */
  fresh: boolean
}) {
  const { t } = useI18n()
  const hostCpuPercent = sample?.cpu_percent ?? null
  const onlineCpus = sample?.online_cpus ?? null
  const capCores =
    limits?.nano_cpus != null && limits.nano_cpus > 0
      ? limits.nano_cpus / 1_000_000_000
      : null

  // Bar fills against the cap when set; otherwise against host cores so
  // pinning a single core on an 8-core host doesn't look like 100% load.
  let barValue = 0
  if (hostCpuPercent != null) {
    const denomCores = capCores ?? onlineCpus
    if (denomCores != null && denomCores > 0) {
      const pctOfDenom = (hostCpuPercent / 100 / denomCores) * 100
      barValue = Math.min(100, Math.max(0, pctOfDenom))
    } else {
      barValue = Math.min(100, Math.max(0, hostCpuPercent))
    }
  }

  return (
    <Meter
      icon={<Cpu className="size-3.5" />}
      label={t('serviceResources.meter.cpu')}
      // "live" only for a current reading: not for a missing sample, nor for
      // the last value kept while the stats request fails or the tab is in
      // the background.
      hint={
        fresh && hostCpuPercent != null
          ? t('serviceResources.meter.live')
          : undefined
      }
      title={t('serviceResources.meter.cpuTitle')}
      value={
        hostCpuPercent != null
          ? formatCpuUsage(hostCpuPercent, capCores, t)
          : '—'
      }
      barPercent={barValue}
      tone={barValue >= 90 ? 'danger' : barValue >= 70 ? 'warn' : 'normal'}
    />
  )
}

function MemoryMeter({
  sample,
  limits,
}: {
  sample: ContainerStatsSample | undefined
  limits: ContainerRuntimeInfo['resource_limits']
}) {
  const { t } = useI18n()
  const usage = sample?.memory_usage_bytes ?? null
  const limit = sample?.memory_limit_bytes ?? null
  const percent = sample?.memory_percent ?? null
  const hasUserLimit = (limits?.memory_mb ?? null) != null

  const barValue = percent != null ? Math.min(100, Math.max(0, percent)) : 0
  const tone = !hasUserLimit
    ? 'normal'
    : barValue >= 90
      ? 'danger'
      : barValue >= 70
        ? 'warn'
        : 'normal'

  return (
    <Meter
      icon={<MemoryStick className="size-3.5" />}
      label={t('serviceResources.meter.memory')}
      value={
        usage != null
          ? hasUserLimit && limit != null
            ? `${formatBytes(usage)} / ${formatBytes(limit)}`
            : formatBytes(usage)
          : '—'
      }
      barPercent={barValue}
      tone={tone}
      hint={
        !hasUserLimit && limit != null
          ? t('serviceResources.meter.unlimited')
          : undefined
      }
    />
  )
}

// Shared inline meter primitive — small icon + label on top, value on right,
// thin bar below. Tone shifts the bar color past 70% / 90%.
function Meter({
  icon,
  label,
  value,
  barPercent,
  tone = 'normal',
  hint,
  title,
}: {
  icon: React.ReactNode
  label: string
  value: string
  barPercent: number
  tone?: 'normal' | 'warn' | 'danger'
  hint?: string
  title?: string
}) {
  const barClass =
    tone === 'danger'
      ? 'bg-red-500'
      : tone === 'warn'
        ? 'bg-amber-500'
        : 'bg-foreground/70'
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <div
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground"
          title={title}
        >
          <span className="text-muted-foreground">{icon}</span>
          {label}
          {hint && (
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {hint}
            </span>
          )}
        </div>
        <span className="truncate text-xs font-medium tabular-nums">
          {value}
        </span>
      </div>
      <div
        className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(barPercent)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn('h-full w-(--meter) transition-all', barClass)}
          style={{ '--meter': `${barPercent}%` } as React.CSSProperties}
        />
      </div>
    </div>
  )
}

// Inline applied-limits chip — three small pills max (mem / cpu / swap).
function LimitsInline({
  limits,
}: {
  limits: ContainerRuntimeInfo['resource_limits']
}) {
  const { t } = useI18n()
  const memory = limits?.memory_mb ?? null
  const swap = limits?.memory_swap_mb ?? null
  const nano = limits?.nano_cpus ?? null
  const shm = limits?.shm_size_mb ?? null
  const cpuCores = nano != null ? nano / 1_000_000_000 : null

  if (memory == null && nano == null && shm == null) {
    return (
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {t('serviceResources.limits.unlimited')}
      </span>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
      {cpuCores != null && (
        <span>
          <span className="text-foreground/80">
            {cpuCores.toFixed(cpuCores % 1 === 0 ? 0 : 2)}
          </span>{' '}
          {t('serviceResources.limits.cpuUnit')}
        </span>
      )}
      {memory != null && (
        <span>
          <span className="text-foreground/80">{memory}</span> MiB
          {swap != null && swap > memory
            ? t('serviceResources.limits.swapExtra', { amount: swap - memory })
            : ''}
        </span>
      )}
      {shm != null && (
        <span>
          <span className="text-foreground/80">{shm}</span>{' '}
          {t('serviceResources.limits.shmUnit')}
        </span>
      )}
    </span>
  )
}

// Skeleton matches the new compact row layout.
function ResourcesSkeleton() {
  return (
    <div className="space-y-3 py-2">
      <div className="flex items-center gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-16" />
        <div className="ml-auto flex gap-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-6">
        <Skeleton className="h-1 w-full" />
        <Skeleton className="h-1 w-full" />
      </div>
    </div>
  )
}
