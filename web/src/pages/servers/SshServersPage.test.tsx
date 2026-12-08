// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { SshServersPage } from './SshServersPage'

const originalFetch = globalThis.fetch

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
})

describe('SshServersPage', () => {
  it('renders onboarding empty state when no SSH servers exist', async () => {
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/ssh-servers/approvals')) {
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const view = render(
      <MemoryRouter initialEntries={['/servers/ssh']}>
        <BreadcrumbProvider>
          <SshServersPage />
        </BreadcrumbProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(view.getByText('No SSH servers yet')).toBeTruthy()
    })
  })

  it('escapes untrusted remote inspection output and approval payloads as plain text (XSS guard)', async () => {
    const xssPayload = '<img src=x onerror=alert(1)><script>alert(2)</script>'
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/ssh-servers/approvals')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'appr-1',
                server_id: 7,
                server_name: xssPayload,
                action_type: 'compose_up',
                payload_sha256: 'deadbeef',
                summary: { note: xssPayload },
                requested_by_user_id: 1,
                requested_via: 'mcp',
                status: 'pending',
                approved_by_user_id: null,
                approved_at: null,
                result: null,
                error_message: null,
                expires_at: new Date(Date.now() + 600_000).toISOString(),
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 7,
              name: 'edge-xss-test',
              host: '10.0.1.10',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint:
                'SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU',
              host_key_verified_at: new Date().toISOString(),
              config_version: 1,
              status: 'offline',
              last_error: xssPayload,
              last_inspected_at: new Date().toISOString(),
              inspection: {
                hostname: xssPayload,
                os: xssPayload,
                kernel: 'Linux 6.12',
                arch: 'x86_64',
                cpu_cores: 4,
                uptime_seconds: 120,
                load_average: '0.1 0.1 0.1',
                memory_total_bytes: 1024,
                memory_used_bytes: 512,
                memory_available_bytes: 512,
                disk_total_bytes: 2048,
                disk_used_bytes: 1024,
                disk_available_bytes: 1024,
                docker_version: '26.1.5',
                containers: [],
              },
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ],
          total: 1,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }) as unknown as typeof fetch

    const view = render(
      <MemoryRouter initialEntries={['/servers/ssh?approval=appr-1']}>
        <BreadcrumbProvider>
          <SshServersPage />
        </BreadcrumbProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(view.getByText('edge-xss-test')).toBeTruthy()
    })

    // Ensure no injected <script> or <img> elements were created in the DOM.
    expect(view.container.querySelector('script')).toBeNull()
    expect(view.container.querySelector('img[onerror]')).toBeNull()
    expect(view.container.textContent).toContain(xssPayload)
  })

  it('requires confirmation before deleting an SSH server', async () => {
    const deleteCalls: string[] = []
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (init?.method === 'DELETE') {
          deleteCalls.push(url)
          return new Response(null, { status: 204 })
        }
        if (url.includes('/ssh-servers/approvals')) {
          return new Response(JSON.stringify({ items: [], total: 0 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 9,
                name: 'edge-del-test',
                host: '10.0.1.99',
                port: 22,
                username: 'ops',
                auth_type: 'private_key',
                has_credential: true,
                has_passphrase: false,
                host_key_algorithm: 'ssh-ed25519',
                host_key_fingerprint: 'SHA256:test',
                host_key_verified_at: new Date().toISOString(),
                config_version: 1,
                status: 'online',
                last_error: null,
                last_inspected_at: null,
                inspection: null,
                tags: [],
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
    ) as unknown as typeof fetch

    const view = render(
      <MemoryRouter initialEntries={['/servers/ssh']}>
        <BreadcrumbProvider>
          <SshServersPage />
        </BreadcrumbProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(view.getByText('edge-del-test')).toBeTruthy()
    })

    // Clicking Delete opens confirmation dialog without firing DELETE yet.
    fireEvent.click(view.getByRole('button', { name: /Delete/i }))
    expect(deleteCalls).toHaveLength(0)

    await waitFor(() => {
      expect(
        view.getByText('Remove SSH server "edge-del-test"?')
      ).toBeTruthy()
    })

    // Confirming inside the dialog sends the DELETE request.
    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    fireEvent.click(deleteButtons[deleteButtons.length - 1])

    await waitFor(() => {
      expect(deleteCalls).toEqual(['/api/ssh-servers/9'])
    })
  })

  it('does not render empty-state onboarding when initial load fails', async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({ detail: 'Internal database unavailable' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }) as unknown as typeof fetch

    const view = render(
      <MemoryRouter initialEntries={['/servers/ssh']}>
        <BreadcrumbProvider>
          <SshServersPage />
        </BreadcrumbProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(view.getByText('Internal database unavailable')).toBeTruthy()
    })
    expect(view.queryByText('No SSH servers yet')).toBeNull()
  })
})
