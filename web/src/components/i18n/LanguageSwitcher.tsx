// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Globe } from 'lucide-react'
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { useI18n, type LocalePreference } from '@/i18n'
import { cn } from '@/lib/utils'

const PREFERENCE_OPTIONS: Array<{
  value: LocalePreference
  labelKey: 'language.auto' | 'language.zhCN' | 'language.en'
  lang?: string
}> = [
  { value: 'auto', labelKey: 'language.auto' },
  { value: 'zh-CN', labelKey: 'language.zhCN', lang: 'zh-CN' },
  { value: 'en', labelKey: 'language.en', lang: 'en' },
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
        <DropdownMenuRadioGroup
          value={preference}
          onValueChange={(value) => {
            if (value === 'auto' || value === 'en' || value === 'zh-CN') {
              setPreference(value)
            }
          }}
        >
          {PREFERENCE_OPTIONS.map((opt) => (
            <DropdownMenuRadioItem key={opt.value} value={opt.value}>
              <span lang={opt.lang}>{t(opt.labelKey)}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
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
  const targetLabel = locale === 'zh-CN' ? 'English' : '简体中文'
  return (
    <button
      type="button"
      onClick={() => setPreference(nextLocale)}
      aria-label={t('language.switchTo', { target: targetLabel })}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs backdrop-blur-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <Globe className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span lang={nextLocale}>{targetLabel}</span>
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
      role="radiogroup"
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
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(opt.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <span lang={opt.lang}>{t(opt.labelKey)}</span>
          </button>
        )
      })}
    </div>
  )
}
