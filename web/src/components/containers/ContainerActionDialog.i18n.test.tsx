// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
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
import { I18nProvider, LOCALE_STORAGE_KEY, translate, useI18n } from '@/i18n'
import { formatLogStreamError } from '@/hooks/logStreamConnection'
import { useLogStream } from '@/hooks/useLogStream'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import {
  ContainerActionDialog,
  containerActionErrorMessage,
} from './ContainerActionDialog'
import { ContainerList } from './ContainerList'
import { useContainerMetricsStream } from './useContainerMetricsStream'

installBrowserWindow()

const originalWebSocket = globalThis.WebSocket
const originalEventSource = globalThis.EventSource

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
  globalThis.WebSocket = originalWebSocket
  globalThis.EventSource = originalEventSource
})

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

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

describe('ContainerActionDialog & ContainerList live i18n switching', () => {
  test('updates ContainerActionDialog labels live across en -> zh-CN -> en', () => {
    const view = render(
      <QueryClientProvider client={makeQueryClient()}>
        <I18nProvider initialPreference="en">
          <LocaleControls />
          <ContainerActionDialog
            projectId="7"
            environmentId="3"
            action="restart"
            containerId="c-alpha-1234"
            onClose={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const dialog = () => document.body.querySelector('[role="alertdialog"]')
    expect(dialog()?.textContent).toContain('Restart Container?')
    expect(dialog()?.textContent).toContain('This will restart the container.')
    expect(dialog()?.textContent).toContain('Cancel')
    expect(dialog()?.textContent).toContain('Confirm')

    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(dialog()?.textContent).toContain('确认重启容器？')
    expect(dialog()?.textContent).toContain('这将重启该容器')
    expect(dialog()?.textContent).toContain('取消')
    expect(dialog()?.textContent).toContain('确认')
    expect(dialog()?.textContent).not.toContain('Restart Container?')

    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(dialog()?.textContent).toContain('Restart Container?')
    expect(dialog()?.textContent).toContain('Confirm')

    const zhT: Parameters<typeof containerActionErrorMessage>[2] = (
      key,
      values
    ) => translate('zh-CN', key, values)
    expect(
      containerActionErrorMessage(
        'stop',
        {
          title: 'Invalid Deployment State',
          status: 400,
          detail: 'microVM workload cannot be stopped directly',
        },
        zhT
      )
    ).toBe('停止容器失败：microVM workload cannot be stopped directly')
    expect(containerActionErrorMessage('start', undefined, zhT)).toBe(
      '启动容器失败：未知错误'
    )
  })

  test('updates ContainerList labels live across en -> zh-CN -> en without mutating identifiers', async () => {
    const project = { id: 11, slug: 'edge-app' } as ProjectResponse
    const containersPath = '/projects/11/environments/4/containers'
    const containerPath = `${containersPath}/c-99`

    mockApi({
      [`GET ${containersPath}`]: () =>
        jsonResponse({
          containers: [
            {
              container_id: 'c-99',
              container_name: 'edge-app-web-1',
              service_name: 'web-worker',
              image_name: 'ghcr.io/example/edge-app:2.0',
              runtime: 'firecracker',
              status: 'running',
              container_port: null,
              health_state: 'healthy',
              created_at: '2026-01-01T00:00:00Z',
            },
          ],
        }),
      [`GET ${containerPath}/metrics`]: () =>
        jsonResponse({
          container_id: 'c-99',
          container_name: 'edge-app-web-1',
          cpu_percent: 50,
          cpu_limit_cores: 2,
          memory_bytes: 128 * 1024 * 1024,
          memory_limit_bytes: 512 * 1024 * 1024,
          memory_percent: 25,
          network_rx_bytes: 0,
          network_tx_bytes: 0,
        }),
      [`GET ${containerPath}/metrics/history`]: () =>
        jsonResponse([{ time: '2026-01-01T00:00:00Z', value: 12 }]),
    })

    const view = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter>
          <I18nProvider initialPreference="en">
            <LocaleControls />
            <ContainerList project={project} environmentId="4" />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Running')
      expect(view.container.textContent).toContain('Firecracker microVM')
      expect(view.container.textContent).toContain('0.50 / 2 cores')
      expect(view.container.textContent).toContain('Mem 128 MB')
    })

    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(view.container.textContent).toContain('运行中')
    expect(view.container.textContent).toContain('Firecracker 微虚拟机')
    expect(view.container.textContent).toContain('后台任务')
    expect(view.container.textContent).toContain('健康')
    expect(view.container.textContent).toContain('0.50 / 2 核')
    expect(view.container.textContent).toContain('内存 128 MB')
    // Container service name and image name must remain untouched.
    expect(view.container.textContent).toContain('web-worker')
    expect(view.container.textContent).toContain('ghcr.io/example/edge-app:2.0')

    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })

    expect(view.container.textContent).toContain('Running')
    expect(view.container.textContent).toContain('Firecracker microVM')
    expect(view.container.textContent).toContain('0.50 / 2 cores')
  })
})

describe('stream error helpers live i18n without reconnect or state loss', () => {
  test('useLogStream re-renders disconnect errors in new locale without reconnecting or clearing logs', async () => {
    const sockets: FakeWebSocket[] = []

    class FakeWebSocket {
      url: string
      onopen: ((ev: Event) => void) | null = null
      onmessage: ((ev: MessageEvent) => void) | null = null
      onerror: ((ev: Event) => void) | null = null
      onclose: ((ev: CloseEvent) => void) | null = null

      constructor(url: string | URL) {
        this.url = String(url)
        sockets.push(this)
      }

      close() {}
    }

    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket

    function LogProbe() {
      const { logs, connectionStatus, errorMessage, retry } = useLogStream({
        wsUrl:
          'ws://localhost/api/projects/1/environments/2/containers/c1/logs',
      })
      return (
        <div>
          <span data-testid="status">{connectionStatus}</span>
          <span data-testid="error">{errorMessage}</span>
          <span data-testid="count">{logs.length}</span>
          <span data-testid="first-line">{logs[0]?.message ?? ''}</span>
          <button type="button" onClick={retry}>
            retry-stream
          </button>
        </div>
      )
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <LogProbe />
      </I18nProvider>
    )

    expect(sockets).toHaveLength(1)
    const ws = sockets[0]!

    act(() => {
      ws.onopen?.(new Event('open'))
      ws.onmessage?.({
        data: '2026-01-01T00:00:00Z INFO server listening on :8080',
      } as MessageEvent)
    })

    await waitFor(() => {
      expect(view.getByTestId('count').textContent).toBe('1')
      expect(view.getByTestId('first-line').textContent).toBe(
        'INFO server listening on :8080'
      )
    })

    act(() => {
      ws.onclose?.({ code: 1011, reason: '' } as CloseEvent)
    })

    expect(view.getByTestId('status').textContent).toBe('error')
    expect(view.getByTestId('error').textContent).toBe(
      'Log stream closed unexpectedly (1011)'
    )
    expect(sockets).toHaveLength(1)

    // Switching locale must update the error string live without reconnecting
    // or wiping buffered log lines.
    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(sockets).toHaveLength(1)
    expect(view.getByTestId('count').textContent).toBe('1')
    expect(view.getByTestId('first-line').textContent).toBe(
      'INFO server listening on :8080'
    )
    expect(view.getByTestId('error').textContent).toBe('日志流意外断开（1011）')

    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(sockets).toHaveLength(1)
    expect(view.getByTestId('error').textContent).toBe(
      'Log stream closed unexpectedly (1011)'
    )

    // Clicking retry opens a fresh socket.
    act(() => {
      fireEvent.click(view.getByText('retry-stream'))
    })
    expect(sockets).toHaveLength(2)

    // Explicit server close reasons are preserved verbatim in both locales.
    const zhT: Parameters<typeof formatLogStreamError>[1] = (key, values) =>
      translate('zh-CN', key, values)
    expect(
      formatLogStreamError(
        {
          code: 'closed_unexpectedly',
          closeCode: 1011,
          reason: 'worker node unreachable',
        },
        zhT
      )
    ).toBe('worker node unreachable')
  })

  test('useContainerMetricsStream re-renders errors across locales without rebuilding EventSource', () => {
    const sources: FakeEventSource[] = []

    class FakeEventSource {
      url: string
      onopen: (() => void) | null = null
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: (() => void) | null = null

      constructor(url: string) {
        this.url = url
        sources.push(this)
      }

      close() {}
    }

    globalThis.EventSource = FakeEventSource as unknown as typeof EventSource

    function MetricsProbe() {
      const { error } = useContainerMetricsStream('7', '3', 'c-1', true)
      return <span data-testid="metrics-error">{error ?? ''}</span>
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <MetricsProbe />
      </I18nProvider>
    )

    expect(sources).toHaveLength(1)

    act(() => {
      sources[0]!.onerror?.()
    })
    expect(view.getByTestId('metrics-error').textContent).toBe(
      'Failed to connect to metrics stream'
    )

    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(sources).toHaveLength(1)
    expect(view.getByTestId('metrics-error').textContent).toBe('无法连接指标流')

    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(sources).toHaveLength(1)
    expect(view.getByTestId('metrics-error').textContent).toBe(
      'Failed to connect to metrics stream'
    )
  })
})
