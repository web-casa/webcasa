// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { AiHarnessLogo } from '@/components/ui/ai-harness-logo'
import { CopyButton } from '@/components/ui/copy-button'
import {
  directClientEncrypts,
  MCP_APPS,
  type McpAppId,
  mcpAddCommand,
  mcpApp,
  mcpAppSnippet,
} from '@/lib/mcp-clients'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'
import { Callout } from '@temps-sdk/ds'
import { McpAccessFooter, McpKeyStep, McpServerStep } from './McpAccessSteps'
import { formatMcpSetupBlocker, useMcpAccess } from './useMcpAccess'

/**
 * Another app path: Cursor, VS Code, Windsurf and Zed speak MCP over HTTP
 * and run on this computer, so they connect to this console's MCP endpoint
 * themselves, with no extension. The user turns on the MCP server, creates
 * a key, and pastes a settings snippet that already holds it.
 */
export function OtherAppSetup({
  appId,
  onAppChange: setAppId,
}: {
  appId: McpAppId
  onAppChange: (app: McpAppId) => void
}) {
  const { t } = useI18n()
  const origin = window.location.origin
  const app = mcpApp(appId)
  const mcp = useMcpAccess(appId)
  const blocker = formatMcpSetupBlocker(
    mcp.mcpState,
    mcp.apiKey !== null,
    t('welcomeSetup.other.nextCopySettings'),
    t
  )
  const snippet = mcp.apiKey ? mcpAppSnippet(appId, origin, mcp.apiKey) : null
  const command = mcpAddCommand(appId, origin, mcp.access)
  const deployCommand = mcpAddCommand(appId, origin, 'changes', '~/code')

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="other-app">{t('welcomeSetup.other.whichApp')}</Label>
        <Select
          value={appId}
          onValueChange={(value) => {
            if (value === appId) return
            // A key is named for the app it was made for, which is how the
            // step tells that app connected: another app's settings must
            // not carry it, so the new app gets a key of its own.
            mcp.createKey.reset()
            setAppId(value as McpAppId)
          }}
        >
          <SelectTrigger id="other-app" className="w-full sm:w-[240px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MCP_APPS.map((app) => (
              <SelectItem key={app.id} value={app.id}>
                <span className="flex items-center gap-2">
                  <AiHarnessLogo providerId={app.id} size={16} />
                  {app.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!directClientEncrypts(origin) && (
        <Callout
          tone="warning"
          title={t('welcomeSetup.other.unencryptedTitle')}
        >
          {t('welcomeSetup.other.unencryptedBody', { appName: app.name })}
        </Callout>
      )}

      <ol className="space-y-4 text-sm">
        <McpServerStep mcp={mcp} />
        <McpKeyStep mcp={mcp} pasteHint={t('welcomeSetup.other.pasteHint')} />

        <li className="space-y-2">
          <p className="font-medium">
            {t('welcomeSetup.other.step3Heading', { appName: app.name })}
          </p>
          {blocker || !snippet ? (
            <p className="text-muted-foreground" role="status">
              {blocker}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-muted-foreground">
                  {t('welcomeSetup.other.mergeIntoBefore')}{' '}
                  <code className="font-mono [overflow-wrap:anywhere]">
                    {app.settingsFile}
                  </code>
                  {t('welcomeSetup.other.mergeIntoAfter')}
                </p>
                <CopyButton
                  value={snippet}
                  minimal
                  label={t('welcomeSetup.other.copySettings')}
                  className="h-8 rounded-md border px-3"
                >
                  {t('welcomeSetup.other.copySettings')}
                </CopyButton>
              </div>
              <pre
                role="region"
                aria-label={t('welcomeSetup.other.settingsRegionAria', {
                  appName: app.name,
                })}
                tabIndex={0}
                className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs [overflow-wrap:anywhere]"
              >
                {snippet}
              </pre>
              <p className="text-xs text-muted-foreground">
                {t('welcomeSetup.other.plainTextKeyWarning')}
              </p>
            </div>
          )}
          <p className="text-muted-foreground">
            {mcp.access === 'read'
              ? t('welcomeSetup.other.cliReadOnlyHint')
              : t('welcomeSetup.other.cliWriteHint')}
          </p>
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
            <code className="min-w-0 flex-1 font-mono text-xs [overflow-wrap:anywhere]">
              {command}
            </code>
            <CopyButton value={command} />
          </div>
          <p className="text-muted-foreground">
            {t('welcomeSetup.other.deployFolderHint')}
          </p>
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
            <code className="min-w-0 flex-1 font-mono text-xs [overflow-wrap:anywhere]">
              {deployCommand}
            </code>
            <CopyButton value={deployCommand} />
          </div>
        </li>

        <li className="space-y-2">
          <p className="font-medium">{t('welcomeSetup.other.step4Heading')}</p>
          <p className="text-muted-foreground">
            {t('welcomeSetup.other.tryItBody', { appName: app.name })}
          </p>
        </li>
      </ol>

      <McpAccessFooter mcp={mcp} />
    </div>
  )
}
