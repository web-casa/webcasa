// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { fetchDomainCertificateAudits } from '@/api/pqc'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

export function DomainsPqcShieldBanner() {
  const { t } = useI18n()

  const auditQuery = useQuery({
    queryKey: ['domains-certificate-audit-summary'],
    queryFn: () => fetchDomainCertificateAudits(1, 1),
    staleTime: 60_000,
    retry: false,
  })

  const summary = auditQuery.data?.summary
  if (!summary) return null

  const total = summary.total_domains
  const alerts = summary.action_required_count + summary.attention_count
  const allCompliant = alerts === 0

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2.5 min-w-0">
        {allCompliant ? (
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
        ) : (
          <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {t('domains.pqcShield.title')}
            </span>
            <Badge variant={allCompliant ? 'secondary' : 'destructive'}>
              {allCompliant
                ? t('domains.pqcShield.allReady', { count: String(total) })
                : t('domains.pqcShield.needsAction', { count: String(alerts) })}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('domains.pqcShield.subtitle')}
          </p>
        </div>
      </div>
      <Button size="sm" variant="outline" asChild className="shrink-0">
        <Link to="/settings/pqc">
          {t('domains.pqcShield.openBtn')}
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
        </Link>
      </Button>
    </div>
  )
}
