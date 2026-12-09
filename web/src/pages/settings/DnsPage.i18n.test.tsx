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
import { MemoryRouter, useLocation } from 'react-router'
import type { UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import {
  BreadcrumbProvider,
  useBreadcrumbs,
} from '@/contexts/BreadcrumbContext'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import {
  dnsKeys,
  type ClusterDnsResolversResponse,
} from '@/lib/dns-observability'
import { installBrowserWindow } from '@/test/dom'
import { mockApi } from '@/test/fetch-mock'
import { DnsPage } from './DnsPage'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const resolvers: ClusterDnsResolversResponse = {
  cluster_dns_enabled: true,
  zone_record_count: 5,
  report_interval_secs: 30,
  resolvers: [
    {
      node_id: 0,
      node_name: 'control-plane',
      node_status: 'active',
      is_control_plane: true,
      health: 'healthy',
      running: true,
      tasks_alive: true,
      build_version: '0.9.0',
      listen_address: '172.18.0.1:53',
      record_count: 5,
      last_sync_age_secs: 2,
      consecutive_sync_failures: 0,
      dropped_log_entries: 0,
      reported_at: '2026-11-08T10:00:00Z',
    },
  ],
  open_alerts: [],
}

function createClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, retryOnMount: false, staleTime: Infinity },
    },
  })
  client.setQueryData(dnsKeys.resolvers, resolvers)
  return client
}

function LocaleControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
    </div>
  )
}

function BreadcrumbProbe() {
  const { breadcrumbs } = useBreadcrumbs()
  return (
    <output data-testid="breadcrumbs">
      {breadcrumbs.map((b) => b.label).join(' / ')}
    </output>
  )
}

function SearchProbe() {
  const { search } = useLocation()
  return <output data-testid="search">{search}</output>
}

function Harness({
  client,
  url = '/settings/dns',
}: {
  client: QueryClient
  url?: string
}) {
  const user = { id: 1, role: 'admin' } as unknown as UserResponse
  return (
    <I18nProvider>
      <QueryClientProvider client={client}>
        <AuthContext.Provider
          value={{
            user,
            isLoading: false,
            error: null,
            logout: async () => {},
            refetch: () => {},
          }}
        >
          <MemoryRouter initialEntries={[url]}>
            <BreadcrumbProvider>
              <LocaleControls />
              <DnsPage />
              <BreadcrumbProbe />
              <SearchProbe />
            </BreadcrumbProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('DnsPage live i18n switching', () => {
  test('updates header, tabs, breadcrumbs and document.title across en -> zh-CN -> en', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({})
    const client = createClient()

    const view = render(<Harness client={client} />)

    await waitFor(() => {
      expect(document.title).toBe('DNS - Web.Casa')
      expect(view.getByTestId('breadcrumbs').textContent).toBe('Settings / DNS')
      expect(view.getByRole('heading', { level: 1 }).textContent).toBe('DNS')
      expect(view.getByRole('tab', { name: /Overview/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /Records/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /Queries/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /Test resolution/ })).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(document.title).toBe('DNS 配置 - Web.Casa')
      expect(view.getByTestId('breadcrumbs').textContent).toBe(
        '设置 / DNS 配置'
      )
      expect(view.getByRole('heading', { level: 1 }).textContent).toBe(
        'DNS 配置'
      )
      expect(view.getByRole('tab', { name: /总览/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /解析记录/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /查询日志/ })).toBeTruthy()
      expect(view.getByRole('tab', { name: /解析测试/ })).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(document.title).toBe('DNS - Web.Casa')
      expect(view.getByTestId('breadcrumbs').textContent).toBe('Settings / DNS')
      expect(view.getByRole('heading', { level: 1 }).textContent).toBe('DNS')
      expect(view.getByRole('tab', { name: /Overview/ })).toBeTruthy()
    })

    api.restore()
    client.clear()
  })

  test('DnsTestResolution re-translates validation errors across en -> zh-CN -> en while preserving input and URL params', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({})
    const client = createClient()
    const initialUrl = '/settings/dns?tab=test&type=AAAA&from=0'

    const view = render(<Harness client={client} url={initialUrl} />)

    const nameInput = view.getByLabelText('Name') as HTMLInputElement
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'bad name!' } })
      fireEvent.click(view.getByRole('button', { name: 'Resolve' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Use letters, digits, hyphens, underscores and dots'
      )
    })
    expect(nameInput.value).toBe('bad name!')
    expect(view.getByTestId('search').textContent).toBe(
      '?tab=test&type=AAAA&from=0'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '仅支持字母、数字、连字符、下划线和点号'
      )
    })
    expect((view.getByLabelText('名称') as HTMLInputElement).value).toBe(
      'bad name!'
    )
    expect(view.getByTestId('search').textContent).toBe(
      '?tab=test&type=AAAA&from=0'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Use letters, digits, hyphens, underscores and dots'
      )
    })
    expect((view.getByLabelText('Name') as HTMLInputElement).value).toBe(
      'bad name!'
    )
    expect(view.getByTestId('search').textContent).toBe(
      '?tab=test&type=AAAA&from=0'
    )

    api.restore()
    client.clear()
  })
})
