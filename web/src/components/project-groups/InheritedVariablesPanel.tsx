// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Boxes, RefreshCw } from 'lucide-react'
import { getInheritedEnvVarsOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ProjectResponse } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { groupHref, groupVariablesHref } from '@/lib/terminology'
import { ServiceGroupControl } from './ServiceGroupControl'

/**
 * On a service's variables page: what it inherits from its project, and
 * which of those it overrides. Standalone services get the way in instead.
 */
export function InheritedVariablesPanel({
  project,
}: {
  project: ProjectResponse
}) {
  const { t } = useI18n()
  const inherited = useQuery({
    ...getInheritedEnvVarsOptions({ path: { project_id: project.id } }),
    retry: false,
  })

  if (inherited.isLoading) return null

  if (inherited.isError) {
    return (
      <div className="flex items-center gap-3 rounded-lg border px-4 py-3 text-sm">
        <p className="flex-1 text-muted-foreground">
          {t('groupVars.inherited.loadError')}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void inherited.refetch()}
        >
          <RefreshCw className="size-4" />
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  const group = inherited.data?.group
  if (!group) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Boxes className="size-4" aria-hidden="true" />
        <span>{t('groupVars.inherited.standalonePromptBefore')}</span>
        <ServiceGroupControl project={project} inline />
        <span>{t('groupVars.inherited.standalonePromptAfter')}</span>
      </div>
    )
  }

  const variables = inherited.data?.variables ?? []
  const manageHref = groupVariablesHref(group.slug)

  // Nothing is inherited, so this is only a way in, not a section of the page.
  if (variables.length === 0) {
    return (
      <p className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm text-muted-foreground">
        <Boxes className="mr-1 size-4" aria-hidden="true" />
        <span>
          {t('groupVars.inherited.emptyPrompt', { groupName: group.name })}
        </span>
        <Link
          to={manageHref}
          className="font-medium text-foreground hover:underline"
        >
          {t('groupVars.inherited.addLink')}
        </Link>
      </p>
    )
  }

  return (
    <div className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
        <Boxes className="size-4 text-muted-foreground" aria-hidden="true" />
        <p className="flex-1 text-sm">
          {t('groupVars.inherited.fromProjectPrefix')}{' '}
          <Link
            to={groupHref(group.slug)}
            className="font-medium hover:underline"
          >
            {group.name}
          </Link>
        </p>
        <Button variant="ghost" size="sm" asChild>
          <Link to={manageHref}>{t('groupVars.inherited.manageLink')}</Link>
        </Button>
      </div>
      <ul className="divide-y">
        {variables.map((v) => (
          <li
            key={`${v.key}-${v.environment_slug ?? 'all'}`}
            className="flex flex-wrap items-center gap-2 px-4 py-2"
          >
            <span
              className={
                v.defined_on_project
                  ? 'font-mono text-sm text-muted-foreground line-through'
                  : 'font-mono text-sm'
              }
            >
              {v.key}
            </span>
            <Badge variant="secondary" className="font-normal">
              {v.environment_slug ?? t('groupVars.allEnvironments')}
            </Badge>
            {v.is_secret && (
              <Badge variant="outline" className="font-normal">
                {t('groupVars.secretBadge')}
              </Badge>
            )}
            {v.defined_on_project && (
              <span className="text-xs text-muted-foreground">
                {t('groupVars.inherited.overriddenByOwn', { key: v.key })}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">
        {t('groupVars.inherited.footerHint')}
      </p>
    </div>
  )
}
