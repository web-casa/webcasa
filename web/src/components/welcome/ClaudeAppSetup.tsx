// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'
import {
  CLAUDE_EXTENSION_FILENAME,
  buildClaudeExtension,
  extensionCanConnect,
} from '@/lib/claude-extension/extension'
import { Button, Callout } from '@temps-sdk/ds'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { McpAccessFooter, McpKeyStep, McpServerStep } from './McpAccessSteps'
import { formatMcpSetupBlocker, useMcpAccess } from './useMcpAccess'

/** Build the extension for this console and hand it to the browser as a download. */
async function downloadExtension(origin: string): Promise<void> {
  // Loaded on demand: only people installing the extension need its server.
  const [{ default: bridge }, { default: deploy }] = await Promise.all([
    import('@/lib/claude-extension/bridge.cjs?raw'),
    import('@/lib/claude-extension/deploy.cjs?raw'),
  ])
  const bytes = buildClaudeExtension(origin, { bridge, deploy })
  const url = URL.createObjectURL(
    new Blob([bytes as BlobPart], { type: 'application/zip' })
  )
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = CLAUDE_EXTENSION_FILENAME
    link.click()
  } finally {
    // Revoked on the next task, after the click has started the download.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

/**
 * The Claude app path: Claude runs the Temps extension on this computer and
 * it talks to this console's MCP endpoint, so it works where the app's own
 * shell cannot reach (localhost, a tailnet). The user turns on the MCP
 * server, creates a key, installs the extension and tries it. Cowork and
 * Code sessions don't run extensions; `onUseCodingAgent` switches to the
 * coding-agent prompt, which they can use instead.
 */
export function ClaudeAppSetup({
  onUseCodingAgent,
}: {
  onUseCodingAgent?: () => void
}) {
  const { t } = useI18n()
  const origin = window.location.origin
  const mcp = useMcpAccess('claude-app')

  const download = useMutation({
    mutationFn: () => downloadExtension(origin),
    onSuccess: () =>
      toast.success(
        t('welcomeSetup.claude.downloadedToast', {
          filename: CLAUDE_EXTENSION_FILENAME,
        })
      ),
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t('welcomeSetup.claude.buildExtensionFailed')
      ),
  })

  const downloadBlocker = formatMcpSetupBlocker(
    mcp.mcpState,
    mcp.apiKey !== null,
    t('welcomeSetup.claude.nextDownloadExtension'),
    t
  )
  const canConnect = extensionCanConnect(origin)

  return (
    <div className="space-y-4">
      {!canConnect && (
        <Callout
          tone="warning"
          title={t('welcomeSetup.claude.cannotConnectTitle')}
        >
          {t('welcomeSetup.claude.cannotConnectBody')}
        </Callout>
      )}

      <ol className="space-y-4 text-sm">
        <McpServerStep mcp={mcp} />
        <McpKeyStep mcp={mcp} pasteHint={t('welcomeSetup.claude.pasteHint')} />

        <li className="space-y-2">
          <p className="font-medium">{t('welcomeSetup.claude.step3Heading')}</p>
          <Button
            variant="outline"
            busy={download.isPending}
            busyLabel={t('welcomeSetup.claude.building')}
            aria-disabled={downloadBlocker !== null || undefined}
            aria-describedby={
              downloadBlocker ? 'claude-app-download-blocker' : undefined
            }
            onClick={() => !downloadBlocker && download.mutate()}
          >
            {t('welcomeSetup.claude.downloadButton', {
              filename: CLAUDE_EXTENSION_FILENAME,
            })}
          </Button>
          {downloadBlocker && (
            <p
              id="claude-app-download-blocker"
              className="text-muted-foreground"
              role="status"
            >
              {downloadBlocker}
            </p>
          )}
          <ul
            className="list-disc space-y-1 pl-5 text-muted-foreground"
            aria-label={t('welcomeSetup.claude.installListAria')}
          >
            <li>
              {t('welcomeSetup.claude.installStep1Before')}{' '}
              <code className="font-mono">{CLAUDE_EXTENSION_FILENAME}</code>
              {t('welcomeSetup.claude.installStep1After')}
            </li>
            <li>{t('welcomeSetup.claude.installStep2')}</li>
            <li>
              {t('welcomeSetup.claude.installStep3Before')}{' '}
              <code className="font-mono [overflow-wrap:anywhere]">
                {origin}
              </code>
              {t('welcomeSetup.claude.installStep3After')}
            </li>
            <li>{t('welcomeSetup.claude.installStep4')}</li>
          </ul>
        </li>

        <li className="space-y-2">
          <p className="font-medium">{t('welcomeSetup.claude.step4Heading')}</p>
          <p className="text-muted-foreground">
            {t('welcomeSetup.claude.tryItBody')}
          </p>
          <p className="text-muted-foreground">
            {t('welcomeSetup.claude.coworkNote')}{' '}
            {onUseCodingAgent && (
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={onUseCodingAgent}
              >
                {t('welcomeSetup.claude.showCodingAgentPrompt')}
              </Button>
            )}
          </p>
        </li>
      </ol>

      <McpAccessFooter mcp={mcp} />
    </div>
  )
}
