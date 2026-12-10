// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * How long a worker keeps serving public traffic from its last snapshot when
 * it cannot reach the control plane (ADR-080 D7, ADR-119 D4). The API takes
 * 300 s to 30 days, or null for the default (7 days).
 */

import {
  formatLocalizedNumber,
  selectPluralKey,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const DEFAULT_LEASE_SECS = 7 * DAY

/** `default` stores null; the rest store their number of seconds. */
export type LeaseChoice = 'default' | `${number}`

export interface LeasePreset {
  value: LeaseChoice
  /** Seconds sent to the API: null for the default. */
  secs: number | null
  label: string
  description: string
}

/** A lease duration in localized words: `5 minutes`, `1 day`, `36 hours`. */
export function formatLeaseDuration(
  secs: number,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  if (secs % DAY === 0) {
    const count = secs / DAY
    return t(
      selectPluralKey(
        locale,
        count,
        'nodesIngress.lease.unit.day.one',
        'nodesIngress.lease.unit.day.other'
      ),
      { count: formatLocalizedNumber(locale, count) }
    )
  }
  if (secs % HOUR === 0) {
    const count = secs / HOUR
    return t(
      selectPluralKey(
        locale,
        count,
        'nodesIngress.lease.unit.hour.one',
        'nodesIngress.lease.unit.hour.other'
      ),
      { count: formatLocalizedNumber(locale, count) }
    )
  }
  if (secs % MINUTE === 0) {
    const count = secs / MINUTE
    return t(
      selectPluralKey(
        locale,
        count,
        'nodesIngress.lease.unit.minute.one',
        'nodesIngress.lease.unit.minute.other'
      ),
      { count: formatLocalizedNumber(locale, count) }
    )
  }
  return t(
    selectPluralKey(
      locale,
      secs,
      'nodesIngress.lease.unit.second.one',
      'nodesIngress.lease.unit.second.other'
    ),
    { count: formatLocalizedNumber(locale, secs) }
  )
}

/** A lease preset choice's localized label, keeping `default` and seconds intact. */
export function formatLeasePresetLabel(
  choice: LeaseChoice,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  if (choice === 'default') {
    return t('nodesIngress.lease.defaultSuffix', {
      duration: formatLeaseDuration(DEFAULT_LEASE_SECS, t, locale),
    })
  }
  return formatLeaseDuration(Number(choice), t, locale)
}

/** Localized lease presets; protocol `value` and `secs` never change. */
export function getLocalizedLeasePresets(
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): LeasePreset[] {
  return [
    {
      value: `${5 * MINUTE}`,
      secs: 5 * MINUTE,
      label: formatLeasePresetLabel(`${5 * MINUTE}`, t, locale),
      description: t('nodesIngress.lease.preset.fiveMinutesDescription'),
    },
    {
      value: `${DAY}`,
      secs: DAY,
      label: formatLeasePresetLabel(`${DAY}`, t, locale),
      description: t('nodesIngress.lease.preset.oneDayDescription'),
    },
    {
      value: 'default',
      secs: null,
      label: formatLeasePresetLabel('default', t, locale),
      description: t('nodesIngress.lease.preset.defaultDescription'),
    },
    {
      value: `${30 * DAY}`,
      secs: 30 * DAY,
      label: formatLeasePresetLabel(`${30 * DAY}`, t, locale),
      description: t('nodesIngress.lease.preset.thirtyDaysDescription'),
    },
  ]
}

export const LEASE_PRESETS: LeasePreset[] = getLocalizedLeasePresets(
  defaultT,
  'en'
)

/** A lease in words: `5 minutes`, `1 day`, `36 hours` (single-arg `.map`-safe). */
export function formatLease(secs: number): string {
  return formatLeaseDuration(secs, defaultT, 'en')
}

/**
 * The choice that shows a stored lease. Seven days stored explicitly is the
 * default's choice: the worker is granted the same either way.
 */
export function leaseChoiceOf(
  leaseSecs: number | null | undefined,
  defaultSecs: number
): LeaseChoice {
  if (leaseSecs == null || leaseSecs === defaultSecs) return 'default'
  return `${leaseSecs}`
}

/** Localized presets, plus the stored lease when it is none of them. */
export function getLocalizedLeaseChoices(
  leaseSecs: number | null | undefined,
  defaultSecs: number,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): LeasePreset[] {
  const presets = getLocalizedLeasePresets(t, locale)
  const current = leaseChoiceOf(leaseSecs, defaultSecs)
  if (leaseSecs == null || presets.some((p) => p.value === current)) {
    return presets
  }
  return [
    ...presets,
    {
      value: current,
      secs: leaseSecs,
      label: formatLeaseDuration(leaseSecs, t, locale),
      description: t('nodesIngress.lease.customDescription'),
    },
  ]
}

/** The presets, plus the stored lease when it is none of them. */
export function leaseChoices(
  leaseSecs: number | null | undefined,
  defaultSecs: number
): LeasePreset[] {
  const current = leaseChoiceOf(leaseSecs, defaultSecs)
  if (leaseSecs == null || LEASE_PRESETS.some((p) => p.value === current))
    return LEASE_PRESETS
  return [
    ...LEASE_PRESETS,
    {
      value: current,
      secs: leaseSecs,
      label: formatLease(leaseSecs),
      description: defaultT('nodesIngress.lease.customDescription'),
    },
  ]
}

/** What to send for a choice: seconds, or null for the default. */
export function leaseSecsOf(choice: LeaseChoice): number | null {
  return choice === 'default' ? null : Number(choice)
}

/** A node's lease in localized words, for the read-only summary: `7 days (default)`. */
export function formatLeaseSummary(
  settings: {
    lease_secs?: number | null
    effective_lease_secs: number
  },
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  const length = formatLeaseDuration(settings.effective_lease_secs, t, locale)
  return settings.lease_secs == null
    ? t('nodesIngress.lease.defaultSuffix', { duration: length })
    : length
}

/** A node's lease in words, for the read-only summary (single-arg `.map`-safe). */
export function ingressLeaseSummary(settings: {
  lease_secs?: number | null
  effective_lease_secs: number
}): string {
  return formatLeaseSummary(settings, defaultT, 'en')
}
