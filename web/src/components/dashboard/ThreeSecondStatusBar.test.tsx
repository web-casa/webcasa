// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import {
  APPROVALS_REFETCH_INTERVAL_MS,
  ThreeSecondStatusBar,
} from './ThreeSecondStatusBar'

installBrowserWindow()

const originalFetch = globalThis.fetch

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
})

function renderBar(client: QueryClient) {
  const authValue = {
    user: { id: 1, email: 'admin@example.com', name: 'Admin', role: 'admin' },
    isAuthenticated: true,
    isLoading: false,
    login: async () => ({}),
    logout: async () => {},
    refreshUser: async () => {},
  } as unknown as React.ComponentProps<typeof AuthContext.Provider>['value']

  return render(
    <I18nProvider initialPreference="en">
      <AuthContext.Provider value={authValue}>
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <ThreeSecondStatusBar />
          </MemoryRouter>
        </QueryClientProvider>
      </AuthContext.Provider>
    </I18nProvider>
  )
}

function mockStatusResponses({
  aiCount = 0,
  sshTotal = 0,
  score = 92,
  services = [],
  servicesStatus = 200,
  schedulable,
}: {
  aiCount?: number
  sshTotal?: number
  score?: number | null
  services?: Array<{
    id: number
    name: string
    service_type: string
    status?: string
  }>
  servicesStatus?: number
  schedulable?: boolean
} = {}) {
  const normalizedServices = services.map((s) => ({
    ...s,
    status: s.status ?? 'running',
  }))
  const paginate = (url: string) => {
    const parsed = new URL(url, 'http://localhost')
    const page = Number(parsed.searchParams.get('page') ?? '1')
    const pageSize = Number(parsed.searchParams.get('page_size') ?? '20')
    const start = Math.max(0, (page - 1) * pageSize)
    return normalizedServices.slice(start, start + pageSize)
  }
  mockApi({
    'GET /external-services': (req) =>
      servicesStatus >= 400
        ? jsonResponse({ detail: 'service list unavailable' }, servicesStatus)
        : jsonResponse(paginate(req.url)),
    'GET /nodes/capability': () =>
      schedulable === undefined
        ? jsonResponse({ detail: 'unavailable' }, 404)
        : jsonResponse({
            schedulable,
            local_workloads: schedulable,
            active_worker_nodes: 0,
            can_manage_nodes: true,
            setup_path: '/settings/nodes',
          }),
  })
  globalThis.fetch = mock(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/security/baseline')) {
      if (score === null) {
        return new Response(JSON.stringify({ detail: 'unavailable' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({ score, passed_count: 5, total_count: 5 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }
    if (url.includes('/api/ai/approvals')) {
      return new Response(JSON.stringify({ pending_count: aiCount }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('/api/ssh-servers/approvals')) {
      return new Response(JSON.stringify({ total: sshTotal, items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('/api/domains/certificate-audit')) {
      return new Response(
        JSON.stringify({
          summary: {
            no_findings_count: 0,
            attention_count: 0,
            action_required_count: 0,
          },
          items: [],
          total: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }
    if (url.includes('/external-services')) {
      if (servicesStatus >= 400) {
        return new Response(
          JSON.stringify({ detail: 'service list unavailable' }),
          {
            status: servicesStatus,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }
      return new Response(JSON.stringify(paginate(url)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('/nodes/capability')) {
      if (schedulable === undefined) {
        return new Response(JSON.stringify({ detail: 'unavailable' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({
          schedulable,
          local_workloads: schedulable,
          active_worker_nodes: 0,
          can_manage_nodes: true,
          setup_path: '/settings/nodes',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as unknown as typeof fetch
}

describe('ThreeSecondStatusBar', () => {
  it('shows SSH-only pending count (AI=0, SSH=2) with Review badge', async () => {
    mockStatusResponses({ aiCount: 0, sshTotal: 2 })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = renderBar(client)

    await waitFor(() => {
      expect(view.getByText('Pending approvals')).toBeTruthy()
      expect(view.getByText('2')).toBeTruthy()
      expect(view.getByText('Review')).toBeTruthy()
      expect(view.getByText('AI: 0 · SSH: 2')).toBeTruthy()
    })

    // Confirm auto-refresh interval is configured on both approval queries
    const aiQuery = client
      .getQueryCache()
      .find({ queryKey: ['dashboard-ai-approvals-pending'] })
    const sshQuery = client
      .getQueryCache()
      .find({ queryKey: ['dashboard-ssh-approvals-pending'] })
    expect(APPROVALS_REFETCH_INTERVAL_MS).toBe(30_000)
    expect(
      (aiQuery?.observers[0]?.options as { refetchInterval?: unknown })
        ?.refetchInterval
    ).toBe(30_000)
    expect(
      (sshQuery?.observers[0]?.options as { refetchInterval?: unknown })
        ?.refetchInterval
    ).toBe(30_000)
  })

  it('merges AI=1 and SSH=2 into total 3 with breakdown', async () => {
    mockStatusResponses({ aiCount: 1, sshTotal: 2 })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = renderBar(client)

    await waitFor(() => {
      expect(view.getByText('3')).toBeTruthy()
      expect(view.getByText('Review')).toBeTruthy()
      expect(view.getByText('AI: 1 · SSH: 2')).toBeTruthy()
    })
  })

  it('shows 2+ and partial breakdown when AI approvals fail and SSH=2', async () => {
    mockApi({})
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/ai/approvals')) {
        return new Response(JSON.stringify({ detail: 'boom' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.includes('/api/ssh-servers/approvals')) {
        return new Response(JSON.stringify({ total: 2, items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = renderBar(client)

    await waitFor(() => {
      expect(view.getByText('2+')).toBeTruthy()
      expect(view.getByText('Review')).toBeTruthy()
      expect(view.getByText('AI: — · SSH: 2')).toBeTruthy()
    })
  })

  it('shows — (not 0) when AI=0 and SSH approvals fail', async () => {
    mockApi({})
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/ai/approvals')) {
        return new Response(JSON.stringify({ pending_count: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.includes('/api/ssh-servers/approvals')) {
        return new Response(JSON.stringify({ detail: 'unavailable' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = renderBar(client)

    await waitFor(() => {
      expect(view.getByText('AI: 0 · SSH: —')).toBeTruthy()
    })
    expect(view.queryByText('0')).toBeNull()
    expect(view.queryByText('Review')).toBeNull()
  })

  it('colors the security baseline shield icon by score band', async () => {
    const cases: Array<[number | null, string]> = [
      [85, 'text-emerald-500'],
      [60, 'text-amber-500'],
      [45, 'text-destructive'],
      [null, 'text-muted-foreground'],
    ]

    for (const [score, expectedClass] of cases) {
      mockStatusResponses({ score })
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      const view = renderBar(client)
      const label =
        score === null ? '—' : `${score} / 100`
      await waitFor(() => {
        const card = view.getByText('Security Baseline').closest('a')
        expect(card?.textContent).toContain(label)
        const icon = card?.querySelector('svg')
        expect(icon?.getAttribute('class')).toContain(expectedClass)
      })
      cleanup()
    }
  })

  it('paginates past page 1 (>20 and >100 services), reflects mixed/stopped states, and shows — on error', async () => {
    // 105 running services across 2 pages (pageSize=100)
    const manyServices = Array.from({ length: 105 }, (_, i) => ({
      id: i + 1,
      name: `pg-${i + 1}`,
      service_type: 'postgres',
      status: 'running',
    }))
    mockStatusResponses({ services: manyServices, schedulable: false })
    const paginatedView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(paginatedView.getByText('105 active')).toBeTruthy()
      const card = paginatedView.getByText('Managed Databases').closest('a')
      expect(card?.querySelector('svg')?.getAttribute('class')).toContain(
        'text-indigo-500'
      )
    })
    cleanup()

    // Mixed running and stopped services -> partial active with amber icon
    mockStatusResponses({
      services: [
        { id: 1, name: 'pg-main', service_type: 'postgres', status: 'running' },
        { id: 2, name: 'cache', service_type: 'redis', status: 'stopped' },
      ],
      schedulable: true,
    })
    const partialView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(partialView.getByText('1 / 2 active')).toBeTruthy()
      const card = partialView.getByText('Managed Databases').closest('a')
      expect(card?.querySelector('svg')?.getAttribute('class')).toContain(
        'text-amber-500'
      )
    })
    cleanup()

    // All failed/stopped -> 0 / 2 active with destructive icon
    mockStatusResponses({
      services: [
        { id: 1, name: 'pg-main', service_type: 'postgres', status: 'failed' },
        { id: 2, name: 'cache', service_type: 'redis', status: 'stopped' },
      ],
      schedulable: true,
    })
    const downView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(downView.getByText('0 / 2 active')).toBeTruthy()
      const card = downView.getByText('Managed Databases').closest('a')
      expect(card?.querySelector('svg')?.getAttribute('class')).toContain(
        'text-destructive'
      )
    })
    cleanup()

    // Query error -> '—' (muted icon), never "Ready to provision" even when schedulable=true
    mockStatusResponses({ servicesStatus: 503, schedulable: true })
    const errorView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      const card = errorView.getByText('Managed Databases').closest('a')
      expect(card?.textContent).toContain('—')
      expect(card?.textContent).not.toContain('Ready to provision')
      expect(card?.textContent).not.toContain('Requires worker node')
      expect(card?.querySelector('svg')?.getAttribute('class')).toContain(
        'text-muted-foreground'
      )
    })
  })

  it('shows active count, worker-node requirement, or ready-to-provision for managed databases', async () => {
    mockStatusResponses({
      services: [
        { id: 1, name: 'pg-main', service_type: 'postgres', status: 'running' },
        { id: 2, name: 'cache', service_type: 'redis', status: 'active' },
      ],
      schedulable: false,
    })
    const activeView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(activeView.getByText('2 active')).toBeTruthy()
    })
    cleanup()

    mockStatusResponses({ services: [], schedulable: false })
    const controlPlaneView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(controlPlaneView.getByText('Requires worker node')).toBeTruthy()
      const card = controlPlaneView.getByText('Managed Databases').closest('a')
      expect(card?.querySelector('svg')?.getAttribute('class')).toContain(
        'text-amber-500'
      )
    })
    cleanup()

    mockStatusResponses({ services: [], schedulable: true })
    const readyView = renderBar(
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    await waitFor(() => {
      expect(readyView.getByText('Ready to provision')).toBeTruthy()
    })
  })
})
