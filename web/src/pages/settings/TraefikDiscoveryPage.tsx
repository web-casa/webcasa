// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { PageHeader } from '@temps-sdk/ds'
import { HighlightedCode } from '@/components/ui/code-block'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ScrollRegion } from '@/components/ui/scroll-region'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  getTraefikDiscoveryStatusOptions,
  getTraefikDiscoveryStatusQueryKey,
  listTraefikDiscoveredRoutesOptions,
  listTraefikDiscoveredRoutesQueryKey,
  setTraefikDiscoveredRouteEnabledMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  TraefikDiscoveredRouteResponse,
  TraefikDiscoveryConflictResponse,
  TraefikDiscoveryStatusResponse,
  TraefikRouteTlsBlock,
} from '@/api/client/types.gen'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

const PAGE_SIZE = 20

/**
 * A label an operator can paste onto a container they already run. Shown in the
 * onboarding state so "what would this do for me?" has a concrete answer rather
 * than an abstract description of label discovery.
 */
const EXAMPLE_LABELS = [
  'traefik.enable=true',
  'traefik.http.routers.myapp.rule=Host(`app.example.com`)',
  'traefik.http.services.myapp.loadbalancer.server.port=8080',
].join('\n')

/** Machine-readable conflict discriminators from the discovery service. */
function humanizeConflictReason(reason: string, t: TranslateFn): string {
  if (reason === 'owned_by_temps_route')
    return t('settingsTraefik.conflict.ownedByTemps')
  if (reason === 'claimed_by_another_container')
    return t('settingsTraefik.conflict.claimedByAnother')
  return reason.replace(/_/g, ' ')
}

/**
 * Render the TLS status badge for a discovered route.
 *
 * - No `tls` label → plain dash.
 * - `tls` label, no cert row yet → amber "HTTPS – no cert" warning with both
 *   ADR-041 remedies surfaced as copyable CLI commands (Path A: request
 *   issuance, Path B: import an existing cert) — a route this far along
 *   already has an operator looking right at it, so the fix belongs here,
 *   not just in a doc.
 * - Cert row exists, drift detected → red "Drift" critical badge.
 * - Cert row exists, authorized, no drift → green "Authorized" badge.
 * - Cert row exists, not yet authorized → yellow "Pending" badge.
 */
function TlsStatusCell({
  host,
  tls,
  cert,
}: {
  host: string
  tls: boolean
  cert?: TraefikRouteTlsBlock | null
}) {
  const { t } = useI18n()
  if (!tls) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  if (!cert) {
    const requestCommand = `bunx @temps-sdk/cli traefik-discovery tls request ${host} --challenge-type http-01`
    const importCommand = `bunx @temps-sdk/cli traefik-discovery tls import acme.json --hosts ${host}`
    return (
      <span className="flex max-w-[280px] flex-col gap-1">
        <Badge
          variant="outline"
          className="w-fit border-amber-500 text-xs text-amber-700 dark:text-amber-400"
        >
          {t('settingsTraefik.tls.badge')}
        </Badge>
        <span className="text-xs text-amber-700 dark:text-amber-400">
          {t('settingsTraefik.tls.noCertWarning')}
        </span>
        <span className="flex items-start justify-between gap-1 rounded-md bg-muted px-1.5 py-1">
          <ScrollRegion
            className="min-w-0"
            regionLabel={t('settingsTraefik.tls.requestCmdRegionAria')}
          >
            <code className="block w-max whitespace-nowrap font-mono text-[11px] leading-relaxed">
              {requestCommand}
            </code>
          </ScrollRegion>
          <CopyButton
            value={requestCommand}
            minimal
            label={t('settingsTraefik.tls.copyRequestCmd')}
            className="shrink-0 rounded p-0.5"
          />
        </span>
        <span className="text-xs text-muted-foreground">
          {t('settingsTraefik.tls.alreadyHaveCert')}{' '}
          <span className="inline-flex items-center gap-1">
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              {importCommand}
            </code>
            <CopyButton
              value={importCommand}
              minimal
              label={t('settingsTraefik.tls.copyImportCmd')}
              className="shrink-0 rounded p-0.5"
            />
          </span>
        </span>
      </span>
    )
  }
  if (cert.container_drift) {
    return (
      <span className="flex flex-col gap-0.5">
        <Badge variant="destructive" className="w-fit text-xs">
          {t('settingsTraefik.tls.drift')}
        </Badge>
        {cert.current_container_name && (
          <span className="text-xs text-muted-foreground">
            {t('settingsTraefik.tls.driftNow', {
              container: cert.current_container_name,
            })}
          </span>
        )}
      </span>
    )
  }
  if (cert.cert_authorized) {
    return (
      <Badge
        variant="outline"
        className="w-fit border-green-500 text-xs text-green-700 dark:text-green-400"
      >
        {t('settingsTraefik.tls.authorized')}
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className="w-fit text-xs">
      {t('settingsTraefik.tls.pending')}
    </Badge>
  )
}

/**
 * Surface the RFC 7807 `detail` when the server sent one — a bare "Request
 * failed" leaves a self-hosted operator with nothing to act on.
 */
function describeError(error: unknown): string | undefined {
  if (error && typeof error === 'object') {
    const problem = error as { detail?: unknown; title?: unknown }
    if (typeof problem.detail === 'string') return problem.detail
    if (typeof problem.title === 'string') return problem.title
  }
  if (error instanceof Error && error.message) return error.message
  return undefined
}

// ---------------------------------------------------------------------------
// Status card
// ---------------------------------------------------------------------------

function StatTile({
  label,
  value,
  description,
}: {
  label: string
  value: number
  description?: string
}) {
  const { formatNumber } = useI18n()
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">
        {formatNumber(value)}
      </p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

function ConflictList({
  conflicts,
}: {
  conflicts: TraefikDiscoveryConflictResponse[]
}) {
  const { t, tPlural, formatNumber } = useI18n()
  return (
    <Alert className="mt-4 border-amber-400">
      <AlertTriangle className="h-4 w-4 text-amber-500" />
      <AlertTitle>
        {tPlural(
          conflicts.length,
          'settingsTraefik.conflicts.title.one',
          'settingsTraefik.conflicts.title.other',
          { count: formatNumber(conflicts.length) }
        )}
      </AlertTitle>
      <AlertDescription>
        <p className="mb-2">{t('settingsTraefik.conflicts.desc')}</p>
        <ul className="space-y-1.5">
          {conflicts.map((conflict) => (
            <li
              key={`${conflict.host}:${conflict.container_id}`}
              className="text-xs"
            >
              <span className="font-mono font-medium">{conflict.host}</span>
              <span className="text-muted-foreground">
                {' '}
                — {humanizeConflictReason(conflict.reason, t)}
              </span>
              <span className="block text-muted-foreground">
                {conflict.container_name}: {conflict.detail}
              </span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}

function SetupInstructions({
  status,
}: {
  status: TraefikDiscoveryStatusResponse
}) {
  const { t, tPlural, formatNumber } = useI18n()
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-dashed p-4">
        <p className="text-sm font-medium">
          {t('settingsTraefik.setup.whatTitle')}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('settingsTraefik.setup.whatPrefix')}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
            Host(`app.example.com`)
          </code>
          {t('settingsTraefik.setup.whatSuffix')}
        </p>
        <div className="mt-3 flex items-start justify-between gap-2 rounded-md bg-muted p-3">
          <pre tabIndex={0} className="overflow-x-auto text-xs leading-relaxed">
            <HighlightedCode code={EXAMPLE_LABELS} language="bash" />
          </pre>
          <CopyButton
            value={EXAMPLE_LABELS}
            minimal
            label={t('settingsTraefik.setup.copyExampleLabels')}
            className="shrink-0 rounded p-1"
          />
        </div>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('settingsTraefik.setup.notRunningTitle')}</AlertTitle>
        <AlertDescription>
          {status.reason ??
            t('settingsTraefik.setup.notRunningFallback', {
              envVar: status.setup.enable_env_var,
            })}
        </AlertDescription>
      </Alert>

      <div>
        <p className="text-sm font-medium">
          {t('settingsTraefik.setup.howTitle')}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('settingsTraefik.setup.howPrefix')}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
            temps serve
          </code>
          {status.setup.requires_restart
            ? t('settingsTraefik.setup.howSuffixRestart')
            : t('settingsTraefik.setup.howSuffix')}
        </p>

        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
            <dt className="font-mono text-xs sm:w-[280px] sm:shrink-0">
              {status.setup.enable_env_var}
            </dt>
            <dd className="text-xs text-muted-foreground">
              {t('settingsTraefik.setup.enableVarPrefix')}
              <code className="font-mono">true</code>
              {t('settingsTraefik.setup.enableVarSuffix')}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
            <dt className="font-mono text-xs sm:w-[280px] sm:shrink-0">
              {status.setup.network_env_var}
            </dt>
            <dd className="text-xs text-muted-foreground">
              {t('settingsTraefik.setup.networkVarPrefix')}
              <code className="font-mono">{status.network}</code>
              {t('settingsTraefik.setup.networkVarSuffix')}
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex items-start justify-between gap-2 rounded-md bg-muted p-3">
          <pre tabIndex={0} className="overflow-x-auto text-xs leading-relaxed">
            <HighlightedCode code={status.setup.example} language="bash" />
          </pre>
          <CopyButton
            value={status.setup.example}
            minimal
            label={t('settingsTraefik.setup.copyEnableCmd')}
            className="shrink-0 rounded p-1"
          />
        </div>

        {status.setup.requires_restart && (
          <p className="mt-2 text-xs text-muted-foreground">
            {t('settingsTraefik.setup.restartNote')}
          </p>
        )}
      </div>

      {status.discovered_route_count > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle>
            {tPlural(
              status.discovered_route_count,
              'settingsTraefik.setup.prevRoutesTitle.one',
              'settingsTraefik.setup.prevRoutesTitle.other',
              { count: formatNumber(status.discovered_route_count) }
            )}
          </AlertTitle>
          <AlertDescription>
            {t('settingsTraefik.setup.prevRoutesDesc')}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function RunningStatus({ status }: { status: TraefikDiscoveryStatusResponse }) {
  const { t, formatNumber, formatRelativeTime } = useI18n()
  const reconciliation = status.last_reconciliation
  const conflicts = reconciliation?.conflicts ?? []

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('settingsTraefik.running.watchedNetwork')}
          </dt>
          <dd className="mt-1 font-mono text-sm">{status.network}</dd>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('settingsTraefik.running.pollInterval')}
          </dt>
          <dd className="mt-1 text-sm">
            {t('settingsTraefik.running.everySeconds', {
              seconds: formatNumber(status.poll_interval_seconds),
            })}
          </dd>
        </div>
      </dl>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          label={t('settingsTraefik.running.statDiscovered')}
          value={status.discovered_route_count}
          description={t('settingsTraefik.running.statDiscoveredDesc')}
        />
        <StatTile
          label={t('settingsTraefik.running.statEnabled')}
          value={status.enabled_route_count}
          description={t('settingsTraefik.running.statEnabledDesc')}
        />
        {reconciliation && (
          <>
            <StatTile
              label={t('settingsTraefik.running.statScanned')}
              value={reconciliation.containers_scanned}
              description={t('settingsTraefik.running.statScannedDesc')}
            />
            <StatTile
              label={t('settingsTraefik.running.statTempsManaged')}
              value={reconciliation.skipped_temps_managed}
              description={t('settingsTraefik.running.statTempsManagedDesc')}
            />
          </>
        )}
      </div>

      {reconciliation ? (
        <div className="rounded-lg border p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium">
              {t('settingsTraefik.running.lastReconciliation')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('settingsTraefik.running.completedOn', {
                when:
                  formatRelativeTime(reconciliation.completed_at) ||
                  reconciliation.completed_at,
              })}
              <span className="font-mono">{reconciliation.network}</span>
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>
              {t('settingsTraefik.running.upserted')}{' '}
              <span className="tabular-nums text-foreground">
                {formatNumber(reconciliation.routes_upserted)}
              </span>
            </span>
            <span>
              {t('settingsTraefik.running.unchanged')}{' '}
              <span className="tabular-nums text-foreground">
                {formatNumber(reconciliation.routes_unchanged)}
              </span>
            </span>
            <span>
              {t('settingsTraefik.running.removed')}{' '}
              <span className="tabular-nums text-foreground">
                {formatNumber(reconciliation.routes_removed)}
              </span>
            </span>
            <span>
              {t('settingsTraefik.running.conflicts')}{' '}
              <span
                className={`tabular-nums ${conflicts.length > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}
              >
                {formatNumber(conflicts.length)}
              </span>
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <AlertCircle className="h-4 w-4" />
          {t('settingsTraefik.running.noReconciliationYet')}
        </div>
      )}

      {conflicts.length > 0 && <ConflictList conflicts={conflicts} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Discovered routes table
// ---------------------------------------------------------------------------

function RouteRow({
  route,
  onToggle,
  isToggling,
}: {
  route: TraefikDiscoveredRouteResponse
  onToggle: (host: string, enabled: boolean) => void
  isToggling: boolean
}) {
  const { t } = useI18n()
  return (
    <TableRow>
      <TableCell>
        <span className="block font-mono text-sm font-medium">
          {route.host}
        </span>
        <span className="block text-xs text-muted-foreground md:hidden">
          {route.target_container_name}:{route.target_port}
        </span>
        {route.contested_by.length > 0 && (
          <span className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">
            {t('settingsTraefik.route.alsoClaimedBy', {
              containers: route.contested_by.join(', '),
            })}
          </span>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <span className="block font-mono text-xs">
          {route.target_container_name}
        </span>
        <span className="block text-xs text-muted-foreground">
          {t('settingsTraefik.route.router', { name: route.router_name })}
        </span>
      </TableCell>
      <TableCell className="hidden text-right tabular-nums sm:table-cell">
        {route.target_port}
        {route.target_host_port !== null &&
          route.target_host_port !== undefined && (
            <span className="block text-xs text-muted-foreground">
              {t('settingsTraefik.route.hostPort', {
                port: route.target_host_port,
              })}
            </span>
          )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <TlsStatusCell
          host={route.host}
          tls={route.tls}
          cert={route.tls_certificate}
        />
      </TableCell>
      <TableCell>
        {route.active ? (
          <Badge variant="outline" className="text-xs">
            {t('settingsTraefik.route.active')}
          </Badge>
        ) : (
          <span className="flex flex-col gap-0.5">
            <Badge variant="secondary" className="w-fit text-xs">
              {t('settingsTraefik.route.inactive')}
            </Badge>
            {route.inactive_reason && (
              <span className="text-xs text-muted-foreground">
                {route.inactive_reason}
              </span>
            )}
          </span>
        )}
      </TableCell>
      <TableCell className="text-right">
        <Switch
          checked={route.enabled}
          disabled={isToggling}
          onCheckedChange={(checked) => onToggle(route.host, checked)}
          aria-label={t(
            route.enabled
              ? 'settingsTraefik.route.disableAria'
              : 'settingsTraefik.route.enableAria',
            { host: route.host }
          )}
        />
      </TableCell>
    </TableRow>
  )
}

function RoutesTableSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function TraefikDiscoveryPage() {
  const { t, tPlural } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsTraefik.title') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsTraefik.title'))

  const {
    data: status,
    isLoading: statusLoading,
    error: statusError,
  } = useQuery({
    ...getTraefikDiscoveryStatusOptions(),
    // The watcher reconciles on an interval, so an operator sitting on this
    // page after labelling a container sees it appear without a manual refresh.
    refetchInterval: 30_000,
  })

  const discoveryOn = status?.configured === true

  const {
    data: routesData,
    isLoading: routesLoading,
    error: routesError,
  } = useQuery({
    ...listTraefikDiscoveredRoutesOptions({
      query: { page, page_size: PAGE_SIZE },
    }),
    // An unconfigured install has nothing to list; don't spend a request on it.
    enabled: discoveryOn,
    refetchInterval: 30_000,
  })

  const toggleRoute = useMutation({
    ...setTraefikDiscoveredRouteEnabledMutation(),
    onSuccess: (_data, variables) => {
      const host =
        variables.path?.host ?? t('settingsTraefik.toast.routeFallback')
      const enabled = variables.body?.enabled
      void queryClient.invalidateQueries({
        queryKey: listTraefikDiscoveredRoutesQueryKey(),
      })
      void queryClient.invalidateQueries({
        queryKey: getTraefikDiscoveryStatusQueryKey(),
      })
      toast.success(
        enabled
          ? t('settingsTraefik.toast.enabled', { host })
          : t('settingsTraefik.toast.disabled', { host }),
        {
          description: enabled
            ? t('settingsTraefik.toast.enabledDesc')
            : t('settingsTraefik.toast.disabledDesc'),
        }
      )
    },
    onError: (error, variables) => {
      const host =
        variables.path?.host ?? t('settingsTraefik.toast.routeFallback')
      toast.error(t('settingsTraefik.toast.updateFailed', { host }), {
        description:
          describeError(error) ?? t('settingsTraefik.toast.updateFailedDesc'),
      })
    },
  })

  const pendingHost = toggleRoute.isPending
    ? toggleRoute.variables?.path?.host
    : undefined

  const handleToggle = (host: string, enabled: boolean) => {
    toggleRoute.mutate({ path: { host }, body: { enabled } })
  }

  const routes = routesData?.routes ?? []
  const total = routesData?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Routes with active certificate drift (ADR-041 §8: persistent Critical banner).
  const driftRoutes = routes.filter((r) => r.tls_certificate?.container_drift)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settingsTraefik.title')}
        description={t('settingsTraefik.description')}
      />

      {/* Status — always rendered. When discovery is off this is the onboarding
          surface, not an empty page: the feature has to explain itself. */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                {t('settingsTraefik.statusCard.title')}
              </CardTitle>
              <CardDescription>
                {t('settingsTraefik.statusCard.desc')}
              </CardDescription>
            </div>
            {!statusLoading && status && (
              <Badge
                variant={status.configured ? 'outline' : 'secondary'}
                className="w-fit"
              >
                {status.configured ? (
                  <>
                    <CheckCircle2 className="mr-1 h-3 w-3 text-green-600 dark:text-green-500" />
                    {t('settingsTraefik.statusCard.running')}
                  </>
                ) : (
                  t('settingsTraefik.statusCard.notEnabled')
                )}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {statusError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('settingsTraefik.statusCard.loadErrorTitle')}
              </AlertTitle>
              <AlertDescription>
                {describeError(statusError) ??
                  t('settingsTraefik.statusCard.loadErrorFallback')}
              </AlertDescription>
            </Alert>
          ) : statusLoading || !status ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : status.configured ? (
            <RunningStatus status={status} />
          ) : (
            <SetupInstructions status={status} />
          )}
        </CardContent>
      </Card>

      {/* Nothing to list until discovery actually runs. */}
      {discoveryOn && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t('settingsTraefik.routesCard.title')}
            </CardTitle>
            <CardDescription>
              {t('settingsTraefik.routesCard.desc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {routesError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>
                  {t('settingsTraefik.routesCard.loadErrorTitle')}
                </AlertTitle>
                <AlertDescription>
                  {describeError(routesError) ??
                    t('settingsTraefik.routesCard.loadErrorFallback')}
                </AlertDescription>
              </Alert>
            ) : routesLoading ? (
              <RoutesTableSkeleton />
            ) : routes.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">
                  {t('settingsTraefik.routesCard.emptyTitle')}
                </p>
                <p className="mt-1">
                  {t('settingsTraefik.routesCard.emptyPrefix')}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                    {status?.network}
                  </code>
                  {t('settingsTraefik.routesCard.emptyMiddle')}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                    traefik.enable=true
                  </code>
                  {t('settingsTraefik.routesCard.emptySuffix')}
                </p>
                <div className="mt-3 flex items-start justify-between gap-2 rounded-md bg-muted p-3">
                  <pre
                    tabIndex={0}
                    className="overflow-x-auto text-xs leading-relaxed"
                  >
                    <HighlightedCode code={EXAMPLE_LABELS} language="bash" />
                  </pre>
                  <CopyButton
                    value={EXAMPLE_LABELS}
                    minimal
                    label={t('settingsTraefik.setup.copyExampleLabels')}
                    className="shrink-0 rounded p-1"
                  />
                </div>
              </div>
            ) : (
              <>
                {driftRoutes.length > 0 && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>{t('settingsTraefik.drift.title')}</AlertTitle>
                    <AlertDescription>
                      <p className="mb-1">
                        {tPlural(
                          driftRoutes.length,
                          'settingsTraefik.drift.desc.one',
                          'settingsTraefik.drift.desc.other'
                        )}
                      </p>
                      <ul className="list-disc pl-4 text-sm">
                        {driftRoutes.map((r) => (
                          <li key={r.host}>
                            <span className="font-mono">{r.host}</span>
                            {r.tls_certificate?.current_container_name && (
                              <span className="text-muted-foreground">
                                {t('settingsTraefik.drift.nowServedBy')}
                                <span className="font-mono">
                                  {r.tls_certificate.current_container_name}
                                </span>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
                <div className="overflow-x-auto">
                  <Table className="min-w-[560px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          {t('settingsTraefik.table.colHost')}
                        </TableHead>
                        <TableHead className="hidden md:table-cell">
                          {t('settingsTraefik.table.colContainer')}
                        </TableHead>
                        <TableHead className="hidden text-right sm:table-cell">
                          {t('settingsTraefik.table.colPort')}
                        </TableHead>
                        <TableHead className="hidden md:table-cell">
                          {t('settingsTraefik.table.colTls')}
                        </TableHead>
                        <TableHead>
                          {t('settingsTraefik.table.colState')}
                        </TableHead>
                        <TableHead className="text-right">
                          {t('settingsTraefik.table.colEnabled')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {routes.map((route) => (
                        <RouteRow
                          key={route.id}
                          route={route}
                          onToggle={handleToggle}
                          isToggling={pendingHost === route.host}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {totalPages > 1 && (
                  <ResponsivePagination
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={total}
                    totalPages={totalPages}
                    ariaLabel={t('settingsTraefik.table.paginationAria')}
                    onPageChange={setPage}
                  />
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
