// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { PageHeader } from '@/components/layout/PageContainer'
import { installBrowserWindow } from '@/test/dom'
import { mockApi } from '@/test/fetch-mock'
import { ServerAreaChrome } from './ServerAreaChrome'

installBrowserWindow()
afterEach(cleanup)

function renderAt(path: string) {
  mockApi({})
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <ServerAreaChrome>
          <PageHeader title="The page" />
        </ServerAreaChrome>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

const titles = (nav: HTMLElement) =>
  [...nav.querySelectorAll('[data-tab]')].map((tab) => tab.textContent)

const current = (nav: HTMLElement) =>
  nav.querySelector('[aria-current]')?.textContent

describe('Projects stands alone without Alerts tucked under it', () => {
  test('Projects renders no tab strip and keeps its heading visible', () => {
    const view = renderAt('/projects')
    expect(view.container.querySelector('nav')).toBeNull()
    expect(view.getByRole('heading', { level: 1 }).className).not.toContain(
      'sr-only'
    )
  })
})

describe('each promoted top-level area renders its own sub-tabs', () => {
  test('Databases renders Databases and Backups tabs', () => {
    const view = renderAt('/backups')
    const nav = view.getByRole('navigation', { name: 'Databases pages' })
    expect(titles(nav)).toEqual(['Databases', 'Backups'])
    expect(current(nav)).toBe('Backups')
    expect(view.getAllByRole('navigation')).toHaveLength(1)
  })

  test('Domains renders Domains, Certificates, DNS providers, and Delivery tabs', () => {
    const view = renderAt('/certificates')
    const nav = view.getByRole('navigation', { name: 'Domains pages' })
    expect(titles(nav)).toEqual([
      'Domains',
      'Certificates',
      'DNS providers',
      'Delivery',
    ])
    expect(current(nav)).toBe('Certificates')
    expect(view.getAllByRole('navigation')).toHaveLength(1)
  })

  test('Alerts renders Alarms, Rules, Events, Channels, and Preferences tabs', () => {
    const view = renderAt('/monitoring/rules')
    const nav = view.getByRole('navigation', { name: 'Alerts pages' })
    expect(titles(nav)).toEqual([
      'Alarms',
      'Rules',
      'Events',
      'Channels',
      'Preferences',
    ])
    expect(current(nav)).toBe('Rules')
    expect(view.getAllByRole('navigation')).toHaveLength(1)
    cleanup()

    // Gathers a page that lives at an unrelated URL.
    const channels = renderAt('/settings/notifications')
    expect(
      current(channels.getByRole('navigation', { name: 'Alerts pages' }))
    ).toBe('Channels')
  })

  test('Server renders SSH Servers and This server tabs', () => {
    const view = renderAt('/monitoring/server')
    const nav = view.getByRole('navigation', { name: 'Server pages' })
    expect(titles(nav)).toEqual(['SSH Servers', 'This server'])
    expect(current(nav)).toBe('This server')
    expect(view.getAllByRole('navigation')).toHaveLength(1)
  })

  test('the selected tab names the page, so its title is not shown twice', () => {
    const view = renderAt('/storage')
    expect(view.getByRole('heading', { level: 1 }).className).toContain(
      'sr-only'
    )
    cleanup()
    const plain = renderAt('/account')
    expect(plain.getByRole('heading', { level: 1 }).className).not.toContain(
      'sr-only'
    )
  })

  test('a record or a form stands alone, without the strip', () => {
    for (const path of [
      '/projects/new',
      '/p/shop',
      '/monitoring/rules/new',
      '/storage/create',
      '/domains/12',
      '/email',
    ]) {
      const view = renderAt(path)
      expect(view.container.querySelector('nav')).toBeNull()
      cleanup()
    }
  })

  test('every tab leads with its icon, on a phone too', () => {
    const view = renderAt('/storage')
    const nav = view.getByRole('navigation', { name: 'Databases pages' })
    for (const tab of nav.querySelectorAll('[data-tab]')) {
      const icon = tab.firstElementChild
      expect(icon?.tagName.toLowerCase()).toBe('svg')
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
      expect(icon?.getAttribute('class')).not.toContain('hidden')
    }
  })
})

describe('an area of Settings with several pages', () => {
  test('has them as its tabs, with the page shown selected', () => {
    const proxy = renderAt('/proxy-logs')
    const proxyNav = proxy.getByRole('navigation', { name: 'Proxy pages' })
    expect(titles(proxyNav)).toEqual(['Traffic', 'Requests'])
    expect(current(proxyNav)).toBe('Requests')
    cleanup()

    const connect = renderAt('/settings/mcp-server')
    const connectNav = connect.getByRole('navigation', {
      name: 'Connect pages',
    })
    expect(titles(connectNav)).toEqual(['Agent', 'MCP server'])
    expect(current(connectNav)).toBe('MCP server')
  })
})
