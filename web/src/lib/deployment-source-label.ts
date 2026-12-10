// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { DeploymentResponse } from '@/api/client'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export function deploymentSourceLabel(
  deployment: Pick<DeploymentResponse, 'branch' | 'metadata'>,
  t: TranslateFn = defaultT
): string {
  if (deployment.branch) return deployment.branch

  switch (deployment.metadata?.deploymentSourceType) {
    case 'docker_image':
      return t('deploySource.dockerImage')
    case 'static_files':
      return t('deploySource.staticFiles')
    case 'uploaded_source':
      return t('deploySource.uploadedSource')
    default:
      return t('deploySource.manualSource')
  }
}
