// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  createUpgradeFormSchema,
  formatMysqlUpgradeError,
  getSupportedImages,
  isSkippedMysqlMajorUpgrade,
  isWalgImage,
  parseMysqlImageVersion,
  validateMysqlUpgradeImage,
} from './UpgradeServiceDialog-shared'

describe('getSupportedImages', () => {
  test('keeps PostgreSQL constrained to managed WAL-G images', () => {
    const images = getSupportedImages('postgres').map((i) => i.image)
    expect(images).toEqual([
      'gotempsh/postgres-walg:18-bookworm',
      'gotempsh/postgres-walg:17-bookworm',
      'gotempsh/pgvector-walg:pg18',
      'gotempsh/pgvector-walg:pg17',
      'gotempsh/timescaledb-walg:pg18',
    ])
  })

  test('provides safe upgrade image lists for MariaDB, MongoDB, Redis, Valkey, WodenBase, and MySQL', () => {
    expect(getSupportedImages('mariadb').map((i) => i.image)).toEqual([
      'mariadb:12.3',
      'mariadb:11.8',
      'mariadb:11.4',
    ])
    expect(getSupportedImages('mongodb').map((i) => i.image)).toEqual([
      'gotempsh/mongodb-walg:8.0',
      'mongo:9',
      'mongo:8',
    ])
    expect(getSupportedImages('redis').map((i) => i.image)).toEqual([
      'ghcr.io/gotempsh/redis-walg:8-trixie',
      'redis:8.12',
      'redis:8.2',
      'redis:7.4',
    ])
    expect(getSupportedImages('valkey').map((i) => i.image)).toEqual([
      'valkey/valkey:9.2',
      'valkey/valkey:8.1',
      'valkey/valkey:7.2',
    ])
    expect(getSupportedImages('wodenbase').map((i) => i.image)).toEqual([
      'ghcr.io/web-casa/wodenbase:1.1.3',
    ])
    expect(getSupportedImages('mysql').map((i) => i.image)).toEqual([
      'mysql:26.10',
      'mysql:9.7',
      'mysql:8.4',
    ])
    expect(getSupportedImages('unknown-engine')).toEqual([])
  })

  test('blocks MySQL 8.4 from skipping 9.7 LTS directly to 26.10', () => {
    expect(parseMysqlImageVersion('mysql:8.4')).toEqual([8, 4])
    expect(parseMysqlImageVersion('docker.io/library/mysql:9.7.1')).toEqual([
      9, 7,
    ])
    expect(parseMysqlImageVersion('mysql:26.10@sha256:abcdef')).toEqual([
      26, 10,
    ])
    expect(parseMysqlImageVersion('mysql:lts')).toBeNull()

    expect(isSkippedMysqlMajorUpgrade('mysql:8.4', 'mysql:26.10')).toBe(true)
    expect(isSkippedMysqlMajorUpgrade('mysql:8.4', 'mysql:9.7')).toBe(false)
    expect(isSkippedMysqlMajorUpgrade('mysql:9.7', 'mysql:26.10')).toBe(false)

    expect(getSupportedImages('mysql', 'mysql:8.4').map((i) => i.image)).toEqual(
      ['mysql:9.7', 'mysql:8.4']
    )
    expect(
      getSupportedImages('mysql', 'docker.io/library/mysql:8.4.5').map(
        (i) => i.image
      )
    ).toEqual(['mysql:9.7', 'mysql:8.4'])
    expect(getSupportedImages('mysql', 'mysql:9.7').map((i) => i.image)).toEqual(
      ['mysql:26.10', 'mysql:9.7', 'mysql:8.4']
    )
  })
})

describe('validateMysqlUpgradeImage', () => {
  test('allows identical images, empty target, and valid forward upgrades', () => {
    expect(validateMysqlUpgradeImage('mysql:8.4', 'mysql:8.4')).toEqual({
      ok: true,
    })
    expect(validateMysqlUpgradeImage('mysql:8.4', '  mysql:8.4  ')).toEqual({
      ok: true,
    })
    expect(validateMysqlUpgradeImage('mysql:8.4', '')).toEqual({ ok: true })
    expect(validateMysqlUpgradeImage('mysql:8.4', 'mysql:9.7')).toEqual({
      ok: true,
    })
    expect(validateMysqlUpgradeImage('mysql:9.7', 'mysql:26.10')).toEqual({
      ok: true,
    })
    expect(
      validateMysqlUpgradeImage('mysql:8.4', 'docker.io/library/mysql:8.4.5')
    ).toEqual({ ok: true })
    expect(validateMysqlUpgradeImage('mysql:latest', 'mysql:8.4')).toEqual({
      ok: true,
    })
  })

  test('rejects unversioned tags (latest, lts, digest-only)', () => {
    for (const target of [
      'mysql:latest',
      'mysql:lts',
      'mysql@sha256:abcdef0123456789',
      'localhost:5000/mysql@sha256:abcdef0123456789',
      'mysql',
    ]) {
      const result = validateMysqlUpgradeImage('mysql:8.4', target)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('unversioned')
        expect(result.reason.length).toBeGreaterThan(0)
        expect(formatMysqlUpgradeError(result, 'zh-CN')).toContain('数字版本标签')
      }
    }
  })

  test('rejects major downgrades', () => {
    const downFrom97 = validateMysqlUpgradeImage('mysql:9.7', 'mysql:8.4')
    expect(downFrom97.ok).toBe(false)
    if (!downFrom97.ok) {
      expect(downFrom97.code).toBe('downgrade')
      expect(formatMysqlUpgradeError(downFrom97, 'zh-CN')).toContain('降级')
    }

    const downFrom26 = validateMysqlUpgradeImage('mysql:26.10', 'mysql:9.7')
    expect(downFrom26.ok).toBe(false)
    if (!downFrom26.ok) {
      expect(downFrom26.code).toBe('downgrade')
    }
  })

  test('rejects skipping 9.7 LTS from 8.4 directly to 26.10', () => {
    const skip = validateMysqlUpgradeImage('mysql:8.4', 'mysql:26.10')
    expect(skip.ok).toBe(false)
    if (!skip.ok) {
      expect(skip.code).toBe('skip_lts')
      expect(formatMysqlUpgradeError(skip, 'zh-CN')).toContain('9.7 LTS')
    }
    expect(
      validateMysqlUpgradeImage('docker.io/library/mysql:8.4.5', 'mysql:26.10')
        .ok
    ).toBe(false)
  })
})

describe('isWalgImage', () => {
  test('recognizes gotempsh, ghcr.io/gotempsh, and ghcr.io/web-casa WAL-G images', () => {
    expect(isWalgImage('gotempsh/postgres-walg:18-bookworm')).toBe(true)
    expect(isWalgImage('ghcr.io/gotempsh/redis-walg:8-trixie')).toBe(true)
    expect(isWalgImage('ghcr.io/web-casa/postgres-walg:18-bookworm')).toBe(true)
    expect(
      isWalgImage(
        'ghcr.io/web-casa/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3'
      )
    ).toBe(true)
  })

  test('returns false for non-WAL-G or empty images', () => {
    expect(isWalgImage(undefined)).toBe(false)
    expect(isWalgImage('')).toBe(false)
    expect(isWalgImage('postgres:18')).toBe(false)
    expect(isWalgImage('mysql:8.4')).toBe(false)
    expect(isWalgImage('valkey/valkey:8.1')).toBe(false)
    expect(isWalgImage('ghcr.io/other/postgres-walg:18')).toBe(false)
  })
})

describe('createUpgradeFormSchema', () => {
  test('accepts tagged and digest-pinned docker images', () => {
    const schema = createUpgradeFormSchema()
    expect(
      schema.safeParse({ docker_image: 'valkey/valkey:9.2' }).success
    ).toBe(true)
    expect(
      schema.safeParse({ docker_image: 'ghcr.io/web-casa/wodenbase:1.1.3' })
        .success
    ).toBe(true)
    expect(
      schema.safeParse({
        docker_image:
          'ghcr.io/web-casa/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3',
      }).success
    ).toBe(true)
    expect(schema.safeParse({ docker_image: '' }).success).toBe(false)
  })
})
