// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * A project's own lists (deployments, domains, databases, backups) and its
 * observability pages. Every list shows only the project's resources and
 * links once to the server-wide list for admins who need everything.
 */

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import {
  Database,
  DatabaseBackup,
  GitBranch,
  Globe,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import type { ProjectGroupResponse } from '@/api/client/types.gen'
import { RecordLink, RecordRow } from '@temps-sdk/ds'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ServiceIcon } from '@/components/project/ServiceIcon'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { DeploymentStatusBadge } from '@/components/deployment/DeploymentStatusBadge'
import { useGroupPageChrome } from './useGroupPageChrome'
import { useI18n, type TranslationKey } from '@/i18n'
import { SERVER_WIDE_LISTS, type ServerWideList } from '@/lib/console-scope'
import { GROUP_FANOUT_LIMIT } from '@/lib/group-scoped-lists'
import { formatBytesDecimal } from '@/lib/server-monitoring'
import { projectRoot } from '@/lib/project-navigation'
import { servicesWithSection } from '@/lib/service-kinds'
import { getTerms } from '@/lib/terminology'
import { newServiceInGroupHref } from './useJoinGroupAfterCreate'
import {
  useGroupBackups,
  useGroupDatabases,
  useGroupDeployments,
  useGroupDomains,
  type ScopedListState,
} from './useGroupResources'

const SERVER_WIDE_KEYS: Record<
  string,
  { labelKey: TranslationKey; titleKey: TranslationKey }
> = {
  '/storage': {
    labelKey: 'groupScoped.serverWide.databasesLabel',
    titleKey: 'groupScoped.serverWide.databasesTitle',
  },
  '/domains': {
    labelKey: 'groupScoped.serverWide.domainsLabel',
    titleKey: 'groupScoped.serverWide.domainsTitle',
  },
  '/backups': {
    labelKey: 'groupScoped.serverWide.backupsLabel',
    titleKey: 'groupScoped.serverWide.backupsTitle',
  },
}

export function ServerWideButton({ list }: { list: ServerWideList }) {
  const { t } = useI18n()
  const keys = SERVER_WIDE_KEYS[list.url]
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={list.url} title={keys ? t(keys.titleKey) : list.title}>
        {keys ? t(keys.labelKey) : list.label}
      </Link>
    </Button>
  )
}

/** Why a page applies to none of the project's services, by page. */
const NOT_APPLICABLE_KEYS: Record<
  'deployments' | 'domains' | 'databases',
  { titleKey: TranslationKey; descriptionKey: TranslationKey }
> = {
  deployments: {
    titleKey: 'groupScoped.notApplicable.deployments.title',
    descriptionKey: 'groupScoped.notApplicable.deployments.description',
  },
  domains: {
    titleKey: 'groupScoped.notApplicable.domains.title',
    descriptionKey: 'groupScoped.notApplicable.domains.description',
  },
  databases: {
    titleKey: 'groupScoped.notApplicable.databases.title',
    descriptionKey: 'groupScoped.notApplicable.databases.description',
  },
}

/**
 * Shown instead of a list when the project's services are all of a kind
 * this page does not apply to, so it reads as "not for these services",
 * never as an empty or broken list.
 */
export function SectionNotApplicable({
  group,
  page,
  icon,
}: {
  group: ProjectGroupResponse
  page: keyof typeof NOT_APPLICABLE_KEYS
  icon: LucideIcon
}) {
  const { t } = useI18n()
  const copy = NOT_APPLICABLE_KEYS[page]
  return (
    <div className="rounded-lg border bg-card">
      <EmptyState
        size="compact"
        icon={icon}
        title={t(copy.titleKey)}
        description={t(copy.descriptionKey)}
        action={
          <Button asChild variant="outline">
            <Link to={newServiceInGroupHref(group.id)}>
              {t('groupScoped.notApplicable.addService')}
            </Link>
          </Button>
        }
      />
    </div>
  )
}

/**
 * Loading, failure, partial and empty states shared by the lists. An empty
 * result is only "nothing here yet" when every request succeeded and none
 * was left out; otherwise it says the list could not be read in full.
 */
export function ScopedList({
  state,
  isEmpty,
  noun,
  icon,
  emptyTitle,
  emptyDescription,
  emptyAction,
  fanoutOf,
  children,
}: {
  state: ScopedListState
  isEmpty: boolean
  /** Plural, lower case: "domains". */
  noun: string
  icon: LucideIcon
  emptyTitle: string
  emptyDescription: string
  emptyAction?: ReactNode
  /** What the fan-out is capped on, for the truncation notice. */
  fanoutOf?: string
  children: ReactNode
}) {
  const { t, tPlural } = useI18n()
  const resolvedFanoutOf = fanoutOf ?? t('groupScoped.fanout.services')
  // Rows already loaded stay visible while other requests load or retry.
  if (state.loading && isEmpty) {
    return (
      <div
        className="space-y-2 rounded-lg border p-4"
        role="status"
        aria-label={t('groupScoped.loadingAria', { noun })}
      >
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    )
  }
  const incomplete = state.failed > 0 || state.truncated
  if (isEmpty && !incomplete) {
    return (
      <div className="rounded-lg border bg-card">
        <EmptyState
          size="compact"
          icon={icon}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      </div>
    )
  }
  const partial = incomplete ? (
    <Alert variant={state.failed > 0 ? 'destructive' : 'default'}>
      <AlertTitle>
        {isEmpty
          ? t('groupScoped.incompleteEmptyTitle', { noun })
          : t('groupScoped.incompletePartialTitle')}
      </AlertTitle>
      <AlertDescription>
        <p>
          {state.failed > 0
            ? tPlural(
                state.failed,
                'groupScoped.failedRequests.one',
                'groupScoped.failedRequests.other',
                { noun }
              )
            : isEmpty
              ? t('groupScoped.truncatedEmpty', {
                  limit: GROUP_FANOUT_LIMIT,
                  fanoutOf: resolvedFanoutOf,
                  noun,
                })
              : t('groupScoped.truncatedPartial', {
                  limit: GROUP_FANOUT_LIMIT,
                  fanoutOf: resolvedFanoutOf,
                })}
        </p>
        {state.failed > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={state.refetch}
          >
            <RefreshCw className="size-4" />
            {t('common.retry')}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  ) : null
  if (isEmpty) return partial
  return (
    <div className="space-y-4">
      {partial}
      {children}
    </div>
  )
}

function ServiceLink({
  service,
  sub,
}: {
  service: { id: number; slug: string; name: string }
  sub?: string
}) {
  return (
    <Link
      to={
        sub ? `${projectRoot(service.slug)}/${sub}` : projectRoot(service.slug)
      }
      className="inline-flex items-center gap-2 hover:underline"
    >
      <ServiceIcon service={service} size="xs" />
      {service.name}
    </Link>
  )
}

export function GroupDeploymentsPage({
  group,
}: {
  group: ProjectGroupResponse
}) {
  const { t } = useI18n()
  const terms = getTerms(t)
  useGroupPageChrome(group, t('groupScoped.deployments.title'))
  const members = servicesWithSection(group.projects, 'deployments')
  const { deployments, ...state } = useGroupDeployments(members)
  return (
    <PageContainer innerClassName="space-y-6">
      <PageHeader
        title={t('groupScoped.deployments.title')}
        description={t('groupScoped.deployments.description')}
      />
      {group.projects.length > 0 && members.length === 0 ? (
        <SectionNotApplicable
          group={group}
          page="deployments"
          icon={GitBranch}
        />
      ) : (
        <ScopedList
          state={state}
          isEmpty={deployments.length === 0}
          noun={t('groupScoped.noun.deployments')}
          icon={GitBranch}
          emptyTitle={t('groupScoped.deployments.emptyTitle')}
          emptyDescription={t('groupScoped.deployments.emptyDescription')}
        >
          <div className="@container rounded-lg border">
            <Table density="compact">
              <TableHeader>
                <TableRow>
                  <TableHead>{terms.service.singular}</TableHead>
                  <TableHead>{t('groupScoped.table.status')}</TableHead>
                  <TableHead className="hidden @xl:table-cell">
                    {t('groupScoped.table.environment')}
                  </TableHead>
                  <TableHead className="hidden @2xl:table-cell">
                    {t('groupScoped.table.commit')}
                  </TableHead>
                  <TableHead className="text-right">
                    {t('groupScoped.table.started')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deployments.map((deployment) => (
                  <RecordRow key={`${deployment.service.id}-${deployment.id}`}>
                    <TableCell className="font-medium [overflow-wrap:anywhere]">
                      <span className="flex items-center gap-2">
                        <ServiceIcon service={deployment.service} size="sm" />
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-x-1.5">
                            <Link
                              to={projectRoot(deployment.service.slug)}
                              className="hover:underline"
                            >
                              {deployment.service.name}
                            </Link>
                            <RecordLink
                              to={`${projectRoot(deployment.service.slug)}/deployments/${deployment.id}`}
                              aria-label={t('groupScoped.deployments.rowAria', {
                                id: deployment.id,
                                service: deployment.service.name,
                              })}
                              className="text-muted-foreground"
                            >
                              #{deployment.id}
                            </RecordLink>
                          </span>
                          <span className="block text-xs text-muted-foreground @xl:hidden">
                            {deployment.environment.name}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <DeploymentStatusBadge deployment={deployment} />
                    </TableCell>
                    <TableCell className="hidden @xl:table-cell">
                      {deployment.environment.name}
                    </TableCell>
                    <TableCell className="hidden max-w-64 truncate text-muted-foreground @2xl:table-cell">
                      {deployment.commit_message ?? deployment.tag ?? '—'}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <TimeAgo date={deployment.created_at} />
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('groupScoped.deployments.footerHint')}
          </p>
        </ScopedList>
      )}
    </PageContainer>
  )
}

export function GroupDomainsPage({ group }: { group: ProjectGroupResponse }) {
  const { t, tLabel } = useI18n()
  const terms = getTerms(t)
  useGroupPageChrome(group, t('nav.domains'))
  const members = servicesWithSection(group.projects, 'domains')
  const { domains, ...state } = useGroupDomains(members)
  const first = members[0]
  return (
    <PageContainer innerClassName="space-y-6">
      <PageHeader
        title={t('nav.domains')}
        description={t('groupScoped.domains.description')}
        actions={<ServerWideButton list={SERVER_WIDE_LISTS.domains} />}
      />
      {group.projects.length > 0 && members.length === 0 ? (
        <SectionNotApplicable group={group} page="domains" icon={Globe} />
      ) : (
        <ScopedList
          state={state}
          isEmpty={domains.length === 0}
          noun={t('groupScoped.noun.domains')}
          icon={Globe}
          emptyTitle={t('groupScoped.domains.emptyTitle')}
          emptyDescription={t('groupScoped.domains.emptyDescription')}
          emptyAction={
            first ? (
              <Button asChild variant="outline">
                <Link
                  to={`${projectRoot(first.slug)}/domains`}
                  title={t('groupScoped.domains.addTitle', {
                    service: first.name,
                  })}
                >
                  {t('groupScoped.domains.addButton')}
                </Link>
              </Button>
            ) : undefined
          }
        >
          <div className="@container rounded-lg border">
            <Table density="compact">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('groupScoped.table.domain')}</TableHead>
                  <TableHead className="hidden @xl:table-cell">
                    {terms.service.singular}
                  </TableHead>
                  <TableHead className="hidden @2xl:table-cell">
                    {t('groupScoped.table.environment')}
                  </TableHead>
                  <TableHead className="text-right">
                    {t('groupScoped.table.status')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {domains.map((domain) => (
                  <RecordRow key={domain.id}>
                    <TableCell className="font-medium [overflow-wrap:anywhere]">
                      <RecordLink
                        to={`${projectRoot(domain.service.slug)}/domains`}
                      >
                        {domain.domain}
                      </RecordLink>
                      <span className="block text-xs text-muted-foreground @xl:hidden">
                        {domain.service.name}
                      </span>
                    </TableCell>
                    <TableCell className="hidden @xl:table-cell">
                      <ServiceLink service={domain.service} />
                    </TableCell>
                    <TableCell className="hidden @2xl:table-cell">
                      {domain.environment?.name ?? '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{tLabel(domain.status)}</Badge>
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ScopedList>
      )}
    </PageContainer>
  )
}

export function GroupBackupsPage({ group }: { group: ProjectGroupResponse }) {
  const { t, tLabel } = useI18n()
  useGroupPageChrome(group, t('nav.backups'))
  // Backups are a page of Databases: the same services have both.
  const members = servicesWithSection(group.projects, 'databases')
  const { databases, ...databaseState } = useGroupDatabases(members)
  const { backups, ...backupState } = useGroupBackups(databases)
  const state: ScopedListState = {
    loading: databaseState.loading || backupState.loading,
    failed: databaseState.failed + backupState.failed,
    truncated: databaseState.truncated || backupState.truncated,
    refetch: () => {
      databaseState.refetch()
      backupState.refetch()
    },
  }
  return (
    <PageContainer innerClassName="space-y-6">
      <PageHeader
        title={t('nav.backups')}
        description={t('groupScoped.backups.description')}
        actions={<ServerWideButton list={SERVER_WIDE_LISTS.backups} />}
      />
      {group.projects.length > 0 && members.length === 0 ? (
        <SectionNotApplicable
          group={group}
          page="databases"
          icon={DatabaseBackup}
        />
      ) : (
        <ScopedList
          state={state}
          isEmpty={backups.length === 0}
          noun={t('groupScoped.noun.backups')}
          fanoutOf={t('groupScoped.fanout.servicesOrDatabases')}
          icon={DatabaseBackup}
          emptyTitle={
            databases.length === 0
              ? t('groupScoped.backups.emptyNoDbsTitle')
              : t('groupScoped.backups.emptyNoBackupsTitle')
          }
          emptyDescription={t('groupScoped.backups.emptyDescription')}
        >
          <div className="@container rounded-lg border">
            <Table density="compact">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('groupScoped.table.database')}</TableHead>
                  <TableHead>{t('groupScoped.table.state')}</TableHead>
                  <TableHead className="hidden @xl:table-cell">
                    {t('groupScoped.table.destination')}
                  </TableHead>
                  <TableHead className="hidden @2xl:table-cell">
                    {t('groupScoped.table.size')}
                  </TableHead>
                  <TableHead className="text-right">
                    {t('groupScoped.table.started')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.map((backup) => (
                  <RecordRow key={`${backup.database.id}-${backup.id}`}>
                    <TableCell className="font-medium [overflow-wrap:anywhere]">
                      <RecordLink to={`/storage/${backup.database.id}`}>
                        {backup.database.name}
                      </RecordLink>
                      <span className="block text-xs text-muted-foreground @xl:hidden">
                        {backup.s3_source_name}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{tLabel(backup.state)}</Badge>
                    </TableCell>
                    <TableCell className="hidden @xl:table-cell">
                      {backup.s3_source_name}
                    </TableCell>
                    <TableCell className="hidden @2xl:table-cell">
                      {formatBytesDecimal(backup.size_bytes)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <TimeAgo date={backup.started_at} />
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ScopedList>
      )}
    </PageContainer>
  )
}

export type GroupObserveKind = 'logs' | 'errors' | 'traces' | 'analytics'

export function GroupObservePage({
  group,
}: {
  group: ProjectGroupResponse
  kind: GroupObserveKind
}) {
  const { t } = useI18n()
  return (
    <PageContainer>
      <EmptyState
        size="compact"
        icon={Database}
        title={t('groupScoped.observe.notEnabledTitle')}
        description={t('groupScoped.observe.notEnabledDescription', {
          group: group.name,
        })}
      />
    </PageContainer>
  )
}
