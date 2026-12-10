// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { GitImportClone } from '@/components/project/GitImportClone'
import { PageContainer } from '@/components/layout/PageContainer'
import { useI18n } from '@/i18n'

export function NewProject() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()

  useEffect(() => {
    setBreadcrumbs([
      { label: t('newProject.breadcrumb.projects'), href: '/projects' },
      { label: t('newProject.breadcrumb.newService') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('newProject.pageTitle'))

  return (
    <PageContainer>
      <GitImportClone mode="navigation" />
    </PageContainer>
  )
}
