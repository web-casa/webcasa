// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/**
 * What runs a container, as the containers API reports it in `runtime`.
 * Responses from a server that predates the field carry none: every
 * container such a server lists is a Docker container.
 */
export function containerRuntime(
  container: { runtime?: string | null } | null | undefined
): string {
  const runtime = container?.runtime?.trim().toLowerCase()
  return runtime ? runtime : 'docker'
}

/** The name shown beside the runtime's logo. */
export function containerRuntimeLabel(
  runtime: string,
  t: TranslateFn = defaultT
): string {
  switch (runtime) {
    case 'docker':
      return t('containers.runtime.docker')
    case 'firecracker':
      return t('containers.runtime.firecracker')
    case 'microsandbox':
      return t('containers.runtime.microsandbox')
    default:
      return runtime
  }
}
