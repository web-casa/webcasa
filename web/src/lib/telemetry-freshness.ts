// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export function telemetryFreshnessSummary(
  engine: string,
  metricNames: Iterable<string>,
  lastReceivedRelative: string | null,
  t: TranslateFn = defaultT
): string | null {
  if (engine !== 'rustfs') {
    return lastReceivedRelative
      ? t('serviceMonitoring.freshness.lastReceived', {
          relative: lastReceivedRelative,
        })
      : null
  }

  const names = Array.from(metricNames)
  const hasApplicationMetrics = names.some((name) => name.startsWith('rustfs_'))

  if (hasApplicationMetrics) {
    return lastReceivedRelative
      ? t('serviceMonitoring.freshness.rustfsPresentWithTime', {
          relative: lastReceivedRelative,
        })
      : t('serviceMonitoring.freshness.rustfsPresent')
  }

  if (names.length > 0) {
    return t('serviceMonitoring.freshness.rustfsContainerOnly')
  }

  return lastReceivedRelative
    ? t('serviceMonitoring.freshness.rustfsMissingWithTime', {
        relative: lastReceivedRelative,
      })
    : t('serviceMonitoring.freshness.rustfsMissing')
}
