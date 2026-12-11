// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// What the console says about whether a project's addresses reach their
// audience (ADR 064 D3), and the small decisions the Make it reachable
// page makes from a plan and a run (D4, ADR 069).

export type Audience =
  'public' | 'private' | 'signed_in' | 'tailnet_users' | 'unsupported'
export type GateKind = 'temps' | 'cloudflare_access' | 'unsupported'
export type ReachState = 'reachable' | 'not_reachable' | 'checking' | 'unknown'
export type RunState =
  | 'running'
  | 'succeeded'
  | 'waiting'
  | 'failed'
  | 'interrupted'
  | 'recovering'
  | 'conflict'
  | 'undoing'
  | 'undo_paused'
  | 'undone'
export type Decision = 'keep' | 'overwrite'
export type AddressSource =
  'generated' | 'environment_domain' | 'custom_domain' | 'tunnel_host'
export type AddressKind =
  'custom_domain' | 'tunnel_host' | 'generated' | 'private'
export type ActionKind =
  | 'make_reachable'
  | 'deploy'
  | 'set_dns_record'
  | 'open_ingress'
  | 'open_worker'
  | 'wait'
  | 'run_command'
  | 'serve_privately'
export type FindingKind =
  'plain_http_served' | 'plain_http_not_chosen' | 'plain_http_allowed'
export type FindingLevel = 'info' | 'warning'
export type JournalState = 'pending' | 'done' | 'absent' | 'conflict'
export type PrincipalKind = 'login' | 'tag'
export type EdgeRulePurpose = 'https_redirect' | 'standard_ports'
export type HttpPolicy = 'https_only' | 'allow_http' | 'allow_all'
export type RunStepStatus =
  'pending' | 'running' | 'done' | 'failed' | 'skipped'
export type PlanOptionKind =
  | 'existing_tunnel'
  | 'direct_managed_dns'
  | 'new_tunnel'
  | 'new_tunnel_with_token'
  | 'direct_manual_dns'
  | 'private_worker'
  | 'tailscale_serve'
  | 'tailscale_service'
  | 'tailscale_service_with_credential'
  | 'tunnel_environment_hosts'
export type StepKind =
  | 'check_token'
  | 'save_dns_provider'
  | 'manage_domain'
  | 'create_tunnel'
  | 'wait_for_tunnel'
  | 'attach_domain'
  | 'route_hostname'
  | 'set_dns_record'
  | 'show_dns_record'
  | 'issue_certificate'
  | 'wait_for_publication'
  | 'check_reachability'
  | 'set_audience'
  | 'access_app'
  | 'configure_tailscale_serve'
  | 'save_tailscale_credential'
  | 'define_tailscale_service'
  | 'wait_for_service_approval'
  | 'publish_environment_hosts'
  | 'redirect_to_https'
  | 'standard_ports_only'
  | 'set_http_policy'

export interface FieldChoice {
  label: string
  value: string
  detail?: string | null
}

export type FieldKind =
  | { type: 'text' }
  | { type: 'secret' }
  | { provider_type?: string | null; type: 'dns_provider' }
  | {
      allow_subdomain?: boolean
      provider_field: string
      type: 'managed_domain'
    }
  | { type: 'teams' }
  | { type: 'users' }
  | { choices: FieldChoice[]; type: 'choice' }
  | { type: 'text_list' }

export interface SetupField {
  help?: string | null
  key: string
  kind: FieldKind
  label: string
  placeholder?: string | null
  required: boolean
}

export interface TailnetPrincipal {
  kind: PrincipalKind
  value: string
}

export interface ReachAction {
  command?: string | null
  href?: string | null
  kind: ActionKind
  label: string
}

export interface ReachFinding {
  action?: ReachAction | null
  kind: FindingKind
  level: FindingLevel
  message: string
}

export interface AddressReachability {
  action?: ReachAction | null
  address: string
  audience: Audience
  custom_domain_id?: number | null
  findings?: ReachFinding[]
  network?: string | null
  reason: string
  source: AddressSource
  state: ReachState
  way_in?: string | null
}

export interface PrimaryAddress {
  address: string
  kind: AddressKind
  way_in?: string | null
}

export interface PlanBlocked {
  action?: ReachAction | null
  reason: string
}

export interface WayInChoice {
  kind: PlanOptionKind
  recommended: boolean
  title: string
  way_in: string
}

export interface AudienceChoice {
  audience: Audience
  available: boolean
  blocked?: PlanBlocked | null
  gate?: GateKind | null
  not_offered: PlanBlocked[]
  suggested_address?: string | null
  ways_in: WayInChoice[]
}

export interface PlanStep {
  kind: StepKind
  label: string
}

export interface PlanOption {
  actions: number
  confirmation?: string | null
  description: string
  fields: SetupField[]
  kind: PlanOptionKind
  recommended: boolean
  required_permissions: string[]
  steps: PlanStep[]
  title: string
  warnings: string[]
  way_in: string
}

export interface ReachabilityPlan {
  address?: string | null
  address_error?: string | null
  audience: Audience
  blocked?: PlanBlocked | null
  expires_at?: string | null
  fingerprint?: string | null
  gate?: GateKind | null
  options: PlanOption[]
  plan_id?: string | null
  principals?: TailnetPrincipal[]
}

export interface EnvironmentReachability {
  addresses: AddressReachability[]
  deployed: boolean
  environment_id: number
  environment_name: string
  plan?: ReachabilityPlan | null
  primary_address?: PrimaryAddress | null
  project_id: number
  running_on: string[]
  state: ReachState
  summary: string
}

export type PreviousChoice =
  | { mode: 'automatic' }
  | { mode: 'off' }
  | { connector_id: number; mode: 'tunnel' }

export interface DnsRecordState {
  content: string
  label?: string
  managed?: boolean
  modified_on?: string | null
  provider_id: number
  record_id?: string | null
  record_type: string
  run_id?: number | null
}

export interface AddressAudience {
  audience: Audience
  gate?: GateKind | null
  gate_access?: unknown
  gate_allow?: unknown
  network_range?: string | null
  principals?: TailnetPrincipal[]
  private_listener?: string | null
  private_node_id?: number | null
  private_service?: string | null
  private_via?: string | null
}

export interface ServiceDefinition {
  addrs?: string[]
  comment?: string
  name: string
  ports?: string[]
  tags?: string[]
}

export type Intent =
  | { name: string; type: 'dns_provider' }
  | { domain: string; provider_id: number; type: 'managed_domain' }
  | { domain: string; provider_id: number; type: 'auto_manage_enabled' }
  | { name: string; type: 'connector' }
  | { domain: string; environment_id: number; type: 'custom_domain' }
  | {
      connector_id: number
      hostname: string
      previous: PreviousChoice
      type: 'hostname_choice'
    }
  | { hostname: string; label: string; record_type: string; type: 'dns_record' }
  | {
      after: string
      before: DnsRecordState
      hostname: string
      label: string
      record_type: string
      type: 'dns_change'
    }
  | {
      after: AddressAudience
      before: AddressAudience
      hostname: string
      type: 'address_audience'
    }
  | { domain: string; type: 'certificate' }
  | { hostname: string; name: string; provider_id: number; type: 'access_app' }
  | {
      address_id: string
      hostname: string
      node_id: number
      node_name: string
      service?: string | null
      type: 'tailscale_serve'
    }
  | { name: string; type: 'tailscale_credential' }
  | { marker: string; name: string; tailnet: string; type: 'tailscale_service' }
  | { connector_id: number; name: string; type: 'environment_hosts' }
  | {
      connector_id?: number | null
      hostname: string
      purpose: EdgeRulePurpose
      type: 'edge_rule'
    }
  | {
      after: HttpPolicy
      before?: HttpPolicy | null
      hostname: string
      type: 'http_policy'
    }

export type RunResource = Record<string, unknown> & { type: string }

export interface JournalEntry {
  at: string
  conflict?: string | null
  decision?: Decision | null
  deleting?: boolean
  failed_lookups?: number
  first_miss_at?: string | null
  intent: Intent
  key: string
  next_lookup_at?: string | null
  pending_since?: string | null
  resource?: RunResource | null
  shown_service?: ServiceDefinition | null
  state: JournalState
  tunnel_id?: string | null
  undo_decision?: Decision | null
  unwritten?: boolean
}

export interface RunStep {
  detail?: string | null
  kind: StepKind
  label: string
  status: RunStepStatus
}

export interface UndoResult {
  error?: string | null
  label: string
  ok: boolean
  resource: RunResource
}

export interface RunView {
  address?: string | null
  audience: Audience
  created: RunResource[]
  created_at: string
  environment_id?: number | null
  error?: string | null
  finished_at?: string | null
  id: number
  journal: JournalEntry[]
  live_url?: string | null
  option: string
  plan_id?: string | null
  project_id?: number | null
  state: RunState
  steps: RunStep[]
  undo: UndoResult[]
  updated_at: string
}

export type ReachabilityHeadline =
  | { kind: 'public'; address: string; url: string }
  /** Reachable only from a private network: `network` is `Tailscale` or
   * the range (ADR 064 D7). */
  | { kind: 'private'; address: string; url: string; network: string | null }
  | { kind: 'not_reachable'; reason: string; canFix: boolean }
  | { kind: 'unknown'; reason: string }
  | { kind: 'checking'; reason: string }

/** The address a visitor opens, as a URL. */
export function addressUrl(address: string): string {
  return /^https?:\/\//.test(address) ? address : `https://${address}`
}

/**
 * The best address to show. The backend names the environment's primary
 * address (ADR 068 D4: custom domain, tunnel host, generated host, private
 * address); without one the console falls back to the same order itself.
 */
export function bestAddress(
  addresses: AddressReachability[],
  primary?: string | null
): AddressReachability | undefined {
  const reachable = addresses.filter((a) => a.state === 'reachable')
  const named = primary
    ? reachable.find((a) => a.address.toLowerCase() === primary.toLowerCase())
    : undefined
  return (
    named ??
    reachable.find((a) => a.source === 'custom_domain') ??
    reachable.find((a) => a.source === 'environment_domain') ??
    reachable.find((a) => a.source === 'tunnel_host') ??
    reachable.find((a) => a.audience !== 'private') ??
    reachable[0]
  )
}

/**
 * Where the project bar's Visit button goes. A reachable address comes first
 * (a custom domain before the generated one, as `bestAddress` orders them).
 * Without one, a domain someone configured is still the place to go, since
 * it is where the app is meant to live. Once the check says nothing reaches
 * the environment, its generated address (`localho.st` with no ingress) leads
 * nowhere, so there is no Visit. Until the check answers, the environment's
 * own URL stands in.
 */
export function visitUrl(
  reachability: EnvironmentReachability | undefined,
  mainUrl: string | null | undefined
): string | undefined {
  if (reachability) {
    const best = bestAddress(
      reachability.addresses,
      reachability.primary_address?.address
    )
    if (best) return addressUrl(best.address)
    const configured =
      reachability.addresses.find((a) => a.source === 'custom_domain') ??
      reachability.addresses.find((a) => a.source === 'environment_domain') ??
      reachability.addresses.find((a) => a.source === 'tunnel_host')
    if (configured) return addressUrl(configured.address)
    if (reachability.state === 'not_reachable') return undefined
  }
  return mainUrl ?? undefined
}

/** The header line: "Public at …" or "Not reachable yet — <reason>". */
export function reachabilityHeadline(
  reachability: EnvironmentReachability
): ReachabilityHeadline {
  const best = bestAddress(
    reachability.addresses,
    reachability.primary_address?.address
  )
  if (best?.audience === 'private')
    return {
      kind: 'private',
      address: best.address,
      url: addressUrl(best.address),
      network: best.network ?? null,
    }
  if (best)
    return {
      kind: 'public',
      address: best.address,
      url: addressUrl(best.address),
    }
  if (reachability.state === 'checking')
    return { kind: 'checking', reason: reachability.summary }
  if (reachability.state === 'unknown')
    return { kind: 'unknown', reason: reachability.summary }
  return {
    kind: 'not_reachable',
    reason: reachability.summary,
    canFix: (reachability.plan?.options.length ?? 0) > 0,
  }
}

const DNS_PROVIDER_LABELS: Record<string, string> = {
  cloudflare: 'Cloudflare',
  bunny: 'bunny.net',
  namecheap: 'Namecheap',
  route53: 'Route 53',
  digitalocean: 'DigitalOcean',
  gcp: 'Google Cloud DNS',
  azure: 'Azure DNS',
}

/** A DNS provider type in words; empty for "any type". */
export function dnsProviderTypeLabel(
  providerType: string | null | undefined
): string {
  if (!providerType) return ''
  return DNS_PROVIDER_LABELS[providerType.toLowerCase()] ?? providerType
}

/** Where to connect a DNS provider of `providerType`, coming back to `back`. */
export function dnsProviderSetupPath(
  providerType: string | null | undefined,
  back: string
): string {
  const params = new URLSearchParams()
  if (providerType) params.set('provider', providerType.toLowerCase())
  params.set('return', back)
  return `/dns-providers/add?${params.toString()}`
}

const CDN_LABELS: Record<string, string> = {
  cloudflare: 'Cloudflare',
  bunny: 'bunny.net',
}

/** How traffic gets in, in words. */
export function wayInLabel(wayIn: string | null | undefined): string {
  if (!wayIn) return 'No way in yet'
  if (wayIn === 'direct') return 'Direct'
  if (wayIn === 'tunnel:new') return 'A new tunnel'
  if (wayIn === 'forwarded') return 'Through a proxy'
  const [kind, name] = wayIn.split(':', 2)
  if (kind === 'tunnel') return `Tunnel ${name}`
  if (kind === 'cdn') return `Through ${CDN_LABELS[name] ?? name}`
  if (kind === 'private') return `Private listener on ${name}`
  if (kind === 'direct')
    return name === 'control-plane' ? 'This server' : `Straight to ${name}`
  return wayIn
}

/**
 * Who an address is for and how they get in. An unknown address has no way in
 * on record, which does not mean it has none, so it is not said to lack one.
 */
export function addressAccessLabel(
  address: Pick<
    AddressReachability,
    'audience' | 'network' | 'state' | 'way_in'
  >
): string {
  const audience = audienceLabel(address)
  return address.state === 'unknown' && !address.way_in
    ? audience
    : `${audience} · ${wayInLabel(address.way_in)}`
}

/**
 * For the private option: the warning that its public DNS record reveals
 * the name and the internal address, shown before Create.
 */
export function privateDnsWarning(option: PlanOption): string | null {
  if (option.kind !== 'private_worker') return null
  return option.warnings.find((w) => w.includes('public DNS record')) ?? null
}

/**
 * Who an address is for, as the Domains list says it: a private one names
 * its network, `Tailscale` or the range (ADR 064 D7).
 */
export function audienceLabel(
  address: Pick<AddressReachability, 'audience' | 'network'>
): string {
  if (address.audience !== 'private') return AUDIENCE_LABELS[address.audience]
  const network = address.network
  if (!network) return 'Private'
  return network === 'Tailscale' || network === '100.64.0.0/10'
    ? 'Private: Tailscale only'
    : `Private: ${network} only`
}

export const AUDIENCE_LABELS: Record<AddressReachability['audience'], string> =
  {
    public: 'Anyone',
    private: 'My network',
    signed_in: 'Signed-in people',
    tailnet_users: 'Listed tailnet users',
    unsupported: 'Set by a newer Web.Casa',
  }

/**
 * The run is still doing something (or Web.Casa is recovering it after a
 * restart); keep polling it.
 */
export function isActiveRun(state: RunState): boolean {
  return state === 'running' || state === 'undoing' || state === 'recovering'
}

/**
 * Whether the run left something that undo would remove. `created` is the
 * journal's done entries; undo marks what it removes, so it shrinks.
 */
export function canUndoRun(run: RunView): boolean {
  if (isActiveRun(run.state) || run.state === 'undone') return false
  // Undo is paused at a conflict: deciding it carries undo on.
  if (run.state === 'undo_paused') return false
  if (run.journal?.some((e) => e.state === 'pending')) return false
  return run.created.length > 0
}

/**
 * The journal entries waiting for the user's decision (ADR 064 D4): while
 * going forward every one in conflict; while undo is paused, the ones undo
 * stopped at (a conflict found before writing has nothing to put back).
 */
export function conflictsToDecide(run: RunView): JournalEntry[] {
  if (run.state !== 'conflict' && run.state !== 'undo_paused') return []
  return (run.journal ?? []).filter(
    (e) => e.state === 'conflict' && (run.state === 'conflict' || !e.unwritten)
  )
}

/** What a journal entry is about, in a few words. */
export function conflictSubject(entry: JournalEntry): string {
  const intent = entry.intent
  switch (intent.type) {
    case 'dns_record':
    case 'dns_change':
      return `The ${intent.record_type} record for ${intent.hostname}`
    case 'connector':
      return `Tunnel ${intent.name}`
    case 'access_app':
      return `Cloudflare Access app ${intent.name}`
    case 'edge_rule':
      return intent.purpose === 'https_redirect'
        ? `The Cloudflare redirect rule for ${intent.hostname}`
        : `The Cloudflare port rule for ${intent.hostname}`
    case 'tailscale_serve':
      return `${intent.hostname} on ${intent.node_name}`
    case 'tailscale_service':
      return `Tailscale Service \`${intent.name}\``
    default:
      return 'This step'
  }
}

export interface ConflictChoice {
  decision: Decision
  label: string
}

/**
 * The answers to one conflict. Undo never deletes a DNS record this run did
 * not write, so a created record someone changed can only be left; nor a
 * Serve handler on a worker.
 */
export function conflictChoices(
  entry: JournalEntry,
  undoing: boolean
): ConflictChoice[] {
  const type = entry.intent.type
  if (!undoing)
    return [
      { decision: 'keep', label: 'Keep their value' },
      { decision: 'overwrite', label: 'Let Web.Casa set it' },
    ]
  if (type === 'connector')
    return [
      { decision: 'keep', label: 'Keep the tunnel' },
      { decision: 'overwrite', label: 'Remove it anyway' },
    ]
  // ADR 065 D9: an Access app someone edited is kept unless they say so.
  if (type === 'access_app')
    return [
      { decision: 'keep', label: 'Keep the app' },
      { decision: 'overwrite', label: 'Delete it anyway' },
    ]
  // ADR 070 D2: a Cloudflare rule someone edited is kept unless they say so.
  if (type === 'edge_rule')
    return [
      { decision: 'keep', label: 'Keep the rule' },
      { decision: 'overwrite', label: 'Delete it anyway' },
    ]
  if (type === 'dns_record') return [{ decision: 'keep', label: 'Leave it' }]
  // ADR 065 D4: Web.Casa never removes Serve configuration it did not write.
  if (type === 'tailscale_serve')
    return [{ decision: 'keep', label: 'Leave the worker as it is' }]
  // ADR 065 D4: a Service is deleted only when a person confirms what undo
  // showed; deleting it needs a recent password or passkey confirmation.
  if (type === 'tailscale_service')
    return [
      { decision: 'keep', label: 'Keep it' },
      { decision: 'overwrite', label: 'Delete it' },
    ]
  return [
    { decision: 'keep', label: 'Keep their value' },
    { decision: 'overwrite', label: 'Restore what was there before' },
  ]
}

/** A waiting or interrupted run carries on from its first unfinished step. */
export function canResumeRun(run: RunView): boolean {
  if (run.state !== 'waiting' && run.state !== 'interrupted') return false
  return !run.journal?.some((e) => e.state === 'pending')
}

/**
 * Whether resuming needs the Cloudflare token again: the run had not saved
 * the account yet, and the token is never stored before that.
 */
export function resumeNeedsToken(run: RunView): boolean {
  return run.steps.some(
    (s) =>
      s.kind === 'save_dns_provider' &&
      s.status !== 'done' &&
      s.status !== 'skipped'
  )
}

/**
 * Whether resuming needs the Tailscale OAuth client again (ADR 065 D2): the
 * run had not saved it, and it is never stored before that.
 */
export function resumeNeedsTailscaleCredential(run: RunView): boolean {
  return run.steps.some(
    (s) =>
      s.kind === 'save_tailscale_credential' &&
      s.status !== 'done' &&
      s.status !== 'skipped'
  )
}

/** What resuming asks for a Tailscale OAuth client, keyed as the server reads it. */
export const TAILSCALE_RESUME_FIELDS: ReadonlyArray<{
  key: string
  label: string
  secret: boolean
  required: boolean
  placeholder?: string
}> = [
  {
    key: 'tailscale_client_id',
    label: 'Tailscale OAuth client ID',
    secret: false,
    required: true,
  },
  {
    key: 'tailscale_client_secret',
    label: 'Tailscale OAuth client secret',
    secret: true,
    required: true,
  },
  {
    key: 'tailscale_tailnet',
    label: 'Tailnet',
    secret: false,
    required: false,
    placeholder: "- (the OAuth client's own tailnet)",
  },
]

/**
 * The new plan a refused apply carries (409, ADR 064 D4): the cluster
 * changed since the plan was made, so nothing was created and this is the
 * plan to review instead.
 */
export function stalePlan(error: unknown): ReachabilityPlan | null {
  if (!error || typeof error !== 'object') return null
  const plan = (error as { plan?: unknown }).plan
  if (!plan || typeof plan !== 'object') return null
  return Array.isArray((plan as { options?: unknown }).options)
    ? (plan as ReachabilityPlan)
    : null
}

/**
 * Whether the plan on screen is the one for the address typed now, so it can
 * be applied. Not while the typed address is still settling (`requested` is
 * its debounced value, which keys the plan query) or while the plan for it is
 * loading (the previous one is shown as placeholder data): applying then
 * would pair the old `plan_id` with the new address, and the server refuses
 * that as stale.
 */
export function planIsCurrent({
  typed,
  requested,
  placeholder,
}: {
  typed: string
  requested: string
  placeholder: boolean
}): boolean {
  return !placeholder && typed.trim() === requested
}

/** The option to preselect: the recommended one, else the first. */
export function defaultOption(options: PlanOption[]): PlanOption | undefined {
  return options.find((o) => o.recommended) ?? options[0]
}

/**
 * Answers for the apply request, from the form's text values. DNS provider
 * fields carry the provider id as a number; team and user fields (who may
 * sign in, ADR 065 D7) are kept in the form as comma-separated ids and sent
 * as a list of numbers; text list fields as a list of strings. Blank answers
 * are left out.
 */
export function applyValues(
  fields: SetupField[],
  answers: Record<string, string>,
  address: string | null | undefined
): Record<string, string | number | number[] | string[]> {
  const values: Record<string, string | number | number[] | string[]> = {}
  const asked = new Set(fields.map((f) => f.key))
  if (!asked.has('address') && address) values.address = address
  for (const field of fields) {
    const answer = answers[field.key]?.trim()
    if (!answer) continue
    if (field.kind.type === 'teams' || field.kind.type === 'users') {
      const ids = idList(answer)
      if (ids.length > 0) values[field.key] = ids
      continue
    }
    if (field.kind.type === 'text_list') {
      const items = textList(answer)
      if (items.length > 0) values[field.key] = items
      continue
    }
    values[field.key] =
      field.kind.type === 'dns_provider' && /^\d+$/.test(answer)
        ? Number(answer)
        : answer
  }
  return values
}

/** Comma-separated ids, as the team and user pickers store them. */
export function idList(value: string | undefined): number[] {
  return [
    ...new Set(
      (value ?? '')
        .split(',')
        .map((part) => part.trim())
        .filter((part) => /^\d+$/.test(part))
        .map(Number)
        .filter((id) => id > 0)
    ),
  ]
}

/** One value per line or comma, blanks dropped. */
export function textList(value: string | undefined): string[] {
  return [
    ...new Set(
      (value ?? '')
        .split(/[\n,]/)
        .map((part) => part.trim())
        .filter(Boolean)
    ),
  ]
}

/** Toggle `id` in a comma-separated id list. */
export function toggleId(value: string | undefined, id: number): string {
  const ids = idList(value)
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
  return next.join(',')
}

/** The required fields still unanswered, by label. */
export function missingAnswers(
  fields: SetupField[],
  answers: Record<string, string>
): string[] {
  return fields
    .filter((f) => f.required && !answers[f.key]?.trim())
    .map((f) => f.label)
}

export interface CertificateChoices {
  /** HTTP-01 is listed: always, except for a wildcard. */
  showHttp01: boolean
  /** The choice labelled Recommended, if any. */
  recommended: 'tunnel' | 'http-01' | 'dns-01' | null
  /** Why HTTP-01 may not work here. */
  http01Note: string | null
}

/**
 * Which certificate methods Add Domain offers. HTTP-01 is only recommended
 * when a direct ingress takes port 80 (ADR 064 D4). It stays listed when
 * Web.Casa sees none: port forwarding or a load balancer can bring port 80 to
 * a server that listens elsewhere, which Web.Casa cannot see from inside.
 */
export function certificateChoices({
  coveringTunnels,
  wildcard,
  http01Available,
}: {
  coveringTunnels: number
  wildcard: boolean
  http01Available: boolean | undefined
}): CertificateChoices {
  const recommended =
    coveringTunnels > 0
      ? 'tunnel'
      : wildcard
        ? 'dns-01'
        : http01Available === true
          ? 'http-01'
          : // Nothing answers publicly on port 80: DNS-01 is the method that
            // surely works. HTTP-01 stays listed, since port forwarding or a
            // private CA can still reach this server.
            http01Available === false
            ? 'dns-01'
            : null
  return {
    showHttp01: !wildcard,
    recommended,
    http01Note:
      !wildcard && coveringTunnels === 0 && http01Available === false
        ? 'Web.Casa does not see a public listener on port 80. HTTP-01 works only if port 80 reaches this server, for example through port forwarding; otherwise use DNS-01 or a tunnel.'
        : null,
  }
}

/** The gate in front of a signed-in address (ADR 065 D7, D9). */
export type SignInGate = 'temps' | 'cloudflare_access'

export const SIGN_IN_GATES: ReadonlyArray<{
  value: SignInGate
  label: string
  help: string
}> = [
  {
    value: 'temps',
    label: 'Web.Casa sign-in',
    help: 'People with access to this project sign in with their Web.Casa account.',
  },
  {
    value: 'cloudflare_access',
    label: 'Cloudflare Access',
    help: 'Your Cloudflare Access policies decide who gets in. Works only through a Cloudflare tunnel.',
  },
]

/** The gate a plan asks for: only a signed-in address has one. */
export function planGate(
  audience: string,
  gate: SignInGate
): SignInGate | null {
  return audience === 'signed_in' ? gate : null
}

/**
 * Why a Cloudflare Access option cannot be applied yet: a new Access app
 * needs at least one email address or domain to let in. `null` when the
 * option creates no app, or when someone is named.
 */
export function accessPolicyMissing(
  fields: SetupField[],
  answers: Record<string, string>
): string | null {
  const asks = fields.some(
    (f) => f.key === 'access_emails' || f.key === 'access_email_domains'
  )
  if (!asks) return null
  if (
    textList(answers.access_emails).length > 0 ||
    textList(answers.access_email_domains).length > 0
  )
    return null
  return 'Say who Cloudflare Access lets in: at least one email address or email domain.'
}

/** The most entries one address may list, as the server bounds it. */
export const MAX_PRINCIPALS = 64

/**
 * Who a `tailnet_users` address admits, from what the user typed: entries
 * separated by commas, spaces or new lines; `tag:<name>` is a tag and
 * `<user>@<domain>` a login (ADR 065 D6). Values are ASCII-lower-cased,
 * sorted and deduplicated the way the server stores them; anything that is
 * neither is returned in `invalid` rather than guessed at. The server
 * checks the list again.
 */
export function parsePrincipals(text: string): {
  principals: TailnetPrincipal[]
  invalid: string[]
} {
  const seen = new Set<string>()
  const principals: TailnetPrincipal[] = []
  const invalid: string[] = []
  for (const entry of text.split(/[\s,]+/)) {
    if (!entry) continue
    const value = entry.replace(/[A-Z]/g, (c) => c.toLowerCase())
    const principal = principalOf(value)
    if (!principal) {
      invalid.push(entry)
      continue
    }
    const key = `${principal.kind}:${principal.value}`
    if (seen.has(key)) continue
    seen.add(key)
    principals.push(principal)
  }
  principals.sort((a, b) =>
    a.kind === b.kind
      ? a.value < b.value
        ? -1
        : a.value > b.value
          ? 1
          : 0
      : a.kind === 'login'
        ? -1
        : 1
  )
  return { principals, invalid }
}

function principalOf(value: string): TailnetPrincipal | null {
  if (value.startsWith('tag:')) {
    const name = value.slice(4)
    return name.length <= 64 && /^[a-z0-9][a-z0-9-]*$/.test(name)
      ? { kind: 'tag', value }
      : null
  }
  const at = value.indexOf('@')
  const ok =
    value.length <= 320 &&
    at > 0 &&
    at < value.length - 1 &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(value)
  return ok ? { kind: 'login', value } : null
}
