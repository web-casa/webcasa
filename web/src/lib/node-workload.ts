// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  adminGetNodeResources,
  adminSetNodeResources,
  nodeStateStatus,
} from '@/api/client'
import type {
  NodeResourcePolicy,
  NodeResourcesResponse,
  NodeStateStatusResponse,
  SetNodeResourcesRequest,
  SystemReserved,
} from '@/api/client'
import {
  formatLocalizedNumber,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Node `0` is the control plane in every per-node workload route. */
export const CONTROL_PLANE_NODE_ID = 0

// ── Resource policy and system reserve (ADR-055 §5) ────────────────────────

/** Whether the scheduler counts reservations against a node's capacity. */
export type { NodeResourcePolicy }

/** What Temps keeps for itself on a node. */
export type { SystemReserved }

/** A node's resource policy and system reserve. Node `0` is the control plane. */
export type NodeResources = NodeResourcesResponse

/** At least one field must be set. */
export type NodeResourcesUpdate = SetNodeResourcesRequest

/** Upper bounds the server validates against (`MAX_RESERVED_*`). */
export const MAX_RESERVED_CPU_MILLIS = 256_000
export const MAX_RESERVED_MEMORY_MB = 4 * 1024 * 1024

/** The ADR-055 §5 defaults, mirrored from `SystemReserved::*`. */
export const SYSTEM_RESERVED_DEFAULTS = {
  worker: { cpu_millis: 250, memory_mb: 256 },
  controlPlaneLocalDatabase: { cpu_millis: 500, memory_mb: 1536 },
  controlPlaneExternalDatabase: { cpu_millis: 250, memory_mb: 512 },
} as const satisfies Record<string, SystemReserved>

export function nodeResourcesQueryKey(nodeId: number) {
  return ['node-resources', nodeId] as const
}

export async function getNodeResources(nodeId: number): Promise<NodeResources> {
  const { data } = await adminGetNodeResources({
    path: { node_id: nodeId },
    throwOnError: true,
  })
  return data
}

export async function setNodeResources(
  nodeId: number,
  update: NodeResourcesUpdate
): Promise<NodeResources> {
  const { data } = await adminSetNodeResources({
    path: { node_id: nodeId },
    body: update,
    throwOnError: true,
  })
  return data
}

/** `500m` / `1.5 GB` style text for a reserve. */
export function formatSystemReserved(reserved: SystemReserved): string {
  const cpu =
    reserved.cpu_millis % 1000 === 0
      ? `${reserved.cpu_millis / 1000} vCPU`
      : `${reserved.cpu_millis}m CPU`
  const memory =
    reserved.memory_mb >= 1024 && reserved.memory_mb % 512 === 0
      ? `${reserved.memory_mb / 1024} GB`
      : `${reserved.memory_mb} MB`
  return `${cpu}, ${memory} memory`
}

/** The default reserve sentence shown next to the inputs for a node. */
export function systemReservedDefaultsText(nodeId: number): string {
  if (nodeId === CONTROL_PLANE_NODE_ID) {
    return `Default: ${formatSystemReserved(SYSTEM_RESERVED_DEFAULTS.controlPlaneLocalDatabase)} with the database on this host, or ${formatSystemReserved(SYSTEM_RESERVED_DEFAULTS.controlPlaneExternalDatabase)} with an external database.`
  }
  return `Default for a worker: ${formatSystemReserved(SYSTEM_RESERVED_DEFAULTS.worker)} (agent, resolver and egress proxy).`
}

/**
 * Parse the two reserve inputs. Returns the reserve, or the sentence that
 * explains why it cannot be saved (mirroring the server's validation).
 */
export function parseSystemReserved(
  cpuMillis: string,
  memoryMb: string
): { ok: true; value: SystemReserved } | { ok: false; error: string } {
  const cpu = Number(cpuMillis.trim())
  const memory = Number(memoryMb.trim())
  if (cpuMillis.trim() === '' || !Number.isInteger(cpu) || cpu < 0) {
    return {
      ok: false,
      error: 'Reserved CPU must be a whole number of millicores (0 or more).',
    }
  }
  if (memoryMb.trim() === '' || !Number.isInteger(memory) || memory < 0) {
    return {
      ok: false,
      error: 'Reserved memory must be a whole number of MB (0 or more).',
    }
  }
  if (cpu > MAX_RESERVED_CPU_MILLIS) {
    return {
      ok: false,
      error: `Reserved CPU ${cpu}m exceeds the maximum of ${MAX_RESERVED_CPU_MILLIS}m.`,
    }
  }
  if (memory > MAX_RESERVED_MEMORY_MB) {
    return {
      ok: false,
      error: `Reserved memory ${memory} MB exceeds the maximum of ${MAX_RESERVED_MEMORY_MB} MB.`,
    }
  }
  return { ok: true, value: { cpu_millis: cpu, memory_mb: memory } }
}

export function resourcePolicySummary(resources: NodeResources): string {
  const reserve = formatSystemReserved(resources.system_reserved)
  return resources.resource_policy === 'enforced'
    ? `A placement that does not fit this node's capacity minus ${reserve} is refused.`
    : `Workloads are placed by observed load (up to 90%) over the capacity left after ${reserve}; reservations are not checked.`
}

// ── Node state stream (ADR-055 §7) ─────────────────────────────────────────

/**
 * Whether the node state stream runs in this process (`reason` says why
 * not), and how far its visibility watermark lags behind.
 */
export type NodeStateStatus = NodeStateStatusResponse

export const nodeStateStatusQueryKey = ['node-state-status'] as const

export async function getNodeStateStatus(): Promise<NodeStateStatus> {
  const { data } = await nodeStateStatus({ throwOnError: true })
  return data
}

/** A watermark lag above this is worth a warning: an old transaction holds it. */
export const NODE_STATE_LAG_WARNING_MS = 5_000

export type NodeStateTone = 'ok' | 'warning' | 'off'

/** Localized one-glance verdict for the stream's status line. */
export function formatNodeStateStreamSummary(
  status: NodeStateStatus,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): {
  tone: NodeStateTone
  label: string
  detail: string
} {
  if (!status.configured) {
    return {
      tone: 'off',
      label: t('nodesLifecycle.stateStream.notRunning'),
      detail: status.reason ?? t('nodesLifecycle.stateStream.notRunningDetail'),
    }
  }
  const lag = formatNodeStateLag(status.watermark_lag_ms, t, locale)
  if (status.watermark_lag_ms >= NODE_STATE_LAG_WARNING_MS) {
    return {
      tone: 'warning',
      label: t('nodesLifecycle.stateStream.lagging', { lag }),
      detail: t('nodesLifecycle.stateStream.laggingDetail', { lag }),
    }
  }
  // Reads are counted per process, so none means no node has asked yet: the
  // stream is up, but calling that "Streaming" would claim traffic it hasn't had.
  if (status.reads === 0) {
    return {
      tone: 'ok',
      label: t('nodesLifecycle.stateStream.ready'),
      detail: t('nodesLifecycle.stateStream.readyDetail'),
    }
  }
  return {
    tone: 'ok',
    label: t('nodesLifecycle.stateStream.streaming'),
    detail: t('nodesLifecycle.stateStream.streamingDetail'),
  }
}

/** One-glance verdict for the stream's status line (single-arg English default). */
export function nodeStateStreamSummary(status: NodeStateStatus): {
  tone: NodeStateTone
  label: string
  detail: string
} {
  return formatNodeStateStreamSummary(status, defaultT, 'en')
}

/** Localized duration format for the node state stream's watermark lag. */
export function formatNodeStateLag(
  ms: number,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  if (ms < 1000) {
    return t('nodesLifecycle.stateStream.lagMs', {
      value: formatLocalizedNumber(locale, ms),
    })
  }
  const seconds = ms / 1000
  if (seconds < 60) {
    return t('nodesLifecycle.stateStream.lagSec', {
      value: seconds.toFixed(seconds < 10 ? 1 : 0),
    })
  }
  return t('nodesLifecycle.stateStream.lagMin', {
    value: formatLocalizedNumber(locale, Math.round(seconds / 60)),
  })
}

/** Format lag in milliseconds (single-arg English default). */
export function formatLag(ms: number): string {
  return formatNodeStateLag(ms, defaultT, 'en')
}
