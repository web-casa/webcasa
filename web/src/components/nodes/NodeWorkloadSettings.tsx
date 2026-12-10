// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Gauge, Loader2, Network } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { SettingsSection } from '@/components/ui/settings-section'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  networkPolicyKeys,
  isNodeNetworkPolicyMode,
  normalizeNodeNetworkPolicyMode,
  listNodeNetworkPolicyModes,
  networkPolicyModeUnavailableReason,
  nodeNetworkPolicyMode,
  setNodeNetworkPolicyMode,
  type NodeNetworkPolicyMode,
  type NodeNetworkPolicyModeList,
} from '@/lib/network-policy'
import {
  CONTROL_PLANE_NODE_ID,
  MAX_RESERVED_CPU_MILLIS,
  MAX_RESERVED_MEMORY_MB,
  SYSTEM_RESERVED_DEFAULTS,
  getNodeResources,
  nodeResourcesQueryKey,
  parseSystemReserved,
  setNodeResources,
  type NodeResourcePolicy,
  type NodeResources,
  type NodeResourcesUpdate,
  type SystemReserved,
} from '@/lib/node-workload'
import { isForbiddenRead } from '@/lib/read-failure'
import { cn } from '@/lib/utils'

interface ModeCard<T extends string> {
  value: T
  title: string
  description: string
}

function formatLocalizedSystemReserved(
  reserved: SystemReserved,
  t: TranslateFn
): string {
  const cpu =
    reserved.cpu_millis % 1000 === 0
      ? `${reserved.cpu_millis / 1000} vCPU`
      : `${reserved.cpu_millis}m CPU`
  const memory =
    reserved.memory_mb >= 1024 && reserved.memory_mb % 512 === 0
      ? `${reserved.memory_mb / 1024} GB`
      : `${reserved.memory_mb} MB`
  return t('nodesWorkloads.workloadSettings.reserve.summaryUnit', {
    cpu,
    memory,
  })
}

function localizedSystemReservedDefaultsText(
  nodeId: number,
  t: TranslateFn
): string {
  if (nodeId === CONTROL_PLANE_NODE_ID) {
    return t('nodesWorkloads.workloadSettings.reserve.defaultsControlPlane', {
      localDb: formatLocalizedSystemReserved(
        SYSTEM_RESERVED_DEFAULTS.controlPlaneLocalDatabase,
        t
      ),
      externalDb: formatLocalizedSystemReserved(
        SYSTEM_RESERVED_DEFAULTS.controlPlaneExternalDatabase,
        t
      ),
    })
  }
  return t('nodesWorkloads.workloadSettings.reserve.defaultsWorker', {
    worker: formatLocalizedSystemReserved(SYSTEM_RESERVED_DEFAULTS.worker, t),
  })
}

function localizedReserveError(
  cpuMillis: string,
  memoryMb: string,
  t: TranslateFn
): string {
  const cpu = Number(cpuMillis.trim())
  const memory = Number(memoryMb.trim())
  if (cpuMillis.trim() === '' || !Number.isInteger(cpu) || cpu < 0) {
    return t('nodesWorkloads.workloadSettings.reserve.error.cpuInvalid')
  }
  if (memoryMb.trim() === '' || !Number.isInteger(memory) || memory < 0) {
    return t('nodesWorkloads.workloadSettings.reserve.error.memoryInvalid')
  }
  if (cpu > MAX_RESERVED_CPU_MILLIS) {
    return t('nodesWorkloads.workloadSettings.reserve.error.cpuMax', {
      cpu,
      max: MAX_RESERVED_CPU_MILLIS,
    })
  }
  return t('nodesWorkloads.workloadSettings.reserve.error.memoryMax', {
    memory,
    max: MAX_RESERVED_MEMORY_MB,
  })
}

function localizedResourcePolicySummary(
  resources: NodeResources,
  t: TranslateFn
): string {
  const reserve = formatLocalizedSystemReserved(resources.system_reserved, t)
  return resources.resource_policy === 'enforced'
    ? t('nodesWorkloads.workloadSettings.resources.summaryEnforced', {
        reserve,
      })
    : t('nodesWorkloads.workloadSettings.resources.summaryBestEffort', {
        reserve,
      })
}

function localizedNetworkPolicyModeLabel(mode: string, t: TranslateFn): string {
  const normalized = normalizeNodeNetworkPolicyMode(mode)
  switch (normalized) {
    case 'off':
      return t('nodesWorkloads.workloadSettings.network.mode.offTitle')
    case 'shadow':
      return t('nodesWorkloads.workloadSettings.network.mode.shadowTitle')
    case 'enforce':
      return t('nodesWorkloads.workloadSettings.network.mode.enforceTitle')
    default:
      return normalized
  }
}

function ModeCards<T extends string>({
  modes,
  current,
  disabled,
  onSelect,
  label,
  unavailable,
}: {
  modes: ModeCard<T>[]
  current: T | string
  disabled: boolean
  onSelect: (value: T) => void
  label: string
  /** Modes this node cannot run; shown, but not selectable. */
  unavailable?: (value: T) => boolean
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'grid grid-cols-1 gap-3',
        modes.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
      )}
    >
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          disabled={disabled || (unavailable?.(mode.value) ?? false)}
          aria-pressed={current === mode.value}
          onClick={() => {
            if (current !== mode.value) onSelect(mode.value)
          }}
          className={cn(
            'rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-60',
            current === mode.value && 'border-primary bg-primary/5'
          )}
        >
          <div className="font-medium">{mode.title}</div>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode.description}
          </p>
        </button>
      ))}
    </div>
  )
}

function ReadOnlyNote() {
  const { t } = useI18n()
  return (
    <p className="text-sm text-muted-foreground">
      {t('nodesWorkloads.workloadSettings.readOnlyNote')}
    </p>
  )
}

function SectionSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  )
}

// ── Resource policy and system reserve ──────────────────────────────────────

function ReserveForm({
  nodeId,
  resources,
  canEdit,
  saving,
  onSave,
}: {
  nodeId: number
  resources: NodeResources
  canEdit: boolean
  saving: boolean
  onSave: (update: NodeResourcesUpdate) => void
}) {
  const { t } = useI18n()
  const [cpu, setCpu] = useState(String(resources.system_reserved.cpu_millis))
  const [memory, setMemory] = useState(
    String(resources.system_reserved.memory_mb)
  )
  const parsed = parseSystemReserved(cpu, memory)
  const changed =
    parsed.ok &&
    (parsed.value.cpu_millis !== resources.system_reserved.cpu_millis ||
      parsed.value.memory_mb !== resources.system_reserved.memory_mb)
  const cpuId = `reserved-cpu-${nodeId}`
  const memoryId = `reserved-memory-${nodeId}`

  return (
    <form
      className="space-y-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (parsed.ok && changed) onSave({ system_reserved: parsed.value })
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {t('nodesWorkloads.workloadSettings.reserve.title')}
        </span>
        <Badge
          variant={
            resources.system_reserved_is_default
              ? 'neutral-subtle'
              : 'warning-subtle'
          }
        >
          {resources.system_reserved_is_default
            ? t('nodesWorkloads.workloadSettings.reserve.defaultBadge')
            : t('nodesWorkloads.workloadSettings.reserve.customBadge')}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {localizedSystemReservedDefaultsText(nodeId, t)}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={cpuId}>
            {t('nodesWorkloads.workloadSettings.reserve.cpuLabel')}
          </Label>
          <Input
            id={cpuId}
            inputMode="numeric"
            value={cpu}
            disabled={!canEdit || saving}
            onChange={(event) => setCpu(event.target.value)}
            aria-invalid={!parsed.ok}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={memoryId}>
            {t('nodesWorkloads.workloadSettings.reserve.memoryLabel')}
          </Label>
          <Input
            id={memoryId}
            inputMode="numeric"
            value={memory}
            disabled={!canEdit || saving}
            onChange={(event) => setMemory(event.target.value)}
            aria-invalid={!parsed.ok}
          />
        </div>
      </div>
      {parsed.ok ? null : (
        <p className="text-sm text-destructive" role="alert">
          {localizedReserveError(cpu, memory, t)}
        </p>
      )}
      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!changed || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {t('nodesWorkloads.workloadSettings.reserve.saveButton')}
          </Button>
        </div>
      ) : null}
    </form>
  )
}

function NodeResourcesSection({
  nodeId,
  canEdit,
}: {
  nodeId: number
  canEdit: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const queryKey = nodeResourcesQueryKey(nodeId)
  const resourcePolicies: ModeCard<NodeResourcePolicy>[] = [
    {
      value: 'best_effort',
      title: t(
        'nodesWorkloads.workloadSettings.resources.policy.bestEffortTitle'
      ),
      description: t(
        'nodesWorkloads.workloadSettings.resources.policy.bestEffortDescription'
      ),
    },
    {
      value: 'enforced',
      title: t(
        'nodesWorkloads.workloadSettings.resources.policy.enforcedTitle'
      ),
      description: t(
        'nodesWorkloads.workloadSettings.resources.policy.enforcedDescription'
      ),
    },
  ]
  const query = useQuery({
    queryKey,
    queryFn: () => getNodeResources(nodeId),
    meta: {
      errorTitle: t('nodesWorkloads.workloadSettings.resources.loadErrorTitle'),
    },
  })
  const update = useMutation({
    mutationFn: (change: NodeResourcesUpdate) =>
      setNodeResources(nodeId, change),
    meta: {
      errorTitle: t(
        'nodesWorkloads.workloadSettings.resources.updateErrorTitle'
      ),
    },
    onSuccess: (resources) => {
      queryClient.setQueryData(queryKey, resources)
      toast.success(t('nodesWorkloads.workloadSettings.resources.updatedToast'))
    },
    onError: (error) => {
      toast.error(
        t('nodesWorkloads.workloadSettings.resources.updateErrorTitle'),
        {
          description: problemDetail(
            error,
            t('nodesWorkloads.workloadSettings.serverRefusedFallback')
          ),
        }
      )
    },
  })

  return (
    <SettingsSection
      title={t('nodesWorkloads.workloadSettings.resources.title')}
      description={t('nodesWorkloads.workloadSettings.resources.description')}
      icon={Gauge}
      defaultOpen
    >
      {query.isPending ? (
        <SectionSkeleton />
      ) : query.isError ? (
        <ReadFailure
          resource={t('nodesWorkloads.workloadSettings.resources.title')}
          error={query.error}
          embedded
          onRetry={
            isForbiddenRead(query.error)
              ? undefined
              : () => void query.refetch()
          }
          retrying={query.isFetching}
        />
      ) : (
        <div className="space-y-4">
          <ModeCards
            label={t(
              'nodesWorkloads.workloadSettings.resources.policyGroupLabel'
            )}
            modes={resourcePolicies}
            current={query.data.resource_policy}
            disabled={!canEdit || update.isPending}
            onSelect={(policy) => update.mutate({ resource_policy: policy })}
          />
          <p className="text-sm text-muted-foreground" role="status">
            {localizedResourcePolicySummary(query.data, t)}
          </p>
          <ReserveForm
            key={`${query.data.system_reserved.cpu_millis}-${query.data.system_reserved.memory_mb}`}
            nodeId={nodeId}
            resources={query.data}
            canEdit={canEdit}
            saving={update.isPending}
            onSave={(change) => update.mutate(change)}
          />
          {canEdit ? null : <ReadOnlyNote />}
        </div>
      )}
    </SettingsSection>
  )
}

// ── Network policy mode ─────────────────────────────────────────────────────

function NetworkPolicyModeSection({
  nodeId,
  nodeName,
  canEdit,
}: {
  nodeId: number
  nodeName: string
  canEdit: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [confirmEnforce, setConfirmEnforce] = useState(false)
  const networkModes: ModeCard<NodeNetworkPolicyMode>[] = [
    {
      value: 'off',
      title: t('nodesWorkloads.workloadSettings.network.mode.offTitle'),
      description: t(
        'nodesWorkloads.workloadSettings.network.mode.offDescription'
      ),
    },
    {
      value: 'shadow',
      title: t('nodesWorkloads.workloadSettings.network.mode.shadowTitle'),
      description: t(
        'nodesWorkloads.workloadSettings.network.mode.shadowDescription'
      ),
    },
    {
      value: 'enforce',
      title: t('nodesWorkloads.workloadSettings.network.mode.enforceTitle'),
      description: t(
        'nodesWorkloads.workloadSettings.network.mode.enforceDescription'
      ),
    },
  ]
  const query = useQuery({
    queryKey: networkPolicyKeys.nodes,
    queryFn: listNodeNetworkPolicyModes,
    meta: {
      errorTitle: t('nodesWorkloads.workloadSettings.network.loadErrorTitle'),
    },
  })
  const update = useMutation({
    mutationFn: (mode: NodeNetworkPolicyMode) =>
      setNodeNetworkPolicyMode(nodeId, mode),
    meta: {
      errorTitle: t('nodesWorkloads.workloadSettings.network.updateErrorTitle'),
    },
    onSuccess: (entry) => {
      queryClient.setQueryData<NodeNetworkPolicyModeList>(
        networkPolicyKeys.nodes,
        (previous) =>
          previous
            ? {
                nodes: previous.nodes.map((node) =>
                  node.node_id === entry.node_id ? entry : node
                ),
              }
            : previous
      )
      void queryClient.invalidateQueries({ queryKey: networkPolicyKeys.all })
      toast.success(
        t('nodesWorkloads.workloadSettings.network.updatedToast', {
          mode: localizedNetworkPolicyModeLabel(entry.mode, t),
        })
      )
    },
    onError: (error) => {
      toast.error(
        t('nodesWorkloads.workloadSettings.network.updateErrorTitle'),
        {
          description: problemDetail(
            error,
            t('nodesWorkloads.workloadSettings.serverRefusedFallback')
          ),
        }
      )
    },
  })
  const entry = nodeNetworkPolicyMode(query.data, nodeId)

  return (
    <SettingsSection
      title={t('nodesWorkloads.workloadSettings.network.title')}
      description={t('nodesWorkloads.workloadSettings.network.description')}
      icon={Network}
      defaultOpen
    >
      {query.isPending ? (
        <SectionSkeleton />
      ) : query.isError ? (
        <ReadFailure
          resource={t('nodesWorkloads.workloadSettings.network.modeGroupLabel')}
          error={query.error}
          embedded
          onRetry={
            isForbiddenRead(query.error)
              ? undefined
              : () => void query.refetch()
          }
          retrying={query.isFetching}
        />
      ) : entry ? (
        <div className="space-y-4">
          <ModeCards
            label={t('nodesWorkloads.workloadSettings.network.modeGroupLabel')}
            modes={networkModes}
            current={normalizeNodeNetworkPolicyMode(entry.mode)}
            disabled={!canEdit || update.isPending}
            unavailable={(mode) =>
              networkPolicyModeUnavailableReason(entry, mode) !== null
            }
            onSelect={(mode) => {
              if (mode === 'enforce') setConfirmEnforce(true)
              else update.mutate(mode)
            }}
          />
          {entry.supports_enforcement ? null : (
            <p className="text-sm text-muted-foreground">
              {t('nodesWorkloads.workloadSettings.network.unavailablePrefix')}{' '}
              {entry.enforcement_unavailable_reason ??
                t(
                  'nodesWorkloads.workloadSettings.network.unavailableFallback'
                )}
              {normalizeNodeNetworkPolicyMode(entry.mode) === 'off'
                ? null
                : ` ${t(
                    'nodesWorkloads.workloadSettings.network.storedModeNotApplied',
                    { mode: entry.mode }
                  )}`}
            </p>
          )}
          {isNodeNetworkPolicyMode(entry.mode) ? null : (
            <p className="text-sm text-warning-strong">
              {t('nodesWorkloads.workloadSettings.network.unknownMode', {
                mode: entry.mode,
              })}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {t('nodesWorkloads.workloadSettings.network.rulesManagedBefore')}{' '}
            <Link
              to="/settings/network-policy"
              className="underline underline-offset-2"
            >
              {t('nodesWorkloads.workloadSettings.network.rulesManagedLink')}
            </Link>
            {t('nodesWorkloads.workloadSettings.network.rulesManagedAfter')}
          </p>
          {canEdit ? null : <ReadOnlyNote />}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('nodesWorkloads.workloadSettings.network.notInList')}
        </p>
      )}
      <ConfirmDialog
        open={confirmEnforce}
        onOpenChange={setConfirmEnforce}
        title={t(
          'nodesWorkloads.workloadSettings.network.confirmEnforceTitle',
          { nodeName }
        )}
        description={t(
          'nodesWorkloads.workloadSettings.network.confirmEnforceDescription',
          { nodeName }
        )}
        confirmLabel={t(
          'nodesWorkloads.workloadSettings.network.mode.enforceTitle'
        )}
        destructive={false}
        onConfirm={() => {
          setConfirmEnforce(false)
          update.mutate('enforce')
        }}
      />
    </SettingsSection>
  )
}

// ── Composite ───────────────────────────────────────────────────────────────

/**
 * How much of this node the scheduler may fill (ADR-055). Shown open: it is
 * the subject of the node's Scheduling page.
 */
export function NodeSchedulingResources({ nodeId }: { nodeId: number }) {
  const canEdit = useIsInstanceAdmin()
  return <NodeResourcesSection nodeId={nodeId} canEdit={canEdit} />
}

/** Whether this node applies network policy (ADR-055), on its Networking page. */
export function NodeNetworkPolicySettings({
  nodeId,
  nodeName,
}: {
  nodeId: number
  nodeName: string
}) {
  const canEdit = useIsInstanceAdmin()
  return (
    <NetworkPolicyModeSection
      nodeId={nodeId}
      nodeName={nodeName}
      canEdit={canEdit}
    />
  )
}
