// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  maskCredentialsInValue,
  maskValue,
  shouldMaskValue,
  shouldMaskValueByContent,
} from './masking'

describe('shouldMaskValue', () => {
  test('masks valkey URLs, wodenbase URLs, and REST encryption keys', () => {
    for (const key of [
      'VALKEY_URL',
      'valkey-url',
      'valkeyurl',
      'APP_VALKEY_URL',
      'WODENBASE_URL',
      'wodenbase-url',
      'wodenbase_url',
      'REST_ENCRYPT_KEY',
      'rest-encrypt-key',
      'rest_encrypt_key',
      'PGRST_REST_ENCRYPT_KEY',
    ]) {
      expect(shouldMaskValue(key)).toBe(true)
    }
  })

  test('continues to mask existing secret key patterns', () => {
    expect(shouldMaskValue('DATABASE_URL')).toBe(true)
    expect(shouldMaskValue('POSTGRES_URL')).toBe(true)
    expect(shouldMaskValue('MYSQL_URL')).toBe(true)
    expect(shouldMaskValue('REDIS_URL')).toBe(true)
    expect(shouldMaskValue('API_KEY')).toBe(true)
    expect(shouldMaskValue('SIGNING_KEY')).toBe(true)
  })

  test('does not over-match non-sensitive keys', () => {
    expect(shouldMaskValue('PORT')).toBe(false)
    expect(shouldMaskValue('LOG_LEVEL')).toBe(false)
    expect(shouldMaskValue('PUBLIC_APP_NAME')).toBe(false)
    expect(shouldMaskValue('VALKEY_MAX_MEMORY')).toBe(false)
    expect(shouldMaskValue('WODENBASE_REGION')).toBe(false)
    expect(shouldMaskValue('REST_TIMEOUT_MS')).toBe(false)
  })
})

describe('value masking helpers', () => {
  test('masks opaque secrets keeping last 4 characters', () => {
    expect(maskValue('super-secret-value')).toBe('••••••••••••••alue')
    expect(maskValue('1234')).toBe('••••••••')
  })

  test('redacts credentials inside connection URLs', () => {
    expect(shouldMaskValueByContent('valkey://default:s3cr3t@127.0.0.1:6379/0')).toBe(true)
    expect(maskCredentialsInValue('valkey://default:s3cr3t@127.0.0.1:6379/0')).toBe(
      'valkey://default:••••••@127.0.0.1:6379/0'
    )
  })
})
