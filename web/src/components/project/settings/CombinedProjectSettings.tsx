// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  Blocks,
  CodeXml,
  Container,
  GitBranch,
  KeyRound,
  Plug,
  Rocket,
  Settings2,
  Webhook,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader, SettingsSurface } from '@temps-sdk/ds'
import type { LucideIcon } from 'lucide-react'
import type { ProjectResponse } from '@/api/client'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import {
  settingsSectionDomId,
  type CombinedSettingsPage,
  type SettingsSectionId,
} from '@/lib/project-settings-sections'
import { GeneralSettings } from './GeneralSettings'
import { GitSettings } from './GitSettings'
import { BuildDeploySettings } from './BuildDeploySettings'
import { DeploymentTokensSettings } from './DeploymentTokensSettings'
import { WebhooksSettings } from './WebhooksSettings'
import {
  HostDockerAccessAlert,
  HostDockerAccessOnboarding,
  useHostDockerAccess,
} from '@/components/project/HostDockerAccessAlert'

export type { CombinedSettingsPage }

type Section = {
  id: SettingsSectionId<CombinedSettingsPage>
  title: string
  /** One line under the title in the left column. */
  description?: string
  icon: LucideIcon
  content: ReactNode
  /** The content lays out its own groups under the page title; no heading. */
  headless?: boolean
  /**
   * The content draws the page header itself (a list page with its primary
   * action on the right), so the page adds no title of its own.
   */
  ownsPageHeader?: boolean
  /**
   * The content is a record list or operational panel, not a form, so it
   * spans the page under its heading instead of sitting in the settings
   * column.
   */
  fullWidth?: boolean
}

/**
 * Related forms share a URL. Disclosure sections reduce scrolling without
 * another navigation level, and `?section=<id>` opens one and scrolls to it so
 * links, the command palette and redirects from the old standalone pages can
 * land on the exact setting.
 */
export function CombinedProjectSettings({
  page,
  project,
  refetch,
  intro,
}: {
  page: CombinedSettingsPage
  project: ProjectResponse
  refetch: () => void
  /** Rendered between the page title and the first section. */
  intro?: ReactNode
}) {
  const { t } = useI18n()
  const titles: Record<CombinedSettingsPage, string> = {
    general: t('projectSettings.page.general.title'),
    delivery: t('projectSettings.page.delivery.title'),
    variables: t('projectSettings.page.variables.title'),
    'deployment-tokens': t('projectSettings.page.deploymentTokens.title'),
    automation: t('projectSettings.page.automation.title'),
    integrations: t('projectSettings.page.integrations.title'),
  }
  const descriptions: Record<CombinedSettingsPage, string> = {
    general: t('projectSettings.page.general.description'),
    delivery: t('projectSettings.page.delivery.description'),
    variables: '',
    'deployment-tokens': '',
    automation: t('projectSettings.page.automation.description'),
    integrations: t('projectSettings.page.integrations.description'),
  }

  usePageTitle(`${titles[page]} · ${project.name}`)
  const hostDockerAccess = useHostDockerAccess(project)

  let sections: Section[]
  // A project holding host Docker access is root-equivalent on its hosts:
  // say so before anything else. For everyone else the grant is an operator
  // detail and lives in the collapsed Advanced section at the bottom.
  const banner =
    page === 'delivery' && hostDockerAccess.placement === 'prominent' ? (
      <HostDockerAccessAlert
        project={project}
        canManageNodes={hostDockerAccess.canManageNodes}
      />
    ) : null
  switch (page) {
    case 'general':
      sections = [
        {
          id: 'project',
          title: t('projectSettings.section.project.title'),
          icon: Settings2,
          content: <GeneralSettings project={project} refetch={refetch} />,
          headless: true,
        },
      ]
      break
    case 'delivery':
      sections = [
        {
          id: 'source',
          title: t('projectSettings.section.source.title'),
          description: t('projectSettings.section.source.description'),
          icon: CodeXml,
          content: (
            <BuildDeploySettings
              project={project}
              refetch={refetch}
              section="source"
            />
          ),
        },
        {
          id: 'repository',
          title: t('projectSettings.section.repository.title'),
          description: t('projectSettings.section.repository.description'),
          icon: GitBranch,
          content: <GitSettings project={project} refetch={refetch} embedded />,
        },
        {
          id: 'build',
          title: t('projectSettings.section.build.title'),
          description: t('projectSettings.section.build.description'),
          icon: Container,
          content: (
            <BuildDeploySettings
              project={project}
              refetch={refetch}
              section="build"
            />
          ),
        },
        {
          id: 'deployment',
          title: t('projectSettings.section.deployment.title'),
          description: t('projectSettings.section.deployment.description'),
          icon: Rocket,
          content: (
            <BuildDeploySettings
              project={project}
              refetch={refetch}
              section="deploy"
            />
          ),
        },
        {
          id: 'previews',
          title: t('projectSettings.section.previews.title'),
          description: t('projectSettings.section.previews.description'),
          icon: Blocks,
          content: (
            <BuildDeploySettings
              project={project}
              refetch={refetch}
              section="previews"
            />
          ),
        },
      ]
      if (hostDockerAccess.placement === 'advanced') {
        sections.push({
          id: 'host-access',
          title: t('projectSettings.section.hostAccess.title'),
          description: t('projectSettings.section.hostAccess.description'),
          icon: Plug,
          content: <HostDockerAccessOnboarding project={project} />,
        })
      }
      break
    case 'variables':
    case 'deployment-tokens':
      sections = [
        {
          id: 'deployment-tokens',
          title: t('projectSettings.section.deploymentTokens.title'),
          icon: KeyRound,
          content: <DeploymentTokensSettings project={project} />,
          headless: true,
          ownsPageHeader: true,
        },
      ]
      break
    case 'automation':
    case 'integrations':
      sections = [
        {
          id: 'webhooks',
          title: t('projectSettings.section.webhooks.title'),
          description: t('projectSettings.section.webhooks.description'),
          icon: Webhook,
          content: <WebhooksSettings project={project} />,
        },
      ]
      break
  }
  // Every section is always open and laid out the same way on every page: a
  // group with its title and purpose on the left and its settings on the
  // right, groups separated by a rule. Never a card around a section.
  const single = sections.length === 1 && sections[0].headless
  return (
    <div className="min-w-0 space-y-6">
      {!sections.some((section) => section.ownsPageHeader) && (
        <PageHeader
          title={titles[page]}
          description={descriptions[page] || undefined}
        />
      )}
      {banner}
      {intro}
      {single ? (
        <section
          id={settingsSectionDomId(sections[0].id)}
          aria-label={sections[0].title}
          className="min-w-0 scroll-mt-4"
        >
          {sections[0].content}
        </section>
      ) : (
        <div className="min-w-0 divide-y [&>section]:py-8 [&>section:first-child]:pt-0">
          {sections.map((section) => (
            <SettingsBlock
              key={`${page}-${section.id}`}
              id={settingsSectionDomId(section.id)}
              title={section.title}
              description={section.description}
              fullWidth={section.fullWidth}
            >
              {section.content}
            </SettingsBlock>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * One always-open group of settings, laid out like `SettingsGroup`: what it
 * is on the left, the settings on the right. The content is marked as being
 * on a settings surface, so cards and sections inside it render flat instead
 * of as a box in a box. A `fullWidth` group (a record list, not a form) puts
 * its heading above and spans the page instead.
 */
export function SettingsBlock({
  id,
  title,
  description,
  fullWidth = false,
  children,
}: {
  id: string
  title: string
  description?: string
  fullWidth?: boolean
  children: ReactNode
}) {
  const headingId = `${id}-heading`
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={
        fullWidth
          ? 'min-w-0 scroll-mt-4 space-y-5'
          : 'grid min-w-0 scroll-mt-4 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10'
      }
    >
      <div className="min-w-0">
        <h2 id={headingId} className="text-base font-semibold">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="min-w-0 space-y-5">
        <SettingsSurface>{children}</SettingsSurface>
      </div>
    </section>
  )
}
