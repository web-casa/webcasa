// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { IdenticalBuildsResponse } from '@/api/client'
import type { TranslateFn } from '@/i18n'

/** What coordination did in the last 30 days, in words; `null` when idle. */
export function describeActivity(
  activity: IdenticalBuildsResponse['activity'],
  t?: TranslateFn
): string | null {
  const parts: string[] = []
  if (activity.reused > 0) {
    parts.push(
      t
        ? t(
            activity.reused === 1
              ? 'projectBuild.identical.activity.reusedOne'
              : 'projectBuild.identical.activity.reusedOther',
            { count: activity.reused }
          )
        : `${activity.reused} deployment${activity.reused === 1 ? '' : 's'} reused an identical build's image`
    )
  }
  if (activity.built > 0) {
    parts.push(
      t
        ? t(
            activity.built === 1
              ? 'projectBuild.identical.activity.builtOne'
              : 'projectBuild.identical.activity.builtOther',
            { count: activity.built }
          )
        : `${activity.built} coordinated build${activity.built === 1 ? '' : 's'} ran`
    )
  }
  if (activity.waiting > 0) {
    parts.push(
      t
        ? t('projectBuild.identical.activity.waiting', {
            count: activity.waiting,
          })
        : `${activity.waiting} waiting now`
    )
  }
  if (parts.length === 0) return null
  if (t) {
    const summary = parts.join(t('projectBuild.identical.activity.sep'))
    return t('projectBuild.identical.activity.summary', { summary })
  }
  return `Last 30 days: ${parts.join(', ')}.`
}
