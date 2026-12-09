// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { AnalyticsRetentionSettings } from '@/api/platformSettings'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export const ANALYTICS_RETENTION_MIN_DAYS = 1
export const ANALYTICS_RETENTION_MAX_DAYS = 3650

export const ANALYTICS_RETENTION_DEFAULTS: AnalyticsRetentionSettings = {
  events_days: 365,
  error_events_days: null,
  visitor_days: null,
  unreferenced_ip_days: 30,
}

export interface AnalyticsRetentionField {
  name: keyof AnalyticsRetentionSettings
  label: string
  /** What is stored, so the admin knows which data the window governs. */
  stores: string
  description: string
  /** A field that can be left empty to keep the data forever. */
  optional: boolean
}

export function getAnalyticsRetentionFields(
  t: TranslateFn = defaultT
): AnalyticsRetentionField[] {
  return [
    {
      name: 'events_days',
      label: t('settingsMonitoring.analytics.eventsLabel'),
      stores: 'events',
      description: t('settingsMonitoring.analytics.eventsDesc'),
      optional: false,
    },
    {
      name: 'error_events_days',
      label: t('settingsMonitoring.analytics.errorEventsLabel'),
      stores: 'error_events',
      description: t('settingsMonitoring.analytics.errorEventsDesc'),
      optional: true,
    },
    {
      name: 'visitor_days',
      label: t('settingsMonitoring.analytics.visitorsLabel'),
      stores: 'visitor',
      description: t('settingsMonitoring.analytics.visitorsDesc'),
      optional: true,
    },
    {
      name: 'unreferenced_ip_days',
      label: t('settingsMonitoring.analytics.ipLabel'),
      stores: 'ip_geolocations',
      description: t('settingsMonitoring.analytics.ipDesc'),
      optional: true,
    },
  ]
}

export const ANALYTICS_RETENTION_FIELDS: AnalyticsRetentionField[] =
  getAnalyticsRetentionFields()

/**
 * A cleared number input yields `''`, which must become `null` ("use the
 * default") rather than `NaN` — the server rejects a non-number and would
 * otherwise report a validation error for a field the admin just cleared.
 */
export function emptyToNull(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Validation for one analytics retention window. `null` is "keep" (or "not
 * set"): allowed for a window that can be left empty, a message otherwise.
 */
export function validateRetentionWindow(
  value: unknown,
  optional: boolean,
  t: TranslateFn = defaultT
): true | string {
  if (value === null) {
    return optional || t('settingsMonitoring.analytics.errRequired')
  }
  return (
    (typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= ANALYTICS_RETENTION_MIN_DAYS &&
      value <= ANALYTICS_RETENTION_MAX_DAYS) ||
    t('settingsMonitoring.analytics.errRange')
  )
}
