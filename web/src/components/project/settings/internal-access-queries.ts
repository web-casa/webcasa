// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * The queries behind the internal access lists (ADR 101): each grants lookup
 * asks for every project grant on one project in a single request, and says
 * whether its answer can decide the rows.
 */
import { queryOptions } from '@tanstack/react-query'
import { client } from '@/api/client/client.gen'
import {
  GRANT_LOOKUP_PAGE_SIZE,
  grantsLookupComplete,
  type InternalAccessGrantListResponse,
} from './internal-access'

/** Where a grants lookup stands for the Allow buttons. */
export type GrantsLookup =
  | { state: 'ready' }
  | { state: 'pending' }
  | { state: 'failed'; error: unknown; retry: () => void; retrying: boolean }
  /** More grants than one request returns: no row can be decided. */
  | { state: 'incomplete' }

export function projectGrantsOptions(
  projectId: number,
  environmentId?: number
) {
  return queryOptions<InternalAccessGrantListResponse>({
    queryKey: [
      {
        _id: 'listInternalAccessGrants',
        path: { project_id: projectId },
        query: {
          environment_id: environmentId,
          page: 1,
          page_size: GRANT_LOOKUP_PAGE_SIZE,
        },
      },
    ] as const,
    queryFn: async ({ signal }) => {
      const { data } = await client.get<
        InternalAccessGrantListResponse,
        unknown,
        true
      >({
        url: '/projects/{project_id}/internal-access',
        path: { project_id: projectId },
        query: {
          environment_id: environmentId,
          page: 1,
          page_size: GRANT_LOOKUP_PAGE_SIZE,
        },
        signal,
        throwOnError: true,
      })
      return data
    },
  })
}

/** Every listing of this project's project grants, whatever its filter. */
export function isProjectGrantsQuery(projectId: number) {
  return (query: { queryKey: readonly unknown[] }) => {
    const key = query.queryKey[0] as
      | { _id?: string; path?: { project_id?: number } }
      | undefined
    return (
      key?._id === 'listInternalAccessGrants' &&
      key.path?.project_id === projectId
    )
  }
}

/** Where one grants lookup stands, from its query. */
export function lookupOf(query: {
  data?: { items: unknown[]; total: number }
  isError: boolean
  error: unknown
  isFetching: boolean
  refetch: () => unknown
}): GrantsLookup {
  if (query.isError) {
    return {
      state: 'failed',
      error: query.error,
      retry: () => void query.refetch(),
      retrying: query.isFetching,
    }
  }
  if (query.data === undefined) return { state: 'pending' }
  return grantsLookupComplete(query.data)
    ? { state: 'ready' }
    : { state: 'incomplete' }
}
