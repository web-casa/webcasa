// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/* eslint-disable react-refresh/only-export-components -- shared preset hooks and constants (components live in ServiceTypePresets-components.tsx) */

import { useI18n, type TranslateFn } from '@/i18n'
import {
  DEFAULT_GARAGE_IMAGE,
  DEFAULT_REDIS_IMAGE,
  DEFAULT_RUSTFS_IMAGE,
} from '@/lib/service-images'
import {
  MAX_S3_BUCKETS,
  MAX_S3_BUCKET_LENGTH,
  MIN_S3_BUCKET_LENGTH,
  bucketsParameter,
  parseBucketInput,
} from '@/lib/s3-buckets'
import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { BucketListField, PresetGroup } from './ServiceTypePresets-components'

function localizeBucketNamesError(
  names: string[],
  t: TranslateFn
): string | null {
  if (names.length > MAX_S3_BUCKETS) {
    return t('servicePresets.buckets.errorMaxCount', {
      max: MAX_S3_BUCKETS,
      count: names.length,
    })
  }
  for (const name of names) {
    if (
      name.length < MIN_S3_BUCKET_LENGTH ||
      name.length > MAX_S3_BUCKET_LENGTH
    ) {
      return t('servicePresets.buckets.errorLength', {
        name,
        min: MIN_S3_BUCKET_LENGTH,
        max: MAX_S3_BUCKET_LENGTH,
      })
    }
    if (!/^[a-z0-9-]+$/.test(name)) {
      return t('servicePresets.buckets.errorChars', { name })
    }
    if (!/^[a-z0-9]/.test(name) || !/[a-z0-9]$/.test(name)) {
      return t('servicePresets.buckets.errorBoundary', { name })
    }
  }
  return null
}

/**
 * Preset option card. Used by every service preset to pick a common config
 * (typically an image / version).
 */
export interface PresetOption {
  id: string
  title: string
  subtitle?: string
  /** Value this option maps to when selected (usually a Docker image ref). */
  value?: string
  /** If true, selecting reveals a free-text input to capture a custom value. */
  custom?: boolean
  /** Optional hint line shown under the subtitle. */
  hint?: string
  /**
   * When true, this option includes WAL-G for point-in-time recovery.
   * When false/undefined, selecting this image means backups will be
   * basic snapshots only (no PITR).
   */
  supportsPitr?: boolean
}

export interface PresetGroupProps {
  label: string
  description?: string
  options: PresetOption[]
  selected: string
  customValue?: string
  onSelect: (id: string) => void
  onCustomChange: (value: string) => void
  customPlaceholder?: string
  /**
   * When true, a warning banner is shown explaining that the selected option
   * doesn't support point-in-time recovery (no WAL-G in the image).
   */
  pitrWarning?: boolean
  /** Human name for the managed/recommended image, shown in the warning. */
  pitrManagedImage?: string
}

/** Map every service type to the fields its preset controls. */
export interface PresetState {
  /**
   * Field values the preset produces. `undefined` means the preset owns the
   * field but has no value yet — form should omit it from submission.
   */
  overrides: Record<string, string | undefined>
  /** Field names the preset owns (hidden from the form regardless of value). */
  ownedFields: string[]
  /** React node to render above the JsonSchemaForm. */
  ui: ReactNode
  /**
   * Storage engine the preset selected, for service types that have several.
   * The creation schema depends on it, so the page asks for the matching one.
   */
  backend?: string
  /** A reason the current selection cannot be submitted, shown by the preset. */
  error?: string | null
}

/**
 * Renders a per-service-type preset (image pills, persistence toggle, etc.)
 * and returns the field overrides to merge into form submission.
 *
 * Returns null ui + empty overrides for service types that don't have a preset.
 */
export function useServiceTypePreset(serviceType: string | null): PresetState {
  // One hook call per possible preset keeps hook order stable.
  const postgres = usePostgresPreset()
  const mariadb = useMariDbPreset()
  const mysql = useMysqlPreset()
  const redis = useRedisPreset()
  const valkey = useValkeyPreset()
  const wodenbase = useWodenbasePreset()
  const mongodb = useMongodbPreset()
  const s3 = useS3Preset(serviceType)

  switch (serviceType) {
    case 'postgres':
      return postgres
    case 'mariadb':
      return mariadb
    case 'mysql':
      return mysql
    case 'redis':
      return redis
    case 'valkey':
      return valkey
    case 'wodenbase':
      return wodenbase
    case 'mongodb':
      return mongodb
    case 's3':
    case 'rustfs':
    case 'minio':
      return s3
    default:
      return { overrides: {}, ownedFields: [], ui: null }
  }
}

// -----------------------------------------------------------------------------
// MariaDB preset — managed WAL-G image + custom.
// -----------------------------------------------------------------------------

// Pinned to the digest of `ghcr.io/web-casa/mariadb-walg:11.4` published by
// `.github/workflows/database-images.yml` -- `validate_immutable_mariadb_image`
// in mariadb.rs requires a real repository@sha256:<digest> reference for any
// non-default MariaDB image, so a mutable tag here is rejected at creation.
export const MARIADB_MANAGED_IMAGE =
  'ghcr.io/web-casa/mariadb-walg@sha256:ba06aa8a5e46345fd796863fe28a93212e0906e658a84956ebea3d00ae6086b2'

export const MARIADB_OPTIONS: PresetOption[] = [
  {
    id: 'managed',
    title: 'MariaDB 11.4',
    subtitle: 'Managed + WAL-G',
    value: MARIADB_MANAGED_IMAGE,
  },
  {
    id: '11.8',
    title: 'MariaDB 11.8',
    subtitle: 'Official image',
    value: 'mariadb:11.8',
  },
  {
    id: '12.3',
    title: 'MariaDB 12.3',
    subtitle: 'Official image',
    value: 'mariadb:12.3',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'MariaDB-compatible',
    custom: true,
  },
]

export function useMariDbPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: 'managed',
        title: 'MariaDB 11.4',
        subtitle: t('servicePresets.managedWalg'),
        value: MARIADB_MANAGED_IMAGE,
      },
      {
        id: '11.8',
        title: 'MariaDB 11.8',
        subtitle: isZh ? '官方镜像' : 'Official image',
        value: 'mariadb:11.8',
      },
      {
        id: '12.3',
        title: 'MariaDB 12.3',
        subtitle: isZh ? '官方镜像' : 'Official image',
        value: 'mariadb:12.3',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.mariadb.customSubtitle'),
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  const overrides: Record<string, string | undefined> = {
    docker_image: resolved || undefined,
  }

  return {
    overrides,
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={t('servicePresets.mariadb.label')}
        description={t('servicePresets.mariadb.description')}
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder={t('servicePresets.mariadb.customPlaceholder')}
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// Postgres preset — only the managed walg image + custom (with PITR warning).
// -----------------------------------------------------------------------------

export const POSTGRES_MANAGED_IMAGE = 'ghcr.io/web-casa/postgres-walg:18-bookworm'

export const POSTGRES_OPTIONS: PresetOption[] = [
  {
    id: '17',
    title: 'PostgreSQL 17',
    subtitle: 'Managed + WAL-G',
    value: 'ghcr.io/web-casa/postgres-walg:17-bookworm',
    hint: 'PITR ready',
    supportsPitr: true,
  },
  {
    id: 'managed',
    title: 'PostgreSQL 18',
    subtitle: 'Managed + WAL-G',
    value: POSTGRES_MANAGED_IMAGE,
    hint: 'PITR ready',
    supportsPitr: true,
  },
  {
    id: '19',
    title: 'PostgreSQL 19',
    subtitle: 'Official image',
    value: 'postgres:19',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'No PITR',
    custom: true,
  },
]

export function usePostgresPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: '17',
        title: 'PostgreSQL 17',
        subtitle: t('servicePresets.managedWalg'),
        value: 'ghcr.io/web-casa/postgres-walg:17-bookworm',
        hint: t('servicePresets.pitrReady'),
        supportsPitr: true,
      },
      {
        id: 'managed',
        title: 'PostgreSQL 18',
        subtitle: t('servicePresets.managedWalg'),
        value: POSTGRES_MANAGED_IMAGE,
        hint: t('servicePresets.pitrReady'),
        supportsPitr: true,
      },
      {
        id: '19',
        title: 'PostgreSQL 19',
        subtitle: isZh ? '官方镜像' : 'Official image',
        value: 'postgres:19',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.noPitr'),
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  const overrides: Record<string, string | undefined> = {
    docker_image: resolved || undefined,
  }

  return {
    overrides,
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={t('servicePresets.postgres.label')}
        description={t('servicePresets.postgres.description')}
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder={t('servicePresets.postgres.customPlaceholder')}
        pitrWarning={!option?.supportsPitr}
        pitrManagedImage={POSTGRES_MANAGED_IMAGE}
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// Redis preset — managed image (RDB snapshots streamed to S3 by its bundled
// WAL-G) + custom (snapshot staged on local disk, then uploaded).
// Postgres-style "WAL-G / PITR" wording is deliberately avoided here: Redis
// has no WAL, and users read "WAL-G" as a PostgreSQL feature.
// PITR is not implemented for Redis; restore is always LATEST.
// -----------------------------------------------------------------------------

export const REDIS_MANAGED_IMAGE = DEFAULT_REDIS_IMAGE

export const REDIS_OPTIONS: PresetOption[] = [
  {
    id: '7.4',
    title: 'Redis 7.4',
    subtitle: 'Official image',
    value: 'redis:7.4',
  },
  {
    id: 'managed',
    title: 'Redis 8.2',
    subtitle: 'Managed image',
    value: 'redis:8.2',
    hint: 'Recommended',
  },
  {
    id: '8.12',
    title: 'Redis 8.12',
    subtitle: 'Latest 8.x',
    value: 'redis:8.12',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'Snapshots staged on disk',
    custom: true,
  },
]

export function useRedisPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: '7.4',
        title: 'Redis 7.4',
        subtitle: isZh ? '官方 LTS 镜像' : 'Official image',
        value: 'redis:7.4',
      },
      {
        id: 'managed',
        title: 'Redis 8.2',
        subtitle: isZh ? '推荐版本' : 'Recommended',
        value: 'redis:8.2',
        hint: t('servicePresets.redis.managedHint'),
      },
      {
        id: '8.12',
        title: 'Redis 8.12',
        subtitle: isZh ? '官方最新版本' : 'Latest official',
        value: 'redis:8.12',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.redis.customSubtitle'),
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  const overrides: Record<string, string | undefined> = {
    docker_image: resolved || undefined,
  }

  return {
    overrides,
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={t('servicePresets.redis.label')}
        description={t('servicePresets.redis.description')}
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder={t('servicePresets.redis.customPlaceholder')}
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// MongoDB preset — managed image (mongodump streamed to S3 by its bundled
// WAL-G) + custom (dump staged on local disk, then uploaded).
// PITR is not implemented for MongoDB; restore is always LATEST.
// -----------------------------------------------------------------------------

export const MONGO_MANAGED_IMAGE = 'ghcr.io/web-casa/mongodb-walg:8.0'

export const MONGO_OPTIONS: PresetOption[] = [
  {
    id: 'managed',
    title: 'MongoDB 8',
    subtitle: 'Managed image',
    value: MONGO_MANAGED_IMAGE,
    hint: 'Dumps streamed to S3',
  },
  {
    id: '9',
    title: 'MongoDB 9',
    subtitle: 'Official image',
    value: 'mongo:9',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'Dumps staged on disk',
    custom: true,
  },
]

export function useMongodbPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: 'managed',
        title: 'MongoDB 8',
        subtitle: t('servicePresets.managedImage'),
        value: MONGO_MANAGED_IMAGE,
        hint: t('servicePresets.mongodb.managedHint'),
      },
      {
        id: '9',
        title: 'MongoDB 9',
        subtitle: isZh ? '官方镜像' : 'Official image',
        value: 'mongo:9',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.mongodb.customSubtitle'),
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  const overrides: Record<string, string | undefined> = {
    docker_image: resolved || undefined,
  }

  return {
    overrides,
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={t('servicePresets.mongodb.label')}
        description={t('servicePresets.mongodb.description')}
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder={t('servicePresets.mongodb.customPlaceholder')}
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// MySQL preset — 8.4 LTS (default), 9.7, 26.10 + custom.
// -----------------------------------------------------------------------------

export const MYSQL_OPTIONS: PresetOption[] = [
  { id: '8.4', title: 'MySQL 8.4', subtitle: 'LTS (Recommended)', value: 'mysql:8.4' },
  { id: '9.7', title: 'MySQL 9.7', subtitle: 'Innovation', value: 'mysql:9.7' },
  { id: '26.10', title: 'MySQL 26.10', subtitle: 'Latest', value: 'mysql:26.10' },
  { id: 'custom', title: 'Custom image', subtitle: 'MySQL-compatible', custom: true },
]

export function useMysqlPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('8.4')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: '8.4',
        title: 'MySQL 8.4',
        subtitle: isZh ? 'LTS 长期支持（推荐）' : 'LTS (Recommended)',
        value: 'mysql:8.4',
      },
      {
        id: '9.7',
        title: 'MySQL 9.7',
        subtitle: isZh ? '官方创新版' : 'Innovation release',
        value: 'mysql:9.7',
      },
      {
        id: '26.10',
        title: 'MySQL 26.10',
        subtitle: isZh ? '官方最新版' : 'Latest official',
        value: 'mysql:26.10',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: isZh ? '兼容 MySQL 的镜像' : 'MySQL-compatible image',
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  return {
    overrides: { docker_image: resolved || undefined },
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={isZh ? 'MySQL 版本' : 'MySQL version'}
        description={
          isZh
            ? '选择官方 MySQL 镜像版本或填写自定义镜像地址。'
            : 'Choose an official MySQL version or specify a custom image.'
        }
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder="mysql:8.4"
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// Valkey preset — 7.2, 8.1 (default), 9.2 + custom.
// -----------------------------------------------------------------------------

export const VALKEY_OPTIONS: PresetOption[] = [
  { id: '7.2', title: 'Valkey 7.2', subtitle: 'Official image', value: 'valkey/valkey:7.2' },
  { id: '8.1', title: 'Valkey 8.1', subtitle: 'Recommended', value: 'valkey/valkey:8.1' },
  { id: '9.2', title: 'Valkey 9.2', subtitle: 'Latest', value: 'valkey/valkey:9.2' },
  { id: 'custom', title: 'Custom image', subtitle: 'Valkey-compatible', custom: true },
]

export function useValkeyPreset(): PresetState {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState('8.1')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: '7.2',
        title: 'Valkey 7.2',
        subtitle: isZh ? '稳定维护版' : 'Stable release',
        value: 'valkey/valkey:7.2',
      },
      {
        id: '8.1',
        title: 'Valkey 8.1',
        subtitle: isZh ? '推荐版本' : 'Recommended',
        value: 'valkey/valkey:8.1',
      },
      {
        id: '9.2',
        title: 'Valkey 9.2',
        subtitle: isZh ? '官方最新版' : 'Latest official',
        value: 'valkey/valkey:9.2',
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: isZh ? '兼容 Valkey 的镜像' : 'Valkey-compatible image',
        custom: true,
      },
    ],
    [t, isZh]
  )
  const option = options.find((o) => o.id === selected)
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  return {
    overrides: { docker_image: resolved || undefined },
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={isZh ? 'Valkey 版本' : 'Valkey version'}
        description={
          isZh
            ? '开源高性能 Redis 协议兼容键值存储，默认启用密码认证与 AOF 持久化。'
            : 'Open-source Redis-compatible key-value store with password auth and AOF enabled by default.'
        }
        options={options}
        selected={selected}
        customValue={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
        customPlaceholder="valkey/valkey:8.1"
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// WodenBase preset — managed v1.1.5 default (with v1.1.4 & v1.1.3 compatible options).
// -----------------------------------------------------------------------------

export const WODENBASE_MANAGED_IMAGE = 'ghcr.io/web-casa/wodenbase:1.1.5'
export const WODENBASE_PREVIOUS_IMAGE = 'ghcr.io/web-casa/wodenbase:1.1.4'
export const WODENBASE_LEGACY_IMAGE = 'ghcr.io/web-casa/wodenbase:1.1.3'

export const WODENBASE_OPTIONS: PresetOption[] = [
  {
    id: '1.1.5',
    title: 'WodenBase 1.1.5',
    subtitle: 'Recommended',
    value: WODENBASE_MANAGED_IMAGE,
  },
  {
    id: '1.1.4',
    title: 'WodenBase 1.1.4',
    subtitle: 'Previous compatible',
    value: WODENBASE_PREVIOUS_IMAGE,
  },
  {
    id: '1.1.3',
    title: 'WodenBase 1.1.3',
    subtitle: 'Legacy compatible',
    value: WODENBASE_LEGACY_IMAGE,
  },
]

export function useWodenbasePreset(): PresetState {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const [selected, setSelected] = useState<string>('1.1.5')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: '1.1.5',
        title: 'WodenBase 1.1.5',
        subtitle: isZh ? '推荐版本' : 'Recommended',
        value: WODENBASE_MANAGED_IMAGE,
      },
      {
        id: '1.1.4',
        title: 'WodenBase 1.1.4',
        subtitle: isZh ? '上一兼容版本' : 'Previous compatible',
        value: WODENBASE_PREVIOUS_IMAGE,
      },
      {
        id: '1.1.3',
        title: 'WodenBase 1.1.3',
        subtitle: isZh ? '历史兼容版本' : 'Legacy compatible',
        value: WODENBASE_LEGACY_IMAGE,
      },
    ],
    [isZh]
  )
  const chosenImage =
    options.find((opt) => opt.id === selected)?.value ?? WODENBASE_MANAGED_IMAGE
  return {
    overrides: { docker_image: chosenImage },
    ownedFields: ['docker_image'],
    ui: (
      <PresetGroup
        label={isZh ? 'WodenBase 版本' : 'WodenBase version'}
        description={
          isZh
            ? 'MySQL 8.0.46 协议兼容的关系与向量数据库，可选开启绑定内网 8739 的 HTTPS REST SQL 与严格只读 MCP。'
            : 'MySQL 8.0.46-compatible relational and vector database with optional loopback/internal 8739 HTTPS REST SQL and strictly read-only MCP.'
        }
        options={options}
        selected={selected}
        onSelect={setSelected}
        onCustomChange={() => {}}
      />
    ),
  }
}

// -----------------------------------------------------------------------------
// S3 / RustFS preset — storage engine cards plus the buckets every linked
// environment receives.
// -----------------------------------------------------------------------------

export const S3_OPTIONS: PresetOption[] = [
  {
    id: 'rustfs',
    title: 'RustFS',
    subtitle: 'Full-featured, web console',
    value: DEFAULT_RUSTFS_IMAGE,
    hint: 'Default',
  },
  {
    id: 'garage',
    title: 'Garage',
    subtitle: 'Lightweight, S3 API only',
    value: DEFAULT_GARAGE_IMAGE,
    hint: 'Small footprint',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'RustFS-compatible',
    custom: true,
  },
]

/** Garage is offered for `s3` services only; other types keep the RustFS cards. */
export function s3OptionsFor(serviceType: string | null): PresetOption[] {
  return serviceType === 's3'
    ? S3_OPTIONS
    : S3_OPTIONS.filter((option) => option.id !== 'garage')
}

export function useS3Preset(serviceType: string | null): PresetState {
  const { t } = useI18n()
  const [selected, setSelected] = useState('rustfs')
  const [custom, setCustom] = useState('')
  const [bucketText, setBucketText] = useState('')
  const options = useMemo<PresetOption[]>(() => {
    const all: PresetOption[] = [
      {
        id: 'rustfs',
        title: 'RustFS',
        subtitle: t('servicePresets.s3.rustfsSubtitle'),
        value: DEFAULT_RUSTFS_IMAGE,
        hint: t('servicePresets.s3.rustfsHint'),
      },
      {
        id: 'garage',
        title: 'Garage',
        subtitle: t('servicePresets.s3.garageSubtitle'),
        value: DEFAULT_GARAGE_IMAGE,
        hint: t('servicePresets.s3.garageHint'),
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.s3.customSubtitle'),
        custom: true,
      },
    ]
    return serviceType === 's3'
      ? all
      : all.filter((option) => option.id !== 'garage')
  }, [serviceType, t])
  const option = options.find((o) => o.id === selected) ?? options[0]
  const resolved = option?.value ?? (option?.custom ? custom.trim() : '')
  const buckets = parseBucketInput(bucketText)
  const error = localizeBucketNamesError(buckets, t)
  const backend = option?.id === 'garage' ? 'garage' : 'rustfs'
  const overrides: Record<string, string | undefined> = {
    docker_image: resolved || undefined,
    buckets: error ? undefined : bucketsParameter(buckets),
  }
  if (serviceType === 's3') overrides.backend = backend

  return {
    overrides,
    ownedFields: ['docker_image', 'backend', 'buckets'],
    backend: serviceType === 's3' ? backend : undefined,
    error,
    ui: (
      <div className="space-y-6">
        <PresetGroup
          label={t('servicePresets.s3.label')}
          description={t('servicePresets.s3.description')}
          options={options}
          selected={option?.id ?? 'rustfs'}
          customValue={custom}
          onSelect={setSelected}
          onCustomChange={setCustom}
          customPlaceholder={t('servicePresets.s3.customPlaceholder')}
        />
        <BucketListField
          value={bucketText}
          onChange={setBucketText}
          buckets={buckets}
          error={error}
        />
      </div>
    ),
  }
}
