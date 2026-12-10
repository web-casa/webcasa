// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeDnsStatusEntry, NodeInfoResponse } from '@/api/client'
import { clusterDnsStatusOptions } from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useI18n, type I18nContextValue } from '@/i18n'
import type { NodeStatusRow, NodeStatusTone } from '@/lib/node-detail'
import { CLUSTER_DNS_URL } from '@/lib/worker-nodes'
import { useQuery } from '@tanstack/react-query'
import { Network } from 'lucide-react'
import { Link } from 'react-router'

const BADGE: Record<
  NodeStatusTone,
  'success-subtle' | 'warning-subtle' | 'secondary'
> = {
  ok: 'success-subtle',
  warn: 'warning-subtle',
  muted: 'secondary',
}

interface NetworkStatusRow extends NodeStatusRow {
  id: 'private-address' | 'overlay' | 'resolver'
}

function localizedOverlayRow(
  node: Pick<
    NodeInfoResponse,
    'compute_cidr' | 'overlay_status' | 'overlay_last_error'
  >,
  t: I18nContextValue['t']
): NetworkStatusRow {
  const label = t('nodesMesh.networkStatus.crossNodeNetwork')
  if (!node.compute_cidr) {
    return {
      id: 'overlay',
      label,
      value: t('nodesMesh.networkStatus.overlayNoSubnet'),
      tone: 'muted',
      detail: t('nodesMesh.networkStatus.overlayNoSubnetDetail'),
    }
  }
  if (node.overlay_status === 'ready') {
    return {
      id: 'overlay',
      label,
      value: t('nodesMesh.networkStatus.overlayConnected', {
        cidr: node.compute_cidr,
      }),
      tone: 'ok',
    }
  }
  if (node.overlay_status === 'unavailable') {
    return {
      id: 'overlay',
      label,
      value: t('common.unavailable'),
      tone: 'warn',
      detail: node.overlay_last_error,
    }
  }
  return {
    id: 'overlay',
    label,
    value: t('nodesMesh.networkStatus.notReported'),
    tone: 'muted',
  }
}

function localizedResolverRow(
  enabled: boolean | undefined,
  entry: NodeDnsStatusEntry | undefined,
  t: I18nContextValue['t'],
  formatNumber: I18nContextValue['formatNumber']
): NetworkStatusRow {
  const label = t('nodesMesh.networkStatus.clusterDnsResolver')
  if (enabled === undefined) {
    return {
      id: 'resolver',
      label,
      value: t('common.unknown'),
      tone: 'muted',
    }
  }
  if (!enabled) {
    return {
      id: 'resolver',
      label,
      value: t('nodesMesh.networkStatus.dnsOff'),
      tone: 'muted',
    }
  }
  if (entry?.dns_resolver_running) {
    return {
      id: 'resolver',
      label,
      value: t('nodesMesh.networkStatus.dnsRunning', {
        count: formatNumber(entry.dns_resolver_record_count ?? 0),
      }),
      tone: 'ok',
    }
  }
  if (entry?.dns_resolver_running === false) {
    return {
      id: 'resolver',
      label,
      value: t('nodesMesh.networkStatus.dnsDown'),
      tone: 'warn',
      detail: entry.dns_resolver_last_error,
    }
  }
  return {
    id: 'resolver',
    label,
    value: t('nodesMesh.networkStatus.notReported'),
    tone: 'muted',
  }
}

/**
 * This node's place in the cluster network: its overlay subnet and its
 * cluster DNS resolver. Settings that change them are cluster-wide and live
 * on the Worker nodes page; this card links there.
 */
export function NodeNetworkStatusCard({ node }: { node: NodeInfoResponse }) {
  const { t, formatNumber } = useI18n()
  const dns = useQuery({ ...clusterDnsStatusOptions(), retry: false })
  const entry = dns.data?.nodes.find((n) => n.node_id === node.id)
  const rows: NetworkStatusRow[] = [
    {
      id: 'private-address',
      label: t('nodesMesh.networkStatus.privateAddress'),
      value: node.private_address,
      tone: 'muted',
    },
    localizedOverlayRow(node, t),
    localizedResolverRow(dns.data?.cluster_dns_enabled, entry, t, formatNumber),
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Network className="h-4 w-4" />
          {t('nodesMesh.networkStatus.title')}
        </CardTitle>
        <CardDescription>
          {t('nodesMesh.networkStatus.description')}{' '}
          <Link to={CLUSTER_DNS_URL} className="underline underline-offset-2">
            {t('nodesMesh.networkStatus.clusterSettingsLink')}
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="divide-y rounded-lg border">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <dt className="text-sm text-muted-foreground">{row.label}</dt>
              <dd className="space-y-1 sm:text-right">
                {row.id === 'private-address' ? (
                  <span className="font-mono text-sm">{row.value}</span>
                ) : (
                  <Badge variant={BADGE[row.tone]}>{row.value}</Badge>
                )}
                {row.detail && (
                  <p className="max-w-prose text-xs text-muted-foreground">
                    {row.detail}
                  </p>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
