// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { AlertTriangle, Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useI18n } from '@/i18n'
import {
  formatSshApprovalSummary,
  isSshApprovalFailed,
} from '@/lib/ssh-approval-format'

export interface SshApprovalResultData {
  exit_code?: number
  stdout?: string
  stderr?: string
  truncated?: boolean
}

export interface SshApprovalResultView {
  id: string
  action_type: string
  server_id?: number
  server_name?: string | null
  status: string
  summary?: Record<string, unknown> | null
  summary_json?: string | null
  error_message?: string | null
  result?: SshApprovalResultData | null
}

interface SshApprovalResultDialogProps {
  approval: SshApprovalResultView | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function CopyOutputButton({
  text,
  disabled,
}: {
  text: string
  disabled?: boolean
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success(t('ssh.approval.toastCopied'))
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t('ssh.approval.toastCopyFailed'))
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="h-7 gap-1.5 text-xs"
      disabled={disabled}
      onClick={() => void handleCopy()}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {copied ? t('ssh.approval.copied') : t('ssh.approval.copyOutput')}
    </Button>
  )
}

export function SshApprovalResultDialog({
  approval,
  open,
  onOpenChange,
}: SshApprovalResultDialogProps) {
  const { t } = useI18n()

  if (!approval) return null

  const failed = isSshApprovalFailed(approval)
  const executedOk = !failed && approval.status === 'executed'
  const exitCode =
    approval.result && typeof approval.result.exit_code === 'number'
      ? approval.result.exit_code
      : null
  const stdout = approval.result?.stdout ?? ''
  const stderr = approval.result?.stderr ?? ''
  const truncated = approval.result?.truncated === true
  const isContainerLogs = approval.action_type === 'container_logs'

  const statusLabel = (() => {
    if (failed) return t('ssh.approval.status.failed')
    switch (approval.status) {
      case 'executed':
        return t('ssh.approval.status.executed')
      case 'approved':
        return t('ssh.approval.status.approved')
      case 'pending':
        return t('ssh.approval.status.pending')
      case 'rejected':
        return t('ssh.approval.status.rejected')
      case 'expired':
        return t('ssh.approval.status.expired')
      default:
        return approval.status
    }
  })()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100vh-2rem)] max-w-3xl flex-col overflow-hidden">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>{t('ssh.approval.resultDialogTitle')}</DialogTitle>
          <DialogDescription>
            {formatSshApprovalSummary(approval, t)}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={failed ? 'destructive' : executedOk ? 'default' : 'secondary'}
              className={
                executedOk
                  ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                  : undefined
              }
            >
              {statusLabel}
            </Badge>
            <Badge variant="outline" className="font-mono text-xs">
              {approval.action_type}
            </Badge>
            {exitCode !== null && (
              <Badge
                variant={exitCode === 0 ? 'outline' : 'destructive'}
                className="font-mono text-xs tabular-nums"
              >
                {t('ssh.approval.exitCode', { code: String(exitCode) })}
              </Badge>
            )}
            <span className="text-xs font-mono text-muted-foreground break-all">
              {approval.id}
            </span>
          </div>

          {truncated && (
            <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <AlertDescription className="text-xs">
                {t('ssh.approval.truncatedNotice')}
              </AlertDescription>
            </Alert>
          )}

          {approval.error_message && (
            <Alert variant="destructive" role="alert">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>{t('ssh.approval.errorLabel')}</AlertTitle>
              <AlertDescription className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">
                {approval.error_message}
              </AlertDescription>
            </Alert>
          )}

          {approval.result == null ? (
            !approval.error_message ? (
              <p className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
                {t('ssh.approval.noResultRecorded')}
              </p>
            ) : null
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    {isContainerLogs
                      ? t('ssh.approval.containerLogsLabel')
                      : t('ssh.approval.stdoutLabel')}
                  </span>
                  <CopyOutputButton text={stdout} disabled={!stdout} />
                </div>
                <pre
                  tabIndex={0}
                  className="max-h-72 overflow-auto rounded-md border bg-muted/60 p-3 font-mono text-xs whitespace-pre-wrap break-words"
                >
                  {stdout || t('ssh.approval.outputEmpty')}
                </pre>
              </div>

              {stderr && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-destructive">
                      {t('ssh.approval.stderrLabel')}
                    </span>
                    <CopyOutputButton text={stderr} />
                  </div>
                  <pre
                    tabIndex={0}
                    className="max-h-56 overflow-auto rounded-md border border-destructive/40 bg-destructive/5 p-3 font-mono text-xs text-destructive whitespace-pre-wrap break-words"
                  >
                    {stderr}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="shrink-0">
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
