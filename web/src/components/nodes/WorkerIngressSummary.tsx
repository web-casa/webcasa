// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// How visitors reach a worker, as it stands: read-only. Changing it is
// behind the card's Change button (WorkerIngressCard).

import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  allTunnelsOptions,
  type ConnectorView,
  type HostnameView,
} from '@/lib/tunnel-domains'
import type {
  NodeInfoResponse,
  PublicIngressSettings,
} from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { TunnelLinks } from '@/components/nodes/TunnelLinks'
import { formatReplicaState } from '@/components/nodes/WorkerTunnels'
import { Link } from 'react-router'
import { ingressSetupUrl } from '@/components/nodes/ingress-setup'
import { formatLocalizedNumber, selectPluralKey, useI18n } from '@/i18n'
import { formatLeaseSummary } from '@/lib/ingress-lease'
import { formatWorkerIngressStatus } from '@/lib/worker-ingress'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 space-y-1 text-sm">{children}</dd>
    </div>
  )
}

function Status({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
      ) : (
        <XCircle className="h-4 w-4 shrink-0 text-destructive" />
      )}
      {children}
    </span>
  )
}

function TunnelRow({
  connector,
  nodeId,
  providerName,
}: {
  connector: ConnectorView
  nodeId: number
  providerName: string
}) {
  const { t, locale } = useI18n()
  const replica = connector.nodes.find((n) => n.node_id === nodeId)
  const hosts: HostnameView[] = []
  const live = hosts.filter((h) => h.state === 'published')
  const failing = hosts.filter((h) => h.state === 'error').length
  const others = connector.nodes.length - 1

  let status: { ok: boolean; label: string }
  if (connector.status === 'error') {
    status = {
      ok: false,
      label:
        connector.last_error ?? t('nodesIngress.summary.providerRefusedTunnel'),
    }
  } else if (connector.status === 'pending' || !replica) {
    status = { ok: false, label: t('nodesIngress.summary.beingCreated') }
  } else {
    const replicaStatus = formatReplicaState(replica, t)
    status = {
      ok: replicaStatus.ok,
      label: replica.last_error
        ? t('nodesIngress.common.labelWithDetail', {
            label: replicaStatus.label,
            detail: replica.last_error,
          })
        : replicaStatus.label,
    }
  }

  return (
    <Row label={t('nodesIngress.summary.tunnelRowLabel')}>
      <p>
        <span className="font-medium">{connector.name}</span>{' '}
        <span className="text-muted-foreground">
          {t('nodesIngress.summary.tunnelMeta', {
            provider: providerName,
            domain: connector.domain,
          })}
          {others > 0 &&
            t(
              selectPluralKey(
                locale,
                others,
                'nodesIngress.summary.alsoOnOthers.one',
                'nodesIngress.summary.alsoOnOthers.other'
              ),
              { count: formatLocalizedNumber(locale, others) }
            )}
        </span>
      </p>
      <Status ok={status.ok}>{status.label}</Status>
      {connector.status === 'ready' && replica?.state === 'ready' && (
        <TunnelLinks
          connector={connector}
          nodeId={nodeId}
          readyConnections={replica.ready_connections}
        />
      )}
      {live.length > 0 ? (
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
          {live.map((h) => (
            <a
              key={h.hostname}
              className="inline-flex items-center gap-1 hover:underline"
              href={`https://${h.hostname}`}
              target="_blank"
              rel="noreferrer"
            >
              {h.hostname} <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t('nodesIngress.summary.noAppsPublished')}
        </p>
      )}
      {failing > 0 && (
        <p className="text-xs text-destructive">
          {t(
            selectPluralKey(
              locale,
              failing,
              'nodesIngress.summary.failingHostnames.one',
              'nodesIngress.summary.failingHostnames.other'
            ),
            { count: formatLocalizedNumber(locale, failing) }
          )}
        </p>
      )}
    </Row>
  )
}

export function WorkerIngressSummary({
  node,
  settings,
  onChange,
}: {
  node: NodeInfoResponse
  settings: PublicIngressSettings
  onChange: () => void
}) {
  const { t, locale } = useI18n()
  const connectorsQuery = useQuery({
    ...allTunnelsOptions(),
    refetchInterval: 10_000,
  })
  const here = (connectorsQuery.data ?? []).filter((c) =>
    c.nodes.some((n) => n.node_id === node.id)
  )
  const providerName = (kind: string) => kind
  const state = formatWorkerIngressStatus(node, undefined, t)
  const listenersRunning =
    state.label === t('nodesShared.ingress.status.listenersRunningLabel')
  const workerOff = settings.mode === 'off'
  const listen =
    settings.listening_http ??
    `${settings.listen_address ?? t('nodesIngress.summary.defaultAddress')}:${settings.http_port}`

  if (!workerOff && here.length === 0 && !settings.enabled) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed p-3">
        <p className="text-sm text-muted-foreground">
          {t('nodesIngress.summary.unreachableYet')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to={ingressSetupUrl({ worker: node.id })}>
              {t('nodesIngress.summary.setUpIngress')}
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={onChange}>
            {t('nodesIngress.summary.configureHere')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <dl className="space-y-3">
      {here.map((connector) => (
        <TunnelRow
          key={connector.id}
          connector={connector}
          nodeId={node.id}
          providerName={providerName(connector.provider)}
        />
      ))}
      <Row label={t('nodesIngress.summary.openPortsLabel')}>
        {workerOff ? (
          <p className="text-muted-foreground">
            {t('nodesIngress.summary.openPortsWorkerOff')}
          </p>
        ) : !settings.enabled ? (
          <p className="text-muted-foreground">
            {t('nodesIngress.summary.openPortsOff')}
          </p>
        ) : (
          <>
            <p>
              {listen}
              {settings.listening_https &&
                t('nodesIngress.summary.andAddress', {
                  address: settings.listening_https,
                })}
              {settings.effective_public_address && (
                <span className="text-muted-foreground">
                  {t('nodesIngress.summary.publicAddress', {
                    address: settings.effective_public_address,
                  })}
                </span>
              )}
            </p>
            <Status ok={listenersRunning}>
              {listenersRunning
                ? state.label
                : t('nodesIngress.common.labelWithDetail', {
                    label: state.label,
                    detail: state.description,
                  })}
            </Status>
          </>
        )}
      </Row>
      {!workerOff && (
        <Row label={t('nodesIngress.lease.heading')}>
          <p>
            {t('nodesIngress.summary.keepsServingFor', {
              lease: formatLeaseSummary(settings, t, locale),
            })}
            <span className="text-muted-foreground">
              {t('nodesIngress.summary.removedWhileUnreachableHint')}
            </span>
          </p>
        </Row>
      )}
    </dl>
  )
}
