// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { type ComponentType, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  listConnectionsOptions,
  listGitProvidersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { PageHeader } from '@/components/layout/PageContainer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { FeatureMaturityBadge } from '@/components/feature-maturity/FeatureMaturityBadge'
import { useFeatureMaturity } from '@/hooks/useFeatureMaturity'
import { ProviderLogo } from '@/components/git/ProviderLogo'
import {
  Link as LinkIcon,
  LayoutTemplate,
  Container,
  FolderGit2,
  CheckCircle2,
  CircleHelp,
  UploadCloud,
  Boxes,
  RefreshCw,
  Activity,
} from 'lucide-react'
import { useTargetGroup } from '@/components/project-groups/useJoinGroupAfterCreate'
import { groupHref } from '@/lib/terminology'
import { useI18n } from '@/i18n'
import Github from '@/icons/Github'
import Gitlab from '@/icons/Gitlab'
import Gitea from '@/icons/Gitea'

export type ProjectSource =
  | 'templates'
  | 'services'
  | 'browse'
  | 'git-url'
  | 'manual'
  | 'drop'
  | 'monitor'

export type ProjectSourceGroup = 'code' | 'templates' | 'artifact' | 'monitor'

/** Map any of the 7 `?source=` values to its converged top-level group. */
export function projectSourceGroup(
  source: ProjectSource | null
): ProjectSourceGroup | '' {
  switch (source) {
    case 'browse':
    case 'git-url':
      return 'code'
    case 'templates':
    case 'services':
      return 'templates'
    case 'manual':
    case 'drop':
      return 'artifact'
    case 'monitor':
      return 'monitor'
    default:
      return ''
  }
}

/** Default `?source=` value when selecting a converged top-level tab. */
export function defaultSourceForGroup(
  group: ProjectSourceGroup
): ProjectSource {
  switch (group) {
    case 'code':
      return 'browse'
    case 'templates':
      return 'templates'
    case 'artifact':
      return 'manual'
    case 'monitor':
      return 'monitor'
  }
}

/**
 * Shared page shell for every step of service creation — converges the 7
 * creation sources into 3 primary tabs (`Code repository`, `Templates`,
 * `Image & static`) plus 1 header secondary action (`Monitor external app`),
 * while preserving 100% compatibility with every `?source=` URL value.
 */
export function NewProjectShell({
  activeSource,
  onSelectSource,
  children,
}: {
  activeSource: ProjectSource | null
  onSelectSource: (source: ProjectSource) => void
  children: ReactNode
}) {
  const { t } = useI18n()
  const connectionsQuery = useQuery({ ...listConnectionsOptions() })
  const connections = connectionsQuery.data
  const target = useTargetGroup()
  const { data: gitProviders } = useQuery({ ...listGitProvidersOptions() })

  const providerTypeForConnectionId = (
    providerId: number
  ): string | undefined =>
    gitProviders?.find((p) => p.id === providerId)?.provider_type

  const connectionCount = connections?.connections?.length ?? 0

  const PROVIDER_TABS: Record<
    string,
    { icon: ComponentType<{ className?: string }>; title: string }
  > = {
    github: { icon: Github, title: 'GitHub' },
    gitlab: { icon: Gitlab, title: 'GitLab' },
    gitea: { icon: Gitea, title: 'Gitea' },
    generic: { icon: FolderGit2, title: 'Git' },
  }
  const normalizedProviderTypes = new Set(
    (connections?.connections ?? [])
      .map((c) => providerTypeForConnectionId(c.provider_id))
      .filter((t): t is string => Boolean(t))
      .map((t) => (t === 'github_app' ? 'github' : t))
  )
  const soleProviderType =
    normalizedProviderTypes.size === 1
      ? [...normalizedProviderTypes][0]
      : undefined
  const codeTab = (soleProviderType && PROVIDER_TABS[soleProviderType]) || {
    icon: FolderGit2,
    title: t('newService.tab.code'),
  }

  const primaryTabs: Array<{
    group: Exclude<ProjectSourceGroup, 'monitor'>
    icon: ComponentType<{ className?: string }>
    title: string
  }> = [
    { group: 'code', icon: codeTab.icon, title: codeTab.title },
    {
      group: 'templates',
      icon: LayoutTemplate,
      title: t('newService.tab.templates'),
    },
    {
      group: 'artifact',
      icon: Container,
      title: t('newService.tab.imageOrStatic'),
    },
  ]

  const activeGroup = projectSourceGroup(activeSource)

  const subSources: Array<{
    key: ProjectSource
    icon: ComponentType<{ className?: string }>
    title: string
    featureKey?: string
  }> =
    activeGroup === 'code'
      ? [
          {
            key: 'browse',
            icon: FolderGit2,
            title: t('newService.subtab.connectedRepos'),
          },
          {
            key: 'git-url',
            icon: LinkIcon,
            title: t('newService.subtab.publicGitUrl'),
          },
        ]
      : activeGroup === 'templates'
        ? [
            {
              key: 'templates',
              icon: LayoutTemplate,
              title: t('newService.subtab.starterTemplates'),
            },
            {
              key: 'services',
              icon: Boxes,
              title: t('newService.subtab.curatedServices'),
              featureKey: 'service-template-catalog',
            },
          ]
        : activeGroup === 'artifact'
          ? [
              {
                key: 'manual',
                icon: Container,
                title: t('newService.subtab.dockerImage'),
              },
              {
                key: 'drop',
                icon: UploadCloud,
                title: t('newService.subtab.dropFiles'),
              },
            ]
          : []

  return (
    <div className="flex-1 min-w-0">
      <PageHeader
        className="mb-6"
        title={t('newService.title')}
        description={t('newService.description')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeSource !== 'monitor' && (
              <>
                {connectionsQuery.isError && connectionCount === 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <CircleHelp
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    {t('newService.gitUnavailable')}
                  </span>
                ) : connections === undefined ? (
                  <Skeleton className="h-7 w-40 rounded-full" />
                ) : connectionCount > 0 ? (
                  connections!.connections.slice(0, 3).map((conn) => (
                    <span
                      key={conn.id}
                      className="inline-flex items-center gap-2 rounded-full border py-1 pr-1 pl-3 text-sm"
                    >
                      <ProviderLogo
                        providerType={providerTypeForConnectionId(
                          conn.provider_id
                        )}
                        className="h-4 w-4 shrink-0"
                      />
                      <span className="max-w-40 truncate">
                        {conn.account_name}
                      </span>
                      <Badge
                        variant="secondary"
                        className="gap-1 py-0.5 pr-2 pl-1"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {t('newService.gitConnected')}
                      </Badge>
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {t('newService.noGitConnected')}
                  </span>
                )}
                <Link
                  to="/git-providers"
                  className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
                >
                  {t('newService.manageGit')}
                </Link>
              </>
            )}
            <Button
              type="button"
              size="sm"
              variant={activeSource === 'monitor' ? 'secondary' : 'outline'}
              aria-pressed={activeSource === 'monitor'}
              onClick={() => onSelectSource('monitor')}
            >
              <Activity className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('newService.monitorExternal')}
            </Button>
          </div>
        }
      />

      <TargetGroupNotice target={target} />

      <Tabs
        value={activeGroup === 'monitor' ? '' : activeGroup}
        onValueChange={(value) => {
          if (value === 'code' || value === 'templates' || value === 'artifact') {
            onSelectSource(defaultSourceForGroup(value))
          }
        }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label={t('newService.tabsAria')}>
            {primaryTabs.map((tab) => {
              const Icon = tab.icon
              return (
                <TabsTrigger key={tab.group} value={tab.group}>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {tab.title}
                </TabsTrigger>
              )
            })}
          </TabsList>

          {subSources.length > 0 && (
            <div
              role="group"
              aria-label={t('newService.tabsAria')}
              className="inline-flex flex-wrap items-center gap-1.5"
            >
              {subSources.map((sub) => (
                <SubSourceButton
                  key={sub.key}
                  source={sub}
                  active={activeSource === sub.key}
                  onSelect={() => onSelectSource(sub.key)}
                />
              ))}
            </div>
          )}
        </div>

        {activeGroup === 'monitor' ? (
          <div>{children}</div>
        ) : (
          <TabsContent value={activeGroup}>{children}</TabsContent>
        )}
      </Tabs>
    </div>
  )
}

function SubSourceButton({
  source,
  active,
  onSelect,
}: {
  source: {
    key: ProjectSource
    icon: ComponentType<{ className?: string }>
    title: string
    featureKey?: string
  }
  active: boolean
  onSelect: () => void
}) {
  const Icon = source.icon
  const { feature } = useFeatureMaturity(source.featureKey)
  const hasBadge = Boolean(feature && feature.maturity !== 'stable')

  return (
    <div className="inline-flex items-center gap-1">
      <Button
        type="button"
        size="sm"
        variant={active ? 'secondary' : 'ghost'}
        aria-pressed={active}
        onClick={onSelect}
        className="h-8 gap-1.5 px-3 text-xs"
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {source.title}
      </Button>
      {hasBadge ? (
        <FeatureMaturityBadge featureKey={source.featureKey} compact />
      ) : null}
    </div>
  )
}

/**
 * Says which project a service created here joins (`?group=<id>`), or that
 * it cannot, before the user fills anything in.
 */
function TargetGroupNotice({
  target,
}: {
  target: ReturnType<typeof useTargetGroup>
}) {
  const { t } = useI18n()
  if (target.groupId === null) return null
  if (target.query.isLoading) {
    return <Skeleton className="mb-6 h-10 w-full max-w-md" />
  }
  if (target.query.isError || !target.group) {
    return (
      <div
        role="alert"
        className="mb-6 flex flex-col gap-2 rounded-lg border border-destructive/40 px-4 py-3 text-sm sm:flex-row sm:items-center"
      >
        <p className="flex-1">{t('newService.targetGroupLoadError')}</p>
        <Button
          variant="outline"
          size="sm"
          disabled={target.query.isFetching}
          onClick={() => void target.query.refetch()}
        >
          <RefreshCw
            className={
              target.query.isFetching ? 'size-4 animate-spin' : 'size-4'
            }
          />
          {t('common.retry')}
        </Button>
      </div>
    )
  }
  return (
    <div className="mb-6 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
      <Boxes className="size-4 shrink-0" />
      <span>
        {t('newService.targetGroupNotice')}{' '}
        <Link
          to={groupHref(target.group.slug)}
          className="font-medium text-foreground underline underline-offset-2"
        >
          {target.group.name}
        </Link>
        .
      </span>
    </div>
  )
}
