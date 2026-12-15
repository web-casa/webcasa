// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ConnectAgentPanel } from '@/components/agent-handoff/ConnectAgentPanel'
import { McpDiagnosticsCard } from '@/components/settings/McpDiagnosticsCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { CodeTabs, type CodeExample } from '@/components/ui/code-tabs'
import { CopyButton } from '@/components/ui/copy-button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { ReadFailure } from '@/components/ui/read-failure'
import { isForbiddenRead } from '@/lib/read-failure'
import { useQueryClient } from '@tanstack/react-query'
import { Bot, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

/**
 * MCP endpoints are mounted at the server root (not under /api), same as the
 * CLI's mcp command family -- see apps/webcasa-cli/src/commands/mcp/index.ts.
 * external_url is the operator-declared public address; fall back to the
 * origin this page itself was loaded from for local/dev instances that never
 * set it.
 */
function mcpBaseUrl(externalUrl: string | null | undefined): string {
  return externalUrl || window.location.origin
}

/** Mirrors CLIENT_ADAPTERS in apps/webcasa-cli/src/commands/mcp/clients/index.ts. */
const MCP_CLIENTS: { id: string; label: string }[] = [
  { id: 'claude-code', label: 'Claude Code' },
  { id: 'claude-desktop', label: 'Claude Desktop' },
  { id: 'codex', label: 'Codex' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'vscode', label: 'VS Code' },
  { id: 'windsurf', label: 'Windsurf' },
  { id: 'zed', label: 'Zed' },
]

/**
 * Pins --url to this instance so the copied command is self-contained --
 * without it, `mcp add` falls back to whatever CLI context happens to be
 * active on the operator's machine, which silently may not be this instance
 * at all (e.g. they're also logged into a production server elsewhere).
 */
function connectExamples(baseUrl: string): CodeExample[] {
  return MCP_CLIENTS.map((c) => ({
    id: c.id,
    label: c.label,
    language: 'bash',
    code: `bunx @webcasa/cli mcp add ${c.id} --url ${baseUrl}`,
  }))
}

export function McpServerCard() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()
  const updateSettings = useUpdateSettings()
  const [connectClientId, setConnectClientId] = useState(MCP_CLIENTS[0].id)

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (error || !settings) {
    return (
      <Card>
        <CardContent>
          <ReadFailure
            resource={t('settingsMcp.resource')}
            error={error}
            onRetry={isForbiddenRead(error) ? undefined : () => void refetch()}
          />
        </CardContent>
      </Card>
    )
  }

  const enabled = settings.mcp_server?.enabled ?? false
  const writeEnabled = settings.mcp_server?.write_enabled ?? false
  const baseUrl = mcpBaseUrl(settings.external_url)

  const onCheckedChange = (checked: boolean) => {
    updateSettings.mutate(
      {
        mcp_server: {
          enabled: checked,
          write_enabled: writeEnabled,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            checked
              ? t('settingsMcp.toastEnabled')
              : t('settingsMcp.toastDisabled')
          )
          void queryClient.invalidateQueries({ queryKey: ['mcp-diagnostics'] })
        },
      }
    )
  }

  const onWriteEnabledChange = (checked: boolean) => {
    updateSettings.mutate(
      {
        mcp_server: {
          enabled,
          write_enabled: checked,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            checked
              ? t('settingsMcp.toastWriteEnabled')
              : t('settingsMcp.toastWriteDisabled')
          )
          void queryClient.invalidateQueries({ queryKey: ['mcp-diagnostics'] })
        },
      }
    )
  }

  const activeClientLabel =
    MCP_CLIENTS.find((c) => c.id === connectClientId)?.label ?? ''

  return (
    <div className="space-y-4">
      <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <Label htmlFor="mcp-server-enabled" className="text-sm">
              {t('settingsMcp.enableLabel')}
            </Label>
            <p className="text-xs text-muted-foreground max-w-prose">
              {t('settingsMcp.enableDesc')}
            </p>
          </div>
          <Switch
            id="mcp-server-enabled"
            checked={enabled}
            disabled={updateSettings.isPending}
            onCheckedChange={onCheckedChange}
          />
        </div>

        <div className="flex items-start justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <Label htmlFor="mcp-server-write-enabled" className="text-sm">
              {t('settingsMcp.writeEnableLabel')}
            </Label>
            <p className="text-xs text-muted-foreground max-w-prose">
              {t('settingsMcp.writeEnablePrefix')}
              <code className="px-1 py-0.5 bg-muted rounded text-xs">
                ?write=1
              </code>
              {t('settingsMcp.writeEnableMiddle')}
              <code className="px-1 py-0.5 bg-muted rounded text-xs">
                webcasa_write
              </code>
              ,{' '}
              <code className="px-1 py-0.5 bg-muted rounded text-xs">
                webcasa_memory_record
              </code>
              ,{' '}
              <code className="px-1 py-0.5 bg-muted rounded text-xs">
                webcasa_ssh_request_action
              </code>
              {t('settingsMcp.writeEnableSuffix')}
            </p>
          </div>
          <Switch
            id="mcp-server-write-enabled"
            checked={writeEnabled}
            disabled={!enabled || updateSettings.isPending}
            onCheckedChange={onWriteEnabledChange}
          />
        </div>

        {enabled ? (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label className="text-sm">
                {t('settingsMcp.endpointLabel')}
              </Label>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">
                  {baseUrl}/mcp
                </code>
                <CopyButton
                  value={`${baseUrl}/mcp`}
                  minimal
                  label={t('settingsMcp.copyEndpoint')}
                  className="shrink-0"
                />
              </div>
            </div>
            <ConnectAgentPanel />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm">
                  {t('settingsMcp.directHttpLabel')}
                </Label>
                <CopyButton
                  value={JSON.stringify(
                    {
                      mcpServers: {
                        webcasa: {
                          type: 'http',
                          url: `${baseUrl}/mcp${writeEnabled ? '?write=1' : ''}`,
                          headers: {
                            Authorization: 'Bearer <YOUR_API_KEY>',
                          },
                        },
                      },
                    },
                    null,
                    2
                  )}
                  minimal
                  label={t('settingsMcp.copyDirectHttp')}
                  className="shrink-0"
                />
              </div>
              <pre
                tabIndex={0}
                className="overflow-x-auto rounded bg-muted p-2.5 text-xs font-mono leading-relaxed"
              >
                {JSON.stringify(
                  {
                    mcpServers: {
                      webcasa: {
                        type: 'http',
                        url: `${baseUrl}/mcp${writeEnabled ? '?write=1' : ''}`,
                        headers: {
                          Authorization: 'Bearer <YOUR_API_KEY>',
                        },
                      },
                    },
                  },
                  null,
                  2
                )}
              </pre>
              <p className="text-xs text-muted-foreground">
                {t('settingsMcp.directHttpHint')}
              </p>
            </div>
            <div className="space-y-1">
              <Label className="text-sm">
                {t('settingsMcp.runYourselfLabel')}
              </Label>
              <CodeTabs
                value={connectClientId}
                onValueChange={setConnectClientId}
                examples={connectExamples(baseUrl)}
                showLineNumbers={false}
              />
              <p className="text-xs text-muted-foreground">
                {t('settingsMcp.installerHintPrefix', {
                  client: activeClientLabel,
                })}
                <code className="px-1 py-0.5 bg-muted rounded text-xs">
                  --url
                </code>
                {t('settingsMcp.installerHintSuffix')}
              </p>
            </div>
            <div className="space-y-2 rounded-md bg-muted/40 p-3">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('settingsMcp.toolsHeading')}
              </Label>
              <div className="grid gap-1.5 text-xs sm:grid-cols-2">
                <div>
                  <code>webcasa_project_diagnose</code> —{' '}
                  {t('settingsMcp.toolDiagnoseDesc')}
                </div>
                <div>
                  <code>webcasa_verify_production</code> —{' '}
                  {t('settingsMcp.toolVerifyDesc')}
                </div>
                <div>
                  <code>webcasa_deploy_plan</code> —{' '}
                  {t('settingsMcp.toolDeployPlanDesc')}
                </div>
                <div>
                  <code>webcasa_memory_search</code> /{' '}
                  <code>webcasa_memory_record</code> —{' '}
                  {t('settingsMcp.toolMemoryDesc')}
                </div>
                <div>
                  <code>webcasa_ssh_list_servers</code> /{' '}
                  <code>webcasa_ssh_inspect_server</code> —{' '}
                  {t('settingsMcp.toolSshReadDesc')}
                </div>
                <div>
                  <code>webcasa_ssh_request_action</code> —{' '}
                  {t('settingsMcp.toolSshActionDesc')}
                </div>
              </div>
            </div>
            <a
              href={
                locale === 'zh-CN'
                  ? 'https://web.casa/zh/docs/ai-mcp/connecting-clients/'
                  : 'https://web.casa/en/docs/ai-mcp/connecting-clients/'
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              {t('settingsMcp.fullSetupGuide')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ) : (
          <Alert>
            <Bot className="h-4 w-4" />
            <AlertTitle>{t('settingsMcp.offTitle')}</AlertTitle>
            <AlertDescription>
              {t('settingsMcp.offDescPrefix')}
              <code className="px-1 py-0.5 bg-muted rounded text-xs">
                bunx @webcasa/cli mcp add --url {baseUrl}
              </code>
              {t('settingsMcp.offDescSuffix')}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
      </Card>
      <McpDiagnosticsCard baseUrl={baseUrl} />
    </div>
  )
}
