// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  GitBranch,
  HeartPulse,
  Lock,
  RefreshCw,
  Rocket,
  Search,
  Unlock,
} from 'lucide-react'
import {
  Button,
  Callout,
  CopyAction,
  DataTable,
  Detail,
  PageState,
  Status,
  fmtDateTime,
  fmtRelativeTime,
  useUrlState,
  type DataTableColumn,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'
import {
  getConnectionOptions,
  getConnectionQueryKey,
  getGitProviderOptions,
  getProviderConnectionsQueryKey,
  listConnectionsQueryKey,
  listRepositoriesByConnectionOptions,
  listRepositoriesByConnectionQueryKey,
  runConnectionHealthCheckMutation,
  syncRepositoriesMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ConnectionResponse,
  ProviderResponse,
  RepositoryResponse,
} from '@/api/client/types.gen'
import { ProviderLogo } from '@/components/git/ProviderLogo'
import {
  authorizationRejectedMessage,
  displayedHealthStatus,
  GITLAB_OAUTH_SETUP_PATH,
  providerSupportsReauthorization,
} from '@/components/git/reauthorization'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useDebounce } from '@/hooks/useDebounce'
import { usePageTitle } from '@/hooks/usePageTitle'
import { formatLocalizedNumber, useI18n } from '@/i18n'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { getRepositoryUrl } from '@/lib/repository-url'
import {
  REPOSITORY_PAGE_SIZE_OPTIONS,
  REPOSITORY_SORTS,
  authMethodDisplayName,
  parseRepositoryListState,
  providerDisplayName,
  repositorySortLabel,
  type RepositorySort,
} from '@/lib/git-connection'

/**
 * One git provider connection: who it authenticates as, whether it works,
 * and every repository it has synced — paginated, searchable, and each one a
 * click away from being deployed.
 */
export default function GitConnectionDetail() {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { id, connectionId } = useParams<{
    id: string
    connectionId: string
  }>()
  const providerId = Number(id)
  const connection_id = Number(connectionId)
  const validIds =
    Number.isInteger(providerId) && Number.isInteger(connection_id)

  const url = useUrlState<'page' | 'per_page' | 'q' | 'visibility' | 'sort'>()
  const list = parseRepositoryListState(url.state)
  const [searchInput, setSearchInput] = useState(list.search)
  // A sync runs detached from the request that starts it. Snapshot the
  // server's own outcome timestamps when one is requested, and treat the sync
  // as finished once either moves: comparing server values to server values
  // is immune to browser clock skew.
  const [pendingSync, setPendingSync] = useState<{
    syncedAt: string | null
    errorAt: string | null
    startedAt: number
  } | null>(null)
  const debouncedSearch = useDebounce(searchInput, 300)

  // Typing a search restarts at page 1; the URL keeps the committed term.
  useEffect(() => {
    const term = debouncedSearch.trim()
    if (term !== list.search)
      url.patch({ q: term || undefined, page: undefined })
  }, [debouncedSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  // The URL can change underneath the box (a followed `?q=` link, back/forward).
  // Adopt it, so the next keystroke edits the term actually being shown rather
  // than writing a stale one back. Our own debounced commits already match.
  // Adjusted during render (not in an effect) so the box never paints the
  // stale term for a frame.
  const [adoptedSearch, setAdoptedSearch] = useState(list.search)
  if (list.search !== adoptedSearch) {
    setAdoptedSearch(list.search)
    if (list.search !== debouncedSearch.trim()) setSearchInput(list.search)
  }

  const providerQuery = useQuery({
    ...getGitProviderOptions({ path: { provider_id: providerId } }),
    retry: false,
    enabled: validIds,
  })
  const provider = providerQuery.data

  const connectionQuery = useQuery({
    ...getConnectionOptions({ path: { connection_id } }),
    retry: false,
    enabled: validIds,
    // A running sync advances `synced_repository_count` live; stop polling
    // the moment it finishes so idle tabs stay quiet.
    refetchInterval: (query) =>
      query.state.data?.syncing || pendingSync ? 2000 : false,
    refetchIntervalInBackground: false,
  })
  const connection = connectionQuery.data

  const sortSpec = REPOSITORY_SORTS[list.sort]
  const repositoriesQuery = useQuery({
    ...listRepositoriesByConnectionOptions({
      path: { connection_id },
      query: {
        page: list.page,
        per_page: list.perPage,
        sort: sortSpec.sort,
        direction: sortSpec.direction,
        search: list.search || undefined,
        private:
          list.visibility === 'all' ? undefined : list.visibility === 'private',
      },
    }),
    enabled: validIds && !!connection,
    placeholderData: keepPreviousData,
  })

  // A shared or stale `?page=` can point past the last page; land on the last
  // one that has rows instead of an empty table with no way back.
  const lastPage = repositoriesQuery.data
    ? Math.max(1, Math.ceil(repositoriesQuery.data.total_count / list.perPage))
    : undefined
  useEffect(() => {
    if (repositoriesQuery.isPlaceholderData || lastPage === undefined) return
    if (list.page > lastPage)
      url.patch({ page: lastPage === 1 ? undefined : lastPage })
  }, [lastPage, list.page, repositoriesQuery.isPlaceholderData]) // eslint-disable-line react-hooks/exhaustive-deps

  // When a sync finishes, the repository list it produced is new data.
  const wasSyncing = useRef(false)
  useEffect(() => {
    if (wasSyncing.current && connection && !connection.syncing) {
      queryClient.invalidateQueries({
        queryKey: listRepositoriesByConnectionQueryKey({
          path: { connection_id },
        }).slice(0, 1),
      })
    }
    wasSyncing.current = !!connection?.syncing
  }, [connection, connection_id, queryClient])

  // Give up waiting on a requested sync after two minutes, whether or not the
  // server still reports it running: a hung sync must not hold the page in
  // "Syncing…" until the backend's own deadline.
  useEffect(() => {
    if (!pendingSync) return
    const remaining = SYNC_WAIT_LIMIT_MS - (Date.now() - pendingSync.startedAt)
    const timer = setTimeout(
      () => {
        toast.error(t('gitConnectionDetail.sync.timeoutTitle'), {
          description: t('gitConnectionDetail.sync.timeoutDescription'),
        })
        setPendingSync(null)
      },
      Math.max(0, remaining)
    )
    return () => clearTimeout(timer)
  }, [pendingSync, t])

  useEffect(() => {
    if (!pendingSync || !connection || connection.syncing) return
    const failed =
      (connection.last_sync_error_at ?? null) !== pendingSync.errorAt &&
      !!connection.last_sync_error
    const succeeded =
      (connection.last_synced_at ?? null) !== pendingSync.syncedAt
    if (failed) {
      toast.error(t('gitConnectionDetail.sync.failedTitle'), {
        description: connection.last_sync_error ?? undefined,
      })
    } else if (succeeded) {
      toast.success(t('gitConnectionDetail.sync.succeededTitle'), {
        description: t('gitConnectionDetail.sync.succeededDescription', {
          count: formatLocalizedNumber(
            locale,
            connection.synced_repository_count
          ),
          account: connection.account_name,
        }),
      })
      queryClient.invalidateQueries({
        queryKey: listRepositoriesByConnectionQueryKey({
          path: { connection_id },
        }).slice(0, 1),
      })
    } else {
      return
    }
    // Ending the wait is a reaction to polled server data, together with the
    // toast and cache invalidation above; it runs once per finished sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingSync(null)
  }, [pendingSync, connection, connection_id, queryClient, locale, t])

  const refreshConnection = () => {
    queryClient.invalidateQueries({
      queryKey: getConnectionQueryKey({ path: { connection_id } }),
    })
    queryClient.invalidateQueries({
      queryKey: getProviderConnectionsQueryKey({
        path: { provider_id: providerId },
      }),
    })
    queryClient.invalidateQueries({ queryKey: listConnectionsQueryKey({}) })
  }

  const syncMutation = useMutation({
    ...syncRepositoriesMutation(),
    onMutate: () => {
      setPendingSync({
        syncedAt: connection?.last_synced_at ?? null,
        errorAt: connection?.last_sync_error_at ?? null,
        startedAt: Date.now(),
      })
    },
    onSuccess: () => {
      toast.message(t('gitConnectionDetail.sync.startedTitle'), {
        description: t('gitConnectionDetail.sync.startedDescription'),
      })
      refreshConnection()
    },
    onError: (error) => {
      setPendingSync(null)
      toast.error(t('gitConnectionDetail.sync.startFailedTitle'), {
        description: problemDetail(error),
      })
    },
  })

  const healthMutation = useMutation({
    ...runConnectionHealthCheckMutation(),
    onSuccess: (data) => {
      if (data.health_status === 'healthy')
        toast.success(
          t('gitConnectionDetail.health.toastHealthy', {
            name: data.account_name,
          })
        )
      else
        toast.error(
          t('gitConnectionDetail.health.toastStatus', {
            name: data.account_name,
            status:
              data.health_status === 'unhealthy'
                ? t('gitConnectionDetail.health.unhealthy')
                : data.health_status === 'unknown'
                  ? t('gitConnectionDetail.health.notChecked')
                  : data.health_status,
          }),
          {
            description:
              authorizationRejectedMessage(data, provider, t) ??
              data.health_message ??
              undefined,
          }
        )
      refreshConnection()
    },
    onError: (error) => {
      toast.error(t('gitConnectionDetail.health.toastFailed'), {
        description: problemDetail(error),
      })
    },
  })

  useEffect(() => {
    if (!provider || !connection) return
    setBreadcrumbs([
      {
        label: t('gitConnectionDetail.breadcrumbParent'),
        href: '/git-providers',
      },
      { label: provider.name, href: `/git-providers/${provider.id}` },
      { label: connection.account_name },
    ])
  }, [provider, connection, setBreadcrumbs, t])

  usePageTitle(
    connection && provider
      ? t('gitConnectionDetail.pageTitleWithNames', {
          account: connection.account_name,
          provider: provider.name,
        })
      : t('gitConnectionDetail.pageTitle')
  )

  const backAction = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => navigate(`/git-providers/${id}`)}
    >
      <ArrowLeft className="mr-2 h-4 w-4" />
      {t('common.back')}
    </Button>
  )

  if (providerQuery.isLoading || connectionQuery.isLoading) {
    return (
      <Detail
        title={<Skeleton className="h-7 w-48" />}
        actions={backAction}
        facts={[0, 1, 2, 3, 4].map(() => ({
          label: <Skeleton className="h-3 w-16" />,
          value: <Skeleton className="h-4 w-24" />,
        }))}
        main={<Skeleton className="h-64 w-full" />}
      />
    )
  }

  // Only a verified 404 proves the connection (or its provider) is gone. A
  // refused or failed read says nothing about it, so it gets the
  // read-failure state -- never "not found".
  const verifiedMissing =
    isVerifiedNotFound(connectionQuery.error) ||
    isVerifiedNotFound(providerQuery.error)
  const unreadable: {
    key: string
    resource: string
    query: typeof connectionQuery | typeof providerQuery
  }[] = []
  if (connectionQuery.error && !connection)
    unreadable.push({
      key: 'connection',
      resource: t('gitConnectionDetail.resource.connection'),
      query: connectionQuery,
    })
  if (providerQuery.error && !provider)
    unreadable.push({
      key: 'provider',
      resource: t('gitConnectionDetail.resource.provider'),
      query: providerQuery,
    })
  if (validIds && !verifiedMissing && unreadable.length > 0) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        {unreadable.map(({ key, resource, query }) => (
          <ReadFailure
            key={key}
            resource={resource}
            error={query.error}
            onRetry={() => query.refetch()}
            retrying={query.isFetching}
          />
        ))}
        {backAction}
      </div>
    )
  }

  // The connection must belong to the provider in the URL; anything else is
  // a stale or hand-edited link, not a page to render.
  if (
    !validIds ||
    verifiedMissing ||
    !connection ||
    !provider ||
    connection.provider_id !== provider.id
  ) {
    return (
      <PageState
        variant="failed"
        icon={AlertTriangle}
        title={t('gitConnectionDetail.notFound.title')}
        description={t('gitConnectionDetail.notFound.description')}
        action={backAction}
      />
    )
  }

  const verdict: { tone: StatusTone; label: string } = !connection.is_active
    ? { tone: 'idle', label: t('gitConnectionDetail.status.inactive') }
    : connection.is_expired
      ? { tone: 'error', label: t('gitConnectionDetail.status.tokenExpired') }
      : connection.health_status === 'unhealthy'
        ? { tone: 'error', label: t('gitConnectionDetail.status.unhealthy') }
        : connection.syncing
          ? { tone: 'running', label: t('gitConnectionDetail.status.syncing') }
          : { tone: 'ok', label: t('gitConnectionDetail.status.active') }

  const repositories = repositoriesQuery.data
  const total = repositories?.total_count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / list.perPage))

  const facts: DetailFact[] = [
    {
      label: t('gitConnectionDetail.fact.provider'),
      value: (
        <Link
          to={`/git-providers/${provider.id}`}
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <ProviderLogo
            providerType={provider.provider_type}
            className="h-4 w-4 shrink-0"
          />
          {provider.name}
        </Link>
      ),
    },
    {
      label: t('gitConnectionDetail.fact.accountType'),
      value:
        connection.account_type || t('gitConnectionDetail.accountType.unknown'),
    },
    {
      label: t('gitConnectionDetail.fact.health'),
      value: <HealthValue connection={connection} />,
    },
    {
      label: t('gitConnectionDetail.fact.lastSynced'),
      value: <LastSyncedValue connection={connection} />,
    },
    {
      label: t('gitConnectionDetail.fact.repositories'),
      value: repositoriesQuery.isLoading ? (
        <Skeleton className="h-4 w-10" />
      ) : list.search || list.visibility !== 'all' ? (
        t('gitConnectionDetail.fact.matchingCount', {
          count: formatLocalizedNumber(locale, total),
        })
      ) : (
        formatLocalizedNumber(locale, total)
      ),
    },
    {
      label: t('gitConnectionDetail.fact.connected'),
      value: fmtRelativeTime(connection.created_at, undefined, locale),
    },
  ]

  const columns: DataTableColumn<RepositoryResponse>[] = [
    {
      key: 'repository',
      header: t('gitConnectionDetail.table.repository'),
      render: (repo) => <RepositoryName repo={repo} />,
    },
    {
      key: 'visibility',
      header: t('gitConnectionDetail.table.visibility'),
      className: 'hidden sm:table-cell',
      render: (repo) =>
        repo.private ? (
          <Badge variant="outline" className="gap-1">
            <Lock className="h-3 w-3" />
            {t('gitConnectionDetail.visibility.private')}
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1">
            <Unlock className="h-3 w-3" />
            {t('gitConnectionDetail.visibility.public')}
          </Badge>
        ),
    },
    {
      key: 'language',
      header: t('gitConnectionDetail.table.language'),
      className: 'hidden md:table-cell',
      render: (repo) => (
        <span className="text-muted-foreground">{repo.language || '—'}</span>
      ),
    },
    {
      key: 'branch',
      header: t('gitConnectionDetail.table.defaultBranch'),
      className: 'hidden lg:table-cell',
      render: (repo) => (
        <span className="inline-flex items-center gap-1 font-mono text-xs">
          <GitBranch className="h-3 w-3 text-muted-foreground" />
          {repo.default_branch}
        </span>
      ),
    },
    {
      key: 'pushed',
      header: t('gitConnectionDetail.table.lastPush'),
      className: 'hidden md:table-cell',
      render: (repo) => (
        <span
          className="text-muted-foreground"
          title={fmtDateTime(repo.pushed_at, locale)}
        >
          {fmtRelativeTime(repo.pushed_at, undefined, locale)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: (
        <span className="sr-only">
          {t('gitConnectionDetail.table.actions')}
        </span>
      ),
      className: 'w-0 text-right',
      render: (repo) => (
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link to={`/projects/import/${repo.id}`}>
            <Rocket className="h-3.5 w-3.5" />
            {t('gitConnectionDetail.action.deploy')}
          </Link>
        </Button>
      ),
    },
  ]

  const filtered = !!list.search || list.visibility !== 'all'
  const repositoriesPanel = (
    <section aria-labelledby="repositories-heading" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <h2
          id="repositories-heading"
          className="mr-auto text-base font-semibold"
        >
          {t('gitConnectionDetail.repositories.heading')}
        </h2>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t(
              'gitConnectionDetail.repositories.searchPlaceholder'
            )}
            aria-label={t('gitConnectionDetail.repositories.searchAria')}
            className="pl-8"
          />
        </div>
        <Select
          value={list.visibility}
          onValueChange={(visibility) =>
            url.patch({
              visibility: visibility === 'all' ? undefined : visibility,
              page: undefined,
            })
          }
        >
          <SelectTrigger
            className="w-full sm:w-[140px]"
            aria-label={t(
              'gitConnectionDetail.repositories.filterVisibilityAria'
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {t('gitConnectionDetail.visibility.all')}
            </SelectItem>
            <SelectItem value="public">
              {t('gitConnectionDetail.visibility.public')}
            </SelectItem>
            <SelectItem value="private">
              {t('gitConnectionDetail.visibility.private')}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={list.sort}
          onValueChange={(sort) =>
            url.patch({
              sort: sort === 'pushed' ? undefined : sort,
              page: undefined,
            })
          }
        >
          <SelectTrigger
            className="w-full sm:w-[170px]"
            aria-label={t('gitConnectionDetail.repositories.sortByAria')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.keys(REPOSITORY_SORTS).map((value) => (
              <SelectItem key={value} value={value}>
                {repositorySortLabel(value as RepositorySort, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {repositoriesQuery.error ? (
        <Callout
          tone="error"
          title={t('gitConnectionDetail.repositories.loadErrorTitle')}
        >
          {problemDetail(repositoriesQuery.error) ??
            t('gitConnectionDetail.repositories.requestFailed')}{' '}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void repositoriesQuery.refetch()}
          >
            {t('common.retry')}
          </Button>
        </Callout>
      ) : !repositoriesQuery.isLoading && total === 0 ? (
        <RepositoriesEmpty
          filtered={filtered}
          connection={connection}
          syncing={syncMutation.isPending}
          onSync={() =>
            syncMutation.mutate({ path: { connection_id: connection.id } })
          }
          onClearFilters={() => {
            setSearchInput('')
            url.clear(['q', 'visibility', 'page'])
          }}
        />
      ) : (
        <DataTable
          aria-label={t('gitConnectionDetail.repositories.heading')}
          columns={columns}
          rows={repositories?.repositories ?? []}
          rowKey={(repo) => repo.id}
          isLoading={repositoriesQuery.isLoading}
          pagination={{
            page: list.page,
            pageSize: list.perPage,
            total,
            totalPages,
            pageSizeOptions: REPOSITORY_PAGE_SIZE_OPTIONS,
            ariaLabel: t('gitConnectionDetail.repositories.paginationAria'),
            pageSizeAriaLabel: t(
              'gitConnectionDetail.repositories.pageSizeAria'
            ),
            onPageChange: (page) =>
              url.patch({ page: page === 1 ? undefined : page }),
            onPageSizeChange: (perPage) =>
              url.patch({ per_page: perPage, page: undefined }),
          }}
        />
      )}
    </section>
  )

  return (
    <Detail
      title={connection.account_name}
      verdict={<Status tone={verdict.tone} label={verdict.label} />}
      actions={
        <>
          {backAction}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              healthMutation.mutate({ path: { connection_id: connection.id } })
            }
            disabled={healthMutation.isPending}
          >
            <HeartPulse
              className={`mr-2 h-4 w-4 ${healthMutation.isPending ? 'animate-pulse' : ''}`}
            />
            {t('gitConnectionDetail.action.checkHealth')}
          </Button>
          <Button
            size="sm"
            onClick={() =>
              syncMutation.mutate({ path: { connection_id: connection.id } })
            }
            disabled={
              syncMutation.isPending || connection.syncing || !!pendingSync
            }
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${syncMutation.isPending || connection.syncing || pendingSync ? 'animate-spin' : ''}`}
            />
            {connection.syncing || pendingSync
              ? t('gitConnectionDetail.action.syncing')
              : t('gitConnectionDetail.action.syncRepositories')}
          </Button>
        </>
      }
      facts={facts}
      main={
        <div className="space-y-4">
          {connectionQuery.error && (
            <ReadFailure
              resource={t('gitConnectionDetail.resource.connection')}
              error={connectionQuery.error}
              cached
              onRetry={() => connectionQuery.refetch()}
              retrying={connectionQuery.isFetching}
            />
          )}
          {providerQuery.error && (
            <ReadFailure
              resource={t('gitConnectionDetail.resource.provider')}
              error={providerQuery.error}
              cached
              onRetry={() => providerQuery.refetch()}
              retrying={providerQuery.isFetching}
            />
          )}
          <ConnectionProblems
            connection={connection}
            provider={provider}
            providerId={provider.id}
          />
          {connection.last_sync_error && !connection.syncing && (
            <Callout
              tone="error"
              title={t('gitConnectionDetail.sync.lastFailedTitle')}
            >
              {connection.last_sync_error}
              {connection.last_sync_error_at &&
                ` (${fmtRelativeTime(connection.last_sync_error_at, undefined, locale)})`}
              .{' '}
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={syncMutation.isPending || !!pendingSync}
                onClick={() =>
                  syncMutation.mutate({
                    path: { connection_id: connection.id },
                  })
                }
              >
                {t('gitConnectionDetail.action.retrySync')}
              </Button>
            </Callout>
          )}
          {repositoriesPanel}
        </div>
      }
      aside={<ProviderPanel provider={provider} connection={connection} />}
    />
  )
}

const SYNC_WAIT_LIMIT_MS = 120_000

/** The server's explanation from a Problem Details error, when it gave one. */
function problemDetail(error: unknown): string | undefined {
  const problem = error as { detail?: string; title?: string; message?: string }
  return problem?.detail || problem?.title || problem?.message || undefined
}

function LastSyncedValue({ connection }: { connection: ConnectionResponse }) {
  const { locale, t } = useI18n()
  if (connection.syncing)
    return (
      <>
        {t('gitConnectionDetail.sync.syncingSoFar', {
          count: formatLocalizedNumber(
            locale,
            connection.synced_repository_count
          ),
        })}
      </>
    )
  const failedAt = connection.last_sync_error_at
  const failedLast =
    !!connection.last_sync_error &&
    !!failedAt &&
    (!connection.last_synced_at ||
      new Date(failedAt) > new Date(connection.last_synced_at))
  if (failedLast)
    return (
      <span
        className="text-destructive"
        title={connection.last_sync_error ?? ''}
      >
        {t('gitConnectionDetail.sync.failedAt', {
          time: fmtRelativeTime(failedAt, undefined, locale),
        })}
      </span>
    )
  return (
    <>
      {connection.last_synced_at
        ? fmtRelativeTime(connection.last_synced_at, undefined, locale)
        : t('gitConnectionDetail.sync.never')}
    </>
  )
}

function HealthValue({ connection }: { connection: ConnectionResponse }) {
  const { locale, t } = useI18n()
  const status = displayedHealthStatus(connection)
  const label =
    status === 'healthy'
      ? t('gitConnectionDetail.health.healthy')
      : status === 'unhealthy'
        ? t('gitConnectionDetail.health.unhealthy')
        : t('gitConnectionDetail.health.notChecked')
  return (
    <span
      title={
        connection.last_health_check_at
          ? t('gitConnectionDetail.health.lastChecked', {
              time: fmtDateTime(connection.last_health_check_at, locale),
            })
          : t('gitConnectionDetail.health.neverChecked')
      }
      className={
        status === 'unhealthy'
          ? 'text-destructive'
          : status === 'healthy'
            ? 'text-emerald-700 dark:text-emerald-400'
            : undefined
      }
    >
      {label}
      {connection.last_health_check_at && (
        <span className="text-muted-foreground">
          {' · '}
          {fmtRelativeTime(connection.last_health_check_at, undefined, locale)}
        </span>
      )}
    </span>
  )
}

/** States that stop this connection from working, each with the way out. */
function ConnectionProblems({
  connection,
  provider,
  providerId,
}: {
  connection: ConnectionResponse
  provider: ProviderResponse
  providerId: number
}) {
  const { t } = useI18n()
  const authorizationRejected = authorizationRejectedMessage(
    connection,
    provider,
    t
  )
  if (!connection.is_active)
    return (
      <Callout
        tone="warning"
        title={t('gitConnectionDetail.problem.inactiveTitle')}
      >
        {t('gitConnectionDetail.problem.inactivePrefix')}{' '}
        <Link to={`/git-providers/${providerId}`} className="underline">
          {t('gitConnectionDetail.problem.providerConnectionsLink')}
        </Link>
        {t('gitConnectionDetail.problem.inactiveSuffix')}
      </Callout>
    )
  if (authorizationRejected)
    return (
      <Callout tone="error" title={authorizationRejected}>
        {providerSupportsReauthorization(provider) ? (
          <>
            {t('gitConnectionDetail.problem.reauthPrefix')}{' '}
            <Link to={`/git-providers/${providerId}`} className="underline">
              {t('gitConnectionDetail.problem.providerConnectionsLink')}
            </Link>
            {t('gitConnectionDetail.problem.reauthSuffix')}
          </>
        ) : (
          <>
            {t('gitConnectionDetail.problem.noReauthPrefix')}{' '}
            <Link to={GITLAB_OAUTH_SETUP_PATH} className="underline">
              {t('gitConnectionDetail.problem.addGitlabOauthLink')}
            </Link>{' '}
            {t('gitConnectionDetail.problem.noReauthSuffix')}
          </>
        )}
      </Callout>
    )
  if (connection.is_expired)
    return (
      <Callout
        tone="error"
        title={t('gitConnectionDetail.problem.expiredTitle')}
      >
        {t('gitConnectionDetail.problem.expiredPrefix')}{' '}
        <Link to={`/git-providers/${providerId}`} className="underline">
          {t('gitConnectionDetail.problem.providerConnectionsLink')}
        </Link>
        {t('gitConnectionDetail.problem.expiredSuffix')}
      </Callout>
    )
  if (connection.health_status === 'unhealthy')
    return (
      <Callout
        tone="error"
        title={t('gitConnectionDetail.problem.unhealthyTitle')}
      >
        {connection.health_message ??
          t('gitConnectionDetail.problem.unhealthyFallback')}
        {connection.consecutive_health_failures > 1 &&
          t('gitConnectionDetail.problem.consecutiveFailures', {
            count: connection.consecutive_health_failures,
          })}
      </Callout>
    )
  if (!connection.has_authenticated_credentials)
    return (
      <Callout
        tone="warning"
        title={t('gitConnectionDetail.problem.noCredentialsTitle')}
      >
        {t('gitConnectionDetail.problem.noCredentialsBody')}
      </Callout>
    )
  return null
}

function ProviderPanel({
  provider,
  connection,
}: {
  provider: ProviderResponse
  connection: ConnectionResponse
}) {
  const { t } = useI18n()
  const rows: Array<[string, string, React.ReactNode]> = [
    [
      'type',
      t('gitConnectionDetail.providerPanel.type'),
      <span key="type" className="inline-flex items-center gap-1.5">
        <ProviderLogo
          providerType={provider.provider_type}
          className="h-4 w-4 shrink-0"
        />
        {providerDisplayName(provider.provider_type, t)}
      </span>,
    ],
    [
      'authMethod',
      t('gitConnectionDetail.providerPanel.authMethod'),
      authMethodDisplayName(provider.auth_method, t),
    ],
    [
      'baseUrl',
      t('gitConnectionDetail.providerPanel.baseUrl'),
      provider.base_url ? (
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="truncate font-mono text-xs">
            {provider.base_url}
          </span>
          <CopyAction value={provider.base_url} />
        </span>
      ) : (
        t('gitConnectionDetail.providerPanel.default')
      ),
    ],
    [
      'status',
      t('gitConnectionDetail.providerPanel.status'),
      provider.is_active
        ? t('gitConnectionDetail.status.active')
        : t('gitConnectionDetail.status.inactive'),
    ],
    ...(connection.installation_id
      ? ([
          [
            'installationId',
            t('gitConnectionDetail.providerPanel.installationId'),
            <span key="installation-id" className="font-mono text-xs">
              {connection.installation_id}
            </span>,
          ],
        ] as Array<[string, string, React.ReactNode]>)
      : []),
    [
      'credentials',
      t('gitConnectionDetail.providerPanel.credentials'),
      connection.has_authenticated_credentials
        ? t('gitConnectionDetail.providerPanel.credentialsStored')
        : t('gitConnectionDetail.providerPanel.credentialsNone'),
    ],
    [
      'connectionId',
      t('gitConnectionDetail.providerPanel.connectionId'),
      <span key="connection-id" className="font-mono text-xs">
        {connection.id}
      </span>,
    ],
  ]
  return (
    <section
      aria-labelledby="provider-panel-heading"
      className="rounded-md border p-4"
    >
      <h2 id="provider-panel-heading" className="mb-3 text-sm font-semibold">
        {t('gitConnectionDetail.providerPanel.heading')}
      </h2>
      <dl className="space-y-2.5 text-sm">
        {rows.map(([key, label, value]) => (
          <div key={key} className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right">{value}</dd>
          </div>
        ))}
      </dl>
      <Button asChild variant="link" size="sm" className="mt-3 h-auto p-0">
        <Link to={`/git-providers/${provider.id}`}>
          {t('gitConnectionDetail.providerPanel.settingsLink')}
        </Link>
      </Button>
    </section>
  )
}

function RepositoryName({ repo }: { repo: RepositoryResponse }) {
  const { t } = useI18n()
  const href = getRepositoryUrl(repo)
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium">{repo.full_name}</span>
        {repo.private && (
          <Lock
            className="h-3 w-3 shrink-0 text-muted-foreground sm:hidden"
            aria-label={t('gitConnectionDetail.visibility.private')}
          />
        )}
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={t('gitConnectionDetail.repositories.openOnProvider', {
              repo: repo.full_name,
            })}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
      {repo.description && (
        <p className="truncate text-xs text-muted-foreground">
          {repo.description}
        </p>
      )}
    </div>
  )
}

function RepositoriesEmpty({
  filtered,
  connection,
  syncing,
  onSync,
  onClearFilters,
}: {
  filtered: boolean
  connection: ConnectionResponse
  syncing: boolean
  onSync: () => void
  onClearFilters: () => void
}) {
  const { t } = useI18n()
  if (filtered)
    return (
      <div className="rounded-md border border-dashed p-6 text-center text-sm">
        <p className="font-medium">
          {t('gitConnectionDetail.empty.filteredTitle')}
        </p>
        <Button
          variant="link"
          size="sm"
          className="mt-1 h-auto p-0"
          onClick={onClearFilters}
        >
          {t('gitConnectionDetail.empty.clearFilters')}
        </Button>
      </div>
    )
  return (
    <div className="rounded-md border border-dashed p-6 text-center text-sm">
      <p className="font-medium">
        {connection.syncing
          ? t('gitConnectionDetail.empty.syncingTitle')
          : connection.last_sync_error
            ? t('gitConnectionDetail.empty.lastSyncFailedTitle')
            : connection.last_synced_at
              ? t('gitConnectionDetail.empty.noneFoundTitle')
              : t('gitConnectionDetail.empty.notSyncedTitle')}
      </p>
      <p className="mx-auto mt-1 max-w-md text-muted-foreground">
        {connection.syncing
          ? t('gitConnectionDetail.empty.syncingDesc')
          : t('gitConnectionDetail.empty.idleDesc', {
              account: connection.account_name,
            })}
      </p>
      {!connection.syncing && (
        <Button size="sm" className="mt-3" onClick={onSync} disabled={syncing}>
          <RefreshCw
            className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`}
          />
          {t('gitConnectionDetail.action.syncRepositories')}
        </Button>
      )}
    </div>
  )
}
