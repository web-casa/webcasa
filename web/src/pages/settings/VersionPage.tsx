// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { PageHeader, SettingsSurface } from '@webcasa/ds'
import { HighlightedCode } from '@/components/ui/code-block'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { UpdateNowDialog } from '@/components/alerts/UpdateNowDialog'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  useCheckForUpdate,
  useSelfUpdateCapability,
} from '@/hooks/useSelfUpdate'
import { useSettings, useUpdateSettings } from '@/hooks/useSettings'
import { useUpdateStatus } from '@/hooks/useUpdateStatus'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

/** Channels the server knows how to track, worst-to-best stability last. */
const CHANNELS = [
  {
    value: 'stable',
    labelKey: 'settingsVersion.channel.stableLabel',
    hintKey: 'settingsVersion.channel.stableHint',
    nameKey: 'settingsVersion.channel.name.stable',
  },
  {
    value: 'beta',
    labelKey: 'settingsVersion.channel.betaLabel',
    hintKey: 'settingsVersion.channel.betaHint',
    nameKey: 'settingsVersion.channel.name.beta',
  },
  {
    value: 'nightly',
    labelKey: 'settingsVersion.channel.nightlyLabel',
    hintKey: 'settingsVersion.channel.nightlyHint',
    nameKey: 'settingsVersion.channel.name.nightly',
  },
] as const

/** Sentinel for "no explicit channel — follow the running version's tag". */
const INHERIT = '__inherit__'

/**
 * Version and updates page.
 *
 * One place to answer "what am I running, is there something newer, and can I
 * install it from here" — which previously required reading a banner, the
 * release page and the host's service manager.
 */
export function VersionPage() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const {
    data: capability,
    isPending,
    isError: capabilityFailed,
    error: capabilityError,
    refetch: refetchCapability,
    isFetching: capabilityFetching,
  } = useSelfUpdateCapability()
  const { data: status } = useUpdateStatus()
  const checkForUpdate = useCheckForUpdate()
  const [updateOpen, setUpdateOpen] = useState(false)

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsVersion.title') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsVersion.title'))

  const selfUpdate = settings?.self_update
  const enabled = selfUpdate?.enabled ?? true
  // A launch flag beats the database, so the toggle is inert (and says so)
  // rather than pretending to control something it doesn't.
  const overriddenByFlag = capability?.blocker === 'disabled_by_flag'

  const saveSelfUpdate = async (
    patch: { enabled?: boolean; channel?: string | null },
    message: string
  ) => {
    try {
      await updateSettings.mutateAsync({
        self_update: {
          enabled: patch.enabled ?? enabled,
          channel:
            patch.channel !== undefined
              ? patch.channel
              : (selfUpdate?.channel ?? null),
        },
      })
      toast.success(message)
    } catch {
      // useUpdateSettings surfaces the failure toast.
    }
  }

  const latest = checkForUpdate.data
  const canApply = Boolean(capability?.can_apply && capability?.allowed)

  // Without the capability the page knows neither the installed version, the
  // supervisor nor the restart mode. Say that, rather than printing
  // "unknown" and a restart sentence nothing supports.
  if (capabilityFailed && capability === undefined) {
    return (
      <SettingsSurface>
        <div className="space-y-6">
          <PageHeader
            title={t('settingsVersion.title')}
            description={t('settingsVersion.description')}
          />
          <Card>
            <CardContent>
              <ReadFailure
                resource={t('settingsVersion.resource')}
                error={capabilityError}
                onRetry={() => void refetchCapability()}
                retrying={capabilityFetching}
              />
            </CardContent>
          </Card>
        </div>
      </SettingsSurface>
    )
  }

  return (
    <SettingsSurface>
      <div className="space-y-6">
        <PageHeader
          title={t('settingsVersion.title')}
          description={t('settingsVersion.description')}
        />
        <Card>
          <CardContent className="space-y-4">
            {isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-72" />
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg">
                        {capability?.current_version ??
                          t('settingsVersion.unknownVersion')}
                      </span>
                      <Badge variant="secondary">{capability?.channel}</Badge>
                      {!capability?.channel_is_pinned && (
                        <span className="text-xs text-muted-foreground">
                          {t('settingsVersion.fromInstalledVersion')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {t('settingsVersion.managedByPrefix')}
                      <span className="font-mono">
                        {capability?.supervisor}
                      </span>{' '}
                      ·{' '}
                      {capability?.restart_mode === 'manual'
                        ? t('settingsVersion.restartManual')
                        : t('settingsVersion.restartAuto')}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => checkForUpdate.mutate({ body: undefined })}
                    disabled={checkForUpdate.isPending}
                    className="shrink-0"
                  >
                    {checkForUpdate.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="mr-2 h-4 w-4" />
                    )}
                    {t('settingsVersion.checkForUpdates')}
                  </Button>
                </div>

                {capability?.binary_path && (
                  <p className="text-xs text-muted-foreground">
                    {t('settingsVersion.binaryPrefix')}
                    <span className="font-mono">{capability.binary_path}</span>
                  </p>
                )}

                <UpdateAvailability
                  latestVersion={
                    latest?.latest_version ?? status?.latest_version ?? null
                  }
                  updateAvailable={Boolean(
                    latest?.update_available ?? status?.update_available
                  )}
                  currentVersion={capability?.current_version ?? null}
                  releaseUrl={
                    latest?.release_url ?? status?.release_url ?? null
                  }
                  checked={Boolean(latest)}
                  error={problemDetail(checkForUpdate.error, t)}
                  canApply={canApply}
                  onUpdate={() => setUpdateOpen(true)}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settingsVersion.channel.title')}</CardTitle>
            <CardDescription>
              {t('settingsVersion.channel.desc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select
              value={selfUpdate?.channel ?? INHERIT}
              onValueChange={(value) => {
                const matched = CHANNELS.find((c) => c.value === value)
                const channelDisplay = matched ? t(matched.nameKey) : value
                return saveSelfUpdate(
                  { channel: value === INHERIT ? null : value },
                  value === INHERIT
                    ? t('settingsVersion.channel.followToast')
                    : t('settingsVersion.channel.trackingToast', {
                        channel: channelDisplay,
                      })
                )
              }}
            >
              <SelectTrigger className="w-full sm:w-[320px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={INHERIT}>
                  {t('settingsVersion.channel.inheritOption', {
                    channel:
                      capability?.channel ??
                      t('settingsVersion.channel.autoFallback'),
                  })}
                </SelectItem>
                {CHANNELS.map((channel) => (
                  <SelectItem key={channel.value} value={channel.value}>
                    {t('settingsVersion.channel.optionFormat', {
                      label: t(channel.labelKey),
                      hint: t(channel.hintKey),
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Switching to a more stable channel usually means the newest
              release there is OLDER than what is running, which looks like a
              bug unless we say so first. */}
            <p className="flex gap-2 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t('settingsVersion.channel.downgradeNote')}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settingsVersion.console.title')}</CardTitle>
            <CardDescription>
              {t('settingsVersion.console.desc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="self-update-enabled">
                  {t('settingsVersion.console.enableLabel')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settingsVersion.console.requiresPrefix')}
                  <span className="font-mono">platform:update</span>
                  {t('settingsVersion.console.requiresSuffix')}
                </p>
              </div>
              <Switch
                id="self-update-enabled"
                checked={enabled && !overriddenByFlag}
                disabled={overriddenByFlag || updateSettings.isPending}
                onCheckedChange={(next) =>
                  saveSelfUpdate(
                    { enabled: next },
                    next
                      ? t('settingsVersion.console.toastEnabled')
                      : t('settingsVersion.console.toastDisabled')
                  )
                }
              />
            </div>

            {overriddenByFlag && (
              <p className="flex gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t('settingsVersion.console.flagOverridePrefix')}
                  <span className="font-mono">--disable-self-update</span>
                  {t('settingsVersion.console.flagOverrideOr')}
                  <span className="font-mono">WEBCASA_DISABLE_SELF_UPDATE</span>
                  {t('settingsVersion.console.flagOverrideSuffix')}
                </span>
              </p>
            )}

            {capability && !capability.can_apply && !overriddenByFlag && (
              <div className="space-y-2 rounded border bg-muted/40 p-2 text-sm">
                <p className="flex gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>{capability.reason}</span>
                </p>
                <ManualCommand command={capability.manual_command} />
              </div>
            )}

            {capability?.caveat && (
              <p className="flex gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{capability.caveat}</span>
              </p>
            )}
          </CardContent>
        </Card>

        {capability?.last_attempt && (
          <LastAttemptCard attempt={capability.last_attempt} />
        )}

        <UpdateNowDialog
          open={updateOpen}
          onOpenChange={setUpdateOpen}
          currentVersion={capability?.current_version}
          latestVersion={latest?.latest_version ?? status?.latest_version}
        />
      </div>
    </SettingsSurface>
  )
}

/**
 * Pull the human-readable reason out of a failed request.
 *
 * The API returns RFC 7807 Problem Details, and `String(err)` on that object
 * renders "[object Object]" — i.e. the user is told something failed but never
 * why, which is exactly the state this page exists to avoid.
 */
function problemDetail(error: unknown, t: TranslateFn): string | null {
  if (!error) return null
  const problem = error as { detail?: string; title?: string; message?: string }
  return (
    problem.detail ??
    problem.title ??
    problem.message ??
    t('settingsVersion.checkFailedFallback')
  )
}

function ManualCommand({ command }: { command: string }) {
  return (
    <div className="flex items-center gap-2">
      <Terminal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <HighlightedCode
        className="min-w-0 flex-1 truncate font-mono text-xs"
        code={command}
        language="bash"
      />
      <CopyButton value={command} minimal />
    </div>
  )
}

function UpdateAvailability({
  latestVersion,
  updateAvailable,
  currentVersion,
  releaseUrl,
  checked,
  error,
  canApply,
  onUpdate,
}: {
  latestVersion: string | null
  updateAvailable: boolean
  currentVersion: string | null
  releaseUrl: string | null
  checked: boolean
  error: string | null
  canApply: boolean
  onUpdate: () => void
}) {
  const { t } = useI18n()
  if (error) {
    return (
      <p className="flex gap-2 rounded border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
        <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{error}</span>
      </p>
    )
  }

  if (updateAvailable && latestVersion) {
    return (
      <div className="flex flex-col gap-3 rounded border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900/50 dark:bg-blue-950/20 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex gap-2 text-sm text-blue-900 dark:text-blue-200">
          <ArrowUpCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong className="font-mono">{latestVersion}</strong>
            {t('settingsVersion.availability.isAvailable')}
            {currentVersion && (
              <>
                {t('settingsVersion.availability.youHavePrefix')}
                <span className="font-mono">{currentVersion}</span>
                {t('settingsVersion.availability.youHaveSuffix')}
              </>
            )}
            {releaseUrl && (
              <>
                {' · '}
                <a
                  href={releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {t('settingsVersion.availability.releaseNotes')}
                </a>
              </>
            )}
          </span>
        </p>
        {canApply && (
          <Button onClick={onUpdate} className="shrink-0">
            {t('settingsVersion.availability.updateNow')}
          </Button>
        )}
      </div>
    )
  }

  // Distinguish "we asked and there is nothing" from "we haven't asked yet",
  // so a stale page never reads as a fresh all-clear.
  return (
    <p className="flex gap-2 text-sm text-muted-foreground">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {checked
          ? latestVersion
            ? t('settingsVersion.availability.upToDateWithLatest', {
                version: latestVersion,
              })
            : t('settingsVersion.availability.upToDate')
          : t('settingsVersion.availability.notCheckedYet')}
      </span>
    </p>
  )
}

function LastAttemptCard({
  attempt,
}: {
  attempt: NonNullable<
    ReturnType<typeof useSelfUpdateCapability>['data']
  >['last_attempt']
}) {
  const { t, formatDate } = useI18n()
  if (!attempt) return null

  const tone =
    attempt.status === 'succeeded'
      ? 'text-green-700 dark:text-green-400'
      : attempt.status === 'failed'
        ? 'text-destructive'
        : 'text-amber-700 dark:text-amber-400'

  const label =
    attempt.status === 'succeeded'
      ? t('settingsVersion.lastAttempt.succeeded')
      : attempt.status === 'failed'
        ? t('settingsVersion.lastAttempt.failed')
        : attempt.status === 'installed_pending_restart'
          ? t('settingsVersion.lastAttempt.pendingRestart')
          : t('settingsVersion.lastAttempt.inProgress')

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settingsVersion.lastAttempt.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className={tone}>{label}</p>
        <p className="text-muted-foreground">
          <span className="font-mono">{attempt.from_version}</span>
          {attempt.to_version && (
            <>
              {' → '}
              <span className="font-mono">{attempt.to_version}</span>
            </>
          )}
          {' · '}
          {formatDate(attempt.started_at, 'dateTime')}
        </p>
        {attempt.error && <p className="text-destructive">{attempt.error}</p>}
        {attempt.previous_binary_path && (
          <p className="text-xs text-muted-foreground">
            {t('settingsVersion.lastAttempt.previousBinaryPrefix')}
            <span className="font-mono">{attempt.previous_binary_path}</span>
          </p>
        )}
      </CardContent>
    </Card>
  )
}
