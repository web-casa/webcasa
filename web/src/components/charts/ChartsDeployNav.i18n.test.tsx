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
import { Circle, Settings } from 'lucide-react'
import { MemoryRouter } from 'react-router'
import type {
  ContainerSecurityResponse,
  DeploymentResponse,
  SuggestedFix,
} from '@/api/client'
import { ComposeCheckAction } from '@/components/deployments/ComposeCheckAction'
import { EntrypointCapabilityFix } from '@/components/deployments/EntrypointCapabilityFix'
import {
  RetainedFailedContainers,
  RetainedFailedContainersLoadError,
} from '@/components/deployments/RetainedFailedContainers'
import { RollbackToLastSuccessful } from '@/components/deployments/RollbackToLastSuccessful'
import { RootUserBadge } from '@/components/deployments/RootUserBadge'
import { EnvironmentMetricsCharts } from '@/components/monitoring/EnvironmentMetricsCard'
import { EntityViewTabs } from '@/components/navigation/EntityViewTabs'
import {
  PageTabStrip,
  type PageTab,
} from '@/components/navigation/PageTabStrip'
import { RowState } from '@/components/navigation/RowState'
import {
  SERVICE_VIEW_MISSING,
  getServiceViewMissing,
} from '@/components/navigation/service-areas'
import { ServiceViewRows } from '@/components/navigation/ServiceViewRows'
import { useGroupAreaStates } from '@/components/navigation/use-group-area-states'
import { ViewMenuButton } from '@/components/navigation/ViewMenuButton'
import { SidebarProvider } from '@/components/ui/sidebar'
import { SidebarContext } from '@/components/ui/sidebar-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, translate, useI18n } from '@/i18n'
import { formatChartDateRange } from '@/lib/chart-range-selection'
import { setProjectTourActive } from '@/lib/project-tour'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ThresholdLineChart } from './threshold-line-chart'

installBrowserWindow()

afterEach(() => {
  cleanup()
  setProjectTourActive(false)
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  window.localStorage.removeItem('temps:nav:area-states')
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

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

function withChartLayout(run: () => void | Promise<void>) {
  const rect = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'getBoundingClientRect'
  )
  const clientWidth = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientWidth'
  )
  const clientHeight = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientHeight'
  )
  const offsetWidth = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetWidth'
  )
  const offsetHeight = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetHeight'
  )

  HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      left: 0,
      top: 0,
      right: 640,
      bottom: 240,
      width: 640,
      height: 240,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect
  }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 640,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 240,
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => 640,
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get: () => 240,
  })

  const restore = () => {
    if (rect) {
      Object.defineProperty(
        HTMLElement.prototype,
        'getBoundingClientRect',
        rect
      )
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'getBoundingClientRect')
    }
    if (clientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth)
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
    }
    if (clientHeight) {
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', clientHeight)
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
    }
    if (offsetWidth) {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', offsetWidth)
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'offsetWidth')
    }
    if (offsetHeight) {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', offsetHeight)
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight')
    }
  }

  try {
    const result = run()
    if (result && typeof (result as Promise<void>).finally === 'function') {
      return (result as Promise<void>).finally(restore)
    }
    restore()
    return undefined
  } catch (error) {
    restore()
    throw error
  }
}

describe('ThresholdLineChart and chart-range-selection i18n', () => {
  test('formatChartDateRange defaults to en and supports explicit zh-CN', () => {
    const sameDay = {
      from: new Date(2026, 7, 16, 17, 0),
      to: new Date(2026, 7, 16, 19, 30),
    }
    const crossDay = {
      from: new Date(2026, 7, 16, 17, 0),
      to: new Date(2026, 7, 17, 5, 0),
    }

    expect(formatChartDateRange(sameDay)).toBe('Aug 16, 2026 · 17:00 → 19:30')
    expect(formatChartDateRange(sameDay, 'zh-CN')).toBe(
      '2026年8月16日 · 17:00 → 19:30'
    )
    expect(formatChartDateRange(crossDay, 'en')).toBe(
      'Aug 16, 2026 · 17:00 → Aug 17, 2026 · 05:00'
    )
    expect(formatChartDateRange(crossDay, 'zh-CN')).toBe(
      '2026年8月16日 · 17:00 → 2026年8月17日 · 05:00'
    )
  })

  test('ThresholdLineChart localizes empty states and selected range label across en -> zh-CN -> en while honoring custom xTickFormatter for numeric and string X values', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <ThresholdLineChart
          data={[]}
          xKey="x"
          series={{ dataKey: 'v', label: 'Requests' }}
        />
        <ThresholdLineChart
          data={[{ x: 'bucket-1', v: 42 }]}
          xKey="x"
          series={{ dataKey: 'v', label: 'Requests' }}
        />
      </I18nProvider>
    )

    expect(view.getAllByText('Not enough data to chart')).toHaveLength(2)
    expect(view.getByText('No samples in this range.')).toBeTruthy()
    expect(
      view.getByText('Only one sample recorded — a trend needs at least two.')
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    expect(view.getAllByText('数据不足，暂无法绘制图表')).toHaveLength(2)
    expect(view.getByText('此时间范围内暂无采样数据。')).toBeTruthy()
    expect(
      view.getByText('仅记录到 1 条采样数据——至少需要 2 条才能展示趋势。')
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    expect(view.getAllByText('Not enough data to chart')).toHaveLength(2)

    cleanup()

    await withChartLayout(async () => {
      const numericTicksSeen: Array<string | number> = []
      const stringTicksSeen: Array<string | number> = []
      const from = new Date(2026, 7, 16, 17, 0)
      const to = new Date(2026, 7, 16, 18, 0)

      const chartView = render(
        <I18nProvider initialPreference="en">
          <LocaleSwitcher />
          <ThresholdLineChart
            data={[
              { step: 1, ts: from.toISOString(), val: 1200 },
              { step: 2, ts: to.toISOString(), val: 2400 },
            ]}
            xKey="step"
            selectionKey="ts"
            selectedRange={{ from, to }}
            xTickFormatter={(v) => {
              numericTicksSeen.push(v)
              return `S-${v}`
            }}
            series={{ dataKey: 'val', label: 'Count' }}
          />
          <ThresholdLineChart
            data={[
              { bucket: 'alpha', val: 10 },
              { bucket: 'beta', val: 20 },
            ]}
            xKey="bucket"
            xTickFormatter={(v) => {
              stringTicksSeen.push(v)
              return `CAT:${v}`
            }}
            series={{ dataKey: 'val', label: 'Category' }}
          />
        </I18nProvider>
      )

      await waitFor(() => {
        expect(chartView.container.textContent).toContain('S-2')
        expect(chartView.container.textContent).toContain('CAT:beta')
        expect(chartView.container.textContent).toContain(
          'Aug 16, 2026 · 17:00 → 18:00'
        )
      })
      expect(numericTicksSeen.length).toBeGreaterThan(0)
      expect(numericTicksSeen).toContain(2)
      expect(stringTicksSeen.length).toBeGreaterThan(0)
      expect(stringTicksSeen).toContain('beta')

      await act(async () => {
        fireEvent.click(chartView.getByRole('button', { name: 'switch-zh' }))
      })

      await waitFor(() => {
        expect(chartView.container.textContent).toContain(
          '2026年8月16日 · 17:00 → 18:00'
        )
        expect(chartView.container.textContent).toContain('S-2')
        expect(chartView.container.textContent).toContain('CAT:beta')
      })

      await act(async () => {
        fireEvent.click(chartView.getByRole('button', { name: 'switch-en' }))
      })

      await waitFor(() => {
        expect(chartView.container.textContent).toContain(
          'Aug 16, 2026 · 17:00 → 18:00'
        )
      })
    })
  })
})

describe('EnvironmentMetricsCharts i18n', () => {
  test('renders not-enabled onboarding state from English backend error and switches en -> zh-CN -> en', async () => {
    mockApi({
      'GET /projects/1/deployments': () =>
        jsonResponse({ deployments: [], total: 0 }),
      'GET /projects/1/environments/2/container-history': () =>
        jsonResponse({
          containers: [
            {
              id: 1,
              container_id: 'cid-1',
              container_name: '/web-current',
              is_current: true,
            },
          ],
          total_count: 1,
        }),
      'GET /projects/1/environments/2/containers/cid-1/metrics/history': () =>
        jsonResponse(
          {
            title: 'Service Unavailable',
            detail: 'Metrics store is not enabled on this instance',
            status: 503,
          },
          503
        ),
    })

    const client = makeQueryClient()
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleSwitcher />
            <EnvironmentMetricsCharts projectId={1} environmentId={2} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByText("Metrics history isn't collected yet")).toBeTruthy()
      expect(view.getByText('Enable metrics collection →')).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByText('尚未开始采集指标历史')).toBeTruthy()
      expect(view.getByText('启用指标采集 →')).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.getByText("Metrics history isn't collected yet")).toBeTruthy()
    })
    client.clear()
  })

  test('renders container counts, replaced toggle, and memoized series labels across en -> zh-CN -> en', async () => {
    await withChartLayout(async () => {
      const requestedMetricUrls: string[] = []
      mockApi({
        'GET /projects/1/deployments': () =>
          jsonResponse({
            deployments: [
              { id: 12, commit_hash: 'abcdef123456', is_current: true },
            ],
            total: 1,
          }),
        'GET /projects/1/environments/2/container-history': () =>
          jsonResponse({
            containers: [
              {
                id: 1,
                container_id: 'cid-cur',
                container_name: '/api-live',
                is_current: true,
              },
              {
                id: 2,
                container_id: 'cid-old',
                container_name: '/api-old',
                is_current: false,
              },
            ],
            total_count: 5,
          }),
        'GET /projects/1/environments/2/containers/cid-cur/metrics/history': (
          request
        ) => {
          requestedMetricUrls.push(request.url)
          return jsonResponse([
            { time: '2026-08-16T10:00:00Z', value: 42.5 },
            { time: '2026-08-16T10:05:00Z', value: 51.0 },
          ])
        },
        'GET /projects/1/environments/2/containers/cid-old/metrics/history': (
          request
        ) => {
          requestedMetricUrls.push(request.url)
          return jsonResponse([
            { time: '2026-08-16T10:00:00Z', value: 12.0 },
            { time: '2026-08-16T10:05:00Z', value: 18.0 },
          ])
        },
      })

      const client = makeQueryClient()
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={client}>
            <MemoryRouter>
              <LocaleSwitcher />
              <EnvironmentMetricsCharts projectId={1} environmentId={2} />
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('CPU Usage')).toBeTruthy()
        expect(view.getByText('Memory Usage')).toBeTruthy()
        expect(view.getByText('Network I/O')).toBeTruthy()
        expect(view.getByText(/1 running/)).toBeTruthy()
        expect(
          view.getByRole('button', {
            name: '1 replaced by earlier redeploys — show',
          })
        ).toBeTruthy()
      })

      // Show replaced containers so containerSeries "(replaced)" and netChartConfig "in"/"out" are rendered
      await act(async () => {
        fireEvent.click(
          view.getByRole('button', {
            name: '1 replaced by earlier redeploys — show',
          })
        )
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('api-old (replaced)')
        expect(view.container.textContent).toContain('api-live — in')
        expect(view.container.textContent).toContain('api-live — out')
      })

      // Switch to zh-CN live — memoized labels must update immediately
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })

      await waitFor(() => {
        expect(view.getByText('CPU 使用率')).toBeTruthy()
        expect(view.getByText('内存使用量')).toBeTruthy()
        expect(view.getByText('网络 I/O')).toBeTruthy()
        expect(view.getByText(/1 个运行中/)).toBeTruthy()
        expect(
          view.getByRole('button', {
            name: '1 个已被早期重新部署替换 — 隐藏',
          })
        ).toBeTruthy()
        expect(view.container.textContent).toContain('api-old（已替换）')
        expect(view.container.textContent).toContain('api-live — 入站')
        expect(view.container.textContent).toContain('api-live — 出站')
      })

      // Verify protocol query params remain untouched and percentage values are not multiplied by 100
      expect(
        requestedMetricUrls.some(
          (url) =>
            url.includes('metric=container.cpu_percent') &&
            url.includes('range=1h')
        )
      ).toBe(true)
      expect(view.container.textContent).not.toContain('4250%')
      expect(view.container.textContent).not.toContain('5100%')

      // Switch back to en
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      await waitFor(() => {
        expect(view.getByText('CPU Usage')).toBeTruthy()
        expect(view.container.textContent).toContain('api-old (replaced)')
        expect(view.container.textContent).toContain('api-live — in')
      })
      client.clear()
    })
  })
})

describe('Deployment diagnostics components i18n', () => {
  const securityPath = '/projects/4/container-security'
  const suggestedFix: SuggestedFix = {
    required_capabilities: ['NET_BIND_SERVICE'],
    verified: true,
    allow_capabilities: ['NET_BIND_SERVICE'],
    not_allowed_capabilities: [],
    setting: 'allowed_capabilities',
    setting_path: securityPath,
    image_fix: 'Remove file caps (`setcap -r <binary>`) and listen above 1024.',
  }

  function mockSecurity(
    overrides: Partial<ContainerSecurityResponse> = {}
  ): ContainerSecurityResponse {
    return {
      allowed_capabilities: [],
      options: [],
      always_enforced: [],
      can_edit: true,
      edit_requirement: 'Admin required.',
      ...overrides,
    }
  }

  test('EntrypointCapabilityFix enforces acknowledge-save-redeploy order in zh-CN and preserves capability names', async () => {
    const events: string[] = []
    mockApi({
      [`GET ${securityPath}`]: () => jsonResponse(mockSecurity()),
      [`PUT ${securityPath}`]: () => {
        events.push('saved')
        return jsonResponse(
          mockSecurity({ allowed_capabilities: ['NET_BIND_SERVICE'] })
        )
      },
    })

    const client = makeQueryClient()
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleSwitcher />
            <EntrypointCapabilityFix
              projectId={4}
              fix={suggestedFix}
              settingsHref="/projects/app/settings/security"
              onRedeploy={async () => {
                events.push('redeployed')
              }}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(
      await view.findByRole('button', {
        name: 'Allow NET_BIND_SERVICE for this project and redeploy',
      })
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    const zhAction = '为此项目允许 NET_BIND_SERVICE 并重新部署'
    const trigger = await view.findByRole('button', { name: zhAction })
    fireEvent.click(trigger)

    expect(await view.findByText(/安全权衡：/)).toBeTruthy()
    expect(view.getByText(/setcap -r <binary>/)).toBeTruthy()
    const buttons = view.getAllByRole('button', { name: zhAction })
    const confirm = buttons[buttons.length - 1] as HTMLButtonElement
    expect(confirm.disabled).toBe(true)

    fireEvent.click(view.getByRole('checkbox'))
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)

    await waitFor(() => expect(events).toEqual(['saved', 'redeployed']))

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.getByRole('button', { name: 'Redeploy' })).toBeTruthy()
    })
    client.clear()
  })

  test('RetainedFailedContainers preserves expanded state, container ID, link, and aria-controls across en -> zh-CN -> en', async () => {
    mockApi({
      'GET /projects/4/environments/9/container-history': () =>
        jsonResponse({
          containers: [
            {
              id: 77,
              container_id: 'abc123def456',
              container_name: 'web-failed-1',
              service_name: 'api',
              is_current: true,
              status: 'exited',
            },
          ],
          total_count: 1,
        }),
    })

    const client = makeQueryClient()
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleSwitcher />
            <RetainedFailedContainers
              projectId={4}
              projectSlug="demo-app"
              environmentId={9}
              deploymentId={42}
              deploymentStatus="failed"
            />
            <RetainedFailedContainersLoadError onRetry={() => {}} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(
      await view.findByText(
        'Failed deployment containers retained for debugging'
      )
    ).toBeTruthy()
    expect(
      view.getByText('Could not load retained deployment containers')
    ).toBeTruthy()

    const toggleBtn = view.getByRole('button', { name: 'Show logs' })
    expect(toggleBtn.getAttribute('aria-controls')).toBe(
      'retained-container-logs-77'
    )
    fireEvent.click(toggleBtn)

    await waitFor(() => {
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
      expect(toggleBtn.textContent).toContain('Hide logs')
      expect(
        view.getByRole('region', { name: 'Live logs for web-failed-1' })
      ).toBeTruthy()
    })

    const fullLogLink = view.getByRole('link', {
      name: 'Open full logs for web-failed-1',
    })
    const expectedHref = fullLogLink.getAttribute('href')
    expect(expectedHref).toContain('abc123def456')

    // Switch to zh-CN — expanded state, aria-controls, container name, and href must stay intact
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByText('已保留用于排障的失败部署容器')).toBeTruthy()
      expect(view.getByText('无法加载保留的失败部署容器')).toBeTruthy()
      expect(view.getByText('服务：api')).toBeTruthy()
      expect(toggleBtn.textContent).toContain('隐藏日志')
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
      expect(toggleBtn.getAttribute('aria-controls')).toBe(
        'retained-container-logs-77'
      )
      expect(
        view.getByRole('region', { name: 'web-failed-1 的实时日志' })
      ).toBeTruthy()
      expect(
        view
          .getByRole('link', { name: '打开 web-failed-1 的完整日志' })
          .getAttribute('href')
      ).toBe(expectedHref)
    })

    // Switch back to en
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(toggleBtn.textContent).toContain('Hide logs')
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
      expect(toggleBtn.getAttribute('aria-controls')).toBe(
        'retained-container-logs-77'
      )
    })
    client.clear()
  })

  test('RootUserBadge, ComposeCheckAction, and RollbackToLastSuccessful switch cleanly across en -> zh-CN -> en', async () => {
    mockApi({
      'GET /projects/4/deployments': () =>
        jsonResponse({
          deployments: [
            {
              id: 50,
              project_id: 4,
              environment_id: 9,
              status: 'failed',
              is_current: false,
            },
            {
              id: 49,
              project_id: 4,
              environment_id: 9,
              status: 'completed',
              is_current: true,
            },
          ],
          total: 2,
        }),
    })

    const failedDeployment = {
      id: 50,
      project_id: 4,
      environment_id: 9,
      status: 'failed',
    } as DeploymentResponse

    const client = makeQueryClient()
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleSwitcher />
            <RootUserBadge runsAsRoot imageUser="0:0" />
            <ComposeCheckAction projectId={4} deploymentId={50} />
            <RollbackToLastSuccessful
              deployment={failedDeployment}
              projectSlug="demo-app"
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    const rootTrigger = view.getByRole('button', {
      name: 'Runs as root: how to run as a non-root user',
    })
    fireEvent.click(rootTrigger)

    await waitFor(() => {
      expect(view.getByText('This image runs as root (uid 0)')).toBeTruthy()
      expect(
        view.getByText(/Its Dockerfile sets USER 0:0, which is uid 0\./)
      ).toBeTruthy()
      expect(view.getByText('Compose configuration')).toBeTruthy()
      expect(view.getByText('docker compose config')).toBeTruthy()
      expect(
        view.getByRole('button', {
          name: 'Roll back to #49 (last successful)',
        })
      ).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(
        view.getByRole('button', { name: 'switch-zh', hidden: true })
      )
    })

    await waitFor(() => {
      expect(view.getByText('以 root 运行')).toBeTruthy()
      expect(view.getByText('此镜像以 root（uid 0）运行')).toBeTruthy()
      expect(
        view.getByText(/其 Dockerfile 设置了 USER 0:0，对应 uid 0。/)
      ).toBeTruthy()
      expect(view.getByText(/RUN useradd -r -u 10001 app/)).toBeTruthy()
      expect(view.getByText('Compose 配置')).toBeTruthy()
      expect(view.getByText('docker compose config')).toBeTruthy()
      expect(
        view.getByRole('button', { name: '运行 Compose 检查' })
      ).toBeTruthy()
      expect(
        view.getByRole('button', { name: '回滚到 #49（上次成功部署）' })
      ).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(
        view.getByRole('button', { name: 'switch-en', hidden: true })
      )
    })

    await waitFor(() => {
      expect(view.getByText('Runs as root')).toBeTruthy()
      expect(view.getByText('Compose configuration')).toBeTruthy()
      expect(
        view.getByRole('button', {
          name: 'Roll back to #49 (last successful)',
        })
      ).toBeTruthy()
    })
    client.clear()
  })
})

describe('Shared navigation components and hooks i18n', () => {
  test('ServiceViewRows, RowState, PageTabStrip, EntityViewTabs, ViewMenuButton, service-areas, and useGroupAreaStates switch en -> zh-CN -> en while keeping URLs and env query', async () => {
    // Pure helper contract: default English export preserved + zh-CN lookup
    expect(SERVICE_VIEW_MISSING.analytics).toBe('No page view received yet.')
    expect(getServiceViewMissing('analytics')).toBe(
      'No page view received yet.'
    )
    expect(
      getServiceViewMissing('analytics', (k, v) => translate('zh-CN', k, v))
    ).toBe('尚未收到任何页面访问数据。')

    mockApi({
      'GET /projects/7/custom-domains': () =>
        jsonResponse({
          domains: [
            { id: 1, domain: 'app.example.test', status: 'active' },
            { id: 2, domain: 'www.app.example.test', status: 'pending' },
            { id: 3, domain: 'old.app.example.test', status: 'pending_dns' },
          ],
        }),
      'GET /projects/8/custom-domains': () => jsonResponse({ domains: [] }),
      'GET /projects/7/external-services': () => jsonResponse([{ id: 1 }]),
      'GET /projects/8/external-services': () => jsonResponse([]),
    })

    function GroupAreaProbe() {
      const states = useGroupAreaStates({
        id: 99,
        projects: [
          { id: 7, name: 'Service A', slug: 'svc-a', source_type: 'git' },
          { id: 8, name: 'Service B', slug: 'svc-b', source_type: 'git' },
        ],
      })
      return (
        <div data-testid="group-metric">
          {states.domains?.state === 'active' ? states.domains.metric : ''}
        </div>
      )
    }

    const tabs: PageTab[] = [
      { key: 'a', title: 'Alpha', icon: Circle, to: '/a', active: false },
      { key: 'b', title: 'Beta', icon: Circle, to: '/b', active: false },
      { key: 'c', title: 'Gamma', icon: Circle, to: '/c', active: true },
    ]

    const rect = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'getBoundingClientRect'
    )
    const clientWidth = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth'
    )
    HTMLElement.prototype.getBoundingClientRect = function () {
      return { left: 0, right: 90, width: 90 } as DOMRect
    }
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.tagName === 'NAV' ? 180 : 0
      },
    })

    const client = makeQueryClient()
    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={client}>
            <MemoryRouter
              initialEntries={[
                '/projects/synthetic-api/deployments?env=staging',
              ]}
            >
              <SidebarProvider>
                <LocaleSwitcher />
                <ul aria-label="service views">
                  <ServiceViewRows
                    service={{
                      id: 7,
                      slug: 'synthetic-api',
                      source_type: 'git',
                    }}
                    onNavigate={() => {}}
                  />
                </ul>
                <ul aria-label="external views">
                  <ServiceViewRows
                    service={{
                      id: 8,
                      slug: 'ext-api',
                      source_type: 'external',
                    }}
                    onNavigate={() => {}}
                  />
                </ul>
                <PageTabStrip label="Area pages" tabs={tabs} />
                <EntityViewTabs
                  label="Entity views"
                  views={[
                    {
                      key: 'overview',
                      title: 'Overview',
                      icon: Circle,
                      to: '/overview',
                      active: true,
                      inUse: true,
                    },
                    {
                      key: 'analytics',
                      title: 'Analytics',
                      icon: Circle,
                      to: '/analytics',
                      active: false,
                      inUse: false,
                      missing: 'No page view received yet.',
                    },
                  ]}
                />
                <SidebarContext.Provider
                  value={{
                    state: 'expanded',
                    open: true,
                    setOpen: () => {},
                    openMobile: false,
                    setOpenMobile: () => {},
                    isMobile: true,
                    toggleSidebar: () => {},
                    isMinimal: false,
                    setIsMinimal: () => {},
                  }}
                >
                  <ViewMenuButton title="Settings" icon={Settings} />
                </SidebarContext.Provider>
                <div data-testid="row-state-ok">
                  <RowState state={{ tone: 'ok', label: 'Active' }} />
                </div>
                <GroupAreaProbe />
              </SidebarProvider>
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      )

      const serviceList = view.getByRole('list', { name: 'service views' })
      const externalList = view.getByRole('list', { name: 'external views' })

      await waitFor(() => {
        expect(serviceList.textContent).toContain('Overview')
        expect(serviceList.textContent).toContain('Deployments')
        expect(serviceList.textContent).toContain('Logs')
        expect(serviceList.textContent).toContain('Variables')
        expect(serviceList.textContent).toContain('Settings')
        expect(serviceList.textContent).toContain('Domains')
        expect(serviceList.textContent).toContain('2 pending')
        expect(externalList.textContent).toContain('Add hosting')
        expect(view.getByTestId('group-metric').textContent).toBe(
          '1 of 2 services'
        )
        expect(
          view.getByRole('button', { name: 'More Area pages' })
        ).toBeTruthy()
        expect(
          view.getByRole('button', { name: 'Settings. Show all views' })
        ).toBeTruthy()
        expect(view.getByTestId('row-state-ok').textContent).toBe('Active')
      })

      const deploymentsHrefBefore = serviceList
        .querySelector('a[data-view="deployments"]')
        ?.getAttribute('href')
      const domainsHrefBefore = serviceList
        .querySelector('a[data-view="domains"]')
        ?.getAttribute('href')
      expect(deploymentsHrefBefore).toBe(
        '/projects/synthetic-api/deployments?env=staging'
      )
      expect(domainsHrefBefore).toBe(
        '/projects/synthetic-api/domains?env=staging'
      )

      // Switch to zh-CN
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })

      await waitFor(() => {
        expect(serviceList.textContent).toContain('总览')
        expect(serviceList.textContent).toContain('部署记录')
        expect(serviceList.textContent).toContain('日志')
        expect(serviceList.textContent).toContain('环境变量')
        expect(serviceList.textContent).toContain('设置')
        expect(serviceList.textContent).toContain('域名')
        expect(serviceList.textContent).toContain('2 项待处理')
        expect(externalList.textContent).toContain('添加托管')
        expect(view.getByTestId('group-metric').textContent).toBe(
          '1 / 2 个服务'
        )
        expect(
          view.getByRole('button', { name: '更多Area pages' })
        ).toBeTruthy()
        expect(
          view.getByRole('button', { name: 'Settings。显示全部视图' })
        ).toBeTruthy()
        expect(view.getByTestId('row-state-ok').textContent).toBe('已生效')
      })

      // URLs, data-view IDs, and ?env=staging must be completely unchanged
      expect(
        serviceList
          .querySelector('a[data-view="deployments"]')
          ?.getAttribute('href')
      ).toBe(deploymentsHrefBefore)
      expect(
        serviceList
          .querySelector('a[data-view="domains"]')
          ?.getAttribute('href')
      ).toBe(domainsHrefBefore)

      // Switch back to en
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })

      await waitFor(() => {
        expect(serviceList.textContent).toContain('Deployments')
        expect(serviceList.textContent).toContain('2 pending')
        expect(externalList.textContent).toContain('Add hosting')
        expect(view.getByTestId('group-metric').textContent).toBe(
          '1 of 2 services'
        )
        expect(view.getByTestId('row-state-ok').textContent).toBe('Active')
      })
    } finally {
      client.clear()
      if (rect) {
        Object.defineProperty(
          HTMLElement.prototype,
          'getBoundingClientRect',
          rect
        )
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'getBoundingClientRect')
      }
      if (clientWidth) {
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth)
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
      }
    }
  })
})
