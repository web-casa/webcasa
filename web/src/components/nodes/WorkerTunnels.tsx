// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeInfoResponse } from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'
import type { ConnectorNodeView } from '@/lib/tunnel-domains'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** What a replica's reported state means, for the operator (localized). */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with WorkerTunnels
export function formatReplicaState(
  replica: ConnectorNodeView,
  t: TranslateFn = defaultT
): {
  label: string
  ok: boolean
} {
  switch (replica.state) {
    case 'ready':
      return { label: t('nodesIngress.replica.connected'), ok: true }
    case 'starting':
      return { label: t('nodesIngress.replica.starting'), ok: false }
    case 'pending':
      return { label: t('nodesIngress.replica.pending'), ok: false }
    case 'refused':
      return { label: t('nodesIngress.replica.refused'), ok: false }
    case 'degraded':
      return { label: t('nodesIngress.replica.degraded'), ok: false }
    default:
      return { label: t('nodesIngress.replica.notRunning'), ok: false }
  }
}

/** What a replica's reported state means, for the operator (single-arg `.map`-safe English default). */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with WorkerTunnels
export function replicaState(replica: ConnectorNodeView): {
  label: string
  ok: boolean
} {
  return formatReplicaState(replica, defaultT)
}

export function WorkerTunnels(_props: {
  node: NodeInfoResponse
  allowed: boolean
  recommended: boolean
}) {
  return null
}
