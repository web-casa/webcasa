// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { cleanup, render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { SidebarProvider } from '@/components/ui/sidebar'
import { setProjectTourActive } from '@/lib/project-tour'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { CompactServiceViews, ServiceViewRows } from './ServiceViewRows'

installBrowserWindow()
afterEach(() => {
  cleanup()
  setProjectTourActive(false)
  window.localStorage.clear()
})

/** What the service holds: its custom domains. */
function mockUse(use: {
  domains?: { domain: string; status: string }[]
}) {
  return mockApi({
    'GET /projects/7/custom-domains': () =>
      jsonResponse({
        domains: (use.domains ?? []).map((domain, id) => ({ id, ...domain })),
      }),
  })
}

function renderRows(route: string, sourceType = 'git') {
  const navigated: string[] = []
  const view = render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[`/projects/synthetic-api/${route}`]}>
        <SidebarProvider>
          <ul aria-label="synthetic-api views">
            <ServiceViewRows
              service={{
                id: 7,
                slug: 'synthetic-api',
                source_type: sourceType,
              }}
              onNavigate={() => navigated.push('navigated')}
            />
          </ul>
        </SidebarProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return { view, navigated, list: view.getByRole('list') }
}

/** The view rows; a service's domains are listed after them. */
const titles = (list: HTMLElement) =>
  [...list.querySelectorAll('a[data-view]')].map((a) => a.textContent)

test("a service's views are the everyday rows under it, Settings last", () => {
  mockUse({})
  const { list } = renderRows('deployments')
  expect(titles(list)).toEqual([
    'Overview',
    'Deployments',
    'Logs',
    'Variables',
    'Settings',
  ])
  expect(list.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Deployments'
  )
})

test('a page of a view held by another marks the view holding it', () => {
  mockApi({})
  for (const [route, row] of [
    ['cron-jobs', 'Overview'],
    ['domains', 'Overview'],
    ['storage', 'Overview'],
    ['settings/security', 'Settings'],
    ['settings/integrations', 'Settings'],
  ]) {
    const { list } = renderRows(route)
    const current = list.querySelector('[aria-current]')
    expect(current?.textContent).toBe(row)
    expect(current?.getAttribute('aria-current')).toBe('true')
    cleanup()
  }
})

test('a page below a view keeps the view marked, as the place it is in', () => {
  mockApi({})
  const { list } = renderRows('deployments/42')
  const deployments = list.querySelector('[aria-current]')
  expect(deployments?.textContent).toBe('Deployments')
  expect(deployments?.getAttribute('aria-current')).toBe('true')
})

test('an external service shows its views and Add hosting', () => {
  mockApi({})
  const { list } = renderRows('hosting', 'external')
  expect(titles(list)).toEqual(['Overview', 'Settings', 'Add hosting'])
  expect(list.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Add hosting'
  )
})

test('every built-in view is a row with no hidden Add menu', () => {
  mockApi({})
  const { view, list } = renderRows('deployments')
  expect(titles(list)).toEqual([
    'Overview',
    'Deployments',
    'Logs',
    'Variables',
    'Settings',
  ])
  expect(view.queryByRole('button', { name: 'Add a view' })).toBeNull()
})

test('a service with custom domains has one Domains row, last, saying how many are in trouble', async () => {
  mockUse({
    domains: [
      { domain: 'shop.example.test', status: 'active' },
      { domain: 'www.shop.example.test', status: 'pending' },
      { domain: 'old.example.test', status: 'pending_dns' },
    ],
  })
  const { list } = renderRows('deployments')
  await waitFor(() => expect(titles(list)).toContain('Domains2 pending'))
  // One row, whatever the number of domains, after the views; no
  // hostname that would not fit.
  expect(titles(list)[titles(list).length - 1]).toBe('Domains2 pending')
  expect(list.textContent).not.toContain('example.test')
  expect(
    list.querySelector('a[data-view="domains"]')?.getAttribute('href')
  ).toBe('/projects/synthetic-api/domains')
})

test('the Domains row keeps the environment chosen in the bar', async () => {
  mockUse({ domains: [{ domain: 'shop.example.test', status: 'active' }] })
  const { list } = renderRows('deployments?env=staging')
  await waitFor(() =>
    expect(
      list.querySelector('a[data-view="domains"]')?.getAttribute('href')
    ).toBe('/projects/synthetic-api/domains?env=staging')
  )
})

test('the Domains row carries the mark on its page, not the Overview', async () => {
  mockUse({ domains: [{ domain: 'shop.example.test', status: 'active' }] })
  const { list } = renderRows('domains')
  const row = await waitFor(() => {
    const found = list.querySelector('a[data-view="domains"]')
    expect(found).toBeTruthy()
    return found
  })
  expect(row?.getAttribute('aria-current')).toBe('page')
  expect(
    [...list.querySelectorAll('[aria-current]')].map((a) => a.textContent)
  ).toEqual(['DomainsActive'])
})

test('a service with no custom domain has no Domains row, and its page marks the Overview', async () => {
  const api = mockUse({ domains: [] })
  const { list } = renderRows('domains')
  await waitFor(() =>
    expect(api.called('GET', '/projects/7/custom-domains')).toBe(true)
  )
  expect(titles(list)).not.toContain('Domains')
  expect(list.querySelector('[aria-current]')?.textContent).toBe('Overview')
})

test('the quick tour points at the views, so each carries its tour marker', () => {
  mockUse({})
  setProjectTourActive(true)
  const { list } = renderRows('project')
  expect(list.querySelector('[data-tour="deployments"]')?.textContent).toBe(
    'Deployments'
  )
  expect(list.querySelector('[data-tour="logs"]')?.textContent).toBe('Logs')
  expect(list.querySelector('[data-tour="general"]')?.textContent).toBe(
    'Settings'
  )
})

test('folded to icons, the sidebar still lists the views, named by label', async () => {
  const api = mockApi({
    'GET /projects/by-slug/synthetic-api': () =>
      jsonResponse({ id: 7, slug: 'synthetic-api', source_type: 'git' }),
  })
  const view = render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={['/projects/synthetic-api/runtime']}>
        <SidebarProvider>
          <CompactServiceViews slug="synthetic-api" />
        </SidebarProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
  const logs = await view.findByRole('link', { name: 'Logs' })
  expect(logs.getAttribute('href')).toBe('/projects/synthetic-api/runtime')
  expect(logs.getAttribute('aria-current')).toBe('page')
  expect(view.getByRole('link', { name: 'Settings' })).toBeTruthy()
  expect(api.calls.length).toBeGreaterThan(0)
})
