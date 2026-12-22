// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { translate, type TranslateFn } from '@/i18n'
import {
  localizeProviderDescription,
  localizeServiceEnumValue,
  localizeServiceFieldDescription,
  localizeServiceFieldLabel,
} from './service-schema-i18n'

const enT: TranslateFn = (key, values) => translate('en', key, values)
const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

const MANAGED_DATABASES = [
  'postgres',
  'mariadb',
  'mysql',
  'wodenbase',
  'mongodb',
  'redis',
  'valkey',
] as const

const DATABASE_FIELDS: Record<(typeof MANAGED_DATABASES)[number], string[]> = {
  postgres: [
    'host',
    'port',
    'database',
    'username',
    'password',
    'max_connections',
    'ssl_mode',
    'docker_image',
    'env',
  ],
  mariadb: [
    'host',
    'port',
    'database',
    'username',
    'password',
    'root_password',
    'docker_image',
    'size_profile',
    'binlog_archive_interval',
    'env',
  ],
  mysql: [
    'host',
    'port',
    'database',
    'username',
    'password',
    'root_password',
    'docker_image',
    'resources',
    'env',
  ],
  wodenbase: [
    'host',
    'port',
    'database',
    'username',
    'password',
    'root_password',
    'enable_rest',
    'enable_mcp',
    'docker_image',
    'resources',
    'env',
  ],
  mongodb: [
    'host',
    'port',
    'database',
    'username',
    'password',
    'docker_image',
    'replica_set',
    'env',
  ],
  redis: ['host', 'port', 'password', 'docker_image', 'env'],
  valkey: ['host', 'port', 'password', 'docker_image', 'resources', 'env'],
}

describe('service-schema-i18n', () => {
  test('translates labels and descriptions for every field of all 7 managed databases in en and zh-CN', () => {
    for (const serviceType of MANAGED_DATABASES) {
      for (const field of DATABASE_FIELDS[serviceType]) {
        const rawFallbackLabel = `__raw_label_${field}__`
        const rawFallbackDesc = `__raw_desc_${serviceType}_${field}__`

        const enLabel = localizeServiceFieldLabel(
          serviceType,
          field,
          rawFallbackLabel,
          enT
        )
        const zhLabel = localizeServiceFieldLabel(
          serviceType,
          field,
          rawFallbackLabel,
          zhT
        )
        expect(enLabel).not.toBe(rawFallbackLabel)
        expect(zhLabel).not.toBe(rawFallbackLabel)
        expect(zhLabel).not.toBe(enLabel)

        const enDesc = localizeServiceFieldDescription(
          serviceType,
          field,
          rawFallbackDesc,
          enT
        )
        const zhDesc = localizeServiceFieldDescription(
          serviceType,
          field,
          rawFallbackDesc,
          zhT
        )
        expect(enDesc).toBeDefined()
        expect(zhDesc).toBeDefined()
        expect(enDesc).not.toBe(rawFallbackDesc)
        expect(zhDesc).not.toBe(rawFallbackDesc)
        expect(zhDesc).not.toBe(enDesc)
      }
    }
  })

  test('translates WodenBase REST/MCP port and API key labels in en and zh-CN', () => {
    for (const field of ['rest_port', 'rest_api_key', 'mcp_api_key'] as const) {
      const rawFallbackLabel = `__raw_label_${field}__`
      const enLabel = localizeServiceFieldLabel(
        'wodenbase',
        field,
        rawFallbackLabel,
        enT
      )
      const zhLabel = localizeServiceFieldLabel(
        'wodenbase',
        field,
        rawFallbackLabel,
        zhT
      )
      expect(enLabel).not.toBe(rawFallbackLabel)
      expect(zhLabel).not.toBe(rawFallbackLabel)
      expect(zhLabel).not.toBe(enLabel)
    }
  })

  test('translates all known enum values without mutating raw submission values', () => {
    const cases: Array<{
      serviceType: string
      field: string
      rawValues: string[]
    }> = [
      {
        serviceType: 'mariadb',
        field: 'size_profile',
        rawValues: ['small', 'standard', 'dedicated'],
      },
      {
        serviceType: 'mariadb',
        field: 'binlog_archive_interval',
        rawValues: ['1m', '5m', '15m', '60m'],
      },
      {
        serviceType: 'postgres',
        field: 'ssl_mode',
        rawValues: [
          'disable',
          'allow',
          'prefer',
          'require',
          'verify-ca',
          'verify-full',
        ],
      },
    ]

    for (const { serviceType, field, rawValues } of cases) {
      const submittedValues = [...rawValues]
      for (const raw of rawValues) {
        const enText = localizeServiceEnumValue(serviceType, field, raw, enT)
        const zhText = localizeServiceEnumValue(serviceType, field, raw, zhT)
        expect(enText).not.toBe(raw)
        expect(zhText).not.toBe(raw)
        expect(zhText).not.toBe(enText)
      }
      // Raw values array remains untouched
      expect(submittedValues).toEqual(rawValues)
    }
  })

  test('translates ProviderMetadata.description for all 7 managed databases and storage providers', () => {
    const providers = [
      ...MANAGED_DATABASES,
      's3',
      'minio',
      'rustfs',
      'kv',
      'blob',
    ]
    for (const serviceType of providers) {
      const fallback = `__raw_provider_${serviceType}__`
      const enText = localizeProviderDescription(serviceType, fallback, enT)
      const zhText = localizeProviderDescription(serviceType, fallback, zhT)
      expect(enText).not.toBe(fallback)
      expect(zhText).not.toBe(fallback)
      expect(zhText).not.toBe(enText)
    }
  })

  test('gracefully falls back to backend raw text for unknown custom fields, enum values, and providers', () => {
    expect(
      localizeServiceFieldLabel('postgres', 'custom_ext_flag', 'Custom Ext Flag', zhT)
    ).toBe('Custom Ext Flag')
    expect(
      localizeServiceFieldDescription(
        'postgres',
        'custom_ext_flag',
        'Backend custom description',
        zhT
      )
    ).toBe('Backend custom description')
    expect(
      localizeServiceFieldDescription('postgres', 'custom_ext_flag', undefined, zhT)
    ).toBeUndefined()
    expect(
      localizeServiceEnumValue('postgres', 'ssl_mode', 'custom-mode', zhT)
    ).toBe('custom-mode')
    expect(
      localizeProviderDescription('custom-engine', 'Custom backend description', zhT)
    ).toBe('Custom backend description')

    // Safe against Object.prototype keys
    expect(
      localizeServiceFieldLabel('postgres', 'constructor', 'Constructor', zhT)
    ).toBe('Constructor')
    expect(
      localizeServiceEnumValue('postgres', 'toString', '__proto__', zhT)
    ).toBe('__proto__')
  })
})
