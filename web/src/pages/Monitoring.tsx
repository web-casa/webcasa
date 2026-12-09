// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  DEFAULT_MONITORING_SECTION,
  monitoringSectionLabel,
} from '@/components/monitoring/monitoring-sections'
import { ALERTS_URL } from '@/lib/server-navigation'
import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { PageContainer } from '@/components/layout/PageContainer'
import { useI18n, type TranslationKey } from '@/i18n'

const SECTION_LABEL_KEYS: Record<string, TranslationKey> = {
  alarms: 'monitoringPage.sectionAlarms',
  rules: 'monitoringPage.sectionRules',
  alerts: 'monitoringPage.sectionEvents',
  notifications: 'monitoringPage.sectionPreferences',
  server: 'monitoringPage.sectionServer',
}

export function Monitoring() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const location = useLocation()
  const sectionId =
    location.pathname.split('/')[2] || DEFAULT_MONITORING_SECTION
  const sectionLabelKey = SECTION_LABEL_KEYS[sectionId]
  const sectionLabel = sectionLabelKey
    ? t(sectionLabelKey)
    : monitoringSectionLabel(sectionId)

  useEffect(() => {
    setBreadcrumbs([
      { label: t('monitoringPage.breadcrumbRoot'), href: ALERTS_URL },
      ...(sectionLabel ? [{ label: sectionLabel }] : []),
    ])
  }, [sectionLabel, setBreadcrumbs, t])

  usePageTitle(t('monitoringPage.pageTitle'))

  return (
    <div className="flex-1 overflow-auto">
      <PageContainer innerClassName="space-y-6">
        <Outlet />
      </PageContainer>
    </div>
  )
}
