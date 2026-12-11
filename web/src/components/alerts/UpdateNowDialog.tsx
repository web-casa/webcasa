// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { HighlightedCode } from '@/components/ui/code-block'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import {
  useInvalidateUpdateStatus,
  useSelfUpdateCapability,
  useStartSelfUpdate,
} from '@/hooks/useSelfUpdate'
import type {
  SelfUpdateAttempt,
  SelfUpdatePhase,
  SelfUpdateRestartMode,
} from '@/api/client/types.gen'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Loader2,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

/** How often the server is asked where the update has got to. */
const POLL_MS = 2000

/** Extra time allowed on top of the server's own estimate before we stop
 *  waiting and tell the user to go look at the host. */
const RESTART_GRACE_SECS = 60

function phaseLabel(phase: SelfUpdatePhase, t: TranslateFn): string {
  switch (phase) {
    case 'idle':
      return t('updateDialog.phase.idle')
    case 'resolving':
      return t('updateDialog.phase.resolving')
    case 'downloading':
      return t('updateDialog.phase.downloading')
    case 'verifying':
      return t('updateDialog.phase.verifying')
    case 'installing':
      return t('updateDialog.phase.installing')
    case 'migrating':
      return t('updateDialog.phase.migrating')
    case 'restarting':
      return t('updateDialog.phase.restarting')
    case 'pending_restart':
      return t('updateDialog.phase.pending_restart')
    case 'failed':
      return t('updateDialog.phase.failed')
    default:
      return t('updateDialog.phase.working')
  }
}

interface UpdateNowDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Version tag the server reports as newest, for the confirmation copy. */
  latestVersion?: string | null
  currentVersion?: string | null
}

/**
 * Confirm-and-watch dialog for applying a release from the console.
 *
 * The interesting part is what happens after "Update and restart": the server
 * deliberately stops answering partway through, so this keeps polling across
 * the downtime and reports the recorded outcome once it is back. It never
 * closes itself on success — a stale console bundle is still loaded in the
 * browser, so the user is offered an explicit reload.
 */
export function UpdateNowDialog({
  open,
  onOpenChange,
  latestVersion,
  currentVersion,
}: UpdateNowDialogProps) {
  const { t } = useI18n()
  const [watching, setWatching] = useState(false)
  const [waitedTooLong, setWaitedTooLong] = useState(false)
  // `last_attempt` as it looked before we started, so a result left over from a
  // previous update is never mistaken for this one's.
  const [baselineAttempt, setBaselineAttempt] = useState<string | null>(null)
  const [deadline, setDeadline] = useState<number | null>(null)

  const { data: capability, isPending: capabilityPending } =
    useSelfUpdateCapability({
      enabled: open,
      pollMs: watching ? POLL_MS : undefined,
      stopPollingAfterAttempt: baselineAttempt,
    })
  const startUpdate = useStartSelfUpdate()
  const invalidateUpdateStatus = useInvalidateUpdateStatus()

  const attempt = capability?.last_attempt ?? null
  const isOurResult =
    watching &&
    attempt != null &&
    attempt.status !== 'pending' &&
    attempt.started_at !== baselineAttempt

  const result: SelfUpdateAttempt | null = isOurResult ? attempt : null

  // Stop polling once the attempt resolves, and refresh the banner's own
  // "update available" state so it disappears after a successful upgrade.
  useEffect(() => {
    if (result) {
      invalidateUpdateStatus()
    }
  }, [result, invalidateUpdateStatus])

  const isWatching = watching && !result

  // Give up waiting eventually. A server that never comes back is a real
  // outcome and must be reported as one, not as a spinner that runs forever.
  useEffect(() => {
    if (!isWatching) return
    const timer = setInterval(() => {
      if (deadline && Date.now() > deadline) {
        setWaitedTooLong(true)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [deadline, isWatching])

  const blockedReason = useMemo(() => {
    if (!capability) return null
    if (!capability.allowed) {
      return t('updateDialog.blocked.noPermission')
    }
    if (!capability.can_apply) {
      return capability.reason ?? t('updateDialog.blocked.unavailable')
    }
    return null
  }, [capability, t])

  const handleStart = async () => {
    setBaselineAttempt(capability?.last_attempt?.started_at ?? null)
    setWaitedTooLong(false)
    try {
      const started = await startUpdate.mutateAsync({ body: {} })
      setDeadline(
        Date.now() +
          ((started?.estimated_restart_secs ?? 45) + RESTART_GRACE_SECS) * 1000
      )
      setWatching(true)
    } catch {
      // The mutation's error is rendered below; nothing to do here.
    }
  }

  const handleClose = (next: boolean) => {
    if (!next) {
      setWatching(false)
      setDeadline(null)
    }
    onOpenChange(next)
  }

  const phase = capability?.phase ?? 'idle'
  const startError = startUpdate.error

  return (
    <AlertDialog open={open} onOpenChange={handleClose}>
      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            {result?.status === 'succeeded' ||
            result?.status === 'installed_pending_restart' ? (
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            ) : result?.status === 'failed' ? (
              <XCircle className="h-5 w-5 text-destructive" />
            ) : (
              <ArrowUpCircle className="h-5 w-5" />
            )}
            {result?.status === 'succeeded'
              ? t('updateDialog.title.succeeded')
              : result?.status === 'installed_pending_restart'
                ? t('updateDialog.title.installed')
                : result?.status === 'failed'
                  ? t('updateDialog.title.failed')
                  : watching
                    ? t('updateDialog.title.updating')
                    : t('updateDialog.title.confirm')}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm">
              {result ? (
                <ResultBody result={result} />
              ) : watching ? (
                <WatchingBody
                  phase={phase}
                  waitedTooLong={waitedTooLong}
                  expectRestart={capability?.restart_mode !== 'manual'}
                  migrationsApplied={capability?.migrations_applied ?? null}
                  migrationsTotal={capability?.migrations_total ?? null}
                  currentMigrationName={
                    capability?.current_migration_name ?? null
                  }
                />
              ) : (
                <ConfirmBody
                  currentVersion={currentVersion}
                  latestVersion={latestVersion}
                  blockedReason={blockedReason}
                  caveat={capability?.caveat ?? null}
                  manualCommand={
                    capability?.manual_command ?? 'webcasa upgrade'
                  }
                  binaryPath={capability?.binary_path ?? ''}
                  restartMode={capability?.restart_mode}
                  loading={capabilityPending}
                />
              )}

              {startError ? (
                <p className="rounded border border-destructive/40 bg-destructive/10 p-2 text-destructive">
                  {errorDetail(startError, t)}
                </p>
              ) : null}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          {result?.status === 'succeeded' ? (
            <>
              <AlertDialogCancel>{t('common.close')}</AlertDialogCancel>
              <Button onClick={() => window.location.reload()}>
                {t('updateDialog.action.reloadConsole')}
              </Button>
            </>
          ) : result ? (
            <AlertDialogCancel>{t('common.close')}</AlertDialogCancel>
          ) : watching ? (
            <AlertDialogCancel>
              {t('updateDialog.action.hide')}
            </AlertDialogCancel>
          ) : (
            <>
              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
              <Button
                onClick={handleStart}
                disabled={
                  !capability?.can_apply ||
                  !capability?.allowed ||
                  startUpdate.isPending
                }
              >
                {startUpdate.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {capability?.restart_mode === 'manual'
                  ? t('updateDialog.action.install')
                  : t('updateDialog.action.updateAndRestart')}
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ConfirmBody({
  currentVersion,
  latestVersion,
  blockedReason,
  caveat,
  manualCommand,
  binaryPath,
  restartMode,
  loading,
}: {
  currentVersion?: string | null
  latestVersion?: string | null
  blockedReason: string | null
  caveat: string | null
  manualCommand: string
  binaryPath: string
  restartMode?: SelfUpdateRestartMode
  loading: boolean
}) {
  const { t } = useI18n()
  const willRestart = restartMode !== 'manual'
  return (
    <>
      <p>
        {t('updateDialog.confirm.downloadPrefix')}
        <strong className="font-mono">
          {latestVersion ?? t('updateDialog.confirm.latestReleaseFallback')}
        </strong>
        {t('updateDialog.confirm.verifyMiddle')}
        {currentVersion && (
          <>
            {t('updateDialog.confirm.currentlyPrefix')}
            <span className="font-mono">{currentVersion}</span>
            {t('updateDialog.confirm.currentlySuffix')}
          </>
        )}
        {willRestart
          ? t('updateDialog.confirm.thenRestart')
          : t('updateDialog.confirm.period')}
      </p>
      <p className="text-muted-foreground">
        {willRestart
          ? t('updateDialog.confirm.willRestartNote')
          : t('updateDialog.confirm.manualRestartNote')}
      </p>

      {caveat && (
        <p className="flex gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{caveat}</span>
        </p>
      )}

      {loading ? (
        <p className="text-muted-foreground">
          {t('updateDialog.confirm.checkingServer')}
        </p>
      ) : (
        blockedReason && (
          <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="flex gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{blockedReason}</span>
            </p>
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5 shrink-0" />
              <HighlightedCode
                className="min-w-0 flex-1 truncate font-mono text-xs"
                code={manualCommand}
                language="bash"
              />
              <CopyButton value={manualCommand} minimal />
            </div>
          </div>
        )
      )}

      {binaryPath && !blockedReason && (
        <p className="text-xs text-muted-foreground">
          {t('updateDialog.confirm.replacesPrefix')}
          <span className="font-mono">{binaryPath}</span>
        </p>
      )}
    </>
  )
}

function WatchingBody({
  phase,
  waitedTooLong,
  expectRestart,
  migrationsApplied,
  migrationsTotal,
  currentMigrationName,
}: {
  phase: SelfUpdatePhase
  waitedTooLong: boolean
  expectRestart: boolean
  migrationsApplied: number | null
  migrationsTotal: number | null
  currentMigrationName: string | null
}) {
  const { t } = useI18n()
  return (
    <>
      <p className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        {phaseLabel(phase, t)}
      </p>

      {phase === 'migrating' && (
        <MigrationProgress
          applied={migrationsApplied}
          total={migrationsTotal}
          currentName={currentMigrationName}
        />
      )}

      <p className="text-muted-foreground">
        {expectRestart
          ? t('updateDialog.watching.expectRestartNote')
          : t('updateDialog.watching.manualRestartNote')}
      </p>
      {waitedTooLong && expectRestart && (
        <p className="flex gap-2 rounded border border-destructive/40 bg-destructive/10 p-2 text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {t('updateDialog.watching.waitedTooLongPrefix')}
            <span className="font-mono">systemctl status webcasa</span>
            {t('updateDialog.watching.waitedTooLongAnd')}
            <span className="font-mono">journalctl -u webcasa</span>
            {t('updateDialog.watching.waitedTooLongMiddle')}
            <span className="font-mono">.bak</span>
            {t('updateDialog.watching.waitedTooLongSuffix')}
          </span>
        </p>
      )}
    </>
  )
}

function MigrationProgress({
  applied,
  total,
  currentName,
}: {
  applied: number | null
  total: number | null
  currentName: string | null
}) {
  const { t, tPlural } = useI18n()
  const hasCounts = applied !== null && total !== null && total > 0

  return (
    <div className="space-y-1 rounded border bg-muted/40 p-2 text-xs text-muted-foreground">
      {hasCounts ? (
        <>
          <p className="font-medium text-foreground">
            {tPlural(
              total,
              'updateDialog.migrations.progress.one',
              'updateDialog.migrations.progress.other',
              { applied, total }
            )}
          </p>
          {/* Progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${Math.round((applied / total) * 100)}%` }}
            />
          </div>
        </>
      ) : (
        <p>{t('updateDialog.migrations.checking')}</p>
      )}
      {currentName && (
        <p className="truncate font-mono" title={currentName}>
          {currentName}
        </p>
      )}
    </div>
  )
}

function ResultBody({ result }: { result: SelfUpdateAttempt }) {
  const { t } = useI18n()
  if (result.status === 'installed_pending_restart') {
    // The most important case to be blunt about: the bytes are on disk but the
    // running server is unchanged, and only the operator can finish the job.
    return (
      <>
        <p>
          <strong className="font-mono">{result.to_version}</strong>
          {t('updateDialog.result.pendingRestartMiddle')}
          <span className="font-mono">{result.from_version}</span>
          {t('updateDialog.confirm.period')}
        </p>
        <p className="text-muted-foreground">
          {t('updateDialog.result.pendingRestartNote')}
        </p>
        {result.previous_binary_path && (
          <p className="text-xs text-muted-foreground">
            {t('updateDialog.result.previousBinaryPrefix')}
            <span className="font-mono">{result.previous_binary_path}</span>
          </p>
        )}
      </>
    )
  }
  if (result.status === 'succeeded') {
    return (
      <>
        <p>
          {t('updateDialog.result.succeededPrefix')}
          <strong className="font-mono">{result.to_version}</strong>
          {t('updateDialog.result.succeededWas')}
          <span className="font-mono">{result.from_version}</span>
          {t('updateDialog.result.succeededSuffix')}
        </p>
        <p className="text-muted-foreground">
          {t('updateDialog.result.succeededNote')}
        </p>
      </>
    )
  }
  return (
    <>
      <p>{result.error ?? t('updateDialog.result.failedFallback')}</p>
      <p className="text-muted-foreground">
        {t('updateDialog.result.stillRunningPrefix')}
        <span className="font-mono">{result.from_version}</span>
        {t('updateDialog.confirm.period')}
      </p>
    </>
  )
}

/** Pull the Problem Details `detail` out of a failed mutation. */
function errorDetail(error: unknown, t: TranslateFn): string {
  const problem = error as { detail?: string; message?: string } | null
  return (
    problem?.detail ?? problem?.message ?? t('updateDialog.error.startFallback')
  )
}
