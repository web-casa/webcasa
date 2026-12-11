// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'
import { DEFAULT_REDIS_IMAGE } from '@/lib/service-images'
import { z } from 'zod'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export function createUpgradeFormSchema(t: TranslateFn = defaultT) {
  return z.object({
    docker_image: z
      .string()
      .min(1, t('serviceUpgradeShared.validation.imageRequired'))
      .regex(/^[\w.\-/:@]+$/, t('serviceUpgradeShared.validation.imageInvalid')),
  })
}

export const upgradeFormSchema = createUpgradeFormSchema()

export type UpgradeFormValues = z.infer<typeof upgradeFormSchema>

export interface SupportedImage {
  image: string
  label: string
}

const WALG_IMAGE_PATTERN =
  /^(?:ghcr\.io\/(?:web-casa|gotempsh)|gotempsh)\/[a-z0-9._-]+-walg(?:[:@].+)?$/i

/**
 * Returns true when `image` refers to a managed WAL-G image from either
 * `gotempsh/*-walg`, `ghcr.io/gotempsh/*-walg`, or `ghcr.io/web-casa/*-walg`.
 */
export function isWalgImage(image?: string): boolean {
  if (!image) return false
  return WALG_IMAGE_PATTERN.test(image.trim())
}

/**
 * Returns the list of safe upgrade images for a given service type.
 *
 * PostgreSQL cross-major upgrades require pg_upgrade or dump/restore rather
 * than an in-place image swap, so PostgreSQL stays constrained to its safe
 * WAL-G catalog here.
 */
// Pure catalog helper shared with the service edit form.
export function getSupportedImages(serviceType: string): SupportedImage[] {
  if (serviceType === 'postgres') {
    return [
      {
        image: 'gotempsh/postgres-walg:18-bookworm',
        label: 'PostgreSQL 18 + WAL-G',
      },
      {
        image: 'gotempsh/postgres-walg:17-bookworm',
        label: 'PostgreSQL 17 + WAL-G',
      },
      { image: 'gotempsh/pgvector-walg:pg18', label: 'pgvector 18 + WAL-G' },
      { image: 'gotempsh/pgvector-walg:pg17', label: 'pgvector 17 + WAL-G' },
      {
        image: 'gotempsh/timescaledb-walg:pg18',
        label: 'TimescaleDB (PG 18) + WAL-G',
      },
    ]
  }
  if (serviceType === 'mariadb') {
    return [
      { image: 'mariadb:12.3', label: 'MariaDB 12.3' },
      { image: 'mariadb:11.8', label: 'MariaDB 11.8' },
      { image: 'mariadb:11.4', label: 'MariaDB 11.4' },
    ]
  }
  if (serviceType === 'mongodb') {
    return [
      { image: 'gotempsh/mongodb-walg:8.0', label: 'MongoDB 8.0 + WAL-G' },
      { image: 'mongo:9', label: 'MongoDB 9' },
      { image: 'mongo:8', label: 'MongoDB 8' },
    ]
  }
  if (serviceType === 'redis') {
    return [
      { image: DEFAULT_REDIS_IMAGE, label: 'Redis 8 + WAL-G' },
      { image: 'redis:8.12', label: 'Redis 8.12' },
      { image: 'redis:8.2', label: 'Redis 8.2' },
      { image: 'redis:7.4', label: 'Redis 7.4' },
    ]
  }
  if (serviceType === 'valkey') {
    return [
      { image: 'valkey/valkey:9.2', label: 'Valkey 9.2' },
      { image: 'valkey/valkey:8.1', label: 'Valkey 8.1' },
      { image: 'valkey/valkey:7.2', label: 'Valkey 7.2' },
    ]
  }
  if (serviceType === 'mysql') {
    return [
      { image: 'mysql:26.10', label: 'MySQL 26.10' },
      { image: 'mysql:9.7', label: 'MySQL 9.7' },
      { image: 'mysql:8.4', label: 'MySQL 8.4' },
    ]
  }
  if (serviceType === 'tursodb') {
    return [
      {
        image: 'ghcr.io/tursodatabase/libsql-server:latest',
        label: 'TursoDB (latest)',
      },
    ]
  }
  return []
}

export interface UpgradeServiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceId: number
  serviceName: string
  currentImage?: string
  serviceType: string
  /** Called after a successful upgrade so the parent can refetch service data. */
  onSuccess?: () => void
}
