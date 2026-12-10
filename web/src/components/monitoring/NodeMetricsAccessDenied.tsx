// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMemo } from 'react'
import { ReadFailure } from '@/components/ui/read-failure'
import { useI18n } from '@/i18n'

/**
 * What the server answers a role without `settings:read` when it asks for
 * node metrics. The pages that show them render this once instead of sending
 * (and re-sending, on a timer) requests that are certain to be refused.
 */
export function NodeMetricsAccessDenied() {
  const { t } = useI18n()
  const refusal = useMemo(
    () => ({
      status: 403,
      title: t('nodeScope.accessDenied.title'),
      detail: t('nodeScope.accessDenied.detail'),
    }),
    [t]
  )
  return (
    <ReadFailure
      resource={t('nodeScope.accessDenied.resource')}
      error={refusal}
    />
  )
}
