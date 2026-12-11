// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Saving Step 2 (Reach your apps) for direct public HTTPS:
 * 1. If a wildcard base domain is chosen (`apps.example.com`), write it as the
 *    instance's `preview_domain` so new deployments get live hostnames under it.
 * 2. Record `default_reach` (`audience: 'public'`, `way: 'direct'`) and mark
 *    `'reach'` done on `PATCH /settings/onboarding`.
 */

import { defaultReachFor, type AccessChoice } from './access'

export type DefaultReach = ReturnType<typeof defaultReachFor>

export interface ReachSaveSteps {
  setPreviewDomain: (domain: string) => Promise<unknown>
  recordReach: (reach: DefaultReach) => Promise<unknown>
}

export async function saveReach(
  choice: Pick<AccessChoice, 'naming' | 'domain'>,
  steps: ReachSaveSteps
): Promise<DefaultReach> {
  const reach = defaultReachFor(choice)
  if (reach.naming === 'wildcard' && reach.domain) {
    await steps.setPreviewDomain(reach.domain)
  }
  await steps.recordReach(reach)
  return reach
}
