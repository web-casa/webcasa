// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  DriveHealthRow,
  NodeDiskHealthResponse,
} from '@/api/client/types.gen'
import {
  formatLocalizedNumber,
  selectPluralKey,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'
import { formatBytesDecimal } from '@/lib/server-monitoring'

/** Wear above this is flagged; matches the default "Drive wear" alert rule. */
export const WEAR_WARN_PERCENT = 80

export type DiskHealthTone = 'good' | 'warn' | 'poor' | 'unknown'

export function driveTone(d: DriveHealthRow): DiskHealthTone {
  if ((d.media_errors ?? 0) > 0) return 'poor'
  if (d.wear_percent != null && d.wear_percent > WEAR_WARN_PERCENT)
    return 'warn'
  if (d.wear_percent == null && d.media_errors == null) return 'unknown'
  return 'good'
}

export function overallTone(h: NodeDiskHealthResponse): DiskHealthTone {
  // Old readings are shown in the detail rows, but they are not the node's
  // health now, so they must not colour the headline.
  if (h.stale) return 'unknown'
  if (h.raid_arrays.some((a) => a.degraded)) return 'poor'
  const tones = h.drives.map(driveTone)
  if (tones.includes('poor')) return 'poor'
  if (tones.includes('warn')) return 'warn'
  if (h.raid_arrays.length === 0 && h.drives.length === 0) return 'unknown'
  return 'good'
}

export function summarize(
  h: NodeDiskHealthResponse,
  t?: TranslateFn,
  locale: Locale = 'en'
): string {
  const tr: TranslateFn = t ?? ((key, vars) => translate(locale, key, vars))
  if (!h.reported) return tr('diskHealth.summary.notReported')
  const degraded = h.raid_arrays.filter((a) => a.degraded).length
  const parts: string[] = []
  if (h.raid_arrays.length > 0) {
    const total = formatLocalizedNumber(locale, h.raid_arrays.length)
    if (degraded > 0) {
      parts.push(
        tr(
          selectPluralKey(
            locale,
            h.raid_arrays.length,
            'diskHealth.summary.raidDegraded.one',
            'diskHealth.summary.raidDegraded.other'
          ),
          {
            degraded: formatLocalizedNumber(locale, degraded),
            total,
          }
        )
      )
    } else {
      parts.push(
        tr(
          selectPluralKey(
            locale,
            h.raid_arrays.length,
            'diskHealth.summary.raidHealthy.one',
            'diskHealth.summary.raidHealthy.other'
          ),
          { total }
        )
      )
    }
  }
  if (h.drives_detected > 0) {
    parts.push(
      tr(
        selectPluralKey(
          locale,
          h.drives_detected,
          'diskHealth.summary.drivesRead.one',
          'diskHealth.summary.drivesRead.other'
        ),
        {
          read: formatLocalizedNumber(locale, h.drives_read),
          detected: formatLocalizedNumber(locale, h.drives_detected),
        }
      )
    )
  }
  return parts.length > 0
    ? parts.join(' · ')
    : tr('diskHealth.summary.noneFound')
}

export function describeDrive(
  d: DriveHealthRow,
  t?: TranslateFn,
  locale: Locale = 'en'
): string {
  const tr: TranslateFn = t ?? ((key, vars) => translate(locale, key, vars))
  const parts: string[] = []
  if (d.wear_percent != null) {
    parts.push(
      tr('diskHealth.drive.worn', {
        percent: formatLocalizedNumber(locale, Math.round(d.wear_percent)),
      })
    )
  }
  if (d.media_errors != null) {
    parts.push(
      tr(
        selectPluralKey(
          locale,
          d.media_errors,
          'diskHealth.drive.mediaErrors.one',
          'diskHealth.drive.mediaErrors.other'
        ),
        {
          count: formatLocalizedNumber(locale, d.media_errors),
        }
      )
    )
  }
  if (d.bytes_written != null) {
    parts.push(
      tr('diskHealth.drive.written', {
        bytes: formatBytesDecimal(d.bytes_written),
      })
    )
  }
  return parts.length > 0
    ? parts.join(' · ')
    : tr('diskHealth.drive.noSmartData')
}
