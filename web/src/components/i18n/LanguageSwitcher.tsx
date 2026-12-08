// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Check, Globe } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { useI18n, type LocalePreference } from '@/i18n'
import { cn } from '@/lib/utils'

const PREFERENCE_OPTIONS: Array<{
  value: LocalePreference
  labelKey: 'language.auto' | 'language.zhCN' | 'language.en'
}> = [
  { value: 'auto', labelKey: 'language.auto' },
  { value: 'zh-CN', labelKey: 'language.zhCN' },
  { value: 'en', labelKey: 'language.en' },
]

/**
 * Dropdown submenu placed inside the Sidebar user menu alongside Theme.
 */
export function LanguageMenuSub() {
  const { preference, setPreference, t } = useI18n()
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Globe className="mr-2 h-4 w-4" />
        <span>{t('language.label')}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {PREFERENCE_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            onClick={() => setPreference(opt.value)}
          >
            <span className="flex-1">{t(opt.labelKey)}</span>
            {preference === opt.value && <Check className="ml-2 h-4 w-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

/**
 * Compact one-click toggle pill for unauthenticated auth screens (Login, etc.).
 */
export function LanguageTogglePill({ className }: { className?: string }) {
  const { locale, setPreference, t } = useI18n()
  const nextLocale = locale === 'zh-CN' ? 'en' : 'zh-CN'
  return (
    <button
      type="button"
      onClick={() => setPreference(nextLocale)}
      aria-label={t('language.switchAria')}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs backdrop-blur-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <Globe className="size-3.5 shrink-0 text-muted-foreground" />
      <span>{locale === 'zh-CN' ? 'English' : '简体中文'}</span>
    </button>
  )
}

/**
 * 3-option segmented selector for the Account preferences section.
 */
export function LanguagePreferenceControl({
  className,
}: {
  className?: string
}) {
  const { preference, setPreference, t } = useI18n()
  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-1',
        className
      )}
    >
      {PREFERENCE_OPTIONS.map((opt) => {
        const active = preference === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => setPreference(opt.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t(opt.labelKey)}
          </button>
        )
      })}
    </div>
  )
}
