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
 * Parse the numeric `(major, minor)` pair from a Docker image tag
 * (e.g. `mysql:8.4`, `docker.io/library/mysql:9.7.1`, `valkey/valkey:9.2-alpine`,
 * `mariadb:11.8@sha256:...`).
 * Returns `null` for non-numeric tags such as `latest`, `lts`, or `alpine`.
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

function isVersionDowngrade(
  from: [number, number],
  to: [number, number]
): boolean {
  return to[0] < from[0] || (to[0] === from[0] && to[1] < from[1])
}

function parseSemverTuple(image?: string): [number, number, number] | null {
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
  const minor =
    parts[1] && /^\d+$/.test(parts[1]) ? Number.parseInt(parts[1], 10) : 0
  const patch =
    parts[2] && /^\d+$/.test(parts[2]) ? Number.parseInt(parts[2], 10) : 0
  return [major, minor, patch]
}

function isSemverDowngrade(
  from: [number, number, number],
  to: [number, number, number]
): boolean {
  if (to[0] !== from[0]) return to[0] < from[0]
  if (to[1] !== from[1]) return to[1] < from[1]
  return to[2] < from[2]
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

const ALLOWED_VALKEY_REPOS = new Set([
  'valkey/valkey',
  'docker.io/valkey/valkey',
  'ghcr.io/web-casa/valkey-walg',
])

const CURATED_MARIADB_OFFICIAL_IMAGES = new Set([
  'mariadb:11.4',
  'mariadb:11.8',
  'mariadb:12.3',
])

const KNOWN_MARIADB_11_4_DIGEST_IMAGES = new Set([
  'ghcr.io/web-casa/mariadb-walg@sha256:ba06aa8a5e46345fd796863fe28a93212e0906e658a84956ebea3d00ae6086b2',
  'ghcr.io/gotempsh/mariadb-walg@sha256:fa4c9247f82c47ace7c1aa9b77010870f4905bbae57c4f0aa24ae6ba3b6cdbf3',
])

function resolveMariadbImageVersion(image: string): [number, number] | null {
  if (KNOWN_MARIADB_11_4_DIGEST_IMAGES.has(image)) {
    return [11, 4]
  }
  // Mixed `tag@sha256:...` or unknown digest-only refs cannot prove a version
  // because Docker pulls by digest and ignores any tag prefix.
  if (image.includes('@')) {
    return null
  }
  return parseMysqlImageVersion(image)
}

const LEGACY_MARIADB_DEFAULT_IMAGE = 'mariadb:lts'

const SHA256_DIGEST_PATTERN = /^sha256:[0-9a-fA-F]{64}$/

function splitImageRef(image: string): {
  repo: string
  tag?: string
  digest?: string
} {
  const trimmed = image.trim()
  const atIdx = trimmed.indexOf('@')
  const repoAndTag = atIdx === -1 ? trimmed : trimmed.slice(0, atIdx)
  const digest = atIdx === -1 ? undefined : trimmed.slice(atIdx + 1)
  const colonIdx = repoAndTag.lastIndexOf(':')
  const slashIdx = repoAndTag.lastIndexOf('/')
  if (colonIdx !== -1 && colonIdx > slashIdx) {
    return {
      repo: repoAndTag.slice(0, colonIdx),
      tag: repoAndTag.slice(colonIdx + 1),
      digest,
    }
  }
  return { repo: repoAndTag, digest }
}

function isValidMariadbImage(image: string): boolean {
  const trimmed = image.trim()
  if (
    trimmed === LEGACY_MARIADB_DEFAULT_IMAGE ||
    CURATED_MARIADB_OFFICIAL_IMAGES.has(trimmed)
  ) {
    return true
  }
  if (SHA256_DIGEST_PATTERN.test(trimmed)) {
    return true
  }
  const atIdx = trimmed.indexOf('@')
  if (atIdx === -1) {
    return false
  }
  const repository = trimmed.slice(0, atIdx)
  const digest = trimmed.slice(atIdx + 1)
  return (
    repository.length > 0 &&
    !/\s/.test(repository) &&
    SHA256_DIGEST_PATTERN.test(digest)
  )
}

export type ValkeyUpgradeValidationResult =
  | { ok: true }
  | {
      ok: false
      code:
        | 'disallowed_repo'
        | 'unversioned'
        | 'unknown_current_version'
        | 'downgrade'
      from?: [number, number]
      to?: [number, number]
      reason: string
    }

/**
 * Validate a Valkey image change against the strict rules enforced by the
 * backend:
 * - Target repository must be in the managed allowlist (`valkey/valkey` or
 *   `docker.io/valkey/valkey`).
 * - Non-numeric / unversioned target tags (`latest`, `alpine`, digest-only) are
 *   always rejected, even when `currentImage === targetImage`.
 * - When changing images and `currentImage` is provided but unparseable (e.g.
 *   `latest` or digest-only), fail closed so downgrades cannot slip through.
 * - Downgrades (`target < current` by major/minor version) are rejected.
 */
export function validateValkeyUpgradeImage(
  currentImage?: string,
  targetImage?: string
): ValkeyUpgradeValidationResult {
  const current = (currentImage ?? '').trim()
  const target = (targetImage ?? '').trim()
  if (!target) {
    return { ok: true }
  }

  const { repo } = splitImageRef(target)
  if (!ALLOWED_VALKEY_REPOS.has(repo)) {
    return {
      ok: false,
      code: 'disallowed_repo',
      reason: `Valkey image repository '${repo || target}' is not in the managed allowlist (allowed: valkey/valkey, docker.io/valkey/valkey, ghcr.io/web-casa/valkey-walg).`,
    }
  }

  const to = parseMysqlImageVersion(target)
  if (to === null) {
    return {
      ok: false,
      code: 'unversioned',
      reason:
        'Valkey requires an explicit numeric version tag (for example valkey/valkey:9.2, valkey/valkey:8.1, or valkey/valkey:7.2). Tags like latest, alpine, or digest-only images are not allowed.',
    }
  }

  if (current !== target && current !== '') {
    const from = parseMysqlImageVersion(current)
    if (from === null) {
      return {
        ok: false,
        code: 'unknown_current_version',
        to,
        reason: `Current Valkey image '${current}' does not specify an explicit numeric version tag, so downgrades cannot be ruled out for '${target}'.`,
      }
    }
    if (isVersionDowngrade(from, to)) {
      return {
        ok: false,
        code: 'downgrade',
        from,
        to,
        reason: `Valkey downgrade from ${from[0]}.${from[1]} to ${to[0]}.${to[1]} is not supported.`,
      }
    }
  }

  return { ok: true }
}

/**
 * Localize a failed `validateValkeyUpgradeImage` result for UI banners.
 */
export function formatValkeyUpgradeError(
  result: Exclude<ValkeyUpgradeValidationResult, { ok: true }>,
  locale: string
): string {
  if (locale !== 'zh-CN') {
    return result.reason
  }
  switch (result.code) {
    case 'disallowed_repo':
      return 'Valkey 镜像仓库不在受管白名单内（仅允许 valkey/valkey、docker.io/valkey/valkey 或 ghcr.io/web-casa/valkey-walg）。'
    case 'unversioned':
      return 'Valkey 升级必须指定明确的数字版本标签（例如 valkey/valkey:9.2、valkey/valkey:8.1 或 valkey/valkey:7.2），不允许使用 latest、alpine 或仅 digest 的镜像。'
    case 'unknown_current_version':
      return '当前 Valkey 镜像缺少明确的数字版本标签（例如 latest 或仅 digest），无法排除降级风险，已拒绝自动原地切换。'
    case 'downgrade':
      if (result.from && result.to) {
        return `不支持 Valkey 版本降级（${result.from[0]}.${result.from[1]} → ${result.to[0]}.${result.to[1]}）。`
      }
      return '不支持 Valkey 版本降级（目标版本低于当前版本）。'
  }
}

export type MariadbUpgradeValidationResult =
  | { ok: true }
  | {
      ok: false
      code:
        | 'invalid_image'
        | 'mutable_target'
        | 'unverifiable_digest'
        | 'downgrade'
      from?: [number, number]
      to?: [number, number]
      reason: string
    }

/**
 * Validate a MariaDB image change against the backend `validate_mariadb_image`
 * rules plus downgrade protection:
 * - Target must be one of the curated official tags (`mariadb:11.4`,
 *   `mariadb:11.8`, `mariadb:12.3`), legacy `mariadb:lts`, or an immutable
 *   `repository@sha256:<64-hex>` / `sha256:<64-hex>` digest reference.
 * - When changing from a numeric current version (e.g. `mariadb:12.3`),
 *   mutable non-numeric targets such as `mariadb:lts` are rejected so they
 *   cannot bypass downgrade checks.
 * - When both current and target images have numeric version tags, downgrades
 *   (`target < current` by major/minor version) are rejected.
 */
export function validateMariadbUpgradeImage(
  currentImage?: string,
  targetImage?: string
): MariadbUpgradeValidationResult {
  const current = (currentImage ?? '').trim()
  const target = (targetImage ?? '').trim()
  if (!target) {
    return { ok: true }
  }

  if (!isValidMariadbImage(target)) {
    return {
      ok: false,
      code: 'invalid_image',
      reason:
        'MariaDB requires a curated official tag (mariadb:11.4, mariadb:11.8, mariadb:12.3) or an immutable @sha256:<64-hex-digest> image reference.',
    }
  }

  if (current !== target && current !== '') {
    if (target === LEGACY_MARIADB_DEFAULT_IMAGE) {
      const from = resolveMariadbImageVersion(current) ?? undefined
      return {
        ok: false,
        code: 'mutable_target',
        from,
        reason: from
          ? `Cannot switch MariaDB from ${from[0]}.${from[1]} to mutable tag '${target}' because downgrades cannot be ruled out. Choose an explicit version tag (mariadb:11.4, mariadb:11.8, mariadb:12.3) or the managed MariaDB WAL-G digest.`
          : `Cannot switch MariaDB to mutable tag '${target}' because downgrades cannot be ruled out.`,
      }
    }
    if (current === LEGACY_MARIADB_DEFAULT_IMAGE) {
      if (
        CURATED_MARIADB_OFFICIAL_IMAGES.has(target) ||
        KNOWN_MARIADB_11_4_DIGEST_IMAGES.has(target)
      ) {
        return { ok: true }
      }
      return {
        ok: false,
        code: 'unverifiable_digest',
        reason: `Cannot verify safe MariaDB migration from '${current}' to '${target}'. Choose a curated version tag (mariadb:11.4, mariadb:11.8, mariadb:12.3) or the managed MariaDB WAL-G digest.`,
      }
    }
    const from = resolveMariadbImageVersion(current)
    if (from === null) {
      return {
        ok: false,
        code: 'unverifiable_digest',
        reason: `Current MariaDB image '${current}' does not specify a verifiable version; refusing automatic switch to '${target}'.`,
      }
    }
    const to = resolveMariadbImageVersion(target)
    if (to === null) {
      return {
        ok: false,
        code: 'unverifiable_digest',
        from,
        reason: `MariaDB upgrade target '${target}' does not specify a verifiable version; choose a curated version tag (mariadb:11.4, mariadb:11.8, mariadb:12.3) or the managed MariaDB WAL-G digest.`,
      }
    }
    if (isVersionDowngrade(from, to)) {
      return {
        ok: false,
        code: 'downgrade',
        from,
        to,
        reason: `MariaDB downgrade from ${from[0]}.${from[1]} to ${to[0]}.${to[1]} is not supported.`,
      }
    }
  }

  return { ok: true }
}

/**
 * Localize a failed `validateMariadbUpgradeImage` result for UI banners.
 */
export function formatMariadbUpgradeError(
  result: Exclude<MariadbUpgradeValidationResult, { ok: true }>,
  locale: string
): string {
  if (locale !== 'zh-CN') {
    return result.reason
  }
  switch (result.code) {
    case 'invalid_image':
      return 'MariaDB 镜像必须为受管白名单标签（mariadb:11.4、mariadb:11.8、mariadb:12.3）或不可变的 @sha256:<64位十六进制摘要> 引用。'
    case 'mutable_target':
      if (result.from) {
        return `不能将 MariaDB 从 ${result.from[0]}.${result.from[1]} 切换到可变标签（如 mariadb:lts），因为无法排除降级风险。请选择明确的版本标签或受管 MariaDB WAL-G 摘要。`
      }
      return '不能切换到可变非数字标签（如 mariadb:lts），因为无法排除降级风险。'
    case 'unverifiable_digest':
      return '当前或目标 MariaDB 摘要镜像无法校验确切版本，无法排除降级风险，已拒绝自动切换。请选择受管版本标签（mariadb:11.4、mariadb:11.8、mariadb:12.3）或受管 MariaDB WAL-G 摘要。'
    case 'downgrade':
      if (result.from && result.to) {
        return `不支持 MariaDB 版本降级（${result.from[0]}.${result.from[1]} → ${result.to[0]}.${result.to[1]}）。`
      }
      return '不支持 MariaDB 版本降级（目标版本低于当前版本）。'
  }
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
        image: 'ghcr.io/web-casa/postgres-walg:18-bookworm',
        label: 'PostgreSQL 18 + WAL-G',
      },
      {
        image: 'ghcr.io/web-casa/postgres-walg:17-bookworm',
        label: 'PostgreSQL 17 + WAL-G',
      },
      {
        image: 'ghcr.io/web-casa/pgvector-walg:pg18',
        label: 'pgvector 18 + WAL-G',
      },
      {
        image: 'ghcr.io/web-casa/pgvector-walg:pg17',
        label: 'pgvector 17 + WAL-G',
      },
      {
        image: 'ghcr.io/web-casa/timescaledb-walg:pg18',
        label: 'TimescaleDB (PG 18) + WAL-G',
      },
    ]
  }
  if (serviceType === 'mariadb') {
    const allMariadbImages = [
      { image: 'mariadb:12.3', label: 'MariaDB 12.3' },
      { image: 'mariadb:11.8', label: 'MariaDB 11.8' },
      { image: 'mariadb:11.4', label: 'MariaDB 11.4' },
    ]
    const currentVersion = parseMysqlImageVersion(currentImage)
    if (currentVersion !== null) {
      return allMariadbImages.filter((candidate) => {
        const candidateVersion = parseMysqlImageVersion(candidate.image)
        return (
          candidateVersion === null ||
          !isVersionDowngrade(currentVersion, candidateVersion)
        )
      })
    }
    return allMariadbImages
  }
  if (serviceType === 'mongodb') {
    return [
      {
        image: 'ghcr.io/web-casa/mongodb-walg:8.0',
        label: 'MongoDB 8.0 + WAL-G',
      },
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
    const allValkeyImages = [
      { image: 'valkey/valkey:9.2', label: 'Valkey 9.2' },
      { image: 'valkey/valkey:8.1', label: 'Valkey 8.1' },
      { image: 'valkey/valkey:7.2', label: 'Valkey 7.2' },
    ]
    const currentVersion = parseMysqlImageVersion(currentImage)
    if (currentVersion !== null) {
      return allValkeyImages.filter((candidate) => {
        const candidateVersion = parseMysqlImageVersion(candidate.image)
        return (
          candidateVersion === null ||
          !isVersionDowngrade(currentVersion, candidateVersion)
        )
      })
    }
    return allValkeyImages
  }
  if (serviceType === 'wodenbase') {
    const allWodenbaseImages: SupportedImage[] = [
      {
        image: 'ghcr.io/web-casa/wodenbase:1.1.5',
        label: 'WodenBase 1.1.5',
      },
      {
        image: 'ghcr.io/web-casa/wodenbase:1.1.4',
        label: 'WodenBase 1.1.4',
      },
      {
        image: 'ghcr.io/web-casa/wodenbase:1.1.3',
        label: 'WodenBase 1.1.3',
      },
    ]
    const currentVersion = parseSemverTuple(currentImage)
    if (currentVersion !== null) {
      return allWodenbaseImages.filter((candidate) => {
        const candidateVersion = parseSemverTuple(candidate.image)
        return (
          candidateVersion === null ||
          !isSemverDowngrade(currentVersion, candidateVersion)
        )
      })
    }
    return allWodenbaseImages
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
