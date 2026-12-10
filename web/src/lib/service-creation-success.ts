// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export type ServiceCreationSuccessMessage<T> =
  string | ((createdService: T) => string)

interface CompleteServiceCreationOptions<T> {
  createdService: T
  onSuccess: (createdService: T) => void
  notifySuccess: (message: string) => void
  successMessage?: ServiceCreationSuccessMessage<T>
  t?: TranslateFn
}

/**
 * Completes service creation through one notification path.
 *
 * Embedding workflows provide their preferred message and keep their
 * `onSuccess` callback focused on state updates, avoiding duplicate toasts.
 */
export function completeServiceCreation<T>({
  createdService,
  onSuccess,
  notifySuccess,
  successMessage,
  t = defaultT,
}: CompleteServiceCreationOptions<T>): void {
  const message =
    successMessage === undefined
      ? t('serviceCreate.createdSuccessfully')
      : typeof successMessage === 'function'
        ? successMessage(createdService)
        : successMessage

  notifySuccess(message)
  onSuccess(createdService)
}
