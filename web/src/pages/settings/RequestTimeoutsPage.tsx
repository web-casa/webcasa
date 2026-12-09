// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SettingsFormSkeleton } from '@/components/settings/SettingsFormSkeleton'
import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { isForbiddenRead } from '@/lib/read-failure'
import { SaveRow } from '@temps-sdk/ds'
import { PageHeader, SettingsGroup, SettingsSection } from '@temps-sdk/ds'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { Switch } from '@/components/ui/switch'
import type {
  RequestTimeoutSettings,
  ConnectionLimitSettings,
  TenantResourceCeilings,
} from '@/api/client/types.gen'
import { ShieldCheck } from 'lucide-react'
import { Controller } from 'react-hook-form'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface RequestTimeoutsFormData {
  request_timeouts: RequestTimeoutSettings
  connection_limits: ConnectionLimitSettings
  tenant_resource_ceilings: TenantResourceCeilings
}

const DEFAULTS: RequestTimeoutSettings = {
  max_request_timeout_seconds: 600,
  default_http_timeout_seconds: 0,
  default_sse_idle_timeout_seconds: 0,
  default_websocket_idle_timeout_seconds: 0,
}

const CONNECTION_LIMIT_DEFAULTS: ConnectionLimitSettings = {
  default_max_concurrent_connections: 0,
}

/**
 * Unenforced, deliberately. The defaults above are *instance defaults* a
 * project can override — including overriding them to "unlimited". These
 * ceilings are the bound on those overrides, and leaving them off means an
 * upgrade changes nothing for anyone.
 */
const CEILING_DEFAULTS: TenantResourceCeilings = {
  max_memory_limit_mb: 0,
  max_concurrent_connections: 0,
  allow_unlimited_request_timeouts: true,
}

/**
 * Upstream request/connection timeouts the proxy applies to customer app
 * traffic. Timeouts are opt-in: by default no timeout is applied to any
 * traffic class (0 = no timeout), so an existing app with a slow endpoint or
 * long-lived connection keeps working unchanged. A project or environment
 * may set its own override under Deployment Config; the hard ceiling below
 * only takes effect once a timeout is actually configured (here or per
 * project/environment) — it never creates one on its own.
 */
export function RequestTimeoutsPage() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()
  const updateSettings = useUpdateSettings()

  const {
    register,
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
    reset,
  } = useForm<RequestTimeoutsFormData>({
    defaultValues: {
      request_timeouts: DEFAULTS,
      connection_limits: CONNECTION_LIMIT_DEFAULTS,
      tenant_resource_ceilings: CEILING_DEFAULTS,
    },
  })

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsTimeouts.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsTimeouts.pageTitle'))

  useEffect(() => {
    if (settings) {
      reset({
        request_timeouts: settings.request_timeouts || DEFAULTS,
        connection_limits:
          settings.connection_limits || CONNECTION_LIMIT_DEFAULTS,
        tenant_resource_ceilings:
          settings.tenant_resource_ceilings || CEILING_DEFAULTS,
      })
    }
  }, [settings, reset])

  const onSubmit = async (data: RequestTimeoutsFormData) => {
    try {
      await updateSettings.mutateAsync(data)
      reset(data)
      toast.success(t('settingsTimeouts.savedToast'))
    } catch {
      // useUpdateSettings already toasts this failure, with the server's reason.
    }
  }

  if (isLoading) {
    return (
      <SettingsFormSkeleton
        title={t('settingsTimeouts.pageTitle')}
        label={t('settingsTimeouts.loadingLabel')}
      />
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
      <PageHeader title={t('settingsTimeouts.pageTitle')} />
      <div className="max-w-5xl space-y-10">
        <SettingsGroup title={t('settingsTimeouts.group.defaultsTitle')}>
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="max_request_timeout_seconds">
                {t('settingsTimeouts.hardCeilingLabel')}
              </Label>
              <Input
                id="max_request_timeout_seconds"
                type="number"
                min={5}
                max={86400}
                {...register('request_timeouts.max_request_timeout_seconds', {
                  valueAsNumber: true,
                  required: true,
                  min: 5,
                  max: 86400,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsTimeouts.hardCeilingHelp')}
              </p>
              {errors.request_timeouts?.max_request_timeout_seconds && (
                <p className="text-xs text-destructive">
                  {t('settingsTimeouts.hardCeilingError')}
                </p>
              )}
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="default_http_timeout_seconds">
                  {t('settingsTimeouts.httpLabel')}
                </Label>
                <Input
                  id="default_http_timeout_seconds"
                  type="number"
                  min={0}
                  {...register(
                    'request_timeouts.default_http_timeout_seconds',
                    {
                      valueAsNumber: true,
                      required: true,
                      min: 0,
                    }
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.httpHelp')}
                </p>
                {errors.request_timeouts?.default_http_timeout_seconds && (
                  <p className="text-xs text-destructive">
                    {t('settingsTimeouts.zeroOrGreaterNoTimeoutError')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="default_sse_idle_timeout_seconds">
                  {t('settingsTimeouts.sseLabel')}
                </Label>
                <Input
                  id="default_sse_idle_timeout_seconds"
                  type="number"
                  min={0}
                  {...register(
                    'request_timeouts.default_sse_idle_timeout_seconds',
                    { valueAsNumber: true, required: true, min: 0 }
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.sseHelp')}
                </p>
                {errors.request_timeouts?.default_sse_idle_timeout_seconds && (
                  <p className="text-xs text-destructive">
                    {t('settingsTimeouts.zeroOrGreaterNoTimeoutError')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="default_websocket_idle_timeout_seconds">
                  {t('settingsTimeouts.wsLabel')}
                </Label>
                <Input
                  id="default_websocket_idle_timeout_seconds"
                  type="number"
                  min={0}
                  {...register(
                    'request_timeouts.default_websocket_idle_timeout_seconds',
                    { valueAsNumber: true, required: true, min: 0 }
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.wsHelp')}
                </p>
                {errors.request_timeouts
                  ?.default_websocket_idle_timeout_seconds && (
                  <p className="text-xs text-destructive">
                    {t('settingsTimeouts.zeroOrGreaterNoTimeoutError')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </SettingsGroup>

        <SettingsGroup title={t('settingsTimeouts.group.connectionTitle')}>
          <div className="space-y-2">
            <Label htmlFor="default_max_concurrent_connections">
              {t('settingsTimeouts.maxConnLabel')}
            </Label>
            <Input
              id="default_max_concurrent_connections"
              type="number"
              min={0}
              {...register(
                'connection_limits.default_max_concurrent_connections',
                { valueAsNumber: true, required: true, min: 0 }
              )}
            />
            <p className="text-xs text-muted-foreground">
              {t('settingsTimeouts.maxConnHelp')}
            </p>
            {errors.connection_limits?.default_max_concurrent_connections && (
              <p className="text-xs text-destructive">
                {t('settingsTimeouts.zeroOrGreaterUnlimitedError')}
              </p>
            )}
          </div>
        </SettingsGroup>

        <SettingsSection
          title={t('settingsTimeouts.ceilings.title')}
          description={t('settingsTimeouts.ceilings.description')}
          icon={ShieldCheck}
          hasError={Boolean(errors.tenant_resource_ceilings)}
        >
          <div className="mb-6 text-sm text-muted-foreground">
            {t('settingsTimeouts.ceilings.introPart1')}
            <em>{t('settingsTimeouts.ceilings.introEmphasis')}</em>
            {t('settingsTimeouts.ceilings.introPart2')}
            <br />
            <br />
            <strong>{t('settingsTimeouts.ceilings.introStrong')}</strong>
            {t('settingsTimeouts.ceilings.introPart3')}
          </div>
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="max_memory_limit_mb">
                  {t('settingsTimeouts.ceilings.maxMemoryLabel')}
                </Label>
                <Input
                  id="max_memory_limit_mb"
                  type="number"
                  min={0}
                  {...register('tenant_resource_ceilings.max_memory_limit_mb', {
                    valueAsNumber: true,
                    required: true,
                    min: 0,
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.ceilings.maxMemoryHelp')}
                </p>
                {errors.tenant_resource_ceilings?.max_memory_limit_mb && (
                  <p className="text-xs text-destructive">
                    {t('settingsTimeouts.ceilings.zeroOrGreaterNoCeilingError')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_concurrent_connections">
                  {t('settingsTimeouts.maxConnLabel')}
                </Label>
                <Input
                  id="max_concurrent_connections"
                  type="number"
                  min={0}
                  {...register(
                    'tenant_resource_ceilings.max_concurrent_connections',
                    { valueAsNumber: true, required: true, min: 0 }
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.ceilings.maxConnHelp')}
                </p>
                {errors.tenant_resource_ceilings
                  ?.max_concurrent_connections && (
                  <p className="text-xs text-destructive">
                    {t('settingsTimeouts.ceilings.zeroOrGreaterNoCeilingError')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="allow_unlimited_request_timeouts">
                  {t('settingsTimeouts.ceilings.allowUnlimitedLabel')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('settingsTimeouts.ceilings.allowUnlimitedHelp')}
                </p>
              </div>
              <Controller
                control={control}
                name="tenant_resource_ceilings.allow_unlimited_request_timeouts"
                render={({ field }) => (
                  <Switch
                    id="allow_unlimited_request_timeouts"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>
        </SettingsSection>
      </div>
      <SaveRow sticky dirty={isDirty} saving={isSubmitting} />
    </form>
  )
}
