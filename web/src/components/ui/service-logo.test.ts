// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { SERVICE_LOGOS } from './service-logo'

describe('SERVICE_LOGOS', () => {
  test('registers valkey, mysql, and wodenbase with icon, name, and brand color', () => {
    expect(SERVICE_LOGOS.valkey?.name).toBe('Valkey')
    expect(SERVICE_LOGOS.valkey?.color).toBe('#4F46E5')
    expect(typeof SERVICE_LOGOS.valkey?.Icon).toBe('function')

    expect(SERVICE_LOGOS.mysql?.name).toBe('MySQL')
    expect(SERVICE_LOGOS.mysql?.color).toBe('#4479A1')
    expect(typeof SERVICE_LOGOS.mysql?.Icon).toBe('function')

    expect(SERVICE_LOGOS.wodenbase?.name).toBe('WodenBase')
    expect(SERVICE_LOGOS.wodenbase?.color).toBe('#0F766E')
    expect(typeof SERVICE_LOGOS.wodenbase?.Icon).toBe('function')
  })
})
