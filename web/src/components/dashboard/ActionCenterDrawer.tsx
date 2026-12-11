// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  ActionItem,
  ActionItemKind,
  ActionItemSeverity,
} from '@/api/client'
import { listActionItemsOptions } from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { formatLocalizedRelativeTime, useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react'
import { SolarIcon } from '@/components/icons/SolarIcon'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

/**
 * Defense-in-depth validation on server-supplied `action_href` so the UI never
 * turns an unexpected external URL or protocol-relative string into a link.
 */
export function isSafeInternalActionHref(href: unknown): href is string {
  if (typeof href !== 'string') return false
  if (!href.startsWith('/') || href.startsWith('//')) return false
  if (href.includes('\\') || /[\r\n]/.test(href)) return false
  return true
}

function formatBadgeCount(total: number, capped: boolean): string {
  if (total > 99) return '99+'
  return capped ? `${total}+` : String(total)
}

type SeverityFilter = 'all' | 'critical' | 'warning'

function ActionKindIcon({
  kind,
  className,
}: {
  kind: ActionItemKind
  className?: string
}) {
  switch (kind) {
    case 'ssh_approval':
      return <Terminal className={className} />
    case 'system_alarm':
      return <ShieldAlert className={className} />
    case 'project_alarm':
      return <AlertTriangle className={className} />
    case 'failed_deployment':
      return <XCircle className={className} />
    case 'certificate_issue':
      return <ShieldCheck className={className} />
  }
}

function severityStyles(severity: ActionItemSeverity): {
  iconWrap: string
  badgeVariant: 'destructive' | 'secondary' | 'outline'
  badgeClass: string
} {
  switch (severity) {
    case 'critical':
      return {
        iconWrap: 'bg-destructive/10 text-destructive',
        badgeVariant: 'destructive',
        badgeClass: '',
      }
    case 'warning':
      return {
        iconWrap:
          'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
        badgeVariant: 'secondary',
        badgeClass:
          'bg-amber-500/15 text-amber-800 hover:bg-amber-500/20 dark:bg-amber-500/20 dark:text-amber-300',
      }
    case 'info':
      return {
        iconWrap: 'bg-muted text-muted-foreground',
        badgeVariant: 'outline',
        badgeClass: '',
      }
  }
}

export function ActionCenterDrawer() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<SeverityFilter>('all')

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    ...listActionItemsOptions({ query: { limit: 100 } }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  const items = data?.items ?? []
  const totalVisible = data?.total_visible ?? 0
  const criticalCount = data?.critical_count ?? 0
  const warningCount = data?.warning_count ?? 0
  const countsCapped = data?.counts_capped ?? false

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items
    return items.filter((item) => item.severity === filter)
  }, [filter, items])

  const triggerAriaLabel = isError
    ? t('actionCenter.openErrorAria')
    : totalVisible > 0
      ? t('actionCenter.openCountAria', {
          count: formatBadgeCount(totalVisible, countsCapped),
        })
      : t('actionCenter.openAria')

  const triggerToneClass = isError
    ? 'border-amber-500/50 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300'
    : criticalCount > 0
      ? 'border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive'
      : warningCount > 0
        ? 'border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300'
        : ''

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      void refetch()
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className={`relative rounded-[9px] bg-card shadow-2xs ${triggerToneClass}`.trim()}
          aria-label={triggerAriaLabel}
        >
          <SolarIcon name="inbox" size={18} />
          {isError ? (
            <span
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-background"
              aria-hidden="true"
            >
              !
            </span>
          ) : !isLoading && totalVisible > 0 ? (
            <span
              className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums ring-2 ring-background ${
                criticalCount > 0
                  ? 'bg-destructive text-destructive-foreground'
                  : warningCount > 0
                    ? 'bg-amber-500 text-white'
                    : 'bg-secondary text-secondary-foreground'
              }`}
              aria-hidden="true"
            >
              {formatBadgeCount(totalVisible, countsCapped)}
            </span>
          ) : null}
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col p-0 sm:max-w-md"
      >
        <SheetHeader className="px-4 pt-5 pb-3 pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-base">
              {t('actionCenter.title')}
            </SheetTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-1.5 size-3.5 ${isFetching ? 'animate-spin' : ''}`}
              />
              {t('actionCenter.refresh')}
            </Button>
          </div>
          <SheetDescription className="text-xs">
            {t('actionCenter.description')}
          </SheetDescription>
        </SheetHeader>

        {!isLoading && !isError && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3">
            <Button
              variant={filter === 'all' ? 'secondary' : 'ghost'}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setFilter('all')}
            >
              {t('actionCenter.filter.all', {
                count: formatBadgeCount(totalVisible, countsCapped),
              })}
            </Button>
            {criticalCount > 0 && (
              <Button
                variant={filter === 'critical' ? 'destructive' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setFilter('critical')}
              >
                {t('actionCenter.filter.critical', { count: criticalCount })}
              </Button>
            )}
            {warningCount > 0 && (
              <Button
                variant={filter === 'warning' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setFilter('warning')}
              >
                {t('actionCenter.filter.warning', { count: warningCount })}
              </Button>
            )}
          </div>
        )}

        <Separator />

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              <p className="text-sm">{t('actionCenter.loading')}</p>
            </div>
          ) : isError ? (
            <div className="m-4 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm font-medium text-destructive">
                    {t('actionCenter.loadErrorTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {getErrorMessage(
                      error,
                      t('actionCenter.loadErrorFallback')
                    )}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                  >
                    {t('actionCenter.retry')}
                  </Button>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            countsCapped ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Info className="size-5" />
                </span>
                <p className="text-sm font-medium">
                  {t('actionCenter.partialEmptyTitle')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('actionCenter.partialEmptyDescription')}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="size-5" />
                </span>
                <p className="text-sm font-medium">
                  {t('actionCenter.emptyTitle')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('actionCenter.emptyDescription')}
                </p>
              </div>
            )
          ) : (
            <>
              {countsCapped && (
                <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                  <Info className="size-3.5 shrink-0" />
                  <span>{t('actionCenter.cappedNotice')}</span>
                </div>
              )}
              <ul role="list" className="divide-y divide-border">
                {filteredItems.map((item) => (
                  <li key={item.id}>
                    <ActionItemRow
                      item={item}
                      onNavigate={() => setOpen(false)}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ActionItemRow({
  item,
  onNavigate,
}: {
  item: ActionItem
  onNavigate: () => void
}) {
  const { locale, t } = useI18n()
  const styles = severityStyles(item.severity)
  const safeHref = isSafeInternalActionHref(item.action_href)
    ? item.action_href
    : null
  const relTime = formatLocalizedRelativeTime(locale, item.created_at)

  const severityLabel =
    item.severity === 'critical'
      ? t('actionCenter.severity.critical')
      : item.severity === 'warning'
        ? t('actionCenter.severity.warning')
        : t('actionCenter.severity.info')

  const kindLabel = (() => {
    switch (item.kind) {
      case 'ssh_approval':
        return t('actionCenter.kind.ssh_approval')
      case 'system_alarm':
        return t('actionCenter.kind.system_alarm')
      case 'project_alarm':
        return t('actionCenter.kind.project_alarm')
      case 'failed_deployment':
        return t('actionCenter.kind.failed_deployment')
      case 'certificate_issue':
        return t('actionCenter.kind.certificate_issue')
    }
  })()

  const content = (
    <>
      <span
        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${styles.iconWrap}`}
        aria-hidden="true"
      >
        <ActionKindIcon kind={item.kind} className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge
              variant={styles.badgeVariant}
              className={`h-5 px-1.5 text-[10px] ${styles.badgeClass}`.trim()}
            >
              {severityLabel}
            </Badge>
            <span className="truncate text-xs text-muted-foreground">
              {kindLabel}
            </span>
          </div>
          {relTime && (
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
              {relTime}
            </span>
          )}
        </div>
        <p className="truncate text-sm font-medium text-foreground">
          {item.title}
        </p>
        {item.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {item.description}
          </p>
        )}
      </div>
      {safeHref && (
        <ChevronRight
          className="mt-1 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      )}
    </>
  )

  if (!safeHref) {
    return <div className="flex items-start gap-3 px-4 py-3">{content}</div>
  }

  return (
    <Link
      to={safeHref}
      onClick={onNavigate}
      className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      {content}
    </Link>
  )
}
