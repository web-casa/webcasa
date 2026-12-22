// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn } from '@/i18n'

export interface SshApprovalSummaryInput {
  action_type: string
  server_id?: number
  server_name?: string | null
  summary?: Record<string, unknown> | null
  summary_json?: string | null
}

export interface SshApprovalResultLike {
  exit_code?: number | null
}

export interface SshApprovalStatusLike {
  status: string
  result?: SshApprovalResultLike | null
}

/** Safely normalize an approval summary from either an object or a JSON string. */
export function normalizeSshApprovalSummary(
  summary?: Record<string, unknown> | null,
  summaryJson?: string | null
): Record<string, unknown> | null {
  if (summary && typeof summary === 'object' && !Array.isArray(summary)) {
    return Object.keys(summary).length > 0 ? summary : null
  }
  if (typeof summaryJson === 'string' && summaryJson.trim()) {
    try {
      const parsed: unknown = JSON.parse(summaryJson)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>
        return Object.keys(record).length > 0 ? record : null
      }
    } catch {
      return null
    }
  }
  return null
}

/**
 * Returns true when an SSH approval execution failed either by status or by a
 * non-zero command exit code.
 */
export function isSshApprovalFailed(item: SshApprovalStatusLike): boolean {
  if (item.status === 'failed') return true
  if (
    item.result &&
    typeof item.result.exit_code === 'number' &&
    item.result.exit_code !== 0
  ) {
    return true
  }
  return false
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function positiveInteger(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null
  }
  return Math.trunc(value)
}

function readComposeInfo(summary: Record<string, unknown> | null): {
  target: string | null
  services: string[]
} {
  if (!summary) return { target: null, services: [] }
  const nested =
    summary.compose &&
    typeof summary.compose === 'object' &&
    !Array.isArray(summary.compose)
      ? (summary.compose as Record<string, unknown>)
      : null

  const target =
    nonEmptyString(nested?.project_slug) ??
    nonEmptyString(nested?.project_path) ??
    nonEmptyString(nested?.path) ??
    nonEmptyString(summary.project_path) ??
    nonEmptyString(summary.project_slug) ??
    nonEmptyString(summary.path) ??
    nonEmptyString(summary.compose_dir) ??
    null

  const rawServices = nested?.service_names ?? summary.service_names
  const services = Array.isArray(rawServices)
    ? rawServices
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : []

  return { target, services }
}

/**
 * Formats an SSH approval action and its structured summary into a single
 * human-readable sentence in the active locale.
 */
export function formatSshApprovalSummary(
  item: SshApprovalSummaryInput,
  t: TranslateFn
): string {
  const server =
    nonEmptyString(item.server_name) ??
    t('ssh.approval.serverFallback', {
      id: item.server_id !== undefined ? String(item.server_id) : '?',
    })
  const summary = normalizeSshApprovalSummary(item.summary, item.summary_json)

  switch (item.action_type) {
    case 'compose_up': {
      const { target, services } = readComposeInfo(summary)
      if (!target) {
        return t('ssh.approval.summaryGeneric', {
          action: item.action_type,
          server,
        })
      }
      if (services.length > 0) {
        return t('ssh.approval.summaryComposeUpWithServices', {
          server,
          target,
          services: services.join(', '),
        })
      }
      return t('ssh.approval.summaryComposeUp', { server, target })
    }
    case 'compose_down': {
      const { target } = readComposeInfo(summary)
      if (!target) {
        return t('ssh.approval.summaryGeneric', {
          action: item.action_type,
          server,
        })
      }
      return t('ssh.approval.summaryComposeDown', { server, target })
    }
    case 'compose_pull': {
      const { target } = readComposeInfo(summary)
      if (!target) {
        return t('ssh.approval.summaryGeneric', {
          action: item.action_type,
          server,
        })
      }
      return t('ssh.approval.summaryComposePull', { server, target })
    }
    case 'container_restart': {
      const container = nonEmptyString(summary?.container)
      if (!container) {
        return t('ssh.approval.summaryGeneric', {
          action: item.action_type,
          server,
        })
      }
      return t('ssh.approval.summaryContainerRestart', { server, container })
    }
    case 'container_logs': {
      const container = nonEmptyString(summary?.container)
      if (!container) {
        return t('ssh.approval.summaryGeneric', {
          action: item.action_type,
          server,
        })
      }
      const tail = positiveInteger(summary?.tail)
      if (tail !== null) {
        return t('ssh.approval.summaryContainerLogsTail', {
          server,
          container,
          tail: String(tail),
        })
      }
      return t('ssh.approval.summaryContainerLogs', { server, container })
    }
    default:
      return t('ssh.approval.summaryGeneric', {
        action: item.action_type,
        server,
      })
  }
}
