// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { RestoreRunView } from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { CopyButton } from '@/components/ui/copy-button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CircleDashed,
  Clock,
  Database,
  FileArchive,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  PHASES,
  createConfirmedTimeFormatter,
  interruptedFallbackMessage,
  phaseStates,
  runTrackingProblemCopy,
  type AttachReason,
  type PhaseState,
  type RunTrackingView,
  type TimeFormatter,
} from './restore-state'
import {
  cancelAvailability,
  notCancellableReason,
  sourceBackupSummary,
} from './run-context'

export interface RunTrackingPanelProps {
  serviceId: number
  runId: number | 'invalid'
  view: RunTrackingView
  attachReason?: AttachReason
  /** Re-read the run status. Never re-runs the restore itself. */
  onRetryStatus: () => void
  retrying: boolean
  onBack: () => void
  onStartNew: () => void
  onOpenRestored: (serviceId: number) => void
  /** Ask the server to cancel the run. Only offered before it writes data. */
  onCancel: () => void
  cancelling: boolean
  formatTime?: TimeFormatter
}

export function RunTrackingPanel({
  serviceId,
  runId,
  view,
  attachReason,
  onRetryStatus,
  retrying,
  onBack,
  onStartNew,
  onOpenRestored,
  onCancel,
  cancelling,
  formatTime,
}: RunTrackingPanelProps) {
  const { t, locale } = useI18n()
  const [checkedAfterInterrupt, setCheckedAfterInterrupt] = useState(false)
  const run = runFromView(view)
  const terminal = view.kind === 'terminal'
  const cancel = cancelAvailability(view)
  const resolvedFormatTime = formatTime ?? createConfirmedTimeFormatter(locale)

  return (
    <div className="space-y-4">
      {attachReason && typeof runId === 'number' ? (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            {attachReason === 'already_active'
              ? t('restoreTracking.attach.alreadyActive', { runId })
              : t('restoreTracking.attach.reattached', { runId })}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="shadow-none">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <RunStatusBadge view={view} />
            {run ? (
              <span className="text-sm text-muted-foreground">
                {t('restoreTracking.header.mode')} <code>{run.mode}</code>
              </span>
            ) : null}
            {typeof runId === 'number' ? (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                {t('restoreTracking.header.runNumber', { runId })}
                <CopyButton
                  value={String(runId)}
                  label={t('restoreTracking.header.copyRunId')}
                  className="h-7 w-7 rounded-md"
                />
              </span>
            ) : null}
          </div>
          {run ? <SourceBackupLine run={run} /> : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <RunStatusProblem
            view={view}
            onRetryStatus={onRetryStatus}
            retrying={retrying}
            formatTime={resolvedFormatTime}
          />
          <PhaseList view={view} />
          {cancel === 'release' && run ? (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>
                {t('restoreTracking.outcomeUnknown.title')}
              </AlertTitle>
              <AlertDescription className="break-words">
                {run.error_message ??
                  t('restoreTracking.outcomeUnknown.description')}
              </AlertDescription>
            </Alert>
          ) : null}
          <RunOutcome view={view} />
        </CardContent>
      </Card>

      {view.kind === 'terminal' && view.outcome === 'interrupted' ? (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-medium">
            {t('restoreTracking.interrupted.beforeTitle')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('restoreTracking.interrupted.beforeDescription')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to={`/storage/${serviceId}`}>
                {t('restoreTracking.interrupted.checkHealth')}
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to={`/storage/${serviceId}/logs`}>
                {t('restoreTracking.interrupted.viewLogs')}
              </Link>
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="interrupted-checked"
              checked={checkedAfterInterrupt}
              onCheckedChange={(value) =>
                setCheckedAfterInterrupt(value === true)
              }
            />
            <Label htmlFor="interrupted-checked" className="cursor-pointer">
              {t('restoreTracking.interrupted.confirmedCheck')}
            </Label>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('restoreTracking.actions.backToService')}
          </Button>
          {view.kind === 'terminal' &&
          view.outcome === 'completed' &&
          view.run.target_service_id != null ? (
            <Button onClick={() => onOpenRestored(view.run.target_service_id!)}>
              <Database className="h-4 w-4 mr-2" />
              {t('restoreTracking.actions.openRestored')}
            </Button>
          ) : null}
          {terminal ? (
            <Button
              variant="outline"
              onClick={onStartNew}
              disabled={
                view.kind === 'terminal' &&
                view.outcome === 'interrupted' &&
                !checkedAfterInterrupt
              }
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              {t('restoreTracking.actions.startNew')}
            </Button>
          ) : null}
          {view.kind === 'not_found' ? (
            <Button variant="outline" onClick={onStartNew}>
              <RotateCcw className="h-4 w-4 mr-2" />
              {t('restoreTracking.actions.backToSetup')}
            </Button>
          ) : null}
          {cancel === 'available' ? (
            <Button variant="outline" onClick={onCancel} disabled={cancelling}>
              {cancelling ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Ban className="h-4 w-4 mr-2" />
              )}
              {cancelling
                ? t('restoreTracking.actions.cancelling')
                : t('restoreTracking.actions.cancelRestore')}
            </Button>
          ) : null}
          {cancel === 'release' ? (
            <Button
              variant="destructive"
              onClick={onCancel}
              disabled={cancelling}
            >
              {cancelling ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Ban className="h-4 w-4 mr-2" />
              )}
              {cancelling
                ? t('restoreTracking.actions.releasing')
                : t('restoreTracking.actions.releaseDatabase')}
            </Button>
          ) : null}
        </div>
        {cancel === 'available' ? (
          <p className="text-sm text-muted-foreground">
            {t('restoreTracking.cancel.availableHint')}
          </p>
        ) : cancel === 'release' ? (
          <p className="text-sm text-muted-foreground">
            {t('restoreTracking.cancel.releaseHint')}
          </p>
        ) : cancel === 'past_safe_point' && view.kind === 'tracking' ? (
          <p className="text-sm text-muted-foreground">
            {notCancellableReason(view.run, t)}
          </p>
        ) : null}
        {!terminal && view.kind !== 'not_found' ? (
          <p className="text-sm text-muted-foreground">
            {t('restoreTracking.leavePageHint')}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function SourceBackupLine({ run }: { run: RestoreRunView }) {
  const { t } = useI18n()
  const backup = sourceBackupSummary(run, t)
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <FileArchive className="h-4 w-4 shrink-0" />
      <span>{t('restoreTracking.sourceBackup.restoringFrom')}</span>
      {backup.href ? (
        <Link
          to={backup.href}
          className="font-medium text-foreground hover:underline"
        >
          {backup.label}
        </Link>
      ) : (
        <span className="font-mono text-xs text-foreground break-all">
          {backup.label}
        </span>
      )}
      {backup.takenAt ? (
        <span>
          {t('restoreTracking.sourceBackup.takenPrefix')}{' '}
          <TimeAgo date={backup.takenAt} />
        </span>
      ) : null}
      {backup.note ? <span className="w-full">{backup.note}</span> : null}
    </div>
  )
}

const RUN_STATUS_KEYS = {
  pending: 'restoreTracking.status.pending',
  running: 'restoreTracking.status.running',
  completed: 'restoreTracking.status.completed',
  failed: 'restoreTracking.status.failed',
  cancelled: 'restoreTracking.status.cancelled',
  interrupted: 'restoreTracking.status.interrupted',
} as const

function runStatusLabel(status: string, t: TranslateFn): string {
  const key = Object.prototype.hasOwnProperty.call(RUN_STATUS_KEYS, status)
    ? RUN_STATUS_KEYS[status as keyof typeof RUN_STATUS_KEYS]
    : undefined
  return key ? t(key) : status
}

function runFromView(view: RunTrackingView): RestoreRunView | undefined {
  switch (view.kind) {
    case 'tracking':
    case 'terminal':
      return view.run
    case 'stale':
    case 'forbidden':
    case 'not_found':
      return view.lastRun
    case 'attaching':
      return undefined
  }
}

function RunStatusBadge({ view }: { view: RunTrackingView }) {
  const { t } = useI18n()
  switch (view.kind) {
    case 'attaching':
      return (
        <Badge variant="secondary">{t('restoreTracking.status.loading')}</Badge>
      )
    case 'tracking':
      return (
        <Badge variant="secondary">{runStatusLabel(view.run.status, t)}</Badge>
      )
    case 'terminal':
      return (
        <Badge
          variant={
            view.outcome === 'completed'
              ? 'success'
              : view.outcome === 'failed'
                ? 'destructive'
                : view.outcome === 'interrupted'
                  ? 'warning'
                  : 'secondary'
          }
        >
          {runStatusLabel(view.outcome, t)}
        </Badge>
      )
    case 'stale':
    case 'forbidden':
      return (
        <Badge variant="outline">{t('restoreTracking.status.unknown')}</Badge>
      )
    case 'not_found':
      return (
        <Badge variant="outline">{t('restoreTracking.status.notFound')}</Badge>
      )
  }
}

function RunStatusProblem({
  view,
  onRetryStatus,
  retrying,
  formatTime,
}: {
  view: RunTrackingView
  onRetryStatus: () => void
  retrying: boolean
  formatTime: TimeFormatter
}) {
  const { t, locale } = useI18n()
  if (
    view.kind !== 'stale' &&
    view.kind !== 'forbidden' &&
    view.kind !== 'not_found'
  )
    return null
  const copy = runTrackingProblemCopy(view, formatTime, t, locale)
  return (
    <Alert variant={view.kind === 'not_found' ? 'default' : 'warning'}>
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{copy.description}</p>
        {view.kind !== 'not_found' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetryStatus}
            disabled={retrying}
          >
            {retrying ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            {t('restoreTracking.actions.retry')}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}

function PhaseList({ view }: { view: RunTrackingView }) {
  const { t } = useI18n()
  if (view.kind === 'attaching') {
    return (
      <ol
        className="space-y-3"
        aria-label={t('restoreTracking.phases.loadingAria')}
      >
        {PHASES.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <Skeleton className="h-5 w-5 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </li>
        ))}
      </ol>
    )
  }
  const run = runFromView(view)
  if (!run) return null
  const live = view.kind === 'tracking' || view.kind === 'terminal'
  return (
    <ol className="space-y-3">
      {phaseStates(run, live, t).map((p) => (
        <li key={p.id} className="flex items-center gap-3 text-sm">
          <PhaseIcon state={p.state} />
          <span className={phaseLabelClass(p.state)}>
            {p.label}
            {p.state === 'last_known' ? (
              <span className="ml-2 text-xs text-muted-foreground">
                {t('restoreTracking.phases.lastConfirmedTag')}
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

function PhaseIcon({ state }: { state: PhaseState }) {
  switch (state) {
    case 'done':
      return <CheckCircle2 className="h-5 w-5 text-success" />
    case 'active':
      return <Loader2 className="h-5 w-5 animate-spin text-primary" />
    case 'last_known':
      return <CircleDashed className="h-5 w-5 text-muted-foreground" />
    case 'failed':
      return <XCircle className="h-5 w-5 text-destructive" />
    case 'interrupted':
      return <AlertTriangle className="h-5 w-5 text-warning" />
    case 'stopped':
      return <XCircle className="h-5 w-5 text-muted-foreground" />
    case 'pending':
      return <Clock className="h-5 w-5 text-muted-foreground" />
  }
}

function phaseLabelClass(state: PhaseState): string {
  switch (state) {
    case 'pending':
    case 'stopped':
      return 'text-muted-foreground'
    case 'failed':
      return 'text-destructive'
    case 'interrupted':
      return 'text-warning'
    default:
      return ''
  }
}

function RunOutcome({ view }: { view: RunTrackingView }) {
  const { t } = useI18n()
  if (view.kind !== 'terminal') return null
  const { run } = view
  switch (view.outcome) {
    case 'completed':
      return null
    case 'failed':
      return (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t('restoreTracking.outcome.failedTitle')}</AlertTitle>
          <AlertDescription className="break-words">
            {run.error_message ??
              t('restoreTracking.outcome.failedFallback', { runId: run.id })}
          </AlertDescription>
        </Alert>
      )
    case 'cancelled':
      return (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>{t('restoreTracking.outcome.cancelledTitle')}</AlertTitle>
          <AlertDescription className="break-words">
            {run.error_message ??
              t('restoreTracking.outcome.cancelledFallback', { runId: run.id })}
          </AlertDescription>
        </Alert>
      )
    case 'interrupted':
      return (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {t('restoreTracking.outcome.interruptedTitle')}
          </AlertTitle>
          <AlertDescription className="break-words">
            {run.error_message ?? interruptedFallbackMessage(run.phase, t)}
          </AlertDescription>
        </Alert>
      )
  }
}
