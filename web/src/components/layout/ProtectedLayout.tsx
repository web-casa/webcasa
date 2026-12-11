// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useAuth } from '@/contexts/AuthContext'
import { useI18n, type TranslateFn } from '@/i18n'
import { captureReturnTo } from '@/lib/return-to'
import { Login } from '@/pages/Login'
import { useConsoleExtensions } from '@webcasa/console-kit'
import {
  AlertCircle,
  RefreshCw,
  ServerCrash,
  WifiOff,
  Clock,
  ShieldAlert,
  HelpCircle,
  ExternalLink,
  Terminal,
  Copy,
  Check,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { DiscordHelpLink } from '@/components/support/DiscordHelpLink'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { LucideIcon } from 'lucide-react'
import { AppLoadingScreen } from './AppLoadingScreen'

type ErrorCategory = 'network' | 'timeout' | 'forbidden' | 'server'

interface CategorizedError {
  category: ErrorCategory
  icon: LucideIcon
  title: string
  summary: string
  status?: number
  statusLabel?: string
  troubleshooting: string[]
}

function categorizeError(error: unknown, t: TranslateFn): CategorizedError {
  const errorObj = error as {
    title?: string
    detail?: string
    message?: string
    status?: number
    code?: string
  } | null
  const errorTitle = errorObj?.title ?? ''
  const errorMessage = errorObj?.message ?? ''
  const status = errorObj?.status
  const code = errorObj?.code

  const isNetwork =
    errorMessage.includes('Failed to fetch') ||
    errorMessage.includes('Network') ||
    errorMessage.includes('NetworkError') ||
    code === 'ECONNREFUSED' ||
    code === 'ERR_NETWORK'

  if (isNetwork) {
    return {
      category: 'network',
      icon: WifiOff,
      title: t('layoutShell.protected.network.title'),
      summary: t('layoutShell.protected.network.summary'),
      statusLabel: t('layoutShell.protected.network.statusLabel'),
      troubleshooting: [
        t('layoutShell.protected.network.step1'),
        t('layoutShell.protected.network.step2'),
        t('layoutShell.protected.network.step3'),
        t('layoutShell.protected.network.step4'),
      ],
    }
  }

  if (errorTitle === 'Gateway Timeout' || status === 504) {
    return {
      category: 'timeout',
      icon: Clock,
      title: t('layoutShell.protected.timeout.title'),
      summary: t('layoutShell.protected.timeout.summary'),
      status: 504,
      statusLabel: t('layoutShell.protected.timeout.statusLabel'),
      troubleshooting: [
        t('layoutShell.protected.timeout.step1'),
        t('layoutShell.protected.timeout.step2'),
        t('layoutShell.protected.timeout.step3'),
        t('layoutShell.protected.timeout.step4'),
      ],
    }
  }

  if (status === 403 || errorTitle === 'Forbidden') {
    return {
      category: 'forbidden',
      icon: ShieldAlert,
      title: t('layoutShell.protected.forbidden.title'),
      summary: t('layoutShell.protected.forbidden.summary'),
      status: 403,
      statusLabel: t('layoutShell.protected.forbidden.statusLabel'),
      troubleshooting: [
        t('layoutShell.protected.forbidden.step1'),
        t('layoutShell.protected.forbidden.step2'),
      ],
    }
  }

  const status5xx =
    typeof status === 'number' && status >= 500 && status < 600 ? status : 500
  return {
    category: 'server',
    icon: ServerCrash,
    title: t('layoutShell.protected.server.title'),
    summary: t('layoutShell.protected.server.summary'),
    status: status5xx,
    statusLabel:
      status5xx === 503
        ? t('layoutShell.protected.server.statusServiceUnavailable', {
            status: status5xx,
          })
        : t('layoutShell.protected.server.statusInternalError', {
            status: status5xx,
          }),
    troubleshooting: [
      t('layoutShell.protected.server.step1'),
      t('layoutShell.protected.server.step2'),
      t('layoutShell.protected.server.step3'),
      t('layoutShell.protected.server.step4'),
    ],
  }
}

function ErrorDetails({ error, message }: { error: unknown; message: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const payload = (() => {
    try {
      return JSON.stringify(error, null, 2)
    } catch {
      return message
    }
  })()

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* no-op */
    }
  }

  return (
    <details className="group rounded-md border bg-muted/30">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium hover:bg-muted/50">
        <span className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-muted-foreground" />
          {t('layoutShell.protected.technicalDetails')}
        </span>
        <span className="text-xs text-muted-foreground group-open:hidden">
          {t('layoutShell.protected.expand')}
        </span>
        <span className="hidden text-xs text-muted-foreground group-open:inline">
          {t('layoutShell.protected.collapse')}
        </span>
      </summary>
      <div className="space-y-2 border-t p-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">
            {t('layoutShell.protected.errorPayload')}
          </p>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1.5 text-xs"
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />{' '}
                {t('layoutShell.protected.copied')}
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> {t('layoutShell.protected.copy')}
              </>
            )}
          </Button>
        </div>
        <pre
          tabIndex={0}
          className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-background p-3 font-mono text-xs"
        >
          {payload}
        </pre>
      </div>
    </details>
  )
}

export const ProtectedLayout = ({
  children,
}: {
  children: React.ReactNode
}) => {
  const { t } = useI18n()
  const { user, isLoading, error, refetch } = useAuth()
  // Allow an EE-style extension to replace the OSS login screen wholesale
  // (e.g. swap the email/password form for an SSO-only view when the EE
  // password-login policy is enabled). Falls back to <Login /> when no
  // extension provides one — preserving OSS behaviour unchanged.
  const { loginPage } = useConsoleExtensions()
  const loginElement = loginPage ?? <Login />

  if (isLoading) {
    return <AppLoadingScreen />
  }

  if (error) {
    const errorObj = error as { title?: string; detail?: string } | null
    const errorTitle = errorObj?.title
    const errorDetail = errorObj?.detail
    const errorMessage =
      error?.message ||
      errorDetail ||
      t('layoutShell.protected.unexpectedError')

    if (
      errorTitle === 'Authentication Required' ||
      errorTitle === 'Unauthorized'
    ) {
      captureReturnTo()
      return loginElement
    }

    const categorized = categorizeError(error, t)
    const Icon = categorized.icon
    const retryLabel =
      categorized.category === 'network'
        ? t('layoutShell.protected.retryConnection')
        : t('layoutShell.protected.tryAgain')

    return (
      <div className="flex min-h-dvh items-center justify-center bg-muted/20 p-4">
        <Card className="w-full max-w-xl shadow-sm">
          <CardHeader className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                <Icon className="h-6 w-6 text-destructive" />
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-xl">{categorized.title}</CardTitle>
                  {categorized.statusLabel && (
                    <Badge variant="outline" className="font-mono text-xs">
                      {categorized.statusLabel}
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-sm leading-relaxed">
                  {categorized.summary}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-medium text-destructive">
                    {errorTitle ||
                      t('layoutShell.protected.errorMessageHeading')}
                  </p>
                  <p className="break-words font-mono text-xs text-destructive/90">
                    {errorMessage}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-muted-foreground" />
                <h4 className="text-sm font-medium">
                  {t('layoutShell.protected.troubleshootingSteps')}
                </h4>
              </div>
              <ol className="ml-1 space-y-1.5 text-sm text-muted-foreground">
                {categorized.troubleshooting.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <ErrorDetails error={error} message={errorMessage} />

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={() => refetch()}
                className="flex-1"
                variant="default"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                {retryLabel}
              </Button>
              <Button
                onClick={() => window.location.reload()}
                variant="outline"
                className="flex-1"
              >
                {t('layoutShell.protected.reloadPage')}
              </Button>
            </div>

            <p className="border-t pt-4 text-sm text-muted-foreground">
              {t('layoutShell.protected.needHelp')} <DiscordHelpLink />
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {t('layoutShell.protected.stillNotWorkingPrefix')}{' '}
                <a
                  href="https://web.casa/en/docs/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {t('layoutShell.protected.documentation')}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {t('layoutShell.protected.stillNotWorkingSuffix')}
              </span>
              <a
                href="https://github.com/web-casa/webcasa/issues"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
              >
                {t('layoutShell.protected.reportIssue')}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!user) {
    captureReturnTo()
    return loginElement
  }

  return <>{children}</>
}
