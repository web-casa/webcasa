// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useDashboardHealth } from '@/hooks/useDashboardHealth'
import { useLatestDeploymentMedia } from '@/hooks/useLatestDeploymentMedia'
import { usePageTitle } from '@/hooks/usePageTitle'
import { FirstProjectOnboarding } from '@/components/dashboard/FirstProjectOnboarding'
import { SIMULATE_EMPTY_INSTALL } from '@/lib/devSimulate'
import { markReadFailureHandled } from '@/lib/route-query-failures'
import { ProjectCard } from '@/components/dashboard/ProjectCard'
import { PROJECT_GRID_CLASS } from '@/components/dashboard/project-grid'
import { WorkerNodeRequiredBanner } from '@/components/nodes/WorkerNodeRequiredBanner'
import { QuickDeployIntentCard } from '@/components/projects/QuickDeployIntentCard'
import { ThreeSecondStatusBar } from '@/components/dashboard/ThreeSecondStatusBar'
import { ProjectCardSkeleton } from '@/components/skeletons/ProjectCardSkeleton'
import { Button } from '@/components/ui/button'
import { CreateActionButton } from '@/components/ui/create-action-button'
import { ListToolbar } from '@/components/layout/ListToolbar'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { useI18n } from '@/i18n'
import { getProjectsOptions } from '@/api/client/@tanstack/react-query.gen'
import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Download,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router'
import { useComposedSearchParams } from '@webcasa/ds'
import { SourceLogo } from '@/components/imports/SourceLogo'
import {
  TOP_MIGRATION_SOURCES,
  importHref,
} from '@/components/imports/migration-sources'
import { CreateProjectGroupDialog } from '@/components/project-groups/CreateProjectGroupDialog'
import { ProjectGroupCard } from '@/components/project-groups/ProjectGroupCard'
import { projectListItemsPage } from '@/components/project-groups/project-list-items'
import { useProjectGroups } from '@/components/project-groups/useProjectGroups'
import { groupServiceLive } from '@/components/project-groups/group-service-live'
import type {
  PaginatedProjectList,
  ProjectGroupResponse,
  ProjectResponse,
} from '@/api/client'
import {
  PROJECT_PAGE_SIZE_OPTIONS,
  projectPageCount,
  readProjectPagination,
  showsProjectPagination,
  withProjectPagination,
  withProjectSearch,
} from '@/lib/project-list-pagination'
import { serviceWindow } from '@/lib/project-list-page'
import { welcomeProjectCount } from '@/components/welcome/onboarding'
import { useWelcomeRedirect } from '@/components/welcome/useWelcomeRedirect'

/** `/projects?new=project` opens the new-project dialog (command palette). */
const CREATE_PARAM = 'new'

function groupMatches(group: ProjectGroupResponse, needle: string): boolean {
  return (
    group.name.toLowerCase().includes(needle) ||
    group.slug.toLowerCase().includes(needle) ||
    group.projects.some(
      (member) =>
        member.name.toLowerCase().includes(needle) ||
        member.slug.toLowerCase().includes(needle)
    )
  )
}

export function Projects() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [searchParams, updateSearchParams] = useComposedSearchParams()
  const { page, pageSize } = readProjectPagination(searchParams)
  const projectSearch = searchParams.get('q') ?? ''
  const setProjectSearch = (value: string) => {
    updateSearchParams((current) => withProjectSearch(current, value))
  }
  const normalizedProjectSearch = projectSearch.trim().toLowerCase()
  const [creatingGroup, setCreatingGroup] = useState(false)

  // Opened from elsewhere (the command palette's "New project"): the request
  // lives in the URL, so the dialog is open while it is there and the
  // parameter is dropped when the dialog closes.
  const createRequested = searchParams.get(CREATE_PARAM) === 'project'
  const createDialogOpen = creatingGroup || createRequested
  const setCreateDialogOpen = (open: boolean) => {
    setCreatingGroup(open)
    if (open || !createRequested) return
    updateSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(CREATE_PARAM)
        return next
      },
      { replace: true }
    )
  }

  const groupsQuery = useProjectGroups()
  const groupsLoaded = groupsQuery.isSuccess
  const groups = groupsQuery.groups
  const visibleAllGroups = useMemo(
    () => (SIMULATE_EMPTY_INSTALL ? [] : groups),
    [groups]
  )
  // With at least one project (group), its services show inside its card
  // and only the rest are listed on their own.
  const grouped = groupsLoaded && groups.length > 0

  // The server filters services; projects are filtered here by their own
  // name or any of their services' names.
  const visibleGroups = useMemo(
    () =>
      visibleAllGroups.filter(
        (group) =>
          !normalizedProjectSearch ||
          groupMatches(group, normalizedProjectSearch)
      ),
    [normalizedProjectSearch, visibleAllGroups]
  )
  // Projects and services are paged together, `pageSize` cards a page: the
  // services that can land on this page are read (see serviceWindow).
  const pageGroups = useMemo(
    () => (grouped ? visibleGroups : []),
    [grouped, visibleGroups]
  )
  const servicesWindow = serviceWindow(page, pageSize, pageGroups.length)
  const {
    data: rawProjectsData,
    isLoading: servicesLoading,
    isError,
    error: servicesError,
    isFetching,
    refetch,
  } = useQueries({
    queries: servicesWindow.pages.map((servicePage) => ({
      ...getProjectsOptions({
        query: {
          page: servicePage,
          per_page: servicesWindow.perPage,
          search: normalizedProjectSearch || undefined,
          ungrouped: grouped ? true : undefined,
        },
      }),
      // Which list to ask for depends on the groups: wait for them rather
      // than render one layout and swap it for another. If they fail, every
      // service is listed, with the failure said above it. Once they have
      // failed a first time they are being retried, so the list is asked
      // for alongside the retries instead of after them: the two outages
      // are one wait, not two.
      enabled: !groupsQuery.isLoading || groupsQuery.failureCount > 0,
    })),
    combine: combineServicePages,
  })

  // TEMP: force an empty (brand-new install) dashboard while iterating on the
  // first-run experience. See lib/devSimulate.ts.
  const projectsData = SIMULATE_EMPTY_INSTALL
    ? ({ ...rawProjectsData, projects: [], total: 0 } as typeof rawProjectsData)
    : rawProjectsData
  const standaloneTotal = projectsData?.total ?? 0
  // A fresh console opens the welcome flow, unless this page was opened to
  // create a project (see welcomeProjectCount).
  useWelcomeRedirect(
    welcomeProjectCount(
      groupsLoaded && rawProjectsData
        ? visibleAllGroups.length + standaloneTotal
        : undefined,
      {
        searching: Boolean(normalizedProjectSearch),
        creating: createDialogOpen,
      }
    )
  )
  // Every card: the projects shown and the services in none.
  const itemTotal = pageGroups.length + standaloneTotal
  const totalPages = projectPageCount(itemTotal, pageSize)
  // Only known once the services have answered: before, the projects alone
  // would put a later page out of range. With nothing listed, any page past
  // the first is out of range too.
  const isPageOutOfRange = projectsData !== undefined && page > totalPages

  const setPagination = useCallback(
    (nextPage: number, nextPageSize = pageSize, replace = false) => {
      updateSearchParams(
        (current) =>
          withProjectPagination(current, {
            page: nextPage,
            pageSize: nextPageSize,
          }),
        { replace }
      )
    },
    [pageSize, updateSearchParams]
  )

  useEffect(() => {
    const hasCanonicalPage = searchParams.get('page') === String(page)
    const hasCanonicalPageSize =
      searchParams.get('page_size') === String(pageSize)

    if (!hasCanonicalPage || !hasCanonicalPageSize) {
      setPagination(page, pageSize, true)
    }
  }, [page, pageSize, searchParams, setPagination])

  useEffect(() => {
    if (isPageOutOfRange) setPagination(totalPages, pageSize, true)
  }, [isPageOutOfRange, pageSize, setPagination, totalPages])

  // Both lists explain their own failure below, with their own Retry, so the
  // route-level report has nothing to add.
  const groupsError = groupsQuery.isError ? groupsQuery.error : null
  useEffect(() => {
    markReadFailureHandled(groupsError)
  }, [groupsError])
  const servicesFailure = isError ? servicesError : null
  useEffect(() => {
    markReadFailureHandled(servicesFailure)
  }, [servicesFailure])

  const windowOffset = servicesWindow.offset
  const listItems = useMemo(
    () =>
      projectListItemsPage(pageGroups, projectsData?.projects ?? [], {
        offset: windowOffset,
        page,
        pageSize,
      }),
    [pageGroups, projectsData?.projects, windowOffset, page, pageSize]
  )
  // The services on this page with a card of their own.
  const standaloneProjects = useMemo(
    () =>
      listItems.flatMap((item) =>
        item.kind === 'service' ? [item.project] : []
      ),
    [listItems]
  )

  const memberTotal = useMemo(
    () => visibleAllGroups.reduce((n, g) => n + g.projects.length, 0),
    [visibleAllGroups]
  )
  // Every service the caller can see (without a filter, which is when it
  // decides between onboarding and the list).
  const serviceTotal = standaloneTotal + (grouped ? memberTotal : 0)
  // A failed projects request must not hide first-run onboarding: with no
  // services and no way to learn about projects, the page would otherwise
  // be an alert above a blank list. The failure is still said above it.
  const isEmptyInstall =
    !normalizedProjectSearch &&
    projectsData?.total === 0 &&
    (groupsQuery.isError || (groupsLoaded && visibleAllGroups.length === 0))

  useEffect(() => {
    setBreadcrumbs([{ label: t('projects.title'), kind: 'static' }])
  }, [setBreadcrumbs, t])

  usePageTitle(t('projects.title'))

  // Batch fetch analytics for the services shown as their own card.
  const { startDate, endDate } = useMemo(() => {
    return {
      startDate: subDays(new Date(), 1).toISOString(),
      endDate: new Date().toISOString(),
    }
  }, [])

  // Services inside the projects on this page are read in the same batches,
  // so a project card shows each service's health and traffic too.
  const shownGroupMembers = useMemo(
    () =>
      listItems.flatMap((item) =>
        item.kind === 'group' ? item.group.projects : []
      ),
    [listItems]
  )

  // External (telemetry-only) projects have no deployments to report on.
  const hostedProjectIds = useMemo(
    () => [
      ...standaloneProjects
        .filter((project) => project.source_type !== 'external')
        .map((project) => project.id),
      ...shownGroupMembers
        .filter((service) => service.source_type !== 'external')
        .map((service) => service.id),
    ],
    [standaloneProjects, shownGroupMembers]
  )
  const dashboardHealth = useDashboardHealth(
    hostedProjectIds,
    startDate,
    endDate
  )
  const latestDeploymentMedia = useLatestDeploymentMedia(hostedProjectIds)

  const groupLive = useMemo(() => {
    const sources = {
      health: dashboardHealth.data?.projects,
      healthLoading: dashboardHealth.isLoading,
      healthError: dashboardHealth.isError,
    }
    return Object.fromEntries(
      shownGroupMembers.map((service) => [
        service.id,
        groupServiceLive(service.id, sources),
      ])
    )
  }, [
    shownGroupMembers,
    dashboardHealth.data?.projects,
    dashboardHealth.isLoading,
    dashboardHealth.isError,
  ])

  const renderProjectCard = (project: ProjectResponse) => (
    <ProjectCard
      key={project.id}
      project={project}
      layout="compact"
      healthLoading={dashboardHealth.isLoading}
      healthError={dashboardHealth.isError}
      health={dashboardHealth.data?.projects?.[String(project.id)]}
      latestDeploymentMedia={
        latestDeploymentMedia.data?.projects?.[String(project.id)]
      }
      latestDeploymentMediaLoading={latestDeploymentMedia.isLoading}
      latestDeploymentMediaError={
        latestDeploymentMedia.isError && !latestDeploymentMedia.data
      }
    />
  )

  const summary = listSummary({
    loaded: Boolean(projectsData),
    failed: isError,
    searching: Boolean(normalizedProjectSearch),
    grouped,
    groupCount: grouped ? visibleGroups.length : 0,
    standaloneTotal,
    serviceTotal,
    t,
  })

  const isLoading = groupsQuery.isLoading || servicesLoading || isPageOutOfRange
  const firstProject = !isLoading && !isError && isEmptyInstall

  return (
    <PageContainer
      className="max-sm:py-4"
      innerClassName="@container flex flex-col gap-4 space-y-0 sm:gap-6"
    >
      {/* Header */}
      <ProjectsHeader
        firstProject={firstProject}
        actions={
          <>
            {serviceTotal > 0 && <PlatformStrip />}
            {/* A project groups services, so on an install with none there
                is nothing to put in one yet; the page below is about the
                first service. */}
            {!firstProject && (
              <Button
                variant="outline"
                className="max-sm:flex-1"
                onClick={() => setCreatingGroup(true)}
              >
                <Boxes className="size-4" />
                {t('projects.newProject')}
              </Button>
            )}
            <CreateActionButton
              to="/projects/new"
              label={t('projects.createService')}
              className="max-sm:flex-1"
            />
            {serviceTotal > 0 && <PlatformMenuLink />}
          </>
        }
      />
      <CreateProjectGroupDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      {/* Nothing here can be built or deployed until something can run it. */}
      <WorkerNodeRequiredBanner context="apps" />
      <ThreeSecondStatusBar />
      <QuickDeployIntentCard />

      {groupsQuery.isError && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-destructive/40 px-4 py-3 text-sm sm:flex-row sm:items-center"
        >
          <AlertTriangle className="size-4 shrink-0 text-destructive" />
          <p className="flex-1">{t('projects.groupsLoadError')}</p>
          <Button
            variant="outline"
            size="sm"
            disabled={groupsQuery.isFetching}
            onClick={() => void groupsQuery.refetch()}
          >
            <RefreshCw
              className={
                groupsQuery.isFetching ? 'size-4 animate-spin' : 'size-4'
              }
            />
            {t('common.retry')}
          </Button>
        </div>
      )}

      {(serviceTotal > 0 || visibleAllGroups.length > 0 || projectSearch) && (
        <ListToolbar
          searchLabel={t('projects.searchAria')}
          placeholder={t('projects.searchPlaceholder')}
          value={projectSearch}
          onChange={setProjectSearch}
          summary={summary}
        />
      )}

      {groupsQuery.truncated && (
        <p className="text-xs text-muted-foreground">
          {t('projects.groupsTruncated', {
            shown: groups.length,
            total: groupsQuery.data?.total ?? 0,
          })}
        </p>
      )}

      {isError && (
        <Alert variant="destructive">
          <AlertTitle>{t('projects.servicesLoadErrorTitle')}</AlertTitle>
          <AlertDescription>
            <p>
              {projectsData
                ? t('projects.servicesLoadErrorStale')
                : t('projects.servicesLoadErrorFresh')}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw
                className={isFetching ? 'size-4 animate-spin' : 'size-4'}
              />
              {isFetching
                ? t('projects.retrying')
                : t('projects.retryLoadingServices')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div
          role="status"
          className={PROJECT_GRID_CLASS}
          aria-label={t('projects.loadingAria')}
          aria-busy="true"
        >
          {Array.from({ length: pageSize }).map((_, i) => (
            <ProjectCardSkeleton key={i} layout="compact" />
          ))}
        </div>
      ) : isError && !projectsData ? null : isEmptyInstall ? (
        // First-run entry point: no services and no projects. Choose a
        // deployment or migration before asking for credentials. The creation
        // flow owns configuration. An empty project still shows as a card.
        <FirstProjectOnboarding />
      ) : listItems.length === 0 ? (
        normalizedProjectSearch ? (
          <div className="rounded-xl border border-dashed px-6 py-12 text-center">
            <p className="font-medium">{t('projects.noMatchingTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('projects.noMatchingDescription', {
                query: projectSearch.trim(),
              })}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setProjectSearch('')}
            >
              {t('projects.clearFilter')}
            </Button>
          </div>
        ) : null
      ) : (
        <>
          <div className={PROJECT_GRID_CLASS}>
            {listItems.map((item) =>
              item.kind === 'group' ? (
                <ProjectGroupCard
                  key={item.key}
                  group={item.group}
                  live={groupLive}
                />
              ) : (
                renderProjectCard(item.project)
              )
            )}
          </div>
        </>
      )}

      {/* Projects and services are paged together. */}
      {projectsData &&
        showsProjectPagination(itemTotal, page) &&
        !isPageOutOfRange && (
          <ResponsivePagination
            page={page}
            pageSize={pageSize}
            total={itemTotal}
            totalPages={totalPages}
            pageSizeOptions={PROJECT_PAGE_SIZE_OPTIONS}
            ariaLabel={t('projects.paginationAria')}
            pageSizeAriaLabel={t('projects.pageSizeAria')}
            className="pt-2"
            onPageChange={(nextPage) => setPagination(nextPage)}
            onPageSizeChange={(nextPageSize) => setPagination(1, nextPageSize)}
          />
        )}
    </PageContainer>
  )
}

/**
 * The pages of services one page of the list read, as one answer: their
 * services in order and the server's total, once every page has answered.
 */
function combineServicePages(results: UseQueryResult<PaginatedProjectList>[]) {
  const pages = results.map((result) => result.data)
  const data = pages.every((page) => page !== undefined)
    ? {
        projects: pages.flatMap((page) => page?.projects ?? []),
        total: pages[0]?.total ?? 0,
      }
    : undefined
  return {
    data,
    isLoading: results.some((result) => result.isLoading),
    isError: results.some((result) => result.isError),
    error: results.find((result) => result.error)?.error ?? null,
    isFetching: results.some((result) => result.isFetching),
    refetch: () => Promise.all(results.map((result) => result.refetch())),
  }
}

function listSummary({
  loaded,
  failed,
  searching,
  grouped,
  groupCount,
  standaloneTotal,
  serviceTotal,
  t,
}: {
  loaded: boolean
  failed: boolean
  searching: boolean
  grouped: boolean
  groupCount: number
  standaloneTotal: number
  serviceTotal: number
  t: ReturnType<typeof useI18n>['t']
}): string {
  if (!loaded) {
    return failed
      ? t('projects.summary.unavailable')
      : t('projects.summary.loading')
  }
  const formatGroupCount = (n: number) =>
    n === 1
      ? t('projects.summary.groupOne')
      : t('projects.summary.groupOther', { count: n })
  const formatServiceCount = (n: number) =>
    n === 1
      ? t('projects.summary.serviceOne')
      : t('projects.summary.serviceOther', { count: n })
  if (searching) {
    const matchingGroups =
      groupCount === 1
        ? t('projects.summary.searchGroupOne')
        : t('projects.summary.searchGroupOther', { count: groupCount })
    const matchingServices =
      standaloneTotal === 1
        ? t('projects.summary.searchServiceOne')
        : t('projects.summary.searchServiceOther', { count: standaloneTotal })
    return grouped
      ? t('projects.summary.searchGrouped', {
          groups: matchingGroups,
          services: matchingServices,
        })
      : matchingServices
  }
  if (grouped) {
    return t('projects.summary.grouped', {
      groups: formatGroupCount(groupCount),
      services: formatServiceCount(serviceTotal),
      standalone: standaloneTotal,
    })
  }
  return formatServiceCount(standaloneTotal)
}

/**
 * Projects page header. The title block is fixed; `actions` is what the
 * migration-entry-point variants swap out.
 */
function ProjectsHeader({
  actions,
  firstProject = false,
}: {
  actions?: React.ReactNode
  firstProject?: boolean
}) {
  const { t } = useI18n()
  return (
    <PageHeader
      // The description can wrap; the actions stay on one row beside it.
      className="sm:[&>:last-child]:shrink-0"
      title={firstProject ? t('projects.firstTitle') : t('projects.title')}
      description={
        firstProject ? t('projects.firstDescription') : t('projects.subtitle')
      }
      actions={actions}
    />
  )
}

/**
 * Migration entry point. The platforms themselves are the affordance: brand
 * marks sit inline in the header so someone arriving from Coolify or Dokploy
 * recognises the path instead of reading for it, and each mark deep-links the
 * import wizard with that source already selected — skipping its first step.
 */
function PlatformStrip() {
  const { t } = useI18n()
  return (
    <div className="hidden items-center gap-1 rounded-md border p-1 @4xl:flex">
      <span className="px-1.5 text-xs text-muted-foreground">
        {t('projects.migrateFrom')}
      </span>
      {TOP_MIGRATION_SOURCES.map((p) => {
        const importLabel = t('projects.importFrom', { label: p.label })
        return (
          <Link
            key={p.source}
            to={importHref(p.source)}
            title={importLabel}
            aria-label={importLabel}
            className="rounded p-1.5 transition-colors hover:bg-accent"
          >
            <SourceLogo source={p.source} className="h-4 w-4" />
          </Link>
        )
      })}
      <Link
        to="/projects/import-wizard"
        className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent"
        title={t('projects.allPlatforms')}
        aria-label={t('projects.allPlatforms')}
      >
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}

/**
 * Narrow form of {@link PlatformStrip}: five brand marks plus a label would
 * take a row of the header on their own, so on a narrow page the migration
 * entry point is one icon button on the same row as the create actions. It
 * opens the import wizard, which lists every platform.
 */
function PlatformMenuLink() {
  const { t } = useI18n()
  const label = t('projects.migrateAnotherPlatform')
  return (
    <Button
      variant="outline"
      size="icon"
      className="@4xl:hidden"
      asChild
      title={label}
    >
      <Link to="/projects/import-wizard" aria-label={label}>
        <Download className="size-4" />
      </Link>
    </Button>
  )
}
