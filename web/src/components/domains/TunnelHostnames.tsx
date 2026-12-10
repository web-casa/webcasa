// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Badge } from '@/components/ui/badge'
import { useI18n } from '@/i18n'
import type { ConnectorView, HostnameView } from '@/lib/tunnel-domains'

export function RetryHostnameDns(_props: {
  hostname: string
  connectorId?: number | null
}) {
  return null
}

export function StateBadge({ view }: { view: HostnameView }) {
  const { t } = useI18n()
  if (view.state === 'published') {
    return (
      <Badge variant="success-subtle">{t('tunnelHosts.state.published')}</Badge>
    )
  }
  if (view.state === 'error') {
    return (
      <Badge variant="destructive-subtle">
        {t('tunnelHosts.state.failed')}
      </Badge>
    )
  }
  if (view.state === 'pending') {
    return (
      <Badge variant="warning-subtle">{t('tunnelHosts.state.pending')}</Badge>
    )
  }
  return (
    <Badge variant="neutral-subtle">
      {t('tunnelHosts.state.notPublished')}
    </Badge>
  )
}

export function HostnameChoice(_props: { view: HostnameView }) {
  return null
}

export function TunnelHostnames(_props: { connector: ConnectorView }) {
  return null
}

export function HostnameTunnelMenu(_props: { hostname: string }) {
  return null
}

export function HostnameTunnelProblem(_props: { hostname: string }) {
  return null
}
