// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { BoxFacts } from './access'
import { ReachStep } from './ReachStep'

installBrowserWindow()
afterEach(cleanup)

const FACTS: BoxFacts = {
  publicIp: '203.0.113.7',
  inbound: true,
  lanIp: '192.168.1.20',
}

test('Do this later waits while the direct HTTPS plan is being saved, and plan shows panel.<domain>', async () => {
  let writes = 0
  const api = mockApi({
    'GET /settings': () => jsonResponse({ preview_domain: 'localho.st' }),
    'PUT /settings': () => jsonResponse({ preview_domain: 'apps.example.com' }),
    'PATCH /settings/onboarding': () => {
      writes += 1
      return new Promise<Response>(() => {})
    },
  })
  try {
    let continued = 0
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })
    const view = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ReachStep facts={FACTS} onContinue={() => (continued += 1)} />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(view.container.textContent).not.toContain('Cloudflare Tunnel')
    expect(view.container.textContent).not.toContain('Only my devices')

    // Direct HTTPS -> Wildcard -> Domain -> Plan
    fireEvent.click(view.getByRole('button', { name: 'Continue' }))
    fireEvent.click(view.getByRole('button', { name: 'Continue' }))
    fireEvent.change(view.getByRole('textbox'), {
      target: { value: 'apps.example.com' },
    })
    fireEvent.click(view.getByRole('button', { name: 'Continue' }))
    expect(view.getByText('Here is the plan')).toBeTruthy()
    expect(view.getByText('https://panel.apps.example.com')).toBeTruthy()

    fireEvent.click(view.getByRole('button', { name: 'Use apps.example.com' }))
    await waitFor(() => expect(writes).toBe(1))
    const later = view.getByRole('button', { name: 'Do this later' })
    await waitFor(() =>
      expect((later as HTMLButtonElement).disabled).toBe(true)
    )
    fireEvent.click(later)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(writes).toBe(1)
    expect(continued).toBe(0)
  } finally {
    api.restore()
  }
})

test('picking local / LAN access defers public domain configuration cleanly', async () => {
  const patches: unknown[] = []
  const api = mockApi({
    'PATCH /settings/onboarding': async (request) => {
      patches.push(await request.json())
      return jsonResponse({ done: [], later: [] })
    },
  })
  try {
    let continued = 0
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })
    const view = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ReachStep
            facts={{ ...FACTS, inbound: false }}
            onContinue={() => (continued += 1)}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )

    fireEvent.click(
      view.getByRole('button', { name: 'Use local / LAN access for now' })
    )
    await waitFor(() => expect(continued).toBe(1))
    expect(patches).toHaveLength(1)
  } finally {
    api.restore()
  }
})
