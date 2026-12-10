// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/**
 * When a container's uptime counts from, or `null` when it has none to show.
 * Only a running container has uptime: an exited one would otherwise keep
 * counting from its start for as long as the page stays open.
 */
export function uptimeStart(
  status: string | null | undefined,
  startedAt: string | null | undefined
): string | null {
  return status === 'running' && startedAt ? startedAt : null
}

/**
 * Compact elapsed duration (e.g. `12m`, `3h 15m`, `2d 4h`) for inline uptime
 * chips in the header bar and container list.
 */
export function formatUptimeCompact(
  startedAt: string | null | undefined,
  t: TranslateFn = defaultT,
  nowMs: number = Date.now()
): string {
  if (!startedAt) return ''
  const startedMs = new Date(startedAt).getTime()
  if (!Number.isFinite(startedMs)) return ''
  const elapsedMs = nowMs - startedMs
  if (elapsedMs < 0) return ''
  const s = Math.max(0, Math.floor(elapsedMs / 1000))
  if (s < 60) return t('containers.uptime.seconds', { value: s })
  const m = Math.floor(s / 60)
  if (m < 60) return t('containers.uptime.minutes', { value: m })
  const h = Math.floor(m / 60)
  if (h < 24) {
    return t('containers.uptime.hoursMinutes', { hours: h, minutes: m % 60 })
  }
  const d = Math.floor(h / 24)
  return t('containers.uptime.daysHours', { days: d, hours: h % 24 })
}

/**
 * Single-unit elapsed duration (e.g. `42s`, `12m`, `3h`, `2d`) for the
 * configuration summary grid, falling back to a localized `N/A`.
 */
export function formatUptimeSingleUnit(
  createdAt: string | null | undefined,
  t: TranslateFn = defaultT,
  nowMs: number = Date.now()
): string {
  if (!createdAt) return t('containerConfig.notAvailable')
  const elapsedMs = nowMs - new Date(createdAt).getTime()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return t('containerConfig.notAvailable')
  }
  const seconds = Math.floor(elapsedMs / 1000)
  if (seconds < 60) {
    return t('containers.uptime.seconds', { value: Math.floor(seconds) })
  }
  if (seconds < 3600) {
    return t('containers.uptime.minutes', { value: Math.floor(seconds / 60) })
  }
  if (seconds < 86400) {
    return t('containers.uptime.hours', { value: Math.floor(seconds / 3600) })
  }
  return t('containers.uptime.days', { value: Math.floor(seconds / 86400) })
}
