// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Whether names under the preview domain reach anyone (ADR 068 D2), shown
// under the field that sets it. Always rendered: `localho.st` is the default
// and the operator should learn here, not after a deploy, that it is
// local-only.

import { AlertTriangle, CheckCircle2, Globe } from 'lucide-react'
import { Link } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useI18n, type TranslationKey } from '@/i18n'

export type PreviewDomainStatusKind =
  'local_only' | 'unresolved' | 'no_way_in' | 'usable'

export interface PreviewDomainStatusResponse {
  checked_at: string
  preview_domain: string
  reason: string
  status: PreviewDomainStatusKind
  tunnel_environment_hosts?: string | null
}

const TITLE_KEYS: Record<
  PreviewDomainStatusResponse['status'],
  TranslationKey
> = {
  local_only: 'settingsPage.previewDomain.localOnlyTitle',
  unresolved: 'settingsPage.previewDomain.unresolvedTitle',
  no_way_in: 'settingsPage.previewDomain.noWayInTitle',
  usable: 'settingsPage.previewDomain.usableTitle',
}

export function PreviewDomainStatus() {
  return null
}

export function PreviewDomainStatusView({
  status,
}: {
  status: PreviewDomainStatusResponse
}) {
  const { t } = useI18n()
  if (status.status === 'usable') {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CheckCircle2
          aria-hidden="true"
          className="size-4 shrink-0 text-emerald-600"
        />
        <span>
          {t(TITLE_KEYS.usable)}. {status.reason}
        </span>
      </p>
    )
  }
  if (status.tunnel_environment_hosts) {
    // ADR 068 D3: a tunnel gives every environment an address, so apps are
    // reachable whatever this domain resolves to.
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CheckCircle2
          aria-hidden="true"
          className="size-4 shrink-0 text-emerald-600"
        />
        <span>
          {t('settingsPage.previewDomain.tunnelPrefix', {
            hosts: status.tunnel_environment_hosts,
            reason: status.reason,
          })}
          <Link className="underline" to="/settings/nodes/ingress">
            {t('settingsPage.previewDomain.manageTunnels')}
          </Link>
        </span>
      </p>
    )
  }
  if (status.status === 'unresolved') {
    // Broken whatever the operator intends: nobody can open these names.
    return (
      <Alert variant="warning">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>{t(TITLE_KEYS.unresolved)}</AlertTitle>
        <AlertDescription className="space-y-1">
          <p>{status.reason}</p>
          <p>
            {t('settingsPage.previewDomain.unresolvedHintPrefix')}
            <Link className="underline" to="/settings/nodes/ingress">
              {t('settingsPage.previewDomain.ingressLink')}
            </Link>
            {t('settingsPage.previewDomain.hintSuffix')}
          </p>
        </AlertDescription>
      </Alert>
    )
  }
  // Local-only or private: often exactly what the operator wants (a LAN or
  // single-machine install), so state the fact and how to change it, without
  // an alert.
  return (
    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
      <Globe aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        {t(TITLE_KEYS[status.status])}. {status.reason}
        {t('settingsPage.previewDomain.privateHintPrefix')}
        <Link className="underline" to="/settings/nodes/ingress">
          {t('settingsPage.previewDomain.ingressLink')}
        </Link>
        {t('settingsPage.previewDomain.hintSuffix')}
      </span>
    </p>
  )
}
