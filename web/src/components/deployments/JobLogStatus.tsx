// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertTriangle,
  Clock,
  FileX,
  RefreshCw,
  Radio,
  WifiOff,
} from 'lucide-react'
import {
  type JobLogBody,
  type JobLogNotice,
  MAX_VIEWER_LINES,
} from './job-log-state'
import { useI18n } from '@/i18n'

/**
 * Shown when the lines on screen do not start at the beginning of the log:
 * the viewer only loads the most recent {@link MAX_VIEWER_LINES} lines, and
 * keeps at most that many as the stream grows. Log lines are numbered from 1,
 * so a first line above 1 means earlier lines exist but were not loaded.
 */
export function JobLogTruncationNote({
  firstLine,
  missingLines = 0,
}: {
  firstLine: number | undefined
  missingLines?: number
}) {
  const { t } = useI18n()
  const truncated = firstLine !== undefined && firstLine > 1
  if (!truncated && missingLines <= 0) return null
  return (
    <div role="status" className="space-y-1 text-xs text-muted-foreground">
      {truncated ? (
        <p>
          {t('jobLog.truncationNote', {
            firstLine: firstLine.toLocaleString('en-US'),
            maxLines: MAX_VIEWER_LINES.toLocaleString('en-US'),
          })}
        </p>
      ) : null}
      {missingLines > 0 ? (
        <p>
          {t('jobLog.missingLinesNote', {
            count: missingLines.toLocaleString('en-US'),
          })}
        </p>
      ) : null}
    </div>
  )
}

const SKELETON_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/12', 'w-7/12']

interface JobLogPlaceholderProps {
  body: Exclude<JobLogBody, 'lines'>
  jobStatus: string
  detail: string | null
  onRetry: () => void
}

/** Content of the log pane when there are no lines to show. */
export function JobLogPlaceholder({
  body,
  jobStatus,
  detail,
  onRetry,
}: JobLogPlaceholderProps) {
  const { t } = useI18n()
  switch (body) {
    case 'loading':
      return (
        <div
          className="space-y-2"
          aria-label={t('jobLog.loadingAria')}
          role="status"
        >
          {SKELETON_WIDTHS.map((width) => (
            <Skeleton key={width} className={`h-3 ${width}`} />
          ))}
        </div>
      )
    case 'connecting':
      return (
        <PlaceholderMessage icon={Radio}>
          {t('jobLog.connecting')}
        </PlaceholderMessage>
      )
    case 'waiting-for-output':
      return (
        <PlaceholderMessage icon={Radio}>
          {t('jobLog.waitingOutput')}
        </PlaceholderMessage>
      )
    case 'polling-for-output':
      return (
        <PlaceholderMessage icon={Clock}>
          {t('jobLog.pollingOutput')}
        </PlaceholderMessage>
      )
    case 'not-started':
      return (
        <PlaceholderMessage icon={Clock}>
          {t('jobLog.notStarted')}
        </PlaceholderMessage>
      )
    case 'no-output':
      return (
        <PlaceholderMessage icon={FileX}>
          {jobStatus === 'cancelled' || jobStatus === 'skipped'
            ? t('jobLog.noOutputStatus', { status: jobStatus })
            : t('jobLog.noOutputFinished')}
        </PlaceholderMessage>
      )
    case 'gone':
      return (
        <PlaceholderMessage icon={FileX} detail={detail}>
          {t('jobLog.gone')}
        </PlaceholderMessage>
      )
    case 'error':
      return (
        <PlaceholderMessage
          icon={AlertTriangle}
          tone="error"
          detail={detail}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="font-sans"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          }
        >
          {t('jobLog.error')}
        </PlaceholderMessage>
      )
  }
}

interface PlaceholderMessageProps {
  icon: typeof Clock
  children: React.ReactNode
  detail?: string | null
  tone?: 'muted' | 'error'
  action?: React.ReactNode
}

function PlaceholderMessage({
  icon: Icon,
  children,
  detail,
  tone = 'muted',
  action,
}: PlaceholderMessageProps) {
  return (
    <div role="status" className="flex flex-col items-start gap-2 font-sans">
      <p
        className={`flex items-center gap-2 text-sm ${
          tone === 'error' ? 'text-destructive' : 'text-muted-foreground'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {children}
      </p>
      {detail ? (
        <p className="whitespace-pre-wrap text-xs text-muted-foreground">
          {detail}
        </p>
      ) : null}
      {action}
    </div>
  )
}

interface JobLogNoticeBarProps {
  notice: JobLogNotice
  onRetry: () => void
}

/** Transport status above the pane while lines are being shown. */
export function JobLogNoticeBar({ notice, onRetry }: JobLogNoticeBarProps) {
  const { t } = useI18n()
  if (notice === 'none') return null
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200"
    >
      <NoticeContent notice={notice} />
      {notice === 'refresh-failed' ? (
        <Button
          variant="outline"
          size="sm"
          className="ml-auto h-7"
          onClick={onRetry}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  )
}

function NoticeContent({ notice }: { notice: Exclude<JobLogNotice, 'none'> }) {
  const { t } = useI18n()
  switch (notice) {
    case 'connecting':
      return (
        <>
          <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('jobLog.connecting')}
        </>
      )
    case 'polling':
      return (
        <>
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('jobLog.noticePolling')}
        </>
      )
    case 'partial-log':
      return (
        <>
          <FileX className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('jobLog.noticePartial')}
        </>
      )
    case 'refresh-failed':
      return (
        <>
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('jobLog.noticeRefreshFailed')}
        </>
      )
  }
}
