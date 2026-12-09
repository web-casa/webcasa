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
  en,
  formatMessage,
  loadLocalePreference,
  resolveLocale,
  saveLocalePreference,
  translate,
  translateDisplayLabel,
  zhCN,
  type InterpolationValues,
  type Locale,
  type LocalePreference,
  type TranslationDictionary,
  type TranslationKey,
} from './locale'
