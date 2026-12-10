// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { Locale } from './locale'

export type DateFormatStyle =
  'date' | 'dateTime' | 'dateTimeSeconds' | 'time' | 'shortDate'
export type NumberFormatStyle = 'decimal' | 'compact' | 'percent'

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>()
const numberFormatterCache = new Map<string, Intl.NumberFormat>()
const relativeFormatterCache = new Map<string, Intl.RelativeTimeFormat>()
const pluralRulesCache = new Map<string, Intl.PluralRules>()

const DATE_STYLE_OPTIONS: Record<DateFormatStyle, Intl.DateTimeFormatOptions> =
  {
    date: { dateStyle: 'medium' },
    dateTime: { dateStyle: 'medium', timeStyle: 'short' },
    dateTimeSeconds: { dateStyle: 'medium', timeStyle: 'medium' },
    time: { timeStyle: 'short' },
    shortDate: { month: 'short', day: 'numeric' },
  }

const NUMBER_STYLE_OPTIONS: Record<
  NumberFormatStyle,
  Intl.NumberFormatOptions
> = {
  decimal: {},
  compact: { notation: 'compact', maximumFractionDigits: 1 },
  percent: { style: 'percent', maximumFractionDigits: 1 },
}

const RELATIVE_UNITS: ReadonlyArray<
  readonly [Intl.RelativeTimeFormatUnit, number]
> = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
  ['second', 1],
]

function toValidDate(
  value: Date | string | number | null | undefined
): Date | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = value instanceof Date ? value : new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function getDateFormatter(
  locale: Locale,
  style: DateFormatStyle
): Intl.DateTimeFormat {
  const key = `${locale}:${style}`
  let formatter = dateFormatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, DATE_STYLE_OPTIONS[style])
    dateFormatterCache.set(key, formatter)
  }
  return formatter
}

function getNumberFormatter(
  locale: Locale,
  style: NumberFormatStyle
): Intl.NumberFormat {
  const key = `${locale}:${style}`
  let formatter = numberFormatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, NUMBER_STYLE_OPTIONS[style])
    numberFormatterCache.set(key, formatter)
  }
  return formatter
}

function getRelativeFormatter(locale: Locale): Intl.RelativeTimeFormat {
  let formatter = relativeFormatterCache.get(locale)
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    relativeFormatterCache.set(locale, formatter)
  }
  return formatter
}

function getPluralRules(locale: Locale): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale)
  if (!rules) {
    rules = new Intl.PluralRules(locale)
    pluralRulesCache.set(locale, rules)
  }
  return rules
}

/**
 * Format a date/timestamp using a cached `Intl.DateTimeFormat` for `locale`.
 * Returns an empty string for null, undefined, or invalid dates (never throws).
 */
export function formatLocalizedDate(
  locale: Locale,
  value: Date | string | number | null | undefined,
  style: DateFormatStyle = 'dateTime'
): string {
  const parsed = toValidDate(value)
  if (!parsed) return ''
  return getDateFormatter(locale, style).format(parsed)
}

/**
 * Format a finite number using a cached `Intl.NumberFormat` for `locale`.
 */
export function formatLocalizedNumber(
  locale: Locale,
  value: number,
  style: NumberFormatStyle = 'decimal'
): string {
  if (!Number.isFinite(value)) return '—'
  return getNumberFormatter(locale, style).format(value)
}

/**
 * Format a relative time string ("3 hours ago" / "3小时前") in `locale`.
 * Returns an empty string for invalid dates.
 */
export function formatLocalizedRelativeTime(
  locale: Locale,
  value: Date | string | number | null | undefined,
  now: Date | number = Date.now()
): string {
  const parsed = toValidDate(value)
  if (!parsed) return ''
  const nowMs = typeof now === 'number' ? now : now.getTime()
  if (!Number.isFinite(nowMs)) return ''
  const deltaSeconds = (parsed.getTime() - nowMs) / 1000
  const formatter = getRelativeFormatter(locale)
  for (const [unit, secondsInUnit] of RELATIVE_UNITS) {
    if (Math.abs(deltaSeconds) >= secondsInUnit || unit === 'second') {
      const rounded = Math.round(Math.abs(deltaSeconds) / secondsInUnit)
      const signed = deltaSeconds < 0 ? -rounded : rounded
      return formatter.format(signed, unit)
    }
  }
  return formatter.format(0, 'second')
}

/**
 * Pick between singular (`oneKey`) and plural (`otherKey`) translation keys
 * using `Intl.PluralRules(locale)`.
 */
export function selectPluralKey<K extends string>(
  locale: Locale,
  count: number,
  oneKey: K,
  otherKey: K
): K {
  return getPluralRules(locale).select(count) === 'one' ? oneKey : otherKey
}
