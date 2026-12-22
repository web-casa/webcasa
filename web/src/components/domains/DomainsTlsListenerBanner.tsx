// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { getHostFactsOptions } from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useI18n } from '@/i18n'

/**
 * Non-blocking warning shown on the Domains page when the control plane is
 * running in HTTP-only mode without `--tls-address` configured.
 */
export function DomainsTlsListenerBanner() {
  const { t } = useI18n()

  const hostFactsQuery = useQuery({
    ...getHostFactsOptions(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  const facts = hostFactsQuery.data
  if (!facts || facts.tls_listener_enabled !== false) {
    return null
  }

  return (
    <Alert
      role="alert"
      className="border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100"
    >
      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
      <AlertTitle>{t('domains.tlsListenerDisabled.title')}</AlertTitle>
      <AlertDescription className="space-y-1 text-xs">
        <p>{t('domains.tlsListenerDisabled.description')}</p>
        {facts.http_address ? (
          <p className="font-mono text-[11px] opacity-85">
            {t('domains.tlsListenerDisabled.httpAddress', {
              address: facts.http_address,
            })}
          </p>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
