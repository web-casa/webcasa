// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { listSshServers, type SshServerView } from '@/api/client'
import { errorWithStatus, httpStatusOf } from '@/lib/http-error-status'
import { extractProblemDetails } from '@/utils/errorHandling'

export const SSH_SERVERS_PAGE_SIZE = 100
export const SSH_SERVERS_MAX_PAGES = 5

export interface FetchAllSshServersResult {
  items: SshServerView[]
  total: number
  truncated: boolean
}

/**
 * Fetches SSH servers across pages with a hard page cap so large fleets
 * (>20 servers) are visible without issuing unbounded requests.
 */
export async function fetchAllSshServers(options?: {
  pageSize?: number
  maxPages?: number
  signal?: AbortSignal
}): Promise<FetchAllSshServersResult> {
  const pageSize = options?.pageSize ?? SSH_SERVERS_PAGE_SIZE
  const maxPages = options?.maxPages ?? SSH_SERVERS_MAX_PAGES
  const items: SshServerView[] = []
  const seenIds = new Set<number>()
  let total = 0
  let hasServerTotal = false
  let page = 1

  while (page <= maxPages) {
    const res = await listSshServers({
      query: { page, page_size: pageSize },
      signal: options?.signal,
    })
    if (res.error) {
      const problem = extractProblemDetails(res.error)
      const message =
        problem?.detail || problem?.title || 'Failed to load SSH servers'
      const status =
        httpStatusOf(res.error) ?? problem?.status ?? res.response?.status
      const title =
        problem?.title ??
        (status === 401
          ? 'Unauthorized'
          : status === 403
            ? 'Forbidden'
            : undefined)
      throw errorWithStatus(message, {
        ...(typeof res.error === 'object' && res.error !== null
          ? res.error
          : {}),
        ...(status !== undefined ? { status } : {}),
        ...(title !== undefined ? { title } : {}),
      })
    }

    const batch = res.data?.items ?? []
    if (typeof res.data?.total === 'number') {
      hasServerTotal = true
      total = res.data.total
    }

    let added = 0
    for (const server of batch) {
      if (!seenIds.has(server.id)) {
        seenIds.add(server.id)
        items.push(server)
        added += 1
      }
    }

    if (!hasServerTotal) {
      total = items.length
    }

    if (batch.length === 0 || added === 0) {
      break
    }

    if (hasServerTotal ? items.length >= total : batch.length < pageSize) {
      break
    }

    page += 1
  }

  return {
    items,
    total,
    truncated: items.length < total,
  }
}
