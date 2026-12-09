// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse, ProxyLogResponse } from '@/api/client'
import {
  getEnvironmentsOptions,
  getProxyLogsOptions,
  getProxyLogsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { AiAgentLogo } from '@/components/ui/ai-agent-logo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeRangeFilter } from '@/components/ui/time-range-filter'
import { RefreshButton } from '@/components/ui/refresh-button'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { httpStatusClass } from '@/lib/http-status-class'
import { resolveTimeRange } from '@/lib/time-range-filter'
import {
  Callout,
  DataTable,
  PageHeader,
  PageState,
  RecordLink,
  Status,
  fmtDuration,
  fmtNumber,
  useUrlState,
  type DataTableColumn,
  type StatusTone,
} from '@temps-sdk/ds'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileSearch,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import {
  DEFAULT_REQUEST_LOG_COLUMNS,
  REQUEST_LOG_COLUMNS,
  REQUEST_LOG_COLUMNS_STORAGE_KEY,
  type RequestLogColumn,
} from './request-log-columns'
import { TableColumnPicker } from '@/components/table/TableColumnPicker'
import { useTableColumns } from '@/components/table/useTableColumns'
import {
  captureListReturnState,
  useListScrollRestoration,
  type ListReturnState,
} from '@/components/table/list-navigation'
import { useWindowQuery } from '@/hooks/useWindowQuery'
import { useI18n, type TranslationKey } from '@/i18n'

const REQUEST_LOG_COLUMN_LABEL_KEYS: Record<RequestLogColumn, TranslationKey> =
  {
    path: 'requestLogs.col.path',
    timestamp: 'requestLogs.col.timestamp',
    method: 'requestLogs.col.method',
    status_code: 'requestLogs.col.status_code',
    routing_status: 'requestLogs.col.routing_status',
    response_time_ms: 'requestLogs.col.response_time_ms',
    host: 'requestLogs.col.host',
    client_ip: 'requestLogs.col.client_ip',
    user_agent: 'requestLogs.col.user_agent',
    environment_id: 'requestLogs.col.environment_id',
    request_source: 'requestLogs.col.request_source',
    cache_status: 'requestLogs.col.cache_status',
  }

interface ProxyLogsListProps {
  project: ProjectResponse
  listState?: ListReturnState | null
  onRememberList?: (state: ListReturnState) => void
  showEnvironmentFilter?: boolean
}

type SortField = 'timestamp' | 'status_code' | 'response_time_ms'

const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'HEAD',
  'OPTIONS',
]

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
}

function statusTone(code: number): StatusTone {
  const status = httpStatusClass(code)
  return status === '2xx'
    ? 'ok'
    : status === '4xx'
      ? 'warn'
      : status === '5xx'
        ? 'error'
        : 'idle'
}

export default function ProxyLogsList({
  project,
  listState,
  onRememberList,
  showEnvironmentFilter = true,
}: ProxyLogsListProps) {
  const { t } = useI18n()
  const { state, patch } = useUrlState()
  const location = useLocation()
  const url = location.pathname + location.search
  const container = useRef<HTMLDivElement>(null)
  // Reuse the exact query window on return. Resolving "24h" again would change
  // the query key, discard the cached rows and clamp the pane's scroll to zero.
  const [saved] = useState(() => {
    const candidate = listState
    return candidate?.url === url ? candidate : null
  })
  const [initialNow] = useState(Date.now)
  const [refreshedAt, setRefreshedAt] = useState<number | null>(null)
  const page = positiveInteger(state.page, 1)
  const requestedLimit = positiveInteger(state.limit, 25)
  const limit = [10, 25, 50, 100].includes(requestedLimit) ? requestedLimit : 25
  const sortBy: SortField =
    state.sort_by === 'status_code' || state.sort_by === 'response_time_ms'
      ? state.sort_by
      : 'timestamp'
  const sortOrder = state.sort_order === 'asc' ? 'asc' : 'desc'
  const method = HTTP_METHODS.includes(state.method ?? '')
    ? state.method!
    : 'all'
  const statusCode = /^[1-5]\d{2}$/.test(state.status_code ?? '')
    ? state.status_code!
    : 'all'
  const environment = positiveInteger(state.environment, 0)
    ? state.environment!
    : 'all'
  const showBots =
    state.show_bots === 'no' || state.show_bots === 'yes'
      ? state.show_bots
      : 'all'
  const aiAgent = state.ai_agent ?? ''
  const aiProvider = state.ai_provider ?? ''
  const isAiAgent = state.is_ai_agent === 'true'
  const pathFilter = state.path ?? ''
  const hasAiContext = !!aiAgent || !!aiProvider || isAiAgent
  const timeRange =
    state.time_range || (hasAiContext || pathFilter ? '7d' : '24h')
  const activeFilterCount = [
    method !== 'all',
    statusCode !== 'all',
    environment !== 'all',
    showBots !== 'all',
  ].filter(Boolean).length
  const hasFilters =
    activeFilterCount > 0 || timeRange !== '24h' || hasAiContext || !!pathFilter
  const showFilters =
    state.filters === 'open' ||
    (state.filters !== 'closed' && activeFilterCount > 0)
  const localizedColumnOptions = useMemo(
    () =>
      REQUEST_LOG_COLUMNS.map((col) => ({
        ...col,
        label: t(REQUEST_LOG_COLUMN_LABEL_KEYS[col.key]),
      })),
    [t]
  )
  const { visibleKeys, changeColumns, resetColumns } = useTableColumns({
    options: localizedColumnOptions,
    defaults: DEFAULT_REQUEST_LOG_COLUMNS,
    storageKey: REQUEST_LOG_COLUMNS_STORAGE_KEY,
  })

  const dateRange = useMemo(() => {
    if (refreshedAt === null && saved?.timeRange === timeRange) {
      return saved.dateRange
    }
    const range = resolveTimeRange(timeRange, refreshedAt ?? initialNow)
    return { from: range.from, to: range.to }
  }, [timeRange, refreshedAt, initialNow, saved])

  const { data: environmentsData, isLoading: environmentsLoading } = useQuery(
    getEnvironmentsOptions({ path: { project_id: project.id } })
  )
  const query = useWindowQuery({
    ...getProxyLogsOptions({
      query: {
        page,
        page_size: limit,
        project_id: project.id,
        status_code: statusCode !== 'all' ? Number(statusCode) : undefined,
        method: method !== 'all' ? method : undefined,
        start_date: dateRange.from,
        end_date: dateRange.to,
        environment_id: environment !== 'all' ? Number(environment) : undefined,
        is_bot: hasAiContext
          ? undefined
          : showBots === 'no'
            ? false
            : showBots === 'yes'
              ? true
              : undefined,
        is_ai_agent: isAiAgent ? true : undefined,
        ai_agent: aiAgent || undefined,
        ai_provider: aiProvider || undefined,
        path: pathFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      },
    }),
  })
  const { data: logs, isLoading, error } = query
  const totalPages = Math.max(1, Math.ceil((logs?.total ?? 0) / limit))

  useEffect(() => {
    if (query.isSuccess && page > totalPages)
      patch({ page: totalPages === 1 ? undefined : totalPages })
  }, [query.isSuccess, page, totalPages, patch])

  useListScrollRestoration(container, saved, !!logs, url)
  const rememberList = () =>
    onRememberList?.(
      captureListReturnState(container.current, { url, timeRange, dateRange })
    )
  const changeFilter = (key: string, value: string) =>
    patch({ [key]: value === 'all' ? undefined : value, page: undefined })
  const handleMethodChange = (value: string) => changeFilter('method', value)
  const handleStatusCodeChange = (value: string) =>
    changeFilter('status_code', value)
  const handleEnvironmentChange = (value: string) =>
    changeFilter('environment', value)
  const handleShowBotsChange = (value: string) =>
    changeFilter('show_bots', value)
  const handleTimeRangeChange = (value: string) =>
    patch({ time_range: value, page: undefined })
  const setPage = (value: number) =>
    patch({ page: value > 1 ? value : undefined })
  const setAiAgent = (value: string) => patch({ ai_agent: value })
  const setAiProvider = (value: string) => patch({ ai_provider: value })
  const setIsAiAgent = (value: boolean) =>
    patch({ is_ai_agent: value ? true : undefined })
  const setPathFilter = (value: string) => patch({ path: value })
  const clearFilters = () =>
    patch({
      time_range: '24h',
      method: undefined,
      status_code: undefined,
      environment: undefined,
      show_bots: undefined,
      ai_agent: undefined,
      ai_provider: undefined,
      is_ai_agent: undefined,
      path: undefined,
      page: undefined,
    })
  const handleSort = (field: SortField) =>
    patch({
      sort_by: field,
      sort_order: sortBy === field && sortOrder === 'desc' ? 'asc' : 'desc',
      page: undefined,
    })

  const renderValue = (key: RequestLogColumn, log: ProxyLogResponse) => {
    switch (key) {
      case 'path': {
        const detailParams = new URLSearchParams({ ts: log.timestamp })
        return (
          <RecordLink
            to={`/projects/${project.slug}/request-logs/${encodeURIComponent(log.request_id)}?${detailParams}`}
            state={{ listReturnTo: url }}
            onClick={rememberList}
            aria-label={t('requestLogs.viewDetailsAria', {
              method: log.method,
              path: log.path,
            })}
            title={`${log.host}${log.path}${log.query_string ? `?${log.query_string}` : ''}`}
            className="font-mono"
          >
            <span className="block max-w-80 truncate">{log.path}</span>
          </RecordLink>
        )
      }
      case 'timestamp':
        return (
          <time dateTime={log.timestamp} title={log.timestamp}>
            {format(new Date(log.timestamp), 'MMM dd, HH:mm:ss')}
          </time>
        )
      case 'method':
        return <Badge variant="outline">{log.method}</Badge>
      case 'status_code':
        return (
          <Status
            tone={statusTone(log.status_code)}
            label={String(log.status_code)}
          />
        )
      case 'routing_status':
        return <Badge variant="secondary">{log.routing_status}</Badge>
      case 'response_time_ms':
        return log.response_time_ms == null
          ? '—'
          : fmtDuration(log.response_time_ms)
      case 'user_agent':
        return log.bot_name ? (
          <span className="inline-flex items-center gap-1.5">
            <AiAgentLogo agent={log.bot_name} size={14} />
            {log.bot_name}
          </span>
        ) : (
          <span
            className="block max-w-64 truncate"
            title={log.user_agent ?? undefined}
          >
            {log.user_agent || '—'}
          </span>
        )
      case 'environment_id':
        return (
          environmentsData?.find((env) => env.id === log.environment_id)
            ?.name ??
          (log.environment_id == null ? '—' : String(log.environment_id))
        )
      default:
        return (
          <span
            className={`block max-w-64 truncate ${key === 'host' || key === 'client_ip' ? 'font-mono' : ''}`}
            title={log[key] ?? undefined}
          >
            {log[key] || '—'}
          </span>
        )
    }
  }

  const columns: DataTableColumn<ProxyLogResponse>[] = localizedColumnOptions
    .filter((column) => visibleKeys.includes(column.key))
    .map(({ key, label }) => {
      const sortable =
        key === 'timestamp' ||
        key === 'status_code' ||
        key === 'response_time_ms'
      const active = sortBy === key
      const Icon = active
        ? sortOrder === 'asc'
          ? ArrowUp
          : ArrowDown
        : ArrowUpDown
      return {
        key,
        header: sortable ? (
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('requestLogs.sortByAria', {
              label,
              direction:
                active && sortOrder === 'desc'
                  ? t('requestLogs.sortAsc')
                  : t('requestLogs.sortDesc'),
            })}
            onClick={() => handleSort(key)}
          >
            {label}
            <Icon className="size-3.5" aria-hidden="true" />
          </button>
        ) : (
          label
        ),
        ariaSort:
          sortable && active
            ? sortOrder === 'asc'
              ? 'ascending'
              : 'descending'
            : undefined,
        className: `whitespace-nowrap ${key === 'response_time_ms' ? 'text-right tabular-nums' : ''} ${key === 'timestamp' ? 'tabular-nums text-muted-foreground' : ''}`,
        render: (log) => renderValue(key, log),
      }
    })

  return (
    <div ref={container} className="w-full min-w-0 space-y-6">
      <PageHeader
        headingLevel="h2"
        title={t('requestLogs.title')}
        description={
          logs
            ? t('requestLogs.countSummary', { count: fmtNumber(logs.total) })
            : t('requestLogs.defaultDescription')
        }
        actions={
          <RefreshButton
            queryKeys={[
              getProxyLogsQueryKey({ query: { project_id: project.id } }),
            ]}
            // A preset window ("Last 24 hours") is resolved again from now; a
            // custom one keeps its dates and is simply refetched.
            onRefresh={() => setRefreshedAt(Date.now())}
          />
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <fieldset
          aria-label={t('requestLogs.timeRangeAria')}
          className="min-w-0"
        >
          <TimeRangeFilter value={timeRange} onChange={handleTimeRangeChange} />
        </fieldset>
        <Button
          type="button"
          variant={showFilters ? 'secondary' : 'outline'}
          size="sm"
          aria-expanded={showFilters}
          aria-controls="request-log-filters"
          onClick={() => patch({ filters: showFilters ? 'closed' : 'open' })}
        >
          <SlidersHorizontal className="mr-2 size-4" aria-hidden="true" />
          {t('requestLogs.filtersButton')}
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-2 tabular-nums">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
        <div className="ml-auto">
          <TableColumnPicker
            options={localizedColumnOptions}
            visibleKeys={visibleKeys}
            onChange={changeColumns}
            onReset={resetColumns}
          />
        </div>
      </div>
      {/* Collapsible advanced filters — hidden by default */}
      {showFilters && (
        <div
          id="request-log-filters"
          className="rounded-lg border bg-muted/30 p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-end gap-2 sm:gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-method"
                className="text-xs font-medium text-muted-foreground"
              >
                {t('requestLogs.filterMethodLabel')}
              </label>
              <Select value={method} onValueChange={handleMethodChange}>
                <SelectTrigger
                  id="filter-method"
                  className="w-full sm:w-[140px]"
                >
                  <SelectValue
                    placeholder={t('requestLogs.filterMethodPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t('requestLogs.allMethods')}
                  </SelectItem>
                  <SelectItem value="GET">GET</SelectItem>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                  <SelectItem value="PATCH">PATCH</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-status"
                className="text-xs font-medium text-muted-foreground"
              >
                {t('requestLogs.filterStatusLabel')}
              </label>
              <Select value={statusCode} onValueChange={handleStatusCodeChange}>
                <SelectTrigger
                  id="filter-status"
                  className="w-full sm:w-[180px]"
                >
                  <SelectValue
                    placeholder={t('requestLogs.filterStatusPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t('requestLogs.allStatusCodes')}
                  </SelectItem>
                  <SelectGroup>
                    <SelectLabel>{t('requestLogs.statusGroup2xx')}</SelectLabel>
                    <SelectItem value="200">200 OK</SelectItem>
                    <SelectItem value="201">201 Created</SelectItem>
                    <SelectItem value="202">202 Accepted</SelectItem>
                    <SelectItem value="204">204 No Content</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>{t('requestLogs.statusGroup3xx')}</SelectLabel>
                    <SelectItem value="301">301 Moved Permanently</SelectItem>
                    <SelectItem value="302">302 Found</SelectItem>
                    <SelectItem value="304">304 Not Modified</SelectItem>
                    <SelectItem value="307">307 Temporary Redirect</SelectItem>
                    <SelectItem value="308">308 Permanent Redirect</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>{t('requestLogs.statusGroup4xx')}</SelectLabel>
                    <SelectItem value="400">400 Bad Request</SelectItem>
                    <SelectItem value="401">401 Unauthorized</SelectItem>
                    <SelectItem value="403">403 Forbidden</SelectItem>
                    <SelectItem value="404">404 Not Found</SelectItem>
                    <SelectItem value="405">405 Method Not Allowed</SelectItem>
                    <SelectItem value="409">409 Conflict</SelectItem>
                    <SelectItem value="422">
                      422 Unprocessable Entity
                    </SelectItem>
                    <SelectItem value="429">429 Too Many Requests</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>{t('requestLogs.statusGroup5xx')}</SelectLabel>
                    <SelectItem value="500">
                      500 Internal Server Error
                    </SelectItem>
                    <SelectItem value="502">502 Bad Gateway</SelectItem>
                    <SelectItem value="503">503 Service Unavailable</SelectItem>
                    <SelectItem value="504">504 Gateway Timeout</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {showEnvironmentFilter && (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="filter-environment"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t('requestLogs.filterEnvironmentLabel')}
                </label>
                {environmentsLoading ? (
                  <Skeleton className="h-9 w-full sm:w-[180px]" />
                ) : (
                  <Select
                    value={environment}
                    onValueChange={handleEnvironmentChange}
                  >
                    <SelectTrigger
                      id="filter-environment"
                      className="w-full sm:w-[180px]"
                    >
                      <SelectValue
                        placeholder={t(
                          'requestLogs.filterEnvironmentPlaceholder'
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t('requestLogs.allEnvironments')}
                      </SelectItem>
                      {environmentsData?.map((env) => (
                        <SelectItem key={env.id} value={env.id.toString()}>
                          {env.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-bots"
                className="text-xs font-medium text-muted-foreground"
              >
                {t('requestLogs.filterBotsLabel')}
              </label>
              <Select value={showBots} onValueChange={handleShowBotsChange}>
                <SelectTrigger id="filter-bots" className="w-full sm:w-[150px]">
                  <SelectValue
                    placeholder={t('requestLogs.filterBotsPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="no">
                    {t('requestLogs.botsHide')}
                  </SelectItem>
                  <SelectItem value="all">
                    {t('requestLogs.botsAll')}
                  </SelectItem>
                  <SelectItem value="yes">
                    {t('requestLogs.botsOnly')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {activeFilterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="text-muted-foreground"
              >
                <X className="mr-1.5 size-4" />
                {t('requestLogs.clearFilters')}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Context chips — show the AI agent / provider / page the table was
          drilled into, each removable. Without these the filter applies
          silently and the user can't tell why the list is scoped. */}
      {(hasAiContext || pathFilter) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t('requestLogs.filteredTo')}
          </span>
          {aiAgent && (
            <ContextChip
              icon={<AiAgentLogo agent={aiAgent} size={14} />}
              label={aiAgent}
              onRemove={() => {
                setAiAgent('')
                setIsAiAgent(false)
                setPage(1)
              }}
            />
          )}
          {aiProvider && (
            <ContextChip
              icon={<AiAgentLogo provider={aiProvider} size={14} />}
              label={aiProvider}
              onRemove={() => {
                setAiProvider('')
                setIsAiAgent(false)
                setPage(1)
              }}
            />
          )}
          {!aiAgent && !aiProvider && isAiAgent && (
            <ContextChip
              label={t('requestLogs.allAiAgents')}
              onRemove={() => {
                setIsAiAgent(false)
                setPage(1)
              }}
            />
          )}
          {pathFilter && (
            <ContextChip
              label={pathFilter}
              mono
              onRemove={() => {
                setPathFilter('')
                setPage(1)
              }}
            />
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-muted-foreground"
            onClick={() => {
              setAiAgent('')
              setAiProvider('')
              setIsAiAgent(false)
              setPathFilter('')
              setPage(1)
            }}
          >
            {t('requestLogs.clearAll')}
          </Button>
        </div>
      )}

      {error && logs && (
        <Callout tone="error" title={t('requestLogs.refreshErrorTitle')}>
          <div className="flex flex-wrap items-center gap-3">
            <span>{t('requestLogs.refreshErrorDescription')}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              {t('common.retry')}
            </Button>
          </div>
        </Callout>
      )}
      {error && !logs ? (
        <div className="rounded-lg border bg-card text-card-foreground">
          <PageState
            size="compact"
            variant="failed"
            icon={AlertCircle}
            title={t('requestLogs.loadErrorTitle')}
            description={t('requestLogs.loadErrorDescription')}
            action={
              <Button onClick={() => void query.refetch()}>
                {t('common.retry')}
              </Button>
            }
          />
        </div>
      ) : !isLoading && logs?.logs.length === 0 ? (
        <div className="rounded-lg border bg-card text-card-foreground">
          <PageState
            size="compact"
            variant="empty"
            icon={FileSearch}
            title={
              hasFilters
                ? t('requestLogs.emptyFilteredTitle')
                : t('requestLogs.emptyTitle')
            }
            description={
              hasFilters
                ? t('requestLogs.emptyFilteredDescription')
                : t('requestLogs.emptyDescription')
            }
            action={
              hasFilters ? (
                <Button variant="outline" onClick={clearFilters}>
                  {t('requestLogs.clearFilters')}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <DataTable
          aria-label={t('requestLogs.tableAria')}
          columns={columns}
          rows={logs?.logs ?? []}
          rowKey={(log) => log.request_id}
          isLoading={isLoading}
        />
      )}
      {logs && (
        <ResponsivePagination
          page={page}
          pageSize={limit}
          total={logs.total}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={(value) =>
            patch({
              limit: value === 25 ? undefined : value,
              page: undefined,
            })
          }
          pageSizeOptions={[10, 25, 50, 100]}
          ariaLabel={t('requestLogs.paginationAria')}
          pageSizeAriaLabel={t('requestLogs.pageSizeAria')}
        />
      )}
    </div>
  )
}

interface ContextChipProps {
  label: string
  icon?: React.ReactNode
  mono?: boolean
  onRemove: () => void
}

function ContextChip({ label, icon, mono, onRemove }: ContextChipProps) {
  const { t } = useI18n()
  return (
    <span className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border bg-muted/40 py-1 pr-1 pl-2 text-xs">
      {icon}
      <span className={`truncate ${mono ? 'font-mono' : 'font-medium'}`}>
        {label}
      </span>
      <button
        type="button"
        aria-label={t('requestLogs.removeFilterAria', { label })}
        onClick={onRemove}
        className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </span>
  )
}
