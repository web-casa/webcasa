// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  cancelDomainOrderMutation,
  createOrRecreateOrderMutation,
  finalizeOrderMutation,
  getDomainByIdOptions,
  getDomainOrderOptions,
  getEnvironmentsOptions,
  getHttpChallengeDebugOptions,
  getProjectsInfiniteOptions,
  getPublicIpOptions,
  getVisibleCustomDomainByHostnameOptions,
  listCustomDomainsForProjectOptions,
  listDnsProvidersOptions as listProvidersOptions,
  listRenewalAttemptsOptions,
  reassignProjectCustomDomainMutation,
  renewDomainMutation,
  setupDnsChallengeMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { DomainCertificateSettingsPanel } from '@/components/domains/DomainCertificateSettingsPanel'
import type { DnsProviderResponse } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ReadFailure } from '@/components/ui/read-failure'
import { isVerifiedNotFound } from '@/lib/read-failure'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import {
  isDomainDetailQuery,
  refreshDomainDetail,
} from '@/pages/domain-detail-queries'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import {
  formatExpiryRemaining,
  formatUTCDate,
  type ExpiryRemaining,
} from '@/lib/date'
import {
  STATUS_ACTIVE_RENEWAL_FAILED,
  type FailedRetryAction,
  domainRefetchInterval,
  failedRetryAction,
  isIssuanceInFlight,
  isServingCert,
  isTerminalOrderStatus,
  orderRefetchInterval,
} from '@/lib/domain-status'
import {
  selectCustomDomainLookup,
  selectDomainOrder,
} from '@/lib/empty-state-selectors'
import {
  useIsFetching,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { formatDistanceToNowStrict } from 'date-fns'
import {
  renewalAttemptOutcomeLabel,
  renewalAttemptOutcomeVariant,
  renewalAttemptStageLabel,
  renewalAttemptTone,
} from '@/lib/renewal-attempts'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  History,
  Info,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Shield,
  Settings2,
  Wand2,
  XCircle,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

type ChallengeData = {
  challenge_type: 'dns-01' | 'http-01'
  dns_txt_records: { name: string; value: string }[]
  key_authorization: string
  token: string
  validation_url: string
  temps_dns_cleanup?: { records: { name: string; value: string }[] }
}

const DOMAIN_AND_ORDER_STATUS_KEYS: Record<string, TranslationKey> = {
  active: 'domainDetail.status.active',
  [STATUS_ACTIVE_RENEWAL_FAILED]: 'domainDetail.status.activeRenewalFailed',
  pending: 'domainDetail.status.pending',
  pending_dns: 'domainDetail.status.pendingDns',
  pending_http: 'domainDetail.status.pendingHttp',
  challenge_requested: 'domainDetail.status.challengeRequested',
  processing: 'domainDetail.status.processing',
  failed: 'domainDetail.status.failed',
  valid: 'domainDetail.status.valid',
  ready: 'domainDetail.status.ready',
  invalid: 'domainDetail.status.invalid',
  cancelled: 'domainDetail.status.cancelled',
  revoked: 'domainDetail.status.revoked',
  deactivated: 'domainDetail.status.deactivated',
}

function formatStatusLabel(status: string, t: TranslateFn): string {
  const key = DOMAIN_AND_ORDER_STATUS_KEYS[status]
  return key ? t(key) : status
}

function formatShortDuration(
  remaining: ExpiryRemaining,
  t: TranslateFn
): string {
  if (remaining.totalHours < 1) {
    const minutes = parseInt(remaining.short, 10)
    return t('domainDetail.duration.minutes', {
      count: Number.isFinite(minutes) ? minutes : 1,
    })
  }
  if (remaining.totalHours < 48) {
    return t('domainDetail.duration.hours', { count: remaining.totalHours })
  }
  const remainderHours = remaining.totalHours - remaining.totalDays * 24
  if (remainderHours === 0) {
    return t('domainDetail.duration.days', { count: remaining.totalDays })
  }
  return t('domainDetail.duration.daysHours', {
    days: remaining.totalDays,
    hours: remainderHours,
  })
}

export function DomainDetail() {
  const { t, tPlural, formatDate } = useI18n()
  const { id } = useParams<{ id: string }>()
  const { setBreadcrumbs } = useBreadcrumbs()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedDnsProvider, setSelectedDnsProvider] = useState<string>('')
  const [isReassignOpen, setIsReassignOpen] = useState(false)
  const [isClearCleanupOpen, setIsClearCleanupOpen] = useState(false)
  const [targetProjectId, setTargetProjectId] = useState('')
  const [targetEnvironmentId, setTargetEnvironmentId] = useState('')

  const domainQueryKey = getDomainByIdOptions({
    path: { domain: Number(id) },
  }).queryKey
  const orderQueryKey = getDomainOrderOptions({
    path: { domain_id: Number(id) },
  }).queryKey

  const domainQuery = useQuery({
    ...getDomainByIdOptions({ path: { domain: Number(id) } }),
    enabled: !!id,
    retry: false,
    // The backend moves a domain between statuses on its own (a failed
    // validation flips it to `failed` while the page still shows
    // `challenge_requested`). Poll while issuance is in flight; the interval
    // is `false` for settled statuses, so polling stops by itself.
    refetchInterval: (query) => {
      const currentOrder = queryClient.getQueryData(
        getDomainOrderOptions({ path: { domain_id: Number(id) } }).queryKey
      )?.order
      const renewing =
        currentOrder &&
        currentOrder.status !== 'valid' &&
        !isTerminalOrderStatus(currentOrder.status)
      return domainRefetchInterval(
        renewing ? 'processing' : query.state.data?.status,
        query.state.dataUpdateCount
      )
    },
  })
  const domain = domainQuery.data

  const assignmentOptions = getVisibleCustomDomainByHostnameOptions({
    path: { hostname: domain?.domain || '' },
  })
  // `null` once loaded means the hostname is not attached to any project.
  const assignmentQuery = useQuery({
    ...assignmentOptions,
    select: selectCustomDomainLookup,
    enabled: !!domain?.domain,
    retry: false,
  })

  const projectsInfiniteBase = getProjectsInfiniteOptions({
    query: { per_page: 100 },
  })
  const projectsQuery = useInfiniteQuery({
    queryKey: projectsInfiniteBase.queryKey,
    queryFn: projectsInfiniteBase.queryFn,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.page * lastPage.per_page
      return loaded < lastPage.total ? lastPage.page + 1 : undefined
    },
    enabled: isReassignOpen && !!assignmentQuery.data,
  })

  const selectedTargetProjectId = Number(targetProjectId)
  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({
      path: { project_id: selectedTargetProjectId || 0 },
    }),
    enabled: isReassignOpen && selectedTargetProjectId > 0,
  })

  const targetProjects = (projectsQuery.data?.pages ?? [])
    .flatMap((page) => page.projects)
    .filter((project) => project.id !== assignmentQuery.data?.project_id)
  const targetProject = targetProjects.find(
    (project) => project.id === selectedTargetProjectId
  )
  const targetEnvironment = environmentsQuery.data?.find(
    (environment) => environment.id === Number(targetEnvironmentId)
  )

  const reassignDomain = useMutation({
    ...reassignProjectCustomDomainMutation(),
    meta: { errorTitle: t('domainDetail.errorTitle.moveDomain') },
    onSuccess: async () => {
      const sourceProjectId = assignmentQuery.data?.project_id
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: domainQueryKey }),
        queryClient.invalidateQueries({ queryKey: assignmentOptions.queryKey }),
        ...(sourceProjectId
          ? [
              queryClient.invalidateQueries({
                queryKey: listCustomDomainsForProjectOptions({
                  path: { project_id: sourceProjectId },
                }).queryKey,
              }),
            ]
          : []),
        ...(targetProject
          ? [
              queryClient.invalidateQueries({
                queryKey: listCustomDomainsForProjectOptions({
                  path: { project_id: targetProject.id },
                }).queryKey,
              }),
            ]
          : []),
      ])
      toast.success(
        t('domainDetail.toast.moved', {
          domain: domain?.domain ?? t('domainDetail.fallbackDomainName'),
        })
      )
      setIsReassignOpen(false)
      if (targetProject) {
        navigate(`/projects/${targetProject.slug}/domains`)
      }
    },
  })

  const resetReassignment = () => {
    setTargetProjectId('')
    setTargetEnvironmentId('')
  }

  const handleReassignmentOpenChange = (open: boolean) => {
    if (reassignDomain.isPending) return
    setIsReassignOpen(open)
    if (!open) resetReassignment()
  }

  const handleReassignDomain = () => {
    const assignment = assignmentQuery.data
    const environmentId = Number(targetEnvironmentId)
    if (!assignment || !targetProject || !environmentId) return

    reassignDomain.mutate({
      path: {
        source_project_id: assignment.project_id,
        domain_id: assignment.id,
      },
      body: {
        target_project_id: targetProject.id,
        target_environment_id: environmentId,
      },
    })
  }

  const orderRequired = !!domain
  const orderQuery = useQuery({
    ...getDomainOrderOptions({ path: { domain_id: Number(id) } }),
    // Renewals keep serving the existing certificate, so an active domain may
    // still have an order that needs validation.
    enabled: orderRequired,
    // `null` once loaded means the domain has no ACME order (not an error).
    select: selectDomainOrder,
    retry: false,
    // The order carries the per-authorization error. It follows the domain's
    // polling and keeps going until the order itself has settled, so a domain
    // seen as `failed` between two order reads never sits beside a stale
    // `pending` order.
    refetchInterval: (query) =>
      orderRefetchInterval(
        query.state.data?.order &&
          query.state.data.order.status !== 'valid' &&
          !isTerminalOrderStatus(query.state.data.order.status) &&
          isServingCert(domain?.status)
          ? 'processing'
          : domain?.status,
        // `state.data` is the raw response, ahead of `select`.
        query.state.data?.order?.status,
        query.state.dataUpdateCount,
        // The domain stops polling when it settles, so its last read is the
        // moment it was seen settled; the order's own last read, relative to
        // that, is how long the catch-up has been running.
        query.state.dataUpdatedAt -
          (queryClient.getQueryState(domainQueryKey)?.dataUpdatedAt ?? 0)
      ),
  })

  const order = orderQuery.data ?? undefined
  const cleanupReceipt =
    order?.status === 'valid'
      ? (order.authorizations as ChallengeData | undefined)?.temps_dns_cleanup
      : undefined
  const pendingOrder =
    order && order.status !== 'valid' && !isTerminalOrderStatus(order.status)
  const pendingMethod = pendingOrder
    ? (order.authorizations as ChallengeData | undefined)?.challenge_type
    : undefined

  // A pending order may use a different method than the currently serving
  // certificate. Always render instructions for the order being validated.
  const KNOWN_METHODS = ['dns-01', 'http-01'] as const
  type KnownMethod = (typeof KNOWN_METHODS)[number]
  const isKnownMethod = (m?: string | null): m is KnownMethod =>
    !!m && (KNOWN_METHODS as readonly string[]).includes(m)
  const effectiveMethod: KnownMethod | undefined = isKnownMethod(pendingMethod)
    ? pendingMethod
    : isKnownMethod(domain?.verification_method)
      ? domain?.verification_method
      : undefined

  const { data: httpDebugInfo } = useQuery({
    ...getHttpChallengeDebugOptions({
      path: { domain: domain?.domain || '' },
    }),
    enabled:
      !!domain?.domain &&
      effectiveMethod === 'http-01' &&
      (pendingOrder ||
        domain?.status === 'challenge_requested' ||
        domain?.status === 'pending' ||
        domain?.status === 'pending_http'),
    retry: false,
  })

  const { data: publicIpData } = useQuery({
    ...getPublicIpOptions(),
    enabled:
      !!domain &&
      effectiveMethod === 'http-01' &&
      (pendingOrder ||
        domain?.status === 'challenge_requested' ||
        domain?.status === 'pending' ||
        domain?.status === 'pending_http'),
  })

  const dnsProvidersQuery = useQuery({
    ...listProvidersOptions(),
    enabled:
      !!domain &&
      effectiveMethod === 'dns-01' &&
      (pendingOrder ||
        domain?.status === 'challenge_requested' ||
        domain?.status === 'pending_dns' ||
        domain?.status === 'pending'),
  })

  // A serving certificate can have a pending renewal. Require a successful
  // order read before offering mutations that could replace that order.
  const orderReadFailed = orderRequired && orderQuery.isError
  const orderKnown = !orderRequired || orderQuery.isSuccess
  // A certificate domain is always Temps's to manage: a tunnel elsewhere, or
  // a console opened through Cloudflare, does not take it over.
  const canManageCertificates =
    domainQuery.isSuccess && orderKnown && !orderReadFailed

  const fetchingCount = useIsFetching({
    predicate: (q) => isDomainDetailQuery(q.queryKey),
  })
  const isRefreshing = fetchingCount > 0

  const refreshAll = (opts?: { clearOrder?: boolean }) =>
    refreshDomainDetail(queryClient, {
      clearOrder: opts?.clearOrder ? orderQueryKey : undefined,
    })

  useEffect(() => {
    if (domain) {
      setBreadcrumbs([
        { label: t('domainDetail.breadcrumbParent'), href: '/domains' },
        { label: domain.domain },
      ])
    }
  }, [setBreadcrumbs, domain, t])

  usePageTitle(
    domain
      ? t('domainDetail.pageTitle', { domain: domain.domain })
      : t('domainDetail.pageTitleFallback')
  )

  // Tell the operator when a certificate they were waiting on lands, even if
  // they never saw the intermediate statuses.
  const previousStatus = useRef<string | undefined>(undefined)
  const currentStatus = domain?.status
  useEffect(() => {
    if (
      currentStatus === 'active' &&
      isIssuanceInFlight(previousStatus.current)
    ) {
      toast.success(t('domainDetail.toast.certActive'))
    }
    previousStatus.current = currentStatus
  }, [currentStatus, t])

  // A failed mutation usually leaves the backend in a new state (a failed
  // validation sets `failed` and `last_error`), so re-read instead of keeping
  // the status the page was showing before the attempt.
  //
  // Registered through `onSettled`, never `onError`: a mutation's own `onError`
  // replaces the app-wide error toast, and a refusal the server did not store
  // on the domain (a limit, an operation already running) would go unannounced.
  const refreshWhenFailed = async (_data: unknown, error: unknown) => {
    if (error) await refreshAll()
  }

  const createOrder = useMutation({
    ...createOrRecreateOrderMutation(),
    meta: { errorTitle: t('domainDetail.errorTitle.createOrder') },
    onSuccess: async () => {
      toast.success(t('domainDetail.toast.orderCreated'))
      await refreshAll()
    },
    onSettled: refreshWhenFailed,
  })

  const finalizeOrder = useMutation({
    ...finalizeOrderMutation(),
    meta: {
      errorTitle: cleanupReceipt
        ? t('domainDetail.errorTitle.cleanupDns')
        : t('domainDetail.errorTitle.verifyDns'),
    },
    // A failed verification changes server state (the domain moves to `failed`
    // with the error, and the CA may invalidate the order). Refetch right away
    // so the page does not keep showing `challenge_requested` until a reload.
    // A failed validation is returned as an error, so `onSuccess` never runs.
    onSettled: refreshWhenFailed,
    onSuccess: async () => {
      toast.success(
        cleanupReceipt
          ? t('domainDetail.toast.dnsCleanupCompleted')
          : t('domainDetail.toast.dnsVerified')
      )
      // The domain query keeps polling while issuance is in flight and the
      // effect above announces the active certificate.
      await refreshAll()
    },
  })

  const cancelOrder = useMutation({
    ...cancelDomainOrderMutation(),
    meta: { errorTitle: t('domainDetail.errorTitle.cancelOrder') },
    onSuccess: async () => {
      toast.success(
        cleanupReceipt
          ? t('domainDetail.toast.cleanupCleared')
          : t('domainDetail.toast.orderCancelledStartOver')
      )
      setIsClearCleanupOpen(false)
      await refreshAll({ clearOrder: true })
    },
  })

  const renewDomain = useMutation({
    ...renewDomainMutation(),
    meta: { errorTitle: t('domainDetail.errorTitle.renewCert') },
    onSuccess: async (data) => {
      const response = data as any
      if (response?.txt_records && response.txt_records.length > 0) {
        toast.success(t('domainDetail.toast.renewalOrderCreated'), {
          duration: 6000,
        })
      } else if (response?.Complete) {
        toast.success(t('domainDetail.toast.certRenewed'))
      } else {
        toast.success(t('domainDetail.toast.renewalInitiated'))
      }
      await refreshAll()
    },
    onSettled: refreshWhenFailed,
  })

  const setupDns = useMutation({
    ...setupDnsChallengeMutation(),
    meta: { errorTitle: t('domainDetail.errorTitle.setupDns') },
    onSuccess: async (data) => {
      if (data.success) {
        toast.success(data.message)
      } else {
        toast.warning(data.message)
      }
      data.results.forEach((result) => {
        if (!result.success) {
          toast.error(`${result.name}: ${result.message}`)
        }
      })
      await refreshAll()
    },
    onSettled: refreshWhenFailed,
  })

  const handleCreateOrder = () => {
    if (!domain) return
    createOrder.mutate({ path: { domain_id: domain.id } })
  }

  const handleCompleteDns = () => {
    if (!domain) return
    finalizeOrder.mutate({ path: { domain_id: domain.id } })
  }

  const handleSetupDnsRecords = async () => {
    if (!domain || !selectedDnsProvider) return
    await setupDns.mutateAsync({
      path: { domain_id: domain.id },
      body: { dns_provider_id: parseInt(selectedDnsProvider, 10) },
    })
  }

  const handleCancelOrder = () => {
    if (!domain) return
    toast.promise(cancelOrder.mutateAsync({ path: { domain_id: domain.id } }), {
      loading: t('domainDetail.toast.cancellingOrder'),
      success: t('domainDetail.toast.orderCancelled'),
    })
  }

  const handleRenewDomain = async () => {
    if (!domain) return
    const loadingToast = toast.loading(
      domain.verification_method === 'dns-01'
        ? t('domainDetail.toast.creatingRenewalOrder')
        : t('domainDetail.toast.renewingCert')
    )
    try {
      await renewDomain.mutateAsync({ path: { domain: domain.domain } })
    } catch {
      // handled by meta.errorTitle
    } finally {
      toast.dismiss(loadingToast)
    }
  }

  const isExpiringSoon = (expirationTime?: string | null) => {
    if (!expirationTime) return false
    const expirationDate = new Date(expirationTime)
    const now = new Date()
    const daysUntilExpiration = Math.ceil(
      (expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    )
    return daysUntilExpiration <= 15
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'active':
      case 'valid':
        return 'default' as const
      case STATUS_ACTIVE_RENEWAL_FAILED:
        return 'warning' as const
      case 'pending':
      case 'processing':
        return 'secondary' as const
      case 'failed':
      case 'invalid':
        return 'destructive' as const
      default:
        return 'outline' as const
    }
  }

  if (domainQuery.isPending && !domain) {
    return (
      <div className="flex-1 overflow-auto">
        <div
          role="status"
          className="space-y-4 p-6"
          aria-label={t('domainDetail.loadingAria')}
          aria-busy="true"
        >
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    )
  }

  if (!domain) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
          {isVerifiedNotFound(domainQuery.error) ? (
            <Alert variant="warning">
              <AlertTriangle className="size-4" />
              <AlertTitle>{t('domainDetail.notFound.title')}</AlertTitle>
              <AlertDescription>
                {t('domainDetail.notFound.description')}
              </AlertDescription>
            </Alert>
          ) : (
            <ReadFailure
              resource={t('domainDetail.resource.domain')}
              error={domainQuery.error}
              onRetry={() => domainQuery.refetch()}
              retrying={domainQuery.isFetching}
            />
          )}
          <Button className="mt-4" onClick={() => navigate('/domains')}>
            <ArrowLeft className="mr-2 size-4" />
            {t('domainDetail.backToDomains')}
          </Button>
        </div>
      </div>
    )
  }

  // Terminal ACME order states (per RFC 8555): cancelled, invalid, revoked, deactivated.
  // When the order is in any of these, no further action is possible on it — the user
  // must create a new order. Treat the order as "absent" for UI gating purposes so we
  // don't strand the user with hidden actions.
  const isOrderTerminal = !!order && isTerminalOrderStatus(order.status)
  const activeOrder = pendingOrder ? order : undefined

  const challengeData = activeOrder?.authorizations as ChallengeData | undefined

  const dnsTxtRecords = challengeData?.dns_txt_records || []
  const hasDnsValues = dnsTxtRecords.length > 0
  const hasHttpChallenge =
    !!activeOrder && effectiveMethod === 'http-01' && !!challengeData

  const isPendingState =
    domain.status === 'challenge_requested' ||
    domain.status === 'pending_dns' ||
    domain.status === 'pending_http' ||
    domain.status === 'pending' ||
    (isServingCert(domain.status) && !!activeOrder)

  // The user can (re)create an order when the domain is awaiting issuance and either
  // no order exists or the existing order is in a terminal state.
  const canCreateOrder =
    isPendingState && !activeOrder && orderKnown && !orderReadFailed

  // Renew is meaningful for any ACME-issued certificate. DNS-01 renewals
  // require the user to re-add TXT records, so we expose it as "Start renewal"
  // instead of "Renew". Legacy/unknown values (e.g. "acme") are treated as
  // auto-renewable since the backend resolves the challenge type.
  const canRenew =
    canManageCertificates && !!domain.verification_method && !cleanupReceipt
  const renewLabel =
    domain.verification_method === 'dns-01'
      ? t('domainDetail.actions.startRenewal')
      : t('domainDetail.actions.renewCertificate')
  const domainStatusLabel = formatStatusLabel(domain.status, t)
  const orderStatusLabel = order ? formatStatusLabel(order.status, t) : ''

  const CurrentVariant = (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <Card>
          <div className="p-6 space-y-4">
            {domain.status === STATUS_ACTIVE_RENEWAL_FAILED && (
              <Alert variant="warning">
                <AlertTriangle className="size-4" />
                <AlertTitle>{t('domainDetail.renewalFailed.title')}</AlertTitle>
                <AlertDescription>
                  {t('domainDetail.renewalFailed.description')}
                  {domain.last_error
                    ? ` ${t('domainDetail.renewalFailed.lastError', { error: domain.last_error })}`
                    : ''}
                </AlertDescription>
              </Alert>
            )}

            {isServingCert(domain.status) && (
              <ActiveCertificateInner
                domain={domain}
                onRenew={canRenew ? handleRenewDomain : undefined}
                renewLabel={renewLabel}
                renewing={renewDomain.isPending}
                withHeader
              />
            )}

            {cleanupReceipt && (
              <Alert variant="warning">
                <AlertTriangle className="size-4" />
                <AlertTitle>{t('domainDetail.cleanup.title')}</AlertTitle>
                <AlertDescription className="space-y-3">
                  <p>{t('domainDetail.cleanup.description')}</p>
                  {Array.isArray(cleanupReceipt.records) && (
                    <ul className="space-y-1 text-xs">
                      {cleanupReceipt.records.map((record, index) => (
                        <li key={index} className="break-all font-mono">
                          {record.name}: {record.value}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-disabled={
                        !canManageCertificates ||
                        finalizeOrder.isPending ||
                        cancelOrder.isPending
                      }
                      onClick={() => {
                        if (
                          canManageCertificates &&
                          !finalizeOrder.isPending &&
                          !cancelOrder.isPending
                        )
                          handleCompleteDns()
                      }}
                    >
                      {finalizeOrder.isPending
                        ? t('domainDetail.cleanup.cleaningUp')
                        : t('domainDetail.cleanup.retryButton')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-disabled={
                        !canManageCertificates ||
                        finalizeOrder.isPending ||
                        cancelOrder.isPending
                      }
                      onClick={() => {
                        if (
                          canManageCertificates &&
                          !finalizeOrder.isPending &&
                          !cancelOrder.isPending
                        )
                          setIsClearCleanupOpen(true)
                      }}
                    >
                      {t('domainDetail.cleanup.clearButton')}
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {isPendingState && effectiveMethod === 'dns-01' && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">
                    {t('domainDetail.dnsChallenge.title')}
                  </h2>
                  <Badge variant={getStatusBadgeVariant(domain.status)}>
                    {domainStatusLabel}
                  </Badge>
                </div>
                {!orderKnown || orderReadFailed ? (
                  <p className="text-sm text-muted-foreground">
                    {t('domainDetail.dnsChallenge.orderUnavailable')}
                  </p>
                ) : !activeOrder ? (
                  <div className="space-y-3 rounded-lg border border-gray-950/10 dark:border-white/10 p-4">
                    <p className="text-sm text-muted-foreground">
                      {isOrderTerminal
                        ? t('domainDetail.dnsChallenge.previousOrderEnded', {
                            status: orderStatusLabel,
                          })
                        : t('domainDetail.dnsChallenge.createOrderPrompt')}
                    </p>
                    <Button
                      onClick={handleCreateOrder}
                      disabled={!canManageCertificates || createOrder.isPending}
                    >
                      {createOrder.isPending ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          {t('domainDetail.actions.creating')}
                        </>
                      ) : (
                        <>
                          <Shield className="mr-2 size-4" />
                          {isOrderTerminal
                            ? t('domainDetail.actions.createNewOrder')
                            : t('domainDetail.actions.createOrder')}
                        </>
                      )}
                    </Button>
                  </div>
                ) : hasDnsValues ? (
                  <div className="overflow-hidden rounded-lg border border-gray-950/10 dark:border-white/10">
                    <InlineStepStrip
                      steps={[
                        {
                          label: tPlural(
                            dnsTxtRecords.length,
                            'domainDetail.dnsChallenge.stepAddRecord.one',
                            'domainDetail.dnsChallenge.stepAddRecord.other'
                          ),
                          state: 'current',
                        },
                        {
                          label: t('domainDetail.dnsChallenge.stepPropagation'),
                          state: 'upcoming',
                        },
                        {
                          label: t('domainDetail.dnsChallenge.stepVerify'),
                          state: 'upcoming',
                        },
                      ]}
                    />
                    <div className="space-y-4 border-t border-gray-950/5 dark:border-white/5 p-4">
                      <div>
                        <p className="text-sm font-medium">
                          {tPlural(
                            dnsTxtRecords.length,
                            'domainDetail.dnsChallenge.addTxtTitle.one',
                            'domainDetail.dnsChallenge.addTxtTitle.other'
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t('domainDetail.dnsChallenge.propagationNote')}
                          {dnsTxtRecords[0] && (
                            <>
                              {' '}
                              <a
                                href={`https://www.whatsmydns.net/#TXT/${dnsTxtRecords[0].name}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 underline text-foreground"
                              >
                                {t(
                                  'domainDetail.dnsChallenge.checkPropagation'
                                )}
                                <ExternalLink className="size-3" />
                              </a>
                            </>
                          )}
                        </p>
                      </div>
                      <DnsRecordsList
                        keyPrefix="current-main"
                        records={dnsTxtRecords}
                      />
                      <DnsAutoProvision
                        providers={dnsProvidersQuery.data ?? []}
                        loading={dnsProvidersQuery.isLoading}
                        failed={dnsProvidersQuery.isError}
                        retrying={dnsProvidersQuery.isFetching}
                        onRetry={() => dnsProvidersQuery.refetch()}
                        selectedProvider={selectedDnsProvider}
                        onProviderChange={setSelectedDnsProvider}
                        onSetup={handleSetupDnsRecords}
                        pending={setupDns.isPending}
                        canManage={canManageCertificates}
                      />
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          onClick={handleCompleteDns}
                          disabled={
                            finalizeOrder.isPending || !canManageCertificates
                          }
                        >
                          {finalizeOrder.isPending ? (
                            <>
                              <Loader2 className="mr-2 size-4 animate-spin" />
                              {t('domainDetail.actions.verifying')}
                            </>
                          ) : (
                            <>
                              <CheckCircle className="mr-2 size-4" />
                              {t('domainDetail.actions.verifyAndFinalize')}
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleCancelOrder}
                          disabled={!canManageCertificates}
                        >
                          <XCircle className="mr-2 size-4" />
                          {t('domainDetail.actions.cancelOrder')}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <Alert>
                    <Clock className="size-4" />
                    <AlertTitle>
                      {t('domainDetail.dnsChallenge.waitingTitle')}
                    </AlertTitle>
                    <AlertDescription>
                      {t('domainDetail.dnsChallenge.waitingDesc')}
                    </AlertDescription>
                  </Alert>
                )}
              </>
            )}

            {isPendingState && effectiveMethod === 'http-01' && (
              <>
                {hasHttpChallenge && challengeData ? (
                  <HttpChallengePanel
                    domain={domain}
                    challengeData={challengeData}
                    publicIpData={publicIpData}
                    httpDebugInfo={httpDebugInfo}
                    onVerify={handleCompleteDns}
                    onCancel={handleCancelOrder}
                    verifying={finalizeOrder.isPending}
                    canManage={canManageCertificates}
                    withHeader
                  />
                ) : !orderKnown || orderReadFailed ? (
                  <p className="text-sm text-muted-foreground">
                    {t('domainDetail.httpChallenge.orderUnavailable')}
                  </p>
                ) : !activeOrder ? (
                  <>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold">
                        {t('domainDetail.httpChallenge.title')}
                      </h2>
                      <Badge variant={getStatusBadgeVariant(domain.status)}>
                        {domainStatusLabel}
                      </Badge>
                    </div>
                    <div className="space-y-3 rounded-lg border border-gray-950/10 dark:border-white/10 p-4">
                      <p className="text-sm text-muted-foreground">
                        {isOrderTerminal
                          ? t('domainDetail.dnsChallenge.previousOrderEnded', {
                              status: orderStatusLabel,
                            })
                          : t('domainDetail.httpChallenge.createOrderPrompt')}
                      </p>
                      <Button
                        onClick={handleCreateOrder}
                        disabled={
                          !canManageCertificates || createOrder.isPending
                        }
                      >
                        {createOrder.isPending ? (
                          <>
                            <Loader2 className="mr-2 size-4 animate-spin" />
                            {t('domainDetail.actions.creating')}
                          </>
                        ) : (
                          <>
                            <Shield className="mr-2 size-4" />
                            {isOrderTerminal
                              ? t('domainDetail.actions.createNewOrder')
                              : t('domainDetail.actions.createOrder')}
                          </>
                        )}
                      </Button>
                    </div>
                  </>
                ) : (
                  <Alert>
                    <Clock className="size-4" />
                    <AlertTitle>
                      {t('domainDetail.dnsChallenge.waitingTitle')}
                    </AlertTitle>
                    <AlertDescription>
                      {t('domainDetail.httpChallenge.waitingDesc')}
                    </AlertDescription>
                  </Alert>
                )}
              </>
            )}

            {/* Fallback: pending domain whose verification method we can't classify
                (legacy "acme", "tls-alpn-01", or null — with no order to disambiguate).
                Previously this rendered an empty card (blank page). Surface the order
                status and the create/verify path so the user is never stranded. */}
            {isPendingState && !effectiveMethod && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">
                    {t('domainDetail.fallbackChallenge.title')}
                  </h2>
                  <Badge variant={getStatusBadgeVariant(domain.status)}>
                    {domainStatusLabel}
                  </Badge>
                </div>
                <div className="space-y-3 rounded-lg border border-gray-950/10 dark:border-white/10 p-4">
                  <p className="text-sm text-muted-foreground">
                    {!orderKnown || orderReadFailed
                      ? t('domainDetail.httpChallenge.orderUnavailable')
                      : !activeOrder
                        ? isOrderTerminal
                          ? t('domainDetail.dnsChallenge.previousOrderEnded', {
                              status: orderStatusLabel,
                            })
                          : t(
                              'domainDetail.fallbackChallenge.createOrderPrompt'
                            )
                        : t('domainDetail.fallbackChallenge.existingOrderNote')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {canCreateOrder ? (
                      <Button
                        onClick={handleCreateOrder}
                        disabled={
                          !canManageCertificates || createOrder.isPending
                        }
                      >
                        {createOrder.isPending ? (
                          <>
                            <Loader2 className="mr-2 size-4 animate-spin" />
                            {t('domainDetail.actions.creating')}
                          </>
                        ) : (
                          <>
                            <Shield className="mr-2 size-4" />
                            {isOrderTerminal
                              ? t('domainDetail.actions.createNewOrder')
                              : t('domainDetail.actions.createOrder')}
                          </>
                        )}
                      </Button>
                    ) : (
                      <>
                        <Button
                          onClick={handleCompleteDns}
                          disabled={
                            finalizeOrder.isPending || !canManageCertificates
                          }
                        >
                          {finalizeOrder.isPending ? (
                            <>
                              <Loader2 className="mr-2 size-4 animate-spin" />
                              {t('domainDetail.actions.verifying')}
                            </>
                          ) : (
                            <>
                              <CheckCircle className="mr-2 size-4" />
                              {t('domainDetail.actions.verifyAndFinalize')}
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleCancelOrder}
                          disabled={!canManageCertificates}
                        >
                          <XCircle className="mr-2 size-4" />
                          {t('domainDetail.actions.cancelOrder')}
                        </Button>
                      </>
                    )}
                  </div>
                  {hasDnsValues && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-muted-foreground">
                        {tPlural(
                          dnsTxtRecords.length,
                          'domainDetail.fallbackChallenge.recordsLabel.one',
                          'domainDetail.fallbackChallenge.recordsLabel.other'
                        )}
                      </p>
                      <DnsRecordsList
                        keyPrefix="current-fallback"
                        records={dnsTxtRecords}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {domain.status === 'failed' && (
              <FailedPanel
                domain={domain}
                dnsTxtRecords={dnsTxtRecords}
                retryAction={
                  // Until the order is known, claiming the CA rejected the
                  // challenge would be a guess; fall back to the neutral copy.
                  orderKnown && !orderReadFailed
                    ? failedRetryAction(order)
                    : 'verify'
                }
                onRetry={handleCompleteDns}
                onNewOrder={handleCreateOrder}
                onCancel={handleCancelOrder}
                retrying={finalizeOrder.isPending || createOrder.isPending}
                canManage={canManageCertificates}
                keyPrefix="current-failed"
                withHeader
              />
            )}
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        {order?.error && (
          <Card className="border-destructive/30">
            <div className="p-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-destructive" />
                <h3 className="text-sm font-semibold text-destructive">
                  {t('domainDetail.orderError.title')}
                </h3>
              </div>
              <p className="text-sm font-medium text-destructive">
                {order.error_type}
              </p>
              <p className="text-xs text-muted-foreground">{order.error}</p>
            </div>
          </Card>
        )}

        <Card>
          <div className="p-5 space-y-4">
            <h2 className="text-sm font-semibold">
              {t('domainDetail.keyFacts.title')}
            </h2>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <KeyFact
                label={t('domainDetail.keyFacts.issuedUsing')}
                value={domain.verification_method}
              />
              <KeyFact
                label={t('domainDetail.keyFacts.wildcard')}
                value={
                  domain.is_wildcard
                    ? t('domainDetail.keyFacts.yes')
                    : t('domainDetail.keyFacts.no')
                }
              />
              {domain.certificate && (
                <KeyFact
                  label={t('domainDetail.keyFacts.certificate')}
                  value={
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      {t('domainDetail.keyFacts.present')}
                    </span>
                  }
                />
              )}
              {domain.expiration_time && (
                <KeyFact
                  label={t('domainDetail.keyFacts.expires')}
                  value={
                    <span
                      className={
                        isExpiringSoon(domain.expiration_time)
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : ''
                      }
                    >
                      {formatDate(domain.expiration_time, 'dateTime')}
                    </span>
                  }
                />
              )}
              {domain.last_renewed && (
                <KeyFact
                  label={t('domainDetail.keyFacts.lastIssued')}
                  value={formatDate(domain.last_renewed, 'dateTime')}
                />
              )}
            </dl>
          </div>
        </Card>

        {order && (
          <Card>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  {t('domainDetail.acmeOrder.title')}
                </h2>
                <Badge variant={getStatusBadgeVariant(order.status)}>
                  {orderStatusLabel}
                </Badge>
              </div>
              <dl className="space-y-2">
                <CompactDl
                  label={t('domainDetail.acmeOrder.orderId')}
                  value={`#${order.id}`}
                  mono
                />
                <CompactDl
                  label={t('domainDetail.acmeOrder.email')}
                  value={order.email}
                />
                {order.expires_at && (
                  <CompactDl
                    label={t('domainDetail.acmeOrder.expires')}
                    value={formatDate(order.expires_at, 'dateTime')}
                  />
                )}
                <CompactDl
                  label={t('domainDetail.acmeOrder.created')}
                  value={formatDate(order.created_at, 'dateTime')}
                />
                <CompactDl
                  label={t('domainDetail.acmeOrder.updated')}
                  value={formatDate(order.updated_at, 'dateTime')}
                />
              </dl>
            </div>
          </Card>
        )}
      </div>
      <div className="lg:col-span-3">
        <RenewalAttemptsTimeline domainName={domain.domain} />
      </div>
    </div>
  )

  return (
    <div className="flex-1 overflow-auto">
      <div className="w-full space-y-6 p-4 sm:p-6">
        {domainQuery.isError && (
          <ReadFailure
            resource={t('domainDetail.resource.domain')}
            error={domainQuery.error}
            cached
            onRetry={() => domainQuery.refetch()}
            retrying={domainQuery.isFetching}
          />
        )}
        {orderReadFailed && (
          <ReadFailure
            resource={t('domainDetail.resource.certificateOrder')}
            error={orderQuery.error}
            cached={!!order}
            onRetry={() => orderQuery.refetch()}
            retrying={orderQuery.isFetching}
          />
        )}
        {orderReadFailed && (
          <p className="text-sm text-muted-foreground">
            {t('domainDetail.orderReadFailedNote')}
          </p>
        )}
        {/* Header (shared across variants) */}
        <div className="flex items-start gap-3 sm:gap-4">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={t('domainDetail.backToDomains')}
            onClick={() => navigate('/domains')}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={<span className="break-all">{domain.domain}</span>}
            verdict={
              <>
                <Badge variant={getStatusBadgeVariant(domain.status)}>
                  {domainStatusLabel}
                </Badge>
                {domain.is_wildcard && (
                  <Badge variant="outline">
                    {t('domainDetail.wildcardBadge')}
                  </Badge>
                )}
              </>
            }
            description={t('domainDetail.headerDescription')}
            actions={
              <>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Settings2 className="size-4 sm:mr-2" />
                      <span className="max-sm:sr-only">
                        {t('domainDetail.certificateSettings.button')}
                      </span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-lg p-0 gap-0">
                    <DialogTitle className="sr-only">
                      {t('domainDetail.certificateSettings.button')}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      {t('domainDetail.certificateSettings.dialogDescription', {
                        domain: domain.domain,
                      })}
                    </DialogDescription>
                    <DomainCertificateSettingsPanel
                      key={domain.id}
                      domainId={domain.id}
                      wildcard={domain.is_wildcard}
                    />
                  </DialogContent>
                </Dialog>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={t('domainDetail.moreActionsAria')}
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem
                      onSelect={() => refreshAll()}
                      disabled={isRefreshing}
                    >
                      {isRefreshing ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : (
                        <RefreshCw className="mr-2 size-4" />
                      )}
                      {t('common.refresh')}
                    </DropdownMenuItem>
                    {canRenew && isServingCert(domain.status) && (
                      <DropdownMenuItem
                        onSelect={() => handleRenewDomain()}
                        disabled={renewDomain.isPending}
                      >
                        <RefreshCw className="mr-2 size-4" />
                        {renewLabel}
                      </DropdownMenuItem>
                    )}
                    {canCreateOrder && (
                      <DropdownMenuItem
                        onSelect={handleCreateOrder}
                        disabled={
                          !canManageCertificates || createOrder.isPending
                        }
                      >
                        <Shield className="mr-2 size-4" />
                        {isOrderTerminal
                          ? t('domainDetail.actions.createNewOrder')
                          : t('domainDetail.actions.createOrder')}
                      </DropdownMenuItem>
                    )}
                    {activeOrder && isPendingState && (
                      <>
                        {canRenew && isServingCert(domain.status) && (
                          <DropdownMenuSeparator />
                        )}
                        <DropdownMenuItem
                          onSelect={handleCancelOrder}
                          disabled={
                            !canManageCertificates || cancelOrder.isPending
                          }
                          className="text-destructive focus:text-destructive"
                        >
                          <XCircle className="mr-2 size-4" />
                          {t('domainDetail.actions.cancelOrder')}
                        </DropdownMenuItem>
                      </>
                    )}
                    {assignmentQuery.data && (
                      <>
                        {(canRenew ||
                          canCreateOrder ||
                          (activeOrder && isPendingState)) && (
                          <DropdownMenuSeparator />
                        )}
                        <DropdownMenuItem
                          onSelect={() => setIsReassignOpen(true)}
                        >
                          <ArrowRightLeft className="mr-2 size-4" />
                          {t('domainDetail.actions.moveAssignment')}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            }
          />
        </div>

        <AlertDialog
          open={isClearCleanupOpen}
          onOpenChange={setIsClearCleanupOpen}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t('domainDetail.cleanup.dialogTitle')}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t('domainDetail.cleanup.dialogDescription', {
                  domain: domain.domain,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {t('domainDetail.cleanup.keepReceipt')}
              </AlertDialogCancel>
              <Button
                variant="destructive"
                aria-disabled={
                  !cleanupReceipt ||
                  !canManageCertificates ||
                  cancelOrder.isPending ||
                  finalizeOrder.isPending
                }
                onClick={() => {
                  if (
                    cleanupReceipt &&
                    canManageCertificates &&
                    !cancelOrder.isPending &&
                    !finalizeOrder.isPending
                  ) {
                    cancelOrder.mutate({ path: { domain_id: domain.id } })
                  }
                }}
              >
                {cancelOrder.isPending
                  ? t('domainDetail.cleanup.clearing')
                  : t('domainDetail.cleanup.confirmClear')}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={isReassignOpen}
          onOpenChange={handleReassignmentOpenChange}
        >
          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-xl">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t('domainDetail.reassign.title', { domain: domain.domain })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t('domainDetail.reassign.description')}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="target-project">
                  {t('domainDetail.reassign.targetService')}
                </Label>
                <Select
                  value={targetProjectId}
                  onValueChange={(value) => {
                    setTargetProjectId(value)
                    setTargetEnvironmentId('')
                  }}
                  disabled={projectsQuery.isPending || reassignDomain.isPending}
                >
                  <SelectTrigger id="target-project" className="w-full">
                    <SelectValue
                      placeholder={
                        projectsQuery.isPending
                          ? t('domainDetail.reassign.loadingServices')
                          : t('domainDetail.reassign.selectService')
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {targetProjects.map((project) => (
                      <SelectItem key={project.id} value={String(project.id)}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {projectsQuery.hasNextPage && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => projectsQuery.fetchNextPage()}
                    disabled={
                      projectsQuery.isFetchingNextPage ||
                      reassignDomain.isPending
                    }
                  >
                    {projectsQuery.isFetchingNextPage
                      ? t('domainDetail.reassign.loadingMoreServices')
                      : t('domainDetail.reassign.loadMoreServices')}
                  </Button>
                )}
                {!projectsQuery.isPending &&
                  !projectsQuery.isError &&
                  targetProjects.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      {t('domainDetail.reassign.noOtherServices')}
                    </p>
                  )}
                {projectsQuery.isError && (
                  <p className="text-sm text-destructive">
                    {t('domainDetail.reassign.servicesLoadError')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="target-environment">
                  {t('domainDetail.reassign.targetEnvironment')}
                </Label>
                <Select
                  value={targetEnvironmentId}
                  onValueChange={setTargetEnvironmentId}
                  disabled={
                    !targetProjectId ||
                    environmentsQuery.isPending ||
                    reassignDomain.isPending
                  }
                >
                  <SelectTrigger id="target-environment" className="w-full">
                    <SelectValue
                      placeholder={
                        !targetProjectId
                          ? t('domainDetail.reassign.selectServiceFirst')
                          : environmentsQuery.isPending
                            ? t('domainDetail.reassign.loadingEnvironments')
                            : t('domainDetail.reassign.selectEnvironment')
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(environmentsQuery.data ?? []).map((environment) => (
                      <SelectItem
                        key={environment.id}
                        value={String(environment.id)}
                      >
                        {environment.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {environmentsQuery.isError && (
                  <p className="text-sm text-destructive">
                    {t('domainDetail.reassign.environmentsLoadError')}
                  </p>
                )}
              </div>
            </div>

            <Alert>
              <Info className="size-4" />
              <AlertTitle>
                {t('domainDetail.reassign.preservedTitle')}
              </AlertTitle>
              <AlertDescription>
                {t('domainDetail.reassign.preservedDescription')}
              </AlertDescription>
            </Alert>

            {targetProject && targetEnvironment && (
              <p className="text-sm text-muted-foreground">
                {t('domainDetail.reassign.confirmPrefix')}{' '}
                <strong>{domain.domain}</strong>{' '}
                {t('domainDetail.reassign.confirmTo')}{' '}
                <strong>{targetProject.name}</strong> /{' '}
                <strong>{targetEnvironment.name}</strong>
                {t('domainDetail.reassign.confirmEnd')}
              </p>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel disabled={reassignDomain.isPending}>
                {t('common.cancel')}
              </AlertDialogCancel>
              <Button
                onClick={handleReassignDomain}
                disabled={
                  !targetProject ||
                  !targetEnvironment ||
                  reassignDomain.isPending
                }
              >
                {reassignDomain.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    {t('domainDetail.reassign.moving')}
                  </>
                ) : (
                  t('domainDetail.reassign.confirmMove')
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Alerts (shared across variants) */}
        {isServingCert(domain.status) &&
          isExpiringSoon(domain.expiration_time) && (
            <ExpiringSoonAlert
              expirationTime={domain.expiration_time}
              canRenew={canRenew}
              renewLabel={renewLabel}
              onRenew={handleRenewDomain}
              renewing={renewDomain.isPending}
            />
          )}

        {domain.last_error && domain.status !== 'failed' && (
          <Alert variant="warning">
            <AlertTriangle className="size-4" />
            <AlertTitle>
              {t('domainDetail.errorBannerTitle', {
                type:
                  domain.last_error_type ||
                  t('domainDetail.certificateErrorFallback'),
              })}
            </AlertTitle>
            <AlertDescription>{domain.last_error}</AlertDescription>
          </Alert>
        )}

        {CurrentVariant}

        {effectiveMethod === 'http-01' &&
          isPendingState &&
          !hasHttpChallenge && (
            <Alert>
              <Globe className="size-4" />
              <AlertTitle>
                {t('domainDetail.httpChallenge.panelTitle')}
              </AlertTitle>
              <AlertDescription>
                {t('domainDetail.httpChallenge.provisioningDesc')}
              </AlertDescription>
            </Alert>
          )}
      </div>
    </div>
  )
}

function DnsRecordsList({
  keyPrefix,
  records,
}: {
  keyPrefix: string
  records: Array<{ name: string; value: string }>
}) {
  const { t } = useI18n()
  if (records.length === 0) return null

  return (
    <div className="divide-y divide-gray-950/5 dark:divide-white/5 overflow-hidden rounded-lg border border-gray-950/10 dark:border-white/10">
      {records.map((record, index) => (
        <div
          key={`${keyPrefix}-${index}`}
          className="grid grid-cols-[auto_1fr_auto] items-start gap-x-3 gap-y-1 px-3 py-2.5 sm:px-4"
        >
          <Badge variant="outline" className="mt-0.5">
            TXT
          </Badge>
          <div className="min-w-0 space-y-1">
            <p className="break-all font-mono text-xs text-foreground">
              <span className="text-muted-foreground">
                {t('domainDetail.dnsRecord.nameColon')}
              </span>{' '}
              {record.name}
            </p>
            <p className="break-all font-mono text-xs text-foreground">
              <span className="text-muted-foreground">
                {t('domainDetail.dnsRecord.valueColon')}
              </span>{' '}
              {record.value}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <CopyButton
              value={record.name}
              minimal
              className="h-7 rounded-md border border-gray-950/10 dark:border-white/10 px-2 py-1 text-xs"
            >
              <span className="max-sm:sr-only">
                {t('domainDetail.dnsRecord.name')}
              </span>
            </CopyButton>
            <CopyButton
              value={record.value}
              minimal
              className="h-7 rounded-md border border-gray-950/10 dark:border-white/10 px-2 py-1 text-xs"
            >
              <span className="max-sm:sr-only">
                {t('domainDetail.dnsRecord.value')}
              </span>
            </CopyButton>
          </div>
        </div>
      ))}
    </div>
  )
}

function DnsAutoProvision({
  providers,
  loading,
  failed,
  retrying,
  onRetry,
  selectedProvider,
  onProviderChange,
  onSetup,
  pending,
  canManage,
}: {
  providers: DnsProviderResponse[]
  loading: boolean
  failed: boolean
  retrying: boolean
  onRetry: () => void
  selectedProvider: string
  onProviderChange: (value: string) => void
  onSetup: () => void
  pending: boolean
  canManage: boolean
}) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-3 rounded-md bg-muted/40 p-4 sm:flex-row sm:items-center">
      <div className="flex flex-1 items-start gap-3">
        <div className="shrink-0 rounded-md bg-primary/10 p-2">
          <Wand2 className="size-4 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {t('domainDetail.autoProvision.title')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('domainDetail.autoProvision.description')}
          </p>
        </div>
      </div>
      {loading && providers.length === 0 ? (
        <Skeleton
          role="status"
          className="h-8 w-full sm:w-48"
          aria-label={t('domainDetail.autoProvision.loadingAria')}
        />
      ) : failed && providers.length === 0 ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {t('domainDetail.autoProvision.loadError')}
          </p>
          <Button
            size="sm"
            variant="outline"
            aria-disabled={retrying}
            onClick={() => {
              if (!retrying) onRetry()
            }}
          >
            {retrying
              ? t('domainDetail.autoProvision.retrying')
              : t('domainDetail.autoProvision.retryButton')}
          </Button>
        </div>
      ) : providers.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {t('domainDetail.autoProvision.noneConfigured')}
          </p>
          <Button size="sm" variant="outline" asChild>
            <Link to="/dns-providers">
              {t('domainDetail.autoProvision.addProvider')}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
          {failed && (
            <Button
              size="sm"
              variant="outline"
              aria-disabled={retrying}
              onClick={() => {
                if (!retrying) onRetry()
              }}
            >
              {retrying
                ? t('domainDetail.autoProvision.retrying')
                : t('domainDetail.autoProvision.retryButton')}
            </Button>
          )}
          <Select value={selectedProvider} onValueChange={onProviderChange}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue
                placeholder={t('domainDetail.autoProvision.selectProvider')}
              />
            </SelectTrigger>
            <SelectContent>
              {providers.map((provider) => (
                <SelectItem key={provider.id} value={provider.id.toString()}>
                  {provider.name} ({provider.provider_type})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            onClick={onSetup}
            disabled={!selectedProvider || pending || !canManage}
          >
            {pending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {t('domainDetail.actions.creating')}
              </>
            ) : (
              <>
                <Wand2 className="mr-2 size-4" />
                {t('domainDetail.autoProvision.autoCreate')}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}

const RENEWAL_ATTEMPTS_PAGE_SIZE = 10

function RenewalAttemptIcon({ outcome }: { outcome: string }) {
  switch (renewalAttemptTone(outcome)) {
    case 'success':
      return <CheckCircle className="size-4 text-green-600 mt-0.5 shrink-0" />
    case 'manual':
      return <Info className="size-4 text-muted-foreground mt-0.5 shrink-0" />
    default:
      return <XCircle className="size-4 text-destructive mt-0.5 shrink-0" />
  }
}

function RenewalAttemptsTimeline({ domainName }: { domainName: string }) {
  const { locale, t, tPlural, formatDate } = useI18n()
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    ...listRenewalAttemptsOptions({
      path: { domain: domainName },
      query: { page, page_size: RENEWAL_ATTEMPTS_PAGE_SIZE },
    }),
    enabled: !!domainName,
  })

  const attempts = data?.attempts ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / RENEWAL_ATTEMPTS_PAGE_SIZE))

  return (
    <Card>
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">
              {t('domainDetail.renewalHistory.title')}
            </h2>
          </div>
          {total > 0 && (
            <span className="text-xs text-muted-foreground">
              {tPlural(
                total,
                'domainDetail.renewalHistory.attemptCount.one',
                'domainDetail.renewalHistory.attemptCount.other',
                { count: total }
              )}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6 justify-center">
            <Loader2 className="size-4 animate-spin" />
            {t('domainDetail.renewalHistory.loading')}
          </div>
        ) : attempts.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t('domainDetail.renewalHistory.empty')}
          </p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-gray-950/10 dark:border-white/10">
            {attempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex items-start gap-3 px-4 py-3"
              >
                <RenewalAttemptIcon outcome={attempt.outcome} />
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">
                      {renewalAttemptStageLabel(attempt.stage, t)}
                    </span>
                    <Badge
                      variant={renewalAttemptOutcomeVariant(attempt.outcome)}
                      className="text-xs"
                    >
                      {renewalAttemptOutcomeLabel(attempt.outcome, t)}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {attempt.verification_method}
                    </Badge>
                    {attempt.error_type && (
                      <Badge
                        variant="outline"
                        className="text-xs text-muted-foreground"
                      >
                        {attempt.error_type}
                      </Badge>
                    )}
                  </div>
                  {attempt.error && (
                    <p
                      className={
                        renewalAttemptTone(attempt.outcome) === 'manual'
                          ? 'text-xs text-muted-foreground break-words'
                          : 'text-xs text-destructive break-words'
                      }
                    >
                      {attempt.error}
                    </p>
                  )}
                  <p
                    className="text-xs text-muted-foreground"
                    title={
                      locale === 'en'
                        ? formatUTCDate(attempt.created_at)
                        : formatDate(attempt.created_at, 'date')
                    }
                  >
                    {formatDate(attempt.created_at, 'dateTime')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {total > RENEWAL_ATTEMPTS_PAGE_SIZE && (
          <div className="flex items-center justify-between pt-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-4" />
              {t('domainDetail.renewalHistory.previous')}
            </Button>
            <span className="text-xs text-muted-foreground">
              {t('domainDetail.renewalHistory.pageOf', { page, totalPages })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {t('domainDetail.renewalHistory.next')}
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}

// ============================================================================
// Sub-components
// ============================================================================

type Domain = {
  id: number
  domain: string
  status: string
  verification_method: string
  is_wildcard?: boolean
  last_renewed?: string | null
  expiration_time?: string | null
  certificate?: string | null
  last_error?: string | null
  last_error_type?: string | null
  created_at: string
  updated_at: string
}

function ExpiringSoonAlert({
  expirationTime,
  canRenew,
  renewLabel,
  onRenew,
  renewing,
}: {
  expirationTime?: string | null
  canRenew: boolean
  renewLabel: string
  onRenew: () => void
  renewing: boolean
}) {
  const { t, formatDate } = useI18n()
  const remaining = expirationTime
    ? formatExpiryRemaining(expirationTime)
    : null
  const formattedDuration = remaining
    ? formatShortDuration(remaining, t)
    : undefined
  const formattedDate = formatDate(expirationTime || 0, 'dateTime')
  const variant =
    remaining?.expired || (remaining && remaining.totalHours < 48)
      ? 'destructive'
      : 'warning'
  return (
    <Alert variant={variant as 'destructive' | 'warning'}>
      <AlertTriangle className="size-4" />
      <AlertTitle>
        {remaining?.expired && formattedDuration
          ? t('domainDetail.expiringSoon.expiredTitle', {
              duration: formattedDuration,
            })
          : formattedDuration
            ? t('domainDetail.expiringSoon.expiringWithDurationTitle', {
                duration: formattedDuration,
              })
            : t('domainDetail.expiringSoon.expiringTitle')}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>
          {remaining?.expired
            ? t('domainDetail.expiringSoon.expiredBody', {
                date: formattedDate,
              })
            : t('domainDetail.expiringSoon.expiringBody', {
                date: formattedDate,
              })}
        </span>
        {canRenew && (
          <Button size="sm" onClick={onRenew} disabled={renewing}>
            <RefreshCw className="mr-2 size-4" />
            {renewLabel}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}

function KeyFact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium truncate tabular-nums">
        {value}
      </dd>
    </div>
  )
}

function CompactDl({
  label,
  value,
  mono,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-xs font-medium text-muted-foreground shrink-0">
        {label}
      </dt>
      <dd
        className={
          mono
            ? 'text-xs font-mono text-right truncate min-w-0'
            : 'text-sm text-right truncate min-w-0'
        }
      >
        {value}
      </dd>
    </div>
  )
}

type InlineStep = {
  label: string
  state: 'current' | 'upcoming' | 'complete'
}

function InlineStepStrip({ steps }: { steps: InlineStep[] }) {
  return (
    <ol className="flex items-stretch divide-x divide-gray-950/5 dark:divide-white/5 bg-muted/40">
      {steps.map((step, idx) => {
        const stateClasses =
          step.state === 'current'
            ? 'text-foreground'
            : step.state === 'complete'
              ? 'text-muted-foreground'
              : 'text-muted-foreground'
        const indicatorClasses =
          step.state === 'current'
            ? 'bg-foreground text-background'
            : step.state === 'complete'
              ? 'bg-foreground/70 text-background'
              : 'bg-muted-foreground/20 text-muted-foreground'
        return (
          <li
            key={idx}
            className={`flex flex-1 items-center gap-2 px-3 py-2 text-xs font-medium ${stateClasses}`}
          >
            <span
              className={`inline-flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums ${indicatorClasses}`}
            >
              {idx + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function ActiveCertificateInner({
  domain,
  onRenew,
  renewLabel,
  canManage,
  renewing,
  withHeader,
}: {
  domain: Domain
  onRenew?: () => void
  renewLabel?: string
  canManage?: boolean
  renewing?: boolean
  withHeader?: boolean
}) {
  const { locale, t, formatDate, formatRelativeTime } = useI18n()
  const [pemOpen, setPemOpen] = useState(false)
  const resolvedRenewLabel =
    renewLabel ?? t('domainDetail.actions.renewCertificate')
  return (
    <>
      {withHeader && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="size-5 text-green-600" />
            <h2 className="text-lg font-semibold">
              {t('domainDetail.activeCert.title')}
            </h2>
          </div>
          {onRenew && (
            <Button
              onClick={onRenew}
              variant="outline"
              size="sm"
              disabled={canManage === false || renewing}
            >
              <RefreshCw className="mr-2 size-4" />
              {resolvedRenewLabel}
            </Button>
          )}
        </div>
      )}
      <Alert className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/10">
        <CheckCircle className="size-4 text-green-600" />
        <AlertDescription>
          {t('domainDetail.activeCert.banner')}
        </AlertDescription>
      </Alert>
      <div className="grid grid-cols-1 gap-4 rounded-lg bg-muted/50 p-4 md:grid-cols-2">
        {domain.last_renewed ? (
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t('domainDetail.activeCert.lastRenewed')}
            </span>
            <p
              className="text-sm font-medium flex items-center gap-2"
              title={
                locale === 'en'
                  ? formatUTCDate(domain.last_renewed)
                  : formatDate(domain.last_renewed, 'date')
              }
            >
              <Clock className="size-4" />
              {locale === 'en'
                ? formatDistanceToNowStrict(new Date(domain.last_renewed), {
                    addSuffix: true,
                  })
                : formatRelativeTime(domain.last_renewed)}
            </p>
          </div>
        ) : null}
        {domain.expiration_time ? (
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t('domainDetail.activeCert.expires')}
            </span>
            <p
              className="text-sm font-medium flex items-center gap-2"
              title={
                locale === 'en'
                  ? formatUTCDate(domain.expiration_time)
                  : formatDate(domain.expiration_time, 'date')
              }
            >
              <Calendar className="size-4" />
              {locale === 'en'
                ? `in ${formatDistanceToNowStrict(new Date(domain.expiration_time))}`
                : formatRelativeTime(domain.expiration_time)}
            </p>
          </div>
        ) : null}
      </div>
      {domain.certificate && (
        <Collapsible open={pemOpen} onOpenChange={setPemOpen}>
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="-ml-2 px-2">
                <ChevronDown
                  className={
                    pemOpen
                      ? 'mr-2 size-4 rotate-180 transition-transform'
                      : 'mr-2 size-4 transition-transform'
                  }
                />
                {pemOpen
                  ? t('domainDetail.activeCert.hidePem')
                  : t('domainDetail.activeCert.showPem')}
              </Button>
            </CollapsibleTrigger>
            <CopyButton
              value={domain.certificate}
              minimal
              className="size-8 rounded-md"
            />
          </div>
          <CollapsibleContent>
            <pre
              tabIndex={0}
              className="mt-2 p-4 bg-muted rounded-lg text-xs font-mono overflow-x-auto max-h-64 overflow-y-auto"
            >
              {domain.certificate}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  )
}

function HttpChallengePanel({
  domain,
  challengeData,
  publicIpData,
  httpDebugInfo,
  onVerify,
  onCancel,
  verifying,
  canManage,
  hideActions,
  withHeader,
}: {
  domain: Domain
  challengeData: ChallengeData
  publicIpData: any
  httpDebugInfo: any
  onVerify: () => void
  onCancel: () => void
  verifying: boolean
  canManage: boolean
  hideActions?: boolean
  withHeader?: boolean
}) {
  const { t } = useI18n()
  const ip =
    publicIpData && typeof publicIpData === 'object' && 'ip' in publicIpData
      ? (publicIpData.ip as string)
      : undefined
  const dnsName = domain.is_wildcard
    ? `*.${domain.domain.replace('*.', '')}`
    : domain.domain
  const challengeUrl = `http://${domain.domain}/.well-known/acme-challenge/${challengeData.token}`

  return (
    <div className="space-y-4">
      {withHeader && (
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {t('domainDetail.httpChallenge.panelTitle')}
          </h2>
        </div>
      )}

      {ip && (
        <div className="rounded-lg border border-gray-950/10 dark:border-white/10 bg-muted/40">
          <div className="flex items-center justify-between border-b border-gray-950/5 dark:border-white/5 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-blue-600" />
              <span className="text-sm font-medium">
                {t('domainDetail.httpChallenge.dnsARecordRequired')}
              </span>
            </div>
            <a
              href={`https://www.whatsmydns.net/#A/${domain.domain.replace('*.', '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              {t('domainDetail.dnsChallenge.checkPropagation')}
              <ExternalLink className="size-3" />
            </a>
          </div>
          <dl className="divide-y divide-gray-950/5 dark:divide-white/5 text-sm">
            <DnsKvRow
              label={t('domainDetail.dnsRecord.name')}
              value={dnsName}
            />
            <DnsKvRow
              label={t('domainDetail.dnsRecord.type')}
              value="A"
              copyable={false}
            />
            <DnsKvRow label={t('domainDetail.dnsRecord.value')} value={ip} />
          </dl>
        </div>
      )}

      <div className="space-y-3 rounded-lg border border-gray-950/10 dark:border-white/10 p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            {t('domainDetail.httpChallenge.challengeUrl')}
          </span>
          <a
            href="https://letsdebug.net"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            Let&apos;s Debug
            <ExternalLink className="size-3" />
          </a>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 p-2.5 bg-muted rounded text-xs font-mono break-all">
            {challengeUrl}
          </code>
          <CopyButton
            value={challengeUrl}
            minimal
            className="size-8 rounded-md"
          />
        </div>
        <div>
          <span className="text-sm font-medium">
            {t('domainDetail.httpChallenge.expectedResponse')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 p-2.5 bg-muted rounded text-xs font-mono break-all">
            {challengeData.key_authorization}
          </code>
          <CopyButton
            value={challengeData.key_authorization}
            minimal
            className="size-8 rounded-md"
          />
        </div>
      </div>

      {httpDebugInfo?.dns_error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>
            {t('domainDetail.httpChallenge.dnsIssueTitle')}
          </AlertTitle>
          <AlertDescription>
            <p>{httpDebugInfo.dns_error}</p>
            <p className="text-sm mt-2">
              {t('domainDetail.httpChallenge.dnsIssueHint')}
            </p>
          </AlertDescription>
        </Alert>
      )}

      {!httpDebugInfo?.dns_error &&
        httpDebugInfo &&
        httpDebugInfo.dns_a_records.length === 0 && (
          <Alert variant="warning">
            <AlertTriangle className="size-4" />
            <AlertTitle>
              {t('domainDetail.httpChallenge.noDnsRecordsTitle')}
            </AlertTitle>
            <AlertDescription>
              {t('domainDetail.httpChallenge.noDnsRecordsDesc')}
            </AlertDescription>
          </Alert>
        )}

      {!httpDebugInfo?.dns_error &&
        httpDebugInfo &&
        httpDebugInfo.dns_a_records.length > 0 &&
        httpDebugInfo.challenge_exists && (
          <Alert className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/10">
            <CheckCircle className="size-4 text-green-600" />
            <AlertTitle>
              {t('domainDetail.httpChallenge.readyTitle')}
            </AlertTitle>
            <AlertDescription>
              {t('domainDetail.httpChallenge.readyDesc')}
            </AlertDescription>
          </Alert>
        )}

      {!hideActions && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={onVerify} disabled={verifying || !canManage}>
            {verifying ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {t('domainDetail.actions.verifying')}
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 size-4" />
                {t('domainDetail.httpChallenge.verifyAndProvision')}
              </>
            )}
          </Button>
          <Button variant="outline" onClick={onCancel} disabled={!canManage}>
            <XCircle className="mr-2 size-4" />
            {t('domainDetail.actions.cancelOrder')}
          </Button>
        </div>
      )}
    </div>
  )
}

function DnsKvRow({
  label,
  value,
  copyable = true,
}: {
  label: string
  value: string
  copyable?: boolean
}) {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-2.5">
      <dt className="text-xs font-medium text-muted-foreground w-16">
        {label}
      </dt>
      <dd className="min-w-0">
        <code className="text-xs font-mono break-all">{value}</code>
      </dd>
      {copyable ? (
        <CopyButton value={value} minimal className="size-8 rounded-md" />
      ) : (
        <span />
      )}
    </div>
  )
}

function FailedPanel({
  domain,
  dnsTxtRecords,
  retryAction,
  onRetry,
  onNewOrder,
  onCancel,
  retrying,
  canManage,
  keyPrefix,
  withHeader,
}: {
  domain: Domain
  dnsTxtRecords: { name: string; value: string }[]
  /** `new-order` when the CA invalidated the challenge and it cannot be resubmitted. */
  retryAction: FailedRetryAction
  onRetry: () => void
  onNewOrder: () => void
  onCancel: () => void
  retrying: boolean
  canManage: boolean
  keyPrefix: string
  withHeader?: boolean
}) {
  const { t, tPlural } = useI18n()
  return (
    <div className="space-y-4">
      {withHeader && (
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {t('domainDetail.failed.title')}
          </h2>
          <Badge variant="destructive">
            {formatStatusLabel(domain.status, t)}
          </Badge>
        </div>
      )}
      <Alert variant="destructive">
        <AlertTriangle className="size-4" />
        <AlertTitle>
          {t('domainDetail.errorBannerTitle', {
            type:
              domain.last_error_type ||
              t('domainDetail.validationFailedFallback'),
          })}
        </AlertTitle>
        <AlertDescription>
          {domain.last_error || t('domainDetail.failed.fallbackError')}
        </AlertDescription>
      </Alert>
      {retryAction === 'new-order' && (
        <p className="text-sm text-muted-foreground">
          {t('domainDetail.failed.caRejectedHint')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={retryAction === 'new-order' ? onNewOrder : onRetry}
          disabled={retrying || !canManage}
        >
          {retrying ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              {t('domainDetail.failed.retrying')}
            </>
          ) : retryAction === 'new-order' ? (
            <>
              <Shield className="mr-2 size-4" />
              {t('domainDetail.failed.startNewOrder')}
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 size-4" />
              {t('domainDetail.failed.retryVerification')}
            </>
          )}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={!canManage}>
          <XCircle className="mr-2 size-4" />
          {t('domainDetail.actions.cancelOrder')}
        </Button>
      </div>
      {dnsTxtRecords.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {tPlural(
              dnsTxtRecords.length,
              'domainDetail.failed.referenceDns.one',
              'domainDetail.failed.referenceDns.other'
            )}
          </p>
          <div className="divide-y divide-gray-950/5 dark:divide-white/5 rounded-lg border border-gray-950/10 dark:border-white/10 overflow-hidden">
            {dnsTxtRecords.map((record, index) => (
              <div
                key={`${keyPrefix}-${index}`}
                className="grid grid-cols-[auto_1fr_auto] items-start gap-3 px-4 py-2.5"
              >
                <Badge variant="outline" className="mt-0.5">
                  TXT
                </Badge>
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-xs break-all">
                    <span className="text-muted-foreground">
                      {t('domainDetail.dnsRecord.nameColon')}
                    </span>{' '}
                    {record.name}
                  </p>
                  <p className="font-mono text-xs break-all">
                    <span className="text-muted-foreground">
                      {t('domainDetail.dnsRecord.valueColon')}
                    </span>{' '}
                    {record.value}
                  </p>
                </div>
                <CopyButton
                  value={record.value}
                  minimal
                  className="size-8 rounded-md"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
