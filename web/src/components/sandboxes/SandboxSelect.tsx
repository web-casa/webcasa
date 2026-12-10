// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Pick one of your sandboxes by its public id. Destroyed sandboxes are left
 * out: nothing can be granted to, or asked as, one of them.
 */
import { useQuery } from '@tanstack/react-query'
import { translate, useI18n, type TranslateFn } from '@/i18n'
import type { SandboxInner } from './helpers'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { namedSandbox } from '@/components/project/settings/internal-access'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** The `Select` value for "no sandbox". */
const NONE = 'none'

function translateSandboxStatus(status: string, t: TranslateFn): string {
  switch (status) {
    case 'stopped':
      return t('sharedWidgets.sandboxSelect.status.stopped')
    case 'suspended':
      return t('sharedWidgets.sandboxSelect.status.suspended')
    case 'creating':
      return t('sharedWidgets.sandboxSelect.status.creating')
    case 'starting':
      return t('sharedWidgets.sandboxSelect.status.starting')
    case 'stopping':
      return t('sharedWidgets.sandboxSelect.status.stopping')
    case 'pending':
      return t('sharedWidgets.sandboxSelect.status.pending')
    case 'failed':
      return t('sharedWidgets.sandboxSelect.status.failed')
    case 'error':
      return t('sharedWidgets.sandboxSelect.status.error')
    case 'paused':
      return t('sharedWidgets.sandboxSelect.status.paused')
    case 'expired':
      return t('sharedWidgets.sandboxSelect.status.expired')
    default:
      return status
  }
}

/** The sandboxes a picker offers, live ones only, newest first as listed. */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with SandboxSelect
export function pickableSandboxes(sandboxes: SandboxInner[]): SandboxInner[] {
  return sandboxes.filter((sandbox) => sandbox.status !== 'destroyed')
}

/** "agent scratchpad · sbx_…", with " · stopped" when it is not running. */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with SandboxSelect
export function formatSandboxOptionLabel(
  sandbox: SandboxInner,
  t: TranslateFn = defaultT
): string {
  const named = namedSandbox(sandbox.name, sandbox.id)
  return sandbox.status === 'running'
    ? named
    : `${named} · ${translateSandboxStatus(sandbox.status, t)}`
}

/** Single-argument English helper safe to pass directly to `Array.map`. */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with SandboxSelect
export function sandboxOptionLabel(sandbox: SandboxInner): string {
  return formatSandboxOptionLabel(sandbox, defaultT)
}

export function SandboxSelect({
  value,
  onValueChange,
  ariaLabel,
  placeholder,
  noneLabel,
  disabled,
  className,
}: {
  /** A sandbox's public id, or `null` for none. */
  value: string | null
  onValueChange: (value: string | null) => void
  ariaLabel: string
  placeholder?: string
  /** Offer "none" with this label. */
  noneLabel?: string
  disabled?: boolean
  className?: string
}) {
  const { t } = useI18n()
  const resolvedPlaceholder =
    placeholder ?? t('sharedWidgets.sandboxSelect.placeholder')
  const sandboxes = useQuery<{ sandboxes: SandboxInner[] }>({
    queryKey: ['sandboxes', { page: 1, page_size: 100 }],
    queryFn: async () => ({ sandboxes: [] }),
    enabled: false,
  })
  const options = pickableSandboxes(sandboxes.data?.sandboxes ?? [])
  const empty = sandboxes.isSuccess && options.length === 0
  return (
    <Select
      value={value ?? (noneLabel ? NONE : '')}
      onValueChange={(next) => onValueChange(next === NONE ? null : next)}
      disabled={disabled || sandboxes.isPending}
    >
      <SelectTrigger aria-label={ariaLabel} className={className}>
        <SelectValue
          placeholder={
            sandboxes.isPending
              ? t('sharedWidgets.sandboxSelect.loading')
              : sandboxes.isError
                ? t('sharedWidgets.sandboxSelect.loadError')
                : empty
                  ? t('sharedWidgets.sandboxSelect.empty')
                  : resolvedPlaceholder
          }
        />
      </SelectTrigger>
      <SelectContent>
        {noneLabel ? <SelectItem value={NONE}>{noneLabel}</SelectItem> : null}
        {options.map((sandbox) => (
          <SelectItem key={sandbox.id} value={sandbox.id}>
            {formatSandboxOptionLabel(sandbox, t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
