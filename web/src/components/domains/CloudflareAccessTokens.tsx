// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TimeAgo } from '@/components/utils/TimeAgo'
import {
  deleteBlockedReason,
  keysLabel,
  protectsLabel,
} from '@/lib/cloudflare-access'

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
  const blocked = deleteBlockedReason(provider.addresses)
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">{provider.name}</p>
        <p className="text-xs text-muted-foreground">
          {provider.team_domain ?? provider.account_id} ·{' '}
          {protectsLabel(provider.addresses)} · {keysLabel(provider.key_count)}
          {provider.keys_fetched_at ? (
            <>
              {' '}
              · updated <TimeAgo date={provider.keys_fetched_at} />
            </>
          ) : null}
        </p>
      </div>
      {canManage ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={Boolean(blocked)}
          title={blocked ?? 'Remove token'}
          onClick={() => onDelete(provider)}
        >
          <Trash2 className="h-4 w-4" />
          <span className="sr-only">Delete</span>
        </Button>
      ) : null}
    </div>
  )
}

export function CloudflareAccessTokens(_props: { canManage: boolean }) {
  return null
}
