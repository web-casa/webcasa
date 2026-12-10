// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Health indicator shown on every project card and in the project header.
 *
 * Two independent signals feed this, and the order matters:
 *
 * 1. **Uptime monitors** (`/monitors-health/projects`) — the latest production
 *    status check. This is what "is the project healthy" actually means, and
 *    it has an answer even when nobody visited the site.
 * 2. **User traffic** (`/proxy-logs/stats/projects-health`) — the proxy error
 *    rate over the window. It measures *real user requests* and deliberately
 *    excludes Temps' own monitor checks (`is_system_request = FALSE`), so a
 *    perfectly healthy but quiet project produces zero requests and the
 *    backend reports `"unknown"` because it cannot divide by zero.
 *
 * Reading only (2) is why a project with a monitor sitting at 100% uptime used
 * to be labelled "unknown": its uptime checks were filtered out of the very
 * query being asked, and no human happened to visit in the last hour. Monitors
 * therefore win whenever one exists; traffic is the fallback for projects that
 * have no monitor configured.
 *
 * Whatever the inputs, this never resolves to "render nothing" — "we could not
 * measure it" is itself a state the operator needs to see.
 */

import {
  formatLocalizedNumber,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export type ProjectHealthTone =
  'healthy' | 'degraded' | 'down' | 'idle' | 'unavailable' | 'pending'

export interface ProjectHealthIndicator {
  tone: ProjectHealthTone
  /** Short label rendered next to the dot. */
  label: string
  /** Full sentence explaining what the label means and how it was derived. */
  detail: string
}

/** The slice of `ProjectHealthSummary` this indicator reads. */
export interface ProjectHealthInput {
  status: string
  total_requests: number
  total_errors: number
  error_rate: number
  avg_response_time_ms: number
}

/** The slice of `ProjectMonitorHealth` this indicator reads. */
export interface ProjectMonitorHealthInput {
  /** `operational` | `degraded` | `down` | `not_deployed` | `no_address` | `not_applicable` | `no_monitors` */
  status: string
  runtime_status?: string | null
  runtime_reason?: string | null
}

export interface ProjectHealthIndicatorOptions {
  health?: ProjectHealthInput
  loading?: boolean
  error?: boolean
  /** Latest production uptime-monitor status, when monitors are readable. */
  monitor?: ProjectMonitorHealthInput
  /** Hours the summary covers, for the explanatory detail text. */
  windowHours?: number
  t?: TranslateFn
  locale?: Locale
}

function windowLabel(hours: number, t: TranslateFn): string {
  if (hours === 24) return t('dashboardWidgets.health.window24h')
  if (hours === 1) return t('dashboardWidgets.health.window1h')
  return t('dashboardWidgets.health.windowHours', { hours })
}

function measuredDetail(
  health: ProjectHealthInput,
  windowHours: number,
  lead: string,
  t: TranslateFn,
  locale: Locale
): string {
  const requests = formatLocalizedNumber(locale, health.total_requests)
  const errors = formatLocalizedNumber(locale, health.total_errors)
  const errorRate = formatLocalizedNumber(locale, health.error_rate)
  const latency = formatLocalizedNumber(
    locale,
    Math.round(health.avg_response_time_ms)
  )
  return t('dashboardWidgets.health.measuredDetail', {
    lead,
    requests,
    window: windowLabel(windowHours, t),
    errors,
    errorRate,
    latency,
  })
}

/**
 * Statuses where no uptime check runs, so the runtime health reported for the
 * containers answers instead: nobody can reach the environment yet, or it is a
 * background worker with no port to check.
 */
export function usesRuntimeHealth(
  monitorStatus: string | null | undefined
): boolean {
  return monitorStatus === 'no_address' || monitorStatus === 'not_applicable'
}

/**
 * A configured production monitor is the direct answer to "is this up",
 * so it outranks traffic — including when traffic is silent. Monitor-derived
 * labels are explicitly qualified as uptime signals so they cannot be read as
 * an overall application-health verdict when request traffic is degraded.
 * `no_monitors` means the project opted out, not that it is unhealthy, so it
 * declines to answer and lets the traffic signal decide.
 */
function monitorIndicator(
  monitor: ProjectMonitorHealthInput,
  t: TranslateFn
): ProjectHealthIndicator | null {
  if (usesRuntimeHealth(monitor.status) && monitor.runtime_status != null) {
    const portless = monitor.status === 'not_applicable'
    if (monitor.runtime_status === 'healthy')
      return {
        tone: 'healthy',
        label: t('dashboardWidgets.health.labelHealthy'),
        detail: portless
          ? t('dashboardWidgets.health.runtimeHealthyPortless')
          : t('dashboardWidgets.health.runtimeHealthy'),
      }
    if (monitor.runtime_status === 'unhealthy')
      return {
        tone: 'down',
        label: t('dashboardWidgets.health.labelUnhealthy'),
        detail:
          monitor.runtime_reason ||
          t('dashboardWidgets.health.runtimeUnhealthyFallback'),
      }
    return {
      tone: 'idle',
      label: t('dashboardWidgets.health.labelHealthUnknown'),
      detail: portless
        ? t('dashboardWidgets.health.runtimeUnknownPortless')
        : t('dashboardWidgets.health.runtimeUnknown'),
    }
  }
  switch (monitor.status) {
    case 'operational':
      return {
        tone: 'healthy',
        label: t('dashboardWidgets.health.labelUptimeHealthy'),
        detail: t('dashboardWidgets.health.detailUptimeHealthy'),
      }
    case 'degraded':
      return {
        tone: 'degraded',
        label: t('dashboardWidgets.health.labelUptimeDegraded'),
        detail: t('dashboardWidgets.health.detailUptimeDegraded'),
      }
    case 'down':
      return {
        tone: 'down',
        label: t('dashboardWidgets.health.labelUptimeDown'),
        detail: t('dashboardWidgets.health.detailUptimeDown'),
      }
    case 'not_deployed':
      // The monitor exists but production has no deployment for it to check,
      // so there is no failure to report — only a next step.
      return {
        tone: 'idle',
        label: t('dashboardWidgets.health.labelNotDeployedYet'),
        detail: t('dashboardWidgets.health.detailNotDeployedYet'),
      }
    case 'no_address':
      // ADR 068 D4: nobody can reach production yet, so the monitor does
      // not probe. Grey, never down: nothing failed.
      return {
        tone: 'idle',
        label: t('dashboardWidgets.health.labelNothingToCheck'),
        detail: t('dashboardWidgets.health.detailNothingToCheck'),
      }
    case 'not_applicable':
      // A background worker exposes no port, so there is no uptime check to
      // run, and nothing to add one to.
      return {
        tone: 'idle',
        label: t('dashboardWidgets.health.labelBackgroundWorker'),
        detail: t('dashboardWidgets.health.detailBackgroundWorker'),
      }
    default:
      // 'no_monitors', or a status this build does not know about.
      return null
  }
}

export function projectHealthIndicator({
  health,
  loading = false,
  error = false,
  monitor,
  windowHours = 24,
  t = defaultT,
  locale = 'en',
}: ProjectHealthIndicatorOptions): ProjectHealthIndicator {
  // Checked before the traffic branches — a monitor answers even when the
  // traffic query failed or came back empty, which is the whole point of it.
  if (monitor) {
    const fromMonitor = monitorIndicator(monitor, t)
    if (fromMonitor) return fromMonitor
  }

  // An outright failure is reported as a failure. Falling back to a grey dot
  // would read as "this project is quiet" when we simply could not ask.
  if (error) {
    return {
      tone: 'unavailable',
      // Short enough to sit beside a long project name; the detail carries the
      // rest, and is exposed to screen readers rather than hidden in a tooltip.
      label: t('dashboardWidgets.health.labelUnavailable'),
      detail: t('dashboardWidgets.health.detailUnavailable'),
    }
  }

  if (loading && !health) {
    return {
      tone: 'pending',
      label: t('dashboardWidgets.health.labelChecking'),
      detail: t('dashboardWidgets.health.detailChecking', {
        window: windowLabel(windowHours, t),
      }),
    }
  }

  if (!health) {
    return {
      tone: 'unavailable',
      label: t('dashboardWidgets.health.labelNoHealthData'),
      detail: t('dashboardWidgets.health.detailNoHealthData'),
    }
  }

  // Zero requests is a real, reportable state — not a missing one. The backend
  // labels it "unknown" because it cannot compute an error rate from nothing.
  if (health.total_requests === 0) {
    return {
      tone: 'idle',
      label: t('dashboardWidgets.health.labelNoTraffic'),
      detail: t('dashboardWidgets.health.detailNoTraffic', {
        window: windowLabel(windowHours, t),
      }),
    }
  }

  switch (health.status) {
    case 'healthy':
    case 'operational':
      return {
        tone: 'healthy',
        label: t('dashboardWidgets.health.labelHealthy'),
        detail: measuredDetail(
          health,
          windowHours,
          t('dashboardWidgets.health.leadHealthy'),
          t,
          locale
        ),
      }
    case 'degraded':
      return {
        tone: 'degraded',
        label: t('dashboardWidgets.health.labelDegraded'),
        detail: measuredDetail(
          health,
          windowHours,
          t('dashboardWidgets.health.leadDegraded'),
          t,
          locale
        ),
      }
    case 'down':
      return {
        tone: 'down',
        label: t('dashboardWidgets.health.labelDown'),
        detail: measuredDetail(
          health,
          windowHours,
          t('dashboardWidgets.health.leadDown'),
          t,
          locale
        ),
      }
    default:
      // A status this build does not know about still has real traffic behind
      // it, so report the numbers rather than pretending the project is idle.
      return {
        tone: 'unavailable',
        label: t('dashboardWidgets.health.labelUnknown'),
        detail: measuredDetail(
          health,
          windowHours,
          t('dashboardWidgets.health.leadUnknown', { status: health.status }),
          t,
          locale
        ),
      }
  }
}
