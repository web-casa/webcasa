// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageNamedByChromeContext } from '@temps-sdk/ds'
import type { ReactNode } from 'react'
import { PageContainer } from '@/components/layout/PageContainer'
import { useI18n, type TranslationKey } from '@/i18n'
import {
  GROUP_NAV_SECTIONS,
  groupPathHref,
  groupSectionHref,
  resolveGroupLocation,
  type GroupSectionId,
} from '@/lib/console-scope'
import type { GroupMember } from '@/lib/group-scoped-lists'
import {
  sectionAvailability,
  type ServiceKindSource,
} from '@/lib/service-kinds'
import { listsAsTab } from './area-state'
import { EntityViewTabs } from './EntityViewTabs'
import { useGroupAreaStates } from './use-group-area-states'

const SECTION_TITLE_KEYS: Record<GroupSectionId, TranslationKey> = {
  overview: 'groupChrome.section.overview',
  deployments: 'groupChrome.section.deployments',
  logs: 'groupChrome.section.logs',
  errors: 'groupChrome.section.errors',
  traces: 'groupChrome.section.traces',
  analytics: 'groupChrome.section.analytics',
  domains: 'groupChrome.section.domains',
  databases: 'groupChrome.section.databases',
  variables: 'groupChrome.section.variables',
  settings: 'groupChrome.section.settings',
}

const TAB_TITLE_KEYS: Record<string, TranslationKey> = {
  databases: 'groupChrome.section.databases',
  backups: 'groupChrome.section.backups',
}

const SECTION_MISSING_KEYS: Partial<Record<GroupSectionId, TranslationKey>> = {
  traces: 'groupChrome.missing.traces',
  analytics: 'groupChrome.missing.analytics',
  domains: 'groupChrome.missing.domains',
  databases: 'groupChrome.missing.databases',
}

/**
 * A project's views as the one row of tabs of its page (Deployments, Logs,
 * Errors and the data its services have). A view with several pages
 * (Databases and its Backups) is a tab that opens a menu of them. Only the
 * views its services can have are there: a project of static sites has no
 * Databases. The strip owns the gutters here, so the page inside lines up
 * with it and adds none of its own.
 */
export function GroupAreaChrome({
  group,
  route,
  children,
}: {
  group: {
    id: number
    name: string
    slug: string
    projects: readonly (GroupMember & ServiceKindSource)[]
  }
  /** The sub-path below `/p/:slug`. */
  route: string
  children: ReactNode
}) {
  const { t } = useI18n()
  const statuses = useGroupAreaStates(group)
  const { section, tab } = resolveGroupLocation(route)
  // A record or a form below a view is one task and stands alone.
  const ownPage = route === section.url || tab !== undefined
  if (!ownPage) return <>{children}</>
  return (
    <PageContainer innerClassName="space-y-0">
      <EntityViewTabs
        label={t('groupChrome.viewsAria', { name: group.name })}
        // A view none of the project's services can have (domains of a
        // project that is only monitored) is not offered at all.
        views={GROUP_NAV_SECTIONS.filter(
          (item) =>
            item.id === section.id ||
            sectionAvailability(group.projects, item.id).applicable
        ).map((item) => {
          const missingKey = SECTION_MISSING_KEYS[item.id]
          return {
            key: item.id,
            title: t(SECTION_TITLE_KEYS[item.id]),
            icon: item.icon,
            to: groupSectionHref(group.slug, item),
            active: item.id === section.id,
            inUse: listsAsTab(statuses[item.id]),
            missing: missingKey ? t(missingKey) : item.missing,
            pages: item.tabs?.map((page) => ({
              key: page.url,
              title: TAB_TITLE_KEYS[page.url]
                ? t(TAB_TITLE_KEYS[page.url])
                : page.title,
              icon: page.icon,
              to: groupPathHref(group.slug, page.url),
              active: item.id === section.id && page.url === tab?.url,
            })),
          }
        })}
      />
      {/* The selected tab names the page; the Overview names the project. */}
      <PageNamedByChromeContext.Provider value={section.id !== 'overview'}>
        {children}
      </PageNamedByChromeContext.Provider>
    </PageContainer>
  )
}
