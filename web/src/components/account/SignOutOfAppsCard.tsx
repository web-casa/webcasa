// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  selectPluralKey,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** How many sessions a sign-out ended, in words. */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with SignOutOfAppsCard for SignOutOfAppsCard.test.ts
export function signedOutMessage(
  revoked: number,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  if (revoked === 0) return t('sharedWidgets.signOutApps.none')
  const key = selectPluralKey(
    locale,
    revoked,
    'sharedWidgets.signOutApps.one',
    'sharedWidgets.signOutApps.other'
  )
  return t(key, { count: revoked })
}

/**
 * "Sign out of apps" was pruned from this build.
 */
export function SignOutOfAppsCard() {
  return null
}
