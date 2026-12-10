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
  const redis = useRedisPreset()
  const mongodb = useMongodbPreset()
  const s3 = useS3Preset(serviceType)

  switch (serviceType) {
    case 'postgres':
      return postgres
    case 'mariadb':
      return mariadb
    case 'redis':
      return redis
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

// Pinned to the digest printed by .github/workflows/mariadb-walg-image.yml's
// first run on main (11.4.12-walg-v3.0.8) -- validate_immutable_mariadb_image
// in mariadb.rs requires a real repository@sha256:<digest> reference for any
// non-default MariaDB image, so a mutable tag here is rejected at creation.
export const MARIADB_MANAGED_IMAGE =
  'ghcr.io/gotempsh/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3'

export const MARIADB_OPTIONS: PresetOption[] = [
  {
    id: 'managed',
    title: 'MariaDB 11.4',
    subtitle: 'Managed + WAL-G',
    value: MARIADB_MANAGED_IMAGE,
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'MariaDB-compatible',
    custom: true,
  },
]

export function useMariDbPreset(): PresetState {
  const { t } = useI18n()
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
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.mariadb.customSubtitle'),
        custom: true,
      },
    ],
    [t]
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

export const POSTGRES_MANAGED_IMAGE = 'gotempsh/postgres-walg:18-bookworm'

export const POSTGRES_OPTIONS: PresetOption[] = [
  {
    id: 'managed',
    title: 'PostgreSQL 18',
    subtitle: 'Managed + WAL-G',
    value: POSTGRES_MANAGED_IMAGE,
    hint: 'PITR ready',
    supportsPitr: true,
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'No PITR',
    custom: true,
  },
]

export function usePostgresPreset(): PresetState {
  const { t } = useI18n()
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: 'managed',
        title: 'PostgreSQL 18',
        subtitle: t('servicePresets.managedWalg'),
        value: POSTGRES_MANAGED_IMAGE,
        hint: t('servicePresets.pitrReady'),
        supportsPitr: true,
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.noPitr'),
        custom: true,
      },
    ],
    [t]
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
    id: 'managed',
    title: 'Redis 8',
    subtitle: 'Managed image',
    value: REDIS_MANAGED_IMAGE,
    hint: 'RDB snapshots streamed to S3',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'Snapshots staged on disk',
    custom: true,
  },
]

export function useRedisPreset(): PresetState {
  const { t } = useI18n()
  const [selected, setSelected] = useState('managed')
  const [custom, setCustom] = useState('')
  const options = useMemo<PresetOption[]>(
    () => [
      {
        id: 'managed',
        title: 'Redis 8',
        subtitle: t('servicePresets.managedImage'),
        value: REDIS_MANAGED_IMAGE,
        hint: t('servicePresets.redis.managedHint'),
      },
      {
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.redis.customSubtitle'),
        custom: true,
      },
    ],
    [t]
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

export const MONGO_MANAGED_IMAGE = 'gotempsh/mongodb-walg:8.0'

export const MONGO_OPTIONS: PresetOption[] = [
  {
    id: 'managed',
    title: 'MongoDB 8',
    subtitle: 'Managed image',
    value: MONGO_MANAGED_IMAGE,
    hint: 'Dumps streamed to S3',
  },
  {
    id: 'custom',
    title: 'Custom image',
    subtitle: 'Dumps staged on disk',
    custom: true,
  },
]

export function useMongodbPreset(): PresetState {
  const { t } = useI18n()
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
        id: 'custom',
        title: t('servicePresets.customImage'),
        subtitle: t('servicePresets.mongodb.customSubtitle'),
        custom: true,
      },
    ],
    [t]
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
