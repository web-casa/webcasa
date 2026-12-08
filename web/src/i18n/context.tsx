// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { DsLocaleProvider } from '@temps-sdk/ds'
import {
  formatLocalizedDate,
  formatLocalizedNumber,
  formatLocalizedRelativeTime,
  selectPluralKey,
  type DateFormatStyle,
  type NumberFormatStyle,
} from './format'
import {
  LOCALE_STORAGE_KEY,
  loadLocalePreference,
  resolveLocale,
  saveLocalePreference,
  translate,
  translateDisplayLabel,
  type InterpolationValues,
  type Locale,
  type LocalePreference,
  type TranslationKey,
} from './locale'

export interface I18nContextValue {
  /** Active resolved display locale (`en` or `zh-CN`). */
  locale: Locale
  /** Persisted user preference (`auto`, `en`, or `zh-CN`). */
  preference: LocalePreference
  /** Change and persist display language preference. */
  setPreference: (preference: LocalePreference) => void
  /** Look up a strongly typed message with optional `{{var}}` interpolation. */
  t: (key: TranslationKey, values?: InterpolationValues) => string
  /** Pick singular vs plural message via `Intl.PluralRules(locale)`. */
  tPlural: (
    count: number,
    oneKey: TranslationKey,
    otherKey: TranslationKey,
    values?: InterpolationValues
  ) => string
  /** Translate a static English registry or navigation label for display. */
  tLabel: (label: string) => string
  /** Format a date/timestamp using cached `Intl.DateTimeFormat(locale)`. */
  formatDate: (
    value: Date | string | number | null | undefined,
    style?: DateFormatStyle
  ) => string
  /** Format a number using cached `Intl.NumberFormat(locale)`. */
  formatNumber: (value: number, style?: NumberFormatStyle) => string
  /** Format a relative timestamp ("3 hours ago" / "3小时前") in `locale`. */
  formatRelativeTime: (
    value: Date | string | number | null | undefined,
    now?: Date | number
  ) => string
}

const DEFAULT_I18N_VALUE: I18nContextValue = {
  locale: 'en',
  preference: 'auto',
  setPreference: () => {},
  t: (key, values) => translate('en', key, values),
  tPlural: (count, oneKey, otherKey, values) =>
    translate('en', selectPluralKey('en', count, oneKey, otherKey), {
      count,
      ...values,
    }),
  tLabel: (label) => label,
  formatDate: (value, style) => formatLocalizedDate('en', value, style),
  formatNumber: (value, style) => formatLocalizedNumber('en', value, style),
  formatRelativeTime: (value, now) =>
    formatLocalizedRelativeTime('en', value, now),
}

const I18nContext = createContext<I18nContextValue>(DEFAULT_I18N_VALUE)

export function I18nProvider({
  children,
  initialPreference,
}: {
  children: ReactNode
  initialPreference?: LocalePreference
}) {
  const [preference, setPreferenceState] = useState<LocalePreference>(
    () => initialPreference ?? loadLocalePreference()
  )
  const [browserRevision, setBrowserRevision] = useState(0)

  const locale = useMemo<Locale>(() => {
    void browserRevision
    return resolveLocale(preference)
  }, [preference, browserRevision])

  const setPreference = useCallback((next: LocalePreference) => {
    setPreferenceState(next)
    saveLocalePreference(next)
  }, [])

  // Keep `<html lang>` synchronized for CJK font selection and assistive tech.
  useEffect(() => {
    if (typeof document === 'undefined') return
    const previousLang = document.documentElement.lang
    document.documentElement.lang = locale
    return () => {
      document.documentElement.lang = previousLang
    }
  }, [locale])

  // Follow live browser language changes when preference is set to `auto`.
  useEffect(() => {
    if (typeof window === 'undefined' || preference !== 'auto') return
    const onLanguageChange = () => setBrowserRevision((n) => n + 1)
    window.addEventListener('languagechange', onLanguageChange)
    return () => window.removeEventListener('languagechange', onLanguageChange)
  }, [preference])

  // Sync language preference across open browser tabs when localStorage updates.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCALE_STORAGE_KEY || event.key === null) {
        setPreferenceState(loadLocalePreference())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Stabilize formatter & translator identities on `locale` alone so switching
  // between `auto` and `en` (same resolved locale) never rebuilds memos/indexes.
  const t = useCallback(
    (key: TranslationKey, values?: InterpolationValues) =>
      translate(locale, key, values),
    [locale]
  )
  const tPlural = useCallback(
    (
      count: number,
      oneKey: TranslationKey,
      otherKey: TranslationKey,
      values?: InterpolationValues
    ) =>
      translate(locale, selectPluralKey(locale, count, oneKey, otherKey), {
        count,
        ...values,
      }),
    [locale]
  )
  const tLabel = useCallback(
    (label: string) => translateDisplayLabel(locale, label),
    [locale]
  )
  const formatDate = useCallback(
    (
      value: Date | string | number | null | undefined,
      style?: DateFormatStyle
    ) => formatLocalizedDate(locale, value, style),
    [locale]
  )
  const formatNumber = useCallback(
    (value: number, style?: NumberFormatStyle) =>
      formatLocalizedNumber(locale, value, style),
    [locale]
  )
  const formatRelativeTime = useCallback(
    (
      value: Date | string | number | null | undefined,
      now?: Date | number
    ) => formatLocalizedRelativeTime(locale, value, now),
    [locale]
  )

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      preference,
      setPreference,
      t,
      tPlural,
      tLabel,
      formatDate,
      formatNumber,
      formatRelativeTime,
    }),
    [
      locale,
      preference,
      setPreference,
      t,
      tPlural,
      tLabel,
      formatDate,
      formatNumber,
      formatRelativeTime,
    ]
  )

  return (
    <I18nContext.Provider value={value}>
      <DsLocaleProvider locale={locale}>{children}</DsLocaleProvider>
    </I18nContext.Provider>
  )
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
