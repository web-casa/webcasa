// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse } from '@/api/client'

/**
 * Legacy telemetry toggles (`performance-metrics`, `session-recording`) were
 * retired along with the telemetry subsystem in Web.Casa 2.0.
 */
export function MonitoringToggles(_props: {
  project: ProjectResponse
  refetch: () => void
}) {
  return null
}
