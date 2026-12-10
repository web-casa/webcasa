// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectHealthSummary } from '@/api/client'
import type { ProjectCardAnalytics } from '@/components/dashboard/ProjectCard'
import {
  projectHealthIndicator,
  type ProjectHealthIndicator,
  type ProjectMonitorHealthInput,
} from '@/components/dashboard/project-card-health'
import {
  projectCardTraffic,
  type ProjectCardTraffic,
} from '@/components/dashboard/project-card-traffic'
import { translate, type Locale, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/**
 * What a service row in a project card shows about the service right now:
 * the same health dot and 24-hour traffic a standalone service card shows, so
 * grouping services never hides whether they are up.
 */
export interface GroupServiceLive {
  indicator: ProjectHealthIndicator
  traffic: ProjectCardTraffic
  /** Visitors or requests over the window, matching `traffic.kind`. */
  total: number
}

/** The dashboard's batched reads, keyed by service id as the API returns them. */
export interface GroupServiceLiveSources {
  analytics?: Record<string, ProjectCardAnalytics>
  health?: Record<string, ProjectHealthSummary>
  monitors?: Record<string, ProjectMonitorHealthInput>
  healthLoading: boolean
  healthError: boolean
}

export function groupServiceLive(
  serviceId: number,
  sources: GroupServiceLiveSources
): GroupServiceLive {
  const key = String(serviceId)
  const analytics = sources.analytics?.[key]
  const health = sources.health?.[key]
  const requests = health?.total_requests ?? 0
  const traffic = projectCardTraffic(
    analytics?.hourly_visits,
    health?.hourly_requests,
    requests
  )
  return {
    indicator: projectHealthIndicator({
      health,
      monitor: sources.monitors?.[key],
      loading: sources.healthLoading,
      error: sources.healthError,
    }),
    traffic,
    total:
      traffic.kind === 'visitors'
        ? (analytics?.unique_visitors ?? 0)
        : requests,
  }
}

const compactFormatters = new Map<string, Intl.NumberFormat>()

function getCompactFormatter(locale: Locale): Intl.NumberFormat {
  const tag = locale === 'en' ? 'en-US' : locale
  let formatter = compactFormatters.get(tag)
  if (!formatter) {
    formatter = new Intl.NumberFormat(tag, {
      notation: 'compact',
      maximumFractionDigits: 1,
    })
    compactFormatters.set(tag, formatter)
  }
  return formatter
}

/** "1.2K" beside a visitors or requests icon, with the full sentence for screen readers and the tooltip. */
export function groupServiceTrafficLabel(
  live: GroupServiceLive,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): {
  short: string
  full: string
} {
  const n = getCompactFormatter(locale).format(live.total)
  const exact = live.total.toLocaleString(locale === 'en' ? 'en-US' : locale)
  return live.traffic.kind === 'visitors'
    ? {
        short: n,
        full: t('projectGroups.traffic.visitors24h', { count: exact }),
      }
    : {
        short: n,
        full: t('projectGroups.traffic.requests24h', { count: exact }),
      }
}
