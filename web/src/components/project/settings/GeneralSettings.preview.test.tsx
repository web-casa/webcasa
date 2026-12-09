// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import type { ProjectResponse, UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { GeneralSettings } from './GeneralSettings'

installBrowserWindow()
afterEach(() => {
  cleanup()
  restoreAllMockApis()
})

const project = {
  id: 7,
  name: 'Sample App',
  slug: 'sample-app',
  main_branch: 'main',
  source_type: 'git',
  cross_project_trace_sharing: true,
  error_source_context_enabled: false,
  serves_own_temps_api: false,
} as unknown as ProjectResponse

function mountGeneralSettings(routes: Parameters<typeof mockApi>[0]) {
  mockApi(routes)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={{
          user: { id: 1, role: 'admin' } as unknown as UserResponse,
          isLoading: false,
          error: null,
          logout: async () => {},
          refetch: () => {},
        }}
      >
        <MemoryRouter>
          <GeneralSettings project={project} refetch={() => undefined} />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

describe('GeneralSettings deletion preview', () => {
  it('shows redacted counts and blocks confirm button when CDN delivery bindings exist', async () => {
    const view = mountGeneralSettings({
      'GET /projects/7/deletion-preview': () =>
        jsonResponse({
          project_id: 7,
          project_name: 'Sample App',
          project_slug: 'sample-app',
          environment_count: 2,
          active_container_count: 3,
          custom_domain_count: 1,
          linked_service_count: 1,
          linked_service_names: [],
          linked_services_redacted: true,
          linked_services_truncated: false,
          target_ssh_server_count: 1,
          target_ssh_server_names: ['edge-ssh-01'],
          target_ssh_servers_redacted: false,
          delivery_binding_count: 1,
          delivery_binding_hostnames: ['app.example.test'],
          delivery_bindings_truncated: false,
          can_delete: false,
          blocking_reasons: [
            'Project still has 1 active CDN delivery binding(s); remove them before deleting.',
          ],
        }),
    })

    fireEvent.click(view.getByRole('button', { name: 'Delete service' }))

    await waitFor(() => {
      expect(view.getByText('Deletion is currently blocked')).toBeTruthy()
      expect(view.getByText(/app\.example\.test/)).toBeTruthy()
      expect(view.getByText(/edge-ssh-01/)).toBeTruthy()
      expect(
        view.getByText(/names hidden because your role lacks read permission/i)
      ).toBeTruthy()
    })

    // Typing the exact service name still keeps Delete disabled while blocked.
    const confirmInput = document.getElementById(
      'confirm-delete-name'
    ) as HTMLInputElement
    expect(confirmInput).toBeTruthy()
    fireEvent.change(confirmInput, {
      target: { value: 'Sample App' },
    })
    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    const confirmButton = deleteButtons[
      deleteButtons.length - 1
    ] as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
  })

  it('shows an explicit error fallback without displaying zero counts and keeps Delete disabled when preview fails', async () => {
    const view = mountGeneralSettings({
      'GET /projects/7/deletion-preview': () =>
        jsonResponse({ detail: 'Database busy' }, 500),
    })

    fireEvent.click(view.getByRole('button', { name: 'Delete service' }))

    await waitFor(() => {
      expect(
        view.getByText(
          /Deletion impact preview is temporarily unavailable/i
        )
      ).toBeTruthy()
    })
    expect(view.queryByText('Will be permanently deleted')).toBeNull()

    const confirmInput = document.getElementById(
      'confirm-delete-name'
    ) as HTMLInputElement
    fireEvent.change(confirmInput, { target: { value: 'Sample App' } })
    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    const confirmButton = deleteButtons[
      deleteButtons.length - 1
    ] as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
  })

  it('enables Delete only after preview succeeds for the current project with can_delete=true', async () => {
    const view = mountGeneralSettings({
      'GET /projects/7/deletion-preview': () =>
        jsonResponse({
          project_id: 7,
          project_name: 'Sample App',
          project_slug: 'sample-app',
          environment_count: 1,
          active_container_count: 0,
          custom_domain_count: 0,
          linked_service_count: 0,
          linked_service_names: [],
          linked_services_redacted: false,
          linked_services_truncated: false,
          target_ssh_server_count: 0,
          target_ssh_server_names: [],
          target_ssh_servers_redacted: false,
          delivery_binding_count: 0,
          delivery_binding_hostnames: [],
          delivery_bindings_truncated: false,
          can_delete: true,
          blocking_reasons: [],
        }),
    })

    fireEvent.click(view.getByRole('button', { name: 'Delete service' }))

    await waitFor(() => {
      expect(view.getByText('Will be permanently deleted')).toBeTruthy()
    })

    const confirmInput = document.getElementById(
      'confirm-delete-name'
    ) as HTMLInputElement
    fireEvent.change(confirmInput, { target: { value: 'Sample App' } })
    const deleteButtons = view.getAllByRole('button', { name: /^Delete$/i })
    const confirmButton = deleteButtons[
      deleteButtons.length - 1
    ] as HTMLButtonElement
    expect(confirmButton.disabled).toBe(false)
  })
})
