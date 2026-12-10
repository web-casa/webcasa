// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMemo } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import { Database, ExternalLink, Plus, RefreshCw } from 'lucide-react'
import type { ProjectGroupResponse, ProjectResponse } from '@/api/client'
import { ProjectCard } from '@/components/dashboard/ProjectCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ServiceLogo } from '@/components/ui/service-logo'
import { useDashboardHealth } from '@/hooks/useDashboardHealth'
import { useLatestDeploymentMedia } from '@/hooks/useLatestDeploymentMedia'
import { useI18n } from '@/i18n'
import { getTerms } from '@/lib/terminology'
import { getErrorMessage } from '@/utils/errorHandling'
import { GroupRoutesSummary } from './GroupRoutesSummary'
import { UnfinishedImportsNotice } from './UnfinishedImportsNotice'
import { GROUP_FANOUT_LIMIT } from '@/lib/group-scoped-lists'
import type { GroupDatabase } from '@/lib/group-scoped-lists'
import { servicesWithSection } from '@/lib/service-kinds'
import {
  groupServicesQuery,
  useGroupDatabases,
  type ScopedListState,
} from './useGroupResources'
import {
  environmentLink,
  primaryEnvironment,
  useServiceEnvironments,
  type ServiceLink,
} from './service-urls'

interface GroupServicesPanelProps {
  group: ProjectGroupResponse
  onAddServices: () => void
}

export function GroupServicesPanel({
  group,
  onAddServices,
}: GroupServicesPanelProps) {
  const { t, tPlural } = useI18n()
  const terms = getTerms(t)
  const memberIds = useMemo(
    () => group.projects.map((p) => p.id),
    [group.projects]
  )

  // ProjectCard needs the full service; the group only carries a summary.
  const catalog = useQuery({
    ...groupServicesQuery(group.id),
    enabled: memberIds.length > 0,
  })
  const members: ProjectResponse[] = useMemo(() => {
    const byId = new Map((catalog.data ?? []).map((p) => [p.id, p]))
    return memberIds
      .map((id) => byId.get(id))
      .filter((p): p is ProjectResponse => Boolean(p))
  }, [catalog.data, memberIds])

  const { startDate, endDate } = useMemo(
    () => ({
      startDate: subDays(new Date(), 1).toISOString(),
      endDate: new Date().toISOString(),
    }),
    []
  )
  const health = useDashboardHealth(memberIds, startDate, endDate)
  const media = useLatestDeploymentMedia(memberIds)
  const environments = useServiceEnvironments(memberIds)
  const links = new Map(
    memberIds.map((id) => [
      id,
      environmentLink(primaryEnvironment(environments.byProject.get(id))),
    ])
  )

  return (
    <div className="space-y-8">
      <UnfinishedImportsNotice group={group} />
      <section aria-labelledby="group-services" className="space-y-3">
        <div className="flex items-end justify-between border-b pb-2">
          <div>
            <h2 id="group-services" className="font-semibold">
              {terms.service.plural}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t('groupServices.description')}
            </p>
          </div>
        </div>

        {group.projects.length === 0 ? (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <p className="font-medium">{t('groupServices.emptyTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('groupServices.emptyDescription')}
            </p>
            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={onAddServices}
            >
              <Plus className="size-4" />
              {t('projectGroups.card.addServices')}
            </Button>
          </div>
        ) : catalog.isLoading ? (
          <div className="space-y-2">
            {memberIds.map((id) => (
              <Skeleton key={id} className="h-14 w-full" />
            ))}
          </div>
        ) : catalog.isError && !catalog.data ? (
          <Alert variant="destructive">
            <AlertTitle>{t('groupServices.loadErrorTitle')}</AlertTitle>
            <AlertDescription>
              <p>
                {getErrorMessage(
                  catalog.error,
                  t('groupServices.loadErrorFallback'),
                  t
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={catalog.isFetching}
                onClick={() => void catalog.refetch()}
              >
                <RefreshCw
                  className={
                    catalog.isFetching ? 'size-4 animate-spin' : 'size-4'
                  }
                />
                {t('common.retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="divide-y rounded-lg border">
            {members.map((project) => (
              <div key={project.id} className="flex items-stretch">
                <div className="min-w-0 flex-1">
                  <ProjectCard
                    project={project}
                    layout="dense"
                    health={health.data?.projects?.[String(project.id)]}
                    healthLoading={health.isLoading}
                    healthError={health.isError}
                    latestDeploymentMedia={
                      media.data?.projects?.[String(project.id)]
                    }
                    latestDeploymentMediaLoading={media.isLoading}
                    latestDeploymentMediaError={media.isError && !media.data}
                    domain={links.get(project.id)?.label}
                  />
                </div>
                <VisitServiceLink
                  name={project.name}
                  link={links.get(project.id)}
                />
              </div>
            ))}
            {members.length < memberIds.length && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                {tPlural(
                  memberIds.length - members.length,
                  'groupServices.partialMissingPrefix.one',
                  'groupServices.partialMissingPrefix.other'
                )}{' '}
                {group.projects
                  .filter((p) => !members.some((m) => m.id === p.id))
                  .map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      <Link className="underline" to={`/projects/${p.slug}`}>
                        {p.name}
                      </Link>
                    </span>
                  ))}
              </p>
            )}
          </div>
        )}
      </section>

      <GroupRoutesSummary group={group} />

      <GroupDatabases group={group} />
    </div>
  )
}

/** Opens the running service, like the button in its header. */
function VisitServiceLink({
  name,
  link,
}: {
  name: string
  link?: ServiceLink | null
}) {
  const { t } = useI18n()
  if (!link) {
    return <span className="w-10 shrink-0" aria-hidden="true" />
  }
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      title={t('groupServices.visitTitle', { label: link.label })}
      aria-label={t('groupServices.visitAria', { name, label: link.label })}
      className="flex w-10 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <ExternalLink className="size-4" />
    </a>
  )
}

/** Databases linked to any service in the group, with who uses each. */
function GroupDatabases({ group }: { group: ProjectGroupResponse }) {
  // Only apps can link a database; static and monitored services are skipped.
  const members = servicesWithSection(group.projects, 'databases')
  const { databases, ...state } = useGroupDatabases(members)
  if (group.projects.length > 0 && members.length === 0) return null
  return <GroupDatabaseList databases={databases} state={state} />
}

export function GroupDatabaseList({
  databases,
  state,
}: {
  databases: GroupDatabase[]
  state: ScopedListState
}) {
  const { t, tPlural } = useI18n()
  const { loading, failed, truncated, refetch } = state
  const truncatedNote = truncated ? (
    <p className="px-3 py-2 text-xs text-muted-foreground">
      {t('groupServices.databases.truncatedNote', {
        limit: GROUP_FANOUT_LIMIT,
      })}
    </p>
  ) : null
  const retry = (
    <Button variant="outline" size="sm" onClick={refetch}>
      <RefreshCw className="size-4" />
      {t('common.retry')}
    </Button>
  )

  return (
    <section aria-labelledby="group-databases" className="space-y-3">
      <div className="border-b pb-2">
        <h2 id="group-databases" className="font-semibold">
          {t('nav.databases')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('groupServices.databases.description')}
        </p>
      </div>
      {/* Loaded rows stay visible while other requests load or retry. */}
      {loading && databases.length === 0 ? (
        <Skeleton className="h-14 w-full" />
      ) : databases.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {failed > 0
              ? tPlural(
                  failed,
                  'groupServices.databases.failedEmpty.one',
                  'groupServices.databases.failedEmpty.other'
                )
              : truncated
                ? t('groupServices.databases.truncatedEmpty', {
                    limit: GROUP_FANOUT_LIMIT,
                  })
                : t('groupServices.databases.empty')}
          </p>
          {failed > 0 && (
            <div className="flex justify-center pb-4">{retry}</div>
          )}
          {failed > 0 && truncatedNote}
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {databases.map((db) => (
            <Link
              key={db.id}
              to={`/storage/${db.id}`}
              className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50"
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <ServiceLogo service={db.type} className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{db.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t('groupServices.databases.usedBy', {
                    services: db.usedBy.map((m) => m.name).join(', '),
                  })}
                </p>
              </div>
              <Database className="size-4 text-muted-foreground" />
            </Link>
          ))}
          {failed > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <p className="text-xs text-destructive">
                {tPlural(
                  failed,
                  'groupServices.databases.failedPartial.one',
                  'groupServices.databases.failedPartial.other'
                )}
              </p>
              {retry}
            </div>
          )}
          {truncatedNote}
        </div>
      )}
    </section>
  )
}
