// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn } from '@/i18n'

/** Uniform selection for a Compose stack host (cluster node or agentless SSH server). */
export type ComposeTargetSelection =
  { kind: 'node'; id: number } | { kind: 'ssh'; id: number }

export function composeTargetKey(
  target: ComposeTargetSelection | null
): string | null {
  if (!target) return null
  return `${target.kind}:${target.id}`
}

/** The fields of `ComposePlacementResponse` the summary reads. */
export interface ComposeHomeFields {
  pinned: boolean
  home_kind?: string | null
  home_node_id?: number | null
  home_ssh_server_id?: number | null
  home_node_name?: string | null
  home_node_status?: string | null
  moving_from_kind?: string | null
  moving_from_node_id?: number | null
  moving_from_ssh_server_id?: number | null
  moving_from_node_name?: string | null
  moving_from_node_status?: string | null
}

/** Whether a Compose placement currently has a pending cross-host move. */
export function composePlacementHasPendingMove(placement: {
  moving_from_node_id?: number | null
  moving_from_ssh_server_id?: number | null
}): boolean {
  return (
    placement.moving_from_node_id != null ||
    placement.moving_from_ssh_server_id != null
  )
}

/**
 * Whether a host's status indicates it can accept/run deployments.
 * Cluster nodes must be `'active'`; verified agentless SSH servers are healthy
 * when `'online'` or `'unknown'` (never inspected yet, host key verified).
 */
export function composeHostStatusHealthy(
  kind: string | null | undefined,
  status: string | null | undefined
): boolean {
  if (kind === 'ssh_server') {
    return status === 'online' || status === 'unknown'
  }
  return status === 'active'
}

/** Whether the pinned home host is unavailable / offline. */
export function composeHomeOffline(placement: ComposeHomeFields): boolean {
  if (!placement.pinned || placement.home_node_status == null) {
    return false
  }
  return !composeHostStatusHealthy(
    placement.home_kind,
    placement.home_node_status
  )
}

/**
 * Whether the source host is active/healthy and can be selected to cancel a move.
 * Volumes stay there regardless of status, but an inactive host cannot be
 * selected as a move target.
 */
export function composeMoveSourceActive(placement: {
  moving_from_kind?: string | null
  moving_from_node_status?: string | null
}): boolean {
  return composeHostStatusHealthy(
    placement.moving_from_kind,
    placement.moving_from_node_status
  )
}

/** The fields of `ComposePlacementResponse` a move reads. */
export interface ComposeMoveFields {
  pinned: boolean
  home_kind?: string | null
  home_node_id?: number | null
  home_ssh_server_id?: number | null
  moving_from_kind?: string | null
  moving_from_node_id?: number | null
  moving_from_ssh_server_id?: number | null
}

/**
 * The host running the stack now: the host a pending move is leaving, which
 * keeps running it until the next deployment, or else the home. `null` while
 * the stack has never run.
 */
export function composeRunningTarget(
  placement: ComposeMoveFields
): ComposeTargetSelection | null {
  if (!placement.pinned) return null
  if (placement.moving_from_ssh_server_id != null) {
    return { kind: 'ssh', id: placement.moving_from_ssh_server_id }
  }
  if (placement.moving_from_node_id != null) {
    return { kind: 'node', id: placement.moving_from_node_id }
  }
  if (placement.home_ssh_server_id != null) {
    return { kind: 'ssh', id: placement.home_ssh_server_id }
  }
  if (placement.home_node_id != null) {
    return { kind: 'node', id: placement.home_node_id }
  }
  return null
}

/**
 * Legacy helper returning the running worker/control-plane node ID (`0` is
 * the control plane), or `null` when unpinned or running on an SSH server.
 */
export function composeRunningNodeId(
  placement: ComposeMoveFields
): number | null {
  const running = composeRunningTarget(placement)
  return running?.kind === 'node' ? running.id : null
}

/**
 * Whether moving to `target` starts the stack without its data. Moving to
 * the host already running it (cancelling a pending move) loses nothing.
 */
export function composeMoveTargetLosesData(
  placement: ComposeMoveFields,
  target: ComposeTargetSelection | null
): boolean {
  const running = composeRunningTarget(placement)
  if (!running || !target) return false
  return composeTargetKey(running) !== composeTargetKey(target)
}

/**
 * Legacy node-only data-loss helper retained for backwards compatibility.
 */
export function composeMoveLosesData(
  placement: ComposeMoveFields,
  target: number | null
): boolean {
  if (target == null) return false
  return composeMoveTargetLosesData(placement, { kind: 'node', id: target })
}

/** The node label that marks a build-only node, which hosts no workloads. */
const NODE_ROLE_LABEL = 'temps.sh/role'
const BUILDER_NODE_ROLE = 'builder'

function isBuildOnlyNode(node: { labels?: unknown }): boolean {
  const labels = node.labels
  if (labels == null || typeof labels !== 'object') return false
  return (
    (labels as Record<string, unknown>)[NODE_ROLE_LABEL] === BUILDER_NODE_ROLE
  )
}

/**
 * Cluster nodes a stack can be moved to: every node except its current home,
 * and never a build-only node (`temps.sh/role=builder`), which the server
 * refuses because it hosts no workloads.
 */
export function composeMoveCandidates<
  T extends { id: number; labels?: unknown },
>(placement: ComposeMoveFields, nodes: T[]): T[] {
  return nodes.filter(
    (node) =>
      !isBuildOnlyNode(node) &&
      (!placement.pinned ||
        placement.home_ssh_server_id != null ||
        node.id !== placement.home_node_id)
  )
}

/**
 * Verified deployable SSH servers a stack can be moved to: every deployable
 * SSH server except its current SSH home.
 */
export function composeMoveSshCandidates<T extends { id: number }>(
  placement: ComposeMoveFields,
  sshServers: T[]
): T[] {
  return sshServers.filter(
    (server) => !placement.pinned || server.id !== placement.home_ssh_server_id
  )
}

/**
 * One line naming where a Compose stack lives, and one explaining why it
 * stays there. A stack is pinned to the host its first deployment ran on
 * because its volumes are there.
 */
export function composeHomeSummary(
  placement: ComposeHomeFields,
  t?: TranslateFn
): {
  title: string
  detail: string
} {
  if (!placement.pinned) {
    return {
      title: t
        ? t('projectComposePlacement.summary.notDeployedTitle')
        : 'Not deployed yet',
      detail: t
        ? t('projectComposePlacement.summary.notDeployedDetail')
        : 'The first deployment runs on the Target SSH server if configured, or a node the scheduler picks within Target nodes and Label selectors; with both empty it can be the control plane or any worker. The stack then stays on that host, because its volumes live there.',
    }
  }
  if (composePlacementHasPendingMove(placement)) {
    const unknownHost = t
      ? t('projectComposePlacement.unknownHost')
      : 'an unknown host'
    const source = placement.moving_from_node_name ?? unknownHost
    const destination = placement.home_node_name ?? unknownHost
    if (!composeMoveSourceActive(placement)) {
      const state =
        placement.moving_from_node_status ??
        (t ? t('projectComposePlacement.statusUnavailable') : 'unavailable')
      return {
        title: t
          ? t('projectComposePlacement.summary.movingOfflineTitle', {
              source,
              state,
              destination,
            })
          : `Moving from ${source} (${state}) to ${destination}`,
        detail: t
          ? t('projectComposePlacement.summary.movingOfflineDetail', {
              source,
              state,
              destination,
            })
          : `Its volumes are on ${source}, which is ${state}, so its running state is unknown. The next deployment starts it on ${destination} with empty volumes; the data on ${source} stays there.`,
      }
    }
    return {
      title: t
        ? t('projectComposePlacement.summary.movingTitle', {
            source,
            destination,
          })
        : `Moving from ${source} to ${destination}`,
      detail: t
        ? t('projectComposePlacement.summary.movingDetail', {
            source,
            destination,
          })
        : `Its volumes are on ${source}. The next deployment starts it on ${destination} with empty volumes. The data on ${source} stays there.`,
    }
  }
  const hostLabel =
    placement.home_kind === 'ssh_server'
      ? (() => {
          const name =
            placement.home_node_name ??
            (t
              ? t('projectComposePlacement.unknownSshServer')
              : 'an unknown SSH server')
          return t
            ? t('projectComposePlacement.hostLabelSsh', { name })
            : `${name} (agentless SSH)`
        })()
      : (placement.home_node_name ??
        (t ? t('projectComposePlacement.unknownNode') : 'an unknown node'))
  return {
    title: t
      ? t('projectComposePlacement.summary.runsOnTitle', { host: hostLabel })
      : `Runs on ${hostLabel}`,
    detail: t
      ? t('projectComposePlacement.summary.runsOnDetail')
      : 'The stack stays on this host because its volumes live there. Changing Target nodes or Target SSH server does not move it. Use Move stack to change hosts; its data stays behind.',
  }
}
