// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// How visitors reach a worker, as a badge for the node list and header.

import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { NodeInfoResponse } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { ingressSetupUrl } from '@/components/nodes/ingress-setup'
import { useI18n } from '@/i18n'
import { allTunnelsOptions } from '@/lib/tunnel-domains'
import { workerIngressWay } from '@/lib/worker-ingress'

export function WorkerIngressBadge({
  node,
  linkSetup = true,
}: {
  node: NodeInfoResponse
  /** "No ingress" links to the setup page, except on that page itself. */
  linkSetup?: boolean
}) {
  const { t } = useI18n()
  // Shared with the ingress card's queries, so no extra request per row.
  const connectorsQuery = useQuery(allTunnelsOptions())
  if (node.role === 'control-plane' || !connectorsQuery.data) return null
  const way = workerIngressWay(node, connectorsQuery.data)
  if (way.kind === 'tunnel') {
    return (
      <Badge variant="outline" className="text-xs">
        {t('nodesIngress.badge.tunnel', {
          providers: way.providers.join(', '),
        })}
      </Badge>
    )
  }
  if (way.kind === 'direct') {
    return (
      <Badge
        variant="outline"
        className={
          way.running
            ? 'text-xs'
            : 'border-amber-500/40 text-xs text-amber-700 dark:text-amber-400'
        }
        title={
          way.running
            ? undefined
            : t('nodesIngress.badge.directNotRunningTitle')
        }
      >
        {way.running
          ? t('nodesIngress.badge.directRunning')
          : t('nodesIngress.badge.directNotRunning')}
      </Badge>
    )
  }
  const badge = (
    <Badge
      variant="outline"
      className="border-amber-500/40 text-xs text-amber-700 dark:text-amber-400"
      title={t('nodesIngress.badge.noneTitle')}
    >
      {t('nodesIngress.badge.none')}
    </Badge>
  )
  if (!linkSetup || node.status !== 'active') return badge
  return (
    <Link
      to={ingressSetupUrl({ worker: node.id })}
      aria-label={t('nodesIngress.badge.noneAria', { name: node.name })}
      className="rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      // Node rows open the node on click; this opens the setup instead.
      onClick={(event) => event.stopPropagation()}
    >
      {badge}
    </Link>
  )
}
