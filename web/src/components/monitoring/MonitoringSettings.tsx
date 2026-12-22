// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import { getPreferences, triggerWeeklyDigest } from '@/api/client/sdk.gen'
import { savePreferences } from './save-preferences'
import { notifyWeeklyDigestTriggerResult } from './weekly-digest-trigger'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { toast } from 'sonner'
import { NotificationPreferencesResponse } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@webcasa/ds'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useI18n, type Locale } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useForm,
  useWatch,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from 'react-hook-form'
import { Link, useParams } from 'react-router'
import {
  createBackupAlertsSchema,
  createDomainAlertsSchema,
  createNotificationSettingsSchema,
  createProjectAlertsSchema,
  createRouteAlertsSchema,
  createWeeklyDigestSchema,
  type BackupAlertsFormData,
  type DomainAlertsFormData,
  type NotificationSettingsFormData,
  type ProjectAlertsFormData,
  type RouteAlertsFormData,
  type WeeklyDigestFormData,
} from './schemas'
import { AlertRulesManagement } from './AlertRulesManagement'
import { NodeAlertRules } from './NodeAlertRules'
import { Alarms } from '@/pages/Alarms'
import {
  DEFAULT_MONITORING_SECTION,
  monitoringSectionLabel,
} from './monitoring-sections'
import { PageHeader } from '@/components/layout/PageContainer'
import { withReturnTo } from '@/lib/safe-return-to'
import { notificationPreferencesUpdate } from './notification-preferences-payload'

interface AlertComponentProps<T> {
  /** Resolves `true` once the server saved the change. */
  onSave: (data: T) => Promise<boolean>
  defaultValues?: Partial<T>
}

/** Collect dot-paths of client-side validation errors (skipping server/manual). */
function collectClientErrorPaths<T extends FieldValues>(
  errorObj: unknown,
  prefix = ''
): Path<T>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (prefix && record.type !== 'server' && record.type !== 'manual') {
      return [prefix as Path<T>]
    }
    return []
  }
  const paths: Path<T>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (!value || key === 'ref') continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths<T>(value, next))
  }
  return paths
}

/**
 * Re-translate active client-side validation errors on live locale switch
 * without clearing user edits or calling `reset()`.
 */
function useRevalidateClientErrorsOnLocaleChange<T extends FieldValues>(
  form: UseFormReturn<T>,
  locale: Locale
) {
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths<T>(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])
}

function ProjectAlerts({
  onSave,
  defaultValues,
}: AlertComponentProps<ProjectAlertsFormData>) {
  const { t, locale } = useI18n()
  const resolver = useMemo(() => zodResolver(createProjectAlertsSchema(t)), [t])
  const form = useForm<ProjectAlertsFormData>({
    resolver,
    defaultValues: {
      deploymentFailures: defaultValues?.deploymentFailures,
      buildErrors: defaultValues?.buildErrors,
      runtimeErrors: {
        enabled: defaultValues?.runtimeErrors?.enabled,
        errorThreshold: defaultValues?.runtimeErrors?.errorThreshold,
        windowMinutes: defaultValues?.runtimeErrors?.windowMinutes,
      },
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: ProjectAlertsFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="deploymentFailures"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.project.deploymentFailures')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="buildErrors"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.project.buildErrors')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="runtimeErrors.enabled"
                render={({ field }) => (
                  <FormItem className="space-y-4">
                    <div className="flex items-center justify-between">
                      <FormLabel>
                        {t('monitoringSettings.project.runtimeErrors')}
                      </FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </div>

                    {field.value && (
                      <div className="grid gap-4 pl-6">
                        <FormField
                          control={form.control}
                          name="runtimeErrors.errorThreshold"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('monitoringSettings.project.errorThreshold')}
                              </FormLabel>
                              <FormControl>
                                <NumberInput
                                  inputMode="numeric"
                                  name={field.name}
                                  ref={field.ref}
                                  onBlur={field.onBlur}
                                  value={field.value}
                                  onValueChange={(value) =>
                                    field.onChange(value ?? Number.NaN)
                                  }
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtimeErrors.windowMinutes"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('monitoringSettings.project.timeWindow')}
                              </FormLabel>
                              <FormControl>
                                <NumberInput
                                  inputMode="numeric"
                                  name={field.name}
                                  ref={field.ref}
                                  onBlur={field.onBlur}
                                  value={field.value}
                                  onValueChange={(value) =>
                                    field.onChange(value ?? Number.NaN)
                                  }
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              type="submit"
            >
              {t('monitoringSettings.project.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

function DomainAlerts({
  onSave,
  defaultValues,
}: AlertComponentProps<DomainAlertsFormData>) {
  const { t, locale } = useI18n()
  const resolver = useMemo(() => zodResolver(createDomainAlertsSchema(t)), [t])
  const form = useForm<DomainAlertsFormData>({
    resolver,
    defaultValues: {
      sslExpirationWarning: {
        enabled: defaultValues?.sslExpirationWarning?.enabled,
        daysBeforeExpiration:
          defaultValues?.sslExpirationWarning?.daysBeforeExpiration,
      },
      domainExpirationWarning: defaultValues?.domainExpirationWarning,
      dnsConfigurationChanges: defaultValues?.dnsConfigurationChanges,
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: DomainAlertsFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="sslExpirationWarning.enabled"
                render={({ field }) => (
                  <FormItem className="space-y-4">
                    <div className="flex items-center justify-between">
                      <FormLabel>
                        {t('monitoringSettings.domain.sslExpiration')}
                      </FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </div>

                    {field.value && (
                      <div className="grid gap-2 pl-6">
                        <FormField
                          control={form.control}
                          name="sslExpirationWarning.daysBeforeExpiration"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t(
                                  'monitoringSettings.domain.daysBeforeExpiration'
                                )}
                              </FormLabel>
                              <FormControl>
                                <NumberInput
                                  inputMode="numeric"
                                  name={field.name}
                                  ref={field.ref}
                                  onBlur={field.onBlur}
                                  value={field.value}
                                  onValueChange={(value) =>
                                    field.onChange(value ?? Number.NaN)
                                  }
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="domainExpirationWarning"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.domain.domainExpiration')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dnsConfigurationChanges"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.domain.dnsChanges')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              type="submit"
            >
              {t('monitoringSettings.domain.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

function BackupAlerts({
  onSave,
  defaultValues,
}: AlertComponentProps<BackupAlertsFormData>) {
  const { t, locale } = useI18n()
  const resolver = useMemo(() => zodResolver(createBackupAlertsSchema(t)), [t])
  const form = useForm<BackupAlertsFormData>({
    resolver,
    defaultValues: {
      backupFailure: defaultValues?.backupFailure,
      s3ConnectionIssues: defaultValues?.s3ConnectionIssues,
      retentionViolations: defaultValues?.retentionViolations,
      backupSuccess: defaultValues?.backupSuccess,
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: BackupAlertsFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="backupSuccess"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <div>
                      <FormLabel>
                        {t('monitoringSettings.backup.success')}
                      </FormLabel>
                      <FormDescription>
                        {t('monitoringSettings.backup.successDescription')}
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
              <FormField
                control={form.control}
                name="backupFailure"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.backup.failures')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="s3ConnectionIssues"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.backup.s3ConnectionIssues')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="retentionViolations"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.backup.retentionViolations')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              type="submit"
            >
              {t('monitoringSettings.backup.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

function RouteAlerts({
  onSave,
  defaultValues,
}: AlertComponentProps<RouteAlertsFormData>) {
  const { t, locale } = useI18n()
  const resolver = useMemo(() => zodResolver(createRouteAlertsSchema(t)), [t])
  const form = useForm<RouteAlertsFormData>({
    resolver,
    defaultValues: {
      routeDowntime: defaultValues?.routeDowntime,
      loadBalancerIssues: defaultValues?.loadBalancerIssues,
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: RouteAlertsFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="routeDowntime"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.route.downtime')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="loadBalancerIssues"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.route.loadBalancerIssues')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              type="submit"
            >
              {t('monitoringSettings.route.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

const SLACK_PROVIDER_SETUP_HREF = withReturnTo(
  '/settings/notifications/new?provider=slack&step=configuration',
  '/monitoring/notifications'
)

function NotificationSettings({
  onSave,
  defaultValues,
}: AlertComponentProps<NotificationSettingsFormData>) {
  const { t, locale } = useI18n()
  const resolver = useMemo(
    () => zodResolver(createNotificationSettingsSchema(t)),
    [t]
  )
  const form = useForm<NotificationSettingsFormData>({
    resolver,
    defaultValues: {
      email: defaultValues?.email,
      slack: {
        enabled: defaultValues?.slack?.enabled,
      },
      batchNotifications: defaultValues?.batchNotifications,
      minimumSeverity: defaultValues?.minimumSeverity,
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: NotificationSettingsFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel>
                      {t('monitoringSettings.delivery.email')}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slack.enabled"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <div className="flex items-center justify-between">
                      <FormLabel>
                        {t('monitoringSettings.delivery.slack')}
                      </FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </div>

                    <FormDescription>
                      {t('monitoringSettings.delivery.slackDescription')}{' '}
                      <Link
                        to={SLACK_PROVIDER_SETUP_HREF}
                        className="font-medium text-foreground underline underline-offset-4"
                      >
                        {t('monitoringSettings.delivery.addSlackProvider')}
                      </Link>
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="batchNotifications"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <div>
                      <FormLabel>
                        {t('monitoringSettings.delivery.batchNotifications')}
                      </FormLabel>
                      <FormDescription>
                        {t(
                          'monitoringSettings.delivery.batchNotificationsDescription'
                        )}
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

              <FormField
                control={form.control}
                name="minimumSeverity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('monitoringSettings.delivery.minimumSeverity')}
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={t(
                              'monitoringSettings.delivery.minimumSeverityPlaceholder'
                            )}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="critical">
                          {t('monitoringSettings.delivery.severityCritical')}
                        </SelectItem>
                        <SelectItem value="warning">
                          {t('monitoringSettings.delivery.severityWarning')}
                        </SelectItem>
                        <SelectItem value="info">
                          {t('monitoringSettings.delivery.severityInfo')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t(
                        'monitoringSettings.delivery.minimumSeverityDescription'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              type="submit"
            >
              {t('monitoringSettings.delivery.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

function WeeklyDigest({
  onSave,
  defaultValues,
}: AlertComponentProps<WeeklyDigestFormData>) {
  const { t, locale } = useI18n()
  const isAdmin = useIsInstanceAdmin()
  const [sendingNow, setSendingNow] = useState(false)
  const resolver = useMemo(() => zodResolver(createWeeklyDigestSchema(t)), [t])
  const form = useForm<WeeklyDigestFormData>({
    resolver,
    defaultValues: {
      weeklyDigestEnabled: defaultValues?.weeklyDigestEnabled ?? false,
      digestSendDay: defaultValues?.digestSendDay ?? 'monday',
      digestSendTime: defaultValues?.digestSendTime ?? '09:00',
      digestSections: {
        performance: defaultValues?.digestSections?.performance ?? true,
        deployments: defaultValues?.digestSections?.deployments ?? true,
        errors: defaultValues?.digestSections?.errors ?? true,
        funnels: defaultValues?.digestSections?.funnels ?? true,
        projects: defaultValues?.digestSections?.projects ?? true,
      },
    },
  })

  useRevalidateClientErrorsOnLocaleChange(form, locale)

  const handleSubmit = async (data: WeeklyDigestFormData) => {
    // The form is disabled while the save runs, so nothing typed since the
    // submit can be lost; a refused save keeps the edits unsaved (dirty).
    if (await onSave(data)) form.reset(data)
  }

  const digestEnabled = useWatch({
    control: form.control,
    name: 'weeklyDigestEnabled',
  })

  const handleSendNow = async () => {
    if (!isAdmin || sendingNow) return
    setSendingNow(true)
    try {
      const { data, error } = await triggerWeeklyDigest()
      if (error || !data) {
        const reason =
          (error as { detail?: string; title?: string } | undefined)?.detail ||
          (error as { detail?: string; title?: string } | undefined)?.title ||
          'Unknown error'
        toast.error(t('monitoringSettings.digest.triggerError', { reason }))
        return
      }
      notifyWeeklyDigestTriggerResult(data, t)
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error'
      toast.error(t('monitoringSettings.digest.triggerError', { reason }))
    } finally {
      setSendingNow(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)}>
        <fieldset
          disabled={form.formState.isSubmitting}
          className="min-w-0 space-y-6"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('monitoringSettings.digest.intro')}
            </p>

            <FormField
              control={form.control}
              name="weeklyDigestEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      {t('monitoringSettings.digest.enable')}
                    </FormLabel>
                    <FormDescription>
                      {t('monitoringSettings.digest.enableDescription')}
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

            {digestEnabled && (
              <div className="space-y-4 pl-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="digestSendDay"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('monitoringSettings.digest.sendDay')}
                        </FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  'monitoringSettings.digest.sendDayPlaceholder'
                                )}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="monday">
                              {t('monitoringSettings.digest.dayMonday')}
                            </SelectItem>
                            <SelectItem value="friday">
                              {t('monitoringSettings.digest.dayFriday')}
                            </SelectItem>
                            <SelectItem value="sunday">
                              {t('monitoringSettings.digest.daySunday')}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {t('monitoringSettings.digest.sendDayDescription')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="digestSendTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('monitoringSettings.digest.sendTime')}
                        </FormLabel>
                        <FormControl>
                          <Input {...field} type="time" placeholder="09:00" />
                        </FormControl>
                        <FormDescription>
                          {t('monitoringSettings.digest.sendTimeDescription')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-3">
                  <FormLabel className="text-base">
                    {t('monitoringSettings.digest.sections')}
                  </FormLabel>
                  <FormDescription>
                    {t('monitoringSettings.digest.sectionsDescription')}
                  </FormDescription>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="digestSections.performance"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <FormLabel className="font-normal">
                            {t('monitoringSettings.digest.sectionPerformance')}
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="digestSections.deployments"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <FormLabel className="font-normal">
                            {t('monitoringSettings.digest.sectionDeployments')}
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="digestSections.errors"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <FormLabel className="font-normal">
                            {t('monitoringSettings.digest.sectionErrors')}
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="digestSections.funnels"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <FormLabel className="font-normal">
                            {t('monitoringSettings.digest.sectionFunnels')}
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="digestSections.projects"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <FormLabel className="font-normal">
                            {t('monitoringSettings.digest.sectionProjects')}
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin || sendingNow || form.formState.isSubmitting}
                onClick={() => void handleSendNow()}
              >
                {sendingNow
                  ? t('monitoringSettings.digest.sending')
                  : t('monitoringSettings.digest.sendNow')}
              </Button>
              {!isAdmin ? (
                <span className="text-xs text-muted-foreground">
                  {t('monitoringSettings.digest.adminOnlyHint')}
                </span>
              ) : (
                form.formState.isDirty && (
                  <span className="text-xs text-muted-foreground">
                    {t('monitoringSettings.digest.unsavedSettingsHint')}
                  </span>
                )
              )}
            </div>
            <Button
              disabled={
                !form.formState.isDirty ||
                form.formState.isSubmitting ||
                sendingNow
              }
              type="submit"
            >
              {t('monitoringSettings.digest.save')}
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  )
}

export function MonitoringSettings() {
  const { t } = useI18n()
  const { section } = useParams()
  const currentSection = section || DEFAULT_MONITORING_SECTION

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['preferences'],
    queryFn: async () => {
      const { data } = await getPreferences()
      return data
    },
  })

  const buildSaveMessages = (
    loadingKey:
      | 'monitoringSettings.save.project.loading'
      | 'monitoringSettings.save.domain.loading'
      | 'monitoringSettings.save.backup.loading'
      | 'monitoringSettings.save.route.loading'
      | 'monitoringSettings.save.delivery.loading'
      | 'monitoringSettings.save.digest.loading',
    successKey:
      | 'monitoringSettings.save.project.success'
      | 'monitoringSettings.save.domain.success'
      | 'monitoringSettings.save.backup.success'
      | 'monitoringSettings.save.route.success'
      | 'monitoringSettings.save.delivery.success'
      | 'monitoringSettings.save.digest.success',
    subjectKey:
      | 'monitoringSettings.save.project.subject'
      | 'monitoringSettings.save.domain.subject'
      | 'monitoringSettings.save.backup.subject'
      | 'monitoringSettings.save.route.subject'
      | 'monitoringSettings.save.delivery.subject'
      | 'monitoringSettings.save.digest.subject'
  ) => {
    const subject = t(subjectKey)
    return {
      loading: t(loadingKey),
      success: t(successKey),
      subject,
      formatError: (reason: string) =>
        t('monitoringSettings.save.error', { subject, reason }),
    }
  }

  const handleProjectSave = async (data: ProjectAlertsFormData) => {
    if (!preferences) return false

    const updatedPreferences: NotificationPreferencesResponse = {
      ...preferences,
      deployment_failures_enabled: data.deploymentFailures,
      build_errors_enabled: data.buildErrors,
      runtime_errors_enabled: data.runtimeErrors.enabled,
      error_threshold: data.runtimeErrors.errorThreshold,
      error_time_window: data.runtimeErrors.windowMinutes,
    }

    return savePreferences(
      {
        preferences: updatedPreferences,
      },
      buildSaveMessages(
        'monitoringSettings.save.project.loading',
        'monitoringSettings.save.project.success',
        'monitoringSettings.save.project.subject'
      )
    )
  }

  const handleDomainSave = async (data: DomainAlertsFormData) => {
    if (!preferences) return false

    const updatedPreferences: NotificationPreferencesResponse = {
      ...preferences,
      ssl_expiration_enabled: data.sslExpirationWarning.enabled,
      ssl_days_before_expiration:
        data.sslExpirationWarning.daysBeforeExpiration,
      domain_expiration_enabled: data.domainExpirationWarning,
      dns_changes_enabled: data.dnsConfigurationChanges,
    }

    return savePreferences(
      {
        preferences: updatedPreferences,
      },
      buildSaveMessages(
        'monitoringSettings.save.domain.loading',
        'monitoringSettings.save.domain.success',
        'monitoringSettings.save.domain.subject'
      )
    )
  }

  const handleBackupSave = async (data: BackupAlertsFormData) => {
    if (!preferences) return false

    const updatedPreferences: NotificationPreferencesResponse = {
      ...preferences,
      backup_failures_enabled: data.backupFailure,
      s3_connection_issues_enabled: data.s3ConnectionIssues,
      retention_policy_violations_enabled: data.retentionViolations,
      backup_successes_enabled: data.backupSuccess,
    }

    return savePreferences(
      {
        preferences: updatedPreferences,
      },
      buildSaveMessages(
        'monitoringSettings.save.backup.loading',
        'monitoringSettings.save.backup.success',
        'monitoringSettings.save.backup.subject'
      )
    )
  }

  const handleRouteSave = async (data: RouteAlertsFormData) => {
    if (!preferences) return false

    const updatedPreferences: NotificationPreferencesResponse = {
      ...preferences,
      route_downtime_enabled: data.routeDowntime,
      load_balancer_issues_enabled: data.loadBalancerIssues,
    }

    return savePreferences(
      {
        preferences: updatedPreferences,
      },
      buildSaveMessages(
        'monitoringSettings.save.route.loading',
        'monitoringSettings.save.route.success',
        'monitoringSettings.save.route.subject'
      )
    )
  }

  const handleNotificationSave = async (data: NotificationSettingsFormData) => {
    if (!preferences) return false

    return savePreferences(
      notificationPreferencesUpdate(preferences, data),
      buildSaveMessages(
        'monitoringSettings.save.delivery.loading',
        'monitoringSettings.save.delivery.success',
        'monitoringSettings.save.delivery.subject'
      )
    )
  }

  const handleDigestSave = async (data: WeeklyDigestFormData) => {
    if (!preferences) return false

    const updatedPreferences: NotificationPreferencesResponse = {
      ...preferences,
      weekly_digest_enabled: data.weeklyDigestEnabled,
      digest_send_day: data.digestSendDay,
      digest_send_time: data.digestSendTime,
      digest_sections: {
        performance: data.digestSections.performance,
        deployments: data.digestSections.deployments,
        errors: data.digestSections.errors,
        funnels: data.digestSections.funnels,
        projects: data.digestSections.projects,
      },
    }

    return savePreferences(
      {
        preferences: updatedPreferences,
      },
      buildSaveMessages(
        'monitoringSettings.save.digest.loading',
        'monitoringSettings.save.digest.success',
        'monitoringSettings.save.digest.subject'
      )
    )
  }

  const renderContent = () => {
    if (currentSection === 'rules') {
      return (
        <div className="max-w-5xl space-y-10">
          <NodeAlertRules />
          <AlertRulesManagement />
        </div>
      )
    }

    if (currentSection === 'alarms') {
      return <Alarms embedded />
    }

    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-6">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      )
    }

    if (!preferences) {
      return (
        <div className="text-center py-6 text-muted-foreground">
          {t('monitoringSettings.loadError')}
        </div>
      )
    }

    const projectDefaults = {
      deploymentFailures: preferences.deployment_failures_enabled,
      buildErrors: preferences.build_errors_enabled,
      runtimeErrors: {
        enabled: preferences.runtime_errors_enabled,
        errorThreshold: preferences.error_threshold,
        windowMinutes: preferences.error_time_window,
      },
    }

    const domainDefaults = {
      sslExpirationWarning: {
        enabled: preferences.ssl_expiration_enabled,
        daysBeforeExpiration: preferences.ssl_days_before_expiration,
      },
      domainExpirationWarning: preferences.domain_expiration_enabled,
      dnsConfigurationChanges: preferences.dns_changes_enabled,
    }

    const backupDefaults = {
      backupFailure: preferences.backup_failures_enabled,
      s3ConnectionIssues: preferences.s3_connection_issues_enabled,
      retentionViolations: preferences.retention_policy_violations_enabled,
      backupSuccess: preferences.backup_successes_enabled,
    }

    const routeDefaults = {
      routeDowntime: preferences.route_downtime_enabled,
      loadBalancerIssues: preferences.load_balancer_issues_enabled,
    }

    const notificationDefaults = {
      email: preferences.email_enabled,
      slack: {
        enabled: preferences.slack_enabled,
      },
      batchNotifications: preferences.batch_similar_notifications,
      minimumSeverity: preferences.minimum_severity as
        'critical' | 'warning' | 'info',
    }

    const digestDefaults = {
      weeklyDigestEnabled: preferences.weekly_digest_enabled ?? false,
      digestSendDay: (preferences.digest_send_day ?? 'monday') as
        'monday' | 'friday' | 'sunday',
      digestSendTime: preferences.digest_send_time ?? '09:00',
      digestSections: {
        performance: preferences.digest_sections?.performance ?? true,
        deployments: preferences.digest_sections?.deployments ?? true,
        errors: preferences.digest_sections?.errors ?? true,
        funnels: preferences.digest_sections?.funnels ?? true,
        projects: preferences.digest_sections?.projects ?? true,
      },
    }

    switch (currentSection) {
      case 'alerts':
        return (
          <div className="max-w-5xl space-y-10">
            <SettingsGroup
              title={t('monitoringSettings.group.serviceHealth.title')}
              description={t(
                'monitoringSettings.group.serviceHealth.description'
              )}
            >
              <ProjectAlerts
                onSave={handleProjectSave}
                defaultValues={projectDefaults}
              />
            </SettingsGroup>
            <SettingsGroup
              title={t('monitoringSettings.group.domainMonitoring.title')}
              description={t(
                'monitoringSettings.group.domainMonitoring.description'
              )}
            >
              <DomainAlerts
                onSave={handleDomainSave}
                defaultValues={domainDefaults}
              />
            </SettingsGroup>
            <SettingsGroup
              title={t('monitoringSettings.group.backupMonitoring.title')}
              description={t(
                'monitoringSettings.group.backupMonitoring.description'
              )}
            >
              <BackupAlerts
                onSave={handleBackupSave}
                defaultValues={backupDefaults}
              />
            </SettingsGroup>
            <SettingsGroup
              title={t('monitoringSettings.group.routeMonitoring.title')}
            >
              <RouteAlerts
                onSave={handleRouteSave}
                defaultValues={routeDefaults}
              />
            </SettingsGroup>
          </div>
        )
      case 'notifications':
        return (
          <div className="max-w-5xl space-y-10">
            <SettingsGroup
              title={t('monitoringSettings.group.deliveryPreferences.title')}
              description={t(
                'monitoringSettings.group.deliveryPreferences.description'
              )}
            >
              <NotificationSettings
                onSave={handleNotificationSave}
                defaultValues={notificationDefaults}
              />
            </SettingsGroup>
            <SettingsGroup
              title={t('monitoringSettings.group.weeklyDigest.title')}
            >
              <WeeklyDigest
                onSave={handleDigestSave}
                defaultValues={digestDefaults}
              />
            </SettingsGroup>
          </div>
        )
      default:
        return null
    }
  }

  // The area's tab strip, above, names the section and switches between
  // them, so the page prints neither a second title nor a second switcher.
  return (
    <div className="space-y-6">
      <PageHeader
        title={
          monitoringSectionLabel(currentSection, t) ??
          t('monitoringSettings.fallbackTitle')
        }
      />
      {renderContent()}
    </div>
  )
}
