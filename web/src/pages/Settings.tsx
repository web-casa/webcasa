// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { isForbiddenRead } from '@/lib/read-failure'
import { Button, Disclosure, Field, FormErrors, SaveRow } from '@temps-sdk/ds'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { CloudSuppliedUrlNote } from '@/components/settings/CloudSuppliedUrlNote'
import { ControlPlaneReachSummary } from '@/components/settings/ControlPlaneReachSummary'
import { SettingsSection } from '@/components/ui/settings-section'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import type { PublicIngressStatusResponse } from '@/api/client/types.gen'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { usePublicIngress } from '@/hooks/usePublicIngress'
import {
  useSettingsPage,
  useUpdateSettings,
  type PlatformSettings,
} from '@/hooks/useSettings'
import { client } from '@/api/client/client.gen'
import {
  getControlPlaneReachQueryKey,
  getPublicIngressStatusQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { PreviewDomainStatus } from '@/components/settings/PreviewDomainStatus'
import { AlertTriangle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageContainer'
import { LocalScreenshotNote } from '@/components/settings/LocalScreenshotNote'
import { scrollToElementId } from '@/lib/scroll-to-element'
import { useI18n, type TranslateFn } from '@/i18n'

type SettingsFormData = Pick<
  PlatformSettings,
  | 'external_url'
  | 'internal_url'
  | 'public_ingress_url'
  | 'preview_domain'
  | 'edge_target'
  | 'screenshots'
  | 'letsencrypt'
  | 'console_force_https'
>

function optionalString(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Client-side mirror of the server's public ingress URL rules, so a typo is
 * caught before the save round-trip. The server stays authoritative: it also
 * refuses unreachable hosts and hostnames a project already uses.
 */
function validatePublicIngressUrl(
  value: string | null | undefined,
  t: TranslateFn
) {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return true // optional — falls back to the external URL
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))
    return t('settingsPage.validation.urlProtocol')
  if (trimmed.includes('#') || trimmed.includes('?'))
    return t('settingsPage.validation.urlNoHashOrQuery')
  try {
    const parsed = new URL(trimmed)
    if (parsed.pathname !== '/' && parsed.pathname !== '')
      return t('settingsPage.validation.urlBareOrigin')
  } catch {
    return t('settingsPage.validation.urlValid')
  }
  return true
}

/**
 * States where callbacks currently go and whether they can arrive, under the
 * public ingress field. Always rendered: an unset field is the common case and
 * the operator still needs to see which URL providers are being given.
 */
function PublicIngressSummary({
  status,
  isPending,
}: {
  status: PublicIngressStatusResponse | undefined
  isPending: boolean
}) {
  const { t } = useI18n()
  if (isPending) {
    return <Skeleton className="mt-2 h-4 w-72 max-w-full" />
  }
  if (!status) return null

  return (
    <div className="mt-2 space-y-2">
      <p className="text-sm text-muted-foreground">
        {t('settingsPage.publicIngress.callbacksSentPrefix')}
        <code className="rounded bg-muted px-1 py-0.5 text-xs">
          {status.effective_url}
        </code>
        {status.source === 'external_url_fallback'
          ? t('settingsPage.publicIngress.callbacksFallbackSuffix')
          : t('settingsPage.publicIngress.callbacksSuffix')}
      </p>
      {!status.configured && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {t('settingsPage.publicIngress.unreachableTitle')}
          </AlertTitle>
          <AlertDescription>{status.reason}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

export function Settings() {
  const { t, locale } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()
  const updateSettings = useUpdateSettings()
  const queryClient = useQueryClient()
  const location = useLocation()
  const publicIngress = usePublicIngress()
  const [isRefreshingRoutes, setIsRefreshingRoutes] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    formState: { isDirty, isSubmitting, errors },
    reset,
    setValue,
    trigger,
  } = useForm<SettingsFormData>({
    defaultValues: {
      external_url: '',
      internal_url: '',
      public_ingress_url: '',
      preview_domain: 'localho.st',
      edge_target: '',
      console_force_https: null,
      screenshots: {
        enabled: false,
        provider: 'local',
        url: '',
      },
      letsencrypt: {
        email: '',
        environment: 'production',
      },
    },
  })

  const screenshots = useWatch({ control, name: 'screenshots' })
  const consoleForceHttps = useWatch({ control, name: 'console_force_https' })
  // Tri-state, so a Switch can't represent it: null ("inherit the certificate
  // heuristic") is a genuinely different answer from false ("never redirect").
  const consoleForceHttpsValue =
    consoleForceHttps === null || consoleForceHttps === undefined
      ? 'auto'
      : consoleForceHttps
        ? 'always'
        : 'never'
  const letsencryptEnvironment = useWatch({
    control,
    name: 'letsencrypt.environment',
  })

  useEffect(() => {
    setBreadcrumbs([{ label: t('settingsPage.breadcrumb') }])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsPage.pageTitle'))

  useEffect(() => {
    const errorFields: Array<
      | 'external_url'
      | 'public_ingress_url'
      | 'internal_url'
      | 'letsencrypt.email'
    > = []
    if (errors.external_url) errorFields.push('external_url')
    if (errors.public_ingress_url) errorFields.push('public_ingress_url')
    if (errors.internal_url) errorFields.push('internal_url')
    if (errors.letsencrypt?.email) errorFields.push('letsencrypt.email')
    if (errorFields.length > 0) {
      void trigger(errorFields)
    }
    // Re-translate only currently errored fields when switching language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, trigger])

  useEffect(() => {
    if (settings) {
      reset({
        external_url: settings.external_url || '',
        internal_url: settings.internal_url || '',
        public_ingress_url: settings.public_ingress_url || '',
        preview_domain: settings.preview_domain || 'localho.st',
        edge_target: settings.edge_target || '',
        console_force_https: settings.console_force_https ?? null,
        screenshots: settings.screenshots || {
          enabled: false,
          provider: 'local',
          url: '',
        },
        letsencrypt: {
          email: settings.letsencrypt?.email || '',
          environment: settings.letsencrypt?.environment || 'production',
        },
      })
    }
  }, [settings, reset])

  // Onboarding links from other pages land on `/settings#public-ingress`;
  // bring the field into view once the form has rendered.
  const settingsLoaded = Boolean(settings)
  useEffect(() => {
    if (!settingsLoaded || location.hash !== '#public-ingress') return
    scrollToElementId('public-ingress', { block: 'center' })
  }, [settingsLoaded, location.hash])

  const onSubmit = async (data: SettingsFormData) => {
    try {
      const normalized: SettingsFormData = {
        ...data,
        edge_target: optionalString(data.edge_target),
        public_ingress_url: optionalString(data.public_ingress_url),
      }
      await updateSettings.mutateAsync(normalized)
      reset({
        ...normalized,
        edge_target: normalized.edge_target || '',
        public_ingress_url: normalized.public_ingress_url || '',
      })
      // The address deployed apps are given, shown under the field, and the
      // effective callback URL are derived from what was just saved.
      await Promise.all(
        [getControlPlaneReachQueryKey(), getPublicIngressStatusQueryKey()].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey })
        )
      )
      toast.success(t('settingsPage.savedToast'))
    } catch {
      // useUpdateSettings already toasts this failure, with the server's reason.
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <SettingsLoadFailure
        error={error}
        onRetry={isForbiddenRead(error) ? undefined : () => void refetch()}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <PageHeader title={t('settingsPage.instanceTitle')} />
      <div className="max-w-5xl space-y-10">
        <section
          aria-labelledby="platform-settings-heading"
          className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10"
        >
          <h2
            id="platform-settings-heading"
            className="text-base font-semibold"
          >
            {t('settingsPage.platformHeading')}
          </h2>
          <div className="min-w-0 space-y-5">
            <div id="external-url" className="scroll-mt-24">
              <Field
                label={t('settingsPage.externalUrl.label')}
                optional
                error={errors.external_url?.message}
                help={{
                  label: t('settingsPage.externalUrl.helpLabel'),
                  content: t('settingsPage.externalUrl.helpContent'),
                }}
              >
                {(fieldProps) => (
                  <Input
                    {...fieldProps}
                    type="url"
                    placeholder="https://your-domain.com"
                    {...register('external_url', {
                      validate: (value) => {
                        if (!value) return true // optional
                        const trimmed = value.trim()
                        if (!trimmed) return true
                        if (
                          !trimmed.startsWith('http://') &&
                          !trimmed.startsWith('https://')
                        )
                          return t('settingsPage.validation.urlProtocol')
                        if (trimmed.includes('#') || trimmed.includes('?'))
                          return t('settingsPage.validation.urlNoHashOrQuery')
                        try {
                          new URL(trimmed)
                        } catch {
                          return t('settingsPage.validation.urlValid')
                        }
                        return true
                      },
                    })}
                  />
                )}
              </Field>
              <CloudSuppliedUrlNote
                current={settings?.external_url}
                supplied={settings?.cloud?.supplied_external_url}
              />
              <ControlPlaneReachSummary />
            </div>

            <div id="public-ingress" className="scroll-mt-24">
              <Field
                label={t('settingsPage.publicIngress.label')}
                optional
                error={errors.public_ingress_url?.message}
                help={{
                  label: t('settingsPage.publicIngress.helpLabel'),
                  content: t('settingsPage.publicIngress.helpContent'),
                }}
              >
                {(fieldProps) => (
                  <Input
                    {...fieldProps}
                    type="url"
                    placeholder="https://hooks.your-domain.com"
                    {...register('public_ingress_url', {
                      validate: (value) => validatePublicIngressUrl(value, t),
                    })}
                  />
                )}
              </Field>
              <PublicIngressSummary
                status={publicIngress.status}
                isPending={publicIngress.isPending}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preview-domain">
                {t('settingsPage.previewDomain.label')}
              </Label>
              <Input
                id="preview-domain"
                type="text"
                placeholder="localho.st"
                {...register('preview_domain')}
              />
              <p className="text-sm text-muted-foreground">
                {t('settingsPage.previewDomain.description', {
                  domain: settings?.preview_domain || 'localho.st',
                })}
              </p>
              <PreviewDomainStatus />
            </div>
            <SettingsSection
              title={t('settingsPage.advancedNetworking.title')}
              icon={ShieldCheck}
              hasError={Boolean(errors.internal_url)}
            >
              <div className="space-y-2 pt-4">
                <Label htmlFor="console-force-https">
                  {t('settingsPage.forceHttps.label')}
                </Label>
                <Select
                  value={consoleForceHttpsValue}
                  onValueChange={(value) =>
                    setValue(
                      'console_force_https',
                      value === 'auto' ? null : value === 'always',
                      { shouldDirty: true }
                    )
                  }
                >
                  <SelectTrigger
                    id="console-force-https"
                    className="w-full sm:w-[280px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">
                      {t('settingsPage.forceHttps.auto')}
                    </SelectItem>
                    <SelectItem value="always">
                      {t('settingsPage.forceHttps.always')}
                    </SelectItem>
                    <SelectItem value="never">
                      {t('settingsPage.forceHttps.never')}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  {t('settingsPage.forceHttps.help')}
                </p>
                <Disclosure
                  label={t('settingsPage.forceHttps.disclosureLabel')}
                >
                  <p>{t('settingsPage.forceHttps.disclosureBody')}</p>
                </Disclosure>
              </div>

              <div className="space-y-2 pt-4">
                <Label htmlFor="internal-url">
                  {t('settingsPage.internalUrl.label')}
                </Label>
                <Input
                  id="internal-url"
                  type="url"
                  placeholder="http://host.docker.internal:8080"
                  {...register('internal_url', {
                    validate: (value) => {
                      if (!value) return true // optional — falls back to default
                      const trimmed = value.trim()
                      if (!trimmed) return true
                      if (
                        !trimmed.startsWith('http://') &&
                        !trimmed.startsWith('https://')
                      )
                        return t('settingsPage.validation.urlProtocol')
                      if (trimmed.includes('#') || trimmed.includes('?'))
                        return t('settingsPage.validation.urlNoHashOrQuery')
                      try {
                        new URL(trimmed)
                      } catch {
                        return t('settingsPage.validation.urlValid')
                      }
                      return true
                    },
                  })}
                />
                {errors.internal_url && (
                  <p className="text-sm text-destructive">
                    {errors.internal_url.message}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {t('settingsPage.internalUrl.helpPrefix')}
                  <code className="font-mono text-xs">
                    http://host.docker.internal:&lt;proxy-port&gt;
                  </code>
                  {t('settingsPage.internalUrl.helpSuffix')}
                </p>
              </div>
            </SettingsSection>
          </div>
        </section>

        <section
          aria-labelledby="certificate-settings-heading"
          className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10"
        >
          <h2
            id="certificate-settings-heading"
            className="text-base font-semibold"
          >
            {t('settingsPage.certificates.heading')}
          </h2>
          <div className="min-w-0 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="letsencrypt-email">
                {t('settingsPage.certificates.emailLabel')}
              </Label>
              <Input
                id="letsencrypt-email"
                type="email"
                placeholder="ops@your-domain.com"
                {...register('letsencrypt.email', {
                  validate: (value) => {
                    if (!value) return true // optional, but renewals will fail without it
                    const trimmed = value.trim()
                    if (!trimmed) return true
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))
                      return t('settingsPage.validation.emailValid')
                    return true
                  },
                })}
              />
              {errors.letsencrypt?.email && (
                <p className="text-sm text-destructive">
                  {errors.letsencrypt.email.message}
                </p>
              )}
              {!settings?.letsencrypt?.email && (
                <p className="text-sm text-amber-700 dark:text-amber-500">
                  {t('settingsPage.certificates.noEmailWarning')}
                </p>
              )}
              <Disclosure
                label={t('settingsPage.certificates.disclosureLabel')}
              >
                <p>{t('settingsPage.certificates.disclosureBody')}</p>
              </Disclosure>
            </div>

            <div className="space-y-2 pt-4">
              <Label htmlFor="letsencrypt-environment">
                {t('settingsPage.certificates.envLabel')}
              </Label>
              <Select
                value={letsencryptEnvironment}
                onValueChange={(value: 'production' | 'staging') =>
                  setValue('letsencrypt.environment', value, {
                    shouldDirty: true,
                  })
                }
              >
                <SelectTrigger id="letsencrypt-environment">
                  <SelectValue
                    placeholder={t('settingsPage.certificates.envPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">
                    {t('settingsPage.certificates.envProduction')}
                  </SelectItem>
                  <SelectItem value="staging">
                    {t('settingsPage.certificates.envStaging')}
                  </SelectItem>
                </SelectContent>
              </Select>
              {letsencryptEnvironment === 'staging' && (
                <p className="text-sm text-muted-foreground">
                  {t('settingsPage.certificates.stagingNote')}
                </p>
              )}
            </div>

            <SettingsSection
              title={t('settingsPage.dns.title')}
              icon={ShieldCheck}
            >
              <div className="space-y-2">
                <Label htmlFor="edge-target">
                  {t('settingsPage.dns.edgeTargetLabel')}
                </Label>
                <Input
                  id="edge-target"
                  type="text"
                  placeholder={t('settingsPage.dns.edgeTargetPlaceholder')}
                  {...register('edge_target')}
                />
                <p className="text-sm text-muted-foreground">
                  {t('settingsPage.dns.edgeTargetHelp')}
                </p>
              </div>
            </SettingsSection>
          </div>
        </section>

        <section
          id="screenshots"
          aria-labelledby="screenshot-settings-heading"
          className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10"
        >
          <h2
            id="screenshot-settings-heading"
            className="text-base font-semibold"
          >
            {t('settingsPage.screenshots.heading')}
          </h2>
          <div className="min-w-0 space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="screenshots-enabled">
                    {t('settingsPage.screenshots.enableLabel')}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t('settingsPage.screenshots.enableDescription')}
                  </p>
                </div>
                <Switch
                  id="screenshots-enabled"
                  checked={screenshots?.enabled}
                  onCheckedChange={(checked) =>
                    setValue('screenshots.enabled', checked, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              {screenshots?.enabled && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="screenshot-provider">
                      {t('settingsPage.screenshots.providerLabel')}
                    </Label>
                    <Select
                      value={screenshots?.provider}
                      onValueChange={(value: 'local' | 'external') =>
                        setValue('screenshots.provider', value, {
                          shouldDirty: true,
                        })
                      }
                    >
                      <SelectTrigger id="screenshot-provider">
                        <SelectValue
                          placeholder={t(
                            'settingsPage.screenshots.providerPlaceholder'
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="local">
                          {t('settingsPage.screenshots.providerLocal')}
                        </SelectItem>
                        <SelectItem value="external">
                          {t('settingsPage.screenshots.providerExternal')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {screenshots.provider === 'local' && <LocalScreenshotNote />}

                  {screenshots.provider === 'external' && (
                    <div className="space-y-2">
                      <Label htmlFor="screenshot-url">
                        {t('settingsPage.screenshots.apiUrlLabel')}
                      </Label>
                      <Input
                        id="screenshot-url"
                        type="url"
                        placeholder="https://<your-domain>/api/screenshot?url={url}&width=1920&height=1080"
                        {...register('screenshots.url')}
                      />
                      <p className="text-sm text-muted-foreground">
                        {t('settingsPage.screenshots.apiUrlHelpPrefix')}
                        <code className="px-1 py-0.5 bg-muted rounded text-xs">
                          {'{url}'}
                        </code>
                        {t('settingsPage.screenshots.apiUrlHelpSuffix')}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="route-table-heading"
          className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10"
        >
          <h2 id="route-table-heading" className="text-base font-semibold">
            {t('settingsPage.routeTable.heading')}
          </h2>
          <div className="min-w-0 space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('settingsPage.routeTable.description')}
            </p>
            <Button
              type="button"
              variant="outline"
              busy={isRefreshingRoutes}
              busyLabel={t('settingsPage.routeTable.reloadingLabel')}
              onClick={async () => {
                setIsRefreshingRoutes(true)
                try {
                  const response = await client.post({
                    url: '/settings/routes/refresh',
                    security: [{ scheme: 'bearer', type: 'http' }],
                  })
                  const data = response.data as
                    { route_count: number; message: string } | undefined
                  toast.success(
                    data?.message || t('settingsPage.routeTable.refreshedToast')
                  )
                } catch {
                  toast.error(t('settingsPage.routeTable.refreshErrorToast'))
                } finally {
                  setIsRefreshingRoutes(false)
                }
              }}
            >
              {isRefreshingRoutes ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('settingsPage.routeTable.refreshingLabel')}
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  {t('settingsPage.routeTable.reloadButton')}
                </>
              )}
            </Button>
          </div>
        </section>
      </div>

      <FormErrors
        errors={{
          [t('settingsPage.externalUrl.label')]: errors.external_url?.message,
          [t('settingsPage.internalUrl.label')]: errors.internal_url?.message,
          [t('settingsPage.certificates.emailLabel')]:
            errors.letsencrypt?.email?.message,
        }}
      />
      <SaveRow sticky dirty={isDirty} saving={isSubmitting} />
    </form>
  )
}
