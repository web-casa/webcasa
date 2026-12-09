// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { client } from '@/api/client/client.gen'
import type { ActionItemsResponse } from '@/api/client'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import {
  ActionCenterDrawer,
  isSafeInternalActionHref,
} from './ActionCenterDrawer'

installBrowserWindow()

const originalGet = client.get.bind(client)

afterEach(() => {
  cleanup()
  client.get = originalGet
})

function renderDrawer(locale: 'en' | 'zh-CN' = 'en') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialPreference={locale}>
        <MemoryRouter>
          <ActionCenterDrawer />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>
  )
}

describe('isSafeInternalActionHref', () => {
  test('accepts in-app relative paths and rejects external or protocol-relative URLs', () => {
    expect(isSafeInternalActionHref('/servers/ssh')).toBe(true)
    expect(isSafeInternalActionHref('/projects/app/deployments/12')).toBe(true)
    expect(isSafeInternalActionHref('//evil.example.com/phish')).toBe(false)
    expect(isSafeInternalActionHref('https://evil.example.com')).toBe(false)
    expect(isSafeInternalActionHref('javascript:alert(1)')).toBe(false)
    expect(isSafeInternalActionHref('/path\\escape')).toBe(false)
    expect(isSafeInternalActionHref('/line\nbreak')).toBe(false)
    expect(isSafeInternalActionHref('')).toBe(false)
  })
})

describe('ActionCenterDrawer', () => {
  test('shows error badge and explicit retry state without rendering zero items on failure', async () => {
    let calls = 0
    client.get = mock(async () => {
      calls += 1
      if (calls === 1) {
        throw {
          title: 'Service Unavailable',
          detail: 'Upstream action query failed',
          status: 503,
        }
      }
      const ok: ActionItemsResponse = {
        checked_at: '2026-12-09T00:00:00Z',
        counts_capped: false,
        critical_count: 0,
        warning_count: 0,
        info_count: 0,
        total_visible: 0,
        items: [],
      }
      return { data: ok }
    }) as typeof client.get

    const view = renderDrawer('en')

    await waitFor(() => {
      expect(
        view.getByRole('button', {
          name: 'Open action center (failed to load)',
        })
      ).toBeTruthy()
    })

    // Trigger badge must show '!' rather than '0'
    expect(view.getByText('!')).toBeTruthy()

    fireEvent.click(
      view.getByRole('button', {
        name: 'Open action center (failed to load)',
      })
    )

    await waitFor(() => {
      expect(view.getByText('All clear')).toBeTruthy()
    })
    expect(calls).toBeGreaterThanOrEqual(2)
  })

  test('renders capped severity counts, filters items, and strips unsafe hrefs', async () => {
    const payload: ActionItemsResponse = {
      checked_at: '2026-12-09T00:00:00Z',
      counts_capped: true,
      critical_count: 1,
      warning_count: 1,
      info_count: 0,
      total_visible: 2,
      items: [
        {
          id: 'ssh_approval:10',
          kind: 'ssh_approval',
          severity: 'critical',
          title: 'Pending SSH command approval',
          description: 'Host edge-1 requested restart',
          action_href: '/servers/ssh',
          created_at: '2026-12-09T00:00:00Z',
        },
        {
          id: 'certificate_issue:20',
          kind: 'certificate_issue',
          severity: 'warning',
          title: 'Certificate expiring soon',
          description: 'example.test expires in 5 days',
          action_href: '//evil.example.com/hijack',
          created_at: '2026-12-08T12:00:00Z',
        },
      ],
    }

    client.get = mock(async () => ({ data: payload })) as typeof client.get

    const view = renderDrawer('en')

    await waitFor(() => {
      expect(
        view.getByRole('button', { name: 'Open action center (2+ items)' })
      ).toBeTruthy()
    })

    fireEvent.click(
      view.getByRole('button', { name: 'Open action center (2+ items)' })
    )

    await waitFor(() => {
      expect(view.getByText('Pending SSH command approval')).toBeTruthy()
      expect(view.getByText('Certificate expiring soon')).toBeTruthy()
      expect(
        view.getByText(
          'Showing up to 20 items per category; additional items may exist.'
        )
      ).toBeTruthy()
    })

    // Safe internal link renders as an anchor; unsafe href does not.
    const sshLink = view
      .getByText('Pending SSH command approval')
      .closest('a')
    expect(sshLink?.getAttribute('href')).toBe('/servers/ssh')

    const certLink = view
      .getByText('Certificate expiring soon')
      .closest('a')
    expect(certLink).toBeNull()

    // Critical filter hides warning item
    fireEvent.click(view.getByRole('button', { name: 'Critical (1)' }))
    expect(view.getByText('Pending SSH command approval')).toBeTruthy()
    expect(view.queryByText('Certificate expiring soon')).toBeNull()
  })

  test('renders partial scan notice instead of All clear when capped with zero visible items', async () => {
    const payload: ActionItemsResponse = {
      checked_at: '2026-12-09T00:00:00Z',
      counts_capped: true,
      critical_count: 0,
      warning_count: 0,
      info_count: 0,
      total_visible: 0,
      items: [],
    }
    client.get = mock(async () => ({ data: payload })) as typeof client.get

    const view = renderDrawer('en')
    fireEvent.click(
      view.getByRole('button', { name: 'Open action center' })
    )

    await waitFor(() => {
      expect(view.getByText('Scan limit reached')).toBeTruthy()
    })
    expect(view.queryByText('All clear')).toBeNull()
  })
})
