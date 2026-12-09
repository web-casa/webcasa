// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  ComposeCheckErrorClass,
  ComposeHostStatusResponse,
  ComposeValidationReportResponse,
} from '@/api/client'
import { translate, type TranslateFn, type TranslationKey } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const ERROR_CLASS_LABEL_KEYS: Record<ComposeCheckErrorClass, TranslationKey> = {
  interpolation: 'projectComposeCheck.errorClass.interpolation',
  policy_violation: 'projectComposeCheck.errorClass.policy_violation',
  invalid_path: 'projectComposeCheck.errorClass.invalid_path',
  invalid_yaml: 'projectComposeCheck.errorClass.invalid_yaml',
  invalid_override: 'projectComposeCheck.errorClass.invalid_override',
  unsupported_compose_version:
    'projectComposeCheck.errorClass.unsupported_compose_version',
  config_resolution: 'projectComposeCheck.errorClass.config_resolution',
  compose_unavailable: 'projectComposeCheck.errorClass.compose_unavailable',
  internal: 'projectComposeCheck.errorClass.internal',
}

const ERROR_CLASS_HINT_KEYS: Record<ComposeCheckErrorClass, TranslationKey> = {
  interpolation: 'projectComposeCheck.errorHint.interpolation',
  policy_violation: 'projectComposeCheck.errorHint.policy_violation',
  invalid_path: 'projectComposeCheck.errorHint.invalid_path',
  invalid_yaml: 'projectComposeCheck.errorHint.invalid_yaml',
  invalid_override: 'projectComposeCheck.errorHint.invalid_override',
  unsupported_compose_version:
    'projectComposeCheck.errorHint.unsupported_compose_version',
  config_resolution: 'projectComposeCheck.errorHint.config_resolution',
  compose_unavailable: 'projectComposeCheck.errorHint.compose_unavailable',
  internal: 'projectComposeCheck.errorHint.internal',
}

export function composeErrorClassLabel(
  errorClass: ComposeCheckErrorClass | null | undefined,
  t: TranslateFn = defaultT
): string {
  return errorClass
    ? t(ERROR_CLASS_LABEL_KEYS[errorClass])
    : t('projectComposeCheck.errorClass.fallback')
}

export function composeErrorClassHint(
  errorClass: ComposeCheckErrorClass | null | undefined,
  t: TranslateFn = defaultT
): string | null {
  return errorClass ? t(ERROR_CLASS_HINT_KEYS[errorClass]) : null
}

/**
 * Operator-facing warning when the host's Docker Compose CLI cannot run the
 * checks Compose deployments need. `null` while the startup probe has not
 * finished, when the CLI is supported, or when this instance runs no Compose
 * workloads (a hosted control plane has no Docker to upgrade).
 */
export function composeHostWarning(
  status: ComposeHostStatusResponse | null | undefined,
  t: TranslateFn = defaultT
): string | null {
  if (
    !status?.applicable ||
    !status.probed ||
    (status.available && status.supported)
  ) {
    return null
  }
  if (status.problem) {
    return status.problem
  }
  return status.available
    ? t('projectComposeCheck.hostWarning.tooOld', {
        version: status.version ?? '',
        minimumVersion: status.minimum_version,
      })
        .replace(/\s+/g, ' ')
        .trim()
    : t('projectComposeCheck.hostWarning.missing')
}

/** How often a probed host status is refreshed, in milliseconds. */
export const COMPOSE_STATUS_REFRESH_MS = 10 * 60 * 1000

/** How often to poll while the startup probe has not finished. */
export const COMPOSE_STATUS_PENDING_POLL_MS = 5 * 1000

/**
 * Refetch interval for the host status: poll quickly until the server's
 * asynchronous startup probe reports, then refresh slowly so a restart with a
 * different Compose installation is noticed.
 */
export function composeStatusRefetchInterval(
  status: ComposeHostStatusResponse | null | undefined
): number {
  return status?.probed
    ? COMPOSE_STATUS_REFRESH_MS
    : COMPOSE_STATUS_PENDING_POLL_MS
}

export interface ComposeValidationWarning {
  title: string
  detail: string
  hint: string | null
}

/** Warning for a project whose last stored Compose check failed. */
export function composeValidationWarning(
  report: ComposeValidationReportResponse | null | undefined,
  t: TranslateFn = defaultT
): ComposeValidationWarning | null {
  if (!report || report.passed) {
    return null
  }
  const label = composeErrorClassLabel(report.error_class, t)
  const reason = /[\u4e00-\u9fff]/.test(label) ? label : label.toLowerCase()
  return {
    title: report.outdated
      ? t('projectComposeCheck.validationWarning.outdatedTitle')
      : t('projectComposeCheck.validationWarning.nextDeployFail', { reason }),
    detail:
      report.error ?? t('projectComposeCheck.validationWarning.defaultDetail'),
    hint: composeErrorClassHint(report.error_class, t),
  }
}

/** A shell-pasteable rendering of a sanitized `docker compose` argv. */
export function composeCommandLine(argv: string[]): string {
  return argv
    .map((arg) =>
      /^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, `'\\''`)}'`
    )
    .join(' ')
}
