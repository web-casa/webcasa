// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { I18nProvider } from '@/i18n'
import {
  SshServersPage,
  UNKNOWN_STATUS_POLL_INTERVAL_MS,
  UNKNOWN_STATUS_POLL_MAX_ATTEMPTS,
} from './SshServersPage'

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
        if (url.includes('/deletion-preview')) {
          return new Response(
            JSON.stringify({
              server_id: 9,
              server_name: 'edge-del-test',
              active_container_count: 0,
              active_compose_placement_count: 0,
              bound_project_count: 0,
              bound_projects: [],
              bound_environment_count: 0,
              bound_environments: [],
              pending_approval_count: 0,
              truncated: false,
              can_delete: true,
              blocking_reasons: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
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
      expect(
        view.getByText(
          /No active containers, project bindings, or Compose stacks/i
        )
      ).toBeTruthy()
    })

    // Confirming inside the dialog sends the DELETE request.
    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    fireEvent.click(deleteButtons[deleteButtons.length - 1])

    await waitFor(() => {
      expect(deleteCalls).toEqual(['/api/ssh-servers/9'])
    })
  })

  it('keeps SSH deletion disabled while preview fails and offers Retry', async () => {
    const deleteCalls: string[] = []
    let previewCalls = 0
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/deletion-preview')) {
          previewCalls += 1
          return new Response(JSON.stringify({ detail: 'Preview unavailable' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        }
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
                id: 19,
                name: 'edge-err-test',
                host: '10.0.1.19',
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
      expect(view.getByText('edge-err-test')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Delete/i }))

    await waitFor(() => {
      expect(view.getByText('Preview unavailable')).toBeTruthy()
    })

    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    const confirmButton = deleteButtons[
      deleteButtons.length - 1
    ] as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
    expect(deleteCalls).toHaveLength(0)

    fireEvent.click(view.getByRole('button', { name: /Retry/i }))
    await waitFor(() => {
      expect(previewCalls).toBe(2)
    })
  })

  it('blocks deletion confirmation when deletion-preview reports active workloads', async () => {
    const deleteCalls: string[] = []
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/deletion-preview')) {
          return new Response(
            JSON.stringify({
              server_id: 12,
              server_name: 'edge-busy',
              active_container_count: 2,
              active_compose_placement_count: 1,
              bound_project_count: 1,
              bound_projects: [{ id: 1, name: 'Billing API', slug: 'billing' }],
              bound_environment_count: 0,
              bound_environments: [],
              pending_approval_count: 1,
              truncated: false,
              can_delete: false,
              blocking_reasons: [
                '2 active container(s) are still deployed on this SSH server',
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (init?.method === 'DELETE') {
          deleteCalls.push(url)
          return new Response(null, { status: 409 })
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
                id: 12,
                name: 'edge-busy',
                host: '10.0.1.12',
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
                last_inspected_at: new Date().toISOString(),
                inspection: {
                  hostname: 'edge-busy',
                  os: 'Ubuntu 24.04',
                  kernel: 'Linux 6.8',
                  arch: 'x86_64',
                  cpu_cores: 4,
                  uptime_seconds: 1200,
                  load_average: '0.1 0.1 0.1',
                  memory_total_bytes: 4096,
                  memory_used_bytes: 1024,
                  memory_available_bytes: 3072,
                  disk_total_bytes: 8192,
                  disk_used_bytes: 2048,
                  disk_available_bytes: 6144,
                  docker_version: '27.3.1',
                  containers: [],
                  listening_tcp_ports: [
                    { protocol: 'tcp', address: '0.0.0.0', port: 22 },
                    { protocol: 'tcp', address: '127.0.0.1', port: 5432 },
                  ],
                  listening_ports_status: 'truncated',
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
      expect(view.getByText('Listening TCP ports (2)')).toBeTruthy()
      expect(view.getByText('Truncated at 64')).toBeTruthy()
      expect(view.getByText('tcp 0.0.0.0:22')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Delete/i }))

    await waitFor(() => {
      expect(view.getByText('Cannot remove server while in use')).toBeTruthy()
      expect(view.getByText('Billing API')).toBeTruthy()
    })

    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    const confirmButton = deleteButtons[
      deleteButtons.length - 1
    ] as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
    fireEvent.click(confirmButton)
    expect(deleteCalls).toHaveLength(0)
  })

  it('tests draft SSH connections without auto-saving and clears stale test results on credential edits', async () => {
    const postUrls: string[] = []
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (init?.method === 'POST') {
          postUrls.push(url)
        }
        if (url.includes('/ssh-servers/probe-host-key')) {
          return new Response(
            JSON.stringify({
              algorithm: 'ssh-ed25519',
              fingerprint:
                'SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/ssh-servers/test-connection')) {
          return new Response(
            JSON.stringify({
              reachable: true,
              host_key_matched: true,
              auth_ok: true,
              hostname: 'edge-lab-01',
              os: 'Debian 12',
              docker_version: '27.3.1',
              error_code: null,
              error_summary: null,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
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
      expect(view.getByText('No SSH servers yet')).toBeTruthy()
    })

    fireEvent.click(view.getAllByRole('button', { name: /Add SSH server/i })[0])

    fireEvent.change(view.getByLabelText('Host or IP'), {
      target: { value: '10.0.1.25' },
    })
    fireEvent.click(view.getByRole('button', { name: /Fetch host key/i }))

    await waitFor(() => {
      expect(
        view.getByText('SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU')
      ).toBeTruthy()
    })

    fireEvent.click(view.getByRole('checkbox', { name: /fingerprint/i }))
    fireEvent.change(view.getByLabelText('SSH username'), {
      target: { value: 'ops' },
    })
    fireEvent.change(view.getByLabelText('PEM / OpenSSH Private Key'), {
      target: { value: '-----BEGIN OPENSSH PRIVATE KEY-----\ntest' },
    })

    fireEvent.click(view.getByRole('button', { name: /Test connection/i }))

    await waitFor(() => {
      expect(view.getByText('Connection verified')).toBeTruthy()
      expect(view.getByText('Docker 27.3.1')).toBeTruthy()
    })
    // Must only call probe + test-connection — never auto-saves (`POST /ssh-servers`).
    expect(postUrls).toEqual([
      '/api/ssh-servers/probe-host-key',
      '/api/ssh-servers/test-connection',
    ])

    // Editing username clears the previous connection test result immediately.
    fireEvent.change(view.getByLabelText('SSH username'), {
      target: { value: 'ubuntu' },
    })
    await waitFor(() => {
      expect(view.queryByText('Connection verified')).toBeNull()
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

  it('clears previous deletion preview and keeps Delete disabled while reopening for the same server', async () => {
    let previewCalls = 0
    let resolveSecondPreview: ((res: Response) => void) | null = null

    globalThis.fetch = mock(
      async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/deletion-preview')) {
          previewCalls += 1
          if (previewCalls === 1) {
            return new Response(
              JSON.stringify({
                server_id: 21,
                server_name: 'edge-reopen-test',
                active_container_count: 0,
                active_compose_placement_count: 0,
                bound_project_count: 0,
                bound_projects: [],
                bound_environment_count: 0,
                bound_environments: [],
                pending_approval_count: 0,
                truncated: false,
                can_delete: true,
                blocking_reasons: [],
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          }
          return await new Promise<Response>((resolve) => {
            resolveSecondPreview = resolve
          })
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
                id: 21,
                name: 'edge-reopen-test',
                host: '10.0.1.21',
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
      expect(view.getByText('edge-reopen-test')).toBeTruthy()
    })

    // First open loads a deletable preview.
    fireEvent.click(view.getByRole('button', { name: /Delete/i }))
    await waitFor(() => {
      expect(
        view.getByText(
          /No active containers, project bindings, or Compose stacks/i
        )
      ).toBeTruthy()
    })
    const firstDeleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    expect(
      (firstDeleteButtons[firstDeleteButtons.length - 1] as HTMLButtonElement)
        .disabled
    ).toBe(false)

    // Close the dialog, then immediately reopen for the same server.
    fireEvent.click(view.getByRole('button', { name: /Cancel/i }))
    await waitFor(() => {
      expect(
        view.queryByText('Remove SSH server "edge-reopen-test"?')
      ).toBeNull()
    })

    fireEvent.click(view.getByRole('button', { name: /Delete/i }))
    await waitFor(() => {
      expect(
        view.getByText('Remove SSH server "edge-reopen-test"?')
      ).toBeTruthy()
      expect(previewCalls).toBe(2)
    })

    // Before the second preview resolves, the stale preview must NOT be reused
    // and Delete must remain disabled.
    expect(
      view.queryByText(
        /No active containers, project bindings, or Compose stacks/i
      )
    ).toBeNull()
    const pendingDeleteButtons = view.getAllByRole('button', {
      name: /^Delete$/i,
    })
    expect(
      (
        pendingDeleteButtons[
          pendingDeleteButtons.length - 1
        ] as HTMLButtonElement
      ).disabled
    ).toBe(true)

    // Resolve the second preview with a new blocking reference and confirm UI updates.
    resolveSecondPreview!(
      new Response(
        JSON.stringify({
          server_id: 21,
          server_name: 'edge-reopen-test',
          active_container_count: 1,
          active_compose_placement_count: 0,
          bound_project_count: 0,
          bound_projects: [],
          bound_environment_count: 0,
          bound_environments: [],
          pending_approval_count: 0,
          truncated: false,
          can_delete: false,
          blocking_reasons: ['1 active container'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    await waitFor(() => {
      expect(view.getByText(/1 active container/i)).toBeTruthy()
    })
    const blockedDeleteButtons = view.getAllByRole('button', {
      name: /^Delete$/i,
    })
    expect(
      (
        blockedDeleteButtons[
          blockedDeleteButtons.length - 1
        ] as HTMLButtonElement
      ).disabled
    ).toBe(true)
  })

  it('opens the result dialog on approval execution and filters historical approvals via server query', async () => {
    const failedResponse = {
      id: 'appr-fail-1',
      server_id: 7,
      server_name: 'edge-1',
      action_type: 'container_logs',
      payload_sha256: 'cafebabe',
      summary: { container: 'web', tail: 50 },
      requested_by_user_id: 1,
      requested_via: 'mcp',
      status: 'failed',
      approved_by_user_id: 1,
      approved_at: new Date().toISOString(),
      result: {
        exit_code: 1,
        stdout: 'booting worker...',
        stderr: 'container web not found',
        truncated: true,
      },
      error_message: 'Remote command exited with status 1',
      expires_at: new Date(Date.now() + 600_000).toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const pendingItem = {
      ...failedResponse,
      status: 'pending',
      result: null,
      error_message: null,
    }
    const executedItem = {
      id: 'appr-ok-2',
      server_id: 7,
      server_name: 'edge-1',
      action_type: 'container_restart',
      payload_sha256: '12345678',
      summary: { container: 'api' },
      requested_by_user_id: 1,
      requested_via: 'mcp',
      status: 'executed',
      approved_by_user_id: 1,
      approved_at: new Date().toISOString(),
      result: {
        exit_code: 0,
        stdout: 'restarted api',
        stderr: '',
        truncated: false,
      },
      error_message: null,
      expires_at: new Date(Date.now() + 600_000).toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    const allItems = [pendingItem, executedItem]
    const approvalRequests: string[] = []

    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (
          url.includes('/ssh-servers/approvals/appr-fail-1/approve') &&
          init?.method === 'POST'
        ) {
          return new Response(JSON.stringify(failedResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (url.includes('/ssh-servers/approvals')) {
          approvalRequests.push(url)
          const parsed = new URL(url, 'http://localhost')
          const status = parsed.searchParams.get('status')
          const filtered = status
            ? allItems.filter((item) => item.status === status)
            : allItems
          return new Response(
            JSON.stringify({
              items: filtered,
              total: filtered.length,
              page: Number(parsed.searchParams.get('page') ?? '1'),
              page_size: Number(parsed.searchParams.get('page_size') ?? '20'),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    ) as unknown as typeof fetch

    const view = render(
      <MemoryRouter initialEntries={['/servers/ssh']}>
        <BreadcrumbProvider>
          <SshServersPage />
        </BreadcrumbProvider>
      </MemoryRouter>
    )

    // Both pending and executed approvals appear under the default "All" filter.
    await waitFor(() => {
      expect(
        view.getByText(
          'View logs for container web on edge-1 (last 50 lines)'
        )
      ).toBeTruthy()
      expect(
        view.getByText('Restart container api on edge-1')
      ).toBeTruthy()
    })
    expect(approvalRequests).toContain(
      '/api/ssh-servers/approvals?page=1&page_size=20'
    )
    expect(approvalRequests).toContain(
      '/api/ssh-servers/approvals?status=pending&page=1&page_size=1'
    )

    // Status filter triggers a server-side query with status=executed.
    fireEvent.click(view.getByRole('button', { name: 'Executed' }))
    await waitFor(() => {
      expect(
        view.queryByText(
          'View logs for container web on edge-1 (last 50 lines)'
        )
      ).toBeNull()
      expect(view.getByText('Restart container api on edge-1')).toBeTruthy()
    })
    expect(approvalRequests).toContain(
      '/api/ssh-servers/approvals?status=executed&page=1&page_size=20'
    )

    // Switch back to Pending and approve the failing container_logs action.
    fireEvent.click(view.getByRole('button', { name: 'Pending' }))
    await waitFor(() => {
      expect(view.getByRole('button', { name: /Approve and run/i })).toBeTruthy()
    })
    fireEvent.click(view.getByRole('button', { name: /Approve and run/i }))

    await waitFor(() => {
      expect(view.getByText('Remote Action Result')).toBeTruthy()
      expect(view.getByText('Exit code: 1')).toBeTruthy()
      expect(view.getByText('booting worker...')).toBeTruthy()
      expect(view.getByText('container web not found')).toBeTruthy()
      expect(
        view.getByText('Remote command exited with status 1')
      ).toBeTruthy()
    })
  })

  it('paginates approvals, keeps separate pending badge count, resets to page 1 on filter change, and renders approved status label', async () => {
    const now = new Date().toISOString()
    const makeItem = (id: string, status: string) => ({
      id,
      server_id: 7,
      server_name: 'edge-1',
      action_type: 'container_restart',
      payload_sha256: 'deadbeef',
      summary: { container: id },
      requested_by_user_id: 1,
      requested_via: 'mcp',
      status,
      approved_by_user_id: status === 'pending' ? null : 1,
      approved_at: status === 'pending' ? null : now,
      result: undefined,
      error_message: null,
      expires_at: new Date(Date.now() + 600_000).toISOString(),
      created_at: now,
      updated_at: now,
    })

    const requestedUrls: string[] = []
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/ssh-servers/approvals')) {
        requestedUrls.push(url)
        const parsed = new URL(url, 'http://localhost')
        const status = parsed.searchParams.get('status')
        const page = Number(parsed.searchParams.get('page') ?? '1')
        const pageSize = Number(parsed.searchParams.get('page_size') ?? '20')

        if (status === 'pending' && pageSize === 1) {
          return new Response(
            JSON.stringify({ items: [makeItem('p-1', 'pending')], total: 12 }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (status === 'approved') {
          return new Response(
            JSON.stringify({
              items: [makeItem('app-inflight', 'approved')],
              total: 1,
              page,
              page_size: pageSize,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (page === 2) {
          return new Response(
            JSON.stringify({
              items: [makeItem('page2-item', 'executed')],
              total: 25,
              page: 2,
              page_size: pageSize,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(
          JSON.stringify({
            items: [makeItem('page1-item', 'executed')],
            total: 25,
            page: 1,
            page_size: pageSize,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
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

    // Total comes from response.total (25) and pending badge from separate count (12).
    await waitFor(() => {
      expect(view.getByText('Remote Action Approvals (25)')).toBeTruthy()
      expect(view.getByText('12 pending')).toBeTruthy()
      expect(view.getByText('Page 1 of 2')).toBeTruthy()
      expect(
        view.getByText('Restart container page1-item on edge-1')
      ).toBeTruthy()
    })

    // Go to page 2.
    fireEvent.click(view.getByRole('button', { name: 'Next' }))
    await waitFor(() => {
      expect(view.getByText('Page 2 of 2')).toBeTruthy()
      expect(
        view.getByText('Restart container page2-item on edge-1')
      ).toBeTruthy()
    })
    expect(requestedUrls).toContain(
      '/api/ssh-servers/approvals?page=2&page_size=20'
    )

    // Changing filter to Approved resets page back to 1 and displays in-flight label.
    fireEvent.click(view.getByRole('button', { name: 'Approved' }))
    await waitFor(() => {
      expect(view.getByText('Approved (executing)')).toBeTruthy()
      expect(
        view.getByText('Restart container app-inflight on edge-1')
      ).toBeTruthy()
      expect(view.getByText('Remote Action Approvals (1)')).toBeTruthy()
      expect(view.getByText('12 pending')).toBeTruthy()
    })
    expect(requestedUrls).toContain(
      '/api/ssh-servers/approvals?status=approved&page=1&page_size=20'
    )
  })

  it('renders localized zh-CN labels for all backend SSH server statuses', async () => {
    const now = new Date().toISOString()
    const makeServer = (id: number, status: string) => ({
      id,
      name: `srv-${status}`,
      host: `10.0.2.${id}`,
      port: 22,
      username: 'ops',
      auth_type: 'private_key',
      has_credential: true,
      has_passphrase: false,
      host_key_algorithm: 'ssh-ed25519',
      host_key_fingerprint: 'SHA256:test',
      host_key_verified_at: now,
      config_version: 1,
      status,
      last_error: null,
      last_inspected_at: null,
      inspection: null,
      tags: [],
      created_at: now,
      updated_at: now,
    })

    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/ssh-servers/approvals')) {
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({
          items: [
            makeServer(1, 'unknown'),
            makeServer(2, 'pending_verification'),
            makeServer(3, 'auth_failed'),
            makeServer(4, 'host_key_mismatch'),
            makeServer(5, 'online'),
            makeServer(6, 'offline'),
          ],
          total: 6,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }) as unknown as typeof fetch

    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('待巡检')).toBeTruthy()
      expect(view.getByText('待校验主机指纹')).toBeTruthy()
      expect(view.getByText('认证失败')).toBeTruthy()
      expect(view.getByText('主机指纹不匹配')).toBeTruthy()
      expect(view.getByText('在线')).toBeTruthy()
      expect(view.getByText('离线')).toBeTruthy()
    })
  })

  it('polls while any SSH server has status unknown, stops when resolved, caps attempts, and clears timer on unmount', async () => {
    const scheduled: Array<{ delay: number; id: number; run: () => void }> = []
    const clearedIds: number[] = []
    let nextTimerId = 1000
    const origSetTimeout = globalThis.setTimeout
    const origClearTimeout = globalThis.clearTimeout

    globalThis.setTimeout = ((
      fn: (...args: unknown[]) => void,
      ms?: number,
      ...args: unknown[]
    ) => {
      if (ms === UNKNOWN_STATUS_POLL_INTERVAL_MS) {
        const id = nextTimerId++
        scheduled.push({ delay: ms, id, run: () => fn(...args) })
        return id as unknown as ReturnType<typeof setTimeout>
      }
      return origSetTimeout(fn, ms, ...args)
    }) as typeof setTimeout

    globalThis.clearTimeout = ((id?: ReturnType<typeof setTimeout>) => {
      if (typeof id === 'number' && id >= 1000) {
        clearedIds.push(id)
        return
      }
      origClearTimeout(id)
    }) as typeof clearTimeout

    let listCalls = 0
    let resolveToOnlineAt = 999
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/ssh-servers/probe-host-key')) {
          return new Response(
            JSON.stringify({
              algorithm: 'ssh-ed25519',
              fingerprint: 'SHA256:auto-refresh-fp',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.endsWith('/ssh-servers') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              id: 77,
              name: 'edge-pending',
              host: '10.0.3.77',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:auto-refresh-fp',
              host_key_verified_at: new Date().toISOString(),
              config_version: 1,
              status: 'unknown',
              last_error: null,
              last_inspected_at: null,
              inspection: null,
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/ssh-servers/approvals')) {
          return new Response(JSON.stringify({ items: [], total: 0 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        listCalls += 1
        const serverStatus = listCalls >= resolveToOnlineAt ? 'online' : 'unknown'
        return new Response(
          JSON.stringify({
            items:
              listCalls >= 2
                ? [
                    {
                      id: 77,
                      name: 'edge-pending',
                      host: '10.0.3.77',
                      port: 22,
                      username: 'ops',
                      auth_type: 'private_key',
                      has_credential: true,
                      has_passphrase: false,
                      host_key_algorithm: 'ssh-ed25519',
                      host_key_fingerprint: 'SHA256:auto-refresh-fp',
                      host_key_verified_at: new Date().toISOString(),
                      config_version: 1,
                      status: serverStatus,
                      last_error: null,
                      last_inspected_at: new Date().toISOString(),
                      inspection: null,
                      tags: [],
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    },
                  ]
                : [],
            total: listCalls >= 2 ? 1 : 0,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
    ) as unknown as typeof fetch

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <MemoryRouter initialEntries={['/servers/ssh']}>
            <BreadcrumbProvider>
              <SshServersPage />
            </BreadcrumbProvider>
          </MemoryRouter>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('No SSH servers yet')).toBeTruthy()
      })

      fireEvent.click(view.getAllByRole('button', { name: /Add SSH server/i })[0])
      fireEvent.change(view.getByLabelText('Host or IP'), {
        target: { value: '10.0.3.77' },
      })
      fireEvent.click(view.getByRole('button', { name: /Fetch host key/i }))
      await waitFor(() => {
        expect(view.getByText('SHA256:auto-refresh-fp')).toBeTruthy()
      })
      fireEvent.click(view.getByRole('checkbox', { name: /fingerprint/i }))
      fireEvent.change(view.getByLabelText('Display name'), {
        target: { value: 'edge-pending' },
      })
      fireEvent.change(view.getByLabelText('SSH username'), {
        target: { value: 'ops' },
      })
      fireEvent.change(view.getByLabelText('PEM / OpenSSH Private Key'), {
        target: { value: '-----BEGIN OPENSSH PRIVATE KEY-----\ntest' },
      })

      fireEvent.click(view.getByRole('button', { name: /Save SSH server/i }))

      await waitFor(() => {
        expect(view.getByText('edge-pending')).toBeTruthy()
        expect(scheduled.length).toBe(1)
      })

      // First poll stays unknown; schedules a second poll.
      scheduled[0].run()
      await waitFor(() => {
        expect(scheduled.length).toBe(2)
      })

      // Second poll resolves to online; polling stops immediately.
      resolveToOnlineAt = listCalls + 1
      scheduled[1].run()
      await waitFor(() => {
        expect(view.getByText('Online')).toBeTruthy()
      })
      expect(scheduled.length).toBe(2)

      // Now verify max attempts cap and unmount cleanup on a persistently unknown server.
      cleanup()
      scheduled.length = 0
      clearedIds.length = 0
      listCalls = 2
      resolveToOnlineAt = 999

      render(
        <I18nProvider initialPreference="en">
          <MemoryRouter initialEntries={['/servers/ssh']}>
            <BreadcrumbProvider>
              <SshServersPage />
            </BreadcrumbProvider>
          </MemoryRouter>
        </I18nProvider>
      )

      for (let i = 0; i < UNKNOWN_STATUS_POLL_MAX_ATTEMPTS; i += 1) {
        await waitFor(() => {
          expect(scheduled.length).toBe(i + 1)
        })
        scheduled[i].run()
      }

      // After reaching the cap, no extra poll is scheduled.
      await new Promise((resolve) => origSetTimeout(resolve, 10))
      expect(scheduled.length).toBe(UNKNOWN_STATUS_POLL_MAX_ATTEMPTS)

      // Unmount cleanup cancels a pending timer when stopped early.
      cleanup()
      scheduled.length = 0
      clearedIds.length = 0

      const viewForUnmount = render(
        <I18nProvider initialPreference="en">
          <MemoryRouter initialEntries={['/servers/ssh']}>
            <BreadcrumbProvider>
              <SshServersPage />
            </BreadcrumbProvider>
          </MemoryRouter>
        </I18nProvider>
      )
      await waitFor(() => {
        expect(scheduled.length).toBe(1)
      })
      const pendingTimerId = scheduled[0].id
      viewForUnmount.unmount()
      expect(clearedIds).toContain(pendingTimerId)
    } finally {
      globalThis.setTimeout = origSetTimeout
      globalThis.clearTimeout = origClearTimeout
    }
  })

  it('does not show a create-failed error when post-create list refresh fails', async () => {
    let listCalls = 0
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/ssh-servers/probe-host-key')) {
          return new Response(
            JSON.stringify({
              algorithm: 'ssh-ed25519',
              fingerprint: 'SHA256:refresh-err-fp',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.endsWith('/ssh-servers') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              id: 88,
              name: 'edge-created',
              host: '10.0.3.88',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:refresh-err-fp',
              host_key_verified_at: new Date().toISOString(),
              config_version: 1,
              status: 'online',
              last_error: null,
              last_inspected_at: null,
              inspection: null,
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/ssh-servers/approvals')) {
          if (listCalls >= 1) {
            throw new TypeError('Transient network error on approvals refresh')
          }
          return new Response(JSON.stringify({ items: [], total: 0 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        listCalls += 1
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    ) as unknown as typeof fetch

    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('No SSH servers yet')).toBeTruthy()
    })

    fireEvent.click(view.getAllByRole('button', { name: /Add SSH server/i })[0])
    fireEvent.change(view.getByLabelText('Host or IP'), {
      target: { value: '10.0.3.88' },
    })
    fireEvent.click(view.getByRole('button', { name: /Fetch host key/i }))
    await waitFor(() => {
      expect(view.getByText('SHA256:refresh-err-fp')).toBeTruthy()
    })
    fireEvent.click(view.getByRole('checkbox', { name: /fingerprint/i }))
    fireEvent.change(view.getByLabelText('Display name'), {
      target: { value: 'edge-created' },
    })
    fireEvent.change(view.getByLabelText('SSH username'), {
      target: { value: 'ops' },
    })
    fireEvent.change(view.getByLabelText('PEM / OpenSSH Private Key'), {
      target: { value: '-----BEGIN OPENSSH PRIVATE KEY-----\ntest' },
    })

    fireEvent.click(view.getByRole('button', { name: /Save SSH server/i }))

    await waitFor(() => {
      expect(view.queryByLabelText('Display name')).toBeNull()
    })
    expect(view.queryByText('Failed to add SSH server')).toBeNull()
  })

  it('omits credential and host_key_fingerprint when editing display name only', async () => {
    let patchBody: Record<string, unknown> | null = null
    let patchUrl = ''
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (init?.method === 'PATCH') {
          patchUrl = url
          patchBody = JSON.parse(String(init.body)) as Record<string, unknown>
          return new Response(
            JSON.stringify({
              id: 31,
              name: String(patchBody.name ?? 'edge-renamed'),
              host: '10.0.4.31',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: true,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:existing-pinned-fp',
              host_key_verified_at: new Date().toISOString(),
              config_version: 2,
              status: 'online',
              last_error: null,
              last_inspected_at: null,
              inspection: null,
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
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
                id: 31,
                name: 'edge-original',
                host: '10.0.4.31',
                port: 22,
                username: 'ops',
                auth_type: 'private_key',
                has_credential: true,
                has_passphrase: true,
                host_key_algorithm: 'ssh-ed25519',
                host_key_fingerprint: 'SHA256:existing-pinned-fp',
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
      <I18nProvider initialPreference="en">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('edge-original')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Configure/i }))
    await waitFor(() => {
      expect(view.getByLabelText('Display name')).toBeTruthy()
    })

    fireEvent.change(view.getByLabelText('Display name'), {
      target: { value: 'edge-renamed' },
    })
    fireEvent.click(view.getByRole('button', { name: /^Save$/i }))

    await waitFor(() => {
      expect(patchUrl).toBe('/api/ssh-servers/31')
      expect(patchBody).not.toBeNull()
    })

    expect(patchBody!.name).toBe('edge-renamed')
    expect('credential' in patchBody!).toBe(false)
    expect('passphrase' in patchBody!).toBe(false)
    expect('host' in patchBody!).toBe(false)
    expect('port' in patchBody!).toBe(false)
    expect('username' in patchBody!).toBe(false)
    expect('host_key_algorithm' in patchBody!).toBe(false)
    expect('host_key_fingerprint' in patchBody!).toBe(false)
  })

  it('rotates credential, changes endpoint, re-probes host key, and sends updated fields on PATCH', async () => {
    const captured: {
      probeBody: Record<string, unknown> | null
      patchBody: Record<string, unknown> | null
      patchUrl: string
    } = {
      probeBody: null,
      patchBody: null,
      patchUrl: '',
    }
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/ssh-servers/probe-host-key')) {
          captured.probeBody = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >
          return new Response(
            JSON.stringify({
              algorithm: 'ssh-ed25519',
              fingerprint: 'SHA256:rotated-new-fp',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (init?.method === 'PATCH') {
          captured.patchUrl = url
          captured.patchBody = JSON.parse(String(init.body)) as Record<
            string,
            unknown
          >
          return new Response(
            JSON.stringify({
              id: 42,
              name: 'edge-rot',
              host: String(captured.patchBody.host ?? '10.0.5.99'),
              port: Number(captured.patchBody.port ?? 2222),
              username: String(captured.patchBody.username ?? 'deploy'),
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:rotated-new-fp',
              host_key_verified_at: new Date().toISOString(),
              config_version: 2,
              status: 'unknown',
              last_error: null,
              last_inspected_at: null,
              inspection: null,
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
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
                id: 42,
                name: 'edge-rot',
                host: '10.0.5.42',
                port: 22,
                username: 'ops',
                auth_type: 'private_key',
                has_credential: true,
                has_passphrase: true,
                host_key_algorithm: 'ssh-rsa',
                host_key_fingerprint: 'SHA256:old-pinned-fp',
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
      <I18nProvider initialPreference="en">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('edge-rot')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Configure/i }))
    await waitFor(() => {
      expect(view.getAllByText('SHA256:old-pinned-fp').length).toBeGreaterThanOrEqual(2)
    })

    // Changing endpoint shows unverified warning until re-probed & confirmed.
    fireEvent.change(view.getByLabelText('Host or IP'), {
      target: { value: '10.0.5.99' },
    })
    fireEvent.change(view.getByLabelText('Port'), {
      target: { value: '2222' },
    })
    expect(view.getByText(/pending_verification/i)).toBeTruthy()
    expect(
      view.getByText(
        /Previous fingerprint will be cleared on save until re-verified/i
      )
    ).toBeTruthy()

    fireEvent.change(view.getByLabelText('SSH username'), {
      target: { value: 'deploy' },
    })
    fireEvent.change(view.getByLabelText('PEM / OpenSSH Private Key'), {
      target: { value: '-----BEGIN OPENSSH PRIVATE KEY-----\nrotated-key' },
    })
    fireEvent.click(
      view.getByRole('checkbox', { name: /Clear existing passphrase/i })
    )

    // Probe and confirm new host key fingerprint.
    fireEvent.click(
      view.getByRole('button', { name: /Fetch & verify host key/i })
    )
    await waitFor(() => {
      expect(view.getByText('SHA256:rotated-new-fp')).toBeTruthy()
    })
    expect(captured.probeBody).toEqual({ host: '10.0.5.99', port: 2222 })

    fireEvent.click(
      view.getByRole('checkbox', { name: /verified this new fingerprint/i })
    )
    expect(view.queryByText(/pending_verification/i)).toBeNull()

    fireEvent.click(view.getByRole('button', { name: /^Save$/i }))

    await waitFor(() => {
      expect(captured.patchUrl).toBe('/api/ssh-servers/42')
      expect(captured.patchBody).not.toBeNull()
    })

    expect(captured.patchBody).toMatchObject({
      host: '10.0.5.99',
      port: 2222,
      username: 'deploy',
      credential: '-----BEGIN OPENSSH PRIVATE KEY-----\nrotated-key',
      passphrase: null,
      host_key_algorithm: 'ssh-ed25519',
      host_key_fingerprint: 'SHA256:rotated-new-fp',
    })
  })

  it('requires a new credential when switching auth_type and blocks PATCH until provided', async () => {
    const patchCalls: Array<Record<string, unknown>> = []
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (init?.method === 'PATCH') {
          const body = JSON.parse(String(init.body)) as Record<string, unknown>
          patchCalls.push(body)
          return new Response(
            JSON.stringify({
              id: 51,
              name: 'edge-auth-switch',
              host: '10.0.6.51',
              port: 22,
              username: 'ops',
              auth_type: 'password',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:auth-switch-fp',
              host_key_verified_at: new Date().toISOString(),
              config_version: 2,
              status: 'unknown',
              last_error: null,
              last_inspected_at: null,
              inspection: null,
              tags: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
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
                id: 51,
                name: 'edge-auth-switch',
                host: '10.0.6.51',
                port: 22,
                username: 'ops',
                auth_type: 'private_key',
                has_credential: true,
                has_passphrase: true,
                host_key_algorithm: 'ssh-ed25519',
                host_key_fingerprint: 'SHA256:auth-switch-fp',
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
      <I18nProvider initialPreference="en">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('edge-auth-switch')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Configure/i }))
    await waitFor(() => {
      expect(view.getByLabelText('Display name')).toBeTruthy()
    })

    // Switch from private_key to password without entering a password.
    fireEvent.click(view.getByRole('radio', { name: /^Password$/i }))

    const saveButton = view.getByRole('button', {
      name: /^Save$/i,
    }) as HTMLButtonElement
    expect(saveButton.disabled).toBe(true)
    expect(
      view.getByText(
        /A new credential is required when switching authentication method/i
      )
    ).toBeTruthy()

    // Attempted click does not dispatch PATCH.
    fireEvent.click(saveButton)
    expect(patchCalls).toHaveLength(0)

    // Providing a password enables Save and sends both auth_type and credential.
    fireEvent.change(view.getByLabelText(/SSH Password/i), {
      target: { value: 'super-secret-pass' },
    })
    expect(saveButton.disabled).toBe(false)
    fireEvent.click(saveButton)

    await waitFor(() => {
      expect(patchCalls).toHaveLength(1)
    })
    expect(patchCalls[0]).toMatchObject({
      auth_type: 'password',
      credential: 'super-secret-pass',
    })
  })

  it('clears credential and passphrase state when closing the edit dialog', async () => {
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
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
              id: 52,
              name: 'edge-clear-secrets',
              host: '10.0.6.52',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: true,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:clear-fp',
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
    }) as unknown as typeof fetch

    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter initialEntries={['/servers/ssh']}>
          <BreadcrumbProvider>
            <SshServersPage />
          </BreadcrumbProvider>
        </MemoryRouter>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText('edge-clear-secrets')).toBeTruthy()
    })

    fireEvent.click(view.getByRole('button', { name: /Configure/i }))
    const credentialInput = (await waitFor(() =>
      view.getByLabelText('PEM / OpenSSH Private Key')
    )) as HTMLTextAreaElement
    const passphraseInput = view.getByLabelText(
      /Key passphrase/i
    ) as HTMLInputElement

    fireEvent.change(credentialInput, {
      target: { value: '-----BEGIN OPENSSH PRIVATE KEY-----\nsensitive' },
    })
    fireEvent.change(passphraseInput, {
      target: { value: 'sensitive-passphrase' },
    })
    expect(credentialInput.value).toContain('sensitive')
    expect(passphraseInput.value).toBe('sensitive-passphrase')

    // Close dialog via Cancel and reopen for the same server.
    fireEvent.click(view.getByRole('button', { name: /Cancel/i }))
    await waitFor(() => {
      expect(view.queryByLabelText('PEM / OpenSSH Private Key')).toBeNull()
    })

    fireEvent.click(view.getByRole('button', { name: /Configure/i }))
    const reopenedCredential = (await waitFor(() =>
      view.getByLabelText('PEM / OpenSSH Private Key')
    )) as HTMLTextAreaElement
    const reopenedPassphrase = view.getByLabelText(
      /Key passphrase/i
    ) as HTMLInputElement
    expect(reopenedCredential.value).toBe('')
    expect(reopenedPassphrase.value).toBe('')
  })
})
