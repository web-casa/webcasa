// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  addManagedDomain,
  applyHostnameMode,
  deleteDnsProvider as deleteProvider,
  getDnsProvider as getProvider,
  listManagedDomains,
  listProviderZones,
  previewHostnameMode,
  removeManagedDomain,
  testProviderConnection,
  updateManagedDomain,
  updateProvider,
  verifyManagedDomain,
  type HostnamePreviewResponse,
  type ManagedDomainResponse,
  type UpdateDnsProviderRequest,
} from '@/api/client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import {
  deliveryError,
  requireDeliveryData,
} from '@/components/domains/delivery-errors'
import { HostnameConflictList } from '@/components/domains/HostnameConflictList'
import {
  NO_ZONE_TUNNEL,
  ZoneTunnelChoice,
  type ZoneTunnel,
} from '@/components/domains/ZoneTunnelChoice'
import {
  conflictDecisionsRequest,
  conflictKey,
  plannedDnsChanges,
  unresolvedConflicts,
  type ConflictDecisions,
} from '@/components/domains/hostname-conflicts'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type Locale, type TranslateFn } from '@/i18n'
import {
  Button,
  Callout,
  Detail,
  PageState,
  Status,
  fmtDateTime,
  fmtRelativeTime,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Edit,
  Globe,
  Plus,
  RefreshCw,
  TestTube2,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { PowerDnsIcon } from '@/components/icons/DnsProviderIcons'

// Helper function to get provider icon
function getProviderIcon(providerType: string, className = 'h-5 w-5') {
  switch (providerType.toLowerCase()) {
    case 'bunny':
      return (
        <img
          src="/providers/bunny-official.svg"
          alt="bunny.net"
          className={className}
        />
      )
    case 'cloudflare':
      return <Cloud className={`${className} text-orange-500`} />
    case 'powerdns':
      return <PowerDnsIcon className={className} />
    default:
      return <Globe className={className} />
  }
}

// Helper function to format provider type for display
function formatProviderType(type: string): string {
  switch (type.toLowerCase()) {
    case 'bunny':
      return 'bunny.net DNS'
    case 'cloudflare':
      return 'Cloudflare'
    case 'namecheap':
      return 'Namecheap'
    case 'powerdns':
      return 'PowerDNS'
    default:
      return type.charAt(0).toUpperCase() + type.slice(1)
  }
}

function revalidateClientFormErrors<T extends FieldValues>(
  form: UseFormReturn<T>
) {
  const clientErrorFields = (
    Object.entries(form.formState.errors) as Array<
      [keyof T & string, { type?: string } | undefined]
    >
  )
    .filter(([, err]) => err && err.type !== 'server' && err.type !== 'manual')
    .map(([field]) => field)
  if (clientErrorFields.length > 0) {
    void form.trigger(clientErrorFields as Parameters<typeof form.trigger>[0])
  }
}

// Edit form schema
function createEditFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('dnsProviderDetail.validation.nameRequired')),
    description: z.string().optional(),
    is_active: z.boolean(),
  })
}

type EditFormData = z.infer<ReturnType<typeof createEditFormSchema>>

// Add domain form schema
function createAddDomainFormSchema(t: TranslateFn) {
  return z.object({
    domain: z
      .string()
      .min(1, t('dnsProviderDetail.validation.zoneRequired'))
      .regex(
        /^([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
        t('dnsProviderDetail.validation.zoneInvalid')
      ),
    auto_manage: z.boolean(),
    proxied_by_default: z.boolean(),
  })
}

type AddDomainFormData = z.infer<ReturnType<typeof createAddDomainFormSchema>>

// The record recipe's single verdict, derived from is_active / last_error
// rather than inventing a new severity ordering: an inactive provider is an
// intentional off-state (idle), an active one with a recent error is a
// warning, and a healthy active provider is ok.
function providerVerdict(
  provider: {
    is_active: boolean
    last_error?: string | null
  },
  t: TranslateFn
): { tone: StatusTone; label: string } {
  if (!provider.is_active)
    return { tone: 'idle', label: t('dnsProviderDetail.status.inactive') }
  if (provider.last_error)
    return { tone: 'warn', label: t('dnsProviderDetail.status.activeError') }
  return { tone: 'ok', label: t('dnsProviderDetail.status.active') }
}

function providerFacts(
  provider: { provider_type: string; is_active: boolean; created_at: string },
  managedDomainsCount: number | undefined,
  zonesCount: number | undefined,
  locale: Locale,
  t: TranslateFn
): DetailFact[] {
  return [
    {
      label: t('dnsProviderDetail.facts.type'),
      value: (
        <span className="inline-flex items-center gap-1.5">
          {getProviderIcon(provider.provider_type, 'h-3.5 w-3.5')}
          {formatProviderType(provider.provider_type)}
        </span>
      ),
    },
    {
      label: t('dnsProviderDetail.facts.managedZones'),
      value: managedDomainsCount !== undefined ? managedDomainsCount : '—',
    },
    {
      label: t('dnsProviderDetail.facts.availableZones'),
      value: !provider.is_active
        ? t('dnsProviderDetail.status.inactive')
        : zonesCount !== undefined
          ? zonesCount
          : '—',
    },
    {
      label: t('dnsProviderDetail.facts.added'),
      value: (
        <span title={fmtDateTime(provider.created_at, locale)}>
          {fmtRelativeTime(provider.created_at, Date.now(), locale)}
        </span>
      ),
    },
  ]
}

function DnsProviderDetailSkeleton({
  backAction,
}: {
  backAction: React.ReactNode
}) {
  return (
    <Detail
      title={<Skeleton className="h-7 w-56" />}
      actions={backAction}
      facts={[0, 1, 2, 3].map(() => ({
        label: <Skeleton className="h-3 w-16" />,
        value: <Skeleton className="h-4 w-24" />,
      }))}
      main={
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </CardContent>
        </Card>
      }
      aside={<Skeleton className="h-48 w-full rounded-lg" />}
    />
  )
}

export default function DnsProviderDetail() {
  const { locale, t, tPlural } = useI18n()
  const { id } = useParams<{ id: string }>()
  const providerId = parseInt(id || '0', 10)
  const { setBreadcrumbs } = useBreadcrumbs()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isAddDomainDialogOpen, setIsAddDomainDialogOpen] = useState(false)
  const [zoneTunnel, setZoneTunnel] = useState<ZoneTunnel>(NO_ZONE_TUNNEL)
  const [domainToRemove, setDomainToRemove] =
    useState<ManagedDomainResponse | null>(null)

  // Queries
  const {
    data: provider,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dnsProvider', providerId],
    queryFn: async () => {
      const response = await getProvider({ path: { id: providerId } })
      return requireDeliveryData(response, t)
    },
    enabled: !!providerId,
  })

  const {
    data: managedDomains,
    isLoading: domainsLoading,
    error: domainsError,
    refetch: refetchDomains,
  } = useQuery({
    queryKey: ['dnsProviderDomains', providerId],
    queryFn: async () => {
      const response = await listManagedDomains({ path: { id: providerId } })
      return requireDeliveryData(response, t)
    },
    enabled: !!providerId,
  })

  const {
    data: zones,
    isPending: zonesPending,
    isError: zonesError,
    error: zonesQueryError,
    refetch: refetchZones,
  } = useQuery({
    queryKey: ['dnsProviderZones', providerId],
    queryFn: async () => {
      const response = await listProviderZones({ path: { id: providerId } })
      return requireDeliveryData(response, t)
    },
    enabled: !!providerId && !!provider?.is_active,
  })
  const selectableZones = (zones?.zones ?? []).filter(
    (zone) =>
      !managedDomains?.some(
        (managed) => managed.domain.toLowerCase() === zone.name.toLowerCase()
      )
  )

  // Mutations
  const updateProviderMut = useMutation({
    mutationFn: async (data: Partial<EditFormData>) => {
      const body: UpdateDnsProviderRequest = {
        name: data.name,
        description: data.description,
        is_active: data.is_active,
      }
      const response = await updateProvider({ path: { id: providerId }, body })
      return requireDeliveryData(response, t)
    },
    onSuccess: () => {
      toast.success(t('dnsProviderDetail.toast.updated'))
      queryClient.invalidateQueries({ queryKey: ['dnsProvider', providerId] })
      queryClient.invalidateQueries({ queryKey: ['dnsProviders'] })
      setIsEditDialogOpen(false)
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.updateFailed'), {
        description: err.message,
      })
    },
  })

  const deleteProviderMut = useMutation({
    mutationFn: async () => {
      const response = await deleteProvider({ path: { id: providerId } })
      if (response.error) throw new Error(deliveryError(response.error, t))
    },
    onSuccess: () => {
      toast.success(t('dnsProviderDetail.toast.deleted'))
      queryClient.invalidateQueries({ queryKey: ['dnsProviders'] })
      navigate('/dns-providers')
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.deleteFailed'), {
        description: err.message,
      })
    },
  })

  const testConnectionMut = useMutation({
    mutationFn: async () => {
      const response = await testProviderConnection({
        path: { id: providerId },
      })
      return requireDeliveryData(response, t)
    },
    onSuccess: (result) => {
      if (result?.success) {
        toast.success(t('dnsProviderDetail.toast.connectionSuccess'), {
          description: result.message,
        })
      } else {
        toast.error(t('dnsProviderDetail.toast.connectionFailed'), {
          description: result?.message,
        })
      }
      refetch()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.connectionFailed'), {
        description: err.message,
      })
    },
  })

  const addDomainMut = useMutation({
    mutationFn: async (data: AddDomainFormData) => {
      const response = await addManagedDomain({
        path: { id: providerId },
        body: {
          domain: data.domain,
          auto_manage: data.auto_manage,
          proxied_by_default: data.proxied_by_default,
          generated_hostname_mode: data.proxied_by_default
            ? 'flat'
            : 'standard',
          sync_generated_records: data.proxied_by_default,
        },
      })
      requireDeliveryData(response, t)
      return { tunnelError: null as string | null }
    },
    onSuccess: ({ tunnelError }) => {
      if (tunnelError) {
        toast.warning(t('dnsProviderDetail.toast.zoneAddedNoTunnel'), {
          description: t('dnsProviderDetail.toast.zoneAddedNoTunnelDesc', {
            error: tunnelError,
          }),
        })
      } else {
        toast.success(
          zoneTunnel.mode === 'tunnel'
            ? t('dnsProviderDetail.toast.zoneAndTunnelAdded')
            : t('dnsProviderDetail.toast.zoneAdded')
        )
      }
      refetchDomains()
      setIsAddDomainDialogOpen(false)
      setZoneTunnel(NO_ZONE_TUNNEL)
      addDomainForm.reset()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.zoneAddFailed'), {
        description: err.message,
      })
    },
  })

  const removeDomainMut = useMutation({
    mutationFn: async (domain: string) => {
      const response = await removeManagedDomain({
        path: { provider_id: providerId, domain },
      })
      if (response.error) throw new Error(deliveryError(response.error, t))
    },
    onSuccess: () => {
      toast.success(t('dnsProviderDetail.toast.zoneRemoved'))
      refetchDomains()
      setDomainToRemove(null)
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.zoneRemoveFailed'), {
        description: err.message,
      })
    },
  })

  const verifyDomainMut = useMutation({
    mutationFn: async (domain: string) => {
      const result = requireDeliveryData(
        await verifyManagedDomain({
          path: { provider_id: providerId, domain },
        }),
        t
      )
      return result
    },
    onSuccess: (result) => {
      if (result.verified) {
        toast.success(t('dnsProviderDetail.toast.zoneVerified'))
      } else {
        toast.error(t('dnsProviderDetail.toast.zoneVerifyFailed'), {
          description:
            result.zone_access_error ??
            result.verification_error ??
            t('dnsProviderDetail.toast.zoneVerifyFallbackDesc'),
        })
      }
      refetchDomains()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.zoneVerifyError'), {
        description: deliveryError(err, t),
      })
    },
  })

  // Per-domain hostname mode: preview before an explicit, breaking apply.
  const [hostnamePreview, setHostnamePreview] = useState<{
    domain: string
    target: 'standard' | 'flat'
    syncDns: boolean
    result: HostnamePreviewResponse
  } | null>(null)
  // The user's adopt/skip choice per conflicting DNS record of the preview.
  // Reset with every preview: a decision only covers the record the user saw.
  const [conflictDecisions, setConflictDecisions] = useState<ConflictDecisions>(
    {}
  )

  const previewModeMut = useMutation({
    mutationFn: async (vars: {
      domain: string
      target: 'standard' | 'flat'
      syncDns: boolean
    }) =>
      requireDeliveryData(
        await previewHostnameMode({
          path: { provider_id: providerId, domain: vars.domain },
          query: { mode: vars.target, sync: vars.syncDns },
        }),
        t
      ),
    onSuccess: (result, vars) => {
      setConflictDecisions({})
      applyModeMut.reset()
      setHostnamePreview({ ...vars, result })
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.previewFailed'), {
        description: err.message,
      })
    },
  })

  const applyModeMut = useMutation({
    mutationFn: async (vars: {
      domain: string
      target: 'standard' | 'flat'
      syncDns: boolean
      decisions: ReturnType<typeof conflictDecisionsRequest>
    }) =>
      requireDeliveryData(
        await applyHostnameMode({
          path: { provider_id: providerId, domain: vars.domain },
          body: {
            mode: vars.target,
            sync_dns: vars.syncDns,
            ...vars.decisions,
          },
        }),
        t
      ),
    onSuccess: () => {
      toast.success(t('dnsProviderDetail.toast.modeApplied'))
      closeHostnamePreview()
      refetchDomains()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.modeApplyFailed'), {
        description: err.message,
      })
      // An apply that stopped part-way may still have saved the new mode.
      refetchDomains()
    },
  })

  const closeHostnamePreview = () => {
    setHostnamePreview(null)
    setConflictDecisions({})
    applyModeMut.reset()
  }
  const hostnameConflicts = hostnamePreview?.syncDns
    ? hostnamePreview.result.conflicts
    : []
  const undecidedConflicts = unresolvedConflicts(
    hostnameConflicts,
    conflictDecisions
  )
  const plannedChanges = plannedDnsChanges(
    hostnamePreview?.result.dns_changes ?? []
  )

  const syncToggleMut = useMutation({
    mutationFn: async (vars: { domain: string; enabled: boolean }) =>
      requireDeliveryData(
        await updateManagedDomain({
          path: { provider_id: providerId, domain: vars.domain },
          body: { sync_generated_records: vars.enabled },
        }),
        t
      ),
    onSuccess: () => {
      refetchDomains()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.syncUpdateFailed'), {
        description: err.message,
      })
    },
  })

  const proxyToggleMut = useMutation({
    mutationFn: async (vars: { domain: string; enabled: boolean }) =>
      requireDeliveryData(
        await updateManagedDomain({
          path: { provider_id: providerId, domain: vars.domain },
          body: { proxied_by_default: vars.enabled },
        }),
        t
      ),
    onSuccess: (_data, vars) => {
      toast.success(
        vars.enabled
          ? t('dnsProviderDetail.toast.proxyEnabled')
          : t('dnsProviderDetail.toast.proxyDisabled')
      )
      refetchDomains()
    },
    onError: (err: Error) => {
      toast.error(t('dnsProviderDetail.toast.proxyUpdateFailed'), {
        description: err.message,
      })
    },
  })

  const editResolver = useMemo(() => zodResolver(createEditFormSchema(t)), [t])
  const addDomainResolver = useMemo(
    () => zodResolver(createAddDomainFormSchema(t)),
    [t]
  )

  // Forms
  const editForm = useForm<EditFormData>({
    resolver: editResolver,
    defaultValues: {
      name: provider?.name || '',
      description: provider?.description || '',
      is_active: provider?.is_active ?? true,
    },
  })

  const addDomainForm = useForm<AddDomainFormData>({
    resolver: addDomainResolver,
    defaultValues: {
      domain: '',
      auto_manage: true,
      proxied_by_default: false,
    },
  })

  // Re-translate active client-side validation messages on locale switch
  // without clearing user input or overwriting server errors.
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    revalidateClientFormErrors(editForm)
    revalidateClientFormErrors(addDomainForm)
  }, [locale, editForm, addDomainForm])

  // Update form values when provider loads
  useEffect(() => {
    if (provider) {
      editForm.reset({
        name: provider.name,
        description: provider.description || '',
        is_active: provider.is_active,
      })
    }
  }, [provider, editForm])

  useEffect(() => {
    if (provider) {
      setBreadcrumbs([
        {
          label: t('dnsProviderDetail.breadcrumbParent'),
          href: '/dns-providers',
        },
        { label: provider.name },
      ])
    }
  }, [provider, setBreadcrumbs, t])

  usePageTitle(provider?.name || t('dnsProviderDetail.fallbackTitle'))

  const backAction = (
    <Button variant="ghost" size="sm" asChild>
      <Link to="/dns-providers">
        <ArrowLeft className="mr-2 size-4" />
        {t('dnsProviderDetail.backToProviders')}
      </Link>
    </Button>
  )

  if (isLoading) {
    return <DnsProviderDetailSkeleton backAction={backAction} />
  }

  if (error || !provider) {
    return (
      <PageState
        variant="failed"
        icon={AlertCircle}
        title={t('dnsProviderDetail.loadError.title')}
        description={t('dnsProviderDetail.loadError.description')}
        action={
          <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
        }
      />
    )
  }

  const providerSupportsZoneSelection = ['cloudflare', 'bunny'].includes(
    provider.provider_type.toLowerCase()
  )
  const verdict = providerVerdict(provider, t)

  return (
    <>
      <Detail
        title={provider.name}
        description={provider.description}
        verdict={<Status tone={verdict.tone} label={verdict.label} />}
        actions={
          <>
            {backAction}
            <Button
              variant="outline"
              size="sm"
              onClick={() => testConnectionMut.mutate()}
              busy={testConnectionMut.isPending}
              busyLabel={t('dnsProviderDetail.actions.testing')}
            >
              <TestTube2 className="mr-2 size-4" />
              {t('dnsProviderDetail.actions.testConnection')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditDialogOpen(true)}
            >
              <Edit className="mr-2 size-4" />
              {t('common.edit')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setIsDeleteDialogOpen(true)}
            >
              <Trash2 className="mr-2 size-4" />
              {t('common.delete')}
            </Button>
          </>
        }
        facts={providerFacts(
          provider,
          managedDomains?.length,
          zones?.zones.length,
          locale,
          t
        )}
        main={
          <>
            {provider.last_error && (
              <Callout
                tone="error"
                title={t('dnsProviderDetail.lastErrorTitle')}
              >
                <span className="break-all font-mono text-xs">
                  {provider.last_error}
                </span>
              </Callout>
            )}

            {/* Managed DNS zones */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>
                    {t('dnsProviderDetail.managedZones.title')}
                  </CardTitle>
                  <CardDescription>
                    {t('dnsProviderDetail.managedZones.description')}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    aria-label={t('common.refresh')}
                    variant="outline"
                    size="sm"
                    onClick={() => refetchDomains()}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setIsAddDomainDialogOpen(true)}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {t('dnsProviderDetail.managedZones.addZone')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {domainsError ? (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {deliveryError(domainsError, t)}{' '}
                      <Button variant="link" onClick={() => refetchDomains()}>
                        {t('common.retry')}
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : domainsLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : !managedDomains?.length ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t('dnsProviderDetail.managedZones.emptyTitle')}</p>
                    <p className="text-sm">
                      {t('dnsProviderDetail.managedZones.emptyDescription')}
                    </p>
                  </div>
                ) : (
                  <ul role="list" className="divide-y rounded-md border">
                    {managedDomains.map((domain) => (
                      <li
                        key={domain.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-medium">
                              {domain.domain}
                            </p>
                            {domain.verified ? (
                              <Badge
                                variant="secondary"
                                className="flex items-center gap-1"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {t('dnsProviderDetail.managedZones.verified')}
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="flex items-center gap-1"
                              >
                                <XCircle className="h-3 w-3" />
                                {t(
                                  'dnsProviderDetail.managedZones.notVerified'
                                )}
                              </Badge>
                            )}
                            {domain.auto_manage && (
                              <Badge variant="outline">
                                {t(
                                  'dnsProviderDetail.managedZones.autoManaged'
                                )}
                              </Badge>
                            )}
                            <Badge
                              variant={
                                domain.generated_hostname_mode === 'flat'
                                  ? 'default'
                                  : 'outline'
                              }
                            >
                              {domain.generated_hostname_mode === 'flat'
                                ? t(
                                    'dnsProviderDetail.managedZones.flatHostnames'
                                  )
                                : t(
                                    'dnsProviderDetail.managedZones.standardHostnames'
                                  )}
                            </Badge>
                            {domain.zone_access_ok === false && (
                              <Badge
                                variant="destructive"
                                className="flex items-center gap-1"
                              >
                                <XCircle className="h-3 w-3" />
                                {t(
                                  'dnsProviderDetail.managedZones.tokenLacksAccess'
                                )}
                              </Badge>
                            )}
                          </div>
                          {domain.zone_id && (
                            <p className="truncate text-sm text-muted-foreground">
                              {t('dnsProviderDetail.managedZones.zoneId', {
                                id: domain.zone_id,
                              })}
                            </p>
                          )}
                          {domain.verification_error && (
                            <p className="truncate text-sm text-destructive">
                              {domain.verification_error}
                            </p>
                          )}
                          {domain.zone_access_error && (
                            <p className="truncate text-sm text-destructive">
                              {domain.zone_access_error}
                            </p>
                          )}
                          {provider?.flat_hostnames_supported && (
                            <div className="grid gap-3 pt-1 sm:grid-cols-2">
                              <div className="space-y-1">
                                <label className="flex items-center gap-2 text-sm">
                                  <Switch
                                    checked={
                                      domain.generated_hostname_mode === 'flat'
                                    }
                                    onCheckedChange={(checked) =>
                                      previewModeMut.mutate({
                                        domain: domain.domain,
                                        target: checked ? 'flat' : 'standard',
                                        syncDns: domain.sync_generated_records,
                                      })
                                    }
                                    disabled={previewModeMut.isPending}
                                  />
                                  {t(
                                    'dnsProviderDetail.managedZones.flatHostnames'
                                  )}
                                </label>
                                <p className="pl-12 text-xs text-muted-foreground">
                                  {t(
                                    'dnsProviderDetail.managedZones.flatHostnamesDesc'
                                  )}
                                </p>
                              </div>
                              <div className="space-y-1">
                                <label className="flex items-center gap-2 text-sm">
                                  <Switch
                                    checked={domain.sync_generated_records}
                                    onCheckedChange={(checked) =>
                                      syncToggleMut.mutate({
                                        domain: domain.domain,
                                        enabled: checked,
                                      })
                                    }
                                    disabled={syncToggleMut.isPending}
                                  />
                                  {t(
                                    'dnsProviderDetail.managedZones.syncDnsRecords'
                                  )}
                                </label>
                                <p className="pl-12 text-xs text-muted-foreground">
                                  {t(
                                    'dnsProviderDetail.managedZones.syncDnsRecordsDesc'
                                  )}
                                </p>
                              </div>
                              {provider.provider_type.toLowerCase() ===
                                'cloudflare' && (
                                <label className="flex items-center gap-2 text-sm">
                                  <Switch
                                    checked={domain.proxied_by_default}
                                    onCheckedChange={(checked) => {
                                      if (
                                        checked &&
                                        domain.generated_hostname_mode !==
                                          'flat'
                                      ) {
                                        toast.error(
                                          t(
                                            'dnsProviderDetail.managedZones.flatRequiredTitle'
                                          ),
                                          {
                                            description: t(
                                              'dnsProviderDetail.managedZones.flatRequiredDesc'
                                            ),
                                          }
                                        )
                                        return
                                      }
                                      proxyToggleMut.mutate({
                                        domain: domain.domain,
                                        enabled: checked,
                                      })
                                    }}
                                    disabled={proxyToggleMut.isPending}
                                  />
                                  {t(
                                    'dnsProviderDetail.managedZones.proxyThroughCloudflare'
                                  )}
                                </label>
                              )}
                            </div>
                          )}
                          {domain.proxied_by_default && (
                            <p className="text-xs text-muted-foreground">
                              {t(
                                'dnsProviderDetail.managedZones.proxiedTlsNote'
                              )}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {!domain.verified && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                verifyDomainMut.mutate(domain.domain)
                              }
                              busy={verifyDomainMut.isPending}
                              busyLabel={t(
                                'dnsProviderDetail.managedZones.verifying'
                              )}
                            >
                              {t('dnsProviderDetail.managedZones.verify')}
                            </Button>
                          )}
                          <Button
                            aria-label={t(
                              'dnsProviderDetail.managedZones.removeDomainAria'
                            )}
                            variant="ghost"
                            size="icon"
                            onClick={() => setDomainToRemove(domain)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        }
        aside={
          <>
            {/* Credentials (masked) */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {t('dnsProviderDetail.credentials.title')}
                </CardTitle>
                <CardDescription>
                  {t('dnsProviderDetail.credentials.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4">
                  {Object.entries(
                    provider.credentials as Record<string, unknown>
                  ).map(([key, value]) => (
                    <div key={key} className="space-y-1">
                      <p className="text-sm font-medium">{key}</p>
                      <p className="text-sm text-muted-foreground font-mono">
                        {String(value)}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Zones */}
            {zonesError && (
              <Callout
                tone="error"
                title={t('dnsProviderDetail.availableZones.loadErrorTitle')}
              >
                {deliveryError(zonesQueryError, t)}{' '}
                <Button variant="link" onClick={() => refetchZones()}>
                  {t('common.retry')}
                </Button>
              </Callout>
            )}
            {zones && zones.zones.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {t('dnsProviderDetail.availableZones.title')}
                  </CardTitle>
                  <CardDescription>
                    {t('dnsProviderDetail.availableZones.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul role="list" className="divide-y rounded-md border">
                    {zones.zones.map((zone) => (
                      <li
                        key={zone.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{zone.name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {t('dnsProviderDetail.availableZones.idLabel', {
                              id: zone.id,
                            })}
                          </p>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {zone.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        }
      />

      {/* Hostname mode preview / confirm dialog */}
      <Dialog
        open={!!hostnamePreview}
        onOpenChange={(open) => {
          if (!open) closeHostnamePreview()
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {hostnamePreview?.target === 'flat'
                ? t('dnsProviderDetail.hostnamePreview.titleFlat', {
                    domain: hostnamePreview?.domain ?? '',
                  })
                : t('dnsProviderDetail.hostnamePreview.titleStandard', {
                    domain: hostnamePreview?.domain ?? '',
                  })}
            </DialogTitle>
            <DialogDescription>
              {t('dnsProviderDetail.hostnamePreview.description')}
            </DialogDescription>
          </DialogHeader>

          {hostnamePreview?.result.zone_access_ok === false && (
            <Callout
              tone="error"
              title={t('dnsProviderDetail.hostnamePreview.tokenNoAccessTitle')}
            >
              {t('dnsProviderDetail.hostnamePreview.tokenNoAccessDesc')}
            </Callout>
          )}

          <div className="max-h-80 space-y-4 overflow-y-auto">
            <div>
              <p className="mb-1 text-sm font-medium">
                {t('dnsProviderDetail.hostnamePreview.hostnameChanges', {
                  count: hostnamePreview?.result.hostname_changes.length ?? 0,
                })}
              </p>
              {hostnamePreview?.result.hostname_changes.length ? (
                <ul className="space-y-1 text-sm">
                  {hostnamePreview.result.hostname_changes.map((c, i) => (
                    <li key={i} className="font-mono text-xs">
                      {c.old} → {c.new}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('dnsProviderDetail.hostnamePreview.noHostnameChanges')}
                </p>
              )}
            </div>

            {hostnameConflicts.length > 0 && (
              <HostnameConflictList
                conflicts={hostnameConflicts}
                decisions={conflictDecisions}
                onDecide={(conflict, decision) =>
                  setConflictDecisions((current) => ({
                    ...current,
                    [conflictKey(conflict)]: decision,
                  }))
                }
                disabled={applyModeMut.isPending}
              />
            )}

            {hostnamePreview?.syncDns && (
              <div>
                <p className="mb-1 text-sm font-medium">
                  {t('dnsProviderDetail.hostnamePreview.dnsRecordChanges', {
                    count: plannedChanges.length,
                  })}
                </p>
                {plannedChanges.length ? (
                  <ul className="space-y-1 text-sm">
                    {plannedChanges.map((c, i) => (
                      <li key={i} className="font-mono text-xs">
                        {c.action} {c.record_type} {c.name}
                        {c.value ? ` → ${c.value}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t('dnsProviderDetail.hostnamePreview.noDnsRecordChanges')}
                  </p>
                )}
              </div>
            )}
          </div>

          {applyModeMut.isError && (
            <Callout
              tone="error"
              title={t('dnsProviderDetail.hostnamePreview.applyFailedTitle')}
            >
              {deliveryError(applyModeMut.error, t)}{' '}
              {t('dnsProviderDetail.hostnamePreview.applyFailedRetryHint')}
            </Callout>
          )}

          <DialogFooter className="gap-2 sm:items-center">
            {undecidedConflicts.length > 0 && (
              <p className="text-sm text-muted-foreground sm:mr-auto">
                {tPlural(
                  undecidedConflicts.length,
                  'dnsProviderDetail.hostnamePreview.undecided.one',
                  'dnsProviderDetail.hostnamePreview.undecided.other',
                  { count: undecidedConflicts.length }
                )}
              </p>
            )}
            <Button variant="outline" onClick={closeHostnamePreview}>
              {t('common.cancel')}
            </Button>
            {applyModeMut.isError && hostnamePreview && (
              <Button
                variant="outline"
                onClick={() =>
                  previewModeMut.mutate({
                    domain: hostnamePreview.domain,
                    target: hostnamePreview.target,
                    syncDns: hostnamePreview.syncDns,
                  })
                }
                busy={previewModeMut.isPending}
                busyLabel={t('dnsProviderDetail.hostnamePreview.previewing')}
              >
                {t('dnsProviderDetail.hostnamePreview.previewAgain')}
              </Button>
            )}
            <Button
              onClick={() =>
                hostnamePreview &&
                applyModeMut.mutate({
                  domain: hostnamePreview.domain,
                  target: hostnamePreview.target,
                  syncDns: hostnamePreview.syncDns,
                  decisions: conflictDecisionsRequest(
                    hostnameConflicts,
                    conflictDecisions
                  ),
                })
              }
              disabled={
                undecidedConflicts.length > 0 || previewModeMut.isPending
              }
              busy={applyModeMut.isPending}
              busyLabel={t('dnsProviderDetail.hostnamePreview.applying')}
            >
              {t('dnsProviderDetail.hostnamePreview.applyChange')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('dnsProviderDetail.editDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('dnsProviderDetail.editDialog.description')}
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form
              onSubmit={editForm.handleSubmit((data) =>
                updateProviderMut.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('dnsProviderDetail.editDialog.name')}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('dnsProviderDetail.editDialog.descriptionField')}
                    </FormLabel>
                    <FormControl>
                      <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {t('dnsProviderDetail.editDialog.active')}
                      </FormLabel>
                      <FormDescription>
                        {t('dnsProviderDetail.editDialog.activeDesc')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {provider.provider_type.toLowerCase() === 'cloudflare' && (
                <FormField
                  control={addDomainForm.control}
                  name="proxied_by_default"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border border-orange-500/30 bg-orange-500/5 p-4">
                      <div className="space-y-0.5 pr-4">
                        <FormLabel className="text-base">
                          {t(
                            'dnsProviderDetail.managedZones.proxyThroughCloudflare'
                          )}
                        </FormLabel>
                        <FormDescription>
                          {t('dnsProviderDetail.editDialog.proxyDesc')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  busy={updateProviderMut.isPending}
                  busyLabel={t('dnsProviderDetail.editDialog.saving')}
                >
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Add managed zone dialog */}
      <Dialog
        open={isAddDomainDialogOpen}
        onOpenChange={setIsAddDomainDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('dnsProviderDetail.addZoneDialog.title')}
            </DialogTitle>
            <DialogDescription>
              {t('dnsProviderDetail.addZoneDialog.description')}
            </DialogDescription>
          </DialogHeader>
          <Form {...addDomainForm}>
            <form
              onSubmit={addDomainForm.handleSubmit((data) =>
                addDomainMut.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={addDomainForm.control}
                name="domain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('dnsProviderDetail.addZoneDialog.dnsZone')}
                    </FormLabel>
                    <FormControl>
                      {providerSupportsZoneSelection ? (
                        <SearchableSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          options={selectableZones.map((zone) => ({
                            value: zone.name,
                            label: zone.name,
                            keywords: zone.id,
                          }))}
                          placeholder={
                            zonesPending
                              ? t(
                                  'dnsProviderDetail.addZoneDialog.loadingZones'
                                )
                              : t('dnsProviderDetail.addZoneDialog.selectZone')
                          }
                          searchPlaceholder={t(
                            'dnsProviderDetail.addZoneDialog.searchZones'
                          )}
                          emptyText={t(
                            'dnsProviderDetail.addZoneDialog.noZonesFound'
                          )}
                          disabled={
                            zonesPending ||
                            zonesError ||
                            selectableZones.length === 0
                          }
                        />
                      ) : (
                        <Input placeholder="example.com" {...field} />
                      )}
                    </FormControl>
                    <FormDescription>
                      {providerSupportsZoneSelection
                        ? t('dnsProviderDetail.addZoneDialog.selectZoneDesc')
                        : t('dnsProviderDetail.addZoneDialog.manualZoneDesc')}
                    </FormDescription>
                    {providerSupportsZoneSelection && zonesError && (
                      <p className="text-sm text-destructive">
                        {deliveryError(zonesQueryError, t)}{' '}
                        <Button
                          type="button"
                          variant="link"
                          onClick={() => refetchZones()}
                        >
                          {t('common.retry')}
                        </Button>
                      </p>
                    )}
                    {providerSupportsZoneSelection &&
                      !zonesPending &&
                      !zonesError &&
                      zones?.zones.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          {t(
                            'dnsProviderDetail.addZoneDialog.noAccessibleZones'
                          )}
                        </p>
                      )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={addDomainForm.control}
                name="auto_manage"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {t('dnsProviderDetail.addZoneDialog.autoManage')}
                      </FormLabel>
                      <FormDescription>
                        {t('dnsProviderDetail.addZoneDialog.autoManageDesc')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <ZoneTunnelChoice
                providerType={provider.provider_type}
                value={zoneTunnel}
                onChange={setZoneTunnel}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddDomainDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  busy={addDomainMut.isPending}
                  busyLabel={t('dnsProviderDetail.addZoneDialog.adding')}
                  disabled={
                    (zoneTunnel.mode === 'tunnel' &&
                      zoneTunnel.nodeIds.length === 0) ||
                    (providerSupportsZoneSelection &&
                      (zonesPending ||
                        zonesError ||
                        selectableZones.length === 0 ||
                        !addDomainForm.watch('domain')))
                  }
                >
                  {t('dnsProviderDetail.managedZones.addZone')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Provider Dialog */}
      <ConfirmDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        resourceType={t('dnsProviderDetail.deleteProvider.resourceType')}
        resourceName={provider.name}
        confirmLabel={t('dnsProviderDetail.deleteProvider.confirmLabel')}
        consequences={t('dnsProviderDetail.deleteProvider.consequences')}
        isPending={deleteProviderMut.isPending}
        onConfirm={() => deleteProviderMut.mutate()}
      />

      {/* Remove managed zone dialog */}
      <ConfirmDeleteDialog
        open={domainToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setDomainToRemove(null)
        }}
        resourceType={t('dnsProviderDetail.removeZone.resourceType')}
        resourceName={domainToRemove?.domain ?? ''}
        verb={t('dnsProviderDetail.removeZone.verb')}
        confirmLabel={t('dnsProviderDetail.removeZone.confirmLabel')}
        consequences={t('dnsProviderDetail.removeZone.consequences', {
          provider: provider.name,
        })}
        isPending={removeDomainMut.isPending}
        onConfirm={() => {
          if (domainToRemove) removeDomainMut.mutate(domainToRemove.domain)
        }}
      />
    </>
  )
}
