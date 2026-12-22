// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export interface PlatformNavigatorLike {
  platform?: string
  userAgent?: string
  userAgentData?: {
    platform?: string
  }
}

const APPLE_PLATFORM_RE = /mac|iphone|ipad|ipod/i

/**
 * Returns true on Apple platforms (macOS, iOS, iPadOS) where the command
 * palette shortcut is conventionally displayed as `⌘K`.
 */
export function isApplePlatform(nav?: PlatformNavigatorLike | null): boolean {
  const target =
    nav === undefined
      ? typeof navigator !== 'undefined'
        ? (navigator as PlatformNavigatorLike)
        : undefined
      : nav
  if (!target) return false

  const uaDataPlatform = target.userAgentData?.platform?.trim()
  if (uaDataPlatform) return APPLE_PLATFORM_RE.test(uaDataPlatform)

  const platform = target.platform?.trim()
  if (platform) return APPLE_PLATFORM_RE.test(platform)

  const userAgent = target.userAgent?.trim()
  if (userAgent) return APPLE_PLATFORM_RE.test(userAgent)

  return false
}

/**
 * Display label for the global command palette keyboard shortcut.
 */
export function commandPaletteShortcut(
  nav?: PlatformNavigatorLike | null
): '⌘K' | 'Ctrl K' {
  return isApplePlatform(nav) ? '⌘K' : 'Ctrl K'
}
