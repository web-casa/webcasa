// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import type { ProjectGroupResponse } from '@/api/client/types.gen'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { getTerms, groupHref } from '@/lib/terminology'

/** Title and breadcrumbs of a page inside a project. */
export function useGroupPageChrome(group: ProjectGroupResponse, title: string) {
  const { t } = useI18n()
  const terms = getTerms(t)
  usePageTitle(`${title} · ${group.name}`)
  const { setBreadcrumbs } = useBreadcrumbs()
  useEffect(() => {
    setBreadcrumbs([
      { label: terms.group.plural, href: '/projects' },
      { label: group.name, href: groupHref(group.slug) },
      { label: title },
    ])
  }, [group.name, group.slug, setBreadcrumbs, terms.group.plural, title])
}
