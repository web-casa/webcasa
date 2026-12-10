// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  Button,
  Callout,
  DataTable,
  PageContainer,
  PageHeader,
  PageState,
  TimeRangeFilter,
  resolveTimeRange,
  useUrlState,
  type DataTableColumn,
} from '@temps-sdk/ds'
import type { AuditLogResponse } from '@/api/client'

import {
  listAuditLogsOptions,
  listAuditLogsQueryKey,
  listUsersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { AuditLogItemRow } from '@/components/audit/AuditLogItem'
import { RefreshButton } from '@/components/ui/refresh-button'
import { queryKeyPrefix } from '@/lib/refresh'
import {
  SearchableSelect,
  type SearchableSelectOption,
} from '@/components/ui/searchable-select'

import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useI18n } from '@/i18n'
import { useCanViewAuditLogs } from '@/hooks/useAuditAccess'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ALL_FILTER, buildOperationOptions } from './AuditLogs-shared'
import { useQuery } from '@tanstack/react-query'
import { ScrollText, X } from 'lucide-react'
import { useEffect, useMemo, useReducer } from 'react'
import { Navigate } from 'react-router'
import { useWindowQuery } from '@/hooks/useWindowQuery'

const ITEMS_PER_PAGE = 20

export function AuditLogs() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  useEffect(() => {
    setBreadcrumbs([{ label: 'Audit logs', kind: 'static' }])
  }, [setBreadcrumbs])
  usePageTitle(t('audit.title'))
  return (
    <PageContainer innerClassName="space-y-6">
      <PageHeader
        title={t('audit.title')}
        description={t('audit.description')}
      />
      <AuditLogView />
    </PageContainer>
  )
}

/** Shared audit table; a record view pins its resource scope across all filters. */
export function AuditLogView({
  resourceId: fixedResourceId,
  active = true,
}: {
  resourceId?: string
  active?: boolean
}) {
  const canViewAuditLogs = useCanViewAuditLogs()
  const { get, patch } = useUrlState<
    'range' | 'operation' | 'user' | 'page' | 'resource'
  >()
  const resourceId = fixedResourceId ?? get('resource') ?? undefined
  const defaultRange = fixedResourceId ? 'all' : '24h'
  const range = get('range') ?? defaultRange
  const operation = get('operation') ?? ALL_FILTER
  const userId = Number(get('user'))
  const selectedUserId =
    Number.isSafeInteger(userId) && userId > 0 ? String(userId) : ALL_FILTER
  const requestedPage = Number(get('page'))
  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= 1000000
      ? requestedPage
      : 1
  // Refresh moves a preset window ("Last 24 hours") to now.
  const [windowMoves, moveWindow] = useReducer((n: number) => n + 1, 0)
  const window = useMemo(() => {
    void windowMoves
    return resolveTimeRange(range)
  }, [range, windowMoves])

  const {
    data: users,
    isLoading: isLoadingUsers,
    isError: usersFailed,
    refetch: retryUsers,
  } = useQuery({
    ...listUsersOptions({
      query: { include_deleted: false },
    }),
    enabled: canViewAuditLogs && active,
  })

  const { data, isLoading, isError, refetch, isFetching } = useWindowQuery({
    ...listAuditLogsOptions({
      query: {
        resource_id: resourceId,
        limit: ITEMS_PER_PAGE,
        offset: (page - 1) * ITEMS_PER_PAGE,
        from: range === 'all' ? undefined : window.from,
        to: range === 'all' ? undefined : window.to,
        operation_type: operation !== ALL_FILTER ? operation : undefined,
        user_id:
          selectedUserId !== ALL_FILTER ? Number(selectedUserId) : undefined,
      },
    }),
    enabled: canViewAuditLogs && active,
  })

  const hasMore = data?.length === ITEMS_PER_PAGE
  const showEmptyState = !isLoading && !isError && data?.length === 0
  const hasFilters =
    range !== defaultRange ||
    operation !== ALL_FILTER ||
    selectedUserId !== ALL_FILTER

  const operationOptions = useMemo(() => buildOperationOptions(), [])

  const { t, tPlural } = useI18n()

  const userOptions = useMemo<SearchableSelectOption[]>(() => {
    const opts: SearchableSelectOption[] = [
      { value: ALL_FILTER, label: t('audit.allUsers') },
    ]
    for (const u of users ?? []) {
      opts.push({
        value: String(u.user.id),
        label: u.user.name,
        keywords: u.user.email ?? '',
      })
    }
    return opts
  }, [users, t])

  const resetFilters = () =>
    patch({ range: null, operation: null, user: null, page: null })
  const columns: DataTableColumn<AuditLogResponse>[] = [
    {
      key: 'expand',
      header: <span className="sr-only">{t('audit.col.expand')}</span>,
      className: 'w-8',
      render: () => null,
    },
    {
      key: 'type',
      header: t('audit.col.type'),
      className: 'w-28',
      render: () => null,
    },
    { key: 'operation', header: t('audit.col.operation'), render: () => null },
    {
      key: 'actor',
      header: t('audit.col.actor'),
      className: 'hidden md:table-cell',
      render: () => null,
    },
    {
      key: 'origin',
      header: t('audit.col.origin'),
      className: 'hidden lg:table-cell',
      render: () => null,
    },
    {
      key: 'when',
      header: t('audit.col.when'),
      className: 'text-right',
      render: () => null,
    },
    {
      key: 'details',
      header: <span className="sr-only">{t('audit.col.details')}</span>,
      className: 'w-8',
      render: () => null,
    },
  ]

  // Direct navigation guard: only the administration roles may read audit
  // logs, so redirect anyone else away instead of surfacing 403s.
  if (!canViewAuditLogs) {
    return <Navigate to="/projects" replace />
  }

  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t('audit.filtersAria')}
      >
        <SearchableSelect
          label={t('audit.filter.opType')}
          value={operation}
          onValueChange={(operation) => patch({ operation, page: null })}
          options={operationOptions.map((opt) =>
            opt.value === ALL_FILTER
              ? { ...opt, label: t('audit.filter.allTypes') }
              : opt
          )}
          title={t('audit.filter.opTitle')}
          placeholder={t('audit.filter.opPlaceholder')}
          searchPlaceholder={t('audit.filter.opSearch')}
          emptyText={t('audit.filter.opEmpty')}
          className="w-full sm:w-56"
        />
        <SearchableSelect
          label={t('audit.filter.user')}
          value={selectedUserId}
          onValueChange={(user) => patch({ user, page: null })}
          options={userOptions}
          title={t('audit.filter.userTitle')}
          placeholder={t('audit.filter.userPlaceholder')}
          searchPlaceholder={t('audit.filter.userSearch')}
          emptyText={t('audit.filter.userEmpty')}
          disabled={isLoadingUsers || usersFailed}
          className="w-full sm:w-56"
        />
        {range === 'all' ? (
          <Button
            variant="outline"
            onClick={() => patch({ range: '24h', page: null })}
          >
            {t('audit.chooseTimeRange')}
          </Button>
        ) : (
          <TimeRangeFilter
            value={range}
            onChange={(range) => patch({ range, page: null })}
            maxRangeDays={3650}
          />
        )}
        <Button
          variant={range === 'all' ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={range === 'all'}
          onClick={() => patch({ range: 'all', page: null })}
        >
          {t('audit.allTime')}
        </Button>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <X className="size-4" /> {t('audit.resetFilters')}
          </Button>
        )}
        <RefreshButton
          className="ml-auto"
          queryKeys={[queryKeyPrefix(listAuditLogsQueryKey)]}
          onRefresh={moveWindow}
        />
      </div>
      {resourceId && !fixedResourceId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">
            {t('audit.resourceLabel', { id: resourceId })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => patch({ resource: null, page: null })}
          >
            {t('audit.showAllResources')}
          </Button>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {t('audit.timezoneHint', { count: ITEMS_PER_PAGE })}
      </p>
      {usersFailed && (
        <Callout tone="warning" title={t('audit.usersFailed.title')}>
          {t('audit.usersFailed.body')}{' '}
          <Button variant="link" size="sm" onClick={() => void retryUsers()}>
            {t('audit.usersFailed.retry')}
          </Button>
        </Callout>
      )}
      {isError && data !== undefined && (
        <Callout tone="error" title={t('audit.refreshFailed.title')}>
          {t('audit.refreshFailed.body')}{' '}
          <Button variant="link" size="sm" onClick={() => void refetch()}>
            {t('common.retry')}
          </Button>
        </Callout>
      )}
      {isError && data === undefined ? (
        <PageState
          variant="failed"
          size="compact"
          icon={ScrollText}
          title={t('audit.loadFailed.title')}
          description={t('audit.loadFailed.description')}
          action={
            <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
          }
        />
      ) : showEmptyState ? (
        <PageState
          variant="empty"
          size="compact"
          icon={ScrollText}
          title={t('audit.emptyTitle')}
          description={
            page > 1 ? t('audit.emptyNoMore') : t('audit.emptyWider')
          }
          action={
            <Button
              variant="outline"
              onClick={
                page > 1 ? () => patch({ page: page - 1 }) : resetFilters
              }
            >
              {page > 1 ? t('audit.prevPage') : t('audit.resetFilters')}
            </Button>
          }
        />
      ) : (
        <DataTable
          aria-label={t('audit.title')}
          columns={columns}
          rows={data ?? []}
          rowKey={(log) => log.id}
          isLoading={isLoading}
          renderRow={(log) => (
            <AuditLogItemRow
              id={log.id}
              operation_type={log.operation_type}
              audit_date={log.audit_date}
              user={log.user ?? undefined}
              ip_address={log.ip_address ?? undefined}
              data={log.data as Record<string, unknown> | undefined}
            />
          )}
        />
      )}
      {data !== undefined && !showEmptyState && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {tPlural(
              data.length,
              'audit.pageSummary.one',
              'audit.pageSummary.other',
              { page }
            )}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => patch({ page: Math.max(1, page - 1) })}
              disabled={page === 1 || isFetching}
            >
              {t('audit.previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => patch({ page: page + 1 })}
              disabled={!hasMore || isFetching || isError}
            >
              {t('audit.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
