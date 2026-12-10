// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  applyDomainDeliveryBinding,
  getEnvironments,
  listDnsProviders,
  listManagedDomains,
  previewDomainDeliveryBinding,
  type DomainDeliveryBindingResponse,
  type DomainDeliveryPreviewResponse,
} from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ScrollRegion } from '@/components/ui/scroll-region'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { deliveryError, requireDeliveryData } from './delivery-errors'
import {
  deliveryProfilePickerQueryKey,
  fetchDeliveryProfilePicker,
  includeDeliveryProfile,
} from './delivery-queries'
import {
  DeliveryProfileLimitNote,
  DeliveryProfileSelect,
} from './DeliveryProfileSelect'

function createSetupSchema(t: TranslateFn) {
  return z.object({
    hostname: z
      .string()
      .trim()
      .min(1, t('domainDelivery.setup.validation.hostnameRequired')),
    environment: z
      .string()
      .min(1, t('domainDelivery.setup.validation.environmentRequired')),
    dnsProvider: z
      .string()
      .min(1, t('domainDelivery.setup.validation.dnsProviderRequired')),
    zone: z.string().min(1, t('domainDelivery.setup.validation.zoneRequired')),
    origin: z
      .string()
      .trim()
      .min(1, t('domainDelivery.setup.validation.originRequired')),
    profile: z.string(),
  })
}

type SetupForm = z.infer<ReturnType<typeof createSetupSchema>>

function collectClientErrorPaths(
  errors: Record<string, unknown>,
  prefix = ''
): string[] {
  const paths: string[] = []
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== 'object') continue
    const path = prefix ? `${prefix}.${key}` : key
    if (
      'type' in value &&
      typeof (value as { type?: unknown }).type === 'string'
    ) {
      const errType = (value as { type: string }).type
      if (errType !== 'server' && errType !== 'manual') {
        paths.push(path)
      }
    } else {
      paths.push(
        ...collectClientErrorPaths(value as Record<string, unknown>, path)
      )
    }
  }
  return paths
}

function formatOwnershipStatus(status: string, t: TranslateFn): string {
  switch (status) {
    case 'not_found':
      return t('domainDelivery.ownership.notFound')
    case 'unmanaged':
      return t('domainDelivery.ownership.unmanaged')
    case 'owned':
      return t('domainDelivery.ownership.owned')
    case 'owned_by_other':
      return t('domainDelivery.ownership.ownedByOther')
    case 'orphaned':
      return t('domainDelivery.ownership.orphaned')
    case 'blocked_by_other':
      return t('domainDelivery.ownership.blockedByOther')
    case 'registry_conflict':
      return t('domainDelivery.ownership.registryConflict')
    default:
      return status.replace(/_/g, ' ')
  }
}

export function DomainDeliverySetup({
  projectId,
  open,
  onOpenChange,
  initialHostname = '',
  initialEnvironmentId,
  initialBinding,
}: {
  projectId: number
  open: boolean
  onOpenChange: (open: boolean) => void
  initialHostname?: string
  initialEnvironmentId?: number
  initialBinding?: DomainDeliveryBindingResponse
}) {
  const { t, locale, formatDate } = useI18n()
  const client = useQueryClient()
  const [preview, setPreview] = useState<DomainDeliveryPreviewResponse | null>(
    null
  )
  const [adopt, setAdopt] = useState(false)
  const resolver = useMemo(() => zodResolver(createSetupSchema(t)), [t])
  const form = useForm<SetupForm>({
    resolver,
    defaultValues: {
      hostname: initialHostname,
      environment: initialEnvironmentId ? String(initialEnvironmentId) : '',
      dnsProvider: initialBinding ? String(initialBinding.dns_provider_id) : '',
      zone: initialBinding?.zone ?? '',
      origin: initialBinding?.origin_target ?? '',
      profile: initialBinding ? String(initialBinding.delivery_profile_id) : '',
    },
  })
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = collectClientErrorPaths(
      form.formState.errors as Record<string, unknown>
    )
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields as Array<keyof SetupForm>)
    }
  }, [locale, form])
  const providerId = useWatch({ control: form.control, name: 'dnsProvider' })
  const profiles = useQuery({
    queryKey: deliveryProfilePickerQueryKey,
    queryFn: fetchDeliveryProfilePicker,
    enabled: open,
  })
  // The binding being changed keeps its profile in the picker even when that
  // profile is not on the first page by name.
  const profileOptions = includeDeliveryProfile(
    profiles.data?.items ?? [],
    initialBinding && {
      id: initialBinding.delivery_profile_id,
      name: initialBinding.delivery_profile_name,
      provider_kind: initialBinding.provider_kind,
    }
  )
  const environments = useQuery({
    queryKey: ['delivery-environments', projectId],
    queryFn: async () =>
      requireDeliveryData(
        await getEnvironments({ path: { project_id: projectId } }),
        t
      ),
    enabled: open,
  })
  const providers = useQuery({
    queryKey: ['delivery-dns-providers'],
    queryFn: async () => requireDeliveryData(await listDnsProviders(), t),
    enabled: open,
  })
  const zones = useQuery({
    queryKey: ['delivery-zones', providerId],
    queryFn: async () =>
      requireDeliveryData(
        await listManagedDomains({ path: { id: Number(providerId) } }),
        t
      ),
    enabled: open && !!providerId,
  })
  const inspect = useMutation({
    mutationFn: async (values: SetupForm) =>
      requireDeliveryData(
        await previewDomainDeliveryBinding({
          path: { project_id: projectId },
          body: {
            hostname: values.hostname,
            environment_id: Number(values.environment),
            dns_provider_id: Number(values.dnsProvider),
            zone: values.zone,
            origin_target: values.origin,
            delivery_profile_id: values.profile ? Number(values.profile) : null,
          },
        }),
        t
      ),
    onSuccess: (result) => {
      setPreview(result)
      setAdopt(false)
    },
  })
  const apply = useMutation({
    mutationFn: async () => {
      if (!preview)
        throw new Error(t('domainDelivery.setup.error.previewRequired'))
      return requireDeliveryData(
        await applyDomainDeliveryBinding({
          path: { project_id: projectId },
          body: {
            preview_id: preview.preview_id,
            adopt_records: adopt
              ? [
                  {
                    name: preview.record.name,
                    record_type: preview.record.record_type,
                  },
                ]
              : [],
          },
        }),
        t
      )
    },
    onError: () => {
      client.invalidateQueries({ queryKey: ['delivery-bindings', projectId] })
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['delivery-bindings', projectId] })
      client.invalidateQueries({
        queryKey: ['delivery-custom-domains', projectId],
      })
      client.invalidateQueries({
        predicate: (query) =>
          JSON.stringify(query.queryKey).includes(
            'listCustomDomainsForProject'
          ),
      })
      toast.success(t('domainDelivery.setup.toastAppliedTitle'), {
        description: t('domainDelivery.setup.toastAppliedDesc'),
      })
      onOpenChange(false)
    },
  })
  const pending = inspect.isPending || apply.isPending
  const loading =
    profiles.isPending || environments.isPending || providers.isPending
  const queryError = profiles.error ?? environments.error ?? providers.error
  const providerFallbackLabel =
    preview?.provider_kind === 'direct'
      ? t('domainDelivery.providerKind.direct')
      : preview?.provider_kind === 'bunny'
        ? 'Bunny'
        : 'Cloudflare'

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {preview
              ? t('domainDelivery.setup.titleReview')
              : t('domainDelivery.setup.titleConfigure')}
          </DialogTitle>
          <DialogDescription>
            {preview
              ? t('domainDelivery.setup.descReview')
              : t('domainDelivery.setup.descConfigure')}
          </DialogDescription>
        </DialogHeader>
        <ol
          aria-label={t('domainDelivery.setup.progressAria')}
          className="mb-2 flex items-center gap-3 text-xs text-muted-foreground"
        >
          <li className={!preview ? 'font-medium text-foreground' : ''}>
            {t('domainDelivery.setup.step1')}
          </li>
          <ArrowRight className="size-3" />
          <li className={preview ? 'font-medium text-foreground' : ''}>
            {t('domainDelivery.setup.step2')}
          </li>
          <ArrowRight className="size-3" />
          <li>{t('domainDelivery.setup.step3')}</li>
        </ol>
        {preview ? (
          <div className="space-y-5">
            <div className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-all font-medium">
                  {form.getValues('hostname')}
                </h3>
                <Badge variant="secondary">
                  {profileOptions.find(
                    (profile) => profile.id === preview.profile_id
                  )?.name ?? providerFallbackLabel}
                </Badge>
              </div>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
                <dt className="text-muted-foreground">
                  {t('domainDelivery.setup.field.environment')}
                </dt>
                <dd>
                  {
                    environments.data?.find(
                      (environment) =>
                        String(environment.id) === form.getValues('environment')
                    )?.name
                  }
                </dd>
                <dt className="text-muted-foreground">
                  {t('domainDelivery.setup.review.routing')}
                </dt>
                <dd>
                  {preview.routing.will_create_custom_domain
                    ? t('domainDelivery.setup.review.routingCreate')
                    : t('domainDelivery.setup.review.routingExisting')}
                </dd>
                <dt className="text-muted-foreground">
                  {t('domainDelivery.setup.review.originTls')}
                </dt>
                <dd>{t('domainDelivery.setup.review.originTlsValue')}</dd>
                <dt className="text-muted-foreground">
                  {t('domainDelivery.setup.review.previewExpires')}
                </dt>
                <dd>{formatDate(preview.expires_at, 'dateTime')}</dd>
              </dl>
            </div>
            <ScrollRegion
              className="rounded-lg border"
              regionLabel={t('domainDelivery.setup.table.regionLabel')}
            >
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  {t('domainDelivery.setup.table.caption')}
                </caption>
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="p-3">
                      {t('domainDelivery.setup.table.colName')}
                    </th>
                    <th className="p-3">
                      {t('domainDelivery.setup.table.colType')}
                    </th>
                    <th className="p-3">
                      {t('domainDelivery.setup.table.colDestination')}
                    </th>
                    <th className="p-3">
                      {t('domainDelivery.setup.table.colProxy')}
                    </th>
                    <th className="p-3">
                      {t('domainDelivery.setup.table.colOwnership')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 font-mono">{preview.record.name}</td>
                    <td className="p-3">{preview.record.record_type}</td>
                    <td className="p-3 font-mono">{preview.record.value}</td>
                    <td className="p-3">
                      {preview.record.proxied
                        ? t('domainDelivery.setup.table.proxyEnabled')
                        : t('domainDelivery.setup.table.proxyDisabled')}
                    </td>
                    <td className="p-3">
                      {formatOwnershipStatus(
                        preview.record.ownership_status,
                        t
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </ScrollRegion>
            {preview.record.requires_adoption && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4">
                <p className="text-sm font-medium">
                  {t('domainDelivery.setup.adopt.title')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('domainDelivery.setup.adopt.description')}
                </p>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                  <Checkbox
                    checked={adopt}
                    onCheckedChange={(value) => setAdopt(value === true)}
                    disabled={pending}
                  />
                  <span>
                    {t('domainDelivery.setup.adopt.checkboxPrefix', {
                      recordType: preview.record.record_type,
                    })}{' '}
                    <strong>{preview.record.name}</strong>{' '}
                    {t('domainDelivery.setup.adopt.checkboxInZone', {
                      zone: form.getValues('zone'),
                    })}
                  </span>
                </label>
              </div>
            )}
            {preview.warnings.map((warning, index) => (
              <Alert key={index}>
                <AlertDescription>{warning}</AlertDescription>
              </Alert>
            ))}
            {apply.isError && (
              <Alert variant="destructive">
                <AlertTitle>
                  {t('domainDelivery.setup.applyError.title')}
                </AlertTitle>
                <AlertDescription>
                  {deliveryError(apply.error, t)}{' '}
                  {t('domainDelivery.setup.applyError.hint')}
                </AlertDescription>
              </Alert>
            )}
            <DialogFooter className="gap-2">
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setPreview(null)
                  apply.reset()
                }}
              >
                <ArrowLeft className="mr-2 size-4" />
                {t('common.back')}
              </Button>
              <Button
                variant="outline"
                disabled={pending}
                onClick={() => onOpenChange(false)}
              >
                {t('domainDelivery.setup.actions.skip')}
              </Button>
              <Button
                disabled={
                  pending || (preview.record.requires_adoption && !adopt)
                }
                onClick={() => apply.mutate()}
              >
                {apply.isPending
                  ? t('domainDelivery.setup.actions.applying')
                  : t('domainDelivery.setup.actions.confirmApply')}
              </Button>
            </DialogFooter>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : queryError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {deliveryError(queryError, t)}{' '}
              <Button
                variant="link"
                onClick={() => {
                  profiles.refetch()
                  environments.refetch()
                  providers.refetch()
                }}
              >
                {t('common.retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <Form {...form}>
            <form
              className="space-y-5"
              onSubmit={form.handleSubmit((values) => inspect.mutate(values))}
            >
              {(profileOptions.length === 0 || !providers.data?.length) && (
                <Alert>
                  <AlertTitle>
                    {t('domainDelivery.setup.missingPrereq.title')}
                  </AlertTitle>
                  <AlertDescription>
                    {t('domainDelivery.setup.missingPrereq.prefix')}{' '}
                    <Link className="underline" to="/dns-providers">
                      {t('domainDelivery.setup.missingPrereq.dnsProviderLink')}
                    </Link>{' '}
                    {t('domainDelivery.setup.missingPrereq.middle')}{' '}
                    <Link className="underline" to="/delivery-profiles">
                      {t(
                        'domainDelivery.setup.missingPrereq.deliveryProfileLink'
                      )}
                    </Link>{' '}
                    {t('domainDelivery.setup.missingPrereq.suffix')}
                  </AlertDescription>
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="hostname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('domainDelivery.setup.field.hostname')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="shop.example.com"
                          autoComplete="off"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="environment"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('domainDelivery.setup.field.environment')}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t(
                                'domainDelivery.setup.field.environmentPlaceholder'
                              )}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {environments.data?.map((environment) => (
                            <SelectItem
                              key={environment.id}
                              value={String(environment.id)}
                            >
                              {environment.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="origin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('domainDelivery.setup.field.origin')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'domainDelivery.setup.field.originPlaceholder'
                        )}
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      {t('domainDelivery.setup.field.originHelp')}
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="dnsProvider"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('domainDelivery.setup.field.dnsProvider')}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value)
                          form.setValue('zone', '')
                        }}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t(
                                'domainDelivery.setup.field.dnsProviderPlaceholder'
                              )}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {providers.data
                            ?.filter((provider) => provider.is_active)
                            .map((provider) => (
                              <SelectItem
                                key={provider.id}
                                value={String(provider.id)}
                              >
                                {provider.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="zone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('domainDelivery.setup.field.zone')}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={!providerId || zones.isPending}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                providerId && zones.isPending
                                  ? t('domainDelivery.setup.field.loadingZones')
                                  : t(
                                      'domainDelivery.setup.field.zonePlaceholder'
                                    )
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {zones.data?.map((zone) => (
                            <SelectItem key={zone.id} value={zone.domain}>
                              {zone.domain}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {zones.isError && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {deliveryError(zones.error, t)}{' '}
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => zones.refetch()}
                    >
                      {t('common.retry')}
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
              {!!providerId && zones.isSuccess && !zones.data.length && (
                <p className="text-sm text-muted-foreground">
                  {t('domainDelivery.setup.noZones.prefix')}{' '}
                  <Link
                    className="underline"
                    to={`/dns-providers/${providerId}`}
                  >
                    {t('domainDelivery.setup.noZones.link')}
                  </Link>{' '}
                  {t('domainDelivery.setup.noZones.suffix')}
                </p>
              )}
              <FormField
                control={form.control}
                name="profile"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('domainDelivery.setup.field.profile')}
                    </FormLabel>
                    <FormControl>
                      <DeliveryProfileSelect
                        profiles={profileOptions}
                        value={field.value}
                        onChange={field.onChange}
                        inheritLabel={t(
                          'domainDelivery.setup.field.profileInherit'
                        )}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      {t('domainDelivery.setup.field.profileHelp')}
                    </p>
                    <DeliveryProfileLimitNote listing={profiles.data} />
                    <FormMessage />
                  </FormItem>
                )}
              />
              {inspect.isError && (
                <Alert variant="destructive">
                  <AlertTitle>
                    {t('domainDelivery.setup.previewErrorTitle')}
                  </AlertTitle>
                  <AlertDescription>
                    {deliveryError(inspect.error, t)}
                  </AlertDescription>
                </Alert>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => onOpenChange(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    pending ||
                    profileOptions.length === 0 ||
                    !providers.data?.length ||
                    !environments.data?.length
                  }
                >
                  {inspect.isPending
                    ? t('domainDelivery.setup.actions.inspecting')
                    : t('domainDelivery.setup.actions.preview')}
                  <ArrowRight className="ml-2 size-4" />
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
