// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// "Expose your apps": the Cloudflare Tunnel setup as one run over the
// existing endpoints (managed domain, tunnel, worker status), with live
// progress and an undo of exactly what the run created.

import {
  addManagedDomain,
  adminListNodes,
  deleteDnsProvider,
  removeManagedDomain,
  updateManagedDomain,
  verifyManagedDomain,
} from '@/api/client/sdk.gen'
import type {
  IngressMode,
  ManagedDomainResponse,
  NodeInfoResponse,
} from '@/api/client/types.gen'
import {
  deliveryError,
  requireDeliveryData,
} from '@/components/domains/delivery-errors'
import { tunnelNameFor } from '@/components/domains/ZoneTunnelChoice'
import { formatReplicaState } from '@/components/nodes/WorkerTunnels'
import {
  formatLocalizedNumber,
  selectPluralKey,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'
import type { ConnectorView } from '@/lib/tunnel-domains'
import {
  hostSuffixError,
  MAX_HOST_SUFFIX_LEN,
  normalizeHostSuffix,
} from '@/lib/tunnel-host-suffix'
import { ALLOW_INGRESS_COMMANDS, workerIngressWay } from '@/lib/worker-ingress'
import { WORKER_NODES_URL } from '@/lib/worker-nodes'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export interface CreateConnectorRequest {
  auto_publish?: boolean | null
  host_suffix?: string | null
  name: string
  node_ids: number[]
  provider: string
  secrets?: Record<string, string>
  values?: Record<string, unknown>
}

/** The page; under Worker Nodes, where the question comes up. */
export const INGRESS_SETUP_URL = `${WORKER_NODES_URL}/ingress`

export type IngressWay = 'tunnel' | 'ports'

/** A link to the page, optionally for one worker and one way in. */
export function ingressSetupUrl(
  options: { worker?: number; via?: IngressWay } = {}
): string {
  const params = new URLSearchParams()
  if (options.via) params.set('via', options.via)
  if (options.worker != null) params.set('worker', String(options.worker))
  const query = params.toString()
  return query ? `${INGRESS_SETUP_URL}?${query}` : INGRESS_SETUP_URL
}

/** `temps_ingress::cloudflare::KIND`. */
export const CLOUDFLARE_TUNNEL_KIND = 'cloudflare_tunnel'

/**
 * Apps directly under the zone (`shop.example.com`), one level under it with
 * a label appended (`shop-lab.example.com`, the tunnel's `host_suffix`), or
 * under a subdomain (`shop.lab.example.com`, two levels down).
 */
export type HostnameScheme =
  | { kind: 'zone' }
  | { kind: 'suffix'; label: string }
  | { kind: 'subdomain'; label: string }

const DNS_LABELS =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/

export function normalizeLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\.+$/, '')
}

/** Why a subdomain label is unusable (localized), or `undefined` when it is fine. */
export function formatSubdomainLabelError(
  label: string,
  t: TranslateFn = defaultT
): string | undefined {
  const value = normalizeLabel(label)
  if (!value) return t('nodesIngress.setup.subdomainRequired')
  if (!DNS_LABELS.test(value)) {
    return t('nodesIngress.setup.subdomainInvalid')
  }
  return undefined
}

/** Why a subdomain label is unusable, or `undefined` when it is fine (single-arg `.map`-safe). */
export function subdomainLabelError(label: string): string | undefined {
  return formatSubdomainLabelError(label, defaultT)
}

/** Why the scheme's label is unusable (localized), or `undefined` when it is fine. */
export function formatSchemeLabelError(
  scheme: HostnameScheme,
  t: TranslateFn = defaultT
): string | undefined {
  if (scheme.kind === 'suffix') {
    if (!hostSuffixError(scheme.label)) return undefined
    if (!normalizeHostSuffix(scheme.label)) {
      return t('nodesIngress.setup.hostSuffixRequired')
    }
    return t('nodesIngress.setup.hostSuffixInvalid', {
      max: MAX_HOST_SUFFIX_LEN,
    })
  }
  if (scheme.kind === 'subdomain') {
    return formatSubdomainLabelError(scheme.label, t)
  }
  return undefined
}

/** Why the scheme's label is unusable, or `undefined` when it is fine (single-arg `.map`-safe). */
export function schemeLabelError(scheme: HostnameScheme): string | undefined {
  return formatSchemeLabelError(scheme, defaultT)
}

/**
 * The domain the tunnel serves: the zone (also with a suffix, whose hosts
 * sit directly under it), or `label.zone` for a subdomain.
 */
export function tunnelDomainFor(zone: string, scheme: HostnameScheme): string {
  const base = zone.trim().toLowerCase().replace(/\.$/, '')
  if (scheme.kind !== 'subdomain') return base
  return `${normalizeLabel(scheme.label)}.${base}`
}

/** The tunnel's `host_suffix` for the scheme, if it has one. */
export function hostSuffixFor(scheme: HostnameScheme): string | undefined {
  return scheme.kind === 'suffix' ? normalizeLabel(scheme.label) : undefined
}

/** An example app hostname under the scheme: `shop-lab.example.com`. */
export function exampleHost(
  app: string,
  zone: string,
  scheme: HostnameScheme
): string {
  const base = zone.trim().toLowerCase().replace(/\.$/, '')
  const label = scheme.kind === 'zone' ? '' : normalizeLabel(scheme.label)
  if (scheme.kind === 'suffix') return `${app}-${label || 'lab'}.${base}`
  if (scheme.kind === 'subdomain') return `${app}.${label || 'lab'}.${base}`
  return `${app}.${base}`
}

/** A tunnel name from the domain that no existing tunnel uses. */
export function uniqueTunnelName(domain: string, taken: string[]): string {
  const base = tunnelNameFor(domain) || 'tunnel'
  const names = new Set(taken.map((n) => n.toLowerCase()))
  if (!names.has(base)) return base
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`
    if (!names.has(candidate)) return candidate
  }
}

/** A DNS provider name no existing provider uses. */
export function uniqueProviderName(base: string, taken: string[]): string {
  const names = new Set(taken.map((n) => n.trim().toLowerCase()))
  if (!names.has(base.toLowerCase())) return base
  for (let n = 2; ; n++) {
    const candidate = `${base} ${n}`
    if (!names.has(candidate.toLowerCase())) return candidate
  }
}

/** Whether a worker can take a tunnel now, and whether to pick it by default. */
export interface WorkerEligibility {
  selectable: boolean
  /** Already reachable through a tunnel or open ports. */
  hasIngress: boolean
  /** Picked unless the operator changes it. */
  defaultOn: boolean
  /** Why it cannot be picked. */
  reason?: string
  /** What to run on the worker to make it pickable. */
  command?: string
}

export function formatWorkerEligibility(
  node: Pick<
    NodeInfoResponse,
    | 'id'
    | 'role'
    | 'status'
    | 'public_ingress_enabled'
    | 'public_ingress_running'
  >,
  mode: IngressMode | null | undefined,
  tunnels: { provider: string; nodes: { node_id: number }[] }[],
  t: TranslateFn = defaultT
): WorkerEligibility {
  const hasIngress = workerIngressWay(node, tunnels).kind !== 'none'
  if (node.role !== 'worker') {
    return {
      selectable: false,
      hasIngress,
      defaultOn: false,
      reason: t('nodesIngress.setup.onlyWorkersRunTunnels'),
    }
  }
  if (node.status !== 'active') {
    return {
      selectable: false,
      hasIngress,
      defaultOn: false,
      reason: formatOfflineWorkerReason(node.status, t),
      // Only a stopped agent is fixed by starting it; a drained or disabled
      // worker is brought back from its page.
      command: node.status === 'offline' ? START_AGENT_COMMAND : undefined,
    }
  }
  // Agents that report no mode predate the rule and are accepted (ADR 058 D7).
  if (mode === 'off' || mode === 'fixed') {
    return {
      selectable: false,
      hasIngress,
      defaultOn: false,
      reason:
        mode === 'off'
          ? t('nodesIngress.setup.workerOffReason')
          : t('nodesIngress.setup.workerFixedReason'),
      command: ALLOW_INGRESS_COMMANDS.delegated,
    }
  }
  return { selectable: true, hasIngress, defaultOn: !hasIngress }
}

export function workerEligibility(
  node: Pick<
    NodeInfoResponse,
    | 'id'
    | 'role'
    | 'status'
    | 'public_ingress_enabled'
    | 'public_ingress_running'
  >,
  mode: IngressMode | null | undefined,
  tunnels: { provider: string; nodes: { node_id: number }[] }[]
): WorkerEligibility {
  return formatWorkerEligibility(node, mode, tunnels, defaultT)
}

/**
 * The control plane in a tunnel's `node_ids` (ADR-107): this server, which
 * runs the tunnel itself next to its own proxy.
 */
export const CONTROL_PLANE_NODE_ID = 0
export const CONTROL_PLANE_NAME = 'Control plane'

/**
 * Whether the control plane can take a tunnel, and whether to pick it by
 * default: always offered, since the server says when it cannot run one,
 * and picked when no worker is, so a single-server install needs no worker.
 */
export function controlPlaneEligibility(
  tunnels: { provider: string; nodes: { node_id: number }[] }[],
  workersPickedByDefault: number
): WorkerEligibility {
  const hasIngress = tunnels.some(
    (t) =>
      t.provider === CLOUDFLARE_TUNNEL_KIND &&
      t.nodes.some((n) => n.node_id === CONTROL_PLANE_NODE_ID)
  )
  return {
    selectable: true,
    hasIngress,
    defaultOn: workersPickedByDefault === 0 && !hasIngress,
  }
}

/** A picked node's name (localized), with the control plane named as such. */
export function formatPickedNodeName(
  node: { id: number; name: string },
  t: TranslateFn = defaultT
): string {
  return node.id === CONTROL_PLANE_NODE_ID
    ? t('nodesIngress.setup.controlPlaneName')
    : node.name
}

/** A picked node's name, with the control plane named as such (single-arg `.map`-safe). */
export function pickedNodeName(node: { id: number; name: string }): string {
  return formatPickedNodeName(node, defaultT)
}

/** Starts a worker's agent where `temps agent service install` set it up. */
export const START_AGENT_COMMAND = 'sudo systemctl start temps-agent'

/** Why a worker that is not active cannot run a tunnel, and how to fix it (localized). */
export function formatOfflineWorkerReason(
  status: string,
  t: TranslateFn = defaultT
): string {
  return status === 'offline'
    ? t('nodesIngress.setup.offlineWorkerReason')
    : t('nodesIngress.setup.inactiveWorkerReason', { status })
}

/** Why a worker that is not active cannot run a tunnel, and how to fix it (single-arg `.map`-safe). */
export function offlineWorkerReason(status: string): string {
  return formatOfflineWorkerReason(status, defaultT)
}

// ----- the run --------------------------------------------------------------

export type StepStatus = 'pending' | 'running' | 'done' | 'failed'

export interface SetupStep {
  key: string
  label: string
  status: StepStatus
  detail?: string
}

/** What the run is asked to do. The DNS provider exists before it starts. */
export interface SetupPlan {
  provider: { id: number; name: string; createdThisRun: boolean }
  zone: string
  /** The zone's managed-domain row under this provider, if it has one. */
  managed: ManagedDomainResponse | undefined
  tunnelDomain: string
  /** Environment hosts become `<label>-<hostSuffix>.<tunnelDomain>`. */
  hostSuffix?: string
  tunnelName: string
  nodes: { id: number; name: string }[]
}

/** Everything this run created or changed, so undo touches nothing else. */
export interface SetupCreated {
  providerId?: number
  managedDomain?: { providerId: number; domain: string }
  /** An existing managed domain whose automatic DNS this run turned on. */
  autoManageEnabled?: { providerId: number; domain: string }
  connectorId?: number
}

export interface UndoResult {
  what: 'connector' | 'auto_manage' | 'managed_domain' | 'provider'
  label: string
  ok: boolean
  error?: string
}

export type SetupOutcome =
  | { kind: 'done'; connector: ConnectorView; created: SetupCreated }
  /** Created, but a worker has not connected in time: kept, not undone. */
  | { kind: 'waiting'; connector: ConnectorView; created: SetupCreated }
  | {
      kind: 'failed'
      error: string
      created: SetupCreated
      undo: UndoResult[]
      /**
       * The run stopped before it changed anything (the workers check), so
       * nothing was undone: an account added on this page stays for a retry.
       */
      stoppedBeforeChanges?: boolean
    }
  | { kind: 'aborted'; created: SetupCreated }

/** The endpoints the run uses; the console's SDK in the app, fakes in tests. */
export interface IngressSetupApi {
  addManagedDomain(
    providerId: number,
    domain: string
  ): Promise<ManagedDomainResponse>
  enableAutoManage(
    providerId: number,
    domain: string,
    enabled: boolean
  ): Promise<void>
  verifyManagedDomain(
    providerId: number,
    domain: string
  ): Promise<ManagedDomainResponse>
  removeManagedDomain(providerId: number, domain: string): Promise<void>
  createConnector(request: CreateConnectorRequest): Promise<ConnectorView>
  /** The nodes as they are now, to re-check the workers before creating. */
  listNodes(): Promise<
    Pick<NodeInfoResponse, 'id' | 'name' | 'role' | 'status'>[]
  >
  findConnectorByName(name: string): Promise<ConnectorView | undefined>
  getConnector(id: number): Promise<ConnectorView>
  deleteConnector(id: number): Promise<void>
  deleteDnsProvider(id: number): Promise<void>
  sleep(ms: number, signal?: AbortSignal): Promise<void>
}

async function noContent(
  response: Promise<{ error?: unknown }>,
  t: TranslateFn = defaultT
) {
  const { error } = await response
  if (error) throw new Error(deliveryError(error, t))
}

export function createSdkIngressSetupApi(
  t: TranslateFn = defaultT
): IngressSetupApi {
  return {
    addManagedDomain: async (providerId, domain) =>
      requireDeliveryData(
        await addManagedDomain({
          path: { id: providerId },
          body: { domain, auto_manage: true },
        }),
        t
      ),
    enableAutoManage: async (providerId, domain, enabled) => {
      requireDeliveryData(
        await updateManagedDomain({
          path: { provider_id: providerId, domain },
          body: { auto_manage: enabled },
        }),
        t
      )
    },
    verifyManagedDomain: async (providerId, domain) =>
      requireDeliveryData(
        await verifyManagedDomain({
          path: { provider_id: providerId, domain },
        }),
        t
      ),
    removeManagedDomain: (providerId, domain) =>
      noContent(
        removeManagedDomain({ path: { provider_id: providerId, domain } }),
        t
      ),
    createConnector: async () => {
      throw new Error(t('nodesIngress.setup.tunnelNotEnabled'))
    },
    findConnectorByName: async () => undefined,
    getConnector: async () => {
      throw new Error(t('nodesIngress.setup.tunnelNotEnabled'))
    },
    listNodes: async () => requireDeliveryData(await adminListNodes(), t).nodes,
    deleteConnector: async () => {},
    deleteDnsProvider: (id) =>
      noContent(deleteDnsProvider({ path: { id } }), t),
    sleep: (ms, signal) =>
      new Promise((resolve) => {
        const timer = setTimeout(resolve, ms)
        signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(timer)
            resolve()
          },
          { once: true }
        )
      }),
  }
}

export const sdkIngressSetupApi: IngressSetupApi =
  createSdkIngressSetupApi(defaultT)

/** How long to wait for workers to connect before handing over. */
export const CONNECT_TIMEOUT_MS = 180_000
export const POLL_INTERVAL_MS = 2_000

function message(error: unknown, t: TranslateFn = defaultT): string {
  return deliveryError(error, t)
}

/** Remove what a run created, newest first (localized). Never touches anything else. */
export async function runUndoSetup(
  created: SetupCreated,
  api: IngressSetupApi,
  t: TranslateFn = defaultT
): Promise<UndoResult[]> {
  const results: UndoResult[] = []
  const attempt = async (
    what: UndoResult['what'],
    label: string,
    action: () => Promise<void>
  ) => {
    try {
      await action()
      results.push({ what, label, ok: true })
    } catch (error) {
      results.push({ what, label, ok: false, error: message(error, t) })
    }
  }
  if (created.connectorId != null) {
    const id = created.connectorId
    await attempt('connector', t('nodesIngress.setup.undo.connector'), () =>
      api.deleteConnector(id)
    )
  }
  if (created.autoManageEnabled) {
    const { providerId, domain } = created.autoManageEnabled
    await attempt(
      'auto_manage',
      t('nodesIngress.setup.undo.autoManage', { domain }),
      () => api.enableAutoManage(providerId, domain, false)
    )
  }
  if (created.managedDomain) {
    const { providerId, domain } = created.managedDomain
    await attempt(
      'managed_domain',
      t('nodesIngress.setup.undo.managedDomain', { domain }),
      () => api.removeManagedDomain(providerId, domain)
    )
  }
  if (created.providerId != null) {
    const id = created.providerId
    await attempt('provider', t('nodesIngress.setup.undo.provider'), () =>
      api.deleteDnsProvider(id)
    )
  }
  return results
}

/** Remove what a run created, newest first. Never touches anything else. */
export async function undoSetup(
  created: SetupCreated,
  api: IngressSetupApi
): Promise<UndoResult[]> {
  return runUndoSetup(created, api, defaultT)
}

class StepFailure extends Error {}

/** The first step's label (localized): the workers checked, and the control plane. */
export function formatAvailabilityLabel(
  nodes: { id: number; name: string }[],
  t: TranslateFn = defaultT
): string {
  const workers = nodes
    .filter((n) => n.id !== CONTROL_PLANE_NODE_ID)
    .map((n) => n.name)
  const onControlPlane = workers.length < nodes.length
  const controlPlane = t('nodesIngress.setup.controlPlaneName')
  if (!onControlPlane) {
    return t('nodesIngress.setup.availability.workersOnly', {
      workers: workers.join(', '),
    })
  }
  if (workers.length === 0) {
    return t('nodesIngress.setup.availability.controlPlaneOnly', {
      controlPlane,
    })
  }
  return t('nodesIngress.setup.availability.both', {
    controlPlane,
    workers: workers.join(', '),
  })
}

/** The first step's label: the workers checked, and the control plane (single-arg `.map`-safe). */
export function availabilityLabel(
  nodes: { id: number; name: string }[]
): string {
  return formatAvailabilityLabel(nodes, defaultT)
}

/**
 * The first of `chosen` that cannot run a tunnel now, and why (localized).
 * The page's node list can be minutes old, so the run reads it again before it
 * creates anything: a worker that went offline would otherwise fail only at the
 * tunnel, after the domain was added.
 */
export function formatUnavailableWorker(
  chosen: { id: number; name: string }[],
  nodes: Pick<NodeInfoResponse, 'id' | 'name' | 'role' | 'status'>[],
  t: TranslateFn = defaultT
): string | undefined {
  for (const pick of chosen) {
    // The control plane is not in the node list; creating the tunnel says
    // when this server cannot run it.
    if (pick.id === CONTROL_PLANE_NODE_ID) continue
    const node = nodes.find((n) => n.id === pick.id)
    if (!node) {
      return t('nodesIngress.setup.unavailable.removed', { name: pick.name })
    }
    if (node.role !== 'worker') {
      return t('nodesIngress.setup.unavailable.wrongRole', {
        name: node.name,
        role: node.role,
      })
    }
    if (node.status !== 'active') {
      const fix =
        node.status === 'offline'
          ? t('nodesIngress.setup.unavailable.fixOffline', {
              command: START_AGENT_COMMAND,
            })
          : t('nodesIngress.setup.unavailable.fixOther')
      return t('nodesIngress.setup.unavailable.inactive', {
        name: node.name,
        status: node.status,
        fix,
      })
    }
  }
  return undefined
}

export function unavailableWorker(
  chosen: { id: number; name: string }[],
  nodes: Pick<NodeInfoResponse, 'id' | 'name' | 'role' | 'status'>[]
): string | undefined {
  return formatUnavailableWorker(chosen, nodes, defaultT)
}

/**
 * Domain, tunnel, then each worker's connection, reporting every change (localized).
 * A failure undoes what the run created; a worker that is merely slow is
 * not a failure, and the run hands over with everything kept.
 */
export async function runLocalizedTunnelSetup(
  plan: SetupPlan,
  api: IngressSetupApi,
  report: (steps: SetupStep[]) => void,
  options: {
    signal?: AbortSignal
    now?: () => number
    t?: TranslateFn
    locale?: Locale
  } = {}
): Promise<SetupOutcome> {
  const { signal, now = Date.now, t = defaultT, locale = 'en' } = options
  const created: SetupCreated = plan.provider.createdThisRun
    ? { providerId: plan.provider.id }
    : {}
  const steps: SetupStep[] = [
    {
      key: 'account',
      label: t('nodesIngress.setup.step.account', { name: plan.provider.name }),
      status: 'done',
      detail: plan.provider.createdThisRun
        ? t('nodesIngress.setup.step.accountCreated')
        : t('nodesIngress.setup.step.alreadyInTemps'),
    },
    {
      key: 'workers',
      label: formatAvailabilityLabel(plan.nodes, t),
      status: 'pending',
    },
    {
      key: 'domain',
      label: t('nodesIngress.setup.step.domain', { zone: plan.zone }),
      status: 'pending',
    },
    {
      key: 'tunnel',
      label: t('nodesIngress.setup.step.tunnel', {
        name: plan.tunnelName,
        domain: plan.tunnelDomain,
      }),
      status: 'pending',
    },
    ...plan.nodes.map((node) => ({
      key: `node-${node.id}`,
      label: t('nodesIngress.setup.step.nodeConnected', {
        name: formatPickedNodeName(node, t),
      }),
      status: 'pending' as StepStatus,
    })),
  ]
  const set = (key: string, status: StepStatus, detail?: string) => {
    const step = steps.find((s) => s.key === key)
    if (step) {
      step.status = status
      step.detail = detail
    }
    report(steps.map((s) => ({ ...s })))
  }
  const fail = async (key: string, error: string): Promise<SetupOutcome> => {
    set(key, 'failed', error)
    const undo = await runUndoSetup(created, api, t)
    return { kind: 'failed', error, created, undo }
  }
  // Nothing is undone here: the run has changed nothing yet, and an account
  // added with a pasted token stays so the user can fix the worker and retry.
  const stopBeforeChanges = (error: string): SetupOutcome => {
    set('workers', 'failed', error)
    return {
      kind: 'failed',
      error,
      created,
      undo: [],
      stoppedBeforeChanges: true,
    }
  }
  report(steps.map((s) => ({ ...s })))

  // 0. The workers, read again: nothing is created for a tunnel that
  // cannot run.
  set('workers', 'running', t('nodesIngress.setup.step.workersChecking'))
  try {
    const unavailable = formatUnavailableWorker(
      plan.nodes,
      await api.listNodes(),
      t
    )
    if (unavailable) return stopBeforeChanges(unavailable)
  } catch (error) {
    return stopBeforeChanges(message(error, t))
  }
  set('workers', 'done', t('nodesIngress.setup.step.workersConnected'))

  // A page that went away (or a new run) stops this one before it creates
  // anything, so nothing is made without a page to show it and undo it.
  // Past this point the run finishes what it started rather than stopping
  // halfway with a domain and no tunnel.
  if (signal?.aborted) return { kind: 'aborted', created }

  // 1. The domain, managed and verified: a tunnel only takes one.
  set('domain', 'running', t('nodesIngress.setup.step.domainAdding'))
  try {
    let managed = plan.managed
    if (!managed) {
      managed = await api.addManagedDomain(plan.provider.id, plan.zone)
      created.managedDomain = {
        providerId: plan.provider.id,
        domain: plan.zone,
      }
    } else if (!managed.auto_manage) {
      await api.enableAutoManage(plan.provider.id, plan.zone, true)
      created.autoManageEnabled = {
        providerId: plan.provider.id,
        domain: plan.zone,
      }
    }
    if (!managed.verified) {
      set('domain', 'running', t('nodesIngress.setup.step.domainVerifying'))
      const verified = await api.verifyManagedDomain(
        plan.provider.id,
        plan.zone
      )
      if (!verified.verified) {
        throw new StepFailure(
          verified.zone_access_error ??
            verified.verification_error ??
            t('nodesIngress.setup.step.domainVerifyFailed', {
              zone: plan.zone,
            })
        )
      }
    }
    set(
      'domain',
      'done',
      created.managedDomain
        ? t('nodesIngress.setup.step.domainAddedAndVerified')
        : t('nodesIngress.setup.step.alreadyInTemps')
    )
  } catch (error) {
    return fail('domain', message(error, t))
  }

  // 2. The tunnel. A save that fails afterwards still leaves a row, found
  // by its name: the name was free when the run started.
  set('tunnel', 'running', t('nodesIngress.setup.step.tunnelCreating'))
  let connector: ConnectorView
  try {
    connector = await api.createConnector({
      name: plan.tunnelName,
      provider: CLOUDFLARE_TUNNEL_KIND,
      values: { dns_provider_id: plan.provider.id, domain: plan.tunnelDomain },
      // Sent only with one, so a tunnel without a suffix asks exactly what
      // it asked before suffixes existed.
      ...(plan.hostSuffix ? { host_suffix: plan.hostSuffix } : {}),
      node_ids: plan.nodes.map((n) => n.id),
    })
    created.connectorId = connector.id
  } catch (error) {
    try {
      const saved = await api.findConnectorByName(plan.tunnelName)
      if (saved) created.connectorId = saved.id
    } catch {
      // Without the list there is no row we know of to clean up.
    }
    return fail('tunnel', message(error, t))
  }
  if (connector.status === 'error') {
    return fail(
      'tunnel',
      connector.last_error ?? t('nodesIngress.setup.step.tunnelRefused')
    )
  }
  set('tunnel', 'done', t('nodesIngress.setup.step.tunnelCreated'))

  // 3. Each worker picks it up and connects.
  const deadline = now() + CONNECT_TIMEOUT_MS
  for (const node of plan.nodes) {
    set(`node-${node.id}`, 'running', t('nodesIngress.setup.step.nodeWaiting'))
  }
  for (;;) {
    if (signal?.aborted) return { kind: 'aborted', created }
    try {
      connector = await api.getConnector(connector.id)
    } catch (error) {
      // A missed poll is not a failure; the deadline still applies.
      for (const node of plan.nodes) {
        const step = steps.find((s) => s.key === `node-${node.id}`)
        if (step?.status === 'running') {
          set(
            `node-${node.id}`,
            'running',
            t('nodesIngress.setup.step.statusUnavailable', {
              error: message(error, t),
            })
          )
        }
      }
    }
    if (connector.status === 'error') {
      return fail(
        'tunnel',
        connector.last_error ?? t('nodesIngress.setup.step.tunnelRefused')
      )
    }
    let settled = 0
    let connected = 0
    for (const node of plan.nodes) {
      const replica = connector.nodes.find((n) => n.node_id === node.id)
      const key = `node-${node.id}`
      if (!replica) {
        set(
          key,
          'running',
          node.id === CONTROL_PLANE_NODE_ID
            ? t('nodesIngress.setup.step.waitingControlPlane')
            : t('nodesIngress.setup.step.waitingWorker')
        )
        continue
      }
      const state = formatReplicaState(replica, t)
      if (replica.state === 'ready') {
        settled++
        connected++
        const links = replica.ready_connections
        set(
          key,
          'done',
          links
            ? t(
                selectPluralKey(
                  locale,
                  links,
                  'nodesIngress.setup.step.connections.one',
                  'nodesIngress.setup.step.connections.other'
                ),
                { count: formatLocalizedNumber(locale, links) }
              )
            : undefined
        )
      } else if (replica.state === 'refused') {
        settled++
        set(
          key,
          'failed',
          replica.last_error
            ? t('nodesIngress.common.labelWithDetail', {
                label: state.label,
                detail: replica.last_error,
              })
            : state.label
        )
      } else {
        set(
          key,
          'running',
          replica.last_error
            ? t('nodesIngress.common.labelWithDetail', {
                label: state.label,
                detail: replica.last_error,
              })
            : state.label
        )
      }
    }
    if (settled === plan.nodes.length) {
      if (connected > 0) return { kind: 'done', connector, created }
      return failAll(connector)
    }
    if (now() >= deadline) return { kind: 'waiting', connector, created }
    await api.sleep(POLL_INTERVAL_MS, signal)
  }

  async function failAll(view: ConnectorView): Promise<SetupOutcome> {
    const reasons = view.nodes
      .map((n) => n.last_error)
      .filter((r): r is string => !!r)
    const includesControlPlane = plan.nodes.some(
      (n) => n.id === CONTROL_PLANE_NODE_ID
    )
    const error = includesControlPlane
      ? reasons.length > 0
        ? t('nodesIngress.setup.step.noNodeCouldRunWithReasons', {
            reasons: reasons.join('; '),
          })
        : t('nodesIngress.setup.step.noNodeCouldRun')
      : reasons.length > 0
        ? t('nodesIngress.setup.step.noWorkerCouldRunWithReasons', {
            reasons: reasons.join('; '),
          })
        : t('nodesIngress.setup.step.noWorkerCouldRun')
    const undo = await runUndoSetup(created, api, t)
    return { kind: 'failed', error, created, undo }
  }
}

export async function runTunnelSetup(
  plan: SetupPlan,
  api: IngressSetupApi,
  report: (steps: SetupStep[]) => void,
  signal?: AbortSignal,
  now: () => number = Date.now
): Promise<SetupOutcome> {
  return runLocalizedTunnelSetup(plan, api, report, {
    signal,
    now,
    t: defaultT,
    locale: 'en',
  })
}
