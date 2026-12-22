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
 * Parse the numeric `(major, minor)` pair from a MySQL Docker image tag
 * (e.g. `mysql:8.4`, `docker.io/library/mysql:9.7.1`, `mysql:26.10@sha256:...`).
 * Returns `null` for non-numeric tags such as `latest` or `lts`.
 */
export function parseMysqlImageVersion(
  image?: string
): [number, number] | null {
  if (!image) return null
  const withoutDigest = image.split('@')[0] ?? image
  const colonIdx = withoutDigest.lastIndexOf(':')
  if (colonIdx === -1) return null
  const tag = withoutDigest.slice(colonIdx + 1)
  if (!tag || tag.includes('/')) return null
  const parts = tag.split(/[.\-_]/)
  const majorRaw = parts[0]
  if (!majorRaw || !/^\d+$/.test(majorRaw)) return null
  const major = Number.parseInt(majorRaw, 10)
  const minorRaw = parts[1]
  const minor =
    minorRaw && /^\d+$/.test(minorRaw) ? Number.parseInt(minorRaw, 10) : 0
  return [major, minor]
}

export type MysqlUpgradeValidationResult =
  | { ok: true }
  | {
      ok: false
      code: 'skip_lts' | 'unversioned' | 'downgrade'
      reason: string
    }

/**
 * Validate a MySQL image change against the same safety rules enforced by the
 * backend:
 * - No-op changes (`currentImage.trim() === targetImage.trim()`) are allowed.
 * - Non-numeric / unversioned target tags (`latest`, `lts`, digest-only) are rejected.
 * - Major downgrades (`target.major < current.major`) are rejected.
 * - Direct jumps from 8.x to 26.x+ (skipping 9.7 LTS) are rejected.
 */
export function validateMysqlUpgradeImage(
  currentImage?: string,
  targetImage?: string
): MysqlUpgradeValidationResult {
  const current = (currentImage ?? '').trim()
  const target = (targetImage ?? '').trim()
  if (!target || current === target) {
    return { ok: true }
  }

  const to = parseMysqlImageVersion(target)
  if (to === null) {
    return {
      ok: false,
      code: 'unversioned',
      reason:
        'MySQL requires an explicit numeric version tag (for example mysql:8.4, mysql:9.7, or mysql:26.10). Tags like latest, lts, or digest-only images are not allowed.',
    }
  }

  const from = parseMysqlImageVersion(current)
  if (from !== null) {
    if (to[0] < from[0]) {
      return {
        ok: false,
        code: 'downgrade',
        reason: `MySQL major downgrade from ${from[0]}.${from[1]} to ${to[0]}.${to[1]} is not supported.`,
      }
    }
    if (from[0] === 8 && to[0] >= 26) {
      return {
        ok: false,
        code: 'skip_lts',
        reason:
          'MySQL 8.x cannot skip 9.7 LTS to upgrade directly to 26.x. Upgrade to mysql:9.7 first, verify health, then upgrade to 26.10.',
      }
    }
  }

  return { ok: true }
}

/**
 * Localize a failed `validateMysqlUpgradeImage` result for UI banners.
 */
export function formatMysqlUpgradeError(
  result: Exclude<MysqlUpgradeValidationResult, { ok: true }>,
  locale: string
): string {
  if (locale !== 'zh-CN') {
    return result.reason
  }
  switch (result.code) {
    case 'unversioned':
      return 'MySQL 升级必须指定明确的数字版本标签（例如 mysql:8.4、mysql:9.7 或 mysql:26.10），不允许使用 latest、lts 或仅 digest 的镜像。'
    case 'downgrade':
      return '不支持 MySQL 主版本降级（目标主版本低于当前主版本）。'
    case 'skip_lts':
      return 'MySQL 8.x 不可跳过 9.7 LTS 直升 26.x。请先升级到 mysql:9.7 并验证健康，再升级到 26.10。'
  }
}

/**
 * Returns true when a MySQL upgrade attempts to jump directly from 8.x (8.4 LTS)
 * to 26.x+ (26.10), skipping the required 9.7 LTS intermediate hop.
 */
export function isSkippedMysqlMajorUpgrade(
  currentImage?: string,
  targetImage?: string
): boolean {
  const result = validateMysqlUpgradeImage(currentImage, targetImage)
  return !result.ok && result.code === 'skip_lts'
}

/**
 * Returns the list of safe upgrade images for a given service type.
 *
 * PostgreSQL cross-major upgrades require pg_upgrade or dump/restore rather
 * than an in-place image swap, so PostgreSQL stays constrained to its safe
 * WAL-G catalog here. MySQL 8.x cannot jump directly to 26.x without first
 * upgrading to 9.7 LTS.
 */
// Pure catalog helper shared with the service edit form.
export function getSupportedImages(
  serviceType: string,
  currentImage?: string
): SupportedImage[] {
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
  if (serviceType === 'wodenbase') {
    return [
      {
        image: 'ghcr.io/web-casa/wodenbase:1.1.3',
        label: 'WodenBase 1.1.3',
      },
    ]
  }
  if (serviceType === 'mysql') {
    const allMysqlImages = [
      { image: 'mysql:26.10', label: 'MySQL 26.10' },
      { image: 'mysql:9.7', label: 'MySQL 9.7' },
      { image: 'mysql:8.4', label: 'MySQL 8.4' },
    ]
    if (parseMysqlImageVersion(currentImage)?.[0] === 8) {
      return allMysqlImages.filter(
        (candidate) => !isSkippedMysqlMajorUpgrade(currentImage, candidate.image)
      )
    }
    return allMysqlImages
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
