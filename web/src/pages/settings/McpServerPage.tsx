// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader, SettingsSurface } from '@temps-sdk/ds'
import { McpServerCard } from '@/components/settings/McpServerCard'
import { OpsMemorySettingsCard } from '@/components/settings/OpsMemorySettingsCard'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { useEffect } from 'react'

export function McpServerPage() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsMcp.title') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsMcp.title'))

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settingsMcp.title')}
        description={t('settingsMcp.description')}
      />
      <SettingsSurface>
        <div className="space-y-6">
          <McpServerCard />
          <OpsMemorySettingsCard />
        </div>
      </SettingsSurface>
    </div>
  )
}
