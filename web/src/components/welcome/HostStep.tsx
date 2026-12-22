// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Link } from 'react-router'
import type { HostFacts } from '@/api/client/types.gen'
import { Skeleton } from '@/components/ui/skeleton'
import { problemDetail } from '@/lib/api-problem'
import { useI18n } from '@/i18n'
import { Button, Callout } from '@webcasa/ds'
import { busyPorts, hostRows } from './host'

export function HostStep({
  facts,
  isPending,
  error,
  onRecheck,
  rechecking,
  onContinue,
  saving,
}: {
  facts: HostFacts | undefined
  isPending: boolean
  error: unknown
  onRecheck: () => void
  rechecking: boolean
  onContinue: () => void
  saving: boolean
}) {
  const { t } = useI18n()
  if (isPending) {
    return (
      <div
        className="space-y-3"
        role="status"
        aria-label={t('welcome.readingMachineAria')}
      >
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    )
  }
  if (error || !facts) {
    return (
      <Callout tone="error" title={t('welcome.readMachineErrorTitle')}>
        {problemDetail(error, t('welcome.readMachineHostFallback'))}
      </Callout>
    )
  }
  const rows = hostRows(facts, t)
  const localWorkloadsDisabled = facts.local_workloads_enabled === false
  const dockerDown = !localWorkloadsDisabled && !facts.docker.running
  const tlsDisabled = facts.tls_listener_enabled === false
  const busy = busyPorts(facts)
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
        {facts.hostname
          ? t('welcome.hostHeadingNamed', { hostname: facts.hostname })
          : t('welcome.hostHeadingGeneric')}
      </h2>
      {localWorkloadsDisabled && (
        <Callout
          tone="info"
          title={t('welcome.host.controlPlaneModeTitle')}
        >
          <p>{t('welcome.host.controlPlaneModeNote')}</p>
          <div className="mt-3">
            <Button asChild size="sm" variant="outline">
              <Link to="/servers/ssh">
                {t('welcome.host.addSshServerAction')}
              </Link>
            </Button>
          </div>
        </Callout>
      )}
      {tlsDisabled && (
        <Callout tone="warning" title={t('welcome.host.tlsListenerDisabledTitle')}>
          {busy.length > 0
            ? t('welcome.host.tlsListenerDisabledWithBusyNote', {
                ports: busy.join(t('welcome.host.portsJoiner')),
              })
            : t('welcome.host.tlsListenerDisabledNote')}
        </Callout>
      )}
      <dl className="divide-y rounded-lg border">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-[12rem_1fr] sm:gap-4"
          >
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="min-w-0 text-sm">
              <span
                className={
                  row.tone === 'error'
                    ? 'font-medium text-destructive'
                    : row.tone === 'warning'
                      ? 'font-medium text-warning-strong'
                      : row.tone === 'ok'
                        ? 'font-medium text-success-strong'
                        : 'font-medium'
                }
              >
                {row.value}
              </span>
              {row.note ? (
                <span className="mt-1 block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {row.note}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          busy={saving}
          busyLabel={t('welcome.saving')}
          // Wired, not disabled: it stays focusable and says why below.
          aria-disabled={dockerDown || undefined}
          aria-describedby={dockerDown ? 'host-blocked' : undefined}
          onClick={() => !dockerDown && !saving && onContinue()}
        >
          {t('common.continue')}
        </Button>
        <Button
          variant="outline"
          busy={rechecking}
          busyLabel={t('welcome.checking')}
          onClick={onRecheck}
        >
          {t('welcome.checkAgain')}
        </Button>
        {dockerDown && (
          <p id="host-blocked" className="text-sm text-muted-foreground">
            {t('welcome.startDockerFirst')}
          </p>
        )}
      </div>
    </div>
  )
}
