// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter } from 'react-router'
import {
  BreadcrumbProvider,
  useBreadcrumbs,
  type BreadcrumbItem,
} from '@/contexts/BreadcrumbContext'
import { SidebarProvider } from '@/components/ui/sidebar'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { Header } from './Header'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

function SeedBreadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const { setBreadcrumbs } = useBreadcrumbs()
  useEffect(() => {
    setBreadcrumbs(items)
  }, [items, setBreadcrumbs])
  return null
}

function renderHeader(items: BreadcrumbItem[], initialEntry = '/groups/backups') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialPreference="zh-CN">
        <MemoryRouter initialEntries={[initialEntry]}>
          <SidebarProvider>
            <BreadcrumbProvider>
              <SeedBreadcrumbs items={items} />
              <Header />
            </BreadcrumbProvider>
          </SidebarProvider>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>
  )
}

describe('Header breadcrumbs i18n isolation', () => {
  test('translates static navigation crumbs while keeping resource names literal', async () => {
    const view = renderHeader([
      { label: 'Projects', href: '/projects' },
      { label: 'Backups' },
    ])

    await waitFor(() => {
      expect(view.getByText('项目')).toBeTruthy()
      expect(view.getByText('Backups')).toBeTruthy()
    })
    expect(view.queryByText('备份')).toBeNull()
  })

  test('renders Object.prototype-named resource crumbs safely without throwing', async () => {
    const view = renderHeader([
      { label: 'Projects', href: '/projects' },
      { label: 'constructor' },
    ])

    await waitFor(() => {
      expect(view.getByText('constructor')).toBeTruthy()
    })
  })

  test('does not emit dead "#" links for intermediate crumbs without href', async () => {
    const view = renderHeader([
      { label: 'Settings', href: '/settings/overview' },
      { label: 'Edge rules' },
      { label: 'rule-1' },
    ])

    await waitFor(() => {
      expect(view.getByText('设置')).toBeTruthy()
      expect(view.getByText('Edge rules')).toBeTruthy()
    })
    expect(view.container.querySelector('a[href="#"]')).toBeNull()
  })
})
