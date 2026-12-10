// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const S3_SERVICE_TYPES = ['s3', 'blob', 'rustfs', 'minio']

export type S3Engine = 'rustfs' | 'garage' | 'minio'

/**
 * Canonical storage engine behind an S3-compatible service, or `null` for
 * other service types. Kept independent of display localization so capability
 * checks never compare translated strings.
 */
export function s3EngineId(
  serviceType: string,
  parameters: Record<string, unknown> | null | undefined
): S3Engine | null {
  if (!S3_SERVICE_TYPES.includes(serviceType)) return null
  if (serviceType === 'minio') return 'minio'
  const backend = String(parameters?.backend ?? '')
    .trim()
    .toLowerCase()
  switch (backend) {
    case 'garage':
      return 'garage'
    case 'minio':
      return 'minio'
    default:
      return 'rustfs'
  }
}

export function isLegacyMinioEngine(
  serviceType: string,
  parameters: Record<string, unknown> | null | undefined
): boolean {
  return s3EngineId(serviceType, parameters) === 'minio'
}

/**
 * Storage engine display label behind an S3-compatible service, or `null` for
 * other service types. Services created before engines were selectable have no
 * `backend` and run RustFS; legacy MinIO services keep their own type.
 */
export function s3EngineLabel(
  serviceType: string,
  parameters: Record<string, unknown> | null | undefined,
  t: TranslateFn = defaultT
): string | null {
  const engine = s3EngineId(serviceType, parameters)
  if (!engine) return null
  switch (engine) {
    case 'garage':
      return 'Garage'
    case 'minio':
      return t('serviceDetail.s3Engine.minioLegacy')
    case 'rustfs':
      return 'RustFS'
  }
}

/** Whether data can be copied into/out of this service by the S3 migration. */
export function s3MigrationSupported(
  serviceType: string,
  parameters: Record<string, unknown> | null | undefined
): boolean {
  const engine = s3EngineId(serviceType, parameters)
  return engine === 'rustfs' || engine === 'garage'
}
