// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn, TranslationKey } from '@/i18n'

/** Alias for callers referencing TFunction. */
export type TFunction = TranslateFn

const FIELD_LABEL_KEYS = new Map<string, TranslationKey>([
  ['host', 'serviceSchema.field.host'],
  ['port', 'serviceSchema.field.port'],
  ['database', 'serviceSchema.field.database'],
  ['username', 'serviceSchema.field.username'],
  ['password', 'serviceSchema.field.password'],
  ['root_password', 'serviceSchema.field.root_password'],
  ['auth_token', 'serviceSchema.field.auth_token'],
  ['docker_image', 'serviceSchema.field.docker_image'],
  ['max_connections', 'serviceSchema.field.max_connections'],
  ['ssl_mode', 'serviceSchema.field.ssl_mode'],
  ['size_profile', 'serviceSchema.field.size_profile'],
  ['binlog_archive_interval', 'serviceSchema.field.binlog_archive_interval'],
  ['replica_set', 'serviceSchema.field.replica_set'],
  ['env', 'serviceSchema.field.env'],
  ['resources', 'serviceSchema.field.resources'],
  ['endpoint', 'serviceSchema.field.endpoint'],
  ['region', 'serviceSchema.field.region'],
  ['bucket', 'serviceSchema.field.bucket'],
  ['access_key_id', 'serviceSchema.field.access_key_id'],
  ['secret_access_key', 'serviceSchema.field.secret_access_key'],
  ['access_key', 'serviceSchema.field.access_key'],
  ['secret_key', 'serviceSchema.field.secret_key'],
  ['force_path_style', 'serviceSchema.field.force_path_style'],
  ['max_memory', 'serviceSchema.field.max_memory'],
  ['max_memory_policy', 'serviceSchema.field.max_memory_policy'],
  ['auth_source', 'serviceSchema.field.auth_source'],
  ['enable_rest', 'serviceSchema.field.enable_rest'],
  ['enable_mcp', 'serviceSchema.field.enable_mcp'],
  ['rest_port', 'serviceSchema.field.rest_port'],
  ['rest_api_key', 'serviceSchema.field.rest_api_key'],
  ['mcp_api_key', 'serviceSchema.field.mcp_api_key'],
])

const GENERIC_DESC_KEYS = new Map<string, TranslationKey>([
  ['host', 'serviceSchema.desc.generic.host'],
  ['port', 'serviceSchema.desc.generic.port'],
  ['database', 'serviceSchema.desc.generic.database'],
  ['username', 'serviceSchema.desc.generic.username'],
  ['password', 'serviceSchema.desc.generic.password'],
  ['root_password', 'serviceSchema.desc.generic.root_password'],
  ['auth_token', 'serviceSchema.desc.generic.auth_token'],
  ['docker_image', 'serviceSchema.desc.generic.docker_image'],
  ['max_connections', 'serviceSchema.desc.generic.max_connections'],
  ['ssl_mode', 'serviceSchema.desc.generic.ssl_mode'],
  ['size_profile', 'serviceSchema.desc.generic.size_profile'],
  [
    'binlog_archive_interval',
    'serviceSchema.desc.generic.binlog_archive_interval',
  ],
  ['replica_set', 'serviceSchema.desc.generic.replica_set'],
  ['env', 'serviceSchema.desc.generic.env'],
  ['resources', 'serviceSchema.desc.generic.resources'],
])

const SERVICE_DESC_KEYS = new Map<string, TranslationKey>([
  // PostgreSQL
  ['postgres:host', 'serviceSchema.desc.postgres.host'],
  ['postgres:port', 'serviceSchema.desc.postgres.port'],
  ['postgres:database', 'serviceSchema.desc.postgres.database'],
  ['postgres:username', 'serviceSchema.desc.postgres.username'],
  ['postgres:password', 'serviceSchema.desc.postgres.password'],
  ['postgres:docker_image', 'serviceSchema.desc.postgres.docker_image'],
  ['postgres:env', 'serviceSchema.desc.postgres.env'],
  // MariaDB
  ['mariadb:host', 'serviceSchema.desc.mariadb.host'],
  ['mariadb:port', 'serviceSchema.desc.mariadb.port'],
  ['mariadb:database', 'serviceSchema.desc.mariadb.database'],
  ['mariadb:username', 'serviceSchema.desc.mariadb.username'],
  ['mariadb:password', 'serviceSchema.desc.mariadb.password'],
  ['mariadb:root_password', 'serviceSchema.desc.mariadb.root_password'],
  ['mariadb:docker_image', 'serviceSchema.desc.mariadb.docker_image'],
  ['mariadb:env', 'serviceSchema.desc.mariadb.env'],
  // MySQL
  ['mysql:host', 'serviceSchema.desc.mysql.host'],
  ['mysql:port', 'serviceSchema.desc.mysql.port'],
  ['mysql:database', 'serviceSchema.desc.mysql.database'],
  ['mysql:username', 'serviceSchema.desc.mysql.username'],
  ['mysql:password', 'serviceSchema.desc.mysql.password'],
  ['mysql:root_password', 'serviceSchema.desc.mysql.root_password'],
  ['mysql:docker_image', 'serviceSchema.desc.mysql.docker_image'],
  ['mysql:env', 'serviceSchema.desc.mysql.env'],
  // MongoDB
  ['mongodb:host', 'serviceSchema.desc.mongodb.host'],
  ['mongodb:port', 'serviceSchema.desc.mongodb.port'],
  ['mongodb:database', 'serviceSchema.desc.mongodb.database'],
  ['mongodb:username', 'serviceSchema.desc.mongodb.username'],
  ['mongodb:password', 'serviceSchema.desc.mongodb.password'],
  ['mongodb:docker_image', 'serviceSchema.desc.mongodb.docker_image'],
  ['mongodb:env', 'serviceSchema.desc.mongodb.env'],
  // Redis
  ['redis:host', 'serviceSchema.desc.redis.host'],
  ['redis:port', 'serviceSchema.desc.redis.port'],
  ['redis:password', 'serviceSchema.desc.redis.password'],
  ['redis:docker_image', 'serviceSchema.desc.redis.docker_image'],
  ['redis:env', 'serviceSchema.desc.redis.env'],
  // Valkey
  ['valkey:host', 'serviceSchema.desc.valkey.host'],
  ['valkey:port', 'serviceSchema.desc.valkey.port'],
  ['valkey:password', 'serviceSchema.desc.valkey.password'],
  ['valkey:docker_image', 'serviceSchema.desc.valkey.docker_image'],
  ['valkey:env', 'serviceSchema.desc.valkey.env'],
  // WodenBase
  ['wodenbase:host', 'serviceSchema.desc.wodenbase.host'],
  ['wodenbase:port', 'serviceSchema.desc.wodenbase.port'],
  ['wodenbase:database', 'serviceSchema.desc.wodenbase.database'],
  ['wodenbase:username', 'serviceSchema.desc.wodenbase.username'],
  ['wodenbase:password', 'serviceSchema.desc.wodenbase.password'],
  ['wodenbase:root_password', 'serviceSchema.desc.wodenbase.root_password'],
  ['wodenbase:enable_rest', 'serviceSchema.desc.wodenbase.enable_rest'],
  ['wodenbase:enable_mcp', 'serviceSchema.desc.wodenbase.enable_mcp'],
  ['wodenbase:docker_image', 'serviceSchema.desc.wodenbase.docker_image'],
  ['wodenbase:env', 'serviceSchema.desc.wodenbase.env'],
])

const ENUM_VALUE_KEYS = new Map<string, TranslationKey>([
  ['size_profile:small', 'serviceSchema.enum.size_profile.small'],
  ['size_profile:standard', 'serviceSchema.enum.size_profile.standard'],
  ['size_profile:dedicated', 'serviceSchema.enum.size_profile.dedicated'],
  [
    'binlog_archive_interval:1m',
    'serviceSchema.enum.binlog_archive_interval.1m',
  ],
  [
    'binlog_archive_interval:5m',
    'serviceSchema.enum.binlog_archive_interval.5m',
  ],
  [
    'binlog_archive_interval:15m',
    'serviceSchema.enum.binlog_archive_interval.15m',
  ],
  [
    'binlog_archive_interval:60m',
    'serviceSchema.enum.binlog_archive_interval.60m',
  ],
  ['ssl_mode:disable', 'serviceSchema.enum.ssl_mode.disable'],
  ['ssl_mode:allow', 'serviceSchema.enum.ssl_mode.allow'],
  ['ssl_mode:prefer', 'serviceSchema.enum.ssl_mode.prefer'],
  ['ssl_mode:require', 'serviceSchema.enum.ssl_mode.require'],
  ['ssl_mode:verify-ca', 'serviceSchema.enum.ssl_mode.verify-ca'],
  ['ssl_mode:verify-full', 'serviceSchema.enum.ssl_mode.verify-full'],
])

const PROVIDER_DESC_KEYS = new Map<string, TranslationKey>([
  ['postgres', 'serviceProvider.description.postgres'],
  ['mariadb', 'serviceProvider.description.mariadb'],
  ['mysql', 'serviceProvider.description.mysql'],
  ['mongodb', 'serviceProvider.description.mongodb'],
  ['redis', 'serviceProvider.description.redis'],
  ['valkey', 'serviceProvider.description.valkey'],
  ['wodenbase', 'serviceProvider.description.wodenbase'],
  ['s3', 'serviceProvider.description.s3'],
  ['minio', 'serviceProvider.description.minio'],
  ['rustfs', 'serviceProvider.description.rustfs'],
  ['kv', 'serviceProvider.description.kv'],
  ['blob', 'serviceProvider.description.blob'],
])

function normalizeKey(value: string | undefined): string {
  return value ? value.trim().toLowerCase() : ''
}

/**
 * Localize a managed-service JSON Schema field label for display only.
 * Never mutates the underlying parameter key sent to the backend.
 */
export function localizeServiceFieldLabel(
  _serviceType: string | undefined,
  fieldName: string,
  fallback: string,
  t: TFunction
): string {
  const key = FIELD_LABEL_KEYS.get(normalizeKey(fieldName))
  return key ? t(key) : fallback
}

/**
 * Localize a managed-service JSON Schema field description for display only.
 * Looks up service-specific copy first, then generic field copy, and falls
 * back to the backend's original description for unknown custom fields.
 */
export function localizeServiceFieldDescription(
  serviceType: string | undefined,
  fieldName: string,
  fallback: string | undefined,
  t: TFunction
): string | undefined {
  const normalizedField = normalizeKey(fieldName)
  const normalizedService = normalizeKey(serviceType)
  if (normalizedService) {
    const specificKey = SERVICE_DESC_KEYS.get(
      `${normalizedService}:${normalizedField}`
    )
    if (specificKey) return t(specificKey)
  }
  const genericKey = GENERIC_DESC_KEYS.get(normalizedField)
  if (genericKey) return t(genericKey)
  return fallback
}

/**
 * Localize a managed-service JSON Schema enum option label for display only.
 * The SelectItem's `value` prop MUST remain `rawValue` so submissions always
 * send canonical backend enum tokens regardless of active locale.
 */
export function localizeServiceEnumValue(
  _serviceType: string | undefined,
  fieldName: string,
  rawValue: string,
  t: TFunction
): string {
  const key = ENUM_VALUE_KEYS.get(
    `${normalizeKey(fieldName)}:${normalizeKey(rawValue)}`
  )
  return key ? t(key) : rawValue
}

/**
 * Localize `ProviderMetadata.description` for display only, falling back to
 * the backend-supplied string for unrecognized provider types.
 */
export function localizeProviderDescription(
  serviceType: string,
  fallback: string,
  t: TFunction
): string {
  const key = PROVIDER_DESC_KEYS.get(normalizeKey(serviceType))
  return key ? t(key) : fallback
}
