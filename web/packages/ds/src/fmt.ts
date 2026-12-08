// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Small `Intl`-backed formatters. No hand-written number/date formatting
// anywhere else in the package or in consumer code built on it — locale,
// pluralization and relative-time rules are exactly the kind of thing that
// looks right in a demo and breaks in a non-US locale.

const numberFormatCache = new Map<string, Intl.NumberFormat>()

function numberFormat(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options)
  let formatter = numberFormatCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, options)
    numberFormatCache.set(key, formatter)
  }
  return formatter
}

/** `1234` -> "1,234" (locale thousands separators). */
export function fmtNumber(value: number): string {
  return numberFormat({}).format(value)
}

/** `0.1234` -> "12.3%". */
export function fmtPercent(value: number, digits = 1): string {
  return numberFormat({
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value)
}

/** `1536` -> "1.5 KB". Binary (1024-based) units, matching `formatBytes` elsewhere in the app. */
export function fmtBytes(bytes: number, digits = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const exponent = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** exponent
  return `${numberFormat({ maximumFractionDigits: exponent === 0 ? 0 : digits }).format(value)} ${units[exponent]}`
}

/** A millisecond duration to the largest unit that reads naturally (e.g. "1.2s", "500ms"). // audit-ignore: prose, not a styling literal */
export function fmtDuration(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  if (Math.abs(ms) < 1000) return `${numberFormat({ maximumFractionDigits: 0 }).format(ms)}ms`
  const seconds = ms / 1000
  if (Math.abs(seconds) < 60) return `${numberFormat({ maximumFractionDigits: 1 }).format(seconds)}s`
  const minutes = seconds / 60
  if (Math.abs(minutes) < 60) return `${numberFormat({ maximumFractionDigits: 1 }).format(minutes)}m`
  const hours = minutes / 60
  return `${numberFormat({ maximumFractionDigits: 1 }).format(hours)}h`
}

const relativeFormatCache = new Map<string, Intl.RelativeTimeFormat>()
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>()

function getRelativeFormat(locale?: string): Intl.RelativeTimeFormat {
  const key = locale ?? ''
  let formatter = relativeFormatCache.get(key)
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    relativeFormatCache.set(key, formatter)
  }
  return formatter
}

function getDateTimeFormat(
  style: 'dateTime' | 'date' | 'time',
  locale?: string
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}:${style}`
  let formatter = dateTimeFormatCache.get(key)
  if (!formatter) {
    const options: Intl.DateTimeFormatOptions =
      style === 'dateTime'
        ? { dateStyle: 'medium', timeStyle: 'short' }
        : style === 'date'
          ? { dateStyle: 'medium' }
          : { timeStyle: 'short' }
    formatter = new Intl.DateTimeFormat(locale, options)
    dateTimeFormatCache.set(key, formatter)
  }
  return formatter
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
  ['second', 1],
]

/** `Date` -> "3 hours ago" / "in 2 days". Returns "" for invalid dates. */
export function fmtRelativeTime(
  date: Date | string | number,
  now: Date | number = Date.now(),
  locale?: string
): string {
  const then = new Date(date).getTime()
  if (Number.isNaN(then)) return ''
  const nowMs = typeof now === 'number' ? now : now.getTime()
  if (!Number.isFinite(nowMs)) return ''
  const deltaSeconds = (then - nowMs) / 1000
  const relativeFormat = getRelativeFormat(locale)
  for (const [unit, secondsInUnit] of RELATIVE_UNITS) {
    if (Math.abs(deltaSeconds) >= secondsInUnit || unit === 'second') {
      return relativeFormat.format(
        Math.round(deltaSeconds / secondsInUnit),
        unit
      )
    }
  }
  return relativeFormat.format(0, 'second')
}

/** `Date` -> "Sep 17, 2026, 3:04 PM" (locale date + time, no seconds). Returns "" for invalid dates. */
export function fmtDateTime(
  date: Date | string | number,
  locale?: string
): string {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return getDateTimeFormat('dateTime', locale).format(parsed)
}

/** `Date` -> "Sep 17, 2026". Returns "" for invalid dates. */
export function fmtDate(
  date: Date | string | number,
  locale?: string
): string {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return getDateTimeFormat('date', locale).format(parsed)
}

/** Time of day in the requested or browser locale and timezone. Returns "" for invalid dates. */
export function fmtTime(
  date: Date | string | number,
  locale?: string
): string {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return getDateTimeFormat('time', locale).format(parsed)
}
