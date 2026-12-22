// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { I18nProvider, LOCALE_STORAGE_KEY } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ServiceBranchesCard } from './ServiceBranchesCard'
import { ServiceReadonlySqlCard } from './ServiceReadonlySqlCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

async function flushQueries() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

describe('ServiceBranchesCard & ServiceReadonlySqlCard decoupling', () => {
  test('never fetches branches for MySQL while rendering standalone readonly SQL card', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/7/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 7,
          service_type: 'mysql',
          supported: false,
          child_branches: [],
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={7}
                serviceType="mysql"
                serviceStatus="running"
                supported={false}
              />
              <ServiceReadonlySqlCard
                serviceId={7}
                serviceType="mysql"
                serviceStatus="running"
                supported={true}
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      expect(view.container.textContent).not.toContain(
        'Database Branching (TTL)'
      )
      expect(view.container.textContent).toContain(
        'AI Read-Only SQL Sandbox & Schema Browser'
      )
      await flushQueries()
      expect(branchCalls).toBe(0)
    } finally {
      api.restore()
    }
  })

  test('never fetches branches for MySQL when supported is undefined', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/8/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 8,
          service_type: 'mysql',
          supported: false,
          child_branches: [],
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={8}
                serviceType="mysql"
                serviceStatus="running"
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await flushQueries()
      expect(branchCalls).toBe(0)
      expect(view.container.textContent).toBe('')
    } finally {
      api.restore()
    }
  })

  test('shows branches_reason for SQL engines without calling /branches', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/11/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 11,
          service_type: 'mysql',
          supported: false,
          child_branches: [],
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={11}
                serviceType="mysql"
                serviceStatus="running"
                supported={false}
                unsupportedReason="Branching is currently supported on PostgreSQL and MariaDB only."
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await flushQueries()
      expect(branchCalls).toBe(0)
      expect(view.container.textContent).toContain('Branching Unavailable')
      expect(view.container.textContent).toContain(
        'Branching is currently supported on PostgreSQL and MariaDB only.'
      )
    } finally {
      api.restore()
    }
  })

  test('hides branches card for non-SQL engines even when unsupportedReason is provided', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/14/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 14,
          service_type: 'redis',
          supported: false,
          child_branches: [],
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={14}
                serviceType="redis"
                serviceStatus="running"
                supported={false}
                unsupportedReason="Not supported for redis"
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await flushQueries()
      expect(branchCalls).toBe(0)
      expect(view.container.textContent).toBe('')
    } finally {
      api.restore()
    }
  })

  test('executes readonly query and loads schema overview in ServiceReadonlySqlCard', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let queryBody: unknown
    let schemaCalls = 0
    const api = mockApi({
      'POST /external-services/21/readonly-query': async (request) => {
        queryBody = await request.json()
        return jsonResponse({
          service_id: 21,
          service_type: 'mysql',
          database: 'appdb',
          columns: ['id', 'note'],
          rows: [['1', null]],
          row_count: 1,
          truncated: false,
          duration_ms: 4,
          enforcement: 'START TRANSACTION READ ONLY',
        })
      },
      'GET /external-services/21/schema-overview': () => {
        schemaCalls += 1
        return jsonResponse({
          service_id: 21,
          service_type: 'mysql',
          database: 'appdb',
          tables: [
            {
              schema: 'appdb',
              name: 'users',
              columns: [
                { name: 'id', data_type: 'bigint', nullable: false },
                { name: 'email', data_type: 'varchar', nullable: true },
              ],
            },
          ],
          truncated: false,
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceReadonlySqlCard
                serviceId={21}
                serviceType="mysql"
                serviceStatus="running"
                supported={true}
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      fireEvent.click(
        view.getByRole('button', { name: 'Load Schema Overview' })
      )
      fireEvent.click(
        view.getByRole('button', { name: 'Run Read-Only Query' })
      )

      await waitFor(() => {
        expect(schemaCalls).toBe(1)
        expect(view.container.textContent).toContain('appdb.users')
        expect(view.container.textContent).toContain('START TRANSACTION READ ONLY')
      })
      expect(queryBody).toEqual({ sql: 'SELECT 1 AS ok', limit_rows: 100 })
      expect(view.container.textContent).toContain('id:bigint')
      expect(view.container.textContent).toContain('1 rows · 4ms')
      expect(view.container.textContent).toContain('NULL')
    } finally {
      api.restore()
    }
  })

  test('renders branches card without readonly SQL sandbox for PostgreSQL', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    let branchCalls = 0
    const api = mockApi({
      'GET /external-services/12/branches': () => {
        branchCalls += 1
        return jsonResponse({
          service_id: 12,
          service_type: 'postgres',
          supported: true,
          child_branches: [],
        })
      },
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <ServiceBranchesCard
                serviceId={12}
                serviceType="postgres"
                serviceStatus="running"
                supported={true}
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(branchCalls).toBe(1)
      })
      expect(view.container.textContent).toContain('Database Branching (TTL)')
      expect(view.container.textContent).not.toContain(
        'AI Read-Only SQL Sandbox'
      )
    } finally {
      api.restore()
    }
  })

  test('shows reason and setup link on unavailable readonly SQL card without querying', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const view = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter>
          <I18nProvider>
            <ServiceReadonlySqlCard
              serviceId={9}
              serviceType="mysql"
              serviceStatus="running"
              supported={false}
              unsupportedReason="Read-only query endpoint currently supports control-plane local services only."
              setupPath="/settings/nodes"
            />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toContain('Read-Only SQL Unavailable')
    expect(view.container.textContent).toContain(
      'Read-only query endpoint currently supports control-plane local services only.'
    )
    const link = view.getByRole('link', { name: /Configure/ })
    expect(link.getAttribute('href')).toBe('/settings/nodes')
  })

  test('hides readonly SQL card for non-SQL engines without a setup path', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const view = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter>
          <I18nProvider>
            <ServiceReadonlySqlCard
              serviceId={15}
              serviceType="redis"
              serviceStatus="running"
              supported={false}
              unsupportedReason="Engine-enforced read-only SQL supports PostgreSQL, MariaDB, and MySQL (got 'redis')."
            />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toBe('')
  })
})
