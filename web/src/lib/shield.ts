// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn, TranslationKey } from '@/i18n'

/**
 * Shield modes and the helpers the settings forms and the Shield tab share
 * (ADR 066 D1). The type mirrors the generated `ShieldMode` so this module
 * stays usable from tests without the API client.
 */
export type ShieldModeValue = 'off' | 'log' | 'selective' | 'attack'

export const SHIELD_MODES: ReadonlyArray<{
  value: ShieldModeValue
  label: string
  description: string
}> = [
  {
    value: 'off',
    label: 'Off',
    description: 'Shield does nothing; every request passes.',
  },
  {
    value: 'log',
    label: 'Log',
    description:
      'Verdicts are recorded; nothing is blocked or challenged. The default.',
  },
  {
    value: 'selective',
    label: 'Selective',
    description:
      'Block verdicts get a 403 and challenge verdicts a challenge; everyone else passes.',
  },
  {
    value: 'attack',
    label: 'Attack',
    description: 'As selective, and every other visitor is challenged too.',
  },
]

const SHIELD_MODE_KEYS: Record<
  ShieldModeValue,
  { label: TranslationKey; description: TranslationKey }
> = {
  off: {
    label: 'projectShield.mode.off.label',
    description: 'projectShield.mode.off.description',
  },
  log: {
    label: 'projectShield.mode.log.label',
    description: 'projectShield.mode.log.description',
  },
  selective: {
    label: 'projectShield.mode.selective.label',
    description: 'projectShield.mode.selective.description',
  },
  attack: {
    label: 'projectShield.mode.attack.label',
    description: 'projectShield.mode.attack.description',
  },
}

export function getShieldModes(t?: TranslateFn): ReadonlyArray<{
  value: ShieldModeValue
  label: string
  description: string
}> {
  if (!t) return SHIELD_MODES
  return SHIELD_MODES.map((entry) => ({
    value: entry.value,
    label: t(SHIELD_MODE_KEYS[entry.value].label),
    description: t(SHIELD_MODE_KEYS[entry.value].description),
  }))
}

export function shieldModeLabel(
  mode: ShieldModeValue | null | undefined,
  t?: TranslateFn
) {
  const entry = getShieldModes(t).find((item) => item.value === mode)
  if (entry) return entry.label
  return t ? t('projectShield.mode.log.label') : 'Log'
}

export function shieldModeDescription(
  mode: ShieldModeValue | null | undefined,
  t?: TranslateFn
) {
  return (
    getShieldModes(t).find((entry) => entry.value === mode)?.description ?? ''
  )
}

/** Whether the mode acts on verdicts rather than only recording them. */
export function shieldModeEnforces(mode: ShieldModeValue | null | undefined) {
  return mode === 'selective' || mode === 'attack'
}

/** Select value for an environment's mode: a mode, or inherit the project's. */
export type EnvironmentShieldModeSelect = 'inherit' | ShieldModeValue

export function environmentShieldModeToSelect(
  value: ShieldModeValue | null | undefined
): EnvironmentShieldModeSelect {
  return value ?? 'inherit'
}

/** `null` clears the environment's mode so it follows the project. */
export function environmentShieldModeToPayload(
  value: EnvironmentShieldModeSelect
): ShieldModeValue | null {
  return value === 'inherit' ? null : value
}

/** The server's limit (`temps_shield::MAX_EXEMPT_PATHS`). */
export const MAX_SHIELD_EXEMPT_PATHS = 64

/** One pattern per line; blank lines are dropped. */
export function parseExemptPathsText(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

export function exemptPathsToText(paths: string[] | null | undefined) {
  return (paths ?? []).join('\n')
}

export type ExemptPathsValidationError =
  | { kind: 'too_many'; max: number }
  | { kind: 'must_start_slash'; path: string }
  | { kind: 'trailing_wildcard_only'; path: string }

/** Structured validation error so forms can re-translate live on locale change. */
export function validateExemptPathsError(
  paths: string[]
): ExemptPathsValidationError | null {
  if (paths.length > MAX_SHIELD_EXEMPT_PATHS) {
    return { kind: 'too_many', max: MAX_SHIELD_EXEMPT_PATHS }
  }
  for (const path of paths) {
    if (!path.startsWith('/')) {
      return { kind: 'must_start_slash', path }
    }
    const star = path.indexOf('*')
    if (star !== -1 && (star !== path.length - 1 || !path.endsWith('/*'))) {
      return { kind: 'trailing_wildcard_only', path }
    }
  }
  return null
}

export function formatExemptPathsError(
  error: ExemptPathsValidationError,
  t?: TranslateFn
): string {
  switch (error.kind) {
    case 'too_many':
      return t
        ? t('projectShield.exempt.tooMany', { max: error.max })
        : `At most ${error.max} exempt paths are allowed.`
    case 'must_start_slash':
      return t
        ? t('projectShield.exempt.mustStartSlash', { path: error.path })
        : `"${error.path}" must start with "/".`
    case 'trailing_wildcard_only':
      return t
        ? t('projectShield.exempt.trailingWildcardOnly', { path: error.path })
        : `"${error.path}" may only end in "/*"; no other wildcards are allowed.`
  }
}

/**
 * The same rules the server applies, so a typo is caught next to the field
 * instead of after a round trip. Returns the first problem, or `null`.
 */
export function validateExemptPaths(
  paths: string[],
  t?: TranslateFn
): string | null {
  const err = validateExemptPathsError(paths)
  return err ? formatExemptPathsError(err, t) : null
}

export type ShieldWindowValue = '1h' | '24h' | '7d'

export const SHIELD_WINDOWS: ReadonlyArray<{
  value: ShieldWindowValue
  label: string
}> = [
  { value: '1h', label: 'Last hour' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
]

const SHIELD_WINDOW_KEYS: Record<ShieldWindowValue, TranslationKey> = {
  '1h': 'projectShield.window.1h',
  '24h': 'projectShield.window.24h',
  '7d': 'projectShield.window.7d',
}

export function getShieldWindows(t?: TranslateFn): ReadonlyArray<{
  value: ShieldWindowValue
  label: string
}> {
  if (!t) return SHIELD_WINDOWS
  return SHIELD_WINDOWS.map((entry) => ({
    value: entry.value,
    label: t(SHIELD_WINDOW_KEYS[entry.value]),
  }))
}

export function shieldWindowLabel(timeWindow: string, t?: TranslateFn): string {
  return (
    getShieldWindows(t).find((option) => option.value === timeWindow)?.label ??
    timeWindow
  )
}

export function formatSolveMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

export type ShieldBadgeVariant =
  'destructive-subtle' | 'warning-subtle' | 'success-subtle' | 'neutral-subtle'

/** Badge tone for a verdict or entry verdict; the label always says which. */
export function shieldVerdictBadge(verdict: string): ShieldBadgeVariant {
  switch (verdict) {
    case 'block':
      return 'destructive-subtle'
    case 'challenge':
      return 'warning-subtle'
    case 'allow':
      return 'success-subtle'
    default:
      return 'neutral-subtle'
  }
}

const VERDICT_LABELS: Record<string, string> = {
  block: 'Block',
  challenge: 'Challenge',
  log: 'Log',
  allow: 'Allow',
}

const VERDICT_KEYS: Record<string, TranslationKey> = {
  block: 'envShield.verdict.block',
  challenge: 'envShield.verdict.challenge',
  log: 'envShield.verdict.log',
  allow: 'envShield.verdict.allow',
}

/** Human-readable title-case verdict label (e.g. filters and stats). */
export function shieldVerdictLabel(verdict: string, t?: TranslateFn): string {
  if (t && VERDICT_KEYS[verdict]) return t(VERDICT_KEYS[verdict])
  return VERDICT_LABELS[verdict] ?? verdict
}

const VERDICT_BADGE_LABELS: Record<string, string> = {
  block: 'block',
  challenge: 'challenge',
  log: 'log',
  allow: 'allow',
  allowed: 'allowed',
  pass: 'pass',
}

const VERDICT_BADGE_KEYS: Record<string, TranslationKey> = {
  block: 'envShield.verdictBadge.block',
  challenge: 'envShield.verdictBadge.challenge',
  log: 'envShield.verdictBadge.log',
  allow: 'envShield.verdictBadge.allow',
  allowed: 'envShield.verdictBadge.allowed',
  pass: 'envShield.verdictBadge.pass',
}

/** Localized badge label for a verdict/action while keeping protocol values untouched. */
export function shieldVerdictBadgeLabel(
  verdict: string,
  t?: TranslateFn
): string {
  if (t && VERDICT_BADGE_KEYS[verdict]) return t(VERDICT_BADGE_KEYS[verdict])
  return VERDICT_BADGE_LABELS[verdict] ?? verdict
}

const EVENT_KIND_LABELS: Record<string, string> = {
  verdict: 'Verdict',
  challenge_issued: 'Challenge issued',
  challenge_solved: 'Challenge solved',
  challenge_failed: 'Challenge failed',
}

const EVENT_KIND_KEYS: Record<string, TranslationKey> = {
  verdict: 'projectShield.eventKind.verdict',
  challenge_issued: 'projectShield.eventKind.challengeIssued',
  challenge_solved: 'projectShield.eventKind.challengeSolved',
  challenge_failed: 'projectShield.eventKind.challengeFailed',
}

export function shieldEventKindLabel(kind: string, t?: TranslateFn): string {
  if (t && EVENT_KIND_KEYS[kind]) return t(EVENT_KIND_KEYS[kind])
  return EVENT_KIND_LABELS[kind] ?? kind
}

/**
 * Text for a `datetime-local` input from an ISO timestamp, in local time,
 * and back. Empty means no value.
 */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function localInputToIso(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
