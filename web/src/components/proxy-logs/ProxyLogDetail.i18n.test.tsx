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
import { format } from 'date-fns'
import { MemoryRouter, Route, Routes } from 'react-router'
import type {
  NodeInfoResponse,
  NodeMetricsReportingStatus,
  ProxyLogResponse,
} from '@/api/client'
import { NodeMetricsAccessDenied } from '@/components/monitoring/NodeMetricsAccessDenied'
import {
  NodeReportingNotice,
  NodeScopeSelect,
} from '@/components/monitoring/NodeScopeSelect'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  CONTROL_PLANE_NODE_ID,
  metricNodeOptions,
  reportingNotice,
  scopeSubject,
} from '@/lib/node-scope'
import { formatProxyTimeLabel } from '@/lib/proxy-metrics-window'
import IpGeolocationDetail from '@/pages/IpGeolocationDetail'
import ProxyMetrics from '@/pages/ProxyMetrics'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { ProxyLogDetail } from './ProxyLogDetail'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function LocaleSwitcher() {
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

const SAMPLE_TIMESTAMP = '2026-08-13T15:05:30.000Z'

const SAMPLE_LOG: ProxyLogResponse = {
  id: 101,
  request_id: 'req-example-42',
  timestamp: SAMPLE_TIMESTAMP,
  project_id: 7,
  environment_id: 3,
  deployment_id: 12,
  container_id: 'ctr-abcdef123456',
  host: 'app.example.test',
  path: '/api/v1/health',
  query_string: 'verbose=true',
  method: 'GET',
  status_code: 200,
  response_time_ms: 42,
  request_size_bytes: 512,
  response_size_bytes: 2048,
  routing_status: 'routed',
  request_source: 'proxy',
  upstream_host: '10.0.0.15:8080',
  cache_status: 'HIT',
  is_system_request: true,
  client_ip: '203.0.113.42',
  ip_geolocation_id: 99,
  device_type: 'mobile',
  operating_system: 'Linux',
  browser: 'Firefox',
  browser_version: '130.0',
  is_bot: true,
  bot_name: null,
  user_agent: 'ExampleClient/1.0',
  referrer: 'https://console.example.test/overview',
  request_headers: {
    'X-Request-Id': 'req-example-42',
    Authorization: '[REDACTED]',
  },
  response_headers: null,
  error_message: 'upstream timeout after 5s',
  shield_reasons: [],
}

describe('ProxyLogDetail i18n', () => {
  test('preserves date-fns PPpp fidelity in en and switches cleanly across en -> zh-CN -> en', async () => {
    mockApi({
      'GET /proxy-logs/request/req-example-42': () => jsonResponse(SAMPLE_LOG),
    })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const expectedEnTimestamp = format(new Date(SAMPLE_TIMESTAMP), 'PPpp')
    const expectedZhTimestamp = formatLocalizedDate(
      'zh-CN',
      SAMPLE_TIMESTAMP,
      'dateTimeSeconds'
    )
    expect(expectedZhTimestamp).toContain(':30')

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleSwitcher />
            <ProxyLogDetail logId="req-example-42" />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await view.findByText('Request overview')
    expect(view.container.textContent).toContain(expectedEnTimestamp)
    expect(view.container.textContent).toContain('Routed')
    expect(view.container.textContent).toContain('Mobile')
    expect(view.container.textContent).toContain('Detected as Bot')
    expect(view.container.textContent).toContain(
      'Not captured for this request.'
    )
    expect(view.container.textContent).toContain('Error details')

    // Protocol & data boundaries stay untouched
    expect(view.container.textContent).toContain('GET')
    expect(view.container.textContent).toContain('200')
    expect(view.container.textContent).toContain('req-example-42')
    expect(view.container.textContent).toContain('203.0.113.42')
    expect(view.container.textContent).toContain('X-Request-Id')
    expect(view.container.textContent).toContain('[REDACTED]')
    expect(view.container.textContent).toContain('HIT')

    // Switch live to zh-CN
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('请求概览')
    })
    expect(view.container.textContent).toContain(expectedZhTimestamp)
    expect(view.container.textContent).not.toContain(expectedEnTimestamp)
    expect(view.container.textContent).toContain('已路由')
    expect(view.container.textContent).toContain('移动设备')
    expect(view.container.textContent).toContain('已识别为机器人')
    expect(view.container.textContent).toContain('该请求未采集此项。')
    expect(view.container.textContent).toContain('错误详情')
    expect(view.container.textContent).toContain('GET')
    expect(view.container.textContent).toContain('200')
    expect(view.container.textContent).toContain('X-Request-Id')
    expect(view.container.textContent).toContain('[REDACTED]')

    // Switch back to en — exact PPpp timestamp restored
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Request overview')
    })
    expect(view.container.textContent).toContain(expectedEnTimestamp)
    expect(view.container.textContent).toContain('Routed')
    expect(view.container.textContent).toContain('Mobile')

    client.clear()
  })
})

describe('NodeScopeSelect, NodeReportingNotice, NodeMetricsAccessDenied, and IpGeolocationDetail i18n', () => {
  test('localizes node scope controls, reporting notices, access denied card, and IP geo page across en -> zh-CN -> en', async () => {
    const options = [
      { id: CONTROL_PLANE_NODE_ID, name: 'Control plane' },
      { id: 2, name: 'worker-eu-1' },
      { id: 3, name: 'worker-us-2' },
    ]
    const statuses: NodeMetricsReportingStatus[] = [
      {
        node_id: 2,
        state: 'agent_too_old',
        detail: null,
        last_attempt_at: SAMPLE_TIMESTAMP,
      },
      {
        node_id: 3,
        state: 'unreachable',
        detail: null,
        last_attempt_at: SAMPLE_TIMESTAMP,
      },
    ]

    const view = render(
      <I18nProvider initialPreference="en">
        <BreadcrumbProvider>
          <MemoryRouter initialEntries={['/ip/203.0.113.42']}>
            <LocaleSwitcher />
            <NodeScopeSelect
              options={options}
              scope={{ kind: 'node', id: CONTROL_PLANE_NODE_ID }}
              onChange={() => {}}
            />
            <NodeReportingNotice
              scope={{ kind: 'all', ids: [0, 2, 3] }}
              options={options}
              statuses={statuses}
            />
            <NodeMetricsAccessDenied />
            <Routes>
              <Route path="/ip/:ip" element={<IpGeolocationDetail />} />
            </Routes>
          </MemoryRouter>
        </BreadcrumbProvider>
      </I18nProvider>
    )

    expect(view.getByRole('combobox', { name: 'Node' })).toBeTruthy()
    expect(view.container.textContent).toContain('Control plane')
    expect(view.container.textContent).toContain('2 of 3 nodes not included')
    expect(view.container.textContent).toContain('worker-eu-1')
    expect(view.container.textContent).toContain('worker-us-2')
    expect(view.container.textContent).toContain('settings:read')
    expect(view.container.textContent).toContain('IP geolocation unavailable')
    expect(view.container.textContent).toContain('203.0.113.42')

    // Switch live to zh-CN
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.getByRole('combobox', { name: '节点' })).toBeTruthy()
    })
    expect(view.container.textContent).toContain('控制平面')
    expect(view.container.textContent).toContain('有 2 / 3 个节点未纳入统计')
    expect(view.container.textContent).toContain('worker-eu-1')
    expect(view.container.textContent).toContain('worker-us-2')
    expect(view.container.textContent).toContain('节点指标：无访问权限')
    expect(view.container.textContent).toContain('settings:read')
    expect(view.container.textContent).toContain('IP 地理位置查询不可用')
    expect(view.container.textContent).toContain('203.0.113.42')

    // Switch back to en
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.getByRole('combobox', { name: 'Node' })).toBeTruthy()
    })
    expect(view.container.textContent).toContain('2 of 3 nodes not included')
    expect(view.container.textContent).toContain('IP geolocation unavailable')
  })

  test('node-scope helpers preserve English defaults and support zh-CN translation', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)
    const nodes = [
      { id: 2, name: 'worker-eu-1', status: 'active' },
    ] as unknown as NodeInfoResponse[]

    expect(metricNodeOptions(nodes)[0].name).toBe('Control plane')
    expect(metricNodeOptions(nodes, zhT)[0].name).toBe('控制平面')

    const opts = metricNodeOptions(nodes)
    expect(scopeSubject({ kind: 'all', ids: [0, 2] }, opts)).toBe('all nodes')
    expect(scopeSubject({ kind: 'all', ids: [0, 2] }, opts, zhT)).toBe(
      '所有节点'
    )
    expect(scopeSubject({ kind: 'node', id: 0 }, opts)).toBe(
      'the control plane'
    )
    expect(scopeSubject({ kind: 'node', id: 0 }, opts, zhT)).toBe('控制平面')
    expect(scopeSubject({ kind: 'node', id: 99 }, opts, zhT)).toBe('节点 99')

    const singleTooOld = reportingNotice(
      { kind: 'node', id: 2 },
      opts,
      [
        {
          node_id: 2,
          state: 'agent_too_old',
          detail: null,
          last_attempt_at: SAMPLE_TIMESTAMP,
        },
      ],
      zhT
    )
    expect(singleTooOld?.title).toBe('Agent 版本过旧，无法上报指标')
    expect(singleTooOld?.detail).toContain('worker-eu-1')
  })
})

describe('proxy-metrics-window bilingual formatting', () => {
  test('formatProxyTimeLabel defaults to en and uses explicit locale in zh-CN', () => {
    const sample = '2026-08-13T15:05:00.000Z'
    const d = new Date(sample)

    expect(formatProxyTimeLabel(sample, true)).toBe(
      d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
    )
    expect(formatProxyTimeLabel(sample, true, 'en')).toBe(
      d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
    )
    expect(formatProxyTimeLabel(sample, true, 'zh-CN')).toBe(
      d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
    )
    expect(formatProxyTimeLabel(sample, true, 'zh-CN')).not.toBe(
      formatProxyTimeLabel(sample, true, 'en')
    )

    expect(formatProxyTimeLabel(sample, false)).toBe(
      d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })
    )
    expect(formatProxyTimeLabel(sample, false, 'zh-CN')).toBe(
      d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    )
  })
})

describe('ProxyMetrics live locale switching', () => {
  test('re-translates static chart panels, legends, and traffic table headers across en -> zh-CN -> en', async () => {
    const originalIO = globalThis.IntersectionObserver
    class ImmediateIntersectionObserver {
      callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
      }
      observe(target: Element) {
        this.callback(
          [
            {
              isIntersecting: true,
              target,
            } as IntersectionObserverEntry,
          ],
          this as unknown as IntersectionObserver
        )
      }
      unobserve() {}
      disconnect() {}
    }
    globalThis.IntersectionObserver =
      ImmediateIntersectionObserver as unknown as typeof IntersectionObserver

    mockApi({
      'GET /internal/nodes': () => jsonResponse({ nodes: [] }),
      'GET /nodes/0/metrics': () => jsonResponse([]),
      'GET /projects': () =>
        jsonResponse({
          projects: [{ id: 1, name: 'example-api', slug: 'example-api' }],
          total: 1,
        }),
      'GET /proxy-logs/stats/projects-health': () =>
        jsonResponse({
          projects: {
            '1': {
              total_requests: 120,
              total_errors: 3,
              error_rate: 2.5,
              avg_response_time_ms: 45,
              status: 'healthy',
            },
          },
        }),
    })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <AuthContext.Provider
            value={
              {
                user: { role: 'admin' },
              } as unknown as React.ContextType<typeof AuthContext>
            }
          >
            <QueryClientProvider client={client}>
              <BreadcrumbProvider>
                <MemoryRouter initialEntries={['/proxy']}>
                  <LocaleSwitcher />
                  <ProxyMetrics />
                </MemoryRouter>
              </BreadcrumbProvider>
            </QueryClientProvider>
          </AuthContext.Provider>
        </I18nProvider>
      )

      await view.findByText('Requests by status class')
      await view.findByText('example-api')
      expect(view.container.textContent).toContain('Total')
      expect(view.container.textContent).toContain('2xx')
      expect(view.container.textContent).toContain('File descriptors in use')
      expect(view.container.textContent).toContain('System-wide')
      expect(view.container.textContent).toContain('Traffic by service')
      expect(view.container.textContent).toContain('Avg latency')
      expect(view.container.textContent).toContain('healthy')

      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('按状态码分类的请求数')
      })
      expect(view.container.textContent).toContain('总计')
      expect(view.container.textContent).toContain('2xx')
      expect(view.container.textContent).toContain('文件描述符使用率')
      expect(view.container.textContent).toContain('系统级')
      expect(view.container.textContent).toContain('按服务统计的流量')
      expect(view.container.textContent).toContain('平均延迟')
      expect(view.container.textContent).toContain('健康')
      expect(view.container.textContent).not.toContain(
        'Requests by status class'
      )

      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('Requests by status class')
      })
      expect(view.container.textContent).toContain('Traffic by service')
      expect(view.container.textContent).toContain('healthy')
    } finally {
      globalThis.IntersectionObserver = originalIO
      client.clear()
    }
  })
})
