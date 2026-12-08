// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { PageContainer } from '@temps-sdk/ds'
import { ServerMonitoring } from '@/components/monitoring/ServerMonitoring'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useI18n } from '@/i18n'
import { usePageTitle } from '@/hooks/usePageTitle'

export function Server() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  usePageTitle(t('server.title'))
  useEffect(() => {
    setBreadcrumbs([
      { label: 'Server', href: '/monitoring/server', kind: 'static' },
    ])
  }, [setBreadcrumbs])
  return (
    <PageContainer>
      <ServerMonitoring />
    </PageContainer>
  )
}
