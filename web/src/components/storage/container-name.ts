// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'
import * as z from 'zod'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Longest container name the API accepts (a DNS label). */
export const MAX_CONTAINER_NAME_LENGTH = 63

/**
 * Why `name` cannot be the container of a managed service whose containers
 * must start with `prefix`, or `null` when it can. Mirrors the server's
 * validation so a typo is caught before the request; the server stays the
 * authority. An empty name is valid: it restores the per-instance default.
 */
export function containerNameError(
  name: string,
  prefix: string,
  t: TranslateFn = defaultT
): string | null {
  const trimmed = name.trim()
  if (trimmed === '') return null
  if (trimmed.length > MAX_CONTAINER_NAME_LENGTH) {
    return t('serviceCreate.containerName.maxLength', {
      max: MAX_CONTAINER_NAME_LENGTH,
    })
  }
  if (!trimmed.startsWith(prefix) || trimmed.length === prefix.length) {
    return t('serviceCreate.containerName.mustStartWith', { prefix })
  }
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return t('serviceCreate.containerName.allowedChars')
  }
  return null
}

/** Form schema for the container-name field of a service whose names start with `prefix`. */
export function containerNameSchema(prefix: string, t: TranslateFn = defaultT) {
  return z.object({
    container_name: z.string().superRefine((value, context) => {
      const message = containerNameError(value, prefix, t)
      if (message) context.addIssue({ code: 'custom', message })
    }),
  })
}

export type ContainerNameFormValues = z.infer<
  ReturnType<typeof containerNameSchema>
>
