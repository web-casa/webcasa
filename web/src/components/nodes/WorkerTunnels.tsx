// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeInfoResponse } from '@/api/client/types.gen'
import type { ConnectorNodeView } from '@/lib/tunnel-domains'

/** What a replica's reported state means, for the operator. */
export function replicaState(replica: ConnectorNodeView): {
  label: string
  ok: boolean
} {
  switch (replica.state) {
    case 'ready':
      return { label: 'Connected', ok: true }
    case 'starting':
      return { label: 'Starting', ok: false }
    case 'pending':
      return { label: 'Waiting for the worker to pick it up', ok: false }
    case 'refused':
      return { label: 'Refused by the worker', ok: false }
    case 'degraded':
      return { label: 'Degraded', ok: false }
    default:
      return { label: 'Not running', ok: false }
  }
}

export function WorkerTunnels(_props: {
  node: NodeInfoResponse
  allowed: boolean
  recommended: boolean
}) {
  return null
}
