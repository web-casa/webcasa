// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Comparator values accepted by
 *  `POST /external-services/{id}/metrics/alert-rules`. Must stay in sync with
 *  `validate_comparator` in
 *  `crates/temps-providers/src/handlers/metrics_handlers.rs` and the
 *  `monitoring_alert_rules.comparator` CHECK constraint — both only accept
 *  the symbolic operators below, not text forms like `gt`/`gte`. */
export type ServiceAlertComparator = '>' | '>=' | '<' | '<='

export function getServiceAlertComparatorOptions(t: TranslateFn = defaultT): {
  value: ServiceAlertComparator
  label: string
}[] {
  return [
    { value: '>', label: t('serviceMonitoring.comparator.gt') },
    { value: '>=', label: t('serviceMonitoring.comparator.gte') },
    { value: '<', label: t('serviceMonitoring.comparator.lt') },
    { value: '<=', label: t('serviceMonitoring.comparator.lte') },
  ]
}

export const SERVICE_ALERT_COMPARATOR_OPTIONS: {
  value: ServiceAlertComparator
  label: string
}[] = getServiceAlertComparatorOptions()
