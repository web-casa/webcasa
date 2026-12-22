// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { Toaster, toast } from 'sonner'
import { I18nProvider, LOCALE_STORAGE_KEY } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ServiceBranchesCard } from './ServiceBranchesCard'
import { ServiceWodenbaseEndpointsCard } from './ServiceWodenbaseEndpointsCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
  toast.dismiss()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

describe('ServiceWodenbaseEndpointsCard', () => {
  test('renders nothing for non-wodenbase services', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const view = render(
      <I18nProvider>
        <ServiceWodenbaseEndpointsCard
          serviceId={1}
          serviceName="orders"
          serviceType="mysql"
          currentParameters={{ enable_rest: true, enable_mcp: true }}
        />
      </I18nProvider>
    )
    expect(view.container.textContent).toBe('')
  })

  test('shows onboarding state when both REST and MCP are disabled and never fetches keys', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let editClicked = false
    const api = mockApi({})
    try {
      const view = render(
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={42}
            serviceName="vectors"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: false,
              enable_mcp: false,
              rest_port: '18739',
            }}
            onOpenEdit={() => {
              editClicked = true
            }}
          />
        </I18nProvider>
      )

      expect(view.container.textContent).toContain(
        'REST SQL and MCP are turned off'
      )
      expect(view.container.textContent).toContain('/api/v1/sql')
      expect(view.container.textContent).toContain('/mcp')

      fireEvent.click(
        view.getByRole('button', { name: 'Edit service settings' })
      )
      expect(editClicked).toBe(true)
      expect(api.calls.length).toBe(0)
      expect(
        api.calls.some((c) => c.path.includes('rest_encrypt_key'))
      ).toBe(false)
    } finally {
      api.restore()
    }
  })

  test('when only MCP is enabled, hides REST key reveal, notes wc_ro isolation, and reveals mcp_api_key', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN')
    const api = mockApi({
      'GET /external-services/43/parameters/mcp_api_key': () =>
        jsonResponse({ value: 'wb_mcp_readonly_secret_123' }),
    })
    try {
      const view = render(
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={43}
            serviceName="kb"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: false,
              enable_mcp: true,
              rest_port: 19739,
            }}
          />
        </I18nProvider>
      )

      expect(view.container.textContent).toContain('wc_ro')
      expect(view.container.textContent).toContain(
        '绝不混注到关联应用容器环境变量中'
      )
      expect(view.container.textContent).toContain(
        'https://127.0.0.1:19739/mcp'
      )
      expect(view.container.textContent).toContain(
        'Accept: application/json, text/event-stream'
      )
      expect(view.queryByRole('button', { name: '显示 Key' })).toBeNull()
      expect(api.calls.length).toBe(0)

      fireEvent.click(view.getByRole('button', { name: '显示只读 MCP Key' }))
      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'wb_mcp_readonly_secret_123'
        )
      })

      expect(
        api.called('GET', '/external-services/43/parameters/mcp_api_key')
      ).toBe(true)
      expect(
        api.called('GET', '/external-services/43/parameters/rest_api_key')
      ).toBe(false)
      expect(
        api.calls.some((c) => c.path.includes('rest_encrypt_key'))
      ).toBe(false)
    } finally {
      api.restore()
    }
  })

  test('when only REST is enabled, shows host and internal URLs and reveals rest_api_key without touching rest_encrypt_key', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/44/parameters/rest_api_key': () =>
        jsonResponse({ value: 'wb_rest_rw_secret_456' }),
    })
    try {
      const view = render(
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={44}
            serviceName="analytics"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: true,
              enable_mcp: false,
              rest_port: '28739',
            }}
          />
        </I18nProvider>
      )

      expect(view.container.textContent).toContain(
        'https://127.0.0.1:28739/api/v1/sql'
      )
      expect(view.container.textContent).toContain(
        'https://wodenbase-analytics:8739/api/v1/sql'
      )
      expect(view.container.textContent).toContain('WODENBASE_REST_URL')
      expect(view.container.textContent).toContain('WODENBASE_REST_API_KEY')
      expect(
        view.queryByRole('button', { name: 'Show Read-Only MCP Key' })
      ).toBeNull()
      expect(api.calls.length).toBe(0)

      fireEvent.click(view.getByRole('button', { name: 'Show Key' }))
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_rest_rw_secret_456')
      })

      expect(
        api.called('GET', '/external-services/44/parameters/rest_api_key')
      ).toBe(true)
      expect(
        api.called('GET', '/external-services/44/parameters/mcp_api_key')
      ).toBe(false)
      expect(
        api.calls.some((c) => c.path.includes('rest_encrypt_key'))
      ).toBe(false)
    } finally {
      api.restore()
    }
  })

  test('shows branches_reason for wodenbase without calling /branches', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/45/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 45,
          service_type: 'wodenbase',
          supported: false,
          child_branches: [],
        })
      },
    })
    try {
      const view = render(
        <QueryClientProvider
          client={
            new QueryClient({
              defaultOptions: { queries: { retry: false } },
            })
          }
        >
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={45}
                serviceType="wodenbase"
                serviceStatus="running"
                supported={false}
                unsupportedReason="Database branching is not yet supported for WodenBase (supported: PostgreSQL and MariaDB)."
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      expect(view.container.textContent).toContain(
        'Database branching is not yet supported for WodenBase'
      )
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(branchCalls).toBe(0)
    } finally {
      api.restore()
    }
  })

  test('uses container_name for internal REST URL when provided', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const view = render(
      <I18nProvider>
        <ServiceWodenbaseEndpointsCard
          serviceId={46}
          serviceName="analytics"
          serviceType="wodenbase"
          currentParameters={{
            enable_rest: true,
            enable_mcp: false,
            rest_port: '28739',
            container_name: 'temps-wb-custom-46',
          }}
        />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain(
      'https://temps-wb-custom-46:8739/api/v1/sql'
    )
    expect(view.container.textContent).not.toContain(
      'https://wodenbase-analytics:8739/api/v1/sql'
    )
  })

  test('when REST and MCP are both enabled, each reveals only its own key and never requests rest_encrypt_key', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/47/parameters/rest_api_key': () =>
        jsonResponse({ value: 'wb_rest_both_secret' }),
      'GET /external-services/47/parameters/mcp_api_key': () =>
        jsonResponse({ value: 'wb_mcp_both_secret' }),
    })
    try {
      const view = render(
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={47}
            serviceName="shared"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: true,
              enable_mcp: true,
              rest_port: '29739',
            }}
          />
        </I18nProvider>
      )

      expect(view.container.textContent).toContain('REST SQL API')
      expect(view.container.textContent).toContain('Read-Only MCP')
      expect(api.calls.length).toBe(0)

      fireEvent.click(view.getByRole('button', { name: 'Show Key' }))
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_rest_both_secret')
      })
      expect(
        api.calls.filter((c) => c.path.endsWith('/rest_api_key')).length
      ).toBe(1)
      expect(
        api.calls.filter((c) => c.path.endsWith('/mcp_api_key')).length
      ).toBe(0)
      expect(
        api.calls.some((c) => c.path.includes('rest_encrypt_key'))
      ).toBe(false)

      fireEvent.click(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      )
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_mcp_both_secret')
      })
      expect(
        api.calls.filter((c) => c.path.endsWith('/rest_api_key')).length
      ).toBe(1)
      expect(
        api.calls.filter((c) => c.path.endsWith('/mcp_api_key')).length
      ).toBe(1)
      expect(
        api.calls.some((c) => c.path.includes('rest_encrypt_key'))
      ).toBe(false)
    } finally {
      api.restore()
    }
  })

  test('shows error toast and does not leak raw error details when reveal fails', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/48/parameters/rest_api_key': () =>
        jsonResponse(
          {
            title: 'Internal Server Error',
            status: 500,
            detail: 'SENSITIVE_BACKEND_TRACE_XYZ',
          },
          500
        ),
      'GET /external-services/48/parameters/mcp_api_key': () =>
        jsonResponse(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'INTERNAL_AUDIT_ERROR_ABC',
          },
          403
        ),
    })
    try {
      const view = render(
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={48}
            serviceName="failing"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: true,
              enable_mcp: true,
              rest_port: '29740',
            }}
          />
          <Toaster />
        </I18nProvider>
      )

      fireEvent.click(view.getByRole('button', { name: 'Show Key' }))
      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Failed to reveal REST API key. Check permissions and audit status.'
        )
      })
      expect(view.container.textContent).not.toContain(
        'SENSITIVE_BACKEND_TRACE_XYZ'
      )

      fireEvent.click(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      )
      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Failed to reveal read-only MCP API key. Check permissions and audit status.'
        )
      })
      expect(view.container.textContent).not.toContain(
        'INTERNAL_AUDIT_ERROR_ABC'
      )
      expect(
        view.getByRole('button', { name: 'Show Key' })
      ).toBeTruthy()
      expect(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      ).toBeTruthy()
    } finally {
      api.restore()
    }
  })

  test('clears revealed keys when enable_rest or enable_mcp toggles off and back on', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let restCallCount = 0
    let mcpCallCount = 0
    const api = mockApi({
      'GET /external-services/49/parameters/rest_api_key': () => {
        restCallCount += 1
        return jsonResponse({ value: `wb_rest_secret_${restCallCount}` })
      },
      'GET /external-services/49/parameters/mcp_api_key': () => {
        mcpCallCount += 1
        return jsonResponse({ value: `wb_mcp_secret_${mcpCallCount}` })
      },
    })
    try {
      const renderCard = (enableRest: boolean, enableMcp: boolean) => (
        <I18nProvider>
          <ServiceWodenbaseEndpointsCard
            serviceId={49}
            serviceName="rotated"
            serviceType="wodenbase"
            currentParameters={{
              enable_rest: enableRest,
              enable_mcp: enableMcp,
              rest_port: '29741',
            }}
          />
        </I18nProvider>
      )

      const view = render(renderCard(true, true))

      fireEvent.click(view.getByRole('button', { name: 'Show Key' }))
      fireEvent.click(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      )
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_rest_secret_1')
        expect(view.container.textContent).toContain('wb_mcp_secret_1')
      })

      // Toggle REST off — REST key clears while MCP key stays revealed
      view.rerender(renderCard(false, true))
      expect(view.container.textContent).not.toContain('wb_rest_secret_1')
      expect(view.container.textContent).toContain('wb_mcp_secret_1')

      // Toggle REST back on — old plaintext stays cleared and requires a new reveal
      view.rerender(renderCard(true, true))
      expect(view.container.textContent).not.toContain('wb_rest_secret_1')
      expect(view.getByRole('button', { name: 'Show Key' })).toBeTruthy()
      expect(view.container.textContent).toContain('wb_mcp_secret_1')

      fireEvent.click(view.getByRole('button', { name: 'Show Key' }))
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_rest_secret_2')
      })
      expect(restCallCount).toBe(2)

      // Toggle MCP off and back on — old MCP plaintext clears and requires a new reveal
      view.rerender(renderCard(true, false))
      expect(view.container.textContent).not.toContain('wb_mcp_secret_1')
      expect(view.container.textContent).toContain('wb_rest_secret_2')

      view.rerender(renderCard(true, true))
      expect(view.container.textContent).not.toContain('wb_mcp_secret_1')
      expect(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      ).toBeTruthy()

      fireEvent.click(
        view.getByRole('button', { name: 'Show Read-Only MCP Key' })
      )
      await waitFor(() => {
        expect(view.container.textContent).toContain('wb_mcp_secret_2')
      })
      expect(mcpCallCount).toBe(2)
    } finally {
      api.restore()
    }
  })
})
