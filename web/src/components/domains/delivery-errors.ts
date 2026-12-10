// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'
import { errorWithStatus } from '@/lib/http-error-status'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const DELIVERY_FALLBACK_KEY = Symbol('deliveryFallbackKey')

type DeliveryFallbackKey =
  'deliveryErrors.requestFailed' | 'deliveryErrors.noResult'

type DeliveryFallbackTagged = Error & {
  [DELIVERY_FALLBACK_KEY]?: DeliveryFallbackKey
}

function tagDeliveryFallback(
  error: Error,
  key: DeliveryFallbackKey
): DeliveryFallbackTagged {
  return Object.assign(error, { [DELIVERY_FALLBACK_KEY]: key })
}

function extractDeliveryServerMessage(error: unknown): string | null {
  if (error instanceof Error) {
    return error.message.length > 0 ? error.message : null
  }
  if (error && typeof error === 'object') {
    if (
      'detail' in error &&
      typeof error.detail === 'string' &&
      error.detail.length > 0
    ) {
      return error.detail
    }
    if (
      'message' in error &&
      typeof error.message === 'string' &&
      error.message.length > 0
    ) {
      return error.message
    }
    if (
      'title' in error &&
      typeof error.title === 'string' &&
      error.title.length > 0
    ) {
      return error.title
    }
  }
  return null
}

/** Preserve the server's contextual Problem Details message in setup errors. */
export function deliveryError(
  error: unknown,
  t: TranslateFn = defaultT
): string {
  if (error && typeof error === 'object' && DELIVERY_FALLBACK_KEY in error) {
    const key = (error as DeliveryFallbackTagged)[DELIVERY_FALLBACK_KEY]
    if (key) return t(key)
  }
  const serverMessage = extractDeliveryServerMessage(error)
  if (serverMessage !== null) return serverMessage
  return t('deliveryErrors.requestFailed')
}

export function requireDeliveryData<T>(
  response: {
    data?: T
    error?: unknown
  },
  t: TranslateFn = defaultT
): T {
  if (response.error) {
    const serverMessage = extractDeliveryServerMessage(response.error)
    if (serverMessage !== null) {
      throw errorWithStatus(serverMessage, response.error)
    }
    throw tagDeliveryFallback(
      errorWithStatus(t('deliveryErrors.requestFailed'), response.error),
      'deliveryErrors.requestFailed'
    )
  }
  if (response.data === undefined) {
    throw tagDeliveryFallback(
      new Error(t('deliveryErrors.noResult')),
      'deliveryErrors.noResult'
    )
  }
  return response.data
}
