// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  createUpgradeFormSchema,
  getSupportedImages,
  isWalgImage,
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

  test('provides safe upgrade image lists for MariaDB, MongoDB, Redis, Valkey, MySQL, and TursoDB', () => {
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
    expect(getSupportedImages('mysql').map((i) => i.image)).toEqual([
      'mysql:26.10',
      'mysql:9.7',
      'mysql:8.4',
    ])
    expect(getSupportedImages('tursodb').map((i) => i.image)).toEqual([
      'ghcr.io/tursodatabase/libsql-server:latest',
    ])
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
      schema.safeParse({
        docker_image:
          'ghcr.io/web-casa/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3',
      }).success
    ).toBe(true)
    expect(schema.safeParse({ docker_image: '' }).success).toBe(false)
  })
})
