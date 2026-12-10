// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { createApiKeyMutation } from '@/api/client/@tanstack/react-query.gen'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n, type TranslateFn } from '@/i18n'
import { invalidateApiKeyQueries } from '@/lib/api-key-queries'
import { problemDetail } from '@/lib/api-problem'
import { MCP_KEY_ROLES, type McpKeyAccess, mcpKeyName } from '@/lib/mcp-clients'
import { sensitiveActionErrorMessage } from '@/lib/sensitiveActionProblem'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import type { McpServerState } from './agents'

export type McpAccessFailure =
  | { kind: 'server'; detail: string }
  | { kind: 'fallback'; fallbackKey: 'welcomeSetup.genericError' }

/**
 * Localized equivalent of `mcpSetupBlocker`: preserves the exact gating rules
 * (server on + key created) while letting both setup paths translate cleanly.
 */
export function formatMcpSetupBlocker(
  mcp: McpServerState,
  keyCreated: boolean,
  next: string,
  t: TranslateFn
): string | null {
  if (mcp === 'loading') return t('welcomeSetup.blockerChecking')
  if (mcp === 'off' && !keyCreated) {
    return t('welcomeSetup.blockerTurnOnAndCreateKey', { next })
  }
  if (mcp === 'off') return t('welcomeSetup.blockerTurnOn', { next })
  if (!keyCreated) return t('welcomeSetup.blockerCreateKey', { next })
  return null
}

/**
 * What every MCP app needs before it can connect: the MCP server on, and a
 * key of its own. `client` names the key (`mcp-<client>-<time>`).
 */
export function useMcpAccess(client: string) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const settings = useSettingsPage()
  const turnOn = useUpdateSettings()
  const [access, setAccess] = useState<McpKeyAccess>('changes')
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  const createKey = useMutation({
    ...createApiKeyMutation(),
    meta: { errorTitle: t('welcomeSetup.createKeyFailed') },
    onSuccess: async () => {
      await invalidateApiKeyQueries(queryClient)
      toast.success(t('welcomeSetup.keyCreated'))
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => createKey.mutate(variables)))
        return
      toast.error(
        sensitiveActionErrorMessage(error, t('welcomeSetup.createKeyFailed'))
      )
    },
  })

  const mcpState: McpServerState = settings.error
    ? 'unknown'
    : !settings.data
      ? 'loading'
      : settings.data.mcp_server?.enabled === true
        ? 'on'
        : 'off'

  const rawError = createKey.error ?? turnOn.error
  const serverDetail = rawError ? problemDetail(rawError, '') : ''
  const failure: McpAccessFailure | null = rawError
    ? serverDetail
      ? { kind: 'server', detail: serverDetail }
      : { kind: 'fallback', fallbackKey: 'welcomeSetup.genericError' }
    : null
  const errorMessage = failure
    ? failure.kind === 'server'
      ? failure.detail
      : t(failure.fallbackKey)
    : null

  return {
    mcpState,
    turnOn,
    access,
    setAccess,
    createKey,
    create: () =>
      createKey.mutate({
        body: {
          name: mcpKeyName(client, new Date()),
          role_type: MCP_KEY_ROLES[access],
          expires_at: null,
          permissions: null,
        },
      }),
    apiKey: createKey.data?.api_key ?? null,
    error: rawError,
    failure,
    errorMessage,
    verificationDialog,
  }
}

export type McpAccess = ReturnType<typeof useMcpAccess>
