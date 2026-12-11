// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { DnsResolverEntry } from '@/lib/dns-observability'
import { installBrowserWindow } from '@/test/dom'
import { mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { DnsTestResolution } from './DnsTestResolution'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
})

const resolvers: DnsResolverEntry[] = [
  {
    node_id: 0,
    node_name: 'control-plane',
    node_status: 'active',
    is_control_plane: true,
    health: 'healthy',
    running: true,
    tasks_alive: true,
    consecutive_sync_failures: 0,
    dropped_log_entries: 0,
  },
]

test('renders 4 lookup fields without the retired As sandbox selector', () => {
  mockApi({})
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/settings/dns?tab=test']}>
        <DnsTestResolution resolvers={resolvers} />
      </MemoryRouter>
    </QueryClientProvider>
  )

  expect(view.getByLabelText('Name')).toBeTruthy()
  expect(view.getByText('Type')).toBeTruthy()
  expect(view.getByText('From node')).toBeTruthy()
  expect(view.getByText('As project')).toBeTruthy()
  expect(view.queryByText(/As sandbox/i)).toBeNull()
})
