// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export { I18nProvider, useI18n, type I18nContextValue } from './context'
import type { I18nContextValue } from './context'
export type TranslateFn = I18nContextValue['t']
export {
  formatLocalizedDate,
  formatLocalizedNumber,
  formatLocalizedRelativeTime,
  selectPluralKey,
  type DateFormatStyle,
  type NumberFormatStyle,
} from './format'
export {
  LOCALE_STORAGE_KEY,
  formatMessage,
  isLocaleLoaded,
  loadLocaleDictionary,
  loadLocalePreference,
  registerLocaleDictionary,
  resetLocaleDictionariesForTest,
  resolveLocale,
  saveLocalePreference,
  setActiveRuntimeLocale,
  setLocaleLoaderForTest,
  translate,
  translateDisplayLabel,
  type InterpolationValues,
  type Locale,
  type LocaleLoader,
  type LocalePreference,
  type TranslationDictionary,
  type TranslationKey,
} from './locale'
