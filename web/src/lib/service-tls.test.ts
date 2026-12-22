// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { tlsClientExample } from './service-tls'

describe('tlsClientExample', () => {
  test('uses PostgreSQL sslmode parameters for postgres and default', () => {
    expect(tlsClientExample('postgres').requireParam).toBe('sslmode=require')
    expect(tlsClientExample('postgres').verifyParam).toBe('sslmode=verify-full')
    expect(tlsClientExample('postgres').url).toContain('postgresql://')
    expect(tlsClientExample().requireParam).toBe('sslmode=require')
  })

  test('uses MySQL-family ssl-mode parameters for mariadb, mysql, and wodenbase', () => {
    for (const engine of ['mariadb', 'mysql'] as const) {
      const example = tlsClientExample(engine)
      expect(example.requireParam).toBe('ssl-mode=REQUIRED')
      expect(example.verifyParam).toBe('ssl-mode=VERIFY_IDENTITY')
      expect(example.url).toContain('mysql://')
      expect(example.url).toContain(':3306/')
      expect(example.url).toContain('ssl-mode=VERIFY_IDENTITY')
    }

    const wodenbase = tlsClientExample('wodenbase')
    expect(wodenbase.requireParam).toBe('ssl-mode=REQUIRED')
    expect(wodenbase.verifyParam).toBe('ssl-mode=VERIFY_IDENTITY')
    expect(wodenbase.url).toContain('mysql://')
    expect(wodenbase.url).toContain(':8738/')
    expect(wodenbase.url).toContain('ssl-mode=VERIFY_IDENTITY')
  })
})
