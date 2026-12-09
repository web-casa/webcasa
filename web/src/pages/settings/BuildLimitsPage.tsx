// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SettingsFormSkeleton } from '@/components/settings/SettingsFormSkeleton'
import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { isForbiddenRead } from '@/lib/read-failure'
import { SaveRow } from '@temps-sdk/ds'
import { PageHeader, SettingsGroup } from '@temps-sdk/ds'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { CiBuilderPanel } from '@/components/nodes/CiBuilderPanel'
import { useI18n } from '@/i18n'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { BuildLimitsSettings } from '@/api/platformSettings'
import {
  createBuildLimitsFormSchema,
  type BuildLimitsFormData,
} from '@/lib/build-limits'

const DEFAULTS: BuildLimitsSettings = {
  max_concurrent: 2,
  cpu_limit_cores: 0,
  memory_limit_mb: 0,
  build_cache_max_gb: 10,
  build_cache_max_unused_days: 7,
}

const BUILD_LIMIT_LEAF_FIELDS = [
  'build_limits.max_concurrent',
  'build_limits.cpu_limit_cores',
  'build_limits.memory_limit_mb',
  'build_limits.build_cache_max_gb',
  'build_limits.build_cache_max_unused_days',
] as const

export function BuildLimitsPage() {
  const { t, locale } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()
  const updateSettings = useUpdateSettings()

  const resolver = useMemo(
    () => zodResolver(createBuildLimitsFormSchema(t)),
    [t]
  )

  const {
    register,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
    reset,
    trigger,
  } = useForm<BuildLimitsFormData>({
    resolver,
    defaultValues: { build_limits: DEFAULTS },
  })

  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const buildLimitErrors = errorsRef.current.build_limits
    if (!buildLimitErrors) return
    const clientFields: Array<(typeof BUILD_LIMIT_LEAF_FIELDS)[number]> = []
    for (const leaf of BUILD_LIMIT_LEAF_FIELDS) {
      const subkey = leaf.slice(
        'build_limits.'.length
      ) as keyof BuildLimitsFormData['build_limits']
      const err = buildLimitErrors[subkey]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(leaf)
      }
    }
    if (clientFields.length > 0) {
      void trigger(clientFields)
    }
  }, [locale, trigger])

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsBuildLimits.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsBuildLimits.pageTitle'))

  useEffect(() => {
    if (settings) {
      reset({
        build_limits: { ...DEFAULTS, ...settings.build_limits },
      })
    }
  }, [settings, reset])

  const onSubmit = async (data: BuildLimitsFormData) => {
    try {
      await updateSettings.mutateAsync(data)
      reset(data)
      toast.success(t('settingsBuildLimits.savedToast'))
    } catch {
      // useUpdateSettings already toasts this failure, with the server's reason.
    }
  }

  if (isLoading) {
    return (
      <SettingsFormSkeleton
        title={t('settingsBuildLimits.pageTitle')}
        label={t('settingsBuildLimits.loadingLabel')}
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
    <div className="space-y-10">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <PageHeader title={t('settingsBuildLimits.pageTitle')} />
        <div className="max-w-5xl space-y-10">
          <SettingsGroup title={t('settingsBuildLimits.group.capacityTitle')}>
            <p className="text-sm text-muted-foreground">
              {t('settingsBuildLimits.group.capacityDesc')}
            </p>
            <div className="space-y-2">
              <Label htmlFor="max_concurrent">
                {t('settingsBuildLimits.maxConcurrentLabel')}
              </Label>
              <Input
                id="max_concurrent"
                type="number"
                min={1}
                max={32}
                aria-invalid={
                  errors.build_limits?.max_concurrent ? true : undefined
                }
                aria-describedby={
                  errors.build_limits?.max_concurrent
                    ? 'max_concurrent-error'
                    : undefined
                }
                {...register('build_limits.max_concurrent', {
                  valueAsNumber: true,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsBuildLimits.maxConcurrentHelp')}
              </p>
              {errors.build_limits?.max_concurrent && (
                <p
                  id="max_concurrent-error"
                  className="text-xs text-destructive"
                >
                  {errors.build_limits.max_concurrent.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cpu_limit_cores">
                {t('settingsBuildLimits.cpuLabel')}
              </Label>
              <Input
                id="cpu_limit_cores"
                type="number"
                step={0.1}
                min={0}
                max={64}
                aria-invalid={
                  errors.build_limits?.cpu_limit_cores ? true : undefined
                }
                aria-describedby={
                  errors.build_limits?.cpu_limit_cores
                    ? 'cpu_limit_cores-error'
                    : undefined
                }
                {...register('build_limits.cpu_limit_cores', {
                  valueAsNumber: true,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsBuildLimits.cpuHelp')}
              </p>
              {errors.build_limits?.cpu_limit_cores && (
                <p
                  id="cpu_limit_cores-error"
                  className="text-xs text-destructive"
                >
                  {errors.build_limits.cpu_limit_cores.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="memory_limit_mb">
                {t('settingsBuildLimits.memoryLabel')}
              </Label>
              <Input
                id="memory_limit_mb"
                type="number"
                min={0}
                max={262144}
                aria-invalid={
                  errors.build_limits?.memory_limit_mb ? true : undefined
                }
                aria-describedby={
                  errors.build_limits?.memory_limit_mb
                    ? 'memory_limit_mb-error'
                    : undefined
                }
                {...register('build_limits.memory_limit_mb', {
                  valueAsNumber: true,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsBuildLimits.memoryHelp')}
              </p>
              {errors.build_limits?.memory_limit_mb && (
                <p
                  id="memory_limit_mb-error"
                  className="text-xs text-destructive"
                >
                  {errors.build_limits.memory_limit_mb.message}
                </p>
              )}
            </div>
          </SettingsGroup>
          <SettingsGroup title={t('settingsBuildLimits.group.cacheTitle')}>
            <p className="text-sm text-muted-foreground">
              {t('settingsBuildLimits.group.cacheDesc')}
            </p>
            <div className="space-y-2">
              <Label htmlFor="build_cache_max_gb">
                {t('settingsBuildLimits.cacheMaxGbLabel')}
              </Label>
              <Input
                id="build_cache_max_gb"
                type="number"
                min={0}
                max={10000}
                aria-invalid={
                  errors.build_limits?.build_cache_max_gb ? true : undefined
                }
                aria-describedby={
                  errors.build_limits?.build_cache_max_gb
                    ? 'build_cache_max_gb-error'
                    : undefined
                }
                {...register('build_limits.build_cache_max_gb', {
                  valueAsNumber: true,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsBuildLimits.cacheMaxGbHelp')}
              </p>
              {errors.build_limits?.build_cache_max_gb && (
                <p
                  id="build_cache_max_gb-error"
                  className="text-xs text-destructive"
                >
                  {errors.build_limits.build_cache_max_gb.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="build_cache_max_unused_days">
                {t('settingsBuildLimits.cacheUnusedDaysLabel')}
              </Label>
              <Input
                id="build_cache_max_unused_days"
                type="number"
                min={1}
                max={365}
                aria-invalid={
                  errors.build_limits?.build_cache_max_unused_days
                    ? true
                    : undefined
                }
                aria-describedby={
                  errors.build_limits?.build_cache_max_unused_days
                    ? 'build_cache_max_unused_days-error'
                    : undefined
                }
                {...register('build_limits.build_cache_max_unused_days', {
                  valueAsNumber: true,
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsBuildLimits.cacheUnusedDaysHelp')}
              </p>
              {errors.build_limits?.build_cache_max_unused_days && (
                <p
                  id="build_cache_max_unused_days-error"
                  className="text-xs text-destructive"
                >
                  {errors.build_limits.build_cache_max_unused_days.message}
                </p>
              )}
            </div>
          </SettingsGroup>
        </div>

        <SaveRow sticky dirty={isDirty} saving={isSubmitting} />
      </form>
      <div className="max-w-5xl">
        <CiBuilderPanel />
      </div>
    </div>
  )
}
