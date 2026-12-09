// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createRouteMutation,
  listDomainsOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PageHeader } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DomainSelector } from '@/components/domains/DomainSelector'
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
import { NumberInput } from '@/components/ui/number-input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { usePlatformCapabilities } from '@/hooks/usePlatformCapabilities'
import { useI18n, type TranslateFn } from '@/i18n'
import { reportRouteSaveError } from '@/lib/proxy-write-problems'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Info,
  Layers,
  Lock,
  Router,
  Server,
} from 'lucide-react'
import {
  DomainFieldHint,
  type ManagedDomainsStatus,
} from '@/components/routes/DomainFieldHint'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

function createAddRouteSchema(t: TranslateFn) {
  return z
    .object({
      routeType: z.enum(['http', 'tls']),
      domainInputType: z.enum(['select', 'manual']),
      domain: z.string().min(1, t('routesPage.validation.domainRequired')),
      subdomain: z.string().optional(),
      host: z.string().min(1, t('routesPage.validation.hostRequired')),
      port: z
        .number({ message: t('addRoute.validation.portNumber') })
        .min(1, t('addRoute.validation.portMin'))
        .max(65535, t('routesPage.validation.portMax')),
    })
    .refine(
      (data) => {
        // Only require subdomain when selecting a wildcard domain from dropdown
        // Manual entry allows wildcards directly (e.g., *.example.com)
        if (
          data.domainInputType === 'select' &&
          data.domain &&
          data.domain.includes('*.')
        ) {
          return data.subdomain && data.subdomain.trim().length > 0
        }
        return true
      },
      {
        message: t('addRoute.validation.subdomainRequired'),
        path: ['subdomain'],
      }
    )
}

type AddRouteFormData = z.infer<ReturnType<typeof createAddRouteSchema>>

export function AddRoute() {
  const { locale, t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const navigate = useNavigate()
  const { accessMode } = usePlatformCapabilities()
  const isLocalMode = useMemo(() => accessMode === 'local', [accessMode])

  const {
    data: domainsData,
    isPending: domainsPending,
    isError: domainsFailed,
  } = useQuery({
    ...listDomainsOptions({
      query: { page_size: 1 },
    }),
  })

  const hasAvailableDomains = useMemo(
    () => (domainsData?.total ?? 0) > 0,
    [domainsData]
  )

  // A failed or running read must not be worded as "you have no domains".
  const managedDomainsStatus: ManagedDomainsStatus = domainsPending
    ? 'pending'
    : domainsFailed
      ? 'error'
      : hasAvailableDomains
        ? 'available'
        : 'empty'

  useEffect(() => {
    setBreadcrumbs([
      {
        label: t('routesPage.breadcrumbParent'),
        href: '/settings/load-balancer',
      },
      { label: t('routesPage.addRoute') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('routesPage.addRoute'))

  const resolver = useMemo(() => zodResolver(createAddRouteSchema(t)), [t])

  const form = useForm<AddRouteFormData>({
    resolver,
    defaultValues: {
      routeType: 'http',
      domainInputType:
        isLocalMode || !hasAvailableDomains ? 'manual' : 'select',
      domain: '',
      subdomain: '',
      host: '',
      port: 80,
    },
  })

  // Re-translate active client-side validation messages on locale switch without
  // overwriting backend refusal errors (`type: 'server'`) or resetting input.
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof AddRouteFormData, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([field]) => field)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  // Update domainInputType when hasAvailableDomains or isLocalMode changes
  useEffect(() => {
    if (isLocalMode || !hasAvailableDomains) {
      form.setValue('domainInputType', 'manual')
    }
  }, [isLocalMode, hasAvailableDomains, form])

  const createRoute = useMutation({
    ...createRouteMutation(),
    meta: {
      errorTitle: t('addRoute.createErrorTitle'),
    },
    onSuccess: () => {
      toast.success(t('addRoute.createdToast'))
      navigate('/settings/load-balancer')
    },
    // A refusal about the domain or the backend is shown on that field, where
    // the operator can change it; anything else gets the failure toast.
    onError: (error, _variables, _onMutateResult, context) => {
      reportRouteSaveError(error, context, (field, message) =>
        form.setError(field, { type: 'server', message })
      )
    },
  })

  const watchedRouteType = useWatch({
    control: form.control,
    name: 'routeType',
  })
  const watchedDomainInputType = useWatch({
    control: form.control,
    name: 'domainInputType',
  })
  const watchedDomain = useWatch({ control: form.control, name: 'domain' })
  const watchedHost = useWatch({ control: form.control, name: 'host' })
  const watchedPort = useWatch({ control: form.control, name: 'port' })

  // Only show subdomain field when selecting a wildcard domain from the dropdown
  // When manually entering, users can type the full domain including wildcards
  const showSubdomainField = useMemo(
    () =>
      watchedDomainInputType === 'select' &&
      watchedDomain &&
      watchedDomain.includes('*.'),
    [watchedDomainInputType, watchedDomain]
  )

  const handleSubmit = async (data: AddRouteFormData) => {
    let finalDomain = data.domain

    // If selecting a wildcard domain from dropdown, construct the final domain with subdomain
    if (showSubdomainField) {
      if (!data.subdomain || data.subdomain.trim() === '') {
        toast.error(t('addRoute.validation.subdomainRequired'))
        return
      }
      finalDomain = data.domain.replace('*.', `${data.subdomain}.`)
    }

    try {
      await createRoute.mutateAsync({
        body: {
          domain: finalDomain,
          host: data.host,
          port: data.port,
          route_type: data.routeType,
        },
      })
    } catch {
      /* Handled by createRoute.onError via reportRouteSaveError. */
    }
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="w-full min-w-0 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            aria-label={t('common.back')}
            variant="ghost"
            size="icon"
            onClick={() => navigate('/settings/load-balancer')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={t('routesPage.addRoute')}
            description={t('addRoute.description')}
          />
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            {/* Section 1: Routing Type */}
            <Card>
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Router className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">
                    {t('addRoute.routingTypeTitle')}
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('addRoute.routingTypeDescription')}
                </p>

                <FormField
                  control={form.control}
                  name="routeType"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          value={field.value}
                          className="grid gap-4 md:grid-cols-2"
                        >
                          {/* HTTP Routing Card */}
                          <Card
                            className={`relative cursor-pointer border-2 transition-colors ${
                              field.value === 'http'
                                ? 'border-primary bg-primary/5'
                                : 'border-border hover:border-primary/50'
                            }`}
                          >
                            <label className="flex cursor-pointer flex-col p-4">
                              <div className="flex items-start gap-3">
                                <RadioGroupItem
                                  value="http"
                                  id="http"
                                  className="mt-1"
                                />
                                <div className="flex-1 space-y-2">
                                  <div className="flex items-center gap-2">
                                    <Globe className="h-5 w-5 text-blue-500" />
                                    <span className="font-semibold">
                                      {t('addRoute.httpRoutingTitle')}
                                    </span>
                                    <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-2 py-0.5 rounded">
                                      {t('addRoute.recommendedBadge')}
                                    </span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">
                                    {t('addRoute.httpRoutingDescription')}
                                  </p>
                                  <div className="space-y-1 text-sm pt-2">
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Layers className="h-4 w-4" />
                                      <span>{t('addRoute.httpLayer')}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Server className="h-4 w-4" />
                                      <span>
                                        {t('addRoute.httpInspection')}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Lock className="h-4 w-4" />
                                      <span>{t('addRoute.httpSsl')}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </label>
                          </Card>

                          {/* TLS/SNI Routing Card */}
                          <Card
                            className={`relative cursor-pointer border-2 transition-colors ${
                              field.value === 'tls'
                                ? 'border-primary bg-primary/5'
                                : 'border-border hover:border-primary/50'
                            }`}
                          >
                            <label className="flex cursor-pointer flex-col p-4">
                              <div className="flex items-start gap-3">
                                <RadioGroupItem
                                  value="tls"
                                  id="tls"
                                  className="mt-1"
                                />
                                <div className="flex-1 space-y-2">
                                  <div className="flex items-center gap-2">
                                    <Lock className="h-5 w-5 text-green-500" />
                                    <span className="font-semibold">
                                      {t('addRoute.tlsRoutingTitle')}
                                    </span>
                                    <span className="text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 px-2 py-0.5 rounded">
                                      {t('addRoute.passthroughBadge')}
                                    </span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">
                                    {t('addRoute.tlsRoutingDescription')}
                                  </p>
                                  <div className="space-y-1 text-sm pt-2">
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Layers className="h-4 w-4" />
                                      <span>{t('addRoute.tlsLayer')}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Server className="h-4 w-4" />
                                      <span>
                                        {t('addRoute.tlsPassthrough')}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <Lock className="h-4 w-4" />
                                      <span>{t('addRoute.tlsE2e')}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </label>
                          </Card>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {watchedRouteType === 'tls' && (
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                      <strong>{t('addRoute.tlsAlertPrefix')}</strong>
                      {t('addRoute.tlsAlertBody')}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </Card>

            {/* Section 2: Domain Configuration */}
            <Card>
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">
                    {t('addRoute.domainSectionTitle')}
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('addRoute.domainSectionDescription')}
                </p>

                {/* Domain Input Type Selection */}
                {hasAvailableDomains && !isLocalMode && (
                  <FormField
                    control={form.control}
                    name="domainInputType"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>{t('addRoute.domainSourceLabel')}</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={(value) => {
                              field.onChange(value)
                              form.setValue('domain', '')
                              form.setValue('subdomain', '')
                            }}
                            value={field.value}
                            className="flex gap-4"
                          >
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem
                                value="select"
                                id="domain-select"
                              />
                              <Label htmlFor="domain-select">
                                {t('addRoute.domainSourceSelect')}
                              </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem
                                value="manual"
                                id="domain-manual"
                              />
                              <Label htmlFor="domain-manual">
                                {t('addRoute.domainSourceManual')}
                              </Label>
                            </div>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Domain Input */}
                <FormField
                  control={form.control}
                  name="domain"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('routesPage.domainLabel')}</FormLabel>
                      <FormControl>
                        {watchedDomainInputType === 'select' &&
                        hasAvailableDomains &&
                        !isLocalMode ? (
                          <DomainSelector
                            value={field.value}
                            onValueChange={field.onChange}
                            placeholder={t('addRoute.domainSelectPlaceholder')}
                            className="w-full"
                          />
                        ) : (
                          <Input
                            {...field}
                            placeholder={t('addRoute.domainManualPlaceholder')}
                          />
                        )}
                      </FormControl>
                      <FormDescription>
                        <DomainFieldHint
                          isLocalMode={isLocalMode}
                          status={managedDomainsStatus}
                          inputType={watchedDomainInputType}
                        />
                        <span className="mt-1 block">
                          {t('addRoute.domainReservedNote')}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Subdomain for wildcard domains selected from dropdown */}
                {showSubdomainField && (
                  <FormField
                    control={form.control}
                    name="subdomain"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('addRoute.subdomainLabel')}</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Input
                              {...field}
                              placeholder={t('addRoute.subdomainPlaceholder')}
                              className="max-w-[200px]"
                            />
                            <span className="text-sm text-muted-foreground">
                              {watchedDomain.replace('*', '')}
                            </span>
                          </div>
                        </FormControl>
                        <FormDescription>
                          {t('addRoute.subdomainHelp')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </Card>

            {/* Section 3: Backend Configuration */}
            <Card>
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Server className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">
                    {t('addRoute.backendSectionTitle')}
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('addRoute.backendSectionDescription')}
                </p>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="host"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('routesPage.hostLabel')}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder={t('addRoute.hostPlaceholder')}
                          />
                        </FormControl>
                        <FormDescription>
                          {t('addRoute.hostHelpPrefix')}
                          <Link
                            to="/settings/security"
                            className="underline underline-offset-2"
                          >
                            {t('addRoute.hostHelpLink')}
                          </Link>
                          {t('addRoute.hostHelpSuffix')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="port"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('routesPage.portLabel')}</FormLabel>
                        <FormControl>
                          <NumberInput
                            min={1}
                            max={65535}
                            step={1}
                            placeholder="8080"
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={(value) =>
                              field.onChange(value ?? Number.NaN)
                            }
                          />
                        </FormControl>
                        <FormDescription>
                          {t('addRoute.portHelp')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p>
                        {t('addRoute.previewTrafficPrefix')}
                        <strong>
                          {watchedDomain || t('addRoute.previewYourDomain')}
                        </strong>
                        {t('addRoute.previewForwardedTo')}
                        <strong>
                          {watchedHost || t('addRoute.previewHostFallback')}:
                          {watchedPort || t('addRoute.previewPortFallback')}
                        </strong>
                      </p>
                      {watchedRouteType === 'http' && (
                        <p className="text-xs">
                          {t('addRoute.previewHttpNote')}
                        </p>
                      )}
                      {watchedRouteType === 'tls' && (
                        <p className="text-xs">
                          {t('addRoute.previewTlsNote')}
                        </p>
                      )}
                    </div>
                  </AlertDescription>
                </Alert>
              </div>
            </Card>

            {/* Actions */}
            <div className="flex justify-between gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/settings/load-balancer')}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={createRoute.isPending}>
                {createRoute.isPending ? (
                  t('addRoute.creating')
                ) : (
                  <>
                    {t('addRoute.submit')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}
