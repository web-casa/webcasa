// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  NodePairingResponse,
  NodeSshEnrollmentSummary,
  WireguardMeshCheck,
  WireguardMeshHubTarget,
  WireguardMeshLink,
  WireguardMeshLinkState,
  WireguardMeshNodeConnection,
  WireguardMeshNodeStatus,
  WireguardMeshStatusResponse,
} from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'
import { asRootTemps, shellWord } from '@/lib/worker-join-script'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** How a worker reaches this control plane when it joins. */
export type JoinPath = 'private' | 'internet'

/**
 * The URL `temps join` should point at: the configured external URL, which
 * is what a worker on another network can reach. The browser's own origin is
 * only a fallback — it is often `localhost` or an internal hostname, so the
 * caller is told when it is used.
 */
export function joinUrl(
  mesh: Pick<WireguardMeshStatusResponse, 'join_url'> | undefined,
  browserOrigin: string
): { url: string; configured: boolean } {
  const configured = mesh?.join_url?.trim()
  if (configured) return { url: configured, configured: true }
  return { url: browserOrigin, configured: false }
}

export function joinCommand(
  url: string,
  token: string | null,
  path: JoinPath
): string {
  const address =
    path === 'internet' ? '<worker-public-ip>' : '<worker-private-ip>'
  return asRootTemps(
    `join ${shellWord(url)} ${token ? shellWord(token) : '<join-token>'} --private-address ${address}`
  )
}

/**
 * The join for a worker with no public address (ADR 055): it sends its
 * WireGuard key over HTTPS and dials this server, so it needs no address.
 */
export function outboundJoinCommand(url: string, token: string | null): string {
  return asRootTemps(
    `join ${shellWord(url)} ${token ? shellWord(token) : '<join-token>'}`
  )
}

/**
 * Whether to offer the outbound-only join (ADR 055): the worker must reach
 * the join URL over HTTPS (`temps join` refuses plain HTTP there, because
 * the answer is what the worker trusts from then on) and dial this server's
 * mesh endpoint, so both have to be reachable from the internet. Otherwise
 * the page keeps the joins that need a worker address.
 */
export function offersOutboundJoin(
  mesh: Pick<WireguardMeshStatusResponse, 'control_plane'> | undefined,
  url: string
): boolean {
  const controlPlane = mesh?.control_plane
  return (
    joinUrlIsHttps(url) &&
    joinUrlReachableFromOutside(url) &&
    !!controlPlane?.endpoint?.trim() &&
    !controlPlane.endpoint_is_private
  )
}

/** Whether `url` is an `https://` URL. */
export function joinUrlIsHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * How other workers reach a worker that joined outbound only (it publishes
 * no endpoint): through the mesh hub when one is chosen, otherwise not at
 * all until one is (ADR 048 D4).
 */
export function formatOutboundPeerReach(
  hub: Pick<WireguardMeshStatusResponse, 'hub'>['hub'],
  t: TranslateFn = defaultT
): { via: string } | { needsHub: true } {
  const target = hub?.target
  if (!target || target.kind === 'none') return { needsHub: true }
  return {
    via:
      target.kind === 'control_plane'
        ? t('nodesShared.mesh.thisServer')
        : hub.name,
  }
}

export function outboundPeerReach(
  hub: Pick<WireguardMeshStatusResponse, 'hub'>['hub']
): { via: string } | { needsHub: true } {
  return formatOutboundPeerReach(hub, defaultT)
}

/**
 * The UDP port this server accepts the mesh on, as workers dial it: the port
 * of its published endpoint, which `temps serve --wg-endpoint` may set to a
 * forwarded port that differs from the listen port. Falls back to the
 * listen port when there is no endpoint or it cannot be read.
 */
export function controlPlaneMeshPort(
  mesh: Pick<WireguardMeshStatusResponse, 'listen_port' | 'control_plane'>
): number {
  const endpoint = mesh.control_plane?.endpoint?.trim()
  const match = endpoint?.match(/:(\d{1,5})$/)
  const port = match ? Number(match[1]) : NaN
  return Number.isInteger(port) && port > 0 && port <= 65535
    ? port
    : mesh.listen_port
}

/** Localized label and tone for a node's mesh connection. */
export function formatMeshConnectionLabel(
  connection: WireguardMeshNodeConnection,
  t: TranslateFn = defaultT
): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
  hint?: string
} {
  switch (connection) {
    case 'connected':
      return { label: t('nodesShared.mesh.connection.connected'), tone: 'ok' }
    case 'stale':
      return {
        label: t('nodesShared.mesh.connection.stale'),
        tone: 'warn',
        hint: t('nodesShared.mesh.connection.staleHint'),
      }
    case 'never_connected':
      return {
        label: t('nodesShared.mesh.connection.neverConnected'),
        tone: 'error',
        hint: t('nodesShared.mesh.connection.neverConnectedHint'),
      }
    case 'not_registered':
      return {
        label: t('nodesShared.mesh.connection.notRegistered'),
        tone: 'muted',
        hint: t('nodesShared.mesh.connection.notRegisteredHint'),
      }
    case 'waiting_for_control_plane':
      return {
        label: t('nodesShared.mesh.connection.waitingForControlPlane'),
        tone: 'muted',
        hint: t('nodesShared.mesh.connection.waitingForControlPlaneHint'),
      }
    case 'unknown':
      return { label: t('nodesShared.mesh.connection.unknown'), tone: 'muted' }
    case 'mesh_off':
      return { label: t('nodesShared.mesh.connection.meshOff'), tone: 'muted' }
  }
}

/** Label and tone for a node's mesh connection (single-arg English default). */
export function meshConnectionLabel(connection: WireguardMeshNodeConnection): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
  hint?: string
} {
  return formatMeshConnectionLabel(connection, defaultT)
}

/**
 * Nodes that joined with a public address while the mesh is not carrying
 * traffic: they have no private path to the control plane or other nodes,
 * so cross-node networking does not work for them.
 */
export function strandedPublicNodes(
  mesh: WireguardMeshStatusResponse | undefined
): WireguardMeshNodeStatus[] {
  if (!mesh || mesh.state === 'ready') return []
  return mesh.nodes.filter((node) => !node.registered_on_private_network)
}

/** Which join path to open first: the internet one once the mesh is in use. */
export function defaultJoinPath(
  mesh: WireguardMeshStatusResponse | undefined
): JoinPath {
  return mesh && mesh.state !== 'disabled' ? 'internet' : 'private'
}

/** How a worker over the internet gets onto the mesh. */
export type InternetJoinMethod = 'url' | 'pair' | 'ssh'

/**
 * Whether a machine elsewhere on the internet could reach `url`: not
 * loopback, not a name that resolves to the machine itself
 * (`*.localho.st`, `localhost`), not a private or link-local address.
 */
export function joinUrlReachableFromOutside(url: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '')
  } catch {
    return false
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === 'localho.st' ||
    host.endsWith('.localho.st') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false
  }
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])]
    return !(
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    )
  }
  if (host.includes(':')) {
    return !(
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80')
    )
  }
  return true
}

/**
 * Which internet join to show first: pairing (this server dials the worker)
 * when workers could not reach the join URL, or when the control plane has
 * no endpoint nodes can dial.
 */
export function defaultInternetMethod(
  mesh: Pick<WireguardMeshStatusResponse, 'control_plane'> | undefined,
  url: string
): InternetJoinMethod {
  if (!joinUrlReachableFromOutside(url)) return 'pair'
  if (mesh?.control_plane && !mesh.control_plane.endpoint) return 'pair'
  return 'url'
}

/** Localized pairing progress for the pending-pairings list. */
export function formatPairingProgress(
  pairing: NodePairingResponse,
  t: TranslateFn = defaultT
): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
  hint?: string
} {
  switch (pairing.status) {
    case 'waiting':
      if (pairing.last_rejection)
        return {
          label: t('nodesShared.mesh.pairing.refused'),
          tone: 'error',
          hint: pairing.last_rejection,
        }
      return pairing.last_error
        ? {
            label: t('nodesShared.mesh.pairing.notReachedYet'),
            tone: 'warn',
            hint: pairing.last_error,
          }
        : {
            label: t('nodesShared.mesh.pairing.waiting'),
            tone: 'muted',
            hint: t('nodesShared.mesh.pairing.waitingHint'),
          }
    case 'key_received':
      return {
        label: t('nodesShared.mesh.pairing.registering'),
        tone: 'ok',
        hint: pairing.node_endpoint
          ? t('nodesShared.mesh.pairing.registeringAnsweredHint')
          : t('nodesShared.mesh.pairing.registeringKeyHint'),
      }
    case 'completed':
      return { label: t('nodesShared.mesh.pairing.joined'), tone: 'ok' }
    case 'expired':
      return {
        label: t('nodesShared.mesh.pairing.expired'),
        tone: 'error',
        hint: t('nodesShared.mesh.pairing.expiredHint'),
      }
    case 'cancelled':
      return { label: t('nodesShared.mesh.pairing.cancelled'), tone: 'muted' }
    default:
      return { label: pairing.status, tone: 'muted' }
  }
}

/** A pairing's progress, for the pending-pairings list (single-arg English default). */
export function pairingProgress(pairing: NodePairingResponse): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
  hint?: string
} {
  return formatPairingProgress(pairing, defaultT)
}

/**
 * The steps of adding a server over SSH, in order, as the server names them
 * (`crates/temps-nodes/src/services/node_ssh.rs` and, for the last one,
 * `node_ssh_enrollment.rs`). Before the first step the server reports
 * `queued`, and `done` once it succeeded.
 *
 * Keep these canonical wire identifiers untranslated — `SshEnrollNode` matches
 * `data.step` via `SSH_ENROLLMENT_STEPS.indexOf(data.step)`. Use
 * `formatSshEnrollmentStepLabel` for display.
 */
export const SSH_ENROLLMENT_STEPS = [
  'connecting',
  'authenticating',
  'checking the server',
  'installing temps',
  'pairing',
  'starting the agent',
  'waiting for the first heartbeat',
]

/** Localized display label for a canonical SSH enrollment step name. */
export function formatSshEnrollmentStepLabel(
  step: string,
  t: TranslateFn = defaultT
): string {
  switch (step) {
    case 'queued':
      return t('nodesShared.mesh.sshStep.queued')
    case 'connecting':
      return t('nodesShared.mesh.sshStep.connecting')
    case 'authenticating':
      return t('nodesShared.mesh.sshStep.authenticating')
    case 'checking the server':
      return t('nodesShared.mesh.sshStep.checkingServer')
    case 'installing temps':
      return t('nodesShared.mesh.sshStep.installingTemps')
    case 'pairing':
      return t('nodesShared.mesh.sshStep.pairing')
    case 'starting the agent':
      return t('nodesShared.mesh.sshStep.startingAgent')
    case 'waiting for the first heartbeat':
      return t('nodesShared.mesh.sshStep.waitingHeartbeat')
    case 'done':
      return t('nodesShared.mesh.sshStep.done')
    default:
      return step
  }
}

/** Localized "add server over SSH" summary for the recent list. */
export function formatEnrollmentProgress(
  enrollment: NodeSshEnrollmentSummary,
  t: TranslateFn = defaultT
): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
} {
  switch (enrollment.status) {
    case 'running':
      return {
        label: formatSshEnrollmentStepLabel(enrollment.step, t),
        tone: 'muted',
      }
    case 'succeeded':
      return enrollment.agent_mode === 'detached'
        ? {
            label: t('nodesShared.mesh.enrollment.addedNoService'),
            tone: 'warn',
          }
        : { label: t('nodesShared.mesh.enrollment.added'), tone: 'ok' }
    case 'failed':
      return { label: t('nodesShared.mesh.enrollment.failed'), tone: 'error' }
    default:
      return { label: enrollment.status, tone: 'muted' }
  }
}

/** An "add server over SSH" in a word, for the recent list (single-arg English default). */
export function enrollmentProgress(enrollment: NodeSshEnrollmentSummary): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
} {
  return formatEnrollmentProgress(enrollment, defaultT)
}

/** A node's mesh checks that need action, failures first. */
export function meshProblems(
  checks: WireguardMeshCheck[] | undefined
): WireguardMeshCheck[] {
  const rank = { fail: 0, warn: 1 } as const
  return (checks ?? [])
    .filter(
      (check): check is WireguardMeshCheck & { status: 'fail' | 'warn' } =>
        check.status === 'fail' || check.status === 'warn'
    )
    .sort((a, b) => rank[a.status] - rank[b.status])
}

/**
 * A pairing as of `now`: one still waiting past its `expires_at` is shown as
 * expired, since its command no longer works even before the server marks
 * it so.
 */
export function pairingAsOf(
  pairing: NodePairingResponse,
  now: number
): NodePairingResponse {
  const expiresAt = Date.parse(pairing.expires_at)
  if (pairing.status === 'waiting' && !Number.isNaN(expiresAt)) {
    if (expiresAt <= now) return { ...pairing, status: 'expired' }
  }
  return pairing
}

/** Whether a pairing's command can no longer be used: expired or cancelled. */
export function pairingEnded(pairing: NodePairingResponse): boolean {
  return pairing.status === 'expired' || pairing.status === 'cancelled'
}

/** Pairings still in progress. */
export function pendingPairings(
  pairings: NodePairingResponse[] | undefined
): NodePairingResponse[] {
  return (pairings ?? []).filter(
    (pairing) =>
      pairing.status === 'waiting' || pairing.status === 'key_received'
  )
}

/** Localized label and tone for how a pair of mesh members is connected. */
export function formatMeshLinkLabel(
  state: WireguardMeshLinkState,
  t: TranslateFn = defaultT
): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
} {
  switch (state) {
    case 'direct':
      return { label: t('nodesShared.mesh.link.direct'), tone: 'ok' }
    case 'via_hub':
      return { label: t('nodesShared.mesh.link.viaHub'), tone: 'ok' }
    case 'connecting':
      return { label: t('nodesShared.mesh.link.connecting'), tone: 'muted' }
    case 'unreachable':
      return { label: t('nodesShared.mesh.link.unreachable'), tone: 'error' }
  }
}

/** Label and tone for how a pair of mesh members is connected (single-arg English default). */
export function meshLinkLabel(state: WireguardMeshLinkState): {
  label: string
  tone: 'ok' | 'warn' | 'error' | 'muted'
} {
  return formatMeshLinkLabel(state, defaultT)
}

/** Pairs that are not simply direct, the broken ones first. */
export function linksNeedingAttention(
  links: WireguardMeshLink[] | undefined
): WireguardMeshLink[] {
  const rank = { unreachable: 0, connecting: 1, via_hub: 2, direct: 3 } as const
  return (links ?? [])
    .filter((link) => link.state !== 'direct')
    .sort((a, b) => rank[a.state] - rank[b.state])
}

/** A hub choice as a select value, and back. */
export function hubOptionValue(
  target: WireguardMeshHubTarget | undefined
): string {
  if (!target || target.kind === 'none') return 'none'
  if (target.kind === 'control_plane') return 'control-plane'
  return `node:${target.node_id}`
}

export function hubTargetFromOption(value: string): WireguardMeshHubTarget {
  if (value === 'control-plane') return { kind: 'control_plane' }
  const nodeId = Number.parseInt(value.replace(/^node:/, ''), 10)
  if (value.startsWith('node:') && Number.isInteger(nodeId)) {
    return { kind: 'node', node_id: nodeId }
  }
  return { kind: 'none' }
}

/** Localized hub candidates: control plane and every node on the mesh. */
export function formatHubCandidates(
  mesh: Pick<WireguardMeshStatusResponse, 'nodes'>,
  t: TranslateFn = defaultT
): { value: string; label: string }[] {
  return [
    { value: 'control-plane', label: t('nodesShared.mesh.hub.controlPlane') },
    ...mesh.nodes
      .filter((node) => node.mesh_address)
      .map((node) => ({ value: `node:${node.node_id}`, label: node.name })),
  ]
}

/** Members that can be the hub: the control plane and every node on the mesh. */
export function hubCandidates(
  mesh: Pick<WireguardMeshStatusResponse, 'nodes'>
): { value: string; label: string }[] {
  return formatHubCandidates(mesh, defaultT)
}

/**
 * Whether the mesh can be turned off from here: already off, available, or
 * refused for the reason the server gives (a node is on it, a pairing is in
 * progress, the cluster network runs over it).
 */
export type MeshTurnOff =
  { kind: 'off' } | { kind: 'available' } | { kind: 'blocked'; reason: string }

export function formatMeshTurnOff(
  mesh: Pick<
    WireguardMeshStatusResponse,
    'state' | 'can_disable' | 'disable_blocker'
  >,
  t: TranslateFn = defaultT
): MeshTurnOff {
  if (mesh.state === 'disabled') return { kind: 'off' }
  if (mesh.can_disable) return { kind: 'available' }
  return {
    kind: 'blocked',
    reason:
      mesh.disable_blocker ?? t('nodesShared.mesh.turnOff.blockedFallback'),
  }
}

export function meshTurnOff(
  mesh: Pick<
    WireguardMeshStatusResponse,
    'state' | 'can_disable' | 'disable_blocker'
  >
): MeshTurnOff {
  return formatMeshTurnOff(mesh, defaultT)
}
