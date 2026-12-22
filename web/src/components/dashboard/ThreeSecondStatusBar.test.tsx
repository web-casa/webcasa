// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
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

function mockStatusResponses(aiCount: number, sshTotal: number) {
  globalThis.fetch = mock(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/security/baseline')) {
      return new Response(
        JSON.stringify({ score: 92, passed_count: 5, total_count: 5 }),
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
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as unknown as typeof fetch
}

describe('ThreeSecondStatusBar', () => {
  it('shows SSH-only pending count (AI=0, SSH=2) with Review badge', async () => {
    mockStatusResponses(0, 2)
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
    mockStatusResponses(1, 2)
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
})
