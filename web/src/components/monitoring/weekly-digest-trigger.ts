// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TriggerDigestResponse } from '@/api/client/types.gen'
import { toast } from 'sonner'

type DigestToastTranslateFn = (
  key:
    | 'monitoringSettings.digest.triggerAggregationFailed'
    | 'monitoringSettings.digest.triggerDeliveryFailed'
    | 'monitoringSettings.digest.triggerNoChannels'
    | 'monitoringSettings.digest.triggerNoData'
    | 'monitoringSettings.digest.triggerNotDelivered'
    | 'monitoringSettings.digest.triggerSuccess'
    | 'monitoringSettings.digest.triggerSuccessWithCount',
  params?: Record<string, string | number>
) => string

/**
 * Surfaces an honest, localized toast for a manual weekly digest trigger
 * response so skipped/failed runs never appear as false-positive deliveries or
 * leak raw English backend messages under non-English locales.
 */
export function notifyWeeklyDigestTriggerResult(
  response: TriggerDigestResponse,
  t: DigestToastTranslateFn
): 'success' | 'info' | 'warning' {
  if (response.skipped_reason === 'aggregation_failed') {
    toast.warning(t('monitoringSettings.digest.triggerAggregationFailed'))
    return 'warning'
  }

  if (response.skipped_reason === 'no_data' || response.has_data === false) {
    toast.info(t('monitoringSettings.digest.triggerNoData'))
    return 'info'
  }

  if (response.skipped_reason === 'delivery_failed') {
    toast.warning(t('monitoringSettings.digest.triggerDeliveryFailed'))
    return 'warning'
  }

  if (
    response.skipped_reason === 'no_channels' ||
    response.delivered_channels === 0
  ) {
    toast.warning(t('monitoringSettings.digest.triggerNoChannels'))
    return 'warning'
  }

  if (response.success === false) {
    toast.warning(
      response.message?.trim() ||
        t('monitoringSettings.digest.triggerNotDelivered')
    )
    return 'warning'
  }

  if (
    typeof response.delivered_channels === 'number' &&
    response.delivered_channels > 0
  ) {
    toast.success(
      t('monitoringSettings.digest.triggerSuccessWithCount', {
        count: response.delivered_channels,
      })
    )
    return 'success'
  }

  toast.success(t('monitoringSettings.digest.triggerSuccess'))
  return 'success'
}
