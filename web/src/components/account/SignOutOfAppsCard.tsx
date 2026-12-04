// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/** How many sessions a sign-out ended, in words. */
export function signedOutMessage(revoked: number): string {
  if (revoked === 0) return 'You were not signed in to any app.'
  return revoked === 1
    ? 'Signed out of 1 app session.'
    : `Signed out of ${revoked} app sessions.`
}

/**
 * "Sign out of apps" was pruned from this build.
 */
export function SignOutOfAppsCard() {
  return null
}
