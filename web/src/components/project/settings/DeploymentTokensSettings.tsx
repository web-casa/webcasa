// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse } from '@/api/client'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@temps-sdk/ds'
import { Key } from 'lucide-react'

interface DeploymentTokensSettingsProps {
  project: ProjectResponse
}

export function DeploymentTokensSettings({
  project,
}: DeploymentTokensSettingsProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Deployment tokens"
        description={`Scoped runtime tokens for ${project.name}.`}
      />
      <EmptyState
        size="compact"
        icon={Key}
        title="Deployment tokens are not enabled"
        description="Per-project deployment tokens are not included in this Web.Casa edition. Use API keys or environment variables to authenticate service integrations."
      />
    </div>
  )
}
