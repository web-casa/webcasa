// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  formatLocalizedDate,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'
import { readFailureServerDetail } from '@/lib/read-failure'
import type { RestoreRunView } from '@/api/client/types.gen'
import { withHttpStatus } from '@/components/nodes/node-eviction'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

// Pure state logic for the service restore page. Everything here is
// deterministic and React-free so the page's loading, error and run-tracking
// decisions can be tested without rendering it.

// ----- Query errors ----------------------------------------------------------

/**
 * Why a read failed, as far as the user is concerned:
 * - `forbidden`: 401/403, the session expired or the account lacks access.
 * - `not_found`: 404, the resource no longer exists or the link is wrong.
 * - `unavailable`: 5xx, a network failure, or anything else. The resource may
 *   well exist; the API just could not answer.
 */
export type QueryErrorKind = 'forbidden' | 'not_found' | 'unavailable'

/**
 * Normalise what the generated client hands back on failure into a plain
 * object that carries the HTTP status. The client throws only the Problem
 * body, which has no `status`, and a network failure surfaces as a
 * `TypeError` whose message is not enumerable, so both are flattened here.
 */
export function toQueryError(
  error: unknown,
  status: number | undefined
): Record<string, unknown> {
  if (error instanceof Error) {
    return withHttpStatus(
      {
        title: error.name,
        detail: error.message,
        network: status === undefined,
      },
      status
    )
  }
  return withHttpStatus(error, status)
}

/** The HTTP status a failed read carried, if any. */
export function queryErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined
  const status = (error as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

const FORBIDDEN_TITLES = new Set([
  'Unauthorized',
  'Authentication Required',
  'Forbidden',
  'Insufficient Permissions',
])

export function classifyQueryError(error: unknown): QueryErrorKind {
  const status = queryErrorStatus(error)
  if (status === 401 || status === 403) return 'forbidden'
  if (status === 404) return 'not_found'
  if (status !== undefined) return 'unavailable'
  // No status: a Problem body thrown by a code path that did not attach one.
  // The title is the only other reliable signal (see the QueryCache handler
  // in App.tsx), so fall back to it before assuming an outage.
  const title =
    error && typeof error === 'object'
      ? (error as { title?: unknown }).title
      : undefined
  if (typeof title === 'string') {
    if (FORBIDDEN_TITLES.has(title)) return 'forbidden'
    if (/not found/i.test(title)) return 'not_found'
  }
  return 'unavailable'
}

/**
 * Retry only reads that might succeed on a second attempt. A 403 or 404 will
 * not change by asking again, and retrying them only delays the explanation
 * the user needs.
 */
export function shouldRetryRead(
  failureCount: number,
  error: unknown,
  maxRetries = 2
): boolean {
  return (
    classifyQueryError(error) === 'unavailable' && failureCount < maxRetries
  )
}

// ----- Page load state (#1238) ---------------------------------------------

/** The slice of a React Query result the load-state helpers need. */
export interface QueryStateLike<T = unknown> {
  status: 'pending' | 'error' | 'success'
  data: T | undefined
  error: unknown
}

export type SectionState =
  | { kind: 'loading' }
  | { kind: 'error'; errorKind: QueryErrorKind }
  | { kind: 'ready' }

/**
 * A query that has data is usable even if its latest refresh failed: a
 * background failure must not replace content with an error. A settled
 * failure without data is an error, never a loading state.
 */
export function sectionState(query: QueryStateLike): SectionState {
  if (query.data !== undefined) return { kind: 'ready' }
  if (query.status === 'error')
    return { kind: 'error', errorKind: classifyQueryError(query.error) }
  return { kind: 'loading' }
}

export type SourcesState =
  | { kind: 'loading' }
  | { kind: 'error'; errorKind: QueryErrorKind }
  | { kind: 'empty' }
  | { kind: 'ready' }

/** A failed source list is an error, never "no sources". */
export function sourcesState(
  query: QueryStateLike<readonly unknown[]>
): SourcesState {
  const section = sectionState(query)
  if (section.kind !== 'ready') return section
  return (query.data?.length ?? 0) === 0 ? { kind: 'empty' } : { kind: 'ready' }
}

/** Copy for a failed read of the target database itself. */
export function serviceLoadErrorCopy(
  kind: QueryErrorKind,
  t: TranslateFn = defaultT
): {
  title: string
  description: string
} {
  switch (kind) {
    case 'forbidden':
      return {
        title: t('serviceRestore.loadError.service.forbiddenTitle'),
        description: t('serviceRestore.loadError.service.forbiddenDescription'),
      }
    case 'not_found':
      return {
        title: t('serviceRestore.loadError.service.notFoundTitle'),
        description: t('serviceRestore.loadError.service.notFoundDescription'),
      }
    case 'unavailable':
      return {
        title: t('serviceRestore.loadError.service.unavailableTitle'),
        description: t(
          'serviceRestore.loadError.service.unavailableDescription'
        ),
      }
  }
}

/** Copy for a failed read of a supporting resource (`subject`, lower case). */
export function sectionLoadErrorCopy(
  subject: string,
  kind: QueryErrorKind,
  t: TranslateFn = defaultT
): string {
  switch (kind) {
    case 'forbidden':
      return t('serviceRestore.loadError.section.forbidden', { subject })
    case 'not_found':
      return t('serviceRestore.loadError.section.notFound', { subject })
    case 'unavailable':
      return t('serviceRestore.loadError.section.unavailable', { subject })
  }
}

export interface RestoreGate {
  enabled: boolean
  /** Why the restore controls are disabled, when they are. */
  reason?: string
  /** Which read has to be retried to lift the gate. */
  retry?: 'capabilities' | 'active_runs'
}

/**
 * Restore controls stay disabled until the server has said which modes this
 * database supports and that no restore is already running on it. Lost or
 * pending knowledge is never treated as permission to start a destructive
 * operation.
 */
export function restoreGate(
  capabilities: SectionState,
  activeRuns: SectionState,
  t: TranslateFn = defaultT
): RestoreGate {
  if (capabilities.kind === 'error')
    return {
      enabled: false,
      reason: sectionLoadErrorCopy(
        t('serviceRestore.loadError.subject.restoreOptions'),
        capabilities.errorKind,
        t
      ),
      retry: 'capabilities',
    }
  if (activeRuns.kind === 'error')
    return {
      enabled: false,
      reason: t('serviceRestore.gate.activeRunsError', {
        detail: sectionLoadErrorCopy(
          t('serviceRestore.loadError.subject.restoreHistory'),
          activeRuns.errorKind,
          t
        ),
      }),
      retry: 'active_runs',
    }
  if (capabilities.kind === 'loading')
    return {
      enabled: false,
      reason: t('serviceRestore.gate.checkingCapabilities'),
    }
  if (activeRuns.kind === 'loading')
    return {
      enabled: false,
      reason: t('serviceRestore.gate.checkingActiveRuns'),
    }
  return { enabled: true }
}

// ----- Restore runs (#1237) --------------------------------------------------

export const PHASES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'prepare', label: 'Prepare' },
  // Engines that stage the backup locally (PostgreSQL WAL-G, MongoDB
  // archives) download it here, before writing anything; it stays cancellable.
  { id: 'download', label: 'Download backup' },
  { id: 'provision', label: 'Provision' },
  // A service on a worker node whose agent already runs its maximum of
  // backups and restores: nothing has run yet, and it stays cancellable.
  { id: 'waiting_for_node', label: 'Wait for the node' },
  { id: 'restore', label: 'Restore data' },
  { id: 'recover', label: 'Recover WAL' },
  // A restore on a worker node whose outcome Temps cannot establish (the node
  // is unreachable, or has no record of it): the run keeps the database held
  // until the node answers or an operator releases it.
  { id: 'outcome_unknown', label: 'Confirm the outcome with the node' },
  { id: 'verify', label: 'Verify' },
  { id: 'completed', label: 'Completed' },
]

const PHASE_LABEL_KEYS = {
  prepare: 'restoreTracking.phase.prepare',
  download: 'restoreTracking.phase.download',
  provision: 'restoreTracking.phase.provision',
  waiting_for_node: 'restoreTracking.phase.waiting_for_node',
  restore: 'restoreTracking.phase.restore',
  recover: 'restoreTracking.phase.recover',
  outcome_unknown: 'restoreTracking.phase.outcome_unknown',
  verify: 'restoreTracking.phase.verify',
  completed: 'restoreTracking.phase.completed',
} as const

export function getRestorePhaseLabel(
  phase: string,
  t: TranslateFn = defaultT
): string {
  const key = Object.prototype.hasOwnProperty.call(PHASE_LABEL_KEYS, phase)
    ? PHASE_LABEL_KEYS[phase as keyof typeof PHASE_LABEL_KEYS]
    : undefined
  return key ? t(key) : phase
}

export function getRestorePhases(
  t: TranslateFn = defaultT
): ReadonlyArray<{ id: string; label: string }> {
  return PHASES.map((phase) => ({
    id: phase.id,
    label: getRestorePhaseLabel(phase.id, t),
  }))
}

export function phaseLabel(phase: string, t: TranslateFn = defaultT): string {
  return getRestorePhaseLabel(phase, t)
}

export type TerminalOutcome =
  'completed' | 'failed' | 'cancelled' | 'interrupted'

const TERMINAL_STATUSES: ReadonlySet<string> = new Set<TerminalOutcome>([
  'completed',
  'failed',
  'cancelled',
  'interrupted',
])

export function terminalOutcome(status: string): TerminalOutcome | null {
  return TERMINAL_STATUSES.has(status) ? (status as TerminalOutcome) : null
}

export function isActiveRunStatus(status: string): boolean {
  return status === 'pending' || status === 'running'
}

/** Problem type the server uses for "this service already has a restore running". */
export const RESTORE_ALREADY_ACTIVE_TYPE =
  'https://web.casa/probs/restore-already-active'
const LEGACY_RESTORE_ALREADY_ACTIVE_TYPE =
  'https://temps.sh/probs/restore-already-active'

/**
 * `?run=` from the URL: `null` when absent, `'invalid'` when present but not
 * a run id (treated as a run that does not exist), otherwise the id.
 */
export function parseRunParam(raw: string | null): number | 'invalid' | null {
  if (raw === null || raw === '') return null
  if (!/^\d+$/.test(raw)) return 'invalid'
  const id = Number(raw)
  return Number.isSafeInteger(id) && id > 0 ? id : 'invalid'
}

/**
 * The run to reattach to when the URL has none: the newest pending/running
 * run for this service. The server lists runs newest first.
 */
export function pickActiveRun(
  runs: readonly RestoreRunView[] | undefined
): RestoreRunView | undefined {
  return runs?.find((run) => isActiveRunStatus(run.status))
}

/**
 * When a start request was refused because a restore is already running,
 * the run to follow instead. `undefined` means "not that conflict"; `null`
 * means the conflict was reported without a usable run id.
 */
export function activeRestoreConflict(
  error: unknown
): number | null | undefined {
  if (!error || typeof error !== 'object') return undefined
  const problem = error as {
    type?: unknown
    active_restore_run_id?: unknown
    extensions?: { active_restore_run_id?: unknown } | null
  }
  if (
    problem.type !== RESTORE_ALREADY_ACTIVE_TYPE &&
    problem.type !== LEGACY_RESTORE_ALREADY_ACTIVE_TYPE
  )
    return undefined
  const raw =
    problem.active_restore_run_id ?? problem.extensions?.active_restore_run_id
  const id = typeof raw === 'string' ? Number(raw) : raw
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0
    ? id
    : null
}

/** How this page came to be following a run, when that is worth saying. */
export type AttachReason = 'reattached' | 'already_active'

/**
 * The attach reason is kept in the history entry's state (next to `?run=`),
 * so it survives the URL update and a reload without extra React state.
 */
export interface RestoreLocationState {
  restoreAttach?: AttachReason
}

export function attachReasonFromLocationState(
  state: unknown
): AttachReason | undefined {
  if (!state || typeof state !== 'object') return undefined
  const reason = (state as RestoreLocationState).restoreAttach
  return reason === 'reattached' || reason === 'already_active'
    ? reason
    : undefined
}

export type RunTrackingView =
  | { kind: 'attaching' }
  | { kind: 'tracking'; run: RestoreRunView; confirmedAt: number }
  | {
      kind: 'terminal'
      run: RestoreRunView
      outcome: TerminalOutcome
      confirmedAt: number
    }
  | {
      kind: 'stale' | 'forbidden' | 'not_found'
      lastRun?: RestoreRunView
      confirmedAt?: number
    }

export interface RunQueryLike {
  isError: boolean
  error: unknown
  data: RestoreRunView | undefined
  /** React Query's `dataUpdatedAt`: when `data` was last confirmed (ms). */
  dataUpdatedAt: number
}

/**
 * What the run panel should show. A failed status read never reads as the
 * restore failing or stopping: only a terminal status from the server does.
 */
export function deriveRunTracking(
  runId: number | 'invalid',
  query: RunQueryLike
): RunTrackingView {
  if (runId === 'invalid') return { kind: 'not_found' }
  const run = query.data && query.data.id === runId ? query.data : undefined
  const confirmedAt =
    run && query.dataUpdatedAt > 0 ? query.dataUpdatedAt : undefined
  if (run) {
    const outcome = terminalOutcome(run.status)
    if (outcome)
      return {
        kind: 'terminal',
        run,
        outcome,
        confirmedAt: confirmedAt ?? 0,
      }
  }
  if (query.isError) {
    const errorKind = classifyQueryError(query.error)
    return {
      kind: errorKind === 'unavailable' ? 'stale' : errorKind,
      lastRun: run,
      confirmedAt,
    }
  }
  if (run) return { kind: 'tracking', run, confirmedAt: confirmedAt ?? 0 }
  return { kind: 'attaching' }
}

/**
 * Poll every 2s while a run is active, back off while the API is failing, and
 * stop once the run is terminal or the server says it does not exist. A
 * permission failure stops too: a 401 sends the user to sign in, and the run
 * id in the URL resumes tracking afterwards.
 */
export function runPollInterval(
  data: RestoreRunView | undefined,
  error: unknown,
  isError: boolean
): number | false {
  if (data && terminalOutcome(data.status)) return false
  if (isError) {
    return classifyQueryError(error) === 'unavailable' ? 5000 : false
  }
  return 2000
}

export type TimeFormatter = (epochMs: number) => string

export function createConfirmedTimeFormatter(locale: Locale): TimeFormatter {
  return (epochMs) => formatLocalizedDate(locale, epochMs, 'dateTimeSeconds')
}

export const formatConfirmedTime: TimeFormatter =
  createConfirmedTimeFormatter('en')

/** "Last confirmed phase: Restore data, Oct 12, 2026, 2:03:12 PM." or an honest "nothing yet". */
export function lastConfirmedSentence(
  lastRun: RestoreRunView | undefined,
  confirmedAt: number | undefined,
  formatTime?: TimeFormatter,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  if (!lastRun || confirmedAt === undefined)
    return t('restoreTracking.problem.noStatusConfirmed')
  const formatter = formatTime ?? createConfirmedTimeFormatter(locale)
  return t('restoreTracking.problem.lastConfirmed', {
    phase: getRestorePhaseLabel(lastRun.phase, t),
    time: formatter(confirmedAt),
  })
}

/** Headline and body for a run whose status cannot currently be read. */
export function runTrackingProblemCopy(
  view: Extract<RunTrackingView, { kind: 'stale' | 'forbidden' | 'not_found' }>,
  formatTime?: TimeFormatter,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): { title: string; description: string } {
  const last = lastConfirmedSentence(
    view.lastRun,
    view.confirmedAt,
    formatTime,
    t,
    locale
  )
  switch (view.kind) {
    case 'stale':
      return {
        title: t('restoreTracking.problem.staleTitle'),
        description: t('restoreTracking.problem.staleDescription', { last }),
      }
    case 'forbidden':
      return {
        title: t('restoreTracking.problem.forbiddenTitle'),
        description: t('restoreTracking.problem.forbiddenDescription', {
          last,
        }),
      }
    case 'not_found':
      return {
        title: t('restoreTracking.problem.notFoundTitle'),
        description: t('restoreTracking.problem.notFoundDescription'),
      }
  }
}

// ----- Completion feedback ---------------------------------------------------

/**
 * Per-run memory of what the page has seen. `watching` means the run was
 * observed active on this page, so its completion is news worth announcing;
 * `settled` means its outcome has been shown or was already known on arrival.
 */
export type CompletionLedger = Readonly<Record<number, 'watching' | 'settled'>>

/** Record that a run is known to be active (started or reattached here). */
export function markRunWatching(
  ledger: CompletionLedger,
  runId: number
): CompletionLedger {
  if (ledger[runId] !== undefined) return ledger
  return { ...ledger, [runId]: 'watching' }
}

/**
 * Feed every observed run status through here. Completion feedback fires at
 * most once per run, and never for a run that was already terminal the first
 * time this page saw it.
 */
export function observeRun(
  ledger: CompletionLedger,
  run: Pick<RestoreRunView, 'id' | 'status'>
): { ledger: CompletionLedger; notify: TerminalOutcome | null } {
  const seen = ledger[run.id]
  const outcome = terminalOutcome(run.status)
  if (!outcome) {
    return { ledger: markRunWatching(ledger, run.id), notify: null }
  }
  if (seen === 'settled') return { ledger, notify: null }
  return {
    ledger: { ...ledger, [run.id]: 'settled' },
    notify: seen === 'watching' ? outcome : null,
  }
}

// ----- Presentation helpers --------------------------------------------------

export type PhaseState =
  | 'done'
  | 'active'
  | 'last_known'
  | 'failed'
  | 'interrupted'
  | 'stopped'
  | 'pending'

/**
 * Per-phase state for the progress list. `live` is false when the status
 * shown is only the last confirmed one: the current phase is then
 * `last_known`, never an animated "in progress" claim the page cannot back.
 */
export function phaseStates(
  run: Pick<RestoreRunView, 'phase' | 'status'>,
  live: boolean,
  t: TranslateFn = defaultT
): Array<{ id: string; label: string; state: PhaseState }> {
  const phases = getRestorePhases(t)
  const currentIdx = phases.findIndex((p) => p.id === run.phase)
  const outcome = terminalOutcome(run.status)
  return phases.map((p, idx) => {
    let state: PhaseState
    if (outcome === 'completed') state = 'done'
    else if (idx < currentIdx) state = 'done'
    else if (idx === currentIdx) {
      if (outcome === 'failed') state = 'failed'
      else if (outcome === 'interrupted') state = 'interrupted'
      else if (outcome === 'cancelled') state = 'stopped'
      else state = live ? 'active' : 'last_known'
    } else state = 'pending'
    return { id: p.id, label: p.label, state }
  })
}

export function interruptedFallbackMessage(
  phase: string,
  t: TranslateFn = defaultT
): string {
  return t('restoreTracking.interrupted.fallbackMessage', {
    phase: getRestorePhaseLabel(phase, t),
  })
}

export interface CompletionToast {
  level: 'success' | 'error' | 'warning' | 'info'
  title: string
  description: string
}

/** The one-time notification for a run this page watched reach an outcome. */
export function completionToast(
  outcome: TerminalOutcome,
  run: Pick<
    RestoreRunView,
    | 'id'
    | 'phase'
    | 'error_message'
    | 'target_service_id'
    | 'target_service_name'
  >,
  serviceName: string | undefined,
  t: TranslateFn = defaultT
): CompletionToast {
  switch (outcome) {
    case 'completed':
      return {
        level: 'success',
        title: t('serviceRestore.toast.completedTitle'),
        description:
          run.target_service_id != null
            ? t('serviceRestore.toast.completedIntoTarget', {
                target:
                  run.target_service_name ??
                  t('serviceRestore.toast.serviceFallback', {
                    id: run.target_service_id,
                  }),
              })
            : t('serviceRestore.toast.completedOntoService', {
                target:
                  serviceName ?? t('serviceRestore.toast.databaseFallback'),
              }),
      }
    case 'failed':
      return {
        level: 'error',
        title: t('serviceRestore.toast.failedTitle'),
        description:
          run.error_message ??
          t('restoreTracking.outcome.failedFallback', { runId: run.id }),
      }
    case 'cancelled':
      return {
        level: 'info',
        title: t('serviceRestore.toast.cancelledTitle'),
        description:
          run.error_message ??
          t('restoreTracking.outcome.cancelledFallback', { runId: run.id }),
      }
    case 'interrupted':
      return {
        level: 'warning',
        title: t('serviceRestore.toast.interruptedTitle'),
        description:
          run.error_message ?? interruptedFallbackMessage(run.phase, t),
      }
  }
}

export function restoreRequestFailure(
  error: unknown,
  operation: 'plan' | 'start',
  orphan: boolean,
  t: TranslateFn = defaultT
): string {
  const detail = readFailureServerDetail(error)
  if (detail && detail !== 'The restore operation could not be completed')
    return detail
  const guidance =
    operation === 'start'
      ? t('serviceShared.restoreFailure.start')
      : t('serviceShared.restoreFailure.plan')
  return orphan
    ? `${guidance} ${t('serviceShared.restoreFailure.orphanSuffix')}`
    : guidance
}
