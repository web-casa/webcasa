// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * The cluster compute pool and each node's cross-node overlay (ADR 056):
 * form rules and display helpers over the generated
 * `GET/PUT /settings/cluster-network` bindings.
 */
import { z } from 'zod'
import { translate, type TranslateFn } from '@/i18n'

import type {
  ClusterNetworkNode,
  ClusterNetworkStatus,
  NetworkIdChange,
} from '@/api/client/types.gen'

export type {
  ClusterNetworkChangeResponse,
  ClusterNetworkIdChangeResponse,
  NetworkIdChange,
  ClusterNetworkControlPlane,
  ClusterNetworkNode,
  ClusterNetworkReassignment,
  ClusterNetworkStatus,
  UpdateClusterNetworkRequest,
} from '@/api/client/types.gen'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const IPV4_CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/

/** A form field and what is wrong with it. */
export interface PoolInputIssue {
  field: 'poolCidr' | 'nodePrefix'
  message: string
}

/**
 * Check the form before sending it, with the message the operator needs and
 * the field it is about. The server repeats every check and adds the ones
 * that need the cluster (mesh pool, node addresses, occupied ranges,
 * allocations in use).
 */
export function poolInputIssue(
  pool: string,
  prefix: string,
  t: TranslateFn = defaultT
): PoolInputIssue | null {
  const onPool = (message: string): PoolInputIssue => ({
    field: 'poolCidr',
    message,
  })
  const onPrefix = (message: string): PoolInputIssue => ({
    field: 'nodePrefix',
    message,
  })
  const match = IPV4_CIDR.exec(pool.trim())
  if (!match) {
    return onPool(t('settingsShared.clusterNetwork.error.invalidIpv4'))
  }
  const octets = match.slice(1, 5).map(Number)
  const poolLen = Number(match[5])
  if (octets.some((octet) => octet > 255) || poolLen > 32) {
    return onPool(t('settingsShared.clusterNetwork.error.invalidIpv4'))
  }
  const [a, b] = octets
  const private1918 =
    (a === 10 && poolLen >= 8) ||
    (a === 172 && b >= 16 && b <= 31 && poolLen >= 12) ||
    (a === 192 && b === 168 && poolLen >= 16)
  if (!private1918) {
    return onPool(t('settingsShared.clusterNetwork.error.notPrivateRfc1918'))
  }
  const address =
    ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0
  const mask = poolLen === 0 ? 0 : (0xffffffff << (32 - poolLen)) >>> 0
  if ((address & mask) >>> 0 !== address) {
    return onPool(t('settingsShared.clusterNetwork.error.hostBitsSet'))
  }
  const nodePrefix = Number(prefix)
  if (!/^\d{1,2}$/.test(prefix.trim()) || nodePrefix > 30) {
    return onPrefix(t('settingsShared.clusterNetwork.error.invalidNodePrefix'))
  }
  if (nodePrefix <= poolLen) {
    return onPrefix(
      t('settingsShared.clusterNetwork.error.prefixNotLonger', { poolLen })
    )
  }
  return null
}

/** {@link poolInputIssue}'s message alone. */
export function validatePoolInput(
  pool: string,
  prefix: string,
  t: TranslateFn = defaultT
): string | null {
  return poolInputIssue(pool, prefix, t)?.message ?? null
}

/** Build the Cluster network form's Zod schema for the active translator. */
export function createClusterNetworkFormSchema(t: TranslateFn = defaultT) {
  return z
    .object({ poolCidr: z.string(), nodePrefix: z.string() })
    .superRefine((values, ctx) => {
      const issue = poolInputIssue(values.poolCidr, values.nodePrefix, t)
      if (issue) {
        ctx.addIssue({
          code: 'custom',
          path: [issue.field],
          message: issue.message,
        })
      }
    })
}

/** The Cluster network form's fields, as typed. */
export const clusterNetworkFormSchema = createClusterNetworkFormSchema()

export type ClusterNetworkFormValues = z.infer<typeof clusterNetworkFormSchema>

export interface OverlayStatusView {
  label: string
  tone: 'ok' | 'warn' | 'muted'
  description: string
}

/**
 * Localized variant of `nodeOverlayStatus` for UI callers.
 */
export function formatNodeOverlayStatus(
  node: ClusterNetworkNode,
  t: TranslateFn = defaultT
): OverlayStatusView {
  const view = overlayStatusOf(node, t)
  return node.overlay_remediation
    ? {
        ...view,
        description: t(
          'settingsShared.clusterNetwork.overlay.remediationSuffix',
          {
            description: view.description,
            remediation: node.overlay_remediation,
          }
        ),
      }
    : view
}

/**
 * How a node's cross-node overlay reads in the node list, with the last
 * automatic move of its subnet when there was one. Single-argument signature
 * stays safe for direct `Array.map(nodeOverlayStatus)` callers.
 */
export function nodeOverlayStatus(node: ClusterNetworkNode): OverlayStatusView {
  return formatNodeOverlayStatus(node, defaultT)
}

function overlayStatusOf(
  node: ClusterNetworkNode,
  t: TranslateFn
): OverlayStatusView {
  if (!node.compute_cidr) {
    return {
      label: t('settingsShared.clusterNetwork.overlay.noSubnetLabel'),
      tone: 'muted',
      description: t(
        'settingsShared.clusterNetwork.overlay.noSubnetDescription'
      ),
    }
  }
  if (node.overlay_status === 'ready') {
    return {
      label: t('settingsShared.clusterNetwork.overlay.connectedLabel'),
      tone: 'ok',
      description: t(
        'settingsShared.clusterNetwork.overlay.connectedDescription',
        { cidr: node.compute_cidr }
      ),
    }
  }
  if (node.overlay_status === 'unavailable') {
    return {
      label: t('settingsShared.clusterNetwork.overlay.unavailableLabel'),
      tone: 'warn',
      description:
        node.overlay_last_error ??
        t('settingsShared.clusterNetwork.overlay.unavailableFallback'),
    }
  }
  return {
    label: t('settingsShared.clusterNetwork.overlay.notReportedLabel'),
    tone: 'muted',
    description: t(
      'settingsShared.clusterNetwork.overlay.notReportedDescription'
    ),
  }
}

/**
 * Whether the "Give this cluster its own network ID" action applies (ADR
 * 062), and why it is refused when it does: a node whose overlay is down
 * because another VXLAN device on its host holds the cluster's network ID is
 * fixed by a new one, which every node must be able to follow.
 */
export interface NetworkIdAction {
  /** Some node is blocked by a network ID in use on its host. */
  offered: boolean
  /** The nodes blocked that way. */
  blockedNodes: string[]
  /** Whether a new network ID can be assigned now. */
  canChange: boolean
  /** Why not: the nodes that could not follow it, and the fix. */
  refusedBecause: string[]
}

export function networkIdAction(
  status: ClusterNetworkStatus | undefined
): NetworkIdAction {
  const blockedNodes = (status?.nodes ?? [])
    .filter((node) => node.vxlan_id_in_use)
    .map((node) => node.name)
  return {
    offered: blockedNodes.length > 0,
    blockedNodes,
    canChange: status?.can_change_network_id ?? false,
    refusedBecause: status?.network_id_change_blocked_by ?? [],
  }
}

/** What the operator is told once the cluster has a new network ID. */
export function networkIdChangedMessage(
  change: NetworkIdChange,
  t: TranslateFn = defaultT
): string {
  return t('settingsShared.clusterNetwork.networkIdChanged', {
    to: change.to,
    from: change.from,
  })
}
