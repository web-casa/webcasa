// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeInfoResponse } from '@/api/client'
import {
  clusterDnsStatusOptions,
  listSystemAlarmsOptions,
  nodeMetricsGetAlertRulesOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useI18n, type I18nContextValue } from '@/i18n'
import {
  alarmsOfRules,
  nodeSectionUrl,
  type NodeAlert,
  type NodeAlertInput,
} from '@/lib/node-detail'
import { cn } from '@/lib/utils'
import { formatStaleSnapshotLine } from '@/lib/worker-ingress'
import { nodeIsUnreachable, WORKER_NODES_URL } from '@/lib/worker-nodes'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router'

/** Alarm type of a node alert rule (`temps_monitoring::evaluator`). */
const NODE_ALARM_TYPE = 'node_metric_threshold'

function formatSilentDuration(
  heartbeat: string,
  now: number,
  tPlural: I18nContextValue['tPlural']
): string {
  const minutes = Math.max(
    1,
    Math.round((now - Date.parse(heartbeat)) / 60_000)
  )
  if (minutes < 60) {
    return tPlural(
      minutes,
      'nodesLifecycle.overviewAlerts.durationMinutesOne',
      'nodesLifecycle.overviewAlerts.durationMinutesOther',
      { count: minutes }
    )
  }
  const hours = Math.round(minutes / 60)
  if (hours < 48) {
    return tPlural(
      hours,
      'nodesLifecycle.overviewAlerts.durationHoursOne',
      'nodesLifecycle.overviewAlerts.durationHoursOther',
      { count: hours }
    )
  }
  const days = Math.round(hours / 24)
  return tPlural(
    days,
    'nodesLifecycle.overviewAlerts.durationDaysOne',
    'nodesLifecycle.overviewAlerts.durationDaysOther',
    { count: days }
  )
}

function localizedNodeOverviewAlerts(
  input: NodeAlertInput,
  t: I18nContextValue['t'],
  tPlural: I18nContextValue['tPlural']
): NodeAlert[] {
  const { node, dns, firingAlarms = [] } = input
  const now = input.now ?? Date.now()
  const networking = nodeSectionUrl(node.id, 'networking')
  const monitoring = nodeSectionUrl(node.id, 'monitoring')
  const alerts: NodeAlert[] = []

  const draining = node.status === 'draining' || node.status === 'drained'
  if (
    !draining &&
    (node.status === 'offline' || nodeIsUnreachable(node, now))
  ) {
    alerts.push({
      key: 'unreachable',
      tone: 'error',
      title: t('nodesLifecycle.overviewAlerts.unreachableTitle', {
        name: node.name,
      }),
      description: node.last_heartbeat
        ? t('nodesLifecycle.overviewAlerts.unreachableSilent', {
            duration: formatSilentDuration(node.last_heartbeat, now, tPlural),
          })
        : t('nodesLifecycle.overviewAlerts.unreachableNever'),
    })
  }

  for (const alarm of firingAlarms) {
    alerts.push({
      key: `alarm-${alarm.id}`,
      tone: alarm.severity === 'critical' ? 'error' : 'warn',
      title: alarm.title,
      description:
        alarm.message ?? t('nodesLifecycle.overviewAlerts.alarmFallback'),
      action: {
        label: t('nodesLifecycle.overviewAlerts.openMonitoring'),
        to: monitoring,
      },
    })
  }

  if (dns?.enabled && dns.running === false) {
    alerts.push({
      key: 'dns-down',
      tone: 'error',
      title: t('nodesLifecycle.overviewAlerts.dnsDownTitle'),
      description: dns.lastError
        ? t('nodesLifecycle.overviewAlerts.dnsDownWithError', {
            error: dns.lastError,
          })
        : t('nodesLifecycle.overviewAlerts.dnsDownDescription'),
      action: {
        label: t('nodesLifecycle.overviewAlerts.openNetworking'),
        to: networking,
      },
    })
  }

  if (node.compute_cidr && node.overlay_status === 'unavailable') {
    alerts.push({
      key: 'overlay',
      tone: 'warn',
      title: t('nodesLifecycle.overviewAlerts.overlayUnavailableTitle'),
      description:
        node.overlay_last_error ??
        t('nodesLifecycle.overviewAlerts.overlayUnavailableFallback'),
      action: {
        label: t('nodesLifecycle.overviewAlerts.openNetworking'),
        to: networking,
      },
    })
  }

  const stale = formatStaleSnapshotLine(node, now, t)
  if (stale) {
    alerts.push({
      key: 'ingress',
      tone: 'warn',
      title: t('nodesLifecycle.overviewAlerts.staleSnapshotTitle'),
      description: stale,
      action: {
        label: t('nodesLifecycle.overviewAlerts.openNetworking'),
        to: networking,
      },
    })
  } else if (node.public_ingress_enabled && node.public_ingress_last_error) {
    alerts.push({
      key: 'ingress',
      tone: 'warn',
      title: t('nodesLifecycle.overviewAlerts.ingressErrorTitle'),
      description: node.public_ingress_last_error,
      action: {
        label: t('nodesLifecycle.overviewAlerts.openNetworking'),
        to: networking,
      },
    })
  }

  if (dns?.enabled && dns.applicationsWithoutResolver > 0) {
    const count = dns.applicationsWithoutResolver
    alerts.push({
      key: 'dns-stale',
      tone: 'warn',
      title: tPlural(
        count,
        'nodesLifecycle.overviewAlerts.dnsStaleTitleOne',
        'nodesLifecycle.overviewAlerts.dnsStaleTitleOther',
        { count }
      ),
      description: t('nodesLifecycle.overviewAlerts.dnsStaleDescription'),
      action: {
        label: t('nodesLifecycle.overviewAlerts.showApplications'),
        to: `${WORKER_NODES_URL}#cluster-dns`,
      },
    })
  }

  return alerts.sort(
    (a, b) => Number(b.tone === 'error') - Number(a.tone === 'error')
  )
}

/**
 * What needs attention on a node, above its metrics. Each source is
 * best-effort: a role that cannot read the cluster DNS status or the alarms
 * still sees the node's own problems.
 */
export function NodeOverviewAlerts({ node }: { node: NodeInfoResponse }) {
  const { t, tPlural } = useI18n()
  const dnsStatus = useQuery({
    ...clusterDnsStatusOptions(),
    retry: false,
    refetchInterval: 30_000,
  })
  const rules = useQuery({
    ...nodeMetricsGetAlertRulesOptions({ path: { id: node.id } }),
    retry: false,
    staleTime: 30_000,
  })
  const alarms = useQuery({
    ...listSystemAlarmsOptions({
      query: { alarm_type: NODE_ALARM_TYPE, status: 'firing', page_size: 100 },
    }),
    retry: false,
    refetchInterval: 30_000,
  })

  const resolver = dnsStatus.data?.nodes.find(
    (entry) => entry.node_id === node.id
  )
  const ruleIds = new Set((rules.data ?? []).map((rule) => rule.id))
  const firing = alarmsOfRules(alarms.data?.items ?? [], ruleIds)
  const alerts = localizedNodeOverviewAlerts(
    {
      node,
      dns: dnsStatus.data
        ? {
            enabled: dnsStatus.data.cluster_dns_enabled,
            running: resolver?.dns_resolver_running,
            lastError: resolver?.dns_resolver_last_error,
            applicationsWithoutResolver: (
              dnsStatus.data.deployments_without_resolver ?? []
            ).filter((entry) =>
              entry.hosts.some((host) => host.node_id === node.id)
            ).length,
          }
        : undefined,
      firingAlarms: firing,
    },
    t,
    tPlural
  )

  return <NodeAlertList alerts={alerts} />
}

export function NodeAlertList({ alerts }: { alerts: NodeAlert[] }) {
  if (alerts.length === 0) return null
  return (
    <div className="space-y-3">
      {alerts.map((alert) => (
        <Alert
          key={alert.key}
          variant={alert.tone === 'error' ? 'destructive' : undefined}
          className={cn(
            alert.tone === 'warn' && 'border-amber-500/30 bg-amber-500/5'
          )}
        >
          {alert.tone === 'error' ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          )}
          <AlertTitle>{alert.title}</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{alert.description}</p>
            {alert.action && (
              <Button asChild size="sm" variant="outline">
                <Link to={alert.action.to}>{alert.action.label}</Link>
              </Button>
            )}
          </AlertDescription>
        </Alert>
      ))}
    </div>
  )
}
