// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// What the node page's Sandboxes tab says when it cannot show a list
// (ADR 063). Kept apart from the panel so every state is testable without
// rendering.

import { translate, type TranslateFn } from '@/i18n'
import { problemSetupPath } from '@/lib/api-problem'
import {
  isWorkerNodeRequiredProblem,
  sameOriginSetupPath,
} from '@/lib/worker-nodes'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Why the tab could not load, phrased for the operator. */
export type NodeSandboxesFailure =
  | {
      /** Sandboxes need a worker node and none can take them. */
      kind: 'worker-node-required'
      reason: string
      setupPath: string
    }
  | { kind: 'message'; message: string }

/**
 * Localized variant of {@link nodeSandboxesFailure}. The server's own `detail`
 * is the most specific sentence there is, so it wins verbatim. Without one,
 * the response is a bare HTTP status and is translated with `t`.
 */
export function formatNodeSandboxesFailure(
  error: unknown,
  t: TranslateFn = defaultT
): NodeSandboxesFailure {
  if (isWorkerNodeRequiredProblem(error)) {
    return {
      kind: 'worker-node-required',
      reason:
        detailOf(error) ??
        t('nodesWorkloads.sandboxes.error.workerNodeRequired'),
      setupPath: sameOriginSetupPath(problemSetupPath(error)),
    }
  }
  const detail = detailOf(error)
  if (detail) return { kind: 'message', message: detail }
  return { kind: 'message', message: statusMessage(statusOf(error), t) }
}

/**
 * Turn a failed listing into something the operator can act on. Single-argument
 * English helper safe to pass directly to `Array.map`.
 */
export function nodeSandboxesFailure(error: unknown): NodeSandboxesFailure {
  return formatNodeSandboxesFailure(error, defaultT)
}

function statusMessage(status: number | undefined, t: TranslateFn): string {
  if (status === 404) {
    return t('nodesWorkloads.sandboxes.error.notFound')
  }
  if (status === 401) {
    return t('nodesWorkloads.sandboxes.error.unauthorized')
  }
  if (status === 403) {
    return t('nodesWorkloads.sandboxes.error.forbidden')
  }
  if (status !== undefined && status >= 500) {
    return t('nodesWorkloads.sandboxes.error.serverError')
  }
  return t('nodesWorkloads.sandboxes.error.networkError')
}

function detailOf(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined
  const detail = (error as { detail?: unknown }).detail
  return typeof detail === 'string' && detail.trim().length > 0
    ? detail
    : undefined
}

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined
  const status = (error as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

/**
 * Whether the tab is showing the control plane of a server that runs no
 * workloads. `sandboxesLocal` comes from `PlatformFeatures.sandboxes_local`;
 * unknown (still loading, or an older server without the field) is treated
 * as "runs workloads", which is how every server behaved before it.
 */
export function isControlPlaneWithoutWorkloads(
  isControlPlane: boolean,
  sandboxesLocal: boolean | undefined
): boolean {
  return isControlPlane && sandboxesLocal === false
}

/** Shown on the control plane's own node page when it runs no workloads. */
export const CONTROL_PLANE_RUNS_NO_SANDBOXES_MESSAGE =
  'This control plane runs no workloads, so sandboxes never run here; they run on worker nodes.'
