// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { z } from 'zod'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

/**
 * The header a trusted loopback proxy sends the visitor's JA4 in (ADR 066).
 * The same rule the settings API applies: blank for none, or an HTTP token
 * (RFC 9110) containing "ja4". The proxy strips this header from every
 * request, so the rule keeps it from ever stripping one an app needs.
 */
export function createLoopbackJa4HeaderSchema(t: TranslateFn = defaultT) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(value),
      {
        message: t('settingsSecurity.ja4.invalidToken'),
      }
    )
    .refine((value) => value === '' || value.toLowerCase().includes('ja4'), {
      message: t('settingsSecurity.ja4.mustContainJa4'),
    })
}

export const loopbackJa4HeaderSchema = createLoopbackJa4HeaderSchema()

/** react-hook-form `validate`: `true`, or the message to show by the field. */
export function validateLoopbackJa4Header(
  value: string,
  t: TranslateFn = defaultT
): true | string {
  const result = createLoopbackJa4HeaderSchema(t).safeParse(value)
  return (
    result.success ||
    (result.error.issues[0]?.message ??
      t('settingsSecurity.ja4.invalidFallback'))
  )
}
