// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  memberProgress,
  type MemberProgressInput,
} from '@/lib/cluster-member-progress'
import { linkedResourceCopy } from '@/lib/service-link-copy'
import { localizeServiceFieldLabel } from '@/lib/service-schema-i18n'
import {
  deleteServiceMutation,
  getClusterHealthQueryKey,
  getProjectsOptions,
  getRestoredDatabasesQueryKey,
  getServiceOptions,
  getServiceQueryKey,
  getServicePreviewEnvironmentVariablesMaskedOptions,
  linkServiceToProjectMutation,
  listServiceProjectsOptions,
  listServiceProjectsQueryKey,
  startServiceMutation,
  stopServiceMutation,
} from '@/api/client/@tanstack/react-query.gen'
import {
  revealServiceEnvironmentVariables,
  revealServiceParameter,
} from '@/api/client/sdk.gen'
import { cn } from '@/lib/utils'
import {
  externalServiceBackupsQueryKey,
  listExternalServiceBackupsOptions,
} from '@/lib/external-service-backups'
import { ClusterHealthPanel } from '@/components/storage/ClusterHealthPanel'
import { MonitoringCard } from '@/components/storage/MonitoringCard'
import { EditServiceDialog } from '@/components/storage/EditServiceDialog'
import { ServiceResourcesPanel } from '@/components/storage/ServiceResourcesPanel'
import { ServiceTlsCard } from '@/components/storage/ServiceTlsCard'
import { ServicePublicEndpointCard } from '@/components/storage/ServicePublicEndpointCard'
import { ServiceBranchesCard } from '@/components/storage/ServiceBranchesCard'
import { ServiceReadonlySqlCard } from '@/components/storage/ServiceReadonlySqlCard'
import { ServiceWodenbaseEndpointsCard } from '@/components/storage/ServiceWodenbaseEndpointsCard'
import { ServiceApiGatewayCard } from '@/components/storage/ServiceApiGatewayCard'
import { ServicePerformanceAdvisorCard } from '@/components/storage/ServicePerformanceAdvisorCard'
import { RestoredDatabasesPanel } from '@/components/storage/RestoredDatabasesPanel'
import { ServiceHealthcheckCard } from '@/components/storage/ServiceHealthcheckCard'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { MajorUpgradeDialog } from '@/components/storage/MajorUpgradeDialog'
import {
  ServiceHealthBadge,
  ServiceHealthCard,
} from '@/components/storage/ServiceHealthCard'
import { WalHealthPanel } from '@/components/storage/WalHealthPanel'
import { backupDestinationsOptions } from '@/components/storage/backup-destinations-query'
import { TriggerBackupDialog } from '@/components/storage/TriggerBackupDialog'
import {
  ScheduleBackupsAction,
  ServiceBackupsEmpty,
} from '@/components/storage/ServiceBackupSetup'
import {
  SERVICE_BACKUPS_ANCHOR,
  backupDestinationState,
} from '@/lib/service-backup-setup'
import { ActiveRestoreBanner } from '@/pages/service-restore/ActiveRestoreBanner'
import { MigrateS3Dialog } from '@/components/storage/MigrateS3Dialog'
import { UpgradeServiceDialog } from '@/components/storage/UpgradeServiceDialog'
import { s3EngineLabel, s3MigrationSupported } from '@/lib/s3-engine'
import {
  getPgUpgradePhaseLabel,
  listPgUpgrades,
  phaseIndex,
  PG_UPGRADE_PHASES,
  isTerminal,
  type PgUpgradePhase,
} from '@/lib/pg-upgrades'
import { useI18n, type TranslateFn } from '@/i18n'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { EnvVariablesDisplay } from '@/components/ui/env-variables-display'
import { ServiceLogo } from '@/components/ui/service-logo'
import { RefreshButton } from '@/components/ui/refresh-button'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { ServiceReadinessPanel } from '@/components/storage/ServiceReadinessPanel'
import { isServiceSettling } from '@/lib/service-readiness'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  createCredentialRevealGuard,
  credentialValueForScope,
} from '@/lib/credential-reveal-state'
import { maskValue } from '@/lib/masking'
import { iconForServiceType } from '@/lib/serviceIcons'
import {
  Button,
  Callout,
  CopyAction,
  Detail,
  PageState,
  Status,
  fmtBytes,
  fmtRelativeTime,
  useUrlState,
  type DetailFact,
  type StatusTone,
} from '@webcasa/ds'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertCircle,
  Activity,
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Radio,
  RefreshCcw,
  RotateCcw,
  DatabaseZap,
  ScrollText,
  Server,
  Trash2,
  XCircle,
  BarChart2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { toast } from 'sonner'
import { toastRedeployAfterLinkChange } from '@/lib/service-link-redeploy'
import { LogIngestBudgetWarning } from '@/components/observability/LogIngestBudgetNotice'
import { scrollToElementId } from '@/lib/scroll-to-element'

/**
 * Pick the role label to render for a cluster member.
 *
 * `live_state` (from the pg_auto_failover monitor) is the source of
 * truth for "primary" — it flips the moment failover or a manual
 * promotion lands. `role` (from `service_members.role`) is config
 * state: `monitor` for the orchestrator, `replica` for every data
 * node. Showing the stored `role` for primaries was the bug behind
 * "two primaries" displayed after a failover.
 *
 * Rules:
 *   - monitor row → "monitor" (no live_state ever)
 *   - live_state in {primary, single} → "primary"
 *   - live_state set to anything else (secondary, catchingup, …) → "replica"
 *   - live_state missing (monitor unreachable, just-created) → fall back
 *     to stored `role` so the UI doesn't suddenly say "replica" for
 *     every node when the monitor blips
 */
/**
 * Compact wall-clock duration: `<1s`, `42s`, `1m 5s`, `2h 13m`.
 * Sub-second durations render as `<1s` so a backup that legitimately
 * finished doesn't look like a zero-duration ghost row.
 */
function formatShortDuration(ms: number, t: TranslateFn): string {
  if (!Number.isFinite(ms) || ms <= 0) {
    return t('serviceDetail.duration.lessThanSecond')
  }
  const seconds = Math.floor(ms / 1000)
  if (seconds === 0) return t('serviceDetail.duration.lessThanSecond')
  if (seconds < 60) return t('serviceDetail.duration.seconds', { seconds })
  const minutes = Math.floor(seconds / 60)
  const remSeconds = seconds % 60
  if (minutes < 60) {
    return remSeconds
      ? t('serviceDetail.duration.minutesSeconds', {
          minutes,
          seconds: remSeconds,
        })
      : t('serviceDetail.duration.minutes', { minutes })
  }
  const hours = Math.floor(minutes / 60)
  const remMinutes = minutes % 60
  return remMinutes
    ? t('serviceDetail.duration.hoursMinutes', { hours, minutes: remMinutes })
    : t('serviceDetail.duration.hours', { hours })
}

/** A running service, or one still waiting on its readiness check, can be stopped. */
function isStoppable(status: string): boolean {
  return status === 'running' || status === 'starting'
}

function memberDisplayRole(member: {
  role: string
  live_state?: string | null
}): string {
  if (member.role === 'monitor') return 'monitor'
  const live = member.live_state
  if (live === 'primary' || live === 'single') return 'primary'
  if (live) return 'replica'
  return member.role
}

function memberRoleLabel(role: string, t: TranslateFn): string {
  switch (role) {
    case 'monitor':
      return t('serviceDetail.cluster.role.monitor')
    case 'primary':
      return t('serviceDetail.cluster.role.primary')
    case 'replica':
      return t('serviceDetail.cluster.role.replica')
    default:
      return role
  }
}

function serviceStatusLabel(status: string, t: TranslateFn): string {
  switch (status) {
    case 'running':
      return t('serviceDetail.status.running')
    case 'stopped':
      return t('serviceDetail.status.stopped')
    case 'pending':
      return t('serviceDetail.status.pending')
    case 'creating':
      return t('serviceDetail.status.creating')
    case 'starting':
      return t('serviceDetail.status.starting')
    case 'failed':
      return t('serviceDetail.status.failed')
    default:
      return status
  }
}

function backupTypeLabel(backupType: string, t: TranslateFn): string {
  switch (backupType) {
    case 'full':
      return t('serviceDetail.backups.type.full')
    case 'incremental':
      return t('serviceDetail.backups.type.incremental')
    default:
      return backupType
  }
}

function pgUpgradeStatusLabel(status: string, t: TranslateFn): string {
  switch (status) {
    case 'pending':
      return t('serviceDetail.upgrades.status.pending')
    case 'running':
      return t('serviceDetail.upgrades.status.running')
    case 'in_progress':
      return t('serviceDetail.upgrades.status.in_progress')
    case 'completed':
      return t('serviceDetail.upgrades.status.completed')
    case 'failed':
      return t('serviceDetail.upgrades.status.failed')
    case 'cancelled':
      return t('serviceDetail.upgrades.status.cancelled')
    case 'rolled_back':
      return t('serviceDetail.upgrades.status.rolled_back')
    default:
      return status
  }
}

function isPgUpgradePhase(phase: string): phase is PgUpgradePhase {
  return (PG_UPGRADE_PHASES as readonly string[]).includes(phase)
}

export function ServiceDetail() {
  const { t, locale, formatDate, formatRelativeTime } = useI18n()
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const { setBreadcrumbs } = useBreadcrumbs()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false)
  const [isMigrateS3DialogOpen, setIsMigrateS3DialogOpen] = useState(false)
  const [isMajorUpgradeDialogOpen, setIsMajorUpgradeDialogOpen] =
    useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isBackupDialogOpen, setIsBackupDialogOpen] = useState(false)
  const [isStopDialogOpen, setIsStopDialogOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<{
    id: number
    container_name: string
    role: string
  } | null>(null)
  const [memberToPromote, setMemberToPromote] = useState<{
    id: number
    container_name: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const prevStatusRef = useRef<string | undefined>(undefined)
  const [visibleParameters, setVisibleParameters] = useState<Set<string>>(
    new Set()
  )
  const [revealedParameters, setRevealedParameters] = useState<
    Record<string, { value: string; scope: string }>
  >({})
  const [revealingParameters, setRevealingParameters] = useState<
    Record<string, { token: string; scope: string }>
  >({})
  const parameterRevealGuard = useRef(createCredentialRevealGuard())
  const clearParameterReveals = useCallback(() => {
    setVisibleParameters(new Set())
    setRevealedParameters({})
    setRevealingParameters({})
  }, [])

  const {
    data: service,
    isLoading,
    error: queryError,
    refetch,
    isFetching: isFetchingService,
  } = useQuery({
    ...getServiceOptions({
      path: { id: parseInt(id!) },
    }),
    enabled: !!id,
    refetchInterval: (query) =>
      isServiceSettling(query.state.data?.service?.status) ? 2000 : false,
  })
  const parameterRevealScope = `${id}:${location.key}:${service?.service.updated_at ?? 'loading'}`

  useEffect(() => {
    const guard = createCredentialRevealGuard()
    parameterRevealGuard.current = guard
    // eslint-disable-next-line react-hooks/set-state-in-effect
    clearParameterReveals()
    return () => guard.invalidate()
  }, [parameterRevealScope, clearParameterReveals])

  // Query for PostgreSQL major-version upgrades. Only relevant for postgres
  // services; harmless for others (the query is enabled conditionally below).
  const isPostgres = service?.service?.service_type === 'postgres'
  const { data: pgUpgrades } = useQuery({
    queryKey: ['pg-upgrades', id],
    queryFn: () => listPgUpgrades(parseInt(id!)),
    enabled: !!id && isPostgres,
    // Poll every 3s while any upgrade is still running so the card reflects
    // phase progression without a manual refresh.
    refetchInterval: (query) => {
      const rows = query.state.data
      if (!rows) return false
      return rows.some((u) => !isTerminal(u.status)) ? 3000 : false
    },
  })

  // Query for environment variables
  const {
    data: envVars,
    isLoading: envVarsLoading,
    error: envVarsError,
  } = useQuery({
    ...getServicePreviewEnvironmentVariablesMaskedOptions({
      path: { id: parseInt(id!) },
    }),
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })

  // Query for linked projects
  const {
    data: linkedProjectsResponse,
    isLoading: linkedProjectsLoading,
    refetch: refetchLinkedProjects,
  } = useQuery({
    ...listServiceProjectsOptions({
      path: { id: parseInt(id!) },
    }),
    enabled: !!id,
  })

  // All projects for the link popover
  const { data: allProjectsData } = useQuery({
    ...getProjectsOptions({ query: { page: 1, per_page: 100 } }),
  })

  // Backups for this service — single DB-only query, no S3 fan-out.
  // Replaces the previous multi-source fan-out that issued one slow S3 scan
  // per configured source on every page load.
  const serviceId = id ? parseInt(id) : undefined
  // Pagination lives in the URL (RULES.md "the URL is the state") so a
  // refreshed or shared link reproduces the same backups page.
  const { get: getBackupsUrlState, patch: patchBackupsUrlState } =
    useUrlState<'backupsPage'>()
  const backupsPage = Math.max(
    1,
    Number(getBackupsUrlState('backupsPage') ?? '1') || 1
  )
  const setBackupsPage = useCallback(
    (page: number) =>
      patchBackupsUrlState({ backupsPage: page <= 1 ? undefined : page }),
    [patchBackupsUrlState]
  )
  const BACKUPS_PAGE_SIZE = 5

  const valkeyUnsupportedFallback =
    service !== undefined &&
    service.service.service_type === 'valkey' &&
    (service.service.topology === 'cluster' ||
      (service.service.node_id != null && service.service.node_id !== 0))

  const wodenbaseUnsupportedFallback =
    service !== undefined &&
    service.service.service_type === 'wodenbase' &&
    (service.service.topology === 'cluster' ||
      (service.service.node_id != null && service.service.node_id !== 0) ||
      Boolean(service.current_parameters?.container_name))

  const supportsBackupRestore = Boolean(
    service &&
      (service.service.capabilities?.supports_backup_restore ??
        (!valkeyUnsupportedFallback && !wodenbaseUnsupportedFallback))
  )
  const isSqlEngine =
    service !== undefined &&
    ['postgres', 'mariadb', 'mysql', 'wodenbase'].includes(
      service.service.service_type
    )

  const {
    data: serviceBackupsData,
    isLoading: isLoadingBackups,
    isFetching: isFetchingBackups,
    isPlaceholderData: isBackupsPlaceholderData,
    refetch: refetchBackups,
  } = useQuery({
    ...listExternalServiceBackupsOptions(
      serviceId,
      backupsPage,
      BACKUPS_PAGE_SIZE
    ),
    enabled: !!serviceId && supportsBackupRestore,
    // Keep the previous page (and its `total`) on screen while the next page
    // loads; without it `data` is undefined mid-navigation and the page-range
    // clamp below would read total=0 and bounce the user back to page 1.
    placeholderData: keepPreviousData,
  })

  const serviceBackups = serviceBackupsData?.backups ?? []

  // Backup destinations decide whether the Backups card can offer to back
  // this database up or must onboard a destination first.
  const backupSourcesQuery = useQuery({
    ...backupDestinationsOptions(),
    enabled: supportsBackupRestore,
    retry: false,
  })
  const backupSources = backupSourcesQuery.data ?? []
  const backupSetupState = backupDestinationState(backupSourcesQuery)
  const backupsTotalPages = Math.max(
    1,
    Math.ceil((serviceBackupsData?.total ?? 0) / BACKUPS_PAGE_SIZE)
  )

  useEffect(() => {
    // Only trust the total once the requested page has actually loaded: before
    // that (initial load, deep link, or placeholder data from the previous
    // page) the total is unknown or stale and must not clamp the page.
    if (!serviceBackupsData || isBackupsPlaceholderData) return
    if (backupsPage > backupsTotalPages) {
      // The server total can shrink after a backup is removed while this page
      // is open; synchronize the requested page back into the valid range.
      setBackupsPage(backupsTotalPages)
    }
  }, [
    backupsPage,
    backupsTotalPages,
    serviceBackupsData,
    isBackupsPlaceholderData,
    setBackupsPage,
  ])

  const paginatedBackups = serviceBackups

  const [isLinkPopoverOpen, setIsLinkPopoverOpen] = useState(
    () =>
      (
        location.state as {
          openLinkedProjects?: boolean
        } | null
      )?.openLinkedProjects === true
  )

  const linkService = useMutation({
    ...linkServiceToProjectMutation(),
    meta: { errorTitle: t('serviceDetail.toast.linkFailed') },
    onSuccess: (_data, variables) => {
      toast.success(t('serviceDetail.toast.linked'))
      refetchLinkedProjects()
      void queryClient.invalidateQueries({
        queryKey: getRestoredDatabasesQueryKey({
          path: { id: variables.path.id },
        }),
      })
      setIsLinkPopoverOpen(false)
      const project = allProjectsData?.projects?.find(
        (candidate) => candidate.id === variables.body.project_id
      )
      if (project && service) {
        void toastRedeployAfterLinkChange(
          project,
          { kind: 'linked', serviceName: service.service.name },
          toast,
          t
        )
      }
    },
  })

  useEffect(() => {
    if (service) {
      setBreadcrumbs([
        { label: t('serviceDetail.breadcrumbs.databases'), href: '/storage' },
        {
          label:
            service.service.name ||
            t('serviceDetail.breadcrumbs.serviceDetails'),
          href: `/storage/${id}`,
        },
      ])
    } else {
      setBreadcrumbs([
        { label: t('serviceDetail.breadcrumbs.databases'), href: '/storage' },
        {
          label: t('serviceDetail.breadcrumbs.serviceDetails'),
          href: `/storage/${id}`,
        },
      ])
    }
  }, [setBreadcrumbs, id, service, t])

  usePageTitle(
    service?.service?.name || t('serviceDetail.breadcrumbs.serviceDetails')
  )

  // Links back from backup setup land on the Backups card (`#backups`).
  const serviceLoaded = !!service
  useEffect(() => {
    if (!serviceLoaded || location.hash !== `#${SERVICE_BACKUPS_ANCHOR}`) return
    scrollToElementId(SERVICE_BACKUPS_ANCHOR, { behavior: 'smooth' })
  }, [serviceLoaded, location.hash])

  // Notify when cluster creation or a readiness-gated start settles
  useEffect(() => {
    const currentStatus = service?.service?.status
    const prevStatus = prevStatusRef.current
    const name =
      service?.service?.name ?? t('serviceDetail.fallbackServiceName')
    if (prevStatus === 'creating' && currentStatus === 'running') {
      toast.success(t('serviceDetail.toast.clusterCreated'))
    } else if (prevStatus === 'creating' && currentStatus === 'failed') {
      toast.error(t('serviceDetail.toast.clusterCreateFailed'))
    } else if (prevStatus === 'starting' && currentStatus === 'running') {
      toast.success(t('serviceDetail.toast.serviceReady', { name }))
    } else if (prevStatus === 'starting' && currentStatus === 'failed') {
      toast.error(t('serviceDetail.toast.serviceInitFailed', { name }))
    }
    prevStatusRef.current = currentStatus
  }, [service?.service?.status, service?.service?.name, t])

  const startService = useMutation({
    ...startServiceMutation(),
    meta: {
      errorTitle: t('serviceDetail.toast.startFailed'),
    },
    onSuccess: () => {
      refetch()
      setError(null)
    },
  })

  const stopService = useMutation({
    ...stopServiceMutation(),
    meta: {
      errorTitle: t('serviceDetail.toast.stopFailed'),
    },
    onSuccess: () => {
      toast.success(t('serviceDetail.toast.stopped'))
      refetch()
    },
  })

  const retryCluster = useMutation({
    mutationFn: async (options: {
      path: { id: number }
      body: { members: { role: string; node_id?: number }[] }
    }) => {
      const response = await fetch(
        `/api/external-services/${options.path.id}/retry`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(options.body),
        }
      )
      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(
          error.detail || t('serviceDetail.toast.retryFailedFallback')
        )
      }
      return response.json()
    },
    onSuccess: () => {
      toast.success(t('serviceDetail.toast.clusterRetryInitiated'))
      refetch()
    },
    onError: (error: Error) => {
      toast.error(t('serviceDetail.toast.clusterRetryFailed'), {
        description: error.message,
      })
    },
  })

  // Remove a single member from a running cluster. The backend refuses
  // monitor / current primary / quorum-violating removals — surface the
  // detail message verbatim when that happens.
  const removeMember = useMutation({
    mutationFn: async (options: { serviceId: number; memberId: number }) => {
      const response = await fetch(
        `/api/external-services/${options.serviceId}/members/${options.memberId}`,
        {
          method: 'DELETE',
          credentials: 'include',
        }
      )
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(
          err.detail || t('serviceDetail.toast.removeMemberFailed')
        )
      }
    },
    onSuccess: () => {
      toast.success(t('serviceDetail.toast.memberRemoved'))
      setMemberToRemove(null)
      refetch()
      queryClient.invalidateQueries({
        queryKey: getClusterHealthQueryKey({ path: { id: parseInt(id!) } }),
      })
    },
    onError: (error: Error) => {
      toast.error(t('serviceDetail.toast.removeMemberFailed'), {
        description: error.message,
      })
    },
  })

  // Promote a replica to primary by triggering a pg_auto_failover
  // failover. The backend runs `pg_autoctl perform promotion` inside
  // the chosen container; the monitor demotes the current primary and
  // the role reconciler refreshes role-aliased VIPs on its next tick.
  const promoteMember = useMutation({
    mutationFn: async (options: { serviceId: number; memberId: number }) => {
      const response = await fetch(
        `/api/external-services/${options.serviceId}/members/${options.memberId}/promote`,
        {
          method: 'POST',
          credentials: 'include',
        }
      )
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(
          err.detail || t('serviceDetail.toast.promoteMemberFailed')
        )
      }
    },
    onSuccess: () => {
      toast.success(t('serviceDetail.toast.promotionInitiated'), {
        description: t('serviceDetail.toast.promotionInitiatedDesc'),
      })
      setMemberToPromote(null)

      // Refetch immediately so the dialog closes onto fresh data,
      // then poll a few more times because pg_auto_failover's FSM
      // takes a beat to transition (wait_primary → primary) and the
      // reconciler runs every 5s. After ~10s either the table reflects
      // reality or the promotion failed silently and the existing 5s
      // poll will catch the next steady state.
      const ping = () => {
        refetch()
        queryClient.invalidateQueries({
          queryKey: getClusterHealthQueryKey({ path: { id: parseInt(id!) } }),
        })
      }
      ping()
      const delays = [1500, 3500, 6500, 10000]
      delays.forEach((ms) => setTimeout(ping, ms))
    },
    onError: (error: Error) => {
      toast.error(t('serviceDetail.toast.promoteMemberFailed'), {
        description: error.message,
      })
    },
  })

  const deleteService = useMutation({
    ...deleteServiceMutation(),
    meta: {
      errorTitle: t('serviceDetail.delete.failedToast'),
    },
    onSuccess: () => {
      toast.success(t('serviceDetail.toast.deleted'))
      navigate('/storage')
    },
    onError: (error: any) => {
      toast.error(t('serviceDetail.delete.failedToast'), {
        description:
          error.detail ||
          error.message ||
          t('serviceDetail.toast.unexpectedError'),
      })
      setIsDeleteDialogOpen(false)
    },
  })

  const handleServiceAction = async () => {
    if (!service) return

    if (isStoppable(service.service.status)) {
      setIsStopDialogOpen(true)
    } else if (
      service.service.status === 'stopped' ||
      service.service.status === 'failed'
    ) {
      // Start can take 5–15s for Postgres (reconcile + recreate path).
      // toast.promise surfaces all three states without blocking the UI,
      // matching the rollback/promote patterns elsewhere in the app.
      toast.promise(startService.mutateAsync({ path: { id: parseInt(id!) } }), {
        loading: t('serviceDetail.toast.starting', {
          name: service.service.name,
        }),
        success: t('serviceDetail.toast.started', {
          name: service.service.name,
        }),
      })
    }
  }

  const handleStop = async () => {
    stopService.mutate(
      { path: { id: parseInt(id!) } },
      { onSettled: () => setIsStopDialogOpen(false) }
    )
  }

  const handleDelete = () => {
    deleteService.mutate({ path: { id: parseInt(id!) } })
  }

  if (isLoading) {
    return (
      <Detail
        title={<Skeleton className="h-7 w-56" />}
        facts={[0, 1, 2, 3].map(() => ({
          label: <Skeleton className="h-3 w-16" />,
          value: <Skeleton className="h-4 w-24" />,
        }))}
        main={
          <>
            <Skeleton className="h-40 w-full rounded-lg" />
            <Skeleton className="h-56 w-full rounded-lg" />
          </>
        }
        aside={<Skeleton className="h-48 w-full rounded-lg" />}
      />
    )
  }

  if (queryError && isVerifiedNotFound(queryError)) {
    return (
      <PageState
        variant="empty"
        icon={AlertCircle}
        title={t('serviceDetail.notFound.title')}
        description={t('serviceDetail.notFound.description')}
        action={
          <Button asChild>
            <Link to="/storage">{t('serviceDetail.notFound.action')}</Link>
          </Button>
        }
      />
    )
  }

  // A failed refresh keeps the loaded page (and its open dialogs); only a
  // service that never loaded is replaced by the error.
  if (!service) {
    return (
      <PageState
        variant="failed"
        icon={AlertCircle}
        title={t('serviceDetail.loadError.title')}
        description={t('serviceDetail.loadError.description')}
        action={
          <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
        }
      />
    )
  }

  // Mirrors the Badge tone previously hand-rolled on the status pill —
  // the Detail template's single verdict, derived from the record's own
  // status field. `creating` maps to the `running` tone (spinner) since
  // that's the tone family for "in progress".
  const SERVICE_STATUS_VERDICT: Record<
    string,
    { tone: StatusTone; label: string }
  > = {
    running: { tone: 'ok', label: t('serviceDetail.status.running') },
    stopped: { tone: 'idle', label: t('serviceDetail.status.stopped') },
    pending: { tone: 'running', label: t('serviceDetail.status.pending') },
    creating: { tone: 'running', label: t('serviceDetail.status.creating') },
    starting: { tone: 'running', label: t('serviceDetail.status.starting') },
    failed: { tone: 'error', label: t('serviceDetail.status.failed') },
  }
  const verdict = SERVICE_STATUS_VERDICT[service.service.status] ?? {
    tone: 'idle' as StatusTone,
    label: service.service.status,
  }

  const s3Engine = s3EngineLabel(
    service.service.service_type,
    service.current_parameters,
    t
  )
  const canMigrateS3 = s3MigrationSupported(
    service.service.service_type,
    service.current_parameters
  )

  const facts: DetailFact[] = [
    {
      label: t('serviceDetail.facts.type'),
      value: (
        <span className="inline-flex items-center gap-1.5">
          <ServiceLogo
            service={service.service.service_type}
            className="h-3.5 w-3.5"
          />
          {service.service.service_type}
        </span>
      ),
    },
    ...(s3Engine
      ? [{ label: t('serviceDetail.facts.engine'), value: s3Engine }]
      : []),
    {
      label: t('serviceDetail.facts.topology'),
      value:
        service.service.topology === 'cluster'
          ? t('serviceDetail.facts.topologyCluster', {
              count: service.service.members?.length ?? 0,
            })
          : t('serviceDetail.facts.topologyStandalone'),
    },
    {
      label: t('serviceDetail.facts.health'),
      value:
        service.service.status === 'running' ? (
          <ServiceHealthBadge serviceId={parseInt(id!)} />
        ) : (
          '—'
        ),
    },
    {
      label: t('serviceDetail.facts.created'),
      value: (
        <span
          title={
            formatDate(service.service.created_at, 'dateTimeSeconds') ||
            service.service.created_at
          }
        >
          {formatRelativeTime(service.service.created_at) ||
            fmtRelativeTime(service.service.created_at)}
        </span>
      ),
    },
  ]

  return (
    <>
      <Detail
        title={service.service.name}
        verdict={<Status tone={verdict.tone} label={verdict.label} />}
        facts={facts}
        actions={
          <>
            <RefreshButton
              queryKeys={[
                getServiceQueryKey({ path: { id: service.service.id } }),
                listServiceProjectsQueryKey({
                  path: { id: service.service.id },
                }),
                ['pg-upgrades', id],
                externalServiceBackupsQueryKey(service.service.id),
                // The header badge and the health strip.
                ['service-health', service.service.id],
              ]}
            />
            {/*
              Linked projects: collapsed into a header chip so the body of the
              page can stay focused on Health + Configuration. Click to see the
              list and link more projects inline.
            */}
            <Popover
              open={isLinkPopoverOpen}
              onOpenChange={setIsLinkPopoverOpen}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-12 gap-2 sm:min-h-8"
                >
                  <Link2 className="h-4 w-4" />
                  {linkedProjectsLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <span>
                      {t('serviceDetail.linked.count', {
                        count: linkedProjectsResponse?.length || 0,
                      })}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[320px] p-0" align="end">
                <div className="border-b p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('serviceDetail.linked.title')}
                  </p>
                  <LinkedResourceNote
                    serviceType={service.service.service_type}
                  />
                  {linkedProjectsLoading ? (
                    <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {t('common.loading')}
                    </div>
                  ) : linkedProjectsResponse &&
                    linkedProjectsResponse.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {linkedProjectsResponse.map((link) => (
                        <li
                          key={link.id}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <span className="truncate">{link.project.slug}</span>
                          <Link
                            to={`/projects/${link.project.slug}`}
                            className="text-xs text-muted-foreground hover:text-foreground"
                          >
                            {t('serviceDetail.linked.viewLink')}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t('serviceDetail.linked.empty')}
                    </p>
                  )}
                </div>
                <Command>
                  <CommandInput
                    placeholder={t('serviceDetail.linked.searchPlaceholder')}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {t('serviceDetail.linked.noResults')}
                    </CommandEmpty>
                    <CommandGroup>
                      {allProjectsData?.projects
                        ?.filter(
                          (p) =>
                            !linkedProjectsResponse?.some(
                              (lp) => lp.project.id === p.id
                            )
                        )
                        .map((project) => (
                          <CommandItem
                            key={project.id}
                            value={project.slug}
                            onSelect={() => {
                              linkService.mutate({
                                path: { id: parseInt(id!) },
                                body: { project_id: project.id },
                              })
                            }}
                          >
                            {project.slug}
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-12 gap-2 sm:min-h-8"
                >
                  <Eye className="h-4 w-4" />
                  {t('serviceDetail.explore.trigger')}
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                {service.service.status === 'running' && (
                  <DropdownMenuItem asChild className="min-h-12 sm:min-h-8">
                    <Link to={`/storage/${id}/monitoring`}>
                      <Activity className="mr-2 h-4 w-4" />
                      {t('serviceDetail.explore.monitoring')}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild className="min-h-12 sm:min-h-8">
                  <Link to={`/storage/${id}/browse`}>
                    <Database className="mr-2 h-4 w-4" />
                    {t('serviceDetail.explore.browseData')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-12 sm:min-h-8">
                  <Link to={`/storage/${id}/logs`}>
                    <ScrollText className="mr-2 h-4 w-4" />
                    {t('serviceDetail.explore.logs')}
                  </Link>
                </DropdownMenuItem>
                {service.service.service_type === 'postgres' && (
                  <DropdownMenuItem asChild className="min-h-12 sm:min-h-8">
                    <Link to={`/storage/${id}/query-performance`}>
                      <BarChart2 className="mr-2 h-4 w-4" />
                      {t('serviceDetail.explore.queryPerformance')}
                    </Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-12 gap-2 sm:min-h-8"
                >
                  {t('serviceDetail.actions.trigger')}
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {supportsBackupRestore && (
                  <>
                    <DropdownMenuItem
                      className="min-h-12 sm:min-h-8"
                      onClick={() => setIsBackupDialogOpen(true)}
                    >
                      <HardDrive className="h-4 w-4 mr-2" />
                      {t('serviceDetail.actions.backup')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-12 sm:min-h-8"
                      onClick={() =>
                        navigate(`/storage/${parseInt(id!)}/restore`)
                      }
                    >
                      <RotateCcw className="h-4 w-4 mr-2" />
                      {t('serviceDetail.actions.restore')}
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuItem
                  className="min-h-12 sm:min-h-8"
                  onClick={() =>
                    navigate(`/storage/${parseInt(id!)}/import-data`)
                  }
                >
                  <DatabaseZap className="h-4 w-4 mr-2" />
                  {t('serviceDetail.actions.importData')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-12 sm:min-h-8"
                  onClick={() => setIsEditDialogOpen(true)}
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  {t('common.edit')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-12 sm:min-h-8"
                  onClick={() => setIsUpgradeDialogOpen(true)}
                >
                  <ArrowUpCircle className="h-4 w-4 mr-2" />
                  {t('serviceDetail.actions.upgrade')}
                </DropdownMenuItem>
                {canMigrateS3 ? (
                  <DropdownMenuItem
                    className="min-h-12 sm:min-h-8"
                    onClick={() => setIsMigrateS3DialogOpen(true)}
                  >
                    <DatabaseZap className="h-4 w-4 mr-2" />
                    {t('serviceDetail.actions.migrateS3')}
                  </DropdownMenuItem>
                ) : null}
                {service.service.service_type === 'postgres' ? (
                  <DropdownMenuItem
                    className="min-h-12 sm:min-h-8"
                    onClick={() => setIsMajorUpgradeDialogOpen(true)}
                  >
                    <ArrowUpCircle className="h-4 w-4 mr-2" />
                    {t('serviceDetail.actions.majorUpgrade')}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleServiceAction}
                  disabled={
                    service.service.status === 'creating' ||
                    startService.isPending ||
                    stopService.isPending
                  }
                  className={cn(
                    'min-h-12 sm:min-h-8',
                    isStoppable(service.service.status) &&
                      'text-destructive focus:text-destructive'
                  )}
                >
                  {startService.isPending || stopService.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : isStoppable(service.service.status) ? (
                    <AlertCircle className="h-4 w-4 mr-2" />
                  ) : (
                    <RefreshCcw className="h-4 w-4 mr-2" />
                  )}
                  {isStoppable(service.service.status)
                    ? t('serviceDetail.actions.stop')
                    : service.service.status === 'creating'
                      ? t('serviceDetail.actions.creating')
                      : t('serviceDetail.actions.start')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setIsDeleteDialogOpen(true)}
                  className="min-h-12 text-destructive focus:text-destructive sm:min-h-8"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t('common.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
        main={
          <>
            {error ? <Callout tone="error">{error}</Callout> : null}
            {queryError ? (
              <Callout
                tone="error"
                title={t('serviceDetail.refreshError.title')}
              >
                {t('serviceDetail.refreshError.description')}{' '}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refetch()}
                  disabled={isFetchingService}
                >
                  {t('serviceDetail.refreshError.retryButton')}
                </Button>
              </Callout>
            ) : null}

            <ActiveRestoreBanner serviceId={service.service.id} />

            {/* What the last restore brought back, and links missing its data. */}
            <RestoredDatabasesPanel
              key={service.service.id}
              serviceId={service.service.id}
              serviceType={service.service.service_type}
            />

            {/* This service's containers over the log ingestion budget. */}
            <LogIngestBudgetWarning
              scope={{ externalServiceId: service.service.id }}
            />

            {/*
              Why a service is still starting, or why it failed to
              initialize and what to do next. Renders nothing otherwise.
            */}
            <ServiceReadinessPanel
              serviceId={service.service.id}
              status={service.service.status}
              readiness={service.service.readiness}
              onRetry={handleServiceAction}
              retryPending={startService.isPending}
              onTryAnotherImage={() => setIsUpgradeDialogOpen(true)}
              onRecreate={() => setIsDeleteDialogOpen(true)}
            />

            {/*
              Health is the highest-signal block on this page, so it sits
              directly under the header.
            */}
            {service.service.status === 'running' ? (
              <ServiceHealthCard serviceId={parseInt(id!)} />
            ) : null}

            {/*
            Postgres-only WAL bloat / archive misconfiguration surface. Renders
            nothing when there are no warnings, so it's safe to mount
            unconditionally for non-Postgres services (the component itself
            checks the type and bails before fetching).
          */}
            {service.service.status === 'running' ? (
              <WalHealthPanel
                serviceId={parseInt(id!)}
                serviceType={service.service.service_type}
                // A service on a worker node cannot change its image here
                // (the server refuses it), so it gets no upgrade action.
                onUpgrade={
                  service.service.node_id
                    ? undefined
                    : () => setIsUpgradeDialogOpen(true)
                }
                onBackup={() => setIsBackupDialogOpen(true)}
                isImported={!!service.current_parameters?.container_name}
              />
            ) : null}

            {service.service.status === 'running' && (
              <MonitoringCard
                serviceId={service.service.id}
                engine={service.service.service_type}
                dockerImage={
                  service.current_parameters?.docker_image ?? undefined
                }
                metricsEnabled={service.service.metrics_enabled ?? false}
                onMonitoringChange={() => refetch()}
                cluster={service.service.topology === 'cluster'}
              />
            )}

            {/* Cluster Creation Progress */}
            {service.service.topology === 'cluster' &&
              service.service.status === 'creating' && (
                <Callout
                  tone="info"
                  title={t('serviceDetail.cluster.creatingTitle')}
                >
                  {t('serviceDetail.cluster.creatingDescription')}
                </Callout>
              )}

            {/* Cluster Creation Failed */}
            {service.service.topology === 'cluster' &&
              service.service.status === 'failed' && (
                <Callout
                  tone="error"
                  title={t('serviceDetail.cluster.failedTitle')}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span>
                      {(service.service as Record<string, unknown>)
                        .error_message
                        ? String(
                            (service.service as Record<string, unknown>)
                              .error_message
                          )
                        : t('serviceDetail.cluster.unknownError')}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      busy={retryCluster.isPending}
                      busyLabel={t('serviceDetail.cluster.retrying')}
                      onClick={() => {
                        // Reconstruct members from preserved service_members records,
                        // or send empty array to let the backend reconstruct.
                        const members =
                          service.service.members &&
                          service.service.members.length > 0
                            ? service.service.members.map(
                                (m: {
                                  role: string
                                  node_id?: number | null
                                }) => ({
                                  role: m.role,
                                  node_id: m.node_id ?? undefined,
                                })
                              )
                            : []
                        retryCluster.mutate({
                          path: { id: parseInt(id!) },
                          body: { members },
                        })
                      }}
                    >
                      <RefreshCcw className="h-4 w-4 mr-1" />
                      {t('common.retry')}
                    </Button>
                  </div>
                </Callout>
              )}

            {/* Cluster Members Section */}
            {service.service.topology === 'cluster' &&
              service.service.members &&
              service.service.members.length > 0 && (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <span>{t('serviceDetail.cluster.membersTitle')}</span>
                          <Badge variant="outline">
                            {service.service.members.length}
                          </Badge>
                        </CardTitle>
                        <CardDescription>
                          {t('serviceDetail.cluster.membersDescription')}
                        </CardDescription>
                      </div>
                      {/* Scaling is only safe while the cluster is healthy and
                        a monitor exists. Hide the button entirely otherwise
                        rather than opening a dialog that will fail. */}
                      {service.service.status === 'running' &&
                        service.service.service_type === 'postgres' &&
                        service.service.members.some(
                          (m) => m.role === 'monitor'
                        ) && (
                          <Button variant="outline" size="sm" asChild>
                            <Link to={`/storage/${id}/members/add`}>
                              <Plus className="h-4 w-4 mr-1" />
                              {t('serviceDetail.cluster.addReplica')}
                            </Link>
                          </Button>
                        )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {service.service.members.map((member) => {
                        // The backend rejects removal of monitor + current
                        // primary + members below quorum; mirror those rules
                        // here so the UI doesn't show a button that will
                        // 400. Quorum check uses the wire-side member list:
                        // 2 data members minimum to keep HA.
                        const dataMembers = (
                          service.service.members ?? []
                        ).filter((m) => m.role !== 'monitor')
                        const wouldBreakQuorum =
                          member.role !== 'monitor' && dataMembers.length <= 2
                        // "Is this currently the primary?" is a runtime
                        // question — read live_state, not the stored role
                        // (which is now `replica` for every data node).
                        const displayRole = memberDisplayRole(member)
                        const isLivePrimary = displayRole === 'primary'
                        const removable =
                          member.role !== 'monitor' &&
                          !isLivePrimary &&
                          !wouldBreakQuorum &&
                          service.service.status === 'running'
                        // Promote: any running data member that isn't
                        // already the primary or the monitor. Backend
                        // re-validates so this is purely UI courtesy.
                        const promotable =
                          member.role !== 'monitor' &&
                          !isLivePrimary &&
                          member.status === 'running' &&
                          service.service.status === 'running'
                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between gap-2 p-3 rounded-md border border-border"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {member.status === 'creating' ? (
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground flex-shrink-0" />
                              ) : (
                                <Server className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                              )}
                              <div className="flex flex-col min-w-0">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="font-mono text-sm truncate">
                                    {member.container_name}
                                  </span>
                                  <Badge
                                    variant={
                                      displayRole === 'primary'
                                        ? 'default'
                                        : 'secondary'
                                    }
                                    className="text-xs"
                                  >
                                    {memberRoleLabel(displayRole, t)}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  {member.hostname && (
                                    <span>{member.hostname}</span>
                                  )}
                                  {member.port && <span>:{member.port}</span>}
                                  {member.node_id && (
                                    <span className="ml-1">
                                      {t('serviceDetail.cluster.nodeTag', {
                                        nodeId: member.node_id,
                                      })}
                                    </span>
                                  )}
                                </div>
                                <MemberProgressLine member={member} />
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <Badge
                                variant={
                                  member.status === 'running'
                                    ? 'default'
                                    : member.status === 'failed'
                                      ? 'destructive'
                                      : member.status === 'creating'
                                        ? 'outline'
                                        : 'secondary'
                                }
                              >
                                {member.status === 'creating' && (
                                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                )}
                                {serviceStatusLabel(member.status, t)}
                              </Badge>
                              {promotable && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  aria-label={t(
                                    'serviceDetail.cluster.promoteAriaLabel',
                                    { name: member.container_name }
                                  )}
                                  title={t(
                                    'serviceDetail.cluster.promoteTitle'
                                  )}
                                  onClick={() =>
                                    setMemberToPromote({
                                      id: member.id,
                                      container_name: member.container_name,
                                    })
                                  }
                                >
                                  <ArrowUpCircle className="h-4 w-4" />
                                </Button>
                              )}
                              {removable && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                  aria-label={t(
                                    'serviceDetail.cluster.removeAriaLabel',
                                    { name: member.container_name }
                                  )}
                                  onClick={() =>
                                    setMemberToRemove({
                                      id: member.id,
                                      container_name: member.container_name,
                                      role: member.role,
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}

            {/* Per-cluster live health panel — reads from pg_auto_failover monitor */}
            {service.service.topology === 'cluster' &&
              service.service.service_type === 'postgres' && (
                <ClusterHealthPanel serviceId={service.service.id} />
              )}

            {/* Resources: container runtime, live CPU/mem, applied limits */}
            <ServiceResourcesPanel
              serviceId={service.service.id}
              serviceName={service.service.name}
            />

            {/* The container's Docker healthcheck and its overrides */}
            <ServiceHealthcheckCard
              serviceId={service.service.id}
              serviceName={service.service.name}
              serviceStatus={service.service.status}
            />

            {/* Server TLS driven by backend ServiceCapabilities */}
            {((service.service.capabilities?.supports_server_tls ??
              isSqlEngine) ||
              (isSqlEngine &&
                Boolean(service.service.capabilities?.server_tls_reason))) && (
              <ServiceTlsCard
                serviceId={service.service.id}
                serviceName={service.service.name}
                serviceType={service.service.service_type}
                serviceStatus={service.service.status}
                supported={service.service.capabilities?.supports_server_tls}
                unsupportedReason={
                  service.service.capabilities?.server_tls_reason
                }
              />
            )}

            {/* Controlled Public TLS Gateway (DBaaS Phase 1A + 1B + 2) */}
            <ServicePublicEndpointCard
              serviceId={service.service.id}
              serviceName={service.service.name}
              serviceType={service.service.service_type}
              serviceStatus={service.service.status}
              supported={service.service.capabilities?.supports_public_endpoint}
              unsupportedReason={
                service.service.capabilities?.public_endpoint_reason
              }
            />

            {/* Database Branching (TTL) — strictly PostgreSQL & MariaDB */}
            <ServiceBranchesCard
              serviceId={service.service.id}
              serviceType={service.service.service_type}
              serviceStatus={service.service.status}
              supported={service.service.capabilities?.supports_branches}
              unsupportedReason={service.service.capabilities?.branches_reason}
            />

            {/* Engine-enforced Read-Only SQL & Schema Browser */}
            <ServiceReadonlySqlCard
              serviceId={service.service.id}
              serviceType={service.service.service_type}
              serviceStatus={service.service.status}
              supported={service.service.capabilities?.supports_readonly_sql}
              unsupportedReason={
                service.service.capabilities?.readonly_sql_reason
              }
              setupPath={service.service.capabilities?.readonly_sql_setup_path}
            />

            {/* WodenBase isolated HTTPS REST SQL & strictly read-only MCP panel */}
            {service.service.service_type === 'wodenbase' && (
              <ServiceWodenbaseEndpointsCard
                serviceId={service.service.id}
                serviceName={service.service.name}
                serviceType={service.service.service_type}
                currentParameters={service.current_parameters}
                onOpenEdit={() => setIsEditDialogOpen(true)}
              />
            )}

            {/* PostgREST Auto REST API & Edge HTTP SQL Gateway (DBaaS Phase 3A) */}
            <ServiceApiGatewayCard
              serviceId={service.service.id}
              serviceType={service.service.service_type}
              serviceStatus={service.service.status}
            />

            {/* PostgreSQL Performance & Index Advisor (DBaaS Phase 3B) */}
            <ServicePerformanceAdvisorCard
              serviceId={service.service.id}
              serviceType={service.service.service_type}
              serviceStatus={service.service.status}
            />

            {/* Backups Section */}
            <Card id={SERVICE_BACKUPS_ANCHOR} className="scroll-mt-20">
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5 min-w-0">
                    <CardTitle className="flex items-center gap-2">
                      <span>{t('serviceDetail.backups.title')}</span>
                      <Badge variant="outline">
                        {isLoadingBackups ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          (serviceBackupsData?.total ?? 0)
                        )}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      {t('serviceDetail.backups.description')}
                    </CardDescription>
                  </div>
                  {supportsBackupRestore && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-9 w-9"
                        aria-label={t('serviceDetail.backups.refreshAriaLabel')}
                        title={t('serviceDetail.backups.refreshAriaLabel')}
                        onClick={() => void refetchBackups()}
                        disabled={isFetchingBackups}
                      >
                        <RefreshCcw
                          className={cn(
                            'h-4 w-4',
                            isFetchingBackups && 'animate-spin'
                          )}
                        />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => setIsBackupDialogOpen(true)}
                      >
                        <HardDrive className="h-4 w-4" />
                        <span className="hidden sm:inline">
                          {t('serviceDetail.backups.triggerButton')}
                        </span>
                        <span className="sm:hidden">
                          {t('serviceDetail.backups.triggerButtonShort')}
                        </span>
                      </Button>
                      <ScheduleBackupsAction
                        serviceId={service.service.id}
                        state={backupSetupState}
                        sources={backupSources}
                      />
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!supportsBackupRestore ? (
                  <Callout tone="info">
                    {service.service.capabilities?.backup_restore_reason ??
                      (locale === 'zh-CN'
                        ? '当前服务类型暂未启用备份与恢复功能。'
                        : 'Backup and restore is not yet enabled for this service type.')}
                  </Callout>
                ) : isLoadingBackups ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span className="text-sm text-muted-foreground">
                      {t('serviceDetail.backups.loading')}
                    </span>
                  </div>
                ) : serviceBackups.length === 0 ? (
                  <ServiceBackupsEmpty
                    serviceId={service.service.id}
                    state={backupSetupState}
                    sources={backupSources}
                    onTriggerBackup={() => setIsBackupDialogOpen(true)}
                  />
                ) : (
                  <ul role="list" className="@container divide-y divide-border">
                    {paginatedBackups.map((backup) => {
                      const key =
                        backup.backup_id ||
                        String(backup.external_service_backup_id)
                      const state = backup.state || 'unknown'
                      const isCompleted = state === 'completed'
                      const isFailed = state === 'failed'
                      const isRunning =
                        state === 'running' || state === 'pending'

                      // Duration only when we have both endpoints. Sub-second
                      // backups render as `<1s` rather than `0s` so the user
                      // sees "yes, it really did finish".
                      const startedMs = new Date(backup.started_at).getTime()
                      const finishedMs = backup.finished_at
                        ? new Date(backup.finished_at).getTime()
                        : null
                      const durationLabel =
                        finishedMs && finishedMs > startedMs
                          ? formatShortDuration(finishedMs - startedMs, t)
                          : null

                      const linkTo = backup.backup_id
                        ? `/backups/s3-sources/${backup.s3_source_id}/backups/${backup.backup_id}`
                        : `/backups/s3-sources/${backup.s3_source_id}`

                      // All backups in this list belong to the current
                      // service, so the icon is the service type (postgres
                      // -> Database, mongodb -> Leaf, redis -> Server, …).
                      // Using `service.service.service_type` directly keeps
                      // the row in lock-step with the page header even when
                      // the backend hasn't surfaced an `engine` field on
                      // this entry yet (legacy rows).
                      const ServiceIcon = iconForServiceType(
                        service.service.service_type
                      )

                      return (
                        <li key={key}>
                          <Link
                            to={linkTo}
                            className="flex items-center gap-3 py-3 transition-colors hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md @md:gap-4 -mx-2 px-2"
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                              <ServiceIcon className="size-4 text-muted-foreground" />
                            </div>

                            {/* Title + meta. Lead with the human-readable
                              service/source line, secondary line packs the
                              actionable detail (exact time, duration, size,
                              short UUID, error preview). */}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                {/* Two groups that wrap whole, so every row
                                  breaks in the same place whatever its length. */}
                                <div className="flex min-w-0 items-center gap-2">
                                  <p className="truncate text-sm font-medium">
                                    <TimeAgo date={backup.started_at} />
                                  </p>
                                  <span
                                    className="hidden text-xs text-muted-foreground @md:inline"
                                    aria-hidden
                                  >
                                    ·
                                  </span>
                                  <span className="font-mono text-xs text-muted-foreground tabular-nums hidden @md:inline">
                                    {formatDate(
                                      backup.started_at,
                                      'dateTimeSeconds'
                                    ) || backup.started_at}
                                  </span>
                                </div>
                                <div className="flex basis-full items-center gap-2 @2xl:basis-auto">
                                  {backup.backup_type ? (
                                    <Badge
                                      variant="outline"
                                      className="text-xs"
                                    >
                                      {backupTypeLabel(backup.backup_type, t)}
                                    </Badge>
                                  ) : null}
                                  {isCompleted ? (
                                    <Badge
                                      variant="outline"
                                      className="gap-1 border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs"
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      {t(
                                        'serviceDetail.backups.state.completed'
                                      )}
                                    </Badge>
                                  ) : isRunning ? (
                                    <Badge
                                      variant="secondary"
                                      className="gap-1 text-xs"
                                    >
                                      <Radio className="h-3 w-3 animate-pulse" />
                                      {state === 'pending'
                                        ? t(
                                            'serviceDetail.backups.state.pending'
                                          )
                                        : t(
                                            'serviceDetail.backups.state.running'
                                          )}
                                    </Badge>
                                  ) : isFailed ? (
                                    <Badge
                                      variant="destructive"
                                      className="gap-1 text-xs"
                                    >
                                      <XCircle className="h-3 w-3" />
                                      {t('serviceDetail.backups.state.failed')}
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="text-xs"
                                    >
                                      {state}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                                <span className="truncate">
                                  {backup.s3_source_name}
                                </span>
                                {backup.size_bytes && backup.size_bytes > 0 ? (
                                  <span className="inline-flex items-center gap-1">
                                    <HardDrive className="h-3 w-3" />
                                    {fmtBytes(backup.size_bytes)}
                                  </span>
                                ) : null}
                                {durationLabel ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {durationLabel}
                                  </span>
                                ) : null}
                                {backup.backup_id ? (
                                  <span className="hidden font-mono @lg:inline">
                                    #{backup.backup_id.slice(0, 8)}
                                  </span>
                                ) : null}
                              </div>
                              {/* Error preview — only when the backup actually
                                failed. Hard-caps the rendered string at ~160
                                chars and clips with CSS `truncate` so a long
                                stack trace can't blow out the card width even
                                if a parent flex container forgets `min-w-0`.
                                Full message is on the BackupDetail page (and
                                surfaced via `title` on hover). */}
                              {isFailed && backup.error_message ? (
                                <p
                                  className="mt-1 truncate text-xs text-destructive"
                                  title={backup.error_message}
                                >
                                  {backup.error_message.length > 160
                                    ? `${backup.error_message.slice(0, 160)}…`
                                    : backup.error_message}
                                </p>
                              ) : null}
                            </div>

                            <Button
                              variant="ghost"
                              size="sm"
                              className="hidden gap-2 @md:flex"
                              tabIndex={-1}
                              asChild={false}
                            >
                              {t('serviceDetail.backups.viewButton')}
                              <ArrowLeft className="h-4 w-4 rotate-180" />
                            </Button>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {backupsTotalPages > 1 && (
                  <ResponsivePagination
                    className="mt-4"
                    page={backupsPage}
                    pageSize={BACKUPS_PAGE_SIZE}
                    total={serviceBackupsData?.total ?? 0}
                    totalPages={backupsTotalPages}
                    onPageChange={setBackupsPage}
                    ariaLabel={t('serviceDetail.backups.paginationAriaLabel')}
                  />
                )}
              </CardContent>
            </Card>

            {isPostgres && pgUpgrades && pgUpgrades.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ArrowUpCircle className="h-5 w-5" />
                    {t('serviceDetail.upgrades.title')}
                  </CardTitle>
                  <CardDescription>
                    {t('serviceDetail.upgrades.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {pgUpgrades.map((u) => {
                      const totalPhases = PG_UPGRADE_PHASES.length - 1 // exclude "completed"
                      const pct =
                        u.status === 'completed'
                          ? 100
                          : Math.round(
                              (phaseIndex(u.phase) / totalPhases) * 100
                            )
                      const statusVariant =
                        u.status === 'completed'
                          ? 'default'
                          : u.status === 'failed'
                            ? 'destructive'
                            : u.status === 'cancelled' ||
                                u.status === 'rolled_back'
                              ? 'secondary'
                              : 'outline'
                      const isActive = !isTerminal(u.status)
                      const phaseLabel = isPgUpgradePhase(u.phase)
                        ? getPgUpgradePhaseLabel(u.phase, t)
                        : u.phase
                      return (
                        <Link
                          key={u.id}
                          to={`/storage/${id}/upgrades/${u.id}`}
                          className="block rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-medium text-sm">
                                #{u.id}
                              </span>
                              <span className="text-sm text-muted-foreground truncate">
                                {u.from_version} → {u.to_version}
                              </span>
                              {isActive ? (
                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={statusVariant}
                                className="text-xs"
                              >
                                {pgUpgradeStatusLabel(u.status, t)}
                              </Badge>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                <TimeAgo date={u.created_at} />
                              </span>
                            </div>
                          </div>
                          {isActive ? (
                            <div className="mt-2">
                              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                <span className="truncate">
                                  {t('serviceDetail.upgrades.phaseLine', {
                                    phase: phaseLabel,
                                  })}
                                </span>
                                <span className="whitespace-nowrap ml-2">
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-1.5 bg-muted rounded overflow-hidden">
                                <div
                                  className="h-full bg-primary transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          ) : u.error_message ? (
                            <p className="mt-2 text-xs text-destructive line-clamp-2">
                              {u.error_message}
                            </p>
                          ) : null}
                        </Link>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </>
        }
        aside={
          <>
            {/* Service Configuration Section */}
            <Card>
              <CardHeader>
                <CardTitle>{t('serviceDetail.config.title')}</CardTitle>
                <CardDescription>
                  {t('serviceDetail.config.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {service.current_parameters &&
                Object.keys(service.current_parameters).length > 0 ? (
                  <dl className="divide-y divide-border">
                    {Object.entries(service.current_parameters)
                      .filter(([key]) => {
                        if (key === 'rest_encrypt_key') return false
                        const params = service.current_parameters
                        const isFlagEnabled = (raw: unknown): boolean =>
                          raw === true ||
                          (typeof raw === 'string' &&
                            raw.trim().toLowerCase() === 'true')
                        if (
                          key === 'rest_api_key' &&
                          !isFlagEnabled(params?.enable_rest)
                        ) {
                          return false
                        }
                        if (
                          key === 'mcp_api_key' &&
                          !isFlagEnabled(params?.enable_mcp)
                        ) {
                          return false
                        }
                        return true
                      })
                      .map(([key, value]) => {
                        const isSensitive =
                          service.sensitive_parameters?.includes(key) ?? false
                        const revealScope = parameterRevealScope
                        const revealedParameter = revealedParameters[key]
                        const revealedValue = credentialValueForScope(
                          revealedParameter,
                          revealScope
                        )
                        const isVisible =
                          visibleParameters.has(key) &&
                          revealedValue !== undefined
                        const isRevealing =
                          revealingParameters[key]?.scope === revealScope
                        // Coerce non-primitive values to a JSON string so a
                        // future structured sub-block (`resources`, etc.)
                        // doesn't crash the page with "Objects are not valid
                        // as a React child". Primitives render unchanged.
                        const safeValue =
                          value != null && typeof value === 'object'
                            ? JSON.stringify(value)
                            : value
                        const displayValue = isSensitive
                          ? isVisible
                            ? (revealedValue ?? maskValue(safeValue))
                            : maskValue(safeValue)
                          : safeValue
                        const hasValue = Boolean(safeValue)

                        return (
                          <div
                            key={key}
                            className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4"
                          >
                            <dt className="text-sm font-medium text-foreground">
                              {localizeServiceFieldLabel(
                                service.service.service_type,
                                key,
                                key
                                  .replace(/_/g, ' ')
                                  .replace(/\b\w/g, (char) =>
                                    char.toUpperCase()
                                  ),
                                t
                              )}
                            </dt>
                            <dd className="flex min-w-0 items-center gap-2 sm:col-span-2">
                              <span className="min-w-0 flex-1 break-all font-mono text-sm text-muted-foreground tabular-nums">
                                {hasValue ? (
                                  displayValue
                                ) : (
                                  <span className="italic">
                                    {t('serviceDetail.config.notSet')}
                                  </span>
                                )}
                              </span>
                              {hasValue && isSensitive && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 shrink-0"
                                  disabled={isRevealing}
                                  onClick={async () => {
                                    if (isVisible) {
                                      parameterRevealGuard.current.cancel(key)
                                      setVisibleParameters((prev) => {
                                        const next = new Set(prev)
                                        next.delete(key)
                                        return next
                                      })
                                      setRevealedParameters((prev) => {
                                        const next = { ...prev }
                                        delete next[key]
                                        return next
                                      })
                                      return
                                    }

                                    const requestToken = crypto.randomUUID()
                                    const revealRequest =
                                      parameterRevealGuard.current.begin(key)
                                    setRevealingParameters((prev) => ({
                                      ...prev,
                                      [key]: {
                                        token: requestToken,
                                        scope: revealScope,
                                      },
                                    }))
                                    try {
                                      const response =
                                        await revealServiceParameter({
                                          path: {
                                            id: service.service.id,
                                            param_name: key,
                                          },
                                          throwOnError: true,
                                        })
                                      if (
                                        !parameterRevealGuard.current.isCurrent(
                                          key,
                                          revealRequest
                                        )
                                      ) {
                                        return
                                      }
                                      setRevealedParameters((prev) => ({
                                        ...prev,
                                        [key]: {
                                          value: response.data.value,
                                          scope: revealScope,
                                        },
                                      }))
                                      setVisibleParameters((prev) => {
                                        const next = new Set(prev)
                                        next.add(key)
                                        return next
                                      })
                                    } catch {
                                      toast.error(
                                        t('serviceDetail.config.revealFailed', {
                                          name: key.replace(/_/g, ' '),
                                        })
                                      )
                                    } finally {
                                      if (
                                        parameterRevealGuard.current.finish(
                                          key,
                                          revealRequest
                                        )
                                      ) {
                                        setRevealingParameters((prev) => {
                                          if (
                                            prev[key]?.token !== requestToken
                                          ) {
                                            return prev
                                          }
                                          const next = { ...prev }
                                          delete next[key]
                                          return next
                                        })
                                      }
                                    }
                                  }}
                                  title={
                                    isVisible
                                      ? t('serviceDetail.config.hideValue')
                                      : t('serviceDetail.config.revealValue')
                                  }
                                >
                                  {isRevealing ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : isVisible ? (
                                    <EyeOff className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </Button>
                              )}
                              {hasValue && (!isSensitive || isVisible) && (
                                <CopyAction
                                  value={
                                    isSensitive
                                      ? (revealedValue ?? '')
                                      : String(safeValue ?? '')
                                  }
                                  minimal
                                  className="h-8 w-8 shrink-0"
                                />
                              )}
                            </dd>
                          </div>
                        )
                      }
                    )}
                  </dl>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    {t('serviceDetail.config.noParameters')}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Environment Variables Section */}
            <Card>
              <CardHeader>
                <CardTitle>{t('serviceDetail.envVars.title')}</CardTitle>
                <CardDescription>
                  {t('serviceDetail.envVars.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {envVarsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span className="text-sm text-muted-foreground">
                      {t('serviceDetail.envVars.loading')}
                    </span>
                  </div>
                ) : envVarsError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {t('serviceDetail.envVars.loadFailed')}
                    </p>
                  </div>
                ) : envVars ? (
                  <>
                    <EnvVariablesDisplay
                      key={id}
                      variables={envVars}
                      showCopy={true}
                      showMaskToggle={true}
                      defaultMasked={true}
                      maxHeight="20rem"
                      reveal={async () =>
                        (
                          await revealServiceEnvironmentVariables({
                            path: { id: parseInt(id!) },
                            throwOnError: true,
                          })
                        ).data
                      }
                    />
                    <p className="text-xs text-muted-foreground text-center mt-3">
                      {t('serviceDetail.envVars.footerHint')}
                    </p>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </>
        }
      />

      <Dialog open={isStopDialogOpen} onOpenChange={setIsStopDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('serviceDetail.stopDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('serviceDetail.stopDialog.descriptionPrefix')}{' '}
              <span className="font-medium text-foreground">
                {service.service.name}
              </span>
              {t('serviceDetail.stopDialog.descriptionSuffix')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsStopDialogOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleStop}
              busy={stopService.isPending}
              busyLabel={t('serviceDetail.stopDialog.stopping')}
            >
              {t('serviceDetail.stopDialog.confirmButton')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        resourceType={t('serviceDetail.delete.serviceResourceType')}
        resourceName={service.service.name}
        requireTypedName
        consequences={t('serviceDetail.delete.serviceConsequences')}
        isPending={deleteService.isPending}
        onConfirm={handleDelete}
      />

      <ConfirmDeleteDialog
        open={memberToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null)
        }}
        resourceType={t('serviceDetail.removeMember.resourceType')}
        resourceName={memberToRemove?.container_name ?? ''}
        verb={t('serviceDetail.removeMember.verb')}
        consequences={
          <>
            {t('serviceDetail.removeMember.consequencesPrefix', {
              serviceName: service.service.name,
            })}{' '}
            <span className="font-mono">pg_autoctl drop node</span>{' '}
            {t('serviceDetail.removeMember.consequencesSuffix')}
          </>
        }
        isPending={removeMember.isPending}
        onConfirm={() => {
          if (memberToRemove)
            removeMember.mutate({
              serviceId: parseInt(id!),
              memberId: memberToRemove.id,
            })
        }}
      />

      <Dialog
        open={!!memberToPromote}
        onOpenChange={(open) => {
          if (!open) setMemberToPromote(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('serviceDetail.promoteDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('serviceDetail.promoteDialog.descriptionPrefix')}{' '}
              <span className="font-mono text-foreground">
                {memberToPromote?.container_name}
              </span>{' '}
              {t('serviceDetail.promoteDialog.descriptionSuffix')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMemberToPromote(null)}
              disabled={promoteMember.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() =>
                memberToPromote &&
                promoteMember.mutate({
                  serviceId: parseInt(id!),
                  memberId: memberToPromote.id,
                })
              }
              busy={promoteMember.isPending}
              busyLabel={t('serviceDetail.promoteDialog.promoting')}
            >
              {t('serviceDetail.promoteDialog.confirmButton')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UpgradeServiceDialog
        open={isUpgradeDialogOpen}
        onOpenChange={setIsUpgradeDialogOpen}
        serviceId={parseInt(id!)}
        serviceName={service.service.name}
        currentImage={service.current_parameters?.docker_image || undefined}
        serviceType={service.service.service_type}
        onSuccess={() => refetch()}
      />

      <MigrateS3Dialog
        open={isMigrateS3DialogOpen}
        onOpenChange={setIsMigrateS3DialogOpen}
        serviceId={parseInt(id!)}
        serviceName={service.service.name}
        onSuccess={() => refetch()}
      />

      <MajorUpgradeDialog
        open={isMajorUpgradeDialogOpen}
        onOpenChange={setIsMajorUpgradeDialogOpen}
        serviceId={parseInt(id!)}
        serviceName={service.service.name}
        currentImage={service.current_parameters?.docker_image || ''}
      />

      <EditServiceDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        service={service.service}
        currentParameters={service.current_parameters}
        onSuccess={() => {
          clearParameterReveals()
          refetch()
          queryClient.invalidateQueries({
            queryKey: getServiceOptions({
              path: { id: parseInt(id!) },
            }).queryKey,
          })
        }}
      />

      <TriggerBackupDialog
        open={isBackupDialogOpen}
        onOpenChange={setIsBackupDialogOpen}
        serviceId={parseInt(id!)}
        serviceName={service.service.name}
        onSuccess={() => {
          // Reload the service so any status transition (e.g. "backing_up")
          // shows immediately, this service's Backups card (the enqueue
          // already inserted a `pending` row, which then polls to a terminal
          // state), plus the S3 source list and every per-source index.
          refetch()
          queryClient.invalidateQueries({
            queryKey: externalServiceBackupsQueryKey(parseInt(id!)),
          })
          queryClient.invalidateQueries({
            queryKey: getServiceOptions({
              path: { id: parseInt(id!) },
            }).queryKey,
          })
          queryClient.invalidateQueries({
            predicate: (query) => {
              const key = query.queryKey[0] as { _id?: string } | undefined
              return (
                key?._id === 'listSourceBackups' || key?._id === 'listS3Sources'
              )
            },
          })
        }}
      />
    </>
  )
}

/** What linking gives a project, worded for this service's engine. */
function LinkedResourceNote({ serviceType }: { serviceType: string }) {
  const { t } = useI18n()
  const copy = linkedResourceCopy(serviceType, t)
  return (
    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
      {copy.lead}{' '}
      {copy.example ? (
        <>
          <code className="rounded bg-muted px-1 py-0.5 font-mono">
            {copy.example}
          </code>{' '}
        </>
      ) : null}
      {copy.trail}
    </p>
  )
}

function MemberProgressLine({ member }: { member: MemberProgressInput }) {
  const { t } = useI18n()
  const progress = memberProgress(member, t)
  if (!progress) return null
  return (
    <p
      className={
        progress.tone === 'error'
          ? 'text-xs text-destructive break-words'
          : 'text-xs text-muted-foreground'
      }
    >
      {progress.text}
    </p>
  )
}
