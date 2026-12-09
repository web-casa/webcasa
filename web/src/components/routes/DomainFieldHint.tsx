// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'
import { Link } from 'react-router'

/** How the managed-domain read resolved, as the route form sees it. */
export type ManagedDomainsStatus = 'pending' | 'error' | 'empty' | 'available'

/**
 * The line under the Domain field of the Add Route form. It tells a failed or
 * still-running read of the managed domains apart from "none exist", and in
 * the latter case links to where one is added instead of just saying so.
 */
export function DomainFieldHint({
  isLocalMode,
  status,
  inputType,
}: {
  isLocalMode: boolean
  status: ManagedDomainsStatus
  inputType: 'select' | 'manual'
}) {
  const { t } = useI18n()

  if (isLocalMode) {
    return <>{t('domainFieldHint.localMode')}</>
  }
  switch (status) {
    case 'pending':
      return <>{t('domainFieldHint.pending')}</>
    case 'error':
      return <>{t('domainFieldHint.error')}</>
    case 'empty':
      return (
        <>
          {t('domainFieldHint.emptyPrefix')}
          <Link className="underline underline-offset-4" to="/domains/add">
            {t('domainFieldHint.emptyLink')}
          </Link>
          {t('domainFieldHint.emptySuffix')}
        </>
      )
    case 'available':
      return inputType === 'select' ? (
        <>{t('domainFieldHint.availableSelect')}</>
      ) : (
        <>{t('domainFieldHint.availableManual')}</>
      )
  }
}
