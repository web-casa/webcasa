// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Skeleton } from '@/components/ui/skeleton'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useSettings, useUpdateSettings } from '@/hooks/useSettings'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  buildMcpConnectPrompt,
  connectsDirectly,
  type McpAccess,
  type McpRoute,
} from '@/lib/agent-mcp-connect'
import { canCreateApiKeys, canGrantProjectWrites } from '@/lib/instance-admin'
import { TEMPS_CLI_VERSION } from '@/lib/ai-onboarding'
import { Info, Loader2 } from 'lucide-react'
import { useContext, useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { resolveHandoffOrigin } from './handoff-origin'

/** What the choices above lead to, in one line. */
function routeLine(route: McpRoute, access: McpAccess, t: TranslateFn): string {
  if (route === 'plugin')
    return access === 'write'
      ? t('sharedWidgets.connectAgent.routeLine.pluginWrite')
      : t('sharedWidgets.connectAgent.routeLine.pluginRead')
  return access === 'write'
    ? t('sharedWidgets.connectAgent.routeLine.tempsWrite')
    : t('sharedWidgets.connectAgent.routeLine.tempsRead')
}

/**
 * A prompt that connects the agent it is pasted into: to Temps's MCP server,
 * or to one plugin's tools. Needs no configuration of its own; what is
 * missing on the instance is said here, with the action that fixes it.
 */
export function ConnectAgentPanel({
  plugin,
  aiAccessOff,
  aiAccessUnread,
}: {
  plugin?: string
  /** Shown when the plugin's tools are not allowed yet: how to allow them. */
  aiAccessOff?: ReactNode
  /** Shown when that could not be read: not known is not allowed. */
  aiAccessUnread?: ReactNode
}) {
  const { t } = useI18n()
  const promptId = useId()
  const isAdmin = useIsInstanceAdmin()
  const role = useContext(AuthContext)?.user?.role
  const canCreate = canCreateApiKeys(role)
  const settings = useSettings()
  const updateSettings = useUpdateSettings()
  const [access, setAccess] = useState<McpAccess>('read')
  const [chosenRoute, setRoute] = useState<McpRoute>('temps')
  const accessOptions = useMemo(
    () =>
      [
        {
          value: 'read' as const,
          label: t('sharedWidgets.connectAgent.access.readOnly'),
        },
        {
          value: 'write' as const,
          label: t('sharedWidgets.connectAgent.access.readWrite'),
        },
      ] as const,
    [t]
  )
  const routeOptions = useMemo(
    () =>
      [
        {
          value: 'temps' as const,
          label: t('sharedWidgets.connectAgent.route.temps'),
        },
        {
          value: 'plugin' as const,
          label: t('sharedWidgets.connectAgent.route.plugin'),
        },
      ] as const,
    [t]
  )
  const direct = plugin !== undefined && connectsDirectly(plugin)
  const route = direct ? chosenRoute : 'temps'
  const allowed =
    canCreate && (access === 'read' || canGrantProjectWrites(role))

  const resolved = resolveHandoffOrigin({
    externalUrl: settings.data?.external_url,
    settled: !isAdmin || settings.isSuccess || settings.isError,
    browserOrigin: window.location.origin,
  })
  const prompt = resolved
    ? buildMcpConnectPrompt({
        origin: resolved.origin,
        cliVersion: TEMPS_CLI_VERSION,
        access,
        plugin: plugin ? { name: plugin, route } : undefined,
      })
    : null
  // Only administrators can read it; for anyone else the prompt itself
  // checks and says who turns it on.
  const mcpOff =
    route === 'temps' &&
    settings.data !== undefined &&
    !settings.data.mcp_server?.enabled

  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {direct && (
            <SegmentedControl
              label={t('sharedWidgets.connectAgent.connectionLabel')}
              value={route}
              onValueChange={setRoute}
              options={routeOptions}
            />
          )}
          <SegmentedControl
            label={t('sharedWidgets.connectAgent.accessLabel')}
            value={access}
            onValueChange={setAccess}
            options={accessOptions}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {routeLine(route, access, t)}
          {plugin !== undefined &&
            !direct &&
            ` ${t('sharedWidgets.connectAgent.noDirectPluginNote', { plugin })}`}
        </p>
      </div>

      {canCreate && !allowed && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>
            {t('sharedWidgets.connectAgent.cannotWriteTitle')}
          </AlertTitle>
          <AlertDescription>
            {t('sharedWidgets.connectAgent.cannotWriteDescription')}
          </AlertDescription>
        </Alert>
      )}
      {!canCreate && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>
            {t('sharedWidgets.connectAgent.cannotCreateKeysTitle')}
          </AlertTitle>
          <AlertDescription>
            {t('sharedWidgets.connectAgent.cannotCreateKeysDescription')}
          </AlertDescription>
        </Alert>
      )}
      {mcpOff && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>{t('sharedWidgets.connectAgent.mcpOffTitle')}</AlertTitle>
          <AlertDescription>
            <p>{t('sharedWidgets.connectAgent.mcpOffDescription')}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={updateSettings.isPending}
              onClick={() =>
                updateSettings.mutate(
                  { mcp_server: { enabled: true } },
                  {
                    onSuccess: () =>
                      toast.success(
                        t('sharedWidgets.connectAgent.mcpEnabledToast')
                      ),
                  }
                )
              }
            >
              {updateSettings.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {t('sharedWidgets.connectAgent.turnOn')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {route === 'temps' && aiAccessUnread}
      {route === 'temps' && aiAccessOff && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>
            {t('sharedWidgets.connectAgent.aiAccessOffTitle')}
          </AlertTitle>
          <AlertDescription>{aiAccessOff}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={promptId} className="text-sm font-medium">
            {t('sharedWidgets.connectAgent.pastePromptHeading')}
          </p>
          <CopyButton
            value={prompt ?? ''}
            disabled={!prompt || !allowed}
            label={t('sharedWidgets.connectAgent.copyPrompt')}
            className="h-9 rounded-md bg-primary px-4 text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            {t('sharedWidgets.connectAgent.copyPrompt')}
          </CopyButton>
        </div>
        {prompt ? (
          <pre
            role="region"
            aria-labelledby={promptId}
            tabIndex={0}
            data-testid="connect-agent-prompt"
            className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {prompt}
          </pre>
        ) : (
          <Skeleton className="h-48 w-full" />
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {t('sharedWidgets.connectAgent.cliLoginFootnoteBefore')}{' '}
        <Link to="/settings/keys" className="underline">
          {t('sharedWidgets.connectAgent.apiKeysLink')}
        </Link>
        {t('sharedWidgets.connectAgent.cliLoginFootnoteAfter')}
      </p>
    </div>
  )
}
