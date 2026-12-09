// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  approveShieldProposalMutation,
  getShieldSettingsOptions,
  listShieldProposalsOptions,
  listShieldProposalsQueryKey,
  rejectShieldProposalMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ShieldProposalResponse,
  ShieldProposalStatus,
} from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { ReadFailure } from '@/components/ui/read-failure'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn } from '@/i18n'
import { shieldVerdictBadge } from '@/lib/shield'
import { cn } from '@/lib/utils'
import {
  Callout,
  DataTable,
  PageHeader,
  useUrlSearchText,
  useUrlState,
  type DataTableColumn,
} from '@temps-sdk/ds'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Check, Inbox, Search, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

type UrlKey = 'q' | 'status' | 'page' | 'per_page'

type StatusFilter = ShieldProposalStatus | 'all'

const STATUS_VALUES: readonly StatusFilter[] = [
  'pending',
  'approved',
  'rejected',
  'all',
]

function statusFilterLabel(status: StatusFilter, t: TranslateFn): string {
  switch (status) {
    case 'pending':
      return t('settingsShield.proposals.filter.pending')
    case 'approved':
      return t('settingsShield.proposals.filter.approved')
    case 'rejected':
      return t('settingsShield.proposals.filter.rejected')
    case 'all':
      return t('settingsShield.proposals.filter.all')
  }
}

function proposalStatusLabel(
  status: ShieldProposalStatus,
  t: TranslateFn
): string {
  switch (status) {
    case 'pending':
      return t('settingsShield.proposals.status.pending')
    case 'approved':
      return t('settingsShield.proposals.status.approved')
    case 'rejected':
      return t('settingsShield.proposals.status.rejected')
  }
}

function proposalVerdictLabel(verdict: string, t: TranslateFn): string {
  switch (verdict) {
    case 'block':
      return t('settingsShield.proposals.verdict.block')
    case 'challenge':
      return t('settingsShield.proposals.verdict.challenge')
    case 'allow':
      return t('settingsShield.proposals.verdict.allow')
    default:
      return verdict
  }
}

function emptyCopy(status: StatusFilter, t: TranslateFn): string {
  switch (status) {
    case 'pending':
      return t('settingsShield.proposals.empty.pending')
    case 'approved':
      return t('settingsShield.proposals.empty.approved')
    case 'rejected':
      return t('settingsShield.proposals.empty.rejected')
    case 'all':
      return t('settingsShield.proposals.empty.all')
  }
}

const STATUS_BADGE = {
  pending: 'warning-subtle',
  approved: 'success-subtle',
  rejected: 'neutral-subtle',
} as const

const PAGE_SIZES = [10, 25, 50, 100] as const
const DEFAULT_PAGE_SIZE = 25

/** Where the learning switch lives. */
const SHIELD_SETTINGS = '/settings/security#shield'

function positive(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * Fleet learning's proposals (ADR 066 D9): addresses and fingerprints
 * learning would challenge or block on every service. None applies until an
 * instance admin approves it; a decision can be changed until it expires.
 * Route: /settings/shield-proposals.
 */
export function ShieldProposalsPage() {
  const { t, tPlural, formatNumber, formatRelativeTime } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const queryClient = useQueryClient()
  const url = useUrlState<UrlKey>()
  const [searchText, setSearchText, search] = useUrlSearchText('q', {
    resetKeys: ['page'],
    urlState: url,
  })
  const status: StatusFilter =
    STATUS_VALUES.find((value) => value === url.state.status) ?? 'pending'
  const requestedSize = positive(url.state.per_page, DEFAULT_PAGE_SIZE)
  const pageSize = (PAGE_SIZES as readonly number[]).includes(requestedSize)
    ? requestedSize
    : DEFAULT_PAGE_SIZE
  const page = positive(url.state.page, 1)
  const q = search.trim()

  usePageTitle(t('settingsShield.proposals.pageTitle'))
  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsShield.proposals.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  const settings = useQuery({ ...getShieldSettingsOptions() })
  const learning = settings.data?.share_observations ?? true
  const proposals = useQuery({
    ...listShieldProposalsOptions({
      query: {
        ...(status === 'all' ? {} : { status }),
        ...(q === '' ? {} : { q }),
        page,
        page_size: pageSize,
      },
    }),
    // The rows stay while the next page loads, so the table does not jump.
    placeholderData: keepPreviousData,
  })
  const total = proposals.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  // Deciding the last row of the last page, or a stale `?page=`, points
  // past the end: go to the new last page.
  const pastEnd =
    proposals.data !== undefined &&
    !proposals.isPlaceholderData &&
    page > totalPages
  useEffect(() => {
    if (pastEnd) url.patch({ page: totalPages === 1 ? undefined : totalPages })
  }, [pastEnd, totalPages, url])

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: listShieldProposalsQueryKey() })
  const approve = useMutation({
    ...approveShieldProposalMutation(),
    meta: { errorTitle: t('settingsShield.proposals.approveErrorTitle') },
    onSuccess: (saved) => {
      toast.success(
        saved.verdict === 'block'
          ? t('settingsShield.proposals.approveToastBlocked', {
              subject: saved.subject,
            })
          : t('settingsShield.proposals.approveToastChallenged', {
              subject: saved.subject,
            })
      )
      void invalidate()
    },
  })
  const reject = useMutation({
    ...rejectShieldProposalMutation(),
    meta: { errorTitle: t('settingsShield.proposals.rejectErrorTitle') },
    onSuccess: (saved) => {
      toast.success(
        t('settingsShield.proposals.rejectToast', { subject: saved.subject })
      )
      void invalidate()
    },
  })
  const busy = (proposal: ShieldProposalResponse) =>
    (approve.isPending &&
      approve.variables?.path.proposal_id === proposal.id) ||
    (reject.isPending && reject.variables?.path.proposal_id === proposal.id)

  const columns: DataTableColumn<ShieldProposalResponse>[] = [
    {
      key: 'subject',
      header: t('settingsShield.proposals.col.subject'),
      className: 'max-w-xs',
      render: (proposal) => (
        <>
          <span
            className={cn(
              'font-mono text-xs',
              proposal.kind === 'ja4' ? 'break-all' : 'whitespace-nowrap'
            )}
          >
            {proposal.subject}
          </span>
          <span className="block text-xs text-muted-foreground">
            {proposal.kind === 'ja4'
              ? t('settingsShield.proposals.kind.ja4')
              : t('settingsShield.proposals.kind.ip')}
          </span>
        </>
      ),
    },
    {
      key: 'verdict',
      header: t('settingsShield.proposals.col.proposes'),
      render: (proposal) => (
        <Badge variant={shieldVerdictBadge(proposal.verdict)}>
          {proposalVerdictLabel(proposal.verdict, t)}
        </Badge>
      ),
    },
    {
      key: 'why',
      header: t('settingsShield.proposals.col.why'),
      className: 'max-w-sm text-muted-foreground',
      render: (proposal) => (
        <>
          {proposal.reason}
          <span className="block text-xs">
            {tPlural(
              proposal.hits,
              'settingsShield.proposals.events.one',
              'settingsShield.proposals.events.other',
              { count: formatNumber(proposal.hits) }
            )}
          </span>
        </>
      ),
    },
    {
      key: 'last_seen',
      header: t('settingsShield.proposals.col.lastSeen'),
      className: 'whitespace-nowrap text-muted-foreground',
      ariaSort: 'descending',
      render: (proposal) => formatRelativeTime(proposal.last_seen),
    },
    {
      key: 'expires_at',
      header: t('settingsShield.proposals.col.expires'),
      className: 'whitespace-nowrap text-muted-foreground',
      render: (proposal) => formatRelativeTime(proposal.expires_at),
    },
    {
      key: 'decision',
      header: t('settingsShield.proposals.col.decision'),
      className: 'text-right',
      render: (proposal) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {proposal.status !== 'pending' && (
            <Badge variant={STATUS_BADGE[proposal.status]}>
              {proposalStatusLabel(proposal.status, t)}
            </Badge>
          )}
          {proposal.status !== 'approved' && (
            <Button
              type="button"
              size="sm"
              disabled={busy(proposal)}
              aria-label={t('settingsShield.proposals.approveAria', {
                subject: proposal.subject,
              })}
              onClick={() =>
                approve.mutate({ path: { proposal_id: proposal.id } })
              }
            >
              <Check className="h-4 w-4" />
              <span className="ml-1 max-sm:sr-only">
                {t('settingsShield.proposals.approve')}
              </span>
            </Button>
          )}
          {proposal.status !== 'rejected' && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy(proposal)}
              aria-label={t('settingsShield.proposals.rejectAria', {
                subject: proposal.subject,
              })}
              onClick={() =>
                reject.mutate({ path: { proposal_id: proposal.id } })
              }
            >
              <X className="h-4 w-4" />
              <span className="ml-1 max-sm:sr-only">
                {t('settingsShield.proposals.reject')}
              </span>
            </Button>
          )}
        </div>
      ),
    },
  ]

  const isFiltered = q !== ''

  const isLoading = proposals.data === undefined && !proposals.error
  const rows = proposals.data?.items ?? []

  // The settings layout is the page container, so this renders the header,
  // toolbar and table inside it rather than a second shell (`Ledger`).
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settingsShield.proposals.pageTitle')}
        description={t('settingsShield.proposals.description')}
      />
      <div className="space-y-4">
        {!learning && (
          <Callout
            tone="warning"
            title={t('settingsShield.proposals.learningOffTitle')}
          >
            {t('settingsShield.proposals.learningOffPrefix')}
            <Link to={SHIELD_SETTINGS} className="underline">
              {t('settingsShield.platform.learnLabel')}
            </Link>
            {t('settingsShield.proposals.learningOffSuffix')}
          </Callout>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={t('settingsShield.proposals.searchPlaceholder')}
              aria-label={t('settingsShield.proposals.searchAria')}
              className="pl-8"
              maxLength={64}
            />
          </div>
          <Select
            value={status}
            onValueChange={(value) =>
              url.patch({
                status: value === 'pending' ? undefined : value,
                page: undefined,
              })
            }
          >
            <SelectTrigger
              className="w-full sm:w-40"
              aria-label={t('settingsShield.proposals.filterAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {statusFilterLabel(value, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {proposals.error ? (
          <ReadFailure
            resource={t('settingsShield.proposals.resource')}
            error={proposals.error}
            cached={proposals.data !== undefined}
            onRetry={() => proposals.refetch()}
            retrying={proposals.isFetching}
          />
        ) : null}
      </div>
      {!isLoading && rows.length === 0 ? (
        proposals.error ? null : (
          <EmptyState
            size="compact"
            icon={Inbox}
            title={
              isFiltered
                ? t('settingsShield.proposals.emptyTitleFiltered')
                : status === 'pending'
                  ? t('settingsShield.proposals.emptyTitlePending')
                  : t('settingsShield.proposals.emptyTitleOther')
            }
            description={
              isFiltered
                ? t('settingsShield.proposals.emptyDescFiltered', { query: q })
                : emptyCopy(status, t)
            }
            action={
              isFiltered ? (
                <Button variant="outline" onClick={() => setSearchText('')}>
                  {t('settingsShield.proposals.clearSearch')}
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(proposal) => proposal.id}
          isLoading={isLoading}
          pagination={
            total > 0
              ? {
                  page: Math.min(page, totalPages),
                  pageSize,
                  total,
                  totalPages,
                  pageSizeOptions: PAGE_SIZES,
                  ariaLabel: t('settingsShield.proposals.paginationAria'),
                  pageSizeAriaLabel: t('settingsShield.proposals.pageSizeAria'),
                  onPageChange: (next) =>
                    url.patch({ page: next === 1 ? undefined : next }),
                  onPageSizeChange: (next) =>
                    url.patch({
                      per_page: next === DEFAULT_PAGE_SIZE ? undefined : next,
                      page: undefined,
                    }),
                }
              : undefined
          }
        />
      )}
    </div>
  )
}
