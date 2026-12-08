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
  /** Translate a static English registry or breadcrumb label for display. */
  tLabel: (label: string) => string
}

const DEFAULT_I18N_VALUE: I18nContextValue = {
  locale: 'en',
  preference: 'auto',
  setPreference: () => {},
  t: (key, values) => translate('en', key, values),
  tLabel: (label) => label,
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

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      preference,
      setPreference,
      t: (key, values) => translate(locale, key, values),
      tLabel: (label) => translateDisplayLabel(locale, label),
    }),
    [locale, preference, setPreference]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
