// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import {
  checkExplorerSupportQueryKey,
  getEntityInfoQueryKey,
  getServiceQueryKey,
  listRootContainersQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ContainerResponse,
  EntityInfoResponse,
  ExplorerSupportResponse,
  ExternalServiceDetails,
} from '@/api/client/types.gen'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext-components'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  formatLocalizedNumber,
  formatLocalizedRelativeTime,
  translate,
  useI18n,
} from '@/i18n'
import { encodeTabs } from '@/lib/data-browser-tabs'
import type { SavedView } from '@/lib/data-browser-views'
import { ServiceDataBrowser } from '@/pages/ServiceDataBrowser'
import { downloadServiceObject } from '@/pages/service-object-download'
import { installBrowserWindow } from '@/test/dom'
import {
  DataBrowserCommandBar,
  type CommandTarget,
} from './DataBrowserCommandBar'
import { DataBrowserTabs, type BrowserTab } from './DataBrowserTabs'
import { SmartCell } from './SmartCell'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function createStaticQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  })
}

function LanguageControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button
        type="button"
        data-testid="switch-zh"
        onClick={() => setPreference('zh-CN')}
      >
        switch-zh
      </button>
      <button
        type="button"
        data-testid="switch-en"
        onClick={() => setPreference('en')}
      >
        switch-en
      </button>
    </div>
  )
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

describe('Phase 4C-3 Slice 4 Data Browser i18n live switching', () => {
  test('DataBrowserCommandBar switches en -> zh-CN -> en while keeping SQL input, table names, and Redis types raw', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const targets: CommandTarget[] = [
      {
        id: 'e:appdb/public/orders_2026',
        kind: 'entity',
        name: 'orders_2026',
        path: 'appdb/public',
        entity: 'orders_2026',
        label: 'table',
      },
      {
        id: 'c:uploads-bucket',
        kind: 'container',
        name: 'uploads-bucket',
        path: 'uploads-bucket',
        label: 'bucket',
      },
      {
        id: 'e:0/session:token:42',
        kind: 'entity',
        name: 'session:token:42',
        path: '0',
        entity: 'session:token:42',
        label: 'zset',
      },
    ]

    const views: SavedView[] = [
      {
        id: 'v_1',
        name: 'Paid Orders',
        path: 'appdb/public',
        entity: 'orders_2026',
        pinned: true,
        createdAtMs: 1_700_000_000_000,
        lastUsedMs: 1_700_000_000_000,
      },
    ]

    const view = render(
      <I18nProvider>
        <LanguageControls />
        <DataBrowserCommandBar
          open={true}
          onOpenChange={() => {}}
          targets={targets}
          views={views}
          onJump={() => {}}
          onOpenView={() => {}}
          onRunRawQuery={() => {}}
          currentEntity="orders_2026"
          supportsSql={true}
        />
      </I18nProvider>
    )

    const input = view.getByPlaceholderText(
      'Search tables, views, recents — or type a filter for orders_2026'
    ) as HTMLInputElement
    expect(document.body.textContent).toContain('Saved views')
    expect(document.body.textContent).toContain('3 targets · 1 view')
    expect(document.body.textContent).toContain('Paid Orders')

    // Type a raw SQL filter — must survive locale switches unchanged
    fireEvent.change(input, { target: { value: "WHERE status = 'paid'" } })
    expect(document.body.textContent).toContain('Run on current entity')
    expect(document.body.textContent).toContain("WHERE status = 'paid'")

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(input.value).toBe("WHERE status = 'paid'")
    expect(input.placeholder).toBe(
      '搜索表、视图、最近访问 — 或输入 orders_2026 的筛选条件'
    )
    expect(document.body.textContent).toContain('在当前实体上执行')
    expect(document.body.textContent).toContain('3 个目标 · 1 个视图')
    expect(document.body.textContent).toContain('打开')
    expect(document.body.textContent).toContain('关闭')
    expect(document.body.textContent).toContain("WHERE status = 'paid'")

    // Search for the Redis target and confirm protocol type `zset` stays raw
    fireEvent.change(input, { target: { value: 'session' } })
    expect(document.body.textContent).toContain('匹配结果')
    expect(document.body.textContent).toContain('session:token:42')
    expect(document.body.textContent).toContain('zset')

    // Search for the SQL table target and confirm generic kind badge localizes
    fireEvent.change(input, { target: { value: 'orders' } })
    expect(document.body.textContent).toContain('orders_2026')
    expect(document.body.textContent).toContain('表')

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    expect(input.value).toBe('orders')
    expect(document.body.textContent).toContain('Matches')
    expect(document.body.textContent).toContain('3 targets · 1 view')
    expect(document.body.textContent).toContain('orders_2026')
  })

  test('DataBrowserTabs switches en -> zh-CN -> en while keeping entity and container names raw', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const tabs: BrowserTab[] = [
      { id: 't1', path: 'appdb/public', entity: 'billing_events' },
      { id: 't2', path: 'uploads-bucket' },
      { id: 't3', path: '' },
    ]

    const view = render(
      <I18nProvider>
        <LanguageControls />
        <DataBrowserTabs
          tabs={tabs}
          activeTabId="t1"
          onActivate={() => {}}
          onClose={() => {}}
          onNewTab={() => {}}
        />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain('billing_events')
    expect(view.container.textContent).toContain('appdb/public')
    expect(view.container.textContent).toContain('uploads-bucket')
    expect(view.container.textContent).toContain('New')
    expect(view.getAllByRole('button', { name: 'Close tab' })).toHaveLength(3)
    expect(view.getByRole('button', { name: 'New tab' })).toBeTruthy()

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain('billing_events')
    expect(view.container.textContent).toContain('appdb/public')
    expect(view.container.textContent).toContain('uploads-bucket')
    expect(view.container.textContent).toContain('新建')
    expect(view.getAllByRole('button', { name: '关闭标签页' })).toHaveLength(3)
    expect(view.getByRole('button', { name: '新建标签页' })).toBeTruthy()

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    expect(view.container.textContent).toContain('New')
    expect(view.getByRole('button', { name: 'New tab' })).toBeTruthy()
  })

  test('SmartCell localizes UI chrome, numbers, and timestamps while preserving null, booleans, JSON keys, and ISO tooltips', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const timestampIso = '2026-10-12T12:04:45.000Z'
    const sampleUuid = '12345678-1234-1234-1234-1234567890ab'

    const view = render(
      <I18nProvider>
        <LanguageControls />
        <div data-testid="null-cell">
          <SmartCell value={null} />
        </div>
        <div data-testid="bool-cell">
          <SmartCell value={true} fieldType="boolean" />
          <SmartCell value={false} fieldType="boolean" />
        </div>
        <div data-testid="num-cell">
          <SmartCell value={1234567} fieldType="integer" />
        </div>
        <div data-testid="ts-cell">
          <SmartCell value={timestampIso} fieldType="timestamptz" />
        </div>
        <div data-testid="uuid-cell">
          <SmartCell
            value={sampleUuid}
            fieldType="uuid"
            fieldName="account_id"
            onForeignKeyClick={() => {}}
          />
        </div>
        <div data-testid="json-cell">
          <SmartCell
            value={{ status: 'active', ttl_secs: 3600 }}
            fieldType="jsonb"
            fieldName="payload"
          />
        </div>
      </I18nProvider>
    )

    expect(view.getByTestId('null-cell').textContent).toBe('null')
    expect(view.getByTestId('bool-cell').textContent).toContain('true')
    expect(view.getByTestId('bool-cell').textContent).toContain('false')
    expect(view.getByTestId('num-cell').textContent).toBe(
      formatLocalizedNumber('en', 1234567)
    )

    const expectedTsEn = formatLocalizedDate(
      'en',
      timestampIso,
      'dateTimeSeconds'
    )
    expect(expectedTsEn).toContain(':45')
    const tsWrapper = view
      .getByTestId('ts-cell')
      .querySelector(`[title*="${timestampIso}"]`)
    expect(tsWrapper?.getAttribute('title')).toContain(expectedTsEn)
    expect(view.getByTestId('ts-cell').textContent).toBe(
      formatLocalizedRelativeTime('en', timestampIso)
    )

    expect(
      view.getByTestId('uuid-cell').querySelector('[title="Jump to account"]')
    ).not.toBeNull()
    expect(view.getAllByRole('button', { name: 'Copy value' }).length).toBe(2)

    // Open JSON inspector sheet
    fireEvent.click(view.getByTestId('json-cell').querySelector('button')!)
    expect(document.body.textContent).toContain('payload')
    expect(document.body.textContent).toContain('Type: jsonb')
    expect(document.body.textContent).toContain('Copy')

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    // Data literals stay untouched
    expect(view.getByTestId('null-cell').textContent).toBe('null')
    expect(view.getByTestId('bool-cell').textContent).toContain('true')
    expect(view.getByTestId('bool-cell').textContent).toContain('false')
    expect(view.getByTestId('num-cell').textContent).toBe(
      formatLocalizedNumber('zh-CN', 1234567)
    )

    const expectedTsZh = formatLocalizedDate(
      'zh-CN',
      timestampIso,
      'dateTimeSeconds'
    )
    expect(expectedTsZh).toContain(':45')
    expect(tsWrapper?.getAttribute('title')).toContain(expectedTsZh)
    expect(tsWrapper?.getAttribute('title')).toContain(timestampIso)
    expect(view.getByTestId('ts-cell').textContent).toBe(
      formatLocalizedRelativeTime('zh-CN', timestampIso)
    )

    expect(
      view.getByTestId('uuid-cell').querySelector('[title="跳转到 account"]')
    ).not.toBeNull()
    expect(
      view.getAllByRole('button', { name: '复制值', hidden: true }).length
    ).toBe(2)
    expect(document.body.textContent).toContain('类型：jsonb')
    expect(document.body.textContent).toContain('复制')

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    expect(document.body.textContent).toContain('Type: jsonb')
    expect(
      view.getByTestId('uuid-cell').querySelector('[title="Jump to account"]')
    ).not.toBeNull()
  })

  test('ServiceDataBrowser preserves open tabs, URL-encoded tabs, sidebar filter, and S3 object metadata across en -> zh-CN -> en', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()
    const modifiedIso = '2026-10-12T12:04:45Z'

    const serviceDetails = {
      service: {
        id: 7,
        name: 'prod-s3-archive',
        service_type: 's3',
        status: 'running',
        version: 'latest',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      sensitive_parameters: [],
    } as unknown as ExternalServiceDetails

    const explorerSupport: ExplorerSupportResponse = {
      supported: true,
      service_type: 's3',
      capabilities: ['object-store'],
      hierarchy: [
        {
          level: 1,
          name: 'bucket',
          container_type: 'bucket',
          can_list_containers: false,
          can_list_entities: true,
        },
      ],
    }

    const rootContainers: ContainerResponse[] = [
      {
        name: 'analytics-bucket',
        container_type: 'bucket',
        can_contain_containers: false,
        can_contain_entities: true,
        entity_count_hint: 'large',
        metadata: {},
      },
      {
        name: 'logs-bucket',
        container_type: 'bucket',
        can_contain_containers: false,
        can_contain_entities: true,
        entity_count_hint: 'large',
        metadata: {},
      },
    ]

    const objectInfo: EntityInfoResponse = {
      container_path: ['analytics-bucket'],
      entity: 'daily_metrics_2026.parquet',
      entity_type: 'object',
      fields: [],
      size_bytes: 2_097_152,
      metadata: {
        content_type: 'application/parquet',
        last_modified: modifiedIso,
        etag: '"abc123def"',
        storage_class: 'STANDARD',
      },
    }

    queryClient.setQueryData(
      getServiceQueryKey({ path: { id: 7 } }),
      serviceDetails
    )
    queryClient.setQueryData(
      checkExplorerSupportQueryKey({ path: { service_id: 7 } }),
      explorerSupport
    )
    queryClient.setQueryData(
      listRootContainersQueryKey({ path: { service_id: 7 } }),
      rootContainers
    )
    queryClient.setQueryData(
      getEntityInfoQueryKey({
        path: {
          service_id: 7,
          path: 'analytics-bucket',
          entity: 'daily_metrics_2026.parquet',
        },
      }),
      objectInfo
    )

    const initialTabs: BrowserTab[] = [
      {
        id: 'tab_metrics',
        path: 'analytics-bucket',
        entity: 'daily_metrics_2026.parquet',
      },
      {
        id: 'tab_logs',
        path: 'logs-bucket',
        entity: 'access_2026.log',
      },
    ]
    const encodedTabs = encodeTabs(initialTabs)
    const initialUrl = `/storage/7/browse?path=analytics-bucket&entity=daily_metrics_2026.parquet&tabs=${encodeURIComponent(encodedTabs)}`

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialUrl]}>
          <BreadcrumbProvider>
            <I18nProvider>
              <LanguageControls />
              <LocationProbe />
              <Routes>
                <Route
                  path="/storage/:id/browse"
                  element={<ServiceDataBrowser />}
                />
              </Routes>
            </I18nProvider>
          </BreadcrumbProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    const expectedModEn = formatLocalizedDate(
      'en',
      modifiedIso,
      'dateTimeSeconds'
    )
    const expectedModZh = formatLocalizedDate(
      'zh-CN',
      modifiedIso,
      'dateTimeSeconds'
    )
    expect(expectedModEn).toContain(':45')
    expect(expectedModZh).toContain(':45')

    // Verify EN shell & S3 metadata
    expect(view.container.textContent).toContain(
      'Explore containers and browse data'
    )
    expect(view.container.textContent).toContain('Download')
    expect(view.container.textContent).toContain('Content type')
    expect(view.container.textContent).toContain('Last modified')
    expect(view.container.textContent).toContain('Storage class')
    expect(view.container.textContent).toContain('ETag')
    expect(view.container.textContent).toContain('application/parquet')
    expect(view.container.textContent).toContain('"abc123def"')
    expect(view.container.textContent).toContain('STANDARD')
    expect(view.container.textContent).toContain(expectedModEn)
    expect(view.container.textContent).toContain('daily_metrics_2026.parquet')
    expect(view.container.textContent).toContain('access_2026.log')

    // Enter a sidebar filter before switching language
    const sidebarFilter = view.getByLabelText(
      'Filter containers and entities'
    ) as HTMLInputElement
    fireEvent.change(sidebarFilter, { target: { value: 'analytics' } })
    expect(sidebarFilter.value).toBe('analytics')
    expect(view.container.textContent).toContain('analytics-bucket')

    const searchBeforeSwitch =
      view.getByTestId('location-search').textContent ?? ''
    expect(searchBeforeSwitch).toContain('tabs=')

    // Live switch en -> zh-CN
    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    // UI re-translates immediately
    expect(view.container.textContent).toContain('浏览容器并查看数据')
    expect(view.container.textContent).toContain('下载')
    expect(view.container.textContent).toContain('内容类型')
    expect(view.container.textContent).toContain('最后修改时间')
    expect(view.container.textContent).toContain('存储类别')
    expect(view.container.textContent).toContain(expectedModZh)

    // Protocol data, object/bucket names, tabs, filter text, and URL-encoded tabs stay intact
    expect(view.container.textContent).toContain('ETag')
    expect(view.container.textContent).toContain('application/parquet')
    expect(view.container.textContent).toContain('"abc123def"')
    expect(view.container.textContent).toContain('STANDARD')
    expect(view.container.textContent).toContain('daily_metrics_2026.parquet')
    expect(view.container.textContent).toContain('access_2026.log')
    expect(sidebarFilter.value).toBe('analytics')
    expect(view.getByTestId('location-search').textContent).toBe(
      searchBeforeSwitch
    )

    // Live switch zh-CN -> en
    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    expect(view.container.textContent).toContain(
      'Explore containers and browse data'
    )
    expect(view.container.textContent).toContain('Storage class')
    expect(view.container.textContent).toContain(expectedModEn)
    expect(sidebarFilter.value).toBe('analytics')
    expect(view.getByTestId('location-search').textContent).toBe(
      searchBeforeSwitch
    )

    // Let background tree expansion settle cleanly inside act
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60))
    })
  })

  test('ServiceDataBrowser localizes unsupported explorer state while preserving service_type and server reason', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()

    const serviceDetails = {
      service: {
        id: 9,
        name: 'custom-queue',
        service_type: 'nats',
        status: 'running',
        version: '2.10',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      sensitive_parameters: [],
    } as unknown as ExternalServiceDetails

    const explorerSupport: ExplorerSupportResponse = {
      supported: false,
      service_type: 'nats',
      capabilities: [],
      hierarchy: [],
      reason: 'NATS JetStream explorer is not enabled on this cluster',
    }

    queryClient.setQueryData(
      getServiceQueryKey({ path: { id: 9 } }),
      serviceDetails
    )
    queryClient.setQueryData(
      checkExplorerSupportQueryKey({ path: { service_id: 9 } }),
      explorerSupport
    )
    queryClient.setQueryData(
      listRootContainersQueryKey({ path: { service_id: 9 } }),
      []
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/storage/9/browse']}>
          <BreadcrumbProvider>
            <I18nProvider>
              <LanguageControls />
              <Routes>
                <Route
                  path="/storage/:id/browse"
                  element={<ServiceDataBrowser />}
                />
              </Routes>
            </I18nProvider>
          </BreadcrumbProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toContain('Data explorer not available')
    expect(view.container.textContent).toContain(
      'The data explorer is not supported for nats services.'
    )
    expect(view.container.textContent).toContain(
      'NATS JetStream explorer is not enabled on this cluster'
    )
    expect(view.container.textContent).toContain('Back to service')

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain('数据浏览器不可用')
    expect(view.container.textContent).toContain(
      '数据浏览器暂不支持 nats 服务。'
    )
    expect(view.container.textContent).toContain(
      'NATS JetStream explorer is not enabled on this cluster'
    )
    expect(view.container.textContent).toContain('返回服务')

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    expect(view.container.textContent).toContain('Data explorer not available')
    expect(view.container.textContent).toContain('Back to service')
  })

  test('downloadServiceObject localizes failure copy when t is provided while preserving server detail', async () => {
    const failures: Array<{ title: string; description: string }> = []
    const zhT = (
      key: Parameters<typeof translate>[1],
      values?: Record<string, string | number>
    ) => translate('zh-CN', key, values)

    const emptyOk = await downloadServiceObject({
      fetchObject: () => Promise.resolve(undefined),
      save: () => {},
      reportFailure: (title, description) =>
        failures.push({ title, description }),
      fileName: 'report.csv',
      t: zhT,
    })

    expect(emptyOk).toBe(false)
    expect(failures[0]).toEqual({
      title: '下载 report.csv 失败',
      description: '服务器对该对象返回了空响应。',
    })

    const serverErrOk = await downloadServiceObject({
      fetchObject: () =>
        Promise.reject({
          type: 'about:blank',
          title: 'Not Found',
          status: 404,
          detail: 'Object report.csv not found in bucket uploads',
        }),
      save: () => {},
      reportFailure: (title, description) =>
        failures.push({ title, description }),
      fileName: 'report.csv',
      t: zhT,
    })

    expect(serverErrOk).toBe(false)
    expect(failures[1]).toEqual({
      title: '下载 report.csv 失败',
      description: 'Object report.csv not found in bucket uploads',
    })
  })
})
