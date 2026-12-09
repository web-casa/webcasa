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
})
