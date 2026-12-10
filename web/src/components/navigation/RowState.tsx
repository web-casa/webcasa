// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  useI18n,
  type Locale,
  type TranslateFn,
  type TranslationKey,
} from '@/i18n'
import type { TreeState } from '@/lib/entity-tree'
import { cn } from '@/lib/utils'

const TROUBLE_TEXT = {
  warn: 'text-[color:var(--status-warn-fg)]',
  bad: 'text-[color:var(--status-bad-fg)]',
} as const

const STATE_LABEL_KEYS: Record<string, TranslationKey> = {
  healthy: 'navShared.state.healthy',
  unhealthy: 'navShared.state.unhealthy',
  degraded: 'navShared.state.degraded',
  down: 'navShared.state.down',
  'not deployed': 'navShared.state.notDeployed',
  running: 'navShared.state.running',
  failed: 'navShared.state.failed',
  starting: 'navShared.state.starting',
  stopped: 'navShared.state.stopped',
  active: 'navShared.state.active',
  'renewal failed': 'navShared.state.renewalFailed',
  pending: 'navShared.state.pending',
  conflict: 'navShared.state.conflict',
  draining: 'navShared.state.draining',
  drained: 'navShared.state.drained',
  offline: 'navShared.state.offline',
}

function localizeRowStateLabel(
  label: string,
  locale: Locale,
  t: TranslateFn
): string {
  if (locale === 'en') return label
  const normalized = label.trim().toLowerCase()
  const directKey = STATE_LABEL_KEYS[normalized]
  if (directKey) return t(directKey)
  const counted = /^(\d+)\s+(.+)$/.exec(normalized)
  if (counted) {
    const stateKey = STATE_LABEL_KEYS[counted[2]]
    if (stateKey) {
      return t('navShared.state.counted', {
        count: counted[1],
        label: t(stateKey),
      })
    }
  }
  return label
}

/**
 * A row's state. Working and idle are a quiet dot, filled or hollow, so the
 * name keeps the row; trouble is said in a word, read and not guessed from
 * a colour.
 */
export function RowState({ state }: { state: TreeState | undefined }) {
  const { locale, t } = useI18n()
  if (!state) return null
  const label = localizeRowStateLabel(state.label, locale, t)
  if (state.tone === 'ok' || state.tone === 'idle')
    return (
      <span
        title={label}
        className={cn(
          'ml-auto size-1.5 shrink-0 rounded-full',
          state.tone === 'ok'
            ? 'bg-emerald-500'
            : 'border border-muted-foreground/60'
        )}
      >
        <span className="sr-only">{label}</span>
      </span>
    )
  return (
    <span
      className={cn(
        'ml-auto shrink-0 text-xs font-medium',
        TROUBLE_TEXT[state.tone]
      )}
    >
      {label}
    </span>
  )
}
