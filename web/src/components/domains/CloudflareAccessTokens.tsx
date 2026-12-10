// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n } from '@/i18n'

export interface AccessProviderResponse {
  id: number
  name: string
  account_id: string
  api_token: string
  team_domain?: string | null
  addresses: number
  key_count: number
  keys_fetched_at?: string | null
  created_at: string
}

export function SavedAccessToken({
  provider,
  canManage,
  onDelete,
}: {
  provider: AccessProviderResponse
  canManage: boolean
  onDelete: (provider: AccessProviderResponse) => void
}) {
  const { t, tPlural, formatNumber } = useI18n()
  const protectsText =
    provider.addresses === 0
      ? t('cfTokens.protects.none')
      : tPlural(
          provider.addresses,
          'cfTokens.protects.one',
          'cfTokens.protects.other',
          { count: formatNumber(provider.addresses) }
        )
  const blocked =
    provider.addresses === 0
      ? null
      : tPlural(
          provider.addresses,
          'cfTokens.deleteBlocked.one',
          'cfTokens.deleteBlocked.other',
          { protects: protectsText }
        )
  const keysText = !provider.keys_fetched_at
    ? t('cfTokens.keys.notFetched')
    : tPlural(provider.key_count, 'cfTokens.keys.one', 'cfTokens.keys.other', {
        count: formatNumber(provider.key_count),
      })

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">{provider.name}</p>
        <p className="text-xs text-muted-foreground">
          {provider.team_domain ?? provider.account_id} · {protectsText} ·{' '}
          {keysText}
          {provider.keys_fetched_at ? (
            <>
              {' '}
              · {t('cfTokens.updated')}{' '}
              <TimeAgo date={provider.keys_fetched_at} />
            </>
          ) : null}
        </p>
      </div>
      {canManage ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={Boolean(blocked)}
          title={blocked ?? t('cfTokens.removeToken')}
          onClick={() => onDelete(provider)}
        >
          <Trash2 className="h-4 w-4" />
          <span className="sr-only">{t('common.delete')}</span>
        </Button>
      ) : null}
    </div>
  )
}

export function CloudflareAccessTokens(_props: { canManage: boolean }) {
  return null
}
