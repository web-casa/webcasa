// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse } from '@/api/client'
import { EmptyState } from '@/components/ui/empty-state'
import { useI18n } from '@/i18n'
import { PageHeader } from '@temps-sdk/ds'
import { Key } from 'lucide-react'

interface DeploymentTokensSettingsProps {
  project: ProjectResponse
}

export function DeploymentTokensSettings({
  project,
}: DeploymentTokensSettingsProps) {
  const { t } = useI18n()
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('projectSettings.deploymentTokens.title')}
        description={t('projectSettings.deploymentTokens.description', {
          name: project.name,
        })}
      />
      <EmptyState
        size="compact"
        icon={Key}
        title={t('projectSettings.deploymentTokens.disabledTitle')}
        description={t('projectSettings.deploymentTokens.disabledDescription')}
      />
    </div>
  )
}
