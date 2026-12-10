// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn, type TranslationKey } from '@/i18n'
import type { ProjectSectionId } from '@/lib/project-navigation'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

const SERVICE_VIEW_MISSING_KEYS: Partial<
  Record<ProjectSectionId, TranslationKey>
> = {
  analytics: 'navShared.serviceViewMissing.analytics',
}

/**
 * What is missing while a view of a service holds nothing, said beside it
 * under "Add" on the service's page. A view with no entry needs no set-up
 * and is always a tab.
 */
export const SERVICE_VIEW_MISSING: Partial<Record<ProjectSectionId, string>> = {
  analytics: 'No page view received yet.',
}

export function getServiceViewMissing(
  id: ProjectSectionId,
  t: TranslateFn = defaultT
): string | undefined {
  const key = SERVICE_VIEW_MISSING_KEYS[id]
  return key ? t(key) : undefined
}
