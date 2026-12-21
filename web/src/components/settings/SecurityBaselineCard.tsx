// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { getSettingsOptions } from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useI18n } from '@/i18n'

interface SecurityBaselineCheck {
  id: string
  category: string
  passed: boolean
  severity: string
  auto_fixable: boolean
  zero_downtime: boolean
  setup_path: string | null
  current_value: string
  recommended_value: string
}

interface SecurityBaselineResponse {
  score: number
  passed_count: number
  total_count: number
  checks: SecurityBaselineCheck[]
}

async function fetchSecurityBaseline(): Promise<SecurityBaselineResponse> {
  const res = await fetch('/api/security/baseline', { credentials: 'include' })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as SecurityBaselineResponse
}

interface SecurityBaselineFixResponse {
  check_id: string
  fixed: boolean
  restart_required: boolean
  baseline: SecurityBaselineResponse
}

async function fixBaselineCheck(
  checkId: string
): Promise<SecurityBaselineFixResponse> {
  const res = await fetch(
    `/api/security/baseline/${encodeURIComponent(checkId)}/fix`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: string; title?: string }
      detail = body.detail || body.title || detail
    } catch {
      // keep status text
    }
    throw new Error(detail)
  }
  return (await res.json()) as SecurityBaselineFixResponse
}

export function SecurityBaselineCard() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [restartRequiredChecks, setRestartRequiredChecks] = useState<string[]>(
    []
  )

  const baselineQuery = useQuery({
    queryKey: ['security-baseline'],
    queryFn: fetchSecurityBaseline,
  })

  const fixMutation = useMutation({
    mutationFn: fixBaselineCheck,
    onSuccess: (res) => {
      if (res.restart_required) {
        setRestartRequiredChecks((prev) =>
          prev.includes(res.check_id) ? prev : [...prev, res.check_id]
        )
        toast.info(t('securityBaseline.toast.fixedRestartRequired'))
      } else {
        toast.success(t('securityBaseline.toast.fixed'))
      }
      void queryClient.invalidateQueries({ queryKey: ['security-baseline'] })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard-security-baseline'],
      })
      void queryClient.invalidateQueries({ queryKey: ['platform-settings'] })
      void queryClient.invalidateQueries({
        queryKey: getSettingsOptions().queryKey,
      })
    },
    onError: (err: Error) => {
      toast.error(err.message || t('securityBaseline.toast.fixFailed'))
    },
  })

  const checkLabel = (id: string) => {
    switch (id) {
      case 'security_headers_enabled':
        return t('securityBaseline.check.headers')
      case 'tls_pqc_preferred':
        return t('securityBaseline.check.pqc')
      case 'platform_identity_hidden':
        return t('securityBaseline.check.identity')
      case 'rate_limiting_enabled':
        return t('securityBaseline.check.rateLimit')
      case 'mcp_write_guarded':
        return t('securityBaseline.check.mcpGuard')
      default:
        return id
    }
  }

  const data = baselineQuery.data

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            {t('securityBaseline.title')}
          </CardTitle>
          <CardDescription>{t('securityBaseline.subtitle')}</CardDescription>
        </div>
        {data && (
          <Badge
            variant={data.score === 100 ? 'secondary' : 'default'}
            className="text-sm font-semibold tabular-nums shrink-0"
          >
            {data.score} / 100 ({data.passed_count}/{data.total_count})
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {restartRequiredChecks.length > 0 && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            {t('securityBaseline.restartRequiredBanner')}
          </div>
        )}
        {data?.checks.map((check) => (
          <div
            key={check.id}
            className="flex flex-col gap-2 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {check.passed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium">
                  {checkLabel(check.id)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {check.current_value}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {check.passed ? (
                <Badge variant="outline" className="text-emerald-700 dark:text-emerald-400">
                  {t('securityBaseline.passed')}
                </Badge>
              ) : check.auto_fixable ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={fixMutation.isPending}
                  onClick={() => fixMutation.mutate(check.id)}
                >
                  <Wrench className="mr-1.5 h-3.5 w-3.5" />
                  {check.zero_downtime
                    ? t('securityBaseline.fixBtn')
                    : t('securityBaseline.fixBtnRestart')}
                </Button>
              ) : check.setup_path ? (
                <Button size="sm" variant="outline" asChild>
                  <Link to={check.setup_path}>
                    {t('securityBaseline.reviewBtn')}
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
