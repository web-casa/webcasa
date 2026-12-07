// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/** Select value for the environment's optional agentless SSH server target. */
export type TargetSshServerSelect = 'inherit' | `${number}`

/**
 * Keep an empty node selection in the request. The environment settings API
 * uses `[]` to clear an existing placement override, while `null` means the
 * field was not provided and therefore leaves the current override unchanged.
 */
export function targetNodesToPayload(targetNodes: number[]): number[] {
  return targetNodes
}

/** Keep an empty label object in the request for the same clear semantics. */
export function targetLabelsToPayload(
  targetLabels: Record<string, string>
): Record<string, string> {
  return targetLabels
}

/**
 * Map a nullable `targetSshServerId` from the API into a Select value.
 * `null`/`undefined`/non-positive maps to `'inherit'`.
 */
export function targetSshServerIdToSelect(
  value: number | null | undefined
): TargetSshServerSelect {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return `${value}`
  }
  return 'inherit'
}

/**
 * Map the Select value back to the tri-state API payload:
 * `'inherit'` -> `null` (clears override), numeric string -> integer server ID.
 */
export function targetSshServerIdToPayload(
  value: TargetSshServerSelect
): number | null {
  if (value === 'inherit') return null
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

/**
 * Matches the backend `is_host_key_deployable` rule: an SSH server must have a
 * pinned host key fingerprint and must not be in `host_key_mismatch` state.
 */
export function isSshServerDeployable(server: {
  host_key_fingerprint?: string | null
  status?: string | null
}): boolean {
  const fingerprint = server.host_key_fingerprint?.trim() ?? ''
  return fingerprint.length > 0 && server.status !== 'host_key_mismatch'
}

/**
 * Build mutually exclusive placement fields for `PATCH /environments/{id}/settings`.
 * Selecting an SSH server clears cluster node/label overrides; clearing SSH
 * sends `target_ssh_server_id: null` alongside the selected nodes/labels.
 */
export function buildPlacementPayload(params: {
  targetSshServer: TargetSshServerSelect
  targetNodes: number[]
  targetLabels: Record<string, string>
}): {
  target_ssh_server_id: number | null
  target_nodes: number[]
  target_labels: Record<string, string>
} {
  const sshId = targetSshServerIdToPayload(params.targetSshServer)
  if (sshId !== null) {
    return {
      target_ssh_server_id: sshId,
      target_nodes: [],
      target_labels: {},
    }
  }
  return {
    target_ssh_server_id: null,
    target_nodes: targetNodesToPayload(params.targetNodes),
    target_labels: targetLabelsToPayload(params.targetLabels),
  }
}
