// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader, SaveRow } from '@temps-sdk/ds'
import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { isForbiddenRead } from '@/lib/read-failure'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SettingsSection } from '@/components/ui/settings-section'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useI18n, type DateFormatStyle, type TranslateFn } from '@/i18n'
import type {
  AnalyticsRetentionSettings,
  ContainerLogSettings,
  MetricsStoreKind,
  MonitoringSettings,
  ObservabilityCompressionSettings,
  ObservabilityRetentionSettings,
  PlatformSettings,
} from '@/api/platformSettings'
import {
  type AnalyticsRetentionField,
  ANALYTICS_RETENTION_DEFAULTS,
  emptyToNull,
  getAnalyticsRetentionFields,
  validateRetentionWindow,
} from './analytics-retention'
import {
  AlertCircle,
  Archive,
  BarChart2,
  Database,
  Globe,
  HardDrive,
  Info,
  Loader2,
  Timer,
} from 'lucide-react'
import { forwardRef, useEffect, useRef, type ComponentProps } from 'react'
import {
  useForm,
  useWatch,
  type Path,
  type UseFormRegister,
} from 'react-hook-form'
import { toast } from 'sonner'

interface MonitoringFormData {
  monitoring: MonitoringSettings
  observability_compression: ObservabilityCompressionSettings
  observability_retention: ObservabilityRetentionSettings
  analytics_retention: AnalyticsRetentionSettings
  container_logs: ContainerLogBudgetFormData
  geo: GeoFormData
}

/**
 * The editable subset of `ContainerLogSettings`. The Docker `--log-opt`
 * rotation fields are not exposed here and are round-tripped from
 * `settings.container_logs` on save.
 */
type ContainerLogBudgetFormData = Pick<
  ContainerLogSettings,
  'cache_mb' | 'head_buffer_mb' | 'ingest_lines_per_sec' | 'ingest_kib_per_sec'
>

/**
 * The editable subset of `GeoSettings`. The read-only refresh metadata and
 * the `effective_*` values come straight from `settings.geo` and are rendered
 * without going through the form.
 *
 * `maxmind_license_key` is always submitted as a string: empty means "keep the
 * stored key", matching the server's blank-preserves contract.
 */
interface GeoFormData {
  refresh_interval_hours: number | null
  stale_lookup_days: number | null
  maxmind_license_key: string
}

const DEFAULTS: MonitoringSettings = {
  enabled: false,
  store: 'timescale_db',
  scrape_interval_secs: 30,
  retention_raw_days: 7,
  retention_hourly_days: 90,
  retention_daily_years: 2,
  clickhouse_url_set: false,
  clickhouse_url: null,
}

const COMPRESSION_DEFAULTS: ObservabilityCompressionSettings = {
  proxy_logs_after_hours: 24,
  otel_spans_after_hours: 24,
}

const RETENTION_DEFAULTS: ObservabilityRetentionSettings = {
  proxy_logs_days: 30,
  otel_spans_days: 90,
  otel_logs_days: 90,
  otel_metrics_days: 90,
  container_logs_days: 30,
}

const CONTAINER_LOG_BUDGET_DEFAULTS: ContainerLogBudgetFormData = {
  cache_mb: 2048,
  head_buffer_mb: 8,
  ingest_lines_per_sec: 250,
  ingest_kib_per_sec: 256,
}

// `null` means "use the server default" for both knobs, which is also what
// clearing the input produces.
const GEO_DEFAULTS: GeoFormData = {
  refresh_interval_hours: null,
  stale_lookup_days: null,
  maxmind_license_key: '',
}

// Bytes per raw metric row (approximate: time 8 + source_kind 12 + source_id 4 +
// name 20 + value 8 + labels 32 = ~84 bytes; round up to 100 for overhead)
const BYTES_PER_ROW = 100
// Approximate number of metrics tracked per monitored service
const METRICS_PER_SERVICE = 15

type DurationUnit = 'hours' | 'days' | 'years' | 'MiB' | 'lines/s' | 'KiB/s'

function unitLabel(unit: DurationUnit, t: TranslateFn): string {
  switch (unit) {
    case 'hours':
      return t('settingsMonitoring.unit.hours')
    case 'days':
      return t('settingsMonitoring.unit.days')
    case 'years':
      return t('settingsMonitoring.unit.years')
    case 'MiB':
      return t('settingsMonitoring.unit.MiB')
    case 'lines/s':
      return t('settingsMonitoring.unit.linesPerSec')
    case 'KiB/s':
      return t('settingsMonitoring.unit.kibPerSec')
  }
}

interface DurationInputProps extends ComponentProps<'input'> {
  unit: DurationUnit
}

const DurationInput = forwardRef<HTMLInputElement, DurationInputProps>(
  ({ unit, ...props }, ref) => {
    const { t } = useI18n()
    return (
      <div className="relative text-base md:text-sm">
        <Input
          ref={ref}
          type="number"
          className="pr-20 tabular-nums"
          {...props}
        />
        <span className="pointer-events-none absolute inset-y-0 right-8 flex items-center text-muted-foreground">
          {unitLabel(unit, t)}
        </span>
      </div>
    )
  }
)
DurationInput.displayName = 'DurationInput'

/** Collect dot-paths of client-side validation errors (skipping server/manual). */
function collectClientErrorPaths(
  errorObj: unknown,
  prefix = ''
): Path<MonitoringFormData>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (prefix && record.type !== 'server' && record.type !== 'manual') {
      return [prefix as Path<MonitoringFormData>]
    }
    return []
  }
  const paths: Path<MonitoringFormData>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (!value || key === 'ref') continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths(value, next))
  }
  return paths
}

function describeGeoSource(source: string | null, t: TranslateFn): string {
  if (source === 'maxmind_official')
    return t('settingsMonitoring.geo.sourceMaxmind')
  if (source === 'bundled_github')
    return t('settingsMonitoring.geo.sourceBundled')
  return t('settingsMonitoring.geo.sourceUnknown')
}

/**
 * The one-line answer to "is my geolocation data current?", built from the
 * refresh metadata the server records. Never renders an empty state: an
 * instance that has not refreshed yet says so explicitly.
 */
function describeGeoStatus(
  geo: PlatformSettings['geo'] | undefined,
  t: TranslateFn,
  formatDate: (
    value: Date | string | number | null | undefined,
    style?: DateFormatStyle
  ) => string
): {
  headline: string
  detail: string
} {
  if (!geo) {
    return {
      headline: t('settingsMonitoring.geo.unavailableHeadline'),
      detail: t('settingsMonitoring.geo.unavailableDetail'),
    }
  }

  const source = describeGeoSource(geo.source, t)

  if (!geo.last_check_at) {
    return {
      headline: t('settingsMonitoring.geo.neverRunHeadline'),
      detail: t('settingsMonitoring.geo.neverRunDetail', {
        hours: geo.effective_refresh_interval_hours,
      }),
    }
  }

  const refreshed = geo.last_refreshed_at
    ? t('settingsMonitoring.geo.lastUpdated', {
        date: formatDate(geo.last_refreshed_at, 'dateTime'),
      })
    : t('settingsMonitoring.geo.neverUpdated')

  // Not refreshing by configuration, not by failure. Say so, with the fix —
  // otherwise "last checked today, never updated" reads as a broken job.
  if (geo.last_check_status === 'skipped_no_license_key') {
    return {
      headline: t('settingsMonitoring.geo.skippedHeadline'),
      detail: t('settingsMonitoring.geo.skippedDetail', {
        hours: geo.effective_refresh_interval_hours,
        refreshed,
      }),
    }
  }

  return {
    headline:
      geo.last_check_status === 'error'
        ? t('settingsMonitoring.geo.errorHeadline')
        : t('settingsMonitoring.geo.downloadedHeadline', { source }),
    detail: t('settingsMonitoring.geo.checkedDetail', {
      checkedAt: formatDate(geo.last_check_at, 'dateTime'),
      refreshed,
      hours: geo.effective_refresh_interval_hours,
      days: geo.effective_stale_lookup_days,
    }),
  }
}

function estimateStorageMbPerDay(
  scrapeIntervalSecs: number,
  monitoredServices: number
): number {
  const scrapesPerDay = Math.floor(
    (24 * 3600) / Math.max(scrapeIntervalSecs, 15)
  )
  const rowsPerDay = monitoredServices * METRICS_PER_SERVICE * scrapesPerDay
  const bytesPerDay = rowsPerDay * BYTES_PER_ROW
  return Math.round(bytesPerDay / (1024 * 1024))
}

interface AnalyticsRetentionFieldCardProps {
  field: AnalyticsRetentionField
  register: UseFormRegister<MonitoringFormData>
  error?: string
}

function AnalyticsRetentionFieldCard({
  field,
  register,
  error,
}: AnalyticsRetentionFieldCardProps) {
  const { t } = useI18n()
  const id = `analytics-retention-${field.name}`
  const fallback = ANALYTICS_RETENTION_DEFAULTS[field.name]
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{field.label}</Label>
        <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          {field.stores}
        </code>
      </div>
      <p className="min-h-10 text-xs leading-5 text-muted-foreground">
        {field.description}
      </p>
      <DurationInput
        id={id}
        unit="days"
        min={1}
        max={3650}
        placeholder={
          field.optional
            ? t('settingsMonitoring.analytics.keepPlaceholder')
            : undefined
        }
        {...register(`analytics_retention.${field.name}`, {
          setValueAs: emptyToNull,
          validate: (value) =>
            validateRetentionWindow(value, field.optional, t),
        })}
      />
      <p className="text-xs text-muted-foreground">
        {field.optional
          ? t('settingsMonitoring.analytics.optionalRangeHelp')
          : t('settingsMonitoring.analytics.requiredRangeHelp')}{' '}
        {fallback === null
          ? t('settingsMonitoring.analytics.defaultKeep')
          : t('settingsMonitoring.analytics.defaultDays', { days: fallback })}
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export function MonitoringSettingsPage() {
  const { t, tPlural, locale, formatDate } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()
  const updateSettings = useUpdateSettings()

  const form = useForm<MonitoringFormData>({
    defaultValues: {
      monitoring: DEFAULTS,
      observability_compression: COMPRESSION_DEFAULTS,
      observability_retention: RETENTION_DEFAULTS,
      analytics_retention: ANALYTICS_RETENTION_DEFAULTS,
      container_logs: CONTAINER_LOG_BUDGET_DEFAULTS,
      geo: GEO_DEFAULTS,
    },
  })
  const {
    register,
    handleSubmit,
    control,
    formState: { isDirty, isSubmitting, errors },
    reset,
    setValue,
  } = form

  // Re-translate active client-side validation errors on live locale switch
  // without clearing user edits or calling reset().
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])

  const removeLicenseKey = useUpdateSettings()
  const monitoring = useWatch({ control, name: 'monitoring' })
  const storeKind: MetricsStoreKind = monitoring?.store ?? DEFAULTS.store
  // The backend the runtime actually writes to, reconciled server-side with
  // the TEMPS_CLICKHOUSE_* env vars. Falls back to the configured store if the
  // server didn't report it (older binaries).
  const effectiveStore: MetricsStoreKind =
    settings?.effective_metrics_store ?? storeKind
  const storeMismatch =
    storeKind === 'click_house' && effectiveStore !== 'click_house'
  const effectiveObservabilityStore: MetricsStoreKind =
    settings?.effective_observability_store ?? 'timescale_db'

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsMonitoring.title') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsMonitoring.title'))

  useEffect(() => {
    if (settings?.monitoring) {
      reset({
        monitoring: settings.monitoring,
        observability_compression:
          settings.observability_compression ?? COMPRESSION_DEFAULTS,
        observability_retention:
          settings.observability_retention ?? RETENTION_DEFAULTS,
        analytics_retention:
          settings.analytics_retention ?? ANALYTICS_RETENTION_DEFAULTS,
        container_logs: {
          cache_mb:
            settings.container_logs?.cache_mb ??
            CONTAINER_LOG_BUDGET_DEFAULTS.cache_mb,
          head_buffer_mb:
            settings.container_logs?.head_buffer_mb ??
            CONTAINER_LOG_BUDGET_DEFAULTS.head_buffer_mb,
          ingest_lines_per_sec:
            settings.container_logs?.ingest_lines_per_sec ??
            CONTAINER_LOG_BUDGET_DEFAULTS.ingest_lines_per_sec,
          ingest_kib_per_sec:
            settings.container_logs?.ingest_kib_per_sec ??
            CONTAINER_LOG_BUDGET_DEFAULTS.ingest_kib_per_sec,
        },
        geo: {
          refresh_interval_hours: settings.geo?.refresh_interval_hours ?? null,
          stale_lookup_days: settings.geo?.stale_lookup_days ?? null,
          // Never seeded from the server — the key is write-only, and a blank
          // field is what preserves the stored one.
          maxmind_license_key: '',
        },
      })
    }
  }, [settings, reset])

  const onSubmit = async (data: MonitoringFormData) => {
    try {
      const licenseKey = data.geo.maxmind_license_key.trim()
      await updateSettings.mutateAsync({
        monitoring: data.monitoring,
        observability_compression: data.observability_compression,
        observability_retention: data.observability_retention,
        analytics_retention: data.analytics_retention,
        container_logs: {
          // Keep the Docker rotation fields this page does not edit.
          ...(settings?.container_logs ??
            ({} as PlatformSettings['container_logs'])),
          ...data.container_logs,
        },
        geo: {
          // Round-trip the server's read-only view so the metadata and the
          // masked key flag are not dropped from the merged body.
          ...(settings?.geo ?? ({} as PlatformSettings['geo'])),
          refresh_interval_hours: data.geo.refresh_interval_hours,
          stale_lookup_days: data.geo.stale_lookup_days,
          // Omit the key entirely when the field was left blank, so a save
          // from this page can never wipe a stored key.
          ...(licenseKey ? { maxmind_license_key: licenseKey } : {}),
        },
      })
      // Clear the key field, not the whole form: a submitted key is now
      // stored, and leaving it in the input would re-submit it on the next
      // save (and keep it in memory for as long as the page is open).
      reset({ ...data, geo: { ...data.geo, maxmind_license_key: '' } })
      toast.success(t('settingsMonitoring.savedToast'))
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

  const geo = settings?.geo
  const geoStatus = describeGeoStatus(geo, t, formatDate)
  const analyticsRetentionFields = getAnalyticsRetentionFields(t)

  const handleRemoveLicenseKey = async () => {
    try {
      await removeLicenseKey.mutateAsync({
        geo: {
          ...(geo ?? ({} as PlatformSettings['geo'])),
          clear_maxmind_license_key: true,
        },
      })
      setValue('geo.maxmind_license_key', '', { shouldDirty: false })
      toast.success(t('settingsMonitoring.geoKeyRemovedToast'))
    } catch {
      // useUpdateSettings already toasts this failure, with the server's reason.
    }
  }

  const monitoredServicesCount = settings?.monitored_services_count
  const estimatedMbPerDay =
    monitoredServicesCount == null
      ? null
      : estimateStorageMbPerDay(
          monitoring?.scrape_interval_secs ?? DEFAULTS.scrape_interval_secs,
          monitoredServicesCount
        )

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <PageHeader title={t('settingsMonitoring.title')} />
      {/* Overview — metrics collection is always on, controlled per-service */}
      <SettingsSection
        title={t('settingsMonitoring.collection.title')}
        icon={BarChart2}
        description={t('settingsMonitoring.collection.desc')}
      >
        <div className="space-y-3">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('settingsMonitoring.collection.backendTitle')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.collection.backendDescBeforeEm')}
                  <em>{t('settingsMonitoring.collection.backendDescEm')}</em>
                  {t('settingsMonitoring.collection.backendDescBetween')}
                  <code className="font-mono">TEMPS_CLICKHOUSE_*</code>
                  {t('settingsMonitoring.collection.backendDescAfter')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-background px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-inset ring-border">
                {t('settingsMonitoring.collection.activeBadge', {
                  store:
                    effectiveStore === 'click_house'
                      ? 'ClickHouse'
                      : 'TimescaleDB',
                })}
              </span>
              <Select
                value={storeKind}
                onValueChange={(v) =>
                  setValue('monitoring.store', v as MetricsStoreKind, {
                    shouldDirty: true,
                  })
                }
              >
                <SelectTrigger className="w-full sm:w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="timescale_db">TimescaleDB</SelectItem>
                  <SelectItem value="click_house">ClickHouse</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* The DB toggle says ClickHouse but the runtime fell back to
              TimescaleDB because the env vars aren't fully configured. Surface
              the divergence so the badge above isn't silently misleading. */}
          {storeMismatch && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('settingsMonitoring.collection.mismatchTitle')}
              </AlertTitle>
              <AlertDescription>
                {t('settingsMonitoring.collection.mismatchPart1')}
                <strong>ClickHouse</strong>
                {t('settingsMonitoring.collection.mismatchPart2')}
                <code className="font-mono">TEMPS_CLICKHOUSE_*</code>
                {t('settingsMonitoring.collection.mismatchPart3')}
                <strong>TimescaleDB</strong>
                {t('settingsMonitoring.collection.mismatchPart4')}
              </AlertDescription>
            </Alert>
          )}
        </div>
      </SettingsSection>

      {/* Immutable proxy logs and spans share one operational pattern: write
          once, then compress closed Timescale chunks. ClickHouse compresses
          parts automatically and therefore has no age-based policy. */}
      <SettingsSection
        title={t('settingsMonitoring.compression.title')}
        icon={Archive}
        description={t('settingsMonitoring.compression.desc')}
      >
        <div className="space-y-4">
          <span className="inline-flex rounded-md bg-background px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-inset ring-border">
            {effectiveObservabilityStore === 'click_house'
              ? t('settingsMonitoring.compression.badgeClickhouse')
              : t('settingsMonitoring.compression.badgeTimescale')}
          </span>
          {effectiveObservabilityStore === 'click_house' ? (
            <div className="rounded-lg border border-border bg-muted/30 px-4 py-4">
              <div className="flex items-start gap-3">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {t('settingsMonitoring.compression.autoTitle')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('settingsMonitoring.compression.autoDesc')}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="proxy-compression-delay">
                    {t('settingsMonitoring.compression.proxyLabel')}
                  </Label>
                  <DurationInput
                    id="proxy-compression-delay"
                    unit="hours"
                    min={1}
                    max={720}
                    {...register(
                      'observability_compression.proxy_logs_after_hours',
                      {
                        valueAsNumber: true,
                        required: t(
                          'settingsMonitoring.compression.errRequired'
                        ),
                        min: {
                          value: 1,
                          message: t(
                            'settingsMonitoring.compression.errMin1Hour'
                          ),
                        },
                        max: {
                          value: 720,
                          message: t(
                            'settingsMonitoring.compression.errMax720Hours'
                          ),
                        },
                      }
                    )}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.compression.proxyHelp')}
                  </p>
                  {errors.observability_compression?.proxy_logs_after_hours && (
                    <p className="text-xs text-destructive">
                      {
                        errors.observability_compression.proxy_logs_after_hours
                          .message
                      }
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="span-compression-delay">
                    {t('settingsMonitoring.compression.spansLabel')}
                  </Label>
                  <DurationInput
                    id="span-compression-delay"
                    unit="hours"
                    min={1}
                    max={2160}
                    {...register(
                      'observability_compression.otel_spans_after_hours',
                      {
                        valueAsNumber: true,
                        required: t(
                          'settingsMonitoring.compression.errRequired'
                        ),
                        min: {
                          value: 1,
                          message: t(
                            'settingsMonitoring.compression.errMin1Hour'
                          ),
                        },
                        max: {
                          value: 2160,
                          message: t(
                            'settingsMonitoring.compression.errMax2160Hours'
                          ),
                        },
                      }
                    )}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.compression.spansHelp')}
                  </p>
                  {errors.observability_compression?.otel_spans_after_hours && (
                    <p className="text-xs text-destructive">
                      {
                        errors.observability_compression.otel_spans_after_hours
                          .message
                      }
                    </p>
                  )}
                </div>
              </div>

              <p className="border-l-2 border-border pl-3 text-xs leading-5 text-muted-foreground">
                {t('settingsMonitoring.compression.footerNote')}
              </p>
            </div>
          )}
        </div>
      </SettingsSection>

      {/* Scrape interval */}
      <SettingsSection
        title={t('settingsMonitoring.scrape.title')}
        icon={Timer}
        description={t('settingsMonitoring.scrape.desc')}
      >
        <div className="w-full sm:w-48">
          <Label htmlFor="scrape-interval">
            {t('settingsMonitoring.scrape.intervalLabel')}
          </Label>
          <Select
            value={String(monitoring?.scrape_interval_secs ?? 30)}
            onValueChange={(v) =>
              setValue('monitoring.scrape_interval_secs', Number(v), {
                shouldDirty: true,
              })
            }
          >
            <SelectTrigger id="scrape-interval" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">
                {t('settingsMonitoring.scrape.opt15')}
              </SelectItem>
              <SelectItem value="30">
                {t('settingsMonitoring.scrape.opt30')}
              </SelectItem>
              <SelectItem value="60">
                {t('settingsMonitoring.scrape.opt60')}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {t('settingsMonitoring.scrape.help')}
          </p>
        </div>
      </SettingsSection>

      {/* Retention spans every observability signal, not only resource metrics. */}
      <SettingsSection
        title={t('settingsMonitoring.retention.title')}
        icon={HardDrive}
        description={t('settingsMonitoring.retention.desc')}
      >
        <div className="space-y-8">
          <span className="inline-flex rounded-md bg-background px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-inset ring-border">
            {t('settingsMonitoring.retention.allTelemetry')}
          </span>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {t('settingsMonitoring.retention.warningTitle')}
            </AlertTitle>
            <AlertDescription>
              {t('settingsMonitoring.retention.warningDesc')}
            </AlertDescription>
          </Alert>

          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold">
                {t('settingsMonitoring.retention.resourceTitle')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('settingsMonitoring.retention.resourceDesc')}
              </p>
            </div>
            {effectiveStore === 'click_house' ? (
              <div className="rounded-lg border bg-muted/30 px-4 py-3">
                <p className="text-sm font-medium">
                  {t('settingsMonitoring.retention.clickhouseTtlTitle')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('settingsMonitoring.retention.clickhouseTtlDesc')}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-3 rounded-lg border p-4">
                  <Label htmlFor="retention-raw">
                    {t('settingsMonitoring.retention.rawLabel')}
                  </Label>
                  <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                    {t('settingsMonitoring.retention.rawDesc')}
                  </p>
                  <DurationInput
                    id="retention-raw"
                    unit="days"
                    min={1}
                    max={30}
                    {...register('monitoring.retention_raw_days', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 1,
                        message: t('settingsMonitoring.retention.errMin1Day'),
                      },
                      max: {
                        value: 30,
                        message: t('settingsMonitoring.retention.errMax30Days'),
                      },
                    })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.retention.rawHelp')}
                  </p>
                  {errors.monitoring?.retention_raw_days && (
                    <p className="text-xs text-destructive">
                      {errors.monitoring.retention_raw_days.message}
                    </p>
                  )}
                </div>

                <div className="space-y-3 rounded-lg border p-4">
                  <Label htmlFor="retention-hourly">
                    {t('settingsMonitoring.retention.hourlyLabel')}
                  </Label>
                  <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                    {t('settingsMonitoring.retention.hourlyDesc')}
                  </p>
                  <DurationInput
                    id="retention-hourly"
                    unit="days"
                    min={7}
                    max={365}
                    {...register('monitoring.retention_hourly_days', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 7,
                        message: t('settingsMonitoring.retention.errMin7Days'),
                      },
                      max: {
                        value: 365,
                        message: t(
                          'settingsMonitoring.retention.errMax365Days'
                        ),
                      },
                    })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.retention.hourlyHelp')}
                  </p>
                  {errors.monitoring?.retention_hourly_days && (
                    <p className="text-xs text-destructive">
                      {errors.monitoring.retention_hourly_days.message}
                    </p>
                  )}
                </div>

                <div className="space-y-3 rounded-lg border p-4">
                  <Label htmlFor="retention-daily">
                    {t('settingsMonitoring.retention.dailyLabel')}
                  </Label>
                  <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                    {t('settingsMonitoring.retention.dailyDesc')}
                  </p>
                  <DurationInput
                    id="retention-daily"
                    unit="years"
                    min={1}
                    max={10}
                    {...register('monitoring.retention_daily_years', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 1,
                        message: t('settingsMonitoring.retention.errMin1Year'),
                      },
                      max: {
                        value: 10,
                        message: t(
                          'settingsMonitoring.retention.errMax10Years'
                        ),
                      },
                    })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.retention.dailyHelp')}
                  </p>
                  {errors.monitoring?.retention_daily_years && (
                    <p className="text-xs text-destructive">
                      {errors.monitoring.retention_daily_years.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            <Alert>
              <HardDrive className="h-4 w-4" />
              <AlertTitle>
                {effectiveStore === 'click_house'
                  ? t('settingsMonitoring.retention.estimateIngestTitle')
                  : t('settingsMonitoring.retention.estimateStorageTitle')}
              </AlertTitle>
              <AlertDescription>
                {estimatedMbPerDay == null ? (
                  t('settingsMonitoring.retention.estimateUnavailable')
                ) : (
                  <>
                    {t('settingsMonitoring.retention.estimatePrefix')}
                    <strong>
                      {t('settingsMonitoring.retention.estimateMbPerDay', {
                        mb: estimatedMbPerDay,
                      })}
                    </strong>
                    {tPlural(
                      monitoredServicesCount ?? 0,
                      'settingsMonitoring.retention.estimateBody.one',
                      'settingsMonitoring.retention.estimateBody.other',
                      {
                        metrics: METRICS_PER_SERVICE,
                        interval: monitoring?.scrape_interval_secs ?? 30,
                      }
                    )}
                    {effectiveStore === 'click_house'
                      ? t(
                          'settingsMonitoring.retention.estimateClickhouseSuffix'
                        )
                      : t(
                          'settingsMonitoring.retention.estimateTimescaleSuffix'
                        )}
                  </>
                )}
              </AlertDescription>
            </Alert>
          </section>

          <div className="border-t" />

          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold">
                {t('settingsMonitoring.logsTraces.title')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('settingsMonitoring.logsTraces.desc')}
              </p>
            </div>

            {effectiveObservabilityStore === 'click_house' && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>
                  {t('settingsMonitoring.logsTraces.chAlertTitle')}
                </AlertTitle>
                <AlertDescription>
                  {t('settingsMonitoring.logsTraces.chAlertDesc')}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <>
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="retention-proxy-logs">
                      {t('settingsMonitoring.logsTraces.proxyLabel')}
                    </Label>
                    <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      proxy_logs
                    </code>
                  </div>
                  <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.proxyDesc')}
                  </p>
                  <DurationInput
                    id="retention-proxy-logs"
                    unit="days"
                    min={1}
                    max={3650}
                    {...register('observability_retention.proxy_logs_days', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 1,
                        message: t('settingsMonitoring.retention.errMin1Day'),
                      },
                      max: {
                        value: 3650,
                        message: t(
                          'settingsMonitoring.retention.errMax3650Days'
                        ),
                      },
                    })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.proxyHelp')}
                  </p>
                  {errors.observability_retention?.proxy_logs_days && (
                    <p className="text-xs text-destructive">
                      {errors.observability_retention.proxy_logs_days.message}
                    </p>
                  )}
                </div>

                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="retention-otel-spans">
                      {t('settingsMonitoring.logsTraces.spansLabel')}
                    </Label>
                    <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      {effectiveObservabilityStore === 'click_house'
                        ? 'spans'
                        : 'otel_spans'}
                    </code>
                  </div>
                  <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.spansDesc')}
                  </p>
                  <DurationInput
                    id="retention-otel-spans"
                    unit="days"
                    min={1}
                    max={3650}
                    {...register('observability_retention.otel_spans_days', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 1,
                        message: t('settingsMonitoring.retention.errMin1Day'),
                      },
                      max: {
                        value: 3650,
                        message: t(
                          'settingsMonitoring.retention.errMax3650Days'
                        ),
                      },
                    })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.spansHelp')}
                  </p>
                  {errors.observability_retention?.otel_spans_days && (
                    <p className="text-xs text-destructive">
                      {errors.observability_retention.otel_spans_days.message}
                    </p>
                  )}
                </div>
              </>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="retention-otel-logs">
                    {t('settingsMonitoring.logsTraces.otelLogsLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    otel_log_events
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.otelLogsDesc')}
                </p>
                <DurationInput
                  id="retention-otel-logs"
                  unit="days"
                  min={1}
                  max={3650}
                  {...register('observability_retention.otel_logs_days', {
                    valueAsNumber: true,
                    required: true,
                    min: {
                      value: 1,
                      message: t('settingsMonitoring.retention.errMin1Day'),
                    },
                    max: {
                      value: 3650,
                      message: t('settingsMonitoring.retention.errMax3650Days'),
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.otelLogsHelp')}
                </p>
                {errors.observability_retention?.otel_logs_days && (
                  <p className="text-xs text-destructive">
                    {errors.observability_retention.otel_logs_days.message}
                  </p>
                )}
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="retention-container-logs">
                    {t('settingsMonitoring.logsTraces.containerLogsLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    log_chunks
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.containerLogsDesc')}
                </p>
                <DurationInput
                  id="retention-container-logs"
                  unit="days"
                  min={1}
                  max={3650}
                  {...register('observability_retention.container_logs_days', {
                    valueAsNumber: true,
                    required: true,
                    min: {
                      value: 1,
                      message: t('settingsMonitoring.retention.errMin1Day'),
                    },
                    max: {
                      value: 3650,
                      message: t('settingsMonitoring.retention.errMax3650Days'),
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.containerLogsHelp')}
                </p>
                {errors.observability_retention?.container_logs_days && (
                  <p className="text-xs text-destructive">
                    {errors.observability_retention.container_logs_days.message}
                  </p>
                )}
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="container-log-cache-mb">
                    {t('settingsMonitoring.logsTraces.cacheLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    logs/cache
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.cacheDesc')}
                </p>
                <DurationInput
                  id="container-log-cache-mb"
                  unit="MiB"
                  min={64}
                  max={1048576}
                  {...register('container_logs.cache_mb', {
                    valueAsNumber: true,
                    required: true,
                    min: {
                      value: 64,
                      message: t('settingsMonitoring.logsTraces.cacheErrMin'),
                    },
                    max: {
                      value: 1048576,
                      message: t('settingsMonitoring.logsTraces.cacheErrMax'),
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.cacheHelp')}
                </p>
                {errors.container_logs?.cache_mb && (
                  <p className="text-xs text-destructive">
                    {errors.container_logs.cache_mb.message}
                  </p>
                )}
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="container-log-head-mb">
                    {t('settingsMonitoring.logsTraces.headBufferLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.perContainerBadge')}
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.headBufferDesc')}
                </p>
                <DurationInput
                  id="container-log-head-mb"
                  unit="MiB"
                  min={1}
                  max={256}
                  {...register('container_logs.head_buffer_mb', {
                    valueAsNumber: true,
                    required: true,
                    min: {
                      value: 1,
                      message: t(
                        'settingsMonitoring.logsTraces.headBufferErrMin'
                      ),
                    },
                    max: {
                      value: 256,
                      message: t(
                        'settingsMonitoring.logsTraces.headBufferErrMax'
                      ),
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.headBufferHelp')}
                </p>
                {errors.container_logs?.head_buffer_mb && (
                  <p className="text-xs text-destructive">
                    {errors.container_logs.head_buffer_mb.message}
                  </p>
                )}
              </div>

              <div
                id="container-log-ingest-budget"
                className="space-y-3 rounded-lg border p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="container-log-ingest-lines">
                    {t('settingsMonitoring.logsTraces.ingestBudgetLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {t('settingsMonitoring.logsTraces.perContainerBadge')}
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.ingestBudgetDesc')}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <DurationInput
                    id="container-log-ingest-lines"
                    unit="lines/s"
                    min={0}
                    max={1000000}
                    {...register('container_logs.ingest_lines_per_sec', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 0,
                        message: t(
                          'settingsMonitoring.logsTraces.ingestErrMin0'
                        ),
                      },
                      max: {
                        value: 1000000,
                        message: t(
                          'settingsMonitoring.logsTraces.ingestErrMaxLines'
                        ),
                      },
                    })}
                  />
                  <DurationInput
                    id="container-log-ingest-kib"
                    unit="KiB/s"
                    min={0}
                    max={1048576}
                    aria-label={t(
                      'settingsMonitoring.logsTraces.ingestBudgetKibAria'
                    )}
                    {...register('container_logs.ingest_kib_per_sec', {
                      valueAsNumber: true,
                      required: true,
                      min: {
                        value: 0,
                        message: t(
                          'settingsMonitoring.logsTraces.ingestErrMin0'
                        ),
                      },
                      max: {
                        value: 1048576,
                        message: t(
                          'settingsMonitoring.logsTraces.ingestErrMaxKib'
                        ),
                      },
                    })}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.ingestBudgetHelp')}
                </p>
                {errors.container_logs?.ingest_lines_per_sec && (
                  <p className="text-xs text-destructive">
                    {errors.container_logs.ingest_lines_per_sec.message}
                  </p>
                )}
                {errors.container_logs?.ingest_kib_per_sec && (
                  <p className="text-xs text-destructive">
                    {errors.container_logs.ingest_kib_per_sec.message}
                  </p>
                )}
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="retention-otel-metrics">
                    {t('settingsMonitoring.logsTraces.otelMetricsLabel')}
                  </Label>
                  <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {effectiveObservabilityStore === 'click_house'
                      ? 'metrics'
                      : 'otel_metrics'}
                  </code>
                </div>
                <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.otelMetricsDesc')}
                </p>
                <DurationInput
                  id="retention-otel-metrics"
                  unit="days"
                  min={1}
                  max={3650}
                  {...register('observability_retention.otel_metrics_days', {
                    valueAsNumber: true,
                    required: true,
                    min: {
                      value: 1,
                      message: t('settingsMonitoring.retention.errMin1Day'),
                    },
                    max: {
                      value: 3650,
                      message: t('settingsMonitoring.retention.errMax3650Days'),
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('settingsMonitoring.logsTraces.otelMetricsHelp')}
                </p>
                {errors.observability_retention?.otel_metrics_days && (
                  <p className="text-xs text-destructive">
                    {errors.observability_retention.otel_metrics_days.message}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </SettingsSection>

      {/* Analytics rows carry IP addresses and visitor identifiers, so how
          long they live is a privacy decision the operator must be able to
          see and make, not a behaviour buried in a background job. */}
      <SettingsSection
        title={t('settingsMonitoring.analytics.title')}
        icon={BarChart2}
        description={t('settingsMonitoring.analytics.desc')}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {analyticsRetentionFields.map((field) => (
              <AnalyticsRetentionFieldCard
                key={field.name}
                field={field}
                register={register}
                error={errors.analytics_retention?.[field.name]?.message}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t('settingsMonitoring.analytics.footerNote')}
          </p>
        </div>
      </SettingsSection>

      {/* Geolocation feeds country/city onto proxy logs, analytics sessions
          and audit entries, so how fresh its database is decides how correct
          every one of those reads. */}
      <SettingsSection
        title={t('settingsMonitoring.geo.sectionTitle')}
        icon={Globe}
        description={t('settingsMonitoring.geo.sectionDesc')}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3">
            <p className="text-sm font-medium">{geoStatus.headline}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {geoStatus.detail}
            </p>
          </div>

          {geo?.last_check_status === 'error' && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('settingsMonitoring.geo.lastRefreshFailedTitle')}
              </AlertTitle>
              <AlertDescription>
                {geo.last_error ?? t('settingsMonitoring.geo.noReasonRecorded')}{' '}
                {t('settingsMonitoring.geo.previousDbStillUsed')}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-3 rounded-lg border p-4">
            <Label htmlFor="geo-license-key">
              {t('settingsMonitoring.geo.licenseKeyLabel')}
            </Label>
            <p className="text-xs leading-5 text-muted-foreground">
              {t('settingsMonitoring.geo.licenseKeyHelpPrefix')}
              <code className="font-mono">maxmind.com → My License Keys</code>
              {t('settingsMonitoring.geo.licenseKeyHelpSuffix')}
            </p>
            <Input
              id="geo-license-key"
              type="password"
              autoComplete="new-password"
              placeholder={
                geo?.maxmind_license_key_saved
                  ? t('settingsMonitoring.geo.licenseKeySavedPlaceholder')
                  : t('settingsMonitoring.geo.licenseKeyEmptyPlaceholder')
              }
              {...register('geo.maxmind_license_key')}
            />
            {geo?.maxmind_license_key_saved && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={removeLicenseKey.isPending}
                onClick={handleRemoveLicenseKey}
              >
                {removeLicenseKey.isPending
                  ? t('settingsMonitoring.geo.removingKey')
                  : t('settingsMonitoring.geo.removeKey')}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="geo-refresh-interval">
                {t('settingsMonitoring.geo.refreshIntervalLabel')}
              </Label>
              <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                {t('settingsMonitoring.geo.refreshIntervalDesc')}
              </p>
              <DurationInput
                id="geo-refresh-interval"
                unit="hours"
                min={1}
                max={8760}
                placeholder={String(
                  geo?.effective_refresh_interval_hours ?? 24
                )}
                {...register('geo.refresh_interval_hours', {
                  // `null` (a cleared field) is valid and means "default", so
                  // this cannot use the built-in min/max rules.
                  setValueAs: emptyToNull,
                  validate: (value) =>
                    value === null ||
                    (value >= 1 && value <= 8760) ||
                    t('settingsMonitoring.geo.refreshIntervalErr'),
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsMonitoring.geo.refreshIntervalHelp')}
              </p>
              {errors.geo?.refresh_interval_hours && (
                <p className="text-xs text-destructive">
                  {errors.geo.refresh_interval_hours.message}
                </p>
              )}
            </div>

            <div className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="geo-stale-lookup">
                {t('settingsMonitoring.geo.staleLookupLabel')}
              </Label>
              <p className="min-h-10 text-xs leading-5 text-muted-foreground">
                {t('settingsMonitoring.geo.staleLookupDesc')}
              </p>
              <DurationInput
                id="geo-stale-lookup"
                unit="days"
                min={1}
                max={3650}
                placeholder={String(geo?.effective_stale_lookup_days ?? 30)}
                {...register('geo.stale_lookup_days', {
                  setValueAs: emptyToNull,
                  validate: (value) =>
                    value === null ||
                    (value >= 1 && value <= 3650) ||
                    t('settingsMonitoring.geo.staleLookupErr'),
                })}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsMonitoring.geo.staleLookupHelp')}
              </p>
              {errors.geo?.stale_lookup_days && (
                <p className="text-xs text-destructive">
                  {errors.geo.stale_lookup_days.message}
                </p>
              )}
            </div>
          </div>
        </div>
      </SettingsSection>

      <SaveRow sticky dirty={isDirty} saving={isSubmitting} />
    </form>
  )
}
