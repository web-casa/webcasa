// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { CopyButton } from '@/components/ui/copy-button'
import { useI18n } from '@/i18n'
import type { McpKeyAccess } from '@/lib/mcp-clients'
import { Button } from '@webcasa/ds'
import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { toast } from 'sonner'
import { type Choice, ChoiceList } from './ChoiceList'
import type { McpAccess } from './useMcpAccess'

export function McpServerStep({ mcp }: { mcp: McpAccess }) {
  const { t } = useI18n()

  return (
    <li className="space-y-2">
      <p className="font-medium">{t('welcomeSetup.serverStep.heading')}</p>
      {mcp.mcpState === 'unknown' ? (
        <p className="text-muted-foreground">
          {t('welcomeSetup.serverStep.adminTurnsOn')}
        </p>
      ) : mcp.mcpState === 'loading' ? (
        <p className="text-muted-foreground">
          {t('welcomeSetup.serverStep.checking')}
        </p>
      ) : mcp.mcpState === 'on' ? (
        <p className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Check className="size-4 text-success" aria-hidden />
          {t('welcomeSetup.serverStep.isOn')}
        </p>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="text-muted-foreground sm:flex-1">
            {t('welcomeSetup.serverStep.isOff')}
          </p>
          <Button
            variant="outline"
            busy={mcp.turnOn.isPending}
            busyLabel={t('welcomeSetup.serverStep.turningOn')}
            onClick={() =>
              mcp.turnOn.mutate(
                { mcp_server: { enabled: true, write_enabled: true } },
                {
                  onSuccess: () =>
                    toast.success(t('welcomeSetup.serverStep.turnedOnToast')),
                }
              )
            }
          >
            {t('welcomeSetup.serverStep.turnOn')}
          </Button>
        </div>
      )}
    </li>
  )
}

export function McpKeyStep({
  mcp,
  pasteHint,
}: {
  mcp: McpAccess
  /** Where the key goes, for the line under it. */
  pasteHint: string
}) {
  const { t } = useI18n()
  const keyAccessChoices = useMemo<Choice<McpKeyAccess>[]>(
    () => [
      { id: 'changes', label: t('welcomeSetup.keyAccess.changesLabel') },
      { id: 'read', label: t('welcomeSetup.keyAccess.readLabel') },
    ],
    [t]
  )
  const accessDetail =
    mcp.access === 'changes'
      ? t('welcomeSetup.keyAccess.changesDetail')
      : t('welcomeSetup.keyAccess.readDetail')

  return (
    <li className="space-y-2">
      <p className="font-medium">{t('welcomeSetup.keyStep.heading')}</p>
      {mcp.apiKey ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
            <code className="min-w-0 flex-1 font-mono text-xs [overflow-wrap:anywhere]">
              {mcp.apiKey}
            </code>
            <CopyButton value={mcp.apiKey} />
          </div>
          <p className="text-xs text-muted-foreground">
            {t('welcomeSetup.keyStep.shownOnce', { pasteHint })}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5 sm:max-w-md">
            <ChoiceList
              label={t('welcomeSetup.keyStep.accessLabel')}
              choices={keyAccessChoices}
              value={mcp.access}
              onChange={mcp.setAccess}
              columns={2}
              size="compact"
            />
            <p className="text-xs text-muted-foreground">{accessDetail}</p>
          </div>
          <Button
            variant="outline"
            busy={mcp.createKey.isPending}
            busyLabel={t('welcomeSetup.keyStep.creating')}
            onClick={mcp.create}
          >
            {t('welcomeSetup.keyStep.createKey')}
          </Button>
        </div>
      )}
    </li>
  )
}

/** The error of either step, if any, and the step-up dialog. */
export function McpAccessFooter({ mcp }: { mcp: McpAccess }) {
  return (
    <>
      {mcp.errorMessage && (
        <p className="text-sm text-destructive" role="status">
          {mcp.errorMessage}
        </p>
      )}
      {mcp.verificationDialog}
    </>
  )
}
