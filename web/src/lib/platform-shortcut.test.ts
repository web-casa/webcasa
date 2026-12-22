// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { commandPaletteShortcut, isApplePlatform } from './platform-shortcut'

describe('platform-shortcut', () => {
  test('detects Apple platforms from userAgentData, platform, and userAgent', () => {
    expect(isApplePlatform({ userAgentData: { platform: 'macOS' } })).toBe(true)
    expect(isApplePlatform({ platform: 'MacIntel' })).toBe(true)
    expect(isApplePlatform({ platform: 'iPhone' })).toBe(true)
    expect(isApplePlatform({ platform: 'iPad' })).toBe(true)
    expect(isApplePlatform({ platform: 'iPod' })).toBe(true)
    expect(
      isApplePlatform({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
      })
    ).toBe(true)
    expect(commandPaletteShortcut({ platform: 'MacIntel' })).toBe('⌘K')
  })

  test('returns Ctrl K on Windows, Linux, and Android', () => {
    expect(isApplePlatform({ userAgentData: { platform: 'Windows' } })).toBe(
      false
    )
    expect(isApplePlatform({ platform: 'Win32' })).toBe(false)
    expect(isApplePlatform({ platform: 'Linux x86_64' })).toBe(false)
    expect(
      isApplePlatform({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' })
    ).toBe(false)
    expect(commandPaletteShortcut({ platform: 'Win32' })).toBe('Ctrl K')
    expect(commandPaletteShortcut({ platform: 'Linux x86_64' })).toBe(
      'Ctrl K'
    )
  })

  test('prefers userAgentData.platform when present over fallback fields', () => {
    expect(
      isApplePlatform({
        userAgentData: { platform: 'Linux' },
        platform: 'MacIntel',
      })
    ).toBe(false)
    expect(
      isApplePlatform({
        userAgentData: { platform: 'macOS' },
        platform: 'Win32',
      })
    ).toBe(true)
  })

  test('falls back safely to Ctrl K when navigator is missing or empty', () => {
    expect(isApplePlatform(null)).toBe(false)
    expect(isApplePlatform({})).toBe(false)
    expect(commandPaletteShortcut(null)).toBe('Ctrl K')
    expect(commandPaletteShortcut({})).toBe('Ctrl K')
  })
})
