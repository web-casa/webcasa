// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Service-type-specific copy for what linking a project to a managed service
 * actually gives it. Linking itself only records the link; each engine creates
 * the per-environment resource on that environment's first deployment (see
 * each provider's `get_runtime_env_vars`), and they differ:
 *
 * - PostgreSQL / MariaDB / MongoDB: a named database (`<project>_<env>` by
 *   default; per-project or custom names are also possible).
 * - Redis / KV: a logical database index (1-15) on the shared instance.
 * - S3 / RustFS / MinIO / Blob: a bucket named `<project>-<env>`.
 */

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export type LinkedResourceKind = 'database' | 'redis' | 'bucket' | 'other'

export function linkedResourceKind(serviceType: string): LinkedResourceKind {
  switch (serviceType) {
    case 'postgres':
    case 'mariadb':
    case 'mongodb':
      return 'database'
    case 'redis':
    case 'kv':
      return 'redis'
    case 's3':
    case 'rustfs':
    case 'minio':
    case 'blob':
      return 'bucket'
    default:
      return 'other'
  }
}

export interface LinkedResourceCopy {
  /** Sentence before the example name, e.g. "Each linked environment gets its own". */
  lead: string
  /** Example resource name rendered as code, when the engine has one. */
  example?: string
  /** Sentence after the example name. */
  trail: string
}

/** What a linked project gets from this service, per environment. */
export function linkedResourceCopy(
  serviceType: string,
  t: TranslateFn = defaultT
): LinkedResourceCopy {
  switch (linkedResourceKind(serviceType)) {
    case 'database':
      return {
        lead: t('serviceShared.linkCopy.database.lead'),
        example: '<project>_<env>',
        trail: t('serviceShared.linkCopy.database.trail'),
      }
    case 'redis':
      return {
        lead: t('serviceShared.linkCopy.redis.lead'),
        trail: t('serviceShared.linkCopy.noExtraServices'),
      }
    case 'bucket':
      return {
        lead: t('serviceShared.linkCopy.bucket.lead'),
        example: '<project>-<env>',
        trail: t('serviceShared.linkCopy.bucket.trail'),
      }
    case 'other':
      return {
        lead: t('serviceShared.linkCopy.other.lead'),
        trail: t('serviceShared.linkCopy.noExtraServices'),
      }
  }
}

/** Hint next to the "Advanced configuration" toggle on the create form. */
export function advancedParamsHint(
  serviceType: string,
  t: TranslateFn = defaultT
): string {
  switch (linkedResourceKind(serviceType)) {
    case 'database':
      return t('serviceShared.advancedHint.database')
    case 'redis':
      return t('serviceShared.advancedHint.redis')
    case 'bucket':
      return t('serviceShared.advancedHint.bucket')
    case 'other':
      return t('serviceShared.advancedHint.other')
  }
}

/** Body of the "Create and link to <project>" notice. */
export function createAndLinkDescription(
  serviceType: string,
  t: TranslateFn = defaultT
): string {
  switch (linkedResourceKind(serviceType)) {
    case 'database':
      return t('serviceShared.createAndLink.database')
    case 'redis':
      return t('serviceShared.createAndLink.redis')
    case 'bucket':
      return t('serviceShared.createAndLink.bucket')
    case 'other':
      return t('serviceShared.createAndLink.other')
  }
}
