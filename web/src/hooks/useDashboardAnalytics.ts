// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useQuery } from '@tanstack/react-query'

export interface DashboardProjectsAnalyticsStub {
  projects: Record<string, undefined>
}

export function useDashboardAnalytics(
  projectIds: number[],
  startDate: string,
  endDate: string
) {
  return useQuery<DashboardProjectsAnalyticsStub>({
    queryKey: ['dashboard-projects-analytics', projectIds, startDate, endDate],
    queryFn: async () => ({ projects: {} }),
    enabled: false,
  })
}
