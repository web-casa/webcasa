// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { TemplateResponse } from '@/api/client/types.gen'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { TemplateConfigurator } from './TemplateConfigurator'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

const VALID_DIGEST =
  'ghcr.io/example/demo-app@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

const SIMPLE_IMAGE_TEMPLATE: TemplateResponse = {
  slug: 'image-demo',
  name: 'Demo Service',
  version: '1.0.0',
  description: 'Prebuilt container image template.',
  preset: 'docker',
  kind: 'app',
  is_featured: false,
  tags: ['self-hosted'],
  features: ['One-click'],
  databases: [],
  services: [],
  env_vars: [],
  shared_env_vars: [],
  git: { url: 'https://github.com/example-org/image-demo', ref: 'main' },
  image: VALID_DIGEST,
  image_url: null,
  screenshot_url: null,
  command: ['serve'],
  exposed_port: 8080,
  health_check_path: '/health',
  resources: {
    cpu_request: 500_000,
    cpu_limit: 1_000_000,
    memory_request: 512,
    memory_limit: 1024,
  },
  routes: [],
  service_definitions: [],
  managed_service_bindings: {},
}

const SOURCE_BUILD_TEMPLATE: TemplateResponse = {
  ...SIMPLE_IMAGE_TEMPLATE,
  slug: 'source-demo',
  name: 'Source Demo',
  description: 'Source-build template requiring a builder.',
  preset: 'nextjs',
  image: null,
  command: null,
  exposed_port: null,
  health_check_path: null,
}

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

const adminAuth = {
  user: { id: 1, email: 'admin@example.com', name: 'Admin', role: 'admin' },
  isAuthenticated: true,
  isLoading: false,
  login: async () => ({}),
  logout: async () => {},
  refreshUser: async () => {},
} as unknown as React.ComponentProps<typeof AuthContext.Provider>['value']

describe('TemplateConfigurator deploy target guard', () => {
  test('blocks submit before API call and renders both SSH and Worker links in pure control-plane mode', async () => {
    let createCalls = 0
    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /deployments/managed-environment-variables': () => jsonResponse([]),
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({
          configured: false,
          reason: null,
          setup_path: null,
          default_provider: 'none',
        }),
      'GET /git-connections': () =>
        jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
      'GET /git-providers': () => jsonResponse([]),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: true,
          ssh_servers_count: 0,
          can_manage_ssh_servers: true,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
      'GET /ssh-servers': () => jsonResponse({ items: [], total: 0 }),
      'POST /projects/from-template': () => {
        createCalls += 1
        return jsonResponse({ project_id: 1, project_slug: 'demo', project_name: 'Demo' })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={adminAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={SIMPLE_IMAGE_TEMPLATE} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('No deployment target selected')).toBeTruthy()
      })
      expect(
        view.getByRole('link', { name: 'Add SSH server' }).getAttribute('href')
      ).toBe('/servers/ssh')
      expect(
        view.getByRole('link', { name: 'Add worker node' }).getAttribute('href')
      ).toBe('/settings/nodes')

      const submitBtn = view.getByRole('button', {
        name: 'Create service from template',
      }) as HTMLButtonElement
      expect(submitBtn.disabled).toBe(true)

      await act(async () => {
        fireEvent.submit(view.container.querySelector('form')!)
      })
      expect(createCalls).toBe(0)
    } finally {
      api.restore()
    }
  })

  test('enables submit and sends target_ssh_server_id when an SSH server is selected', async () => {
    const captured: {
      body: { target_ssh_server_id?: number | null } | null
    } = { body: null }
    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /deployments/managed-environment-variables': () => jsonResponse([]),
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({
          configured: false,
          reason: null,
          setup_path: null,
          default_provider: 'none',
        }),
      'GET /git-connections': () =>
        jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
      'GET /git-providers': () => jsonResponse([]),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: true,
          ssh_servers_count: 1,
          can_manage_ssh_servers: true,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
      'GET /ssh-servers': () =>
        jsonResponse({
          items: [
            {
              id: 42,
              name: 'edge-eu-1',
              host: '10.0.0.42',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:verified',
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
      'POST /projects/from-template': async (request) => {
        captured.body = (await request.json()) as {
          target_ssh_server_id?: number | null
        }
        return jsonResponse({
          project_id: 1,
          project_slug: 'demo-service',
          project_name: 'Demo Service',
          deployment_queued: true,
        })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={adminAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={SIMPLE_IMAGE_TEMPLATE} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('No deployment target selected')).toBeTruthy()
      })

      const sshOptionBtn = await view.findByRole('button', {
        name: /Remote SSH server/,
      })
      await waitFor(() => {
        expect((sshOptionBtn as HTMLButtonElement).disabled).toBe(false)
      })
      fireEvent.click(sshOptionBtn)

      await waitFor(() => {
        expect(view.queryByText('No deployment target selected')).toBeNull()
      })

      const submitBtn = view.getByRole('button', {
        name: 'Create service from template',
      }) as HTMLButtonElement
      expect(submitBtn.disabled).toBe(false)

      await act(async () => {
        fireEvent.submit(view.container.querySelector('form')!)
      })

      await waitFor(() => {
        expect(captured.body).not.toBeNull()
      })
      expect(captured.body?.target_ssh_server_id).toBe(42)
    } finally {
      api.restore()
    }
  })

  test('keeps source-build template blocked on pure control plane even when an SSH server is selected', async () => {
    let createCalls = 0
    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /deployments/managed-environment-variables': () => jsonResponse([]),
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({
          configured: false,
          reason: null,
          setup_path: null,
          default_provider: 'none',
        }),
      'GET /git-connections': () =>
        jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
      'GET /git-providers': () => jsonResponse([]),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: true,
          ssh_servers_count: 1,
          can_manage_ssh_servers: true,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
      'GET /ssh-servers': () =>
        jsonResponse({
          items: [
            {
              id: 42,
              name: 'edge-eu-1',
              host: '10.0.0.42',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:verified',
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
      'POST /projects/from-template': () => {
        createCalls += 1
        return jsonResponse({ project_id: 1, project_slug: 'source-demo', project_name: 'Source Demo' })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={adminAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={SOURCE_BUILD_TEMPLATE} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('Build worker node required')).toBeTruthy()
      })
      expect(
        view.getByRole('link', { name: 'Add worker node' }).getAttribute('href')
      ).toBe('/settings/nodes')
      expect(
        view.getByText(/prebuilt container-image templates can deploy directly over SSH/i)
      ).toBeTruthy()

      const sshOptionBtn = await view.findByRole('button', {
        name: /Remote SSH server/,
      })
      await waitFor(() => {
        expect((sshOptionBtn as HTMLButtonElement).disabled).toBe(false)
      })
      fireEvent.click(sshOptionBtn)

      await waitFor(() => {
        expect(view.getByText('Build worker node required')).toBeTruthy()
      })

      const submitBtn = view.getByRole('button', {
        name: 'Create service from template',
      }) as HTMLButtonElement
      expect(submitBtn.disabled).toBe(true)

      await act(async () => {
        fireEvent.submit(view.container.querySelector('form')!)
      })
      expect(createCalls).toBe(0)
    } finally {
      api.restore()
    }
  })

  test('disables SSH selection and shows unsupportedReason for docker-compose / static templates', async () => {
    const composeTemplate: TemplateResponse = {
      ...SIMPLE_IMAGE_TEMPLATE,
      slug: 'compose-demo',
      name: 'Compose Demo',
      preset: 'docker-compose',
    }
    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /deployments/managed-environment-variables': () => jsonResponse([]),
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({
          configured: false,
          reason: null,
          setup_path: null,
          default_provider: 'none',
        }),
      'GET /git-connections': () =>
        jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
      'GET /git-providers': () => jsonResponse([]),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: true,
          ssh_servers_count: 1,
          can_manage_ssh_servers: true,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
      'GET /ssh-servers': () =>
        jsonResponse({
          items: [
            {
              id: 42,
              name: 'edge-eu-1',
              host: '10.0.0.42',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:verified',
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
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={adminAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={composeTemplate} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      const sshOptionBtn = await view.findByRole('button', {
        name: /Remote SSH server/,
      })
      expect((sshOptionBtn as HTMLButtonElement).disabled).toBe(true)
      expect(
        view.getByText(/Static sites and Docker Compose projects/i)
      ).toBeTruthy()
      await waitFor(() => {
        expect(
          (
            view.getByRole('button', {
              name: 'Create service from template',
            }) as HTMLButtonElement
          ).disabled
        ).toBe(true)
      })
    } finally {
      api.restore()
    }
  })

  test('hides admin /servers/ssh and /settings/nodes links and shows ask-admin copy when lacking permissions', async () => {
    const memberAuth = {
      user: { id: 2, email: 'member@example.com', name: 'Member', role: 'user' },
      isAuthenticated: true,
      isLoading: false,
      login: async () => ({}),
      logout: async () => {},
      refreshUser: async () => {},
    } as unknown as React.ComponentProps<typeof AuthContext.Provider>['value']

    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /deployments/managed-environment-variables': () => jsonResponse([]),
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({
          configured: false,
          reason: null,
          setup_path: null,
          default_provider: 'none',
        }),
      'GET /git-connections': () =>
        jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
      'GET /git-providers': () => jsonResponse([]),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: false,
          ssh_servers_count: 0,
          can_manage_ssh_servers: false,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={memberAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={SIMPLE_IMAGE_TEMPLATE} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('No deployment target selected')).toBeTruthy()
      })
      expect(
        view.getByText(
          'Ask an administrator to add a worker node or SSH server.'
        )
      ).toBeTruthy()
      expect(view.queryByRole('link', { name: 'Add SSH server' })).toBeNull()
      expect(view.queryByRole('link', { name: 'Add worker node' })).toBeNull()
    } finally {
      api.restore()
    }
  })

  test('blocks multi-service template submit when SSH-unsupported preset or creating new managed DB without worker node', async () => {
    let instantiateCalls = 0
    const multiTemplate: TemplateResponse = {
      ...SIMPLE_IMAGE_TEMPLATE,
      slug: 'multi-compose-db',
      name: 'Multi Stack',
      databases: ['postgres'],
      service_definitions: [
        {
          name: 'web',
          preset: 'docker-compose',
          image: VALID_DIGEST,
          exposed_port: 8080,
          health_check_path: '/health',
          databases: ['postgres'],
          database_bindings: {},
          env_vars: [],
          resources: null,
        },
        {
          name: 'api',
          preset: 'docker',
          image: VALID_DIGEST,
          exposed_port: 8081,
          health_check_path: '/health',
          databases: [],
          database_bindings: {},
          env_vars: [],
          resources: null,
        },
      ],
    }

    const api = mockApi({
      'GET /external-services': () => jsonResponse([]),
      'GET /project-groups': () => jsonResponse({ groups: [], total: 0 }),
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: false,
          ssh_servers_count: 1,
          can_manage_ssh_servers: false,
          reason: 'No worker node connected',
          setup_path: '/settings/nodes',
        }),
      'GET /ssh-servers': () =>
        jsonResponse({
          items: [
            {
              id: 42,
              name: 'edge-eu-1',
              host: '10.0.0.42',
              port: 22,
              username: 'ops',
              auth_type: 'private_key',
              has_credential: true,
              has_passphrase: false,
              host_key_algorithm: 'ssh-ed25519',
              host_key_fingerprint: 'SHA256:verified',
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
      'POST /templates/multi-compose-db/instantiate': () => {
        instantiateCalls += 1
        return jsonResponse({ id: 1, status: 'pending', services: [] })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider value={adminAuth}>
            <QueryClientProvider client={makeClient()}>
              <MemoryRouter>
                <TemplateConfigurator template={multiTemplate} />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(
          view.getByText('Worker node required for new managed databases')
        ).toBeTruthy()
      })
      const sshOptionBtn = await view.findByRole('button', {
        name: /Remote SSH server/,
      })
      expect((sshOptionBtn as HTMLButtonElement).disabled).toBe(true)
      expect(view.queryByRole('link', { name: 'Add worker node' })).toBeNull()
      expect(view.queryByRole('link', { name: 'Add SSH server' })).toBeNull()
      expect(
        view.getByText(
          'Ask an administrator to add a worker node or SSH server.'
        )
      ).toBeTruthy()

      const submitBtn = view.getByRole('button', {
        name: /Create 2 services/i,
      }) as HTMLButtonElement
      expect(submitBtn.disabled).toBe(true)

      await act(async () => {
        fireEvent.submit(view.container.querySelector('form')!)
      })
      expect(instantiateCalls).toBe(0)
    } finally {
      api.restore()
    }
  })
})
