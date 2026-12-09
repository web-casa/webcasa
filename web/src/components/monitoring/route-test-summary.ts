// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NotificationRouteTestResult } from '@/api/client/types.gen'
import type { TranslateFn, TranslationKey } from '@/i18n'

export interface RouteTestSummary {
  tone: 'success' | 'error'
  title: string
  description: string
}

const SEVERITY_KEYS: Record<string, TranslationKey> = {
  debug: 'notifications.severity.debug',
  info: 'notifications.severity.info',
  warning: 'notifications.severity.warning',
  error: 'notifications.severity.error',
  critical: 'notifications.severity.critical',
  emergency: 'notifications.severity.emergency',
}

/** Turns a route test result into one toast: which providers got it, which did not. */
export function summarizeRouteTest(
  result: NotificationRouteTestResult,
  t?: TranslateFn
): RouteTestSummary {
  const sent = result.deliveries.filter((d) => d.status === 'sent')
  const failed = result.deliveries.filter((d) => d.status === 'failed')
  const skipped = result.deliveries.filter(
    (d) => d.status === 'skipped_disabled'
  )
  const lines: string[] = []
  if (sent.length > 0) {
    const providers = sent.map((d) => d.provider_name).join(', ')
    lines.push(
      t ? t('routeTest.sentTo', { providers }) : `Sent to ${providers}.`
    )
  }
  for (const delivery of failed) {
    const fallback = t ? t('routeTest.deliveryFailed') : 'delivery failed'
    lines.push(`${delivery.provider_name}: ${delivery.message ?? fallback}`)
  }
  if (skipped.length > 0) {
    const providers = skipped.map((d) => d.provider_name).join(', ')
    lines.push(
      t
        ? t(
            skipped.length === 1
              ? 'routeTest.skippedOne'
              : 'routeTest.skippedOther',
            { providers }
          )
        : `Skipped disabled ${skipped.length === 1 ? 'provider' : 'providers'}: ${providers}.`
    )
  }
  if (!result.route_enabled) {
    lines.push(
      t
        ? t('routeTest.routeDisabledNote')
        : 'This route is disabled, so real alerts do not use it yet.'
    )
  }

  const total = result.deliveries.length
  if (sent.length === 0) {
    return {
      tone: 'error',
      title: t
        ? t('routeTest.reachedNoneTitle', { routeName: result.route_name })
        : `Test through "${result.route_name}" reached no provider`,
      description:
        lines.join(' ') ||
        (t
          ? t('routeTest.noProvidersAssigned')
          : 'This route has no providers assigned to it.'),
    }
  }
  const severityLabel =
    t && SEVERITY_KEYS[result.severity]
      ? t(SEVERITY_KEYS[result.severity])
      : result.severity
  return {
    tone: failed.length > 0 ? 'error' : 'success',
    title:
      failed.length > 0
        ? t
          ? t('routeTest.partialTitle', { sent: sent.length, total })
          : `Test reached ${sent.length} of ${total} providers`
        : t
          ? t('routeTest.successTitle', {
              severity: severityLabel,
              routeName: result.route_name,
            })
          : `Test ${result.severity} notification sent through "${result.route_name}"`,
    description: lines.join(' '),
  }
}
