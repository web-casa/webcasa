// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { FormControl, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

interface ServiceBooleanParamControlProps {
  id: string
  label: string
  description?: string
  required?: boolean
  defaultBoolean?: boolean
  mode: 'create' | 'edit'
  value: boolean | undefined
  onChange: (next: boolean | undefined) => void
}

/**
 * Tri-state segmented control (`Default / On / Off`) for service boolean
 * parameters so users can directly set `false`, `true`, or revert to `undefined`
 * in a single click even when the schema default is `true`.
 */
export function ServiceBooleanParamControl({
  id,
  label,
  description,
  required,
  defaultBoolean,
  mode,
  value,
  onChange,
}: ServiceBooleanParamControlProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'

  const options: Array<{
    key: 'default' | 'true' | 'false'
    label: string
    value: boolean | undefined
  }> = [
    ...(!required
      ? [
          {
            key: 'default' as const,
            label: isZh ? '默认' : 'Default',
            value: undefined,
          },
        ]
      : []),
    {
      key: 'true',
      label: isZh ? '开启' : 'On',
      value: true,
    },
    {
      key: 'false',
      label: isZh ? '关闭' : 'Off',
      value: false,
    },
  ]

  const defaultHint =
    defaultBoolean === true
      ? isZh
        ? '默认：开启'
        : 'Default: On'
      : defaultBoolean === false
        ? isZh
          ? '默认：关闭'
          : 'Default: Off'
        : mode === 'create'
          ? isZh
            ? '未设置（将使用服务端默认）'
            : 'Unset (uses server default)'
          : isZh
            ? '未设置（将保留服务端默认）'
            : 'Unset (keeps server default)'

  return (
    <FormItem className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-0.5 min-w-0">
        <FormLabel id={`${id}-label`}>
          {label}
          {required && <span className="text-destructive">*</span>}
        </FormLabel>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
        {value === undefined && (
          <p className="text-xs text-muted-foreground">{defaultHint}</p>
        )}
        <FormMessage />
      </div>
      <FormControl>
        <div
          id={id}
          role="group"
          aria-labelledby={`${id}-label`}
          className="inline-flex shrink-0 items-center self-start rounded-md border bg-muted/40 p-0.5 sm:self-center"
        >
          {options.map((opt) => {
            const active = value === opt.value
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(opt.value)}
                className={cn(
                  'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </FormControl>
    </FormItem>
  )
}
