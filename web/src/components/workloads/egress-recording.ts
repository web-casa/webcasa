// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Recording a workload's outbound connections, for every kind of workload.
 *
 * The cards in this folder are written once. A page hands them an
 * {@link EgressWorkload}: what the workload is called, and the functions
 * that call its own endpoints. Sandboxes and environments keep their own
 * URLs and permissions; the server answers both with the same types.
 */
export type EgressOutcomeFilter = 'allowed' | 'refused' | 'failed'

export interface EgressRecordingNode {
  node_id: number
  node_name: string
  reason?: string | null
  reason_code?: string | null
  recording: boolean
  setup_path?: string | null
}

export interface EgressRecordingStatus {
  configured: boolean
  enabled: boolean
  logs_path?: string | null
  nodes: EgressRecordingNode[]
  project_id?: number | null
  reason?: string | null
  reason_code?: string | null
  setup_path?: string | null
  workload_id: string
  workload_kind: string
}

export interface EgressActivityRecord {
  bytes_received: number
  bytes_sent: number
  count: number
  duration_ms: number
  host?: string | null
  kind: string
  last_started_at?: string | null
  method?: string | null
  node_name?: string | null
  outcome: string
  path?: string | null
  peer_address?: string | null
  port?: number | null
  reason?: string | null
  relay?: string | null
  span_id?: string | null
  timestamp: string
  trace_id?: string | null
}

export interface EgressActivityPage {
  has_more: boolean
  page: number
  per_page: number
  records: EgressActivityRecord[]
  total: number
  workload_id: string
  workload_kind: string
}

/** Which page of a workload's recorded connections. */
export interface EgressRecordsQuery {
  page: number
  per_page: number
  outcome?: EgressOutcomeFilter
}

/** One workload whose outbound connections can be recorded. */
export interface EgressWorkload {
  /** What it is, for query keys: with `key`, unique across kinds. */
  kind: 'sandbox' | 'environment'
  /** Its identity within its kind, for query keys. */
  key: readonly (string | number)[]
  /** What users call one, in copy: `sandbox`, `environment`. */
  noun: string
  /**
   * What turning recording on means for this kind, when it is more than
   * "from now on": shown under the switch.
   */
  appliesNote?: string
  status: (signal?: AbortSignal) => Promise<EgressRecordingStatus>
  setEnabled: (enabled: boolean) => Promise<EgressRecordingStatus>
  records: (
    query: EgressRecordsQuery,
    signal?: AbortSignal
  ) => Promise<EgressActivityPage>
  /** Queries that show the switch elsewhere, refreshed after a change. */
  invalidates?: readonly (readonly unknown[])[]
}

export const egressStatusKey = (workload: EgressWorkload) =>
  ['egress-recording', workload.kind, ...workload.key] as const

export const egressRecordsKey = (
  workload: EgressWorkload,
  query?: EgressRecordsQuery
) =>
  query === undefined
    ? (['egress-records', workload.kind, ...workload.key] as const)
    : (['egress-records', workload.kind, ...workload.key, query] as const)

function unavailableStatus(
  workloadKind: string,
  workloadId: string
): EgressRecordingStatus {
  return {
    configured: false,
    enabled: false,
    nodes: [],
    reason: 'Outbound connection recording is not enabled in this build.',
    reason_code: 'otel_unavailable',
    workload_id: workloadId,
    workload_kind: workloadKind,
  }
}

function emptyActivityPage(
  workloadKind: string,
  workloadId: string,
  query: EgressRecordsQuery
): EgressActivityPage {
  return {
    has_more: false,
    page: query.page,
    per_page: query.per_page,
    records: [],
    total: 0,
    workload_id: workloadId,
    workload_kind: workloadKind,
  }
}

/** A sandbox, by its public id. */
export function sandboxEgress(sandboxId: string): EgressWorkload {
  return {
    kind: 'sandbox',
    key: [sandboxId],
    noun: 'sandbox',
    status: async () => unavailableStatus('sandbox', sandboxId),
    setEnabled: async () => {
      throw new Error(
        'Outbound connection recording is not enabled in this build.'
      )
    },
    records: async (query) => emptyActivityPage('sandbox', sandboxId, query),
    invalidates: [['sandbox', sandboxId]],
  }
}

/** An environment of a project: every deployment of it, on every node. */
export function environmentEgress(
  projectId: number,
  environmentId: number
): EgressWorkload {
  const workloadId = String(environmentId)
  return {
    kind: 'environment',
    key: [projectId, environmentId],
    noun: 'environment',
    appliesNote:
      'Applies to containers started after it is turned on: redeploy to start recording. Only HTTPS to public destinations goes through the recorder (plain HTTP stays direct, and a proxy the deployment or its image sets is kept), and those requests depend on the recorder on the node being up until the containers started while recording was on are replaced, even after it is turned off.',
    status: async () => unavailableStatus('deployment', workloadId),
    setEnabled: async () => {
      throw new Error(
        'Outbound connection recording is not enabled in this build.'
      )
    },
    records: async (query) =>
      emptyActivityPage('deployment', workloadId, query),
  }
}

/** The node to open when a node is what stops recording. */
export function blockingNodeName(status: EgressRecordingStatus): string {
  return status.nodes.find((node) => !node.recording)?.node_name ?? 'the node'
}

/** What two records look like, for the onboarding state. */
export const EXAMPLE_RECORDS = [
  'CONNECT api.example.com:443 allowed (tunnel, 1.3 KiB sent, 4.5 KiB received, 230 ms)',
  'CONNECT blocked.example.com:443 refused: no_allow_rule',
]

/** What the switch may do: turning recording off is always allowed. */
export function canToggle(
  status: EgressRecordingStatus,
  disabled: boolean
): boolean {
  if (disabled) return false
  return status.enabled || status.configured
}

/** The badge variant of a connection outcome. */
export function outcomeVariant(
  outcome: string
):
  | 'success-subtle'
  | 'destructive-subtle'
  | 'warning-subtle'
  | 'neutral-subtle' {
  switch (outcome) {
    case 'allowed':
      return 'success-subtle'
    case 'refused':
      return 'destructive-subtle'
    case 'failed':
      return 'warning-subtle'
    default:
      return 'neutral-subtle'
  }
}

/**
 * Where a connection went, as the workload asked for it: `CONNECT host:port`
 * for HTTPS, `METHOD host/path` for plain HTTP (never a query string: none
 * is recorded), the relay for a Web.Casa relay.
 */
export function describeDestination(record: {
  kind: string
  host?: string | null
  port?: number | null
  method?: string | null
  path?: string | null
  relay?: string | null
}): string {
  // An IPv6 literal is bracketed, as in a URL authority: otherwise its last
  // group and the port read as one address.
  const host =
    record.host == null
      ? 'unknown host'
      : record.host.includes(':') && !record.host.startsWith('[')
        ? `[${record.host}]`
        : record.host
  const hostPort = record.port == null ? host : `${host}:${record.port}`
  switch (record.kind) {
    case 'tunnel':
      return `CONNECT ${hostPort}`
    case 'forward': {
      const authority =
        record.port == null || record.port === 80 ? host : hostPort
      return `${record.method ?? 'GET'} ${authority}${record.path ?? '/'}`
    }
    case 'relay':
      return `Web.Casa ${record.relay ?? ''} relay`.replace(/\s+/g, ' ')
    default:
      return hostPort
  }
}

/** `230 ms`, `1.4 s`, `2 min 5 s`. */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  const minutes = Math.floor(ms / 60_000)
  const seconds = Math.round((ms % 60_000) / 1000)
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`
}

/**
 * What the activity pager shows for a page. `total` is a recent count, not
 * an exact one (the server reuses it for a short while), while the page's
 * records and `hasMore` are fresh: the pager never shows fewer records than
 * the pages already seen hold, so a later page keeps its way back, a page
 * that says more follow gets a next one, and "Showing X–Y of Z" never runs
 * backwards.
 */
export function activityPages({
  total,
  page,
  pageSize,
  shown,
  hasMore,
}: {
  total: number
  page: number
  pageSize: number
  /** Records on this page. */
  shown: number
  hasMore: boolean
}): { total: number; totalPages: number } {
  const seen = shown > 0 ? (page - 1) * pageSize + shown : 0
  const atLeast = Math.max(total, seen + (hasMore ? 1 : 0))
  return {
    total: atLeast,
    totalPages: Math.max(1, Math.ceil(atLeast / pageSize)),
  }
}

/**
 * The page to go to when a later page came back empty (retention removed
 * its records while it was open): straight to the last page the count
 * still fills, never through every page in between.
 */
export function pageAfterEmpty({
  total,
  page,
  pageSize,
}: {
  total: number
  page: number
  pageSize: number
}): number {
  return Math.max(1, Math.min(page - 1, Math.ceil(total / pageSize)))
}

/**
 * The toast a recording switch answers with. A switch that was stored but
 * whose traffic does not go through the recorder yet (`enabled` but not
 * `configured`, e.g. `not_applied`) is a warning naming why, never
 * "now recorded".
 */
export function toggleToast(next: {
  enabled: boolean
  configured: boolean
  reason?: string | null
}): { kind: 'success' | 'warning'; title: string; description?: string } {
  if (!next.enabled) {
    return {
      kind: 'success',
      title: 'Outbound connections are no longer recorded',
    }
  }
  if (!next.configured) {
    return {
      kind: 'warning',
      title: 'Recording is on, but nothing is recorded yet',
      description: next.reason ?? undefined,
    }
  }
  return { kind: 'success', title: 'Outbound connections are now recorded' }
}
