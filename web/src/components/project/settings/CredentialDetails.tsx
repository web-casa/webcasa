// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  Clock3,
  History,
  ListChecks,
  PauseCircle,
  ShieldCheck,
} from 'lucide-react'
import {
  listSecretHistory,
  listVariableHistory,
  type VerificationResult,
} from '@/api/client'
import { PageHeader } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  CredentialProviderMark,
} from '@temps-sdk/ds'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table'
import { CheckLoading } from './CheckLoading'
import { useI18n, type TranslationKey } from '@/i18n'
import {
  checkSourceLabel,
  checksFor,
  historyEventName,
  markProvider,
  subjectNoun,
  scopeSummary,
  useHttpChecks,
  type CredentialSubject,
} from './http-checks'

const statuses: Record<
  'healthy' | 'warning' | 'error' | 'unknown' | 'pending' | 'paused',
  { labelKey: TranslationKey; icon: typeof CheckCircle2; color: string }
> = {
  healthy: {
    labelKey: 'projectCredDetails.status.healthy',
    icon: CheckCircle2,
    color: 'text-emerald-700 dark:text-emerald-400',
  },
  warning: {
    labelKey: 'projectCredDetails.status.warning',
    icon: CircleAlert,
    color: 'text-amber-700 dark:text-amber-400',
  },
  error: {
    labelKey: 'projectCredDetails.status.error',
    icon: CircleAlert,
    color: 'text-destructive',
  },
  unknown: {
    labelKey: 'projectCredDetails.status.unknown',
    icon: CircleHelp,
    color: 'text-muted-foreground',
  },
  pending: {
    labelKey: 'projectCredDetails.status.pending',
    icon: Clock3,
    color: 'text-muted-foreground',
  },
  paused: {
    labelKey: 'projectCredDetails.status.paused',
    icon: PauseCircle,
    color: 'text-muted-foreground',
  },
}
function Status({ status }: { status: keyof typeof statuses }) {
  const { t } = useI18n()
  const { labelKey, icon: Icon, color } = statuses[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium ${color}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {t(labelKey)}
    </span>
  )
}
function Timestamp({
  value,
  compact = false,
}: {
  value: string | number
  compact?: boolean
}) {
  const { formatDate } = useI18n()
  const date = new Date(value)
  const iso = Number.isNaN(date.getTime()) ? undefined : date.toISOString()
  return (
    <time
      dateTime={iso}
      title={formatDate(value, 'dateTime')}
      className={
        compact
          ? 'inline-flex items-center gap-2 whitespace-nowrap tabular-nums text-sm'
          : 'whitespace-nowrap tabular-nums text-sm'
      }
    >
      <span className="block">{formatDate(value, 'date')}</span>
      <span className="block text-xs text-muted-foreground">
        {formatDate(value, 'time')}
      </span>
    </time>
  )
}
function Findings({
  result,
  label,
}: {
  result?: VerificationResult | null
  label?: string
}) {
  const { t, tPlural } = useI18n()
  if (!result?.findings.length) return null
  return (
    <details
      className={
        label
          ? 'text-sm text-muted-foreground'
          : 'mt-1 text-sm text-muted-foreground'
      }
    >
      <summary className="w-fit cursor-pointer rounded-sm py-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        {label ? (
          <>
            <span className="font-medium text-foreground">{label}</span>
            <span className="ml-2 text-xs">
              {tPlural(
                result.findings.length,
                'projectCredDetails.findingsCountOne',
                'projectCredDetails.findingsCountOther'
              )}
            </span>
          </>
        ) : (
          t('projectCredDetails.viewFindings', {
            count: result.findings.length,
          })
        )}
      </summary>
      <ul role="list" className="space-y-1 py-2">
        {result.findings.map((finding, index) => (
          <li
            key={`${finding.code}-${index}`}
            className="max-w-prose whitespace-normal break-words"
          >
            {finding.message}
          </li>
        ))}
      </ul>
    </details>
  )
}
/** Checks and change history for one stored credential (variable or secret). */
export function CredentialDetails({
  projectId,
  subject,
  detailPath,
  badge,
  facts,
  createdAt,
  actions,
}: {
  projectId: number
  subject: CredentialSubject
  detailPath: string
  badge: ReactNode
  /** Leading summary facts (value, scope); check health and creation follow. */
  facts: ReactNode
  createdAt: string | number
  /** Extra header actions, shown before "Configure checks". */
  actions?: ReactNode
}) {
  const { t, tPlural } = useI18n()
  const noun = subjectNoun(subject.kind, t)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'history' ? 'history' : 'checks'
  const pageNumber = (key: string) => {
    const value = Number(params.get(key) ?? 1)
    return Number.isSafeInteger(value) && value > 0 ? value : 1
  }
  const page = pageNumber('page')
  const updateParam = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value === '1' || (key === 'tab' && value === 'checks'))
        next.delete(key)
      else next.set(key, value)
      return next
    })
  const checks = useHttpChecks(projectId)
  const priority = {
    error: 0,
    warning: 1,
    unknown: 2,
    pending: 3,
    healthy: 4,
    paused: 5,
  }
  const scoped = checksFor(checks.data ?? [], subject).sort(
    (a, b) =>
      priority[a.enabled ? (a.result?.status ?? 'pending') : 'paused'] -
        priority[b.enabled ? (b.result?.status ?? 'pending') : 'paused'] ||
      a.id - b.id
  )
  const issues = scoped.filter(
    (check) =>
      check.enabled && ['error', 'warning'].includes(check.result?.status ?? '')
  ).length
  const checkPage = Math.min(
    pageNumber('checksPage'),
    Math.max(1, Math.ceil(scoped.length / 10))
  )
  const history = useQuery({
    queryKey: [
      subject.kind === 'secret' ? 'secret-history' : 'variable-history',
      projectId,
      subject.id,
      page,
      15,
    ],
    queryFn: async () =>
      subject.kind === 'secret'
        ? (
            await listSecretHistory({
              path: { project_id: projectId, secret_id: subject.id },
              query: { page, page_size: 15 },
              throwOnError: true,
            })
          ).data
        : (
            await listVariableHistory({
              path: { project_id: projectId, env_var_id: subject.id },
              query: { page, page_size: 15 },
              throwOnError: true,
            })
          ).data,
    enabled: tab === 'history',
    refetchInterval: tab === 'history' && page === 1 ? 5000 : false,
  })
  const configure = (
    <>
      {actions}
      <Button variant="outline" size="sm" asChild>
        <Link to={`${detailPath}/checks`}>
          {t('projectCredDetails.configureChecks')}
        </Link>
      </Button>
    </>
  )
  return (
    <section
      aria-label={t('projectCredDetails.sectionAria', { noun })}
      className="w-full min-w-0 space-y-6"
    >
      <PageHeader
        title={<span className="font-mono break-all">{subject.key}</span>}
        description={
          subject.kind === 'secret'
            ? t('projectCredDetails.descriptionSecret')
            : t('projectCredDetails.descriptionEnvVar')
        }
        verdict={badge}
        actions={configure}
      />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b pb-5 text-sm lg:grid-cols-4">
        {facts}
        <div>
          <dt className="text-muted-foreground">
            {t('projectCredDetails.checkHealthLabel')}
          </dt>
          <dd className="mt-1">
            {checks.isError ? (
              t('projectCredDetails.unavailable')
            ) : checks.isPending ? (
              t('projectCredDetails.loading')
            ) : issues ? (
              <span className="font-medium text-destructive">
                {tPlural(
                  issues,
                  'projectCredDetails.needsAttentionOne',
                  'projectCredDetails.needsAttentionOther'
                )}
              </span>
            ) : scoped.length ? (
              t('projectCredDetails.healthySummary', {
                healthy: scoped.filter(
                  (c) => c.enabled && c.result?.status === 'healthy'
                ).length,
                total: scoped.length,
              })
            ) : (
              t('projectCredDetails.noChecksConfigured')
            )}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">
            {t('projectCredDetails.createdLabel')}
          </dt>
          <dd className="mt-1">
            <Timestamp value={createdAt} />
          </dd>
        </div>
      </dl>
      <Tabs value={tab} onValueChange={(value) => updateParam('tab', value)}>
        <TabsList aria-label={t('projectCredDetails.tabsAria', { noun })}>
          <TabsTrigger
            value="checks"
            icon={ListChecks}
            count={checks.data ? scoped.length : undefined}
          >
            {t('projectCredDetails.tabChecks')}
          </TabsTrigger>
          <TabsTrigger value="history" icon={History}>
            {t('projectCredDetails.tabHistory')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="checks" className="mt-5 space-y-4">
          <div>
            <h3 className="font-medium">
              {t('projectCredDetails.checksHeading')}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('projectCredDetails.checksDescription')}
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border bg-card">
            {checks.isError ? (
              <div role="alert" className="p-6 text-sm">
                {t('projectCredDetails.checksLoadError')}{' '}
                <Button variant="link" onClick={() => void checks.refetch()}>
                  {t('projectCredDetails.retry')}
                </Button>
              </div>
            ) : checks.isPending ? (
              <CheckLoading />
            ) : !scoped.length ? (
              <EmptyState
                size="compact"
                icon={ShieldCheck}
                title={t('projectCredDetails.noChecksConfigured')}
                description={t('projectCredDetails.checksEmptyDescription')}
              />
            ) : (
              <Table aria-label={t('projectCredDetails.checksTableAria')}>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>{t('projectCredDetails.colCheck')}</TableHead>
                    <TableHead>{t('projectCredDetails.colStatus')}</TableHead>
                    <TableHead>{t('projectCredDetails.colSchedule')}</TableHead>
                    <TableHead>
                      {t('projectCredDetails.colLastVerified')}
                    </TableHead>
                    <TableHead>{t('projectCredDetails.colNextRun')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scoped
                    .slice((checkPage - 1) * 10, checkPage * 10)
                    .map((check) => (
                      <TableRow key={check.id}>
                        <TableCell className="min-w-56 whitespace-normal">
                          <p className="flex items-center gap-2 font-medium">
                            <CredentialProviderMark
                              provider={markProvider(check)}
                            />
                            {check.name}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {checkSourceLabel(check, t)}
                          </p>
                          <Findings result={check.result} />
                        </TableCell>
                        <TableCell className="align-top py-4">
                          <Status
                            status={
                              !check.enabled
                                ? 'paused'
                                : (check.result?.status ?? 'pending')
                            }
                          />
                        </TableCell>
                        <TableCell className="align-top py-4 whitespace-nowrap">
                          {check.interval_seconds === 86400
                            ? t('projectCredDetails.scheduleDaily')
                            : t('projectCredDetails.scheduleEveryHours', {
                                hours: check.interval_seconds / 3600,
                              })}
                        </TableCell>
                        <TableCell className="align-top py-4">
                          {check.last_checked_at ? (
                            <Timestamp value={check.last_checked_at} />
                          ) : (
                            <span className="text-muted-foreground">
                              {t('projectCredDetails.notRunYet')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top py-4">
                          {check.enabled ? (
                            <Timestamp value={check.next_check_at} />
                          ) : (
                            <span className="text-muted-foreground">
                              {t('projectCredDetails.status.paused')}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
          </div>
          {scoped.length > 10 && (
            <ResponsivePagination
              page={checkPage}
              pageSize={10}
              total={scoped.length}
              totalPages={Math.ceil(scoped.length / 10)}
              onPageChange={(value) => updateParam('checksPage', String(value))}
              ariaLabel={t('projectCredDetails.checksPaginationAria')}
            />
          )}
        </TabsContent>
        <TabsContent value="history" className="mt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-medium">
                {t('projectCredDetails.historyHeading')}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('projectCredDetails.historyDescription')}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('projectCredDetails.timesInZone', {
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })}
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border bg-card">
            {history.isPending ? (
              <CheckLoading label={t('projectCredDetails.loadingHistory')} />
            ) : history.isError ? (
              <div role="alert" className="p-6 text-sm">
                {t('projectCredDetails.historyLoadError')}{' '}
                <Button variant="link" onClick={() => void history.refetch()}>
                  {t('projectCredDetails.retry')}
                </Button>
              </div>
            ) : !history.data.items.length ? (
              <EmptyState
                size="compact"
                icon={History}
                title={t('projectCredDetails.historyEmptyTitle')}
                description={
                  subject.kind === 'secret'
                    ? t('projectCredDetails.historyEmptyDescriptionSecret')
                    : t('projectCredDetails.historyEmptyDescriptionEnvVar')
                }
              />
            ) : (
              <Table
                aria-label={t('projectCredDetails.historyTableAria', { noun })}
              >
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-56">
                      {t('projectCredDetails.colTime')}
                    </TableHead>
                    <TableHead>{t('projectCredDetails.colEvent')}</TableHead>
                    <TableHead>{t('projectCredDetails.colCheck')}</TableHead>
                    <TableHead className="w-36">
                      {t('projectCredDetails.colResult')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.data.items.map((event) => {
                    const details = event.details
                    const name = historyEventName(event.kind, subject.kind, t)
                    const scope = scopeSummary(details, t)
                    return (
                      <TableRow key={event.id}>
                        <TableCell className="align-top py-2">
                          <Timestamp value={event.created_at} compact />
                        </TableCell>
                        <TableCell className="min-w-52 align-top py-2 whitespace-normal">
                          {details.result?.findings.length ? (
                            <Findings result={details.result} label={name} />
                          ) : (
                            <p className="py-1 font-medium">{name}</p>
                          )}
                          {scope && (
                            <p className="text-xs text-muted-foreground">
                              {scope}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="min-w-48 align-top py-2 whitespace-normal text-muted-foreground">
                          {details.check_name || (
                            <span
                              role="img"
                              aria-label={t('projectCredDetails.notApplicable')}
                            >
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top py-2">
                          {details.result ? (
                            <Status status={details.result.status} />
                          ) : (
                            <span
                              role="img"
                              className="text-muted-foreground"
                              aria-label={t('projectCredDetails.notApplicable')}
                            >
                              —
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
          {history.data &&
          (history.data.total > history.data.page_size || page > 1) ? (
            <ResponsivePagination
              page={page}
              pageSize={history.data.page_size}
              total={history.data.total}
              totalPages={Math.max(
                1,
                Math.ceil(history.data.total / history.data.page_size)
              )}
              onPageChange={(value) => updateParam('page', String(value))}
              ariaLabel={t('projectCredDetails.historyPaginationAria')}
            />
          ) : history.data ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              {tPlural(
                history.data.total,
                'projectCredDetails.eventsCountOne',
                'projectCredDetails.eventsCountOther'
              )}
            </p>
          ) : null}
        </TabsContent>
      </Tabs>
    </section>
  )
}
