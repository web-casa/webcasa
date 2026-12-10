// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useId } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { ImportPlan } from './import-outcome'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n'

interface StartChoiceProps {
  notice: string | null | undefined
  start: boolean
  onStartChange: (start: boolean) => void
  /** The import is running: what it was asked for can no longer change. */
  disabled?: boolean
}

/** Says that the import starts the application, and lets it not do that. */
export function StartChoice({
  notice,
  start,
  onStartChange,
  disabled = false,
}: StartChoiceProps) {
  const { t } = useI18n()
  const checkboxId = useId()
  return (
    <Alert variant={start ? 'warning' : 'default'}>
      <TriangleAlert className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>
        {start
          ? t('importPlan.startChoice.willStartTitle')
          : t('importPlan.startChoice.willNotStartTitle')}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <p>
          {start
            ? notice || t('importPlan.startChoice.fallbackNotice')
            : t('importPlan.startChoice.notStartDescription')}
        </p>
        <div className="flex items-center gap-2">
          <Checkbox
            id={checkboxId}
            checked={!start}
            disabled={disabled || (start && !notice)}
            onCheckedChange={(checked) => onStartChange(checked !== true)}
          />
          <Label htmlFor={checkboxId}>
            {t('importPlan.startChoice.checkboxLabel')}
          </Label>
        </div>
        {!notice && <p>{t('importPlan.startChoice.unsupportedNotice')}</p>}
      </AlertDescription>
    </Alert>
  )
}

/** Sibling workloads and domains the plan leaves out, by name. */
export function LeftOut({
  plan,
}: {
  plan: Pick<ImportPlan, 'not_imported' | 'excluded_domains'>
}) {
  const { t } = useI18n()
  const workloads = plan.not_imported ?? []
  const domains = plan.excluded_domains ?? []
  return (
    <>
      {workloads.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {t('importPlan.leftOut.workloadsTitle', {
                count: workloads.length,
              })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {workloads.map((workload) => (
                <li
                  key={workload.workload_id ?? workload.name}
                  className="space-y-1 py-3 first:pt-0 last:pb-0"
                >
                  <p className="break-words text-sm font-medium">
                    {workload.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {workload.reason}. {workload.how_to_move}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {domains.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {t('importPlan.leftOut.domainsTitle', { count: domains.length })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {domains.map((domain) => (
                <li
                  key={`${domain.domain} ${domain.reason}`}
                  className="space-y-1 py-3 first:pt-0 last:pb-0"
                >
                  <p className="break-all text-sm font-medium">
                    {domain.domain}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {domain.reason}.
                    {domain.what_to_do ? ` ${domain.what_to_do}.` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  )
}
