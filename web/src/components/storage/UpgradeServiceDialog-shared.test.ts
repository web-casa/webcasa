// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  createUpgradeFormSchema,
  formatMariadbUpgradeError,
  formatMysqlUpgradeError,
  formatValkeyUpgradeError,
  getSupportedImages,
  isSkippedMysqlMajorUpgrade,
  isWalgImage,
  parseMysqlImageVersion,
  validateMariadbUpgradeImage,
  validateMysqlUpgradeImage,
  validateValkeyUpgradeImage,
} from './UpgradeServiceDialog-shared'

describe('getSupportedImages', () => {
  test('keeps PostgreSQL constrained to managed WAL-G images', () => {
    const images = getSupportedImages('postgres').map((i) => i.image)
    expect(images).toEqual([
      'ghcr.io/web-casa/postgres-walg:18-bookworm',
      'ghcr.io/web-casa/postgres-walg:17-bookworm',
      'ghcr.io/web-casa/pgvector-walg:pg18',
      'ghcr.io/web-casa/pgvector-walg:pg17',
      'ghcr.io/web-casa/timescaledb-walg:pg18',
    ])
  })

  test('provides safe upgrade image lists for MariaDB, MongoDB, Redis, Valkey, WodenBase, and MySQL', () => {
    expect(getSupportedImages('mariadb').map((i) => i.image)).toEqual([
      'mariadb:12.3',
      'mariadb:11.8',
      'mariadb:11.4',
    ])
    expect(getSupportedImages('mongodb').map((i) => i.image)).toEqual([
      'ghcr.io/web-casa/mongodb-walg:8.0',
      'mongo:9',
      'mongo:8',
    ])
    expect(getSupportedImages('redis').map((i) => i.image)).toEqual([
      'ghcr.io/web-casa/redis-walg:8-trixie',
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
      'ghcr.io/web-casa/wodenbase:1.1.5',
      'ghcr.io/web-casa/wodenbase:1.1.4',
      'ghcr.io/web-casa/wodenbase:1.1.3',
    ])
    expect(
      getSupportedImages('wodenbase', 'ghcr.io/web-casa/wodenbase:1.1.3').map(
        (i) => i.image
      )
    ).toEqual([
      'ghcr.io/web-casa/wodenbase:1.1.5',
      'ghcr.io/web-casa/wodenbase:1.1.4',
      'ghcr.io/web-casa/wodenbase:1.1.3',
    ])
    expect(
      getSupportedImages('wodenbase', 'ghcr.io/web-casa/wodenbase:1.1.4').map(
        (i) => i.image
      )
    ).toEqual([
      'ghcr.io/web-casa/wodenbase:1.1.5',
      'ghcr.io/web-casa/wodenbase:1.1.4',
    ])
    expect(
      getSupportedImages('wodenbase', 'ghcr.io/web-casa/wodenbase:1.1.5').map(
        (i) => i.image
      )
    ).toEqual(['ghcr.io/web-casa/wodenbase:1.1.5'])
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

  test('filters downgrade candidates for Valkey and MariaDB when currentImage has a numeric version', () => {
    expect(
      getSupportedImages('valkey', 'valkey/valkey:9.2').map((i) => i.image)
    ).toEqual(['valkey/valkey:9.2'])
    expect(
      getSupportedImages('valkey', 'valkey/valkey:8.1').map((i) => i.image)
    ).toEqual(['valkey/valkey:9.2', 'valkey/valkey:8.1'])
    expect(
      getSupportedImages('valkey', 'valkey/valkey:latest').map((i) => i.image)
    ).toEqual(['valkey/valkey:9.2', 'valkey/valkey:8.1', 'valkey/valkey:7.2'])

    expect(
      getSupportedImages('mariadb', 'mariadb:12.3').map((i) => i.image)
    ).toEqual(['mariadb:12.3'])
    expect(
      getSupportedImages('mariadb', 'mariadb:11.8').map((i) => i.image)
    ).toEqual(['mariadb:12.3', 'mariadb:11.8'])
    expect(
      getSupportedImages('mariadb', 'mariadb:lts').map((i) => i.image)
    ).toEqual(['mariadb:12.3', 'mariadb:11.8', 'mariadb:11.4'])
  })
})

describe('validateValkeyUpgradeImage', () => {
  test('allows identical pinned images, empty target, and forward upgrades', () => {
    expect(
      validateValkeyUpgradeImage('valkey/valkey:8.1', 'valkey/valkey:8.1')
    ).toEqual({ ok: true })
    expect(
      validateValkeyUpgradeImage('valkey/valkey:8.1', '  valkey/valkey:8.1  ')
    ).toEqual({ ok: true })
    expect(validateValkeyUpgradeImage('valkey/valkey:8.1', '')).toEqual({
      ok: true,
    })
    expect(
      validateValkeyUpgradeImage('valkey/valkey:7.2', 'valkey/valkey:8.1')
    ).toEqual({ ok: true })
    expect(
      validateValkeyUpgradeImage('valkey/valkey:8.1', 'valkey/valkey:9.2')
    ).toEqual({ ok: true })
    expect(
      validateValkeyUpgradeImage(
        'valkey/valkey:8.1',
        'docker.io/valkey/valkey:9.2'
      )
    ).toEqual({ ok: true })
    expect(
      validateValkeyUpgradeImage(
        'valkey/valkey:8.1',
        'valkey/valkey:9.2-alpine'
      )
    ).toEqual({ ok: true })
    expect(validateValkeyUpgradeImage('', 'valkey/valkey:8.1')).toEqual({
      ok: true,
    })
  })

  test('rejects disallowed repositories', () => {
    for (const target of [
      'evil.example/valkey/valkey:9.2',
      'evil/valkey:9.2',
      'redis:7.4',
      'localhost:5000/valkey/valkey:8.1',
    ]) {
      const result = validateValkeyUpgradeImage('valkey/valkey:8.1', target)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('disallowed_repo')
        expect(formatValkeyUpgradeError(result, 'en')).toContain('allowlist')
        expect(formatValkeyUpgradeError(result, 'zh-CN')).toContain('白名单')
      }
    }
  })

  test('rejects unversioned tags even when currentImage equals targetImage', () => {
    for (const target of [
      'valkey/valkey:latest',
      'valkey/valkey:alpine',
      'valkey/valkey@sha256:abcdef0123456789',
      'valkey/valkey',
    ]) {
      for (const current of ['valkey/valkey:8.1', target]) {
        const result = validateValkeyUpgradeImage(current, target)
        expect(result.ok).toBe(false)
        if (!result.ok) {
          expect(result.code).toBe('unversioned')
          expect(formatValkeyUpgradeError(result, 'en')).toContain('numeric')
          expect(formatValkeyUpgradeError(result, 'zh-CN')).toContain(
            '数字版本标签'
          )
        }
      }
    }
  })

  test('fails closed when currentImage is unparseable and target differs', () => {
    for (const current of [
      'valkey/valkey:latest',
      'valkey/valkey:alpine',
      'valkey/valkey@sha256:abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    ]) {
      const result = validateValkeyUpgradeImage(current, 'valkey/valkey:8.1')
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('unknown_current_version')
        expect(formatValkeyUpgradeError(result, 'en')).toContain('downgrades')
        expect(formatValkeyUpgradeError(result, 'zh-CN')).toContain('降级风险')
      }
    }
  })

  test('rejects downgrades (9.2 -> 8.1/7.2, 8.1 -> 7.2)', () => {
    for (const [from, to] of [
      ['valkey/valkey:9.2', 'valkey/valkey:8.1'],
      ['valkey/valkey:9.2', 'valkey/valkey:7.2'],
      ['valkey/valkey:8.1', 'valkey/valkey:7.2'],
      ['valkey/valkey:8.1.3', 'valkey/valkey:7.2.9'],
    ]) {
      const result = validateValkeyUpgradeImage(from, to)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('downgrade')
        expect(formatValkeyUpgradeError(result, 'en')).toContain('downgrade')
        expect(formatValkeyUpgradeError(result, 'zh-CN')).toContain('降级')
      }
    }
  })
})

describe('validateMariadbUpgradeImage', () => {
  const legacyWalgDigest =
    'ghcr.io/gotempsh/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3'
  const currentWalgDigest =
    'ghcr.io/web-casa/mariadb-walg@sha256:ba06aa8a5e46345fd796863fe28a93212e0906e658a84956ebea3d00ae6086b2'

  test('allows identical allowed images, empty target, immutable digests, and forward upgrades', () => {
    expect(validateMariadbUpgradeImage('mariadb:11.8', 'mariadb:11.8')).toEqual(
      { ok: true }
    )
    expect(validateMariadbUpgradeImage('mariadb:lts', 'mariadb:lts')).toEqual({
      ok: true,
    })
    expect(validateMariadbUpgradeImage('mariadb:11.8', '')).toEqual({
      ok: true,
    })
    expect(validateMariadbUpgradeImage('mariadb:11.4', 'mariadb:11.8')).toEqual(
      { ok: true }
    )
    expect(validateMariadbUpgradeImage('mariadb:11.8', 'mariadb:12.3')).toEqual(
      { ok: true }
    )
    expect(validateMariadbUpgradeImage('mariadb:lts', 'mariadb:11.4')).toEqual({
      ok: true,
    })
    expect(
      validateMariadbUpgradeImage('mariadb:11.4', currentWalgDigest)
    ).toEqual({ ok: true })
    expect(
      validateMariadbUpgradeImage(legacyWalgDigest, currentWalgDigest)
    ).toEqual({ ok: true })
    expect(
      validateMariadbUpgradeImage(legacyWalgDigest, 'mariadb:11.8')
    ).toEqual({ ok: true })
    expect(
      validateMariadbUpgradeImage(legacyWalgDigest, 'mariadb:12.3')
    ).toEqual({ ok: true })
  })

  test('rejects mutable mariadb:lts target when switching from a numeric version', () => {
    for (const current of ['mariadb:12.3', 'mariadb:11.8', 'mariadb:11.4']) {
      const result = validateMariadbUpgradeImage(current, 'mariadb:lts')
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('mutable_target')
        expect(formatMariadbUpgradeError(result, 'en')).toContain('mutable')
        expect(formatMariadbUpgradeError(result, 'zh-CN')).toContain('可变标签')
      }
    }
  })

  test('rejects targets outside the managed MariaDB allowlist', () => {
    for (const target of [
      'mariadb:10.6',
      'mariadb:latest',
      'mariadb:11.4.5',
      'ghcr.io/gotempsh/mariadb-walg:11.4',
      'ghcr.io/gotempsh/mariadb-walg@sha256:short',
      '@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3',
    ]) {
      const result = validateMariadbUpgradeImage('mariadb:11.8', target)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('invalid_image')
        expect(formatMariadbUpgradeError(result, 'en')).toContain(
          'mariadb:11.4'
        )
        expect(formatMariadbUpgradeError(result, 'zh-CN')).toContain('白名单')
      }
    }
  })

  test('rejects downgrades when both images are allowed and have numeric versions (12.3 -> 11.8/11.4, 11.8 -> 11.4)', () => {
    for (const [from, to] of [
      ['mariadb:12.3', 'mariadb:11.8'],
      ['mariadb:12.3', 'mariadb:11.4'],
      ['mariadb:12.3', currentWalgDigest],
      ['mariadb:12.3', legacyWalgDigest],
      ['mariadb:11.8', currentWalgDigest],
      ['mariadb:11.8', 'mariadb:11.4'],
    ]) {
      const result = validateMariadbUpgradeImage(from, to)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('downgrade')
        expect(formatMariadbUpgradeError(result, 'en')).toContain('downgrade')
        expect(formatMariadbUpgradeError(result, 'zh-CN')).toContain('降级')
      }
    }
  })

  test('rejects unverified digest or mixed tag@sha256 switches while allowing identical no-ops', () => {
    const unknownDigest =
      'ghcr.io/gotempsh/mariadb-walg@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    const mixedDigest =
      'mariadb:12.3@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

    expect(
      validateMariadbUpgradeImage(unknownDigest, unknownDigest)
    ).toEqual({ ok: true })
    expect(validateMariadbUpgradeImage(mixedDigest, mixedDigest)).toEqual({
      ok: true,
    })

    for (const [from, to] of [
      [unknownDigest, 'mariadb:11.4'],
      ['mariadb:11.4', unknownDigest],
      ['mariadb:11.4', mixedDigest],
      ['mariadb:lts', unknownDigest],
    ]) {
      const result = validateMariadbUpgradeImage(from, to)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.code).toBe('unverifiable_digest')
        expect(formatMariadbUpgradeError(result, 'en')).toContain('verif')
        expect(formatMariadbUpgradeError(result, 'zh-CN')).toContain('校验')
      }
    }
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
      schema.safeParse({ docker_image: 'ghcr.io/web-casa/wodenbase:1.1.5' })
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
