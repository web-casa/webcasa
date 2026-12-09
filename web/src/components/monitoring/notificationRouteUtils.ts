// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NotificationProviderResponse } from '@/api/client/types.gen'
import type { TranslateFn, TranslationKey } from '@/i18n'

export const severityLabels: Record<string, string> = {
  debug: 'Debug',
  info: 'Info',
  warning: 'Warning',
  error: 'Error',
  critical: 'Critical',
  emergency: 'Emergency',
}

const SEVERITY_LABEL_KEYS: Record<string, TranslationKey> = {
  debug: 'notifications.severity.debug',
  info: 'notifications.severity.info',
  warning: 'notifications.severity.warning',
  error: 'notifications.severity.error',
  critical: 'notifications.severity.critical',
  emergency: 'notifications.severity.emergency',
}

export const severities = Object.keys(severityLabels)

export const severityRangeLabel = (
  minimum: string,
  maximum: string,
  t?: TranslateFn
) => {
  if (t) {
    const minLabel = SEVERITY_LABEL_KEYS[minimum]
      ? t(SEVERITY_LABEL_KEYS[minimum])
      : severityLabels[minimum] || minimum
    const maxLabel = SEVERITY_LABEL_KEYS[maximum]
      ? t(SEVERITY_LABEL_KEYS[maximum])
      : severityLabels[maximum] || maximum
    if (minimum === 'debug' && maximum === 'emergency') {
      return t('notifications.severityRange.all')
    }
    if (minimum === maximum) {
      return t('notifications.severityRange.only', { min: minLabel })
    }
    if (maximum === 'emergency') {
      return t('notifications.severityRange.andAbove', { min: minLabel })
    }
    return t('notifications.severityRange.through', {
      min: minLabel,
      max: maxLabel,
    })
  }
  if (minimum === 'debug' && maximum === 'emergency') return 'All severities'
  if (minimum === maximum) return `${severityLabels[minimum]} only`
  if (maximum === 'emergency') return `${severityLabels[minimum]} and above`
  return `${severityLabels[minimum]} through ${severityLabels[maximum]}`
}

export const configuredSlackChannel = (
  provider: NotificationProviderResponse
) => {
  if (
    provider.provider_type !== 'slack' ||
    !provider.config ||
    typeof provider.config !== 'object'
  ) {
    return undefined
  }
  const channel = (provider.config as { channel?: unknown }).channel
  return typeof channel === 'string' && channel.trim()
    ? channel.trim()
    : undefined
}
