// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useQuery } from '@tanstack/react-query'

export interface ProjectsMonitorHealthStub {
  projects: Record<string, undefined>
}

export function useProjectsMonitorHealth(
  projectIds: number[],
  environmentId?: number
) {
  return useQuery<ProjectsMonitorHealthStub>({
    queryKey: ['projects-monitor-health', projectIds, environmentId],
    queryFn: async () => ({ projects: {} }),
    enabled: false,
    retry: false,
  })
}
