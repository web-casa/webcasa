// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import {
  Button,
  Callout,
  PageHeader,
  SaveRow,
  SettingsGroup,
} from '@temps-sdk/ds'
import type { OnDemandTlsSettings } from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettings, useUpdateSettings } from '@/hooks/useSettings'
import { translate, useI18n, type TranslateFn } from '@/i18n'
import {
  DEPLOYMENT_URL_MODES,
  HOURLY_CAP_RANGE,
  MAX_CONCURRENT_RANGE,
  effectiveZone,
  isValidZoneInput,
  normalizeZoneInput,
  onDemandTlsBlockers,
  type OnDemandTlsBlocker,
  type OnDemandTlsSettingsSource,
} from '@/lib/on-demand-tls'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

function createOnDemandTlsSchema(t: TranslateFn = defaultT) {
  const maxConcurrentMsg = t('settingsTls.validation.wholeRange', {
    min: MAX_CONCURRENT_RANGE.min,
    max: MAX_CONCURRENT_RANGE.max,
  })
  const hourlyCapMsg = t('settingsTls.validation.wholeRange', {
    min: HOURLY_CAP_RANGE.min,
    max: HOURLY_CAP_RANGE.max,
  })
  return z.object({
    enabled: z.boolean(),
    zone: z.string().refine(isValidZoneInput, t('settingsTls.validation.zone')),
    max_concurrent: z
      .number({ error: maxConcurrentMsg })
      .int(maxConcurrentMsg)
      .min(MAX_CONCURRENT_RANGE.min, maxConcurrentMsg)
      .max(MAX_CONCURRENT_RANGE.max, maxConcurrentMsg),
    hourly_cap: z
      .number({ error: hourlyCapMsg })
      .int(hourlyCapMsg)
      .min(HOURLY_CAP_RANGE.min, hourlyCapMsg)
      .max(HOURLY_CAP_RANGE.max, hourlyCapMsg),
    deployment_url_mode: z.enum(DEPLOYMENT_URL_MODES),
  })
}

type FormData = z.infer<ReturnType<typeof createOnDemandTlsSchema>>

const DEFAULTS: FormData = {
  enabled: true,
  zone: '',
  max_concurrent: 3,
  hourly_cap: 10,
  deployment_url_mode: 'http',
}

function getModeOptions(t: TranslateFn): Array<{
  value: FormData['deployment_url_mode']
  title: string
  description: string
}> {
  return [
    {
      value: 'http',
      title: t('settingsTls.mode.httpTitle'),
      description: t('settingsTls.mode.httpDesc'),
    },
    {
      value: 'redirect_to_env',
      title: t('settingsTls.mode.redirectTitle'),
      description: t('settingsTls.mode.redirectDesc'),
    },
  ]
}

function externalHostOf(url: string | null | undefined): string {
  const trimmed = url?.trim() ?? ''
  if (!trimmed) return ''
  try {
    return new URL(trimmed).hostname.toLowerCase()
  } catch {
    return trimmed.split('/')[0].split(':')[0].toLowerCase()
  }
}

function localizeBlocker(
  blocker: OnDemandTlsBlocker,
  externalUrl: string | null | undefined,
  t: TranslateFn
): { message: string; fixLabel: string | null } {
  switch (blocker.id) {
    case 'loopback':
      return {
        message: t('settingsTls.blocker.loopbackMessage', {
          host: externalHostOf(externalUrl),
        }),
        fixLabel: t('settingsTls.blocker.loopbackFix'),
      }
    case 'no-zone':
      return {
        message: t('settingsTls.blocker.noZoneMessage'),
        fixLabel: null,
      }
    case 'no-email':
      return {
        message: t('settingsTls.blocker.noEmailMessage'),
        fixLabel: t('settingsTls.blocker.noEmailFix'),
      }
  }
}

function toFormData(
  settings: { on_demand_tls?: OnDemandTlsSettings } | undefined
): FormData {
  const stored = settings?.on_demand_tls
  if (!stored) return DEFAULTS
  const mode = DEPLOYMENT_URL_MODES.find(
    (m) => m === stored.deployment_url_mode
  )
  return {
    enabled: stored.enabled ?? DEFAULTS.enabled,
    zone: stored.zone ?? '',
    max_concurrent: stored.max_concurrent ?? DEFAULTS.max_concurrent,
    hourly_cap: stored.hourly_cap ?? DEFAULTS.hourly_cap,
    deployment_url_mode: mode ?? DEFAULTS.deployment_url_mode,
  }
}

/**
 * On-demand (lazy) HTTP-01 certificate issuance, ADR-018. The proxy reads the
 * switch, zone and limits once at startup, so this page says so instead of
 * implying a save takes effect immediately; only the deployment URL mode is
 * read per request.
 */
export function OnDemandTlsPage() {
  const { t, locale } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettings()
  const updateSettings = useUpdateSettings()

  const resolver = useMemo(() => zodResolver(createOnDemandTlsSchema(t)), [t])

  const {
    register,
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
    reset,
    trigger,
  } = useForm<FormData>({
    resolver,
    // Seed from cached settings so a revisit renders the stored values on the
    // first paint; the effect below re-seeds when a fetch completes.
    defaultValues: toFormData(settings),
  })

  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const clientFields: Array<keyof FormData> = []
    for (const key of [
      'enabled',
      'zone',
      'max_concurrent',
      'hourly_cap',
      'deployment_url_mode',
    ] as const) {
      const err = errorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void trigger(clientFields)
    }
  }, [locale, trigger])

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsTls.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsTls.pageTitle'))

  useEffect(() => {
    if (settings) reset(toFormData(settings))
  }, [settings, reset])

  const enabled = useWatch({ control, name: 'enabled' })
  const zone = useWatch({ control, name: 'zone' })
  const modeOptions = useMemo(() => getModeOptions(t), [t])

  const onSubmit = async (data: FormData) => {
    try {
      await updateSettings.mutateAsync({
        on_demand_tls: {
          enabled: data.enabled,
          zone: normalizeZoneInput(data.zone),
          max_concurrent: data.max_concurrent,
          hourly_cap: data.hourly_cap,
          deployment_url_mode: data.deployment_url_mode,
        },
      })
      reset(data)
      toast.success(t('settingsTls.toast.savedTitle'), {
        description: t('settingsTls.toast.savedDesc'),
      })
    } catch {
      // useUpdateSettings already reports the server's reason in a toast.
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-10">
        <Skeleton className="h-8 w-48" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-5 md:grid-cols-[1fr_2fr] md:gap-10">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 w-full" />
          </div>
        ))}
      </div>
    )
  }

  if (error || !settings) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('settingsTls.loadErrorTitle')}</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>
            {error instanceof Error
              ? error.message
              : t('settingsTls.loadErrorFallback')}{' '}
            {t('settingsTls.loadErrorPermission')}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('common.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const source: OnDemandTlsSettingsSource = settings
  const blockers = onDemandTlsBlockers(zone, source)
  const derivedZone = effectiveZone(
    zone,
    settings.external_url,
    settings.preview_domain
  )
  const savedEnabled = settings.on_demand_tls?.enabled ?? false

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
      <PageHeader
        title={t('settingsTls.pageTitle')}
        description={t('settingsTls.description')}
      />
      {/* Locked while saving: the form resets to the submitted values when
          the save completes, so edits made meanwhile would be lost. */}
      <fieldset
        disabled={isSubmitting}
        className="min-w-0 max-w-5xl space-y-10 disabled:opacity-70"
      >
        <SettingsGroup
          title={t('settingsTls.group.issuanceTitle')}
          description={
            savedEnabled
              ? t('settingsTls.group.issuanceDescOn')
              : t('settingsTls.group.issuanceDescOff')
          }
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="on-demand-tls-enabled">
                {t('settingsTls.enabledLabel')}
              </Label>
              <p className="text-xs text-muted-foreground">
                {t('settingsTls.enabledHelp')}
              </p>
            </div>
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <Switch
                  id="on-demand-tls-enabled"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          {enabled && blockers.length > 0 && (
            <Callout tone="warning" title={t('settingsTls.blockersTitle')}>
              <ul className="space-y-2">
                {blockers.map((blocker) => {
                  const localized = localizeBlocker(
                    blocker,
                    settings.external_url,
                    t
                  )
                  return (
                    <li key={blocker.id}>
                      {localized.message}{' '}
                      {blocker.fixHref && localized.fixLabel && (
                        <Link
                          to={blocker.fixHref}
                          className="font-medium text-foreground underline"
                        >
                          {localized.fixLabel}
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Callout>
          )}

          <div className="space-y-2">
            <Label htmlFor="on-demand-tls-zone">
              {t('settingsTls.zoneLabel')}
            </Label>
            <Input
              id="on-demand-tls-zone"
              placeholder="apps.example.com"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errors.zone ? true : undefined}
              aria-describedby={
                errors.zone ? 'on-demand-tls-zone-error' : undefined
              }
              {...register('zone')}
            />
            <p className="text-xs text-muted-foreground">
              {t('settingsTls.zoneHelpPrefix')}
              <code>myapp.apps.example.com</code>
              {t('settingsTls.zoneHelpMid1')}
              <code>a.myapp.apps.example.com</code>
              {t('settingsTls.zoneHelpMid2')}
              <code>*.sslip.io</code>
              {t('settingsTls.zoneHelpMid3')}
              {derivedZone
                ? t('settingsTls.zoneEffective', { zone: derivedZone })
                : t('settingsTls.zoneNoneDerived')}
            </p>
            {errors.zone && (
              <p
                id="on-demand-tls-zone-error"
                className="text-xs text-destructive"
              >
                {errors.zone.message}
              </p>
            )}
          </div>
        </SettingsGroup>

        <SettingsGroup
          title={t('settingsTls.group.limitsTitle')}
          description={t('settingsTls.group.limitsDesc')}
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="on-demand-tls-max-concurrent">
                {t('settingsTls.maxConcurrentLabel')}
              </Label>
              <Input
                id="on-demand-tls-max-concurrent"
                type="number"
                min={MAX_CONCURRENT_RANGE.min}
                max={MAX_CONCURRENT_RANGE.max}
                aria-invalid={errors.max_concurrent ? true : undefined}
                aria-describedby={
                  errors.max_concurrent
                    ? 'on-demand-tls-max-concurrent-error'
                    : undefined
                }
                {...register('max_concurrent', { valueAsNumber: true })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsTls.maxConcurrentHelp', {
                  min: MAX_CONCURRENT_RANGE.min,
                  max: MAX_CONCURRENT_RANGE.max,
                })}
              </p>
              {errors.max_concurrent && (
                <p
                  id="on-demand-tls-max-concurrent-error"
                  className="text-xs text-destructive"
                >
                  {errors.max_concurrent.message ??
                    t('settingsTls.validation.wholeRange', {
                      min: MAX_CONCURRENT_RANGE.min,
                      max: MAX_CONCURRENT_RANGE.max,
                    })}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="on-demand-tls-hourly-cap">
                {t('settingsTls.hourlyCapLabel')}
              </Label>
              <Input
                id="on-demand-tls-hourly-cap"
                type="number"
                min={HOURLY_CAP_RANGE.min}
                max={HOURLY_CAP_RANGE.max}
                aria-invalid={errors.hourly_cap ? true : undefined}
                aria-describedby={
                  errors.hourly_cap
                    ? 'on-demand-tls-hourly-cap-error'
                    : undefined
                }
                {...register('hourly_cap', { valueAsNumber: true })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsTls.hourlyCapHelp', {
                  min: HOURLY_CAP_RANGE.min,
                  max: HOURLY_CAP_RANGE.max,
                })}
              </p>
              {errors.hourly_cap && (
                <p
                  id="on-demand-tls-hourly-cap-error"
                  className="text-xs text-destructive"
                >
                  {errors.hourly_cap.message ??
                    t('settingsTls.validation.wholeRange', {
                      min: HOURLY_CAP_RANGE.min,
                      max: HOURLY_CAP_RANGE.max,
                    })}
                </p>
              )}
            </div>
          </div>
        </SettingsGroup>

        <SettingsGroup
          title={t('settingsTls.group.perDeploymentTitle')}
          description={t('settingsTls.group.perDeploymentDesc')}
        >
          <Controller
            control={control}
            name="deployment_url_mode"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid gap-3 sm:grid-cols-2"
              >
                {modeOptions.map((option) => (
                  <Label
                    key={option.value}
                    htmlFor={`deployment-url-mode-${option.value}`}
                    className="flex cursor-pointer items-start gap-3 rounded-md border p-4 font-normal has-[[data-state=checked]]:border-primary"
                  >
                    <RadioGroupItem
                      id={`deployment-url-mode-${option.value}`}
                      value={option.value}
                      className="mt-0.5"
                    />
                    <span className="space-y-1">
                      <span className="block text-sm font-medium">
                        {option.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            )}
          />
        </SettingsGroup>
      </fieldset>

      <SaveRow sticky dirty={isDirty} saving={isSubmitting} />
    </form>
  )
}
