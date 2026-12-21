// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ReactNode } from 'react'
import { WebCasaMark } from '@/components/brand/WebCasaMark'
import { LanguageTogglePill } from '@/components/i18n/LanguageSwitcher'
import { useI18n, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'

const HERO_HIGHLIGHTS: ReadonlyArray<{
  index: string
  titleKey: TranslationKey
  descKey: TranslationKey
}> = [
  {
    index: '01',
    titleKey: 'auth.heroFeature1Title',
    descKey: 'auth.heroFeature1Desc',
  },
  {
    index: '02',
    titleKey: 'auth.heroFeature2Title',
    descKey: 'auth.heroFeature2Desc',
  },
  {
    index: '03',
    titleKey: 'auth.heroFeature3Title',
    descKey: 'auth.heroFeature3Desc',
  },
]

export interface AuthSplitLayoutProps {
  children: ReactNode
  /** Optional width class for the centered right-column form container (defaults to `max-w-[360px]`). */
  maxWidthClassName?: string
}

/**
 * 2/3 architectural showcase + 1/3 borderless form panel layout for
 * unauthenticated Web.Casa screens.
 */
export function AuthSplitLayout({
  children,
  maxWidthClassName,
}: AuthSplitLayoutProps) {
  const { t } = useI18n()

  return (
    <div
      data-testid="auth-split-layout"
      className="grid min-h-dvh w-full bg-background lg:grid-cols-12"
    >
      <aside
        data-testid="auth-hero-panel"
        className="relative hidden min-w-0 flex-col justify-between overflow-hidden bg-[#0b0d12] text-white lg:col-span-8 lg:flex"
      >
        <img
          src="/auth-hero.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b10]/95 via-[#090b10]/40 to-[#090b10]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090b10]/80 via-[#090b10]/25 to-transparent"
        />

        <div className="relative z-10 flex items-center gap-3 px-10 pt-10 xl:px-14 xl:pt-12">
          <WebCasaMark className="size-9 rounded-lg border-white/15 bg-white/[0.06] shadow-none" />
          <div className="flex flex-col">
            <span className="text-base font-semibold leading-tight tracking-tight text-white">
              Web.Casa
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
              {t('auth.controlPlane')}
            </span>
          </div>
        </div>

        <div className="relative z-10 px-10 pb-10 xl:px-14 xl:pb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8fa4ff]">
            {t('auth.heroEyebrow')}
          </p>
          <h2 className="mt-3 max-w-2xl text-balance text-3xl font-semibold leading-[1.15] tracking-[-0.025em] text-white xl:text-4xl">
            {t('auth.heroTitle')}
          </h2>
          <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-white/70 xl:text-[15px]">
            {t('auth.heroSubtitle')}
          </p>

          <dl className="mt-8 grid max-w-2xl grid-cols-3 gap-6 border-t border-white/12 pt-6">
            {HERO_HIGHLIGHTS.map((item) => (
              <div key={item.index} className="min-w-0 space-y-1.5">
                <dt className="space-y-1.5">
                  <span className="block font-mono text-[11px] tabular-nums text-[#8fa4ff]">
                    {item.index}
                  </span>
                  <span className="block text-sm font-medium leading-snug text-white">
                    {t(item.titleKey)}
                  </span>
                </dt>
                <dd className="text-xs leading-relaxed text-white/65">
                  {t(item.descKey)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      <main
        data-testid="auth-form-panel"
        className="relative flex min-h-dvh min-w-0 flex-col bg-background lg:col-span-4 lg:border-l lg:border-border"
      >
        <div className="flex items-center justify-between px-6 pt-5 sm:px-8 lg:justify-end">
          <div className="flex items-center gap-2.5 lg:hidden">
            <WebCasaMark className="size-8 rounded-lg" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold leading-tight tracking-tight">
                Web.Casa
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {t('auth.controlPlane')}
              </span>
            </div>
          </div>
          <LanguageTogglePill />
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:px-8 xl:px-12">
          <div
            className={cn(
              'wc-enter w-full',
              maxWidthClassName ?? 'max-w-[360px]'
            )}
          >
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
