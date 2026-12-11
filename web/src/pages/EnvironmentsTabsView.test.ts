// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { resolveActiveEnvironmentId } from './EnvironmentsTabsView'

const envs = [
  { id: 10, name: 'production' },
  { id: 20, name: 'staging' },
]

describe('resolveActiveEnvironmentId', () => {
  test('uses selectedEnvironmentId when it exists in the environment list', () => {
    expect(resolveActiveEnvironmentId(20, '10', envs)).toBe(20)
  })

  test('falls back to URL selection when selectedEnvironmentId is stale', () => {
    expect(resolveActiveEnvironmentId(999, '20', envs)).toBe(20)
    expect(resolveActiveEnvironmentId(999, 'staging', envs)).toBe(20)
  })

  test('falls back to the first environment when both selectedEnvironmentId and URL param are stale', () => {
    expect(resolveActiveEnvironmentId(999, '888', envs)).toBe(10)
    expect(resolveActiveEnvironmentId(undefined, null, envs)).toBe(10)
  })

  test('returns undefined when the environment list is empty', () => {
    expect(resolveActiveEnvironmentId(10, '10', [])).toBeUndefined()
  })
})
