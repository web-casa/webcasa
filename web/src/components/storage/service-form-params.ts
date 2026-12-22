// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import * as z from 'zod'
import type { TranslateFn } from '@/i18n'
import { isObjectSchemaProperty } from './env-overrides'

export type ServiceParamKind = 'string' | 'number' | 'boolean'

export type ServiceParamValue = string | boolean | undefined

export interface ServiceParamField {
  name: string
  required?: boolean
  encrypted?: boolean
  validation_pattern?: string
  default_value?: string
  default_boolean?: boolean
  description?: string
  type: ServiceParamKind
  enum_values?: string[]
  x_editable?: boolean
}

function isSchemaType(typeField: unknown, target: string): boolean {
  return (
    typeField === target ||
    (Array.isArray(typeField) && typeField.includes(target))
  )
}

function resolveParamKind(prop: Record<string, unknown>): ServiceParamKind {
  if (isSchemaType(prop.type, 'boolean')) {
    return 'boolean'
  }
  if (
    isSchemaType(prop.type, 'integer') ||
    isSchemaType(prop.type, 'number') ||
    prop.format === 'uint32' ||
    prop.format === 'int32'
  ) {
    return 'number'
  }
  return 'string'
}

/**
 * Normalize a service parameter schema response (JSON Schema object or legacy
 * array format) into typed field descriptors while preserving boolean types.
 */
export function extractServiceParamFields(
  parametersResponse: unknown,
  options?: {
    editableOnly?: boolean
    currentParameters?: Record<string, unknown> | null
  }
): ServiceParamField[] | undefined {
  if (!parametersResponse) return undefined

  if (Array.isArray(parametersResponse)) {
    return parametersResponse
      .filter(
        (item): item is Record<string, unknown> & { name: string } =>
          Boolean(item) && typeof item === 'object' && 'name' in item
      )
      .map((item) => {
        const type: ServiceParamKind =
          item.type === 'boolean'
            ? 'boolean'
            : item.type === 'number' || item.type === 'integer'
              ? 'number'
              : 'string'
        const rawDefault = item.default_value
        return {
          name: item.name,
          required: Boolean(item.required),
          encrypted: Boolean(item.encrypted),
          validation_pattern:
            typeof item.validation_pattern === 'string'
              ? item.validation_pattern
              : undefined,
          default_value:
            type === 'boolean'
              ? undefined
              : rawDefault !== undefined && rawDefault !== null
                ? String(rawDefault)
                : '',
          default_boolean:
            type === 'boolean'
              ? typeof rawDefault === 'boolean'
                ? rawDefault
                : undefined
              : undefined,
          description:
            typeof item.description === 'string' ? item.description : '',
          type,
          enum_values: Array.isArray(item.enum_values)
            ? (item.enum_values as string[])
            : undefined,
          x_editable:
            typeof item.x_editable === 'boolean' ? item.x_editable : true,
        }
      })
  }

  if (
    typeof parametersResponse === 'object' &&
    'parameters' in parametersResponse
  ) {
    return extractServiceParamFields(
      (parametersResponse as { parameters: unknown }).parameters,
      options
    )
  }

  if (
    typeof parametersResponse === 'object' &&
    'properties' in parametersResponse
  ) {
    const schema = parametersResponse as {
      properties: Record<string, Record<string, unknown>>
      required?: string[]
    }

    return Object.entries(schema.properties)
      .filter(([, prop]) => {
        if (!options?.editableOnly) return true
        return prop['x-editable'] !== false && !isObjectSchemaProperty(prop)
      })
      .map(([key, prop]) => {
        const type = resolveParamKind(prop)
        const rawDefault = prop.default
        return {
          name: key,
          description:
            typeof prop.description === 'string' ? prop.description : '',
          default_value:
            type === 'boolean'
              ? undefined
              : rawDefault !== undefined && rawDefault !== null
                ? String(rawDefault)
                : '',
          default_boolean:
            type === 'boolean' && typeof rawDefault === 'boolean'
              ? rawDefault
              : undefined,
          required: schema.required?.includes(key) || false,
          encrypted:
            options?.currentParameters?.[key] === '***' ||
            key.toLowerCase().includes('password') ||
            key.toLowerCase().includes('secret'),
          validation_pattern:
            typeof prop.pattern === 'string' ? prop.pattern : undefined,
          enum_values: Array.isArray(prop.enum)
            ? (prop.enum as string[])
            : undefined,
          type,
          x_editable: prop['x-editable'] !== false,
        }
      })
  }

  return undefined
}

/**
 * Build dynamic Zod validation schemas for string, number, and boolean service
 * parameters. Uses `z.ZodTypeAny` so boolean fields never get coerced to text.
 */
export function buildServiceParamZodSchema(
  parameters: readonly ServiceParamField[] | undefined,
  messages: {
    invalidFormat: (field: string) => string
    fieldRequired: (field: string) => string
  }
): Record<string, z.ZodTypeAny> {
  const paramSchema: Record<string, z.ZodTypeAny> = {}
  if (!parameters) return paramSchema

  for (const param of parameters) {
    if (param.type === 'boolean') {
      paramSchema[param.name] = param.required
        ? z.boolean({ message: messages.fieldRequired(param.name) })
        : z.boolean().optional()
      continue
    }

    let fieldSchema = z.string()
    if (param.validation_pattern) {
      fieldSchema = fieldSchema.regex(
        new RegExp(param.validation_pattern),
        messages.invalidFormat(param.name)
      )
    }

    paramSchema[param.name] = param.required
      ? fieldSchema.min(1, messages.fieldRequired(param.name))
      : fieldSchema.optional()
  }

  return paramSchema
}

/**
 * Compute initial typed default values for create mode. Boolean fields preserve
 * `true`/`false` defaults and stay `undefined` when no default is declared.
 */
export function buildCreateParamDefaults(
  parameters: readonly ServiceParamField[]
): Record<string, ServiceParamValue> {
  const defaults: Record<string, ServiceParamValue> = {}
  for (const param of parameters) {
    if (param.type === 'boolean') {
      defaults[param.name] = param.default_boolean
    } else {
      const val = param.default_value
      defaults[param.name] = val && val !== 'null' ? val : ''
    }
  }
  return defaults
}

function parseBooleanParamValue(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true') return true
    if (normalized === 'false') return false
  }
  return undefined
}

/**
 * Compute initial typed default values for edit mode from `currentParameters`.
 * Booleans keep `true`/`false` verbatim, parse stringified `"true"`/`"false"`,
 * and stay `undefined` when absent.
 */
export function buildEditParamDefaults(
  parameters: readonly ServiceParamField[],
  currentParameters?: Record<string, unknown> | null
): Record<string, ServiceParamValue> {
  const defaults: Record<string, ServiceParamValue> = {}
  for (const param of parameters) {
    const current = currentParameters?.[param.name]
    if (param.type === 'boolean') {
      defaults[param.name] = parseBooleanParamValue(current)
      continue
    }
    if (current !== undefined && current !== null && current !== '') {
      defaults[param.name] =
        typeof current === 'object' ? JSON.stringify(current) : String(current)
    } else {
      defaults[param.name] = ''
    }
  }
  return defaults
}

/**
 * Serialize create-form parameter values.
 * - Booleans emit `true` or `false` when defined and are omitted when `undefined`.
 * - Numbers convert non-empty strings via `Number(...)`.
 * - Encrypted fields always send empty string when blank.
 */
export function serializeCreateServiceParameters(
  parameters: readonly ServiceParamField[] | undefined,
  values: Record<string, unknown>
): Record<string, unknown> {
  const processed: Record<string, unknown> = {}
  if (!parameters) {
    return { ...values }
  }

  for (const param of parameters) {
    const value = values[param.name]
    if (param.type === 'boolean') {
      if (typeof value === 'boolean') {
        processed[param.name] = value
      }
      continue
    }
    if (param.encrypted) {
      processed[param.name] = typeof value === 'string' ? value : ''
    } else if (value !== undefined && value !== '' && value !== null) {
      processed[param.name] =
        param.type === 'number' ? Number(value) : value
    }
  }

  return processed
}

/**
 * Serialize edit-form parameter values.
 * - Booleans strictly distinguish `false`, `undefined`, and unmodified fields:
 *   an untouched boolean is omitted, while a dirty boolean sends `true` or
 *   `false` verbatim (never omitted on `false` and never coerced to strings).
 * - Empty encrypted fields are skipped so existing secrets remain intact.
 */
export function serializeEditServiceParameters(
  parameters: readonly ServiceParamField[] | undefined,
  values: Record<string, unknown>,
  isFieldDirty: (fieldName: string) => boolean
): Record<string, unknown> {
  const processed: Record<string, unknown> = {}
  if (!parameters) {
    return { ...values }
  }

  for (const param of parameters) {
    const value = values[param.name]
    if (param.type === 'boolean') {
      if (isFieldDirty(param.name) && typeof value === 'boolean') {
        processed[param.name] = value
      }
      continue
    }
    if (param.encrypted) {
      if (typeof value === 'string' && value !== '') {
        processed[param.name] = value
      }
    } else if (value !== undefined && value !== '' && value !== null) {
      processed[param.name] =
        param.type === 'number' ? Number(value) : value
    }
  }

  return processed
}

export function createParamValidationMessages(
  t: TranslateFn,
  mode: 'create' | 'edit'
) {
  return mode === 'create'
    ? {
        invalidFormat: (field: string) =>
          t('serviceCreate.form.invalidFormat', { field }),
        fieldRequired: (field: string) =>
          t('serviceCreate.form.fieldRequired', { field }),
      }
    : {
        invalidFormat: (name: string) =>
          t('serviceEdit.validation.invalidFormat', { name }),
        fieldRequired: (name: string) =>
          t('serviceEdit.validation.required', { name }),
      }
}
