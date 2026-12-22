// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { client } from '@/api/client/client.gen'
import type { SshServerListResponse, UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider } from '@/i18n'
import { isForbiddenRead } from '@/lib/read-failure'
import { fetchAllSshServers } from '@/lib/ssh-servers'
import { installBrowserWindow } from '@/test/dom'
import { DeployTargetSelector } from './DeployTargetSelector'

installBrowserWindow()

const originalGet = client.get.bind(client)

afterEach(() => {
  cleanup()
  client.get = originalGet
})

function renderSelector({
  role,
  value = null,
  onChange = mock(() => {}),
  unsupportedReason = null,
}: {
  role: 'admin' | 'user'
  value?: number | null
  onChange?: (id: number | null) => void
  unsupportedReason?: string | null
}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const user: UserResponse = {
    id: 1,
    username: role,
    name: role === 'admin' ? 'Admin' : 'Member',
    email: `${role}@example.test`,
    avatar_url: '',
    role,
    mfa_enabled: false,
  }
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{
          user,
          isLoading: false,
          error: null,
          logout: async () => {},
          refetch: () => {},
        }}
      >
        <I18nProvider initialPreference="en">
          <MemoryRouter>
            <DeployTargetSelector
              value={value}
              onChange={onChange}
              unsupportedReason={unsupportedReason}
            />
          </MemoryRouter>
        </I18nProvider>
      </AuthContext.Provider>
    </QueryClientProvider>
  )
  return { view, onChange }
}

describe('DeployTargetSelector', () => {
  test('renders nothing and never fetches SSH servers for non-admin users', () => {
    const getSpy = mock(async () => ({
      data: { items: [], page: 1, page_size: 20, total: 0 },
    }))
    client.get = getSpy as typeof client.get

    const { view } = renderSelector({ role: 'user' })
    expect(view.container.innerHTML).toBe('')
    expect(getSpy).not.toHaveBeenCalled()
  })

  test('shows onboarding link to /servers/ssh for admin when no SSH servers exist', async () => {
    const empty: SshServerListResponse = {
      items: [],
      page: 1,
      page_size: 20,
      total: 0,
    }
    client.get = mock(async () => ({ data: empty })) as typeof client.get

    const { view } = renderSelector({ role: 'admin' })
    await waitFor(() => {
      expect(view.getByText('No SSH servers configured yet')).toBeTruthy()
    })
    const link = view.getByText('Configure SSH servers').closest('a')
    expect(link?.getAttribute('href')).toBe('/servers/ssh')
  })

  test('shows explicit error and retry button when SSH server list fails to load', async () => {
    client.get = mock(async () => {
      throw {
        title: 'Service Unavailable',
        detail: 'SSH inventory query failed',
        status: 503,
      }
    }) as typeof client.get

    const { view } = renderSelector({ role: 'admin' })
    await waitFor(() => {
      expect(
        view.getByText(/Could not load SSH servers/)
      ).toBeTruthy()
      expect(view.getByRole('button', { name: 'Retry' })).toBeTruthy()
    })
    expect(view.queryByText('No SSH servers configured yet')).toBeNull()
  })

  test('allows admin to select a verified SSH server and ignores unverified ones', async () => {
    const payload: SshServerListResponse = {
      page: 1,
      page_size: 20,
      total: 2,
      items: [
        {
          id: 11,
          name: 'unverified-box',
          host: '198.51.100.10',
          port: 22,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: [],
          host_key_fingerprint: null,
          status: 'pending_verification',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
        {
          id: 12,
          name: 'edge-prod-1',
          host: '198.51.100.11',
          port: 22,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: [],
          host_key_fingerprint: 'SHA256:verified',
          status: 'online',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
      ],
    }
    client.get = mock(async () => ({ data: payload })) as typeof client.get

    const { view, onChange } = renderSelector({ role: 'admin', value: null })
    await waitFor(() => {
      const sshBtn = view
        .getByText('Remote SSH server')
        .closest('button') as HTMLButtonElement
      expect(sshBtn.disabled).toBe(false)
    })

    fireEvent.click(view.getByText('Remote SSH server').closest('button')!)
    expect(onChange).toHaveBeenCalledWith(12)
  })

  test('disables SSH target option and explains why when workload type is unsupported', async () => {
    const payload: SshServerListResponse = {
      page: 1,
      page_size: 20,
      total: 1,
      items: [
        {
          id: 12,
          name: 'edge-prod-1',
          host: '198.51.100.11',
          port: 22,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: [],
          host_key_fingerprint: 'SHA256:verified',
          status: 'online',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
      ],
    }
    client.get = mock(async () => ({ data: payload })) as typeof client.get

    const { view, onChange } = renderSelector({
      role: 'admin',
      value: null,
      unsupportedReason: 'Static sites cannot target remote SSH.',
    })

    const sshBtn = view
      .getByText('Remote SSH server')
      .closest('button') as HTMLButtonElement
    expect(sshBtn.disabled).toBe(true)
    expect(view.getByText('Static sites cannot target remote SSH.')).toBeTruthy()
    fireEvent.click(sshBtn)
    expect(onChange).not.toHaveBeenCalled()
  })

  test('paginates past 20 servers so server #25 is loaded and selectable', async () => {
    const allServers = Array.from({ length: 25 }, (_, i) => {
      const id = i + 1
      return {
        id,
        name: `fleet-node-${String(id).padStart(2, '0')}`,
        host: `10.10.0.${id}`,
        port: 22,
        username: 'deploy',
        auth_type: 'private_key' as const,
        allow_public_port_bind: false,
        has_credential: true,
        has_passphrase: false,
        tags: id === 25 ? ['apac', 'canary'] : ['eu'],
        host_key_fingerprint: `SHA256:fp-${id}`,
        status: 'online',
        config_version: 1,
        created_at: '2026-12-09T00:00:00Z',
        updated_at: '2026-12-09T00:00:00Z',
      }
    })

    const requestedPages: Array<{ page?: number; page_size?: number }> = []
    client.get = mock(async (opts: { query?: { page?: number; page_size?: number } }) => {
      const page = opts?.query?.page ?? 1
      const pageSize = opts?.query?.page_size ?? 20
      requestedPages.push({ page, page_size: pageSize })
      const slice =
        page === 1 ? allServers.slice(0, 20) : allServers.slice(20, 25)
      return {
        data: {
          items: slice,
          page,
          page_size: pageSize,
          total: allServers.length,
        },
      }
    }) as typeof client.get

    const { view, onChange } = renderSelector({ role: 'admin', value: 1 })
    await waitFor(() => {
      expect(view.getByText('25 servers total')).toBeTruthy()
    })
    expect(requestedPages).toEqual([
      { page: 1, page_size: 100 },
      { page: 2, page_size: 100 },
    ])

    // Open Select and verify server #25 is rendered and selectable.
    fireEvent.click(view.getByRole('combobox'))
    await waitFor(() => {
      expect(view.getByText('fleet-node-25')).toBeTruthy()
    })
    fireEvent.click(view.getByText('fleet-node-25'))
    expect(onChange).toHaveBeenCalledWith(25)
  })

  test('filters SSH servers by name, host, and tag and shows empty state when no matches', async () => {
    const payload: SshServerListResponse = {
      page: 1,
      page_size: 100,
      total: 3,
      items: [
        {
          id: 1,
          name: 'alpha-web',
          host: '198.51.100.1',
          port: 22,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: ['prod', 'eu-west'],
          host_key_fingerprint: 'SHA256:a',
          status: 'online',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
        {
          id: 2,
          name: 'beta-db',
          host: '198.51.100.2',
          port: 2222,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: ['staging', 'gpu'],
          host_key_fingerprint: 'SHA256:b',
          status: 'online',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
        {
          id: 3,
          name: 'gamma-edge',
          host: '203.0.113.9',
          port: 22,
          username: 'deploy',
          auth_type: 'private_key',
          allow_public_port_bind: false,
          has_credential: true,
          has_passphrase: false,
          tags: ['apac'],
          host_key_fingerprint: 'SHA256:c',
          status: 'online',
          config_version: 1,
          created_at: '2026-12-09T00:00:00Z',
          updated_at: '2026-12-09T00:00:00Z',
        },
      ],
    }
    client.get = mock(async () => ({ data: payload })) as typeof client.get

    const { view } = renderSelector({ role: 'admin', value: 1 })
    const searchInput = await waitFor(() =>
      view.getByPlaceholderText('Search by name, host, or tag...')
    )

    // Filter by tag
    fireEvent.change(searchInput, { target: { value: 'gpu' } })
    expect(view.getByText('Showing 1 of 3 servers')).toBeTruthy()

    // Filter by host
    fireEvent.change(searchInput, { target: { value: '203.0.113.9' } })
    expect(view.getByText('Showing 1 of 3 servers')).toBeTruthy()

    // Filter with no matches hides the dropdown and shows selected server separately
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz' } })
    expect(view.getByText('Showing 0 of 3 servers')).toBeTruthy()
    expect(view.getByText('No matching servers')).toBeTruthy()
    expect(view.queryByRole('combobox')).toBeNull()
    expect(view.getByText('Selected')).toBeTruthy()
    expect(view.getByText('alpha-web')).toBeTruthy()

    // Clear search button restores the list and combobox
    fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
    expect(view.getByRole('combobox')).toBeTruthy()
    expect(view.getByText('3 servers total')).toBeTruthy()
  })

  test('fetchAllSshServers continues paginating when total is omitted and stops on short page', async () => {
    const requestedPages: number[] = []
    client.get = mock(async (opts: { query?: { page?: number; page_size?: number } }) => {
      const page = opts?.query?.page ?? 1
      requestedPages.push(page)
      if (page === 1) {
        return {
          data: {
            items: [
              { id: 1, name: 's1' },
              { id: 2, name: 's2' },
            ],
            page: 1,
            page_size: 2,
          },
        }
      }
      return {
        data: {
          items: [{ id: 3, name: 's3' }],
          page: 2,
          page_size: 2,
        },
      }
    }) as typeof client.get

    const result = await fetchAllSshServers({ pageSize: 2, maxPages: 5 })
    expect(requestedPages).toEqual([1, 2])
    expect(result.items.map((s) => s.id)).toEqual([1, 2, 3])
    expect(result.total).toBe(3)
    expect(result.truncated).toBe(false)
  })

  test('fetchAllSshServers preserves ProblemDetails status and title for isForbiddenRead', async () => {
    client.get = mock(async () => ({
      error: {
        title: 'Forbidden',
        detail: 'Requires system:admin',
        status: 403,
      },
      response: new Response(null, { status: 403 }),
    })) as typeof client.get

    let caught: unknown
    try {
      await fetchAllSshServers()
    } catch (err) {
      caught = err
    }

    expect(caught).toBeTruthy()
    expect(isForbiddenRead(caught)).toBe(true)
    expect((caught as Error).message).toBe('Requires system:admin')
  })
})
