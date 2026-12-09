// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { CreatableServiceTypeRoute } from '@/api/client'
import type { TranslateFn, TranslationKey } from '@/i18n'

export interface AddServiceTypeOption {
  id: CreatableServiceTypeRoute
  name: string
  description: string
}

/**
 * The "Add Service" picker's catalogue, shared by every project configurator
 * (new-project wizard, manual setup, templates) so they can't drift out of
 * sync with each other or with the backend's `ServiceTypeRoute` values.
 */
export const ADD_SERVICE_TYPES: AddServiceTypeOption[] = [
  {
    id: 'postgres',
    name: 'PostgreSQL',
    description: 'Reliable Relational Database',
  },
  {
    id: 'mariadb',
    name: 'MariaDB',
    description: 'MySQL-compatible Database',
  },
  {
    id: 'mongodb',
    name: 'MongoDB',
    description: 'NoSQL Document Database',
  },
  {
    id: 'redis',
    name: 'Redis',
    description: 'In-Memory Data Store',
  },
  {
    id: 's3',
    name: 'S3 / RustFS',
    description: 'S3-compatible Object Storage',
  },
]

const SERVICE_TYPE_KEYS: Partial<
  Record<
    CreatableServiceTypeRoute,
    {
      name: TranslationKey
      description: TranslationKey
    }
  >
> = {
  postgres: {
    name: 'projectAddService.postgres.name',
    description: 'projectAddService.postgres.description',
  },
  mariadb: {
    name: 'projectAddService.mariadb.name',
    description: 'projectAddService.mariadb.description',
  },
  mongodb: {
    name: 'projectAddService.mongodb.name',
    description: 'projectAddService.mongodb.description',
  },
  redis: {
    name: 'projectAddService.redis.name',
    description: 'projectAddService.redis.description',
  },
  s3: {
    name: 'projectAddService.s3.name',
    description: 'projectAddService.s3.description',
  },
}

/**
 * Returns the localized "Add Service" catalogue while preserving canonical
 * backend `id` keys. Falls back to `ADD_SERVICE_TYPES` when `t` is omitted.
 */
export function getAddServiceTypes(t?: TranslateFn): AddServiceTypeOption[] {
  if (!t) return ADD_SERVICE_TYPES
  return ADD_SERVICE_TYPES.map((option) => {
    const keys = SERVICE_TYPE_KEYS[option.id]
    if (!keys) return option
    return {
      ...option,
      name: t(keys.name),
      description: t(keys.description),
    }
  })
}

/**
 * Returns the localized display label for a service type id, falling back to
 * the raw `serviceType` string for unknown types.
 */
export function getAddServiceTypeLabel(
  serviceType: string,
  t?: TranslateFn
): string {
  const normalized = serviceType.trim().toLowerCase()
  const match = getAddServiceTypes(t).find((option) => option.id === normalized)
  return match?.name ?? serviceType
}
