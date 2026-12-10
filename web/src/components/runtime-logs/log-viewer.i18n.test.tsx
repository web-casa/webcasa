// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import type { ProjectResponse } from '@/api/client'
import {
  createPageSubjectStore,
  PageSubjectStoreContext,
} from '@/components/agent-handoff/page-subject'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { formatSearchedBackTo } from '@/lib/log-search-paging'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import HistoryLogViewer from './history-log-viewer'
import { logPaneEmptyMessage } from './log-stream-status'
import LogViewer from './log-viewer'
import { StalledSearchState } from './stalled-search-state'

installBrowserWindow()

class FakeWebSocket {
  static opened: FakeWebSocket[] = []
  static throwOnConstruct: Error | null = null
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  onclose: ((event: { code: number; reason?: string }) => void) | null = null
  constructor(readonly url: string) {
    if (FakeWebSocket.throwOnConstruct) {
      throw FakeWebSocket.throwOnConstruct
    }
    FakeWebSocket.opened.push(this)
  }
  close() {}
}

function LocaleSwitcher() {
  const { locale, setPreference } = useI18n()
  return (
    <div>
      <span data-testid="active-locale">{locale}</span>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
    </div>
  )
}

const realWebSocket = globalThis.WebSocket
const project = {
  id: 7,
  slug: 'demo-app',
  name: 'Demo App',
} as unknown as ProjectResponse

beforeEach(() => {
  FakeWebSocket.opened = []
  FakeWebSocket.throwOnConstruct = null
  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket
})

afterEach(() => {
  cleanup()
  globalThis.WebSocket = realWebSocket
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  window.localStorage.removeItem('temps:runtime-logs:mode:demo-app')
  window.localStorage.removeItem('temps.runtime-log.columns')
  window.localStorage.removeItem('temps.history-log.columns')
  window.localStorage.removeItem('temps.history-log.context-lines')
  document.documentElement.lang = 'en'
})

function mockRuntimeApi(
  containers = [
    {
      container_id: 'ctr-alpha-123456',
      container_name: 'web-1',
      service_name: 'web',
      status: 'running',
    },
  ]
) {
  mockApi({
    'GET /projects/7/environments': () =>
      jsonResponse([
        { id: 3, name: 'production', slug: 'production', is_preview: false },
      ]),
    'GET /projects/7/environments/3/containers': () =>
      jsonResponse({ containers }),
    'GET /projects/7/deployments': () =>
      jsonResponse({ deployments: [], total: 0 }),
  })
}

describe('runtime log pure helper localization', () => {
  test('logPaneEmptyMessage defaults to English and localizes with t for zh-CN', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)
    const base = {
      mode: 'live',
      status: 'connected',
      totalLines: 0,
      noContainers: false,
      allContainers: false,
    } as const

    expect(logPaneEmptyMessage(base)).toBe(
      'Connected. Waiting for this container to write a log line.'
    )
    expect(logPaneEmptyMessage({ ...base, t: zhT })).toBe(
      '已连接，正在等待该容器输出日志。'
    )
    expect(logPaneEmptyMessage({ ...base, allContainers: true, t: zhT })).toBe(
      '已连接，正在等待这些容器输出日志。'
    )
    expect(logPaneEmptyMessage({ ...base, noContainers: true, t: zhT })).toBe(
      '当前环境中没有正在运行的容器。'
    )
    expect(logPaneEmptyMessage({ ...base, totalLines: 5, t: zhT })).toBe(
      '没有符合所选级别的日志行。'
    )
    expect(logPaneEmptyMessage({ ...base, mode: 'pause', t: zhT })).toBe(
      '已暂停。切换到「实时」以流式查看日志。'
    )
    expect(logPaneEmptyMessage({ ...base, mode: 'interval', t: zhT })).toBe(
      '当前时间窗口内暂无日志行。'
    )
    expect(
      logPaneEmptyMessage({ ...base, status: 'connecting', t: zhT })
    ).toBeNull()
  })

  test('formatSearchedBackTo formats in en and zh-CN and preserves invalid input', () => {
    const iso = '2026-11-30T11:15:00Z'
    const enFormatted = formatSearchedBackTo(iso, 'en')
    const zhFormatted = formatSearchedBackTo(iso, 'zh-CN')

    expect(enFormatted).not.toBe(iso)
    expect(zhFormatted).not.toBe(iso)
    expect(zhFormatted).not.toBe(enFormatted)
    expect(formatSearchedBackTo('not-a-timestamp', 'zh-CN')).toBe(
      'not-a-timestamp'
    )
  })
})

describe('LogViewer live i18n switching', () => {
  test('switches en -> zh-CN -> en without reconnecting WebSocket or losing buffered logs and filters', async () => {
    mockRuntimeApi()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const subjects = createPageSubjectStore()

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={queryClient}>
          <PageSubjectStoreContext.Provider value={subjects}>
            <MemoryRouter>
              <LocaleSwitcher />
              <LogViewer project={project} />
            </MemoryRouter>
          </PageSubjectStoreContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => expect(FakeWebSocket.opened).toHaveLength(1))
    expect(view.getByText('Connecting to log stream...')).toBeTruthy()

    const socket = FakeWebSocket.opened[0]
    act(() => {
      socket.onopen?.()
    })
    await view.findByText(/Connected\. Waiting for this container/)

    // Deliver a log line and wait for the rAF flush into React state.
    act(() => {
      socket.onmessage?.({
        data: '2026-06-10T12:34:56.789Z INFO startup complete',
      })
    })
    await view.findByText(/Live · 1 lines/)

    // Enter a search term, toggle a level filter, and expand Advanced options.
    const searchInput = view.getByPlaceholderText(
      'Search logs...'
    ) as HTMLInputElement
    fireEvent.change(searchInput, { target: { value: 'startup' } })
    fireEvent.click(view.getByRole('button', { name: 'INFO' }))
    fireEvent.click(view.getByRole('button', { name: /Advanced options/ }))

    expect(view.getByText('Date range')).toBeTruthy()
    expect(view.getByText('Tail lines')).toBeTruthy()
    expect(view.getByText('Show timestamps')).toBeTruthy()
    expect(view.getByRole('button', { name: 'TRACE' })).toBeTruthy()

    const openedBeforeSwitch = FakeWebSocket.opened.length

    // Switch en -> zh-CN
    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByTestId('active-locale').textContent).toBe('zh-CN')
    expect(FakeWebSocket.opened).toHaveLength(openedBeforeSwitch)

    // Buffered log count, search keyword, and active level token are preserved.
    expect(view.getByText(/实时 · 1 行/)).toBeTruthy()
    expect(
      (view.getByPlaceholderText('搜索日志…') as HTMLInputElement).value
    ).toBe('startup')
    expect(
      view.getByRole('button', { name: 'INFO' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(view.getByRole('button', { name: 'TRACE' })).toBeTruthy()
    expect(view.getByRole('button', { name: '清除' })).toBeTruthy()
    expect(view.getByText('日期范围')).toBeTruthy()
    expect(view.getByText('拉取行数')).toBeTruthy()
    expect(view.getByText('显示时间戳')).toBeTruthy()
    expect(view.getByText('高级选项')).toBeTruthy()

    // Switch zh-CN -> en
    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByTestId('active-locale').textContent).toBe('en')
    expect(FakeWebSocket.opened).toHaveLength(openedBeforeSwitch)
    expect(view.getByText(/Live · 1 lines/)).toBeTruthy()
    expect(
      (view.getByPlaceholderText('Search logs...') as HTMLInputElement).value
    ).toBe('startup')
    expect(view.getByText('Date range')).toBeTruthy()
    expect(view.getByText('Advanced options')).toBeTruthy()
  })

  test('re-translates disconnect, retry, ended, and permanent stream errors live on locale switch', async () => {
    mockRuntimeApi()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={queryClient}>
          <PageSubjectStoreContext.Provider value={createPageSubjectStore()}>
            <MemoryRouter>
              <LocaleSwitcher />
              <LogViewer project={project} />
            </MemoryRouter>
          </PageSubjectStoreContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => expect(FakeWebSocket.opened).toHaveLength(1))

    // Transient disconnect -> reconnecting banner
    act(() => {
      FakeWebSocket.opened[0].onclose?.({ code: 1006 })
    })
    await view.findByText(
      'Connection lost. Attempting to reconnect... (Attempt 1/3)'
    )

    fireEvent.click(view.getByText('switch-zh'))
    expect(
      view.getByText('连接已断开，正在尝试重新连接…（第 1/3 次尝试）')
    ).toBeTruthy()
    expect(FakeWebSocket.opened).toHaveLength(1)

    // Normal stream close -> ended banner
    act(() => {
      FakeWebSocket.opened[0].onclose?.({ code: 1000 })
    })
    await view.findByText('日志流已结束，暂无新日志到达。')
    expect(view.getByRole('button', { name: '重新连接' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    expect(
      view.getByText('The log stream ended. No more lines are coming.')
    ).toBeTruthy()
    expect(view.getByRole('button', { name: 'Reconnect' })).toBeTruthy()

    // Permanent WebSocket construction failure preserves raw error detail
    FakeWebSocket.throwOnConstruct = new Error('ECONNREFUSED')
    fireEvent.click(view.getByRole('button', { name: 'Reconnect' }))
    await view.findByText('Failed to establish connection: ECONNREFUSED')
    expect(view.getByRole('button', { name: 'Retry connection' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByText('无法建立连接：ECONNREFUSED')).toBeTruthy()
    expect(view.getByRole('button', { name: '重试连接' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    expect(
      view.getByText('Failed to establish connection: ECONNREFUSED')
    ).toBeTruthy()
  })
})

describe('HistoryLogViewer & StalledSearchState live i18n switching', () => {
  test('switches filters, range presets, results summary, and load errors across en -> zh-CN -> en', async () => {
    mockRuntimeApi()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={queryClient}>
          <PageSubjectStoreContext.Provider value={createPageSubjectStore()}>
            <MemoryRouter>
              <LocaleSwitcher />
              <HistoryLogViewer project={project} />
            </MemoryRouter>
          </PageSubjectStoreContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Wait for environments to resolve so the active log-history query key settles.
    await view.findByText('production')

    // Initial English controls, preset label, and level tokens
    expect(view.getByPlaceholderText('Search log messages...')).toBeTruthy()
    expect(view.getByText('Last 24 hours')).toBeTruthy()
    expect(view.getByText('Showing 0 matches')).toBeTruthy()
    expect(
      view.getByText('No logs found for the selected filters')
    ).toBeTruthy()
    expect(view.getByRole('button', { name: 'TRACE' })).toBeTruthy()

    // Switch to 7d preset -> disables fulltext search and updates preset label
    fireEvent.click(view.getByRole('button', { name: '7d' }))
    expect(view.getByText('Last 7 days')).toBeTruthy()
    expect(
      view.getByPlaceholderText('Search disabled for ranges over 24h')
    ).toBeTruthy()

    // Inject a query failure into TanStack Query cache so error alert renders
    const findActiveHistoryQuery = () =>
      queryClient
        .getQueryCache()
        .findAll({ queryKey: ['log-history'] })
        .find((q) => q.getObserversCount() > 0)

    const historyQuery = findActiveHistoryQuery()
    expect(historyQuery).toBeDefined()
    act(() => {
      historyQuery?.setState({
        status: 'error',
        error: new Error('Search backend timeout'),
        fetchStatus: 'idle',
      })
    })
    await view.findByText('Failed to load logs: Search backend timeout')

    // Switch en -> zh-CN
    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByText('最近 7 天')).toBeTruthy()
    expect(
      view.getByPlaceholderText('超过 24 小时范围时不支持全文搜索')
    ).toBeTruthy()
    expect(view.getByText('加载日志失败：Search backend timeout')).toBeTruthy()
    expect(view.getByText('显示 0 条匹配')).toBeTruthy()
    expect(view.getByText('未找到符合当前筛选条件的日志')).toBeTruthy()
    expect(view.getByRole('button', { name: 'TRACE' })).toBeTruthy()

    // Switch back to 1h preset and verify partial results summary in zh-CN & en
    fireEvent.click(view.getByRole('button', { name: '1h' }))
    expect(view.getByText('最近 1 小时')).toBeTruthy()
    expect(view.getByPlaceholderText('搜索日志内容…')).toBeTruthy()

    const latestQuery = findActiveHistoryQuery()
    expect(latestQuery).toBeDefined()
    act(() => {
      latestQuery?.setState({
        status: 'success',
        error: null,
        data: {
          lines: [
            {
              timestamp: '2026-11-30T11:16:00Z',
              level: 'ERROR',
              stream: 'stderr',
              service: 'api',
              message: 'upstream failed',
              fields: null,
              line_id: '100',
              deploy_id: 1,
              container_id: 'ctr-alpha-123456',
              node_id: null,
              node_name: null,
            },
          ],
          next_cursor: 'next-cursor-1',
          partial: true,
          scanned_back_to: '2026-11-30T11:15:00Z',
          available_sources: [],
        },
        fetchStatus: 'idle',
      })
    })
    await view.findByText(/显示 1 条匹配/)
    expect(view.getByText(/还有更多/)).toBeTruthy()
    expect(view.getByText(/目前已回溯至/)).toBeTruthy()
    expect(view.getByRole('button', { name: '加载更早日志' })).toBeTruthy()

    // Switch zh-CN -> en
    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByText('Last 1 hour')).toBeTruthy()
    expect(view.getByPlaceholderText('Search log messages...')).toBeTruthy()
    expect(view.getByText(/Showing 1 match/)).toBeTruthy()
    expect(view.getByText(/more available/)).toBeTruthy()
    expect(view.getByText(/searched back to/)).toBeTruthy()
    expect(view.getByRole('button', { name: 'Load older' })).toBeTruthy()
  })

  test('StalledSearchState updates copy and preserves server detail across en -> zh-CN -> en', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <StalledSearchState
          searchedBackTo="2026-11-30T11:15:00Z"
          loading={false}
          error="Cursor expired on server"
          onKeepSearching={() => {}}
        />
      </I18nProvider>
    )

    expect(view.getByText('No matches yet')).toBeTruthy()
    expect(view.getByText(/Searched back to/)).toBeTruthy()
    expect(view.getByText('Cursor expired on server')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Retry' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByText('暂未找到匹配日志')).toBeTruthy()
    expect(view.getByText(/在达到检索时限前已回溯至/)).toBeTruthy()
    expect(view.getByText('Cursor expired on server')).toBeTruthy()
    expect(view.getByRole('button', { name: '重试' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByText('No matches yet')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
})
