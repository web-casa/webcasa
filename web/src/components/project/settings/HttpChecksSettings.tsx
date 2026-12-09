// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { CredentialProviderMark } from '@temps-sdk/ds'

import { CredentialProviderCatalog } from './CredentialProviderCatalog'
import { CheckLoading } from './CheckLoading'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { CalendarClock, Globe } from 'lucide-react'
import {
  createHttpCheck,
  deleteHttpCheck,
  detectEnvCredential,
  detectSecretCredential,
  getHttpChecksCapabilities,
  listHttpCheckPresets,
  runHttpCheck,
  setHttpCheckEnabled,
  type HttpCheckSpec,
  type HttpCheckView,
  type ResponseField,
} from '@/api/client'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EnvironmentVariableChecks } from './EnvironmentVariableChecks'
import { toast } from 'sonner'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  DEFAULT_WARNING_DAYS,
  HttpCheckValidationError,
  checkIndicators,
  checksFor,
  credentialSource,
  describeArtifact,
  formatLocalFormats,
  httpChecksKey,
  localizeCredentialProviderDescription,
  markProvider,
  parseWarningDays,
  useHttpChecks,
  type CredentialSubject,
  type HttpCheckValidationCode,
} from './http-checks'

function validationErrorMessage(
  code: HttpCheckValidationCode,
  t: TranslateFn
): string {
  switch (code) {
    case 'invalid_warning_days':
      return t('projectChecks.validation.warningDays')
    case 'invalid_metric_thresholds':
      return t('projectChecks.validation.metricThresholds')
  }
}

function responseField(value: string): ResponseField {
  return value.startsWith('header:')
    ? { kind: 'header', value: value.slice(7) }
    : { kind: 'json_pointer', value }
}

const checkKinds = [
  {
    id: 'http',
    icon: Globe,
    titleKey: 'projectChecks.kind.httpTitle',
    descriptionKey: 'projectChecks.kind.httpDescription',
  },
  {
    id: 'local',
    icon: CalendarClock,
    titleKey: 'projectChecks.kind.localTitle',
    descriptionKey: 'projectChecks.kind.localDescription',
  },
] as const

export function HttpChecksSettings({
  projectId,
  subject,
}: {
  projectId: number
  subject: CredentialSubject
}) {
  const { locale, t, formatDate } = useI18n()
  const queryClient = useQueryClient()
  const checks = useHttpChecks(projectId)
  const presets = useQuery({
    queryKey: ['http-check-presets', projectId],
    queryFn: async () =>
      (
        await listHttpCheckPresets({
          path: { project_id: projectId },
          throwOnError: true,
        })
      ).data,
  })
  const capabilities = useQuery({
    queryKey: ['http-check-capabilities', projectId],
    queryFn: async () =>
      (
        await getHttpChecksCapabilities({
          path: { project_id: projectId },
          throwOnError: true,
        })
      ).data,
  })
  const [kind, setKind] = useState<'http' | 'local'>('http')
  const [warningDays, setWarningDays] = useState(
    DEFAULT_WARNING_DAYS.join(', ')
  )
  const [presetId, setPresetId] = useState('custom')
  // Keep untouched generated names derived from the active locale so switching
  // languages refreshes them live, while preserving any explicitly edited name.
  const [customName, setCustomName] = useState<string | null>(null)
  const selectedPreset = presets.data?.find((p) => p.id === presetId)
  const defaultName =
    kind === 'local'
      ? t('projectChecks.defaultName.local', { key: subject.key })
      : selectedPreset
        ? t('projectChecks.defaultName.preset', { name: selectedPreset.name })
        : t('projectChecks.defaultName.http', { key: subject.key })
  const effectiveName = customName ?? defaultName
  const [url, setUrl] = useState('')
  const [header, setHeader] = useState('Authorization')
  const [prefix, setPrefix] = useState('Bearer ')
  const [expiry, setExpiry] = useState('')
  const [metric, setMetric] = useState('')
  const [warning, setWarning] = useState('20')
  const [critical, setCritical] = useState('5')
  const [comparison, setComparison] = useState<'below' | 'above'>('below')
  const [interval, setInterval] = useState('86400')
  const [deleteTarget, setDeleteTarget] = useState<HttpCheckView | null>(null)
  const [validationError, setValidationError] =
    useState<HttpCheckValidationCode | null>(null)
  const chooseKind = (next: 'http' | 'local') => {
    setKind(next)
    setValidationError(null)
    setCustomName(null)
  }
  const detection = useMutation({
    mutationFn: async () =>
      subject.kind === 'secret'
        ? (
            await detectSecretCredential({
              path: { project_id: projectId, secret_id: subject.id },
              throwOnError: true,
            })
          ).data
        : (
            await detectEnvCredential({
              path: { project_id: projectId, env_var_id: subject.id },
              throwOnError: true,
            })
          ).data,
    onError: () => toast.error(t('projectChecks.toast.detectFailed')),
  })
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: httpChecksKey(projectId) })
  const save = useMutation({
    onMutate: () => {
      setValidationError(null)
    },
    mutationFn: async () => {
      if (kind === 'local') {
        const warning_days = parseWarningDays(warningDays)
        if (!warning_days) {
          throw new HttpCheckValidationError('invalid_warning_days')
        }
        return (
          await createHttpCheck({
            path: { project_id: projectId },
            body: {
              name: effectiveName.trim(),
              ...credentialSource(subject),
              kind: 'local',
              spec: null,
              local: { warning_days },
              interval_seconds: Number(interval),
              enabled: true,
            },
            throwOnError: true,
          })
        ).data
      }
      const selected = presets.data?.find((preset) => preset.id === presetId)
      const numeric_rules: HttpCheckSpec['numeric_rules'] = []
      if (metric.trim()) {
        if (
          !metric.startsWith('/') ||
          !warning.trim() ||
          !Number.isFinite(Number(warning)) ||
          (critical.trim() && !Number.isFinite(Number(critical)))
        ) {
          throw new HttpCheckValidationError('invalid_metric_thresholds')
        }
        numeric_rules.push({
          name: comparison === 'below' ? 'Balance' : 'Spending',
          field: responseField(metric.trim()),
          comparison,
          warning: Number(warning),
          critical: critical.trim() ? Number(critical) : null,
        })
      }
      const spec: HttpCheckSpec = {
        url: url.trim(),
        method: 'get',
        headers: selected?.spec.headers ?? {},
        credential_header: header.trim() || null,
        credential_prefix: prefix,
        accepted_statuses: [200],
        expiration: expiry.trim()
          ? { field: responseField(expiry.trim()), warning_days: [30, 7, 1] }
          : null,
        numeric_rules,
      }
      return (
        await createHttpCheck({
          path: { project_id: projectId },
          body: {
            name: effectiveName.trim(),
            ...credentialSource(subject),
            kind: 'http',
            spec,
            local: null,
            interval_seconds: Number(interval),
            enabled: true,
          },
          throwOnError: true,
        })
      ).data
    },
    onSuccess: () => {
      setValidationError(null)
      void invalidate()
      toast.success(
        kind === 'local'
          ? t('projectChecks.toast.localAdded')
          : t('projectChecks.toast.httpAdded')
      )
    },
    onError: (error) => {
      if (error instanceof HttpCheckValidationError) {
        setValidationError(error.code)
        toast.error(validationErrorMessage(error.code, t))
      } else {
        setValidationError(null)
        toast.error(t('projectChecks.toast.saveFailed'))
      }
    },
  })
  const action = useMutation({
    mutationFn: async ({
      check,
      operation,
    }: {
      check: HttpCheckView
      operation: 'run' | 'pause' | 'delete'
    }) => {
      const path = { project_id: projectId, check_id: check.id }
      if (operation === 'run') await runHttpCheck({ path, throwOnError: true })
      else if (operation === 'delete')
        await deleteHttpCheck({ path, throwOnError: true })
      else
        await setHttpCheckEnabled({
          path,
          body: { enabled: !check.enabled },
          throwOnError: true,
        })
    },
    onSuccess: () => {
      setDeleteTarget(null)
      void invalidate()
    },
    onError: () => toast.error(t('projectChecks.toast.updateFailed')),
  })
  const scopedChecks = checksFor(checks.data ?? [], subject)
  const localFormatsText = formatLocalFormats(t)
  return (
    <section
      aria-label={t('projectChecks.sectionAria')}
      className="w-full min-w-0 space-y-6"
    >
      <header className="space-y-2">
        <h2 className="text-2xl font-semibold break-all">
          {t('projectChecks.title', { key: subject.key })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('projectChecks.description')}
        </p>
      </header>
      {(checks.isPending || presets.isPending || capabilities.isPending) && (
        <CheckLoading label={t('projectChecks.loadingConfig')} />
      )}
      {capabilities.data && !capabilities.data.alerts_configured && (
        <p className="text-sm text-muted-foreground">
          {t('projectChecks.alertsNotConfiguredPrefix')}{' '}
          <Link className="underline" to={capabilities.data.alerts_setup_path}>
            {t('projectChecks.alertsNotConfiguredLink')}
          </Link>
          {t('projectChecks.alertsNotConfiguredSuffix')}
        </p>
      )}
      {checks.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('projectChecks.loadChecksFailed')}{' '}
          <Button variant="link" onClick={() => void checks.refetch()}>
            {t('common.retry')}
          </Button>
        </p>
      )}
      {scopedChecks.length > 0 && (
        <div className="divide-y">
          {scopedChecks.map((check) => (
            <div
              key={check.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-medium text-sm break-all">
                  <CredentialProviderMark provider={markProvider(check)} />
                  {check.name}
                </p>
                <EnvironmentVariableChecks
                  checks={checkIndicators([check], t, formatDate)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={action.isPending}
                  // confirm-delete-guard: ignore -- running a check is not destructive
                  onClick={() => action.mutate({ check, operation: 'run' })}
                >
                  {t('projectChecks.action.checkNow')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={action.isPending}
                  // confirm-delete-guard: ignore -- pausing a check is not destructive
                  onClick={() => action.mutate({ check, operation: 'pause' })}
                >
                  {check.enabled
                    ? t('projectChecks.action.pause')
                    : t('projectChecks.action.resume')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={action.isPending}
                  onClick={() => setDeleteTarget(check)}
                >
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        resourceType={t('projectChecks.delete.resourceType')}
        resourceName={deleteTarget?.name ?? ''}
        consequences={t('projectChecks.delete.consequences', {
          key: subject.key,
        })}
        isPending={action.isPending}
        onConfirm={() => {
          if (deleteTarget)
            action.mutate({ check: deleteTarget, operation: 'delete' })
        }}
      />
      {presets.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('projectChecks.loadPresetsFailed')}{' '}
          <Button variant="link" onClick={() => void presets.refetch()}>
            {t('projectChecks.retryProviders')}
          </Button>
        </p>
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          {t('projectChecks.checkTypeLegend')}
        </legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {checkKinds.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={kind === option.id}
              onClick={() => chooseKind(option.id)}
              className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                kind === option.id
                  ? 'border-primary bg-primary/5'
                  : 'hover:bg-muted/50'
              }`}
            >
              <option.icon
                className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-medium">
                  {t(option.titleKey)}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {t(option.descriptionKey)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      {kind === 'http' && presets.data && (
        <CredentialProviderCatalog
          providers={presets.data ?? []}
          selectedId={presetId}
          onSelect={(id) => {
            setPresetId(id)
            const preset = presets.data?.find((p) => p.id === id)
            setUrl(preset?.spec.url ?? '')
            setHeader(preset?.spec.credential_header ?? 'Authorization')
            setPrefix(preset?.spec.credential_prefix ?? 'Bearer ')
            setCustomName(null)
            const field = preset?.spec.expiration?.field
            setExpiry(
              field
                ? field.kind === 'header'
                  ? `header:${field.value}`
                  : field.value
                : ''
            )
            setMetric('')
          }}
        />
      )}

      <form
        className="space-y-4 border-t pt-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">{t('projectChecks.addCheckHeading')}</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => detection.mutate()}
            disabled={detection.isPending}
          >
            {detection.isPending
              ? t('projectChecks.detecting')
              : t('projectChecks.detectProvider')}
          </Button>
        </div>
        {detection.data && (
          <div className="space-y-2 text-sm text-muted-foreground">
            {detection.data.local_artifacts.length ? (
              <>
                <p>
                  {t('projectChecks.detect.localArtifactsIntro')}{' '}
                  {kind !== 'local' && (
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => chooseKind('local')}
                    >
                      {t('projectChecks.detect.useLocal')}
                    </Button>
                  )}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {detection.data.local_artifacts.map((artifact) => (
                    <li key={`${artifact.label}-${artifact.expires_at}`}>
                      {describeArtifact(artifact, t)}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p>
              {detection.data.candidates.length
                ? t('projectChecks.detect.suggestedMatches', {
                    candidates: detection.data.candidates
                      .map((candidate) => candidate.id)
                      .join(', '),
                  })
                : detection.data.local_artifacts.length
                  ? t('projectChecks.detect.noApiMatch')
                  : t('projectChecks.detect.noMatch', {
                      formats: localFormatsText,
                    })}{' '}
              {t('projectChecks.detect.localNote')}
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="http-check-template">
              {kind === 'local'
                ? t('projectChecks.field.type')
                : t('projectChecks.field.template')}
            </Label>
            <p
              id="http-check-template"
              className="flex min-h-9 items-center gap-2 text-sm"
            >
              {kind === 'local' ? (
                t('projectChecks.kind.localTitle')
              ) : (
                <>
                  <CredentialProviderMark provider={presetId} />
                  {presets.data?.find((preset) => preset.id === presetId)
                    ?.name ?? t('projectChecks.customTemplateLabel')}
                </>
              )}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="http-check-name">
              {t('projectChecks.field.name')}
            </Label>
            <Input
              id="http-check-name"
              name="name"
              required
              maxLength={120}
              value={effectiveName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>
        </div>
        {kind === 'local' ? (
          <LocalExpiryFields
            subject={subject}
            warningDays={warningDays}
            onWarningDaysChange={setWarningDays}
          />
        ) : (
          <HttpFields>
            {selectedPreset && (
              <p className="text-sm text-muted-foreground">
                {localizeCredentialProviderDescription(
                  selectedPreset.id,
                  selectedPreset.description,
                  locale,
                  t
                )}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="http-check-url">
                {t('projectChecks.field.endpoint')}
              </Label>
              <Input
                id="http-check-url"
                name="url"
                type="url"
                required
                placeholder="https://api.example.com/account"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                {t('projectChecks.field.endpointHelp')}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="http-check-header">
                  {t('projectChecks.field.credentialHeader')}
                </Label>
                <Input
                  id="http-check-header"
                  name="header"
                  placeholder="Authorization"
                  value={header}
                  onChange={(e) => setHeader(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="http-check-prefix">
                  {t('projectChecks.field.headerPrefix')}
                </Label>
                <Input
                  id="http-check-prefix"
                  name="prefix"
                  placeholder={t('projectChecks.field.headerPrefixPlaceholder')}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {t('projectChecks.field.storedValueNote', { key: subject.key })}
            </p>
            <div className="space-y-2">
              <Label htmlFor="http-check-expiry">
                {t('projectChecks.field.expirationField')}
              </Label>
              <Input
                id="http-check-expiry"
                name="expiry"
                placeholder={t('projectChecks.field.expirationPlaceholder')}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                {t('projectChecks.field.expirationHelp')}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="http-check-metric">
                {t('projectChecks.field.metricField')}
              </Label>
              <Input
                id="http-check-metric"
                name="metric"
                placeholder="/balance"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
              />
            </div>
            {metric && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="http-check-comparison">
                    {t('projectChecks.field.alertWhen')}
                  </Label>
                  <Select
                    value={comparison}
                    onValueChange={(value) =>
                      setComparison(value as 'above' | 'below')
                    }
                  >
                    <SelectTrigger id="http-check-comparison">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="below">
                        {t('projectChecks.comparison.below')}
                      </SelectItem>
                      <SelectItem value="above">
                        {t('projectChecks.comparison.above')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="http-check-warning">
                    {t('projectChecks.field.warning')}
                  </Label>
                  <Input
                    id="http-check-warning"
                    name="warning"
                    type="number"
                    step="any"
                    required
                    value={warning}
                    onChange={(e) => setWarning(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="http-check-critical">
                    {t('projectChecks.field.critical')}
                  </Label>
                  <Input
                    id="http-check-critical"
                    name="critical"
                    type="number"
                    step="any"
                    value={critical}
                    onChange={(e) => setCritical(e.target.value)}
                  />
                </div>
              </div>
            )}
          </HttpFields>
        )}
        {validationError && (
          <p role="alert" className="text-sm text-destructive">
            {validationErrorMessage(validationError, t)}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Label htmlFor="http-check-interval">
              {t('projectChecks.field.schedule')}
            </Label>
            <Select value={interval} onValueChange={setInterval}>
              <SelectTrigger
                id="http-check-interval"
                className="w-full sm:w-48"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="86400">
                  {t('projectChecks.schedule.daily')}
                </SelectItem>
                <SelectItem value="21600">
                  {t('projectChecks.schedule.every6Hours')}
                </SelectItem>
                <SelectItem value="3600">
                  {t('projectChecks.schedule.hourly')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending
              ? t('projectChecks.saving')
              : t('projectChecks.saveCheck')}
          </Button>
        </div>
      </form>
    </section>
  )
}

/** Groups the HTTP-only fields so the certificate form can replace them. */
function HttpFields({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>
}

function LocalExpiryFields({
  subject,
  warningDays,
  onWarningDaysChange,
}: {
  subject: CredentialSubject
  warningDays: string
  onWarningDaysChange: (value: string) => void
}) {
  const { t } = useI18n()
  const valid = parseWarningDays(warningDays) !== null
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="expiry-warning-days">
          {t('projectChecks.local.warningDaysLabel')}
        </Label>
        <Input
          id="expiry-warning-days"
          name="warning_days"
          inputMode="numeric"
          required
          aria-invalid={!valid}
          aria-describedby="expiry-warning-days-help"
          className="w-full sm:w-48"
          value={warningDays}
          onChange={(e) => onWarningDaysChange(e.target.value)}
        />
        <p
          id="expiry-warning-days-help"
          className={`text-sm ${valid ? 'text-muted-foreground' : 'text-destructive'}`}
        >
          {t('projectChecks.local.warningDaysHelp')}
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('projectChecks.local.explanation', {
          key: subject.key,
          formats: formatLocalFormats(t),
        })}
      </p>
    </div>
  )
}
