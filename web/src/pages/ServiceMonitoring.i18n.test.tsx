// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { MonitoringCard } from '@/components/storage/MonitoringCard'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  createChartTickFormatter,
  createChartTooltipLabelFormatter,
} from '@/lib/chart-tooltip'
import {
  CONTAINER_CLUSTER_CPU_METRIC,
  CONTAINER_CPU_LIMIT_METRIC,
  CONTAINER_CPU_METRIC,
  CONTAINER_CPU_UTILIZATION_METRIC,
  containerCpuMetricLabel,
  containerCpuTileText,
  formatContainerCpuMetric,
} from '@/lib/container-cpu'
import {
  formatFlagValue,
  getMariadbMetricGroups,
  getMariadbMetricLabel,
} from '@/lib/mariadb-metrics'
import { getMysqlMetricGroups, getMysqlMetricLabel } from '@/lib/mysql-metrics'
import {
  getWodenbaseMetricGroups,
  getWodenbaseMetricLabel,
} from '@/lib/wodenbase-metrics'
import {
  pgCacheHitRatioDescription,
  pgCacheHitRatioLabel,
  pgCacheHitRatioScopedLabel,
} from '@/lib/pg-cache-hit'
import { getServiceAlertComparatorOptions } from '@/lib/service-alert-comparator'
import { telemetryFreshnessSummary } from '@/lib/telemetry-freshness'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ServiceMonitoring } from './ServiceMonitoring'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function LocaleSwitcher() {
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

function setupMonitoringMocks() {
  const recentIso = new Date(Date.now() - 12_000).toISOString()
  mockApi({
    'GET /external-services/3': () =>
      jsonResponse({
        service: {
          id: 3,
          name: 'primary-pg',
          service_type: 'postgres',
          topology: 'cluster',
        },
        current_parameters: {},
      }),
    'GET /external-services/3/metrics/latest': () =>
      jsonResponse({
        'pg.connections': 14,
        'pg.cache_hit_ratio': 0.991,
        'pg.cache_blocks_accessed_15m': 150_000,
        'container.cpu_percent': 20,
        'container.cluster_cpu_percent': 150,
        'container.cpu_limit_cores': 2,
        'container.cpu_utilization_percent': 75,
      }),
    'GET /external-services/3/metrics/status': () =>
      jsonResponse({ last_received_at: recentIso }),
    'GET /external-services/3/metrics': () =>
      jsonResponse([
        { time: '2026-09-17T15:00:00Z', value: 120 },
        { time: '2026-09-17T15:05:00Z', value: 150 },
      ]),
    'GET /external-services/3/metrics/by-database': () =>
      jsonResponse({
        databases: [
          {
            database: 'app_production',
            metrics: {
              'pg.database_size_bytes': 1024 * 1024 * 50,
              'pg.cache_hit_ratio': 0.985,
              'pg.cache_blocks_accessed_15m': 24_000,
            },
          },
        ],
      }),
    'GET /external-services/3/metrics/alert-rules': () =>
      jsonResponse([
        {
          id: 5,
          name: 'High cache miss',
          metric_name: 'pg.cache_hit_ratio',
          comparator: '<',
          threshold: 0.9,
          severity: 'warning',
          enabled: true,
          service_id: 3,
          created_at: '2026-11-01T10:00:00Z',
          updated_at: '2026-11-01T10:00:00Z',
        },
      ]),
  })
}

describe('ServiceMonitoring i18n live switching', () => {
  test('switches dashboard tiles, active chart series, alert rule form and table across en -> zh-CN -> en while preserving user input and metric keys', async () => {
    setupMonitoringMocks()
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <BreadcrumbProvider>
            <LocaleSwitcher />
            <MemoryRouter initialEntries={['/storage/3/monitoring']}>
              <Routes>
                <Route
                  path="/storage/:id/monitoring"
                  element={<ServiceMonitoring />}
                />
              </Routes>
            </MemoryRouter>
          </BreadcrumbProvider>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Initial English state
    expect(await screen.findByText('Overview')).toBeTruthy()
    expect(await screen.findByText('1.50 / 2 cores')).toBeTruthy()
    expect(
      (
        await screen.findAllByText(
          'Cache hit ratio (last 15 min, all databases)'
        )
      ).length
    ).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('pg.connections')).toBeTruthy()
    expect(await screen.findByText('High cache miss')).toBeTruthy()
    expect(screen.getByText('pg.cache_hit_ratio')).toBeTruthy()
    expect(screen.getByText('Warning')).toBeTruthy()
    expect(screen.getByText('OK')).toBeTruthy()
    expect(view.container.textContent).toContain('last received')

    // Select the cluster CPU tile so the active chart series tracks busiest member
    await act(async () => {
      fireEvent.click(screen.getByText('1.50 / 2 cores'))
    })
    expect(await screen.findByText('CPU (cores, busiest member)')).toBeTruthy()
    expect(screen.getByText('container.cluster_cpu_percent')).toBeTruthy()

    // Open Add alert rule dialog and type user input before switching language
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Add rule' }))
    })
    const dialog = await screen.findByRole('dialog')
    const nameInput = within(dialog).getByLabelText('Rule name')
    const thresholdInput = within(dialog).getByLabelText('Threshold')
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'CPU spike' } })
      fireEvent.change(thresholdInput, { target: { value: '85' } })
    })
    const [metricTrigger, comparatorTrigger, severityTrigger] =
      within(dialog).getAllByRole('combobox')
    expect(metricTrigger.textContent).toBe('CPU (% of limit or host)')
    expect(comparatorTrigger.textContent).toBe('> greater than')
    expect(severityTrigger.textContent).toBe('Warning')

    // Switch live: en -> zh-CN while dialog is open
    await act(async () => {
      fireEvent.click(screen.getByTestId('switch-zh'))
    })

    await waitFor(() => {
      expect(within(dialog).getByText('添加告警规则')).toBeTruthy()
      expect(within(dialog).getByLabelText('规则名称')).toBeTruthy()
      expect(within(dialog).getByLabelText('阈值')).toBeTruthy()
    })
    // User inputs preserved without reset
    expect(within(dialog).getByDisplayValue('CPU spike')).toBeTruthy()
    expect(within(dialog).getByDisplayValue('85')).toBeTruthy()
    const [metricZh, comparatorZh, severityZh] =
      within(dialog).getAllByRole('combobox')
    expect(metricZh.textContent).toBe('CPU（占上限或宿主机百分比）')
    expect(comparatorZh.textContent).toBe('> 大于')
    expect(severityZh.textContent).toBe('警告')

    // Close dialog and inspect page in zh-CN
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
    })
    await waitFor(() => {
      expect(screen.getByText('概览')).toBeTruthy()
      expect(screen.getByText('实时指标与性能监控')).toBeTruthy()
      expect(screen.getByText('CPU（核数，最高负载成员）')).toBeTruthy()
      expect(screen.getByText('1.50 / 2 核')).toBeTruthy()
      expect(
        screen.getAllByText('缓存命中率（近 15 分钟，全部数据库）').length
      ).toBeGreaterThanOrEqual(2)
      expect(screen.getByText('告警规则')).toBeTruthy()
      expect(screen.getByText('警告')).toBeTruthy()
      expect(screen.getByText('正常')).toBeTruthy()
      expect(screen.getByText('1 小时')).toBeTruthy()
    })
    // Protocol metric keys and service/rule names remain untouched
    expect(screen.getByText('container.cluster_cpu_percent')).toBeTruthy()
    expect(screen.getByText('pg.cache_hit_ratio')).toBeTruthy()
    expect(screen.getByText('primary-pg')).toBeTruthy()
    expect(screen.getByText('High cache miss')).toBeTruthy()
    expect(view.container.textContent).toContain('最近接收于')
    expect(view.container.textContent).toContain('< 90.0%')

    // Switch back: zh-CN -> en
    await act(async () => {
      fireEvent.click(screen.getByTestId('switch-en'))
    })
    await waitFor(() => {
      expect(screen.getByText('Overview')).toBeTruthy()
      expect(screen.getByText('CPU (cores, busiest member)')).toBeTruthy()
      expect(screen.getByText('1.50 / 2 cores')).toBeTruthy()
      expect(
        screen.getAllByText('Cache hit ratio (last 15 min, all databases)')
          .length
      ).toBeGreaterThanOrEqual(2)
      expect(screen.getByText('Alert rules')).toBeTruthy()
      expect(screen.getByText('Warning')).toBeTruthy()
      expect(screen.getByText('OK')).toBeTruthy()
    })
    expect(screen.getByText('container.cluster_cpu_percent')).toBeTruthy()
    expect(screen.getByText('pg.cache_hit_ratio')).toBeTruthy()
  })

  test('MonitoringCard updates tiles, chart title, range buttons, and inline alert threshold editing across en -> zh-CN -> en without losing input', async () => {
    setupMonitoringMocks()
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <LocaleSwitcher />
          <MemoryRouter>
            <MonitoringCard
              serviceId={3}
              engine="postgres"
              metricsEnabled
              cluster
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Initial English card
    expect(await screen.findByText('1.50 / 2 cores')).toBeTruthy()
    expect(view.container.textContent).toContain('Monitoring')
    expect(
      await screen.findByText('Cache hit ratio (last 15 min, all databases)')
    ).toBeTruthy()

    // Open Alert rules and begin inline editing threshold
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Alert rules' }))
    })
    const thresholdBtn = await screen.findByRole('button', { name: '< 0.9' })
    await act(async () => {
      fireEvent.click(thresholdBtn)
    })
    const editInput = await screen.findByRole('spinbutton', {
      name: 'Threshold for High cache miss',
    })
    await act(async () => {
      fireEvent.change(editInput, { target: { value: '0.85' } })
    })

    // Switch live: en -> zh-CN while inline threshold input is active
    await act(async () => {
      fireEvent.click(screen.getByTestId('switch-zh'))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain('监控指标')
      expect(view.container.textContent).toContain('最近接收于')
      expect(screen.getByText('1.50 / 2 核')).toBeTruthy()
      expect(
        screen.getByText('缓存命中率（近 15 分钟，全部数据库）')
      ).toBeTruthy()
      expect(screen.getByText('告警规则')).toBeTruthy()
      expect(screen.getByText('1 小时')).toBeTruthy()
    })
    const editInputZh = screen.getByRole('spinbutton', {
      name: 'High cache miss 的阈值',
    })
    expect((editInputZh as HTMLInputElement).value).toBe('0.85')
    expect(screen.getByText('pg.cache_hit_ratio')).toBeTruthy()

    // Switch back: zh-CN -> en
    await act(async () => {
      fireEvent.click(screen.getByTestId('switch-en'))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain('Monitoring')
      expect(view.container.textContent).toContain('last received')
      expect(screen.getByText('1.50 / 2 cores')).toBeTruthy()
      expect(screen.getByText('Alert rules')).toBeTruthy()
    })
    const editInputEn = screen.getByRole('spinbutton', {
      name: 'Threshold for High cache miss',
    })
    expect((editInputEn as HTMLInputElement).value).toBe('0.85')
  })

  test('helper modules and chart tick/tooltip formatters honor locale and keep English defaults when t is omitted', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

    // Chart tick & tooltip formatters
    const sampleTs = Date.UTC(2026, 8, 17, 15, 4, 0)
    expect(createChartTickFormatter('en')(sampleTs)).toBe(
      new Date(sampleTs).toLocaleTimeString('en', {
        hour: '2-digit',
        minute: '2-digit',
      })
    )
    expect(createChartTickFormatter('zh-CN')(sampleTs)).toBe(
      new Date(sampleTs).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    )
    expect(createChartTooltipLabelFormatter('en')(sampleTs)).toBe(
      new Date(sampleTs).toLocaleString('en', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    )
    expect(createChartTooltipLabelFormatter('zh-CN')(sampleTs)).toBe(
      new Date(sampleTs).toLocaleString('zh-CN', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    )
    // Two points within the same minute with different seconds must stay distinguishable
    const sampleTsLaterInSameMinute = Date.UTC(2026, 3, 15, 14, 30, 45)
    expect(
      createChartTooltipLabelFormatter('en')(sampleTsLaterInSameMinute)
    ).not.toBe(createChartTooltipLabelFormatter('en')(sampleTs))
    expect(
      createChartTooltipLabelFormatter('zh-CN')(sampleTsLaterInSameMinute)
    ).not.toBe(createChartTooltipLabelFormatter('zh-CN')(sampleTs))

    // container-cpu helpers
    expect(containerCpuMetricLabel(CONTAINER_CPU_METRIC)).toBe('CPU (cores)')
    expect(containerCpuMetricLabel(CONTAINER_CPU_METRIC, zhT)).toBe(
      'CPU（核数）'
    )
    expect(containerCpuMetricLabel(CONTAINER_CPU_UTILIZATION_METRIC, zhT)).toBe(
      'CPU（占上限或宿主机百分比）'
    )
    expect(containerCpuMetricLabel(CONTAINER_CLUSTER_CPU_METRIC, zhT)).toBe(
      'CPU（核数，最高负载成员）'
    )
    expect(
      containerCpuTileText(
        (m) =>
          m === CONTAINER_CPU_METRIC
            ? 150
            : m === CONTAINER_CPU_LIMIT_METRIC
              ? 4
              : undefined,
        false,
        zhT
      )
    ).toBe('1.50 / 4 核')
    expect(formatContainerCpuMetric(CONTAINER_CPU_LIMIT_METRIC, 0, zhT)).toBe(
      '无限制'
    )
    expect(formatContainerCpuMetric(CONTAINER_CPU_LIMIT_METRIC, 2, zhT)).toBe(
      '2 核'
    )

    // pg-cache-hit helpers
    expect(pgCacheHitRatioLabel()).toBe('Cache hit ratio (last 15 min)')
    expect(pgCacheHitRatioLabel(zhT)).toBe('缓存命中率（近 15 分钟）')
    expect(pgCacheHitRatioScopedLabel('all', zhT)).toBe(
      '缓存命中率（近 15 分钟，全部数据库）'
    )
    expect(pgCacheHitRatioScopedLabel({ database: 'analytics' }, zhT)).toBe(
      '缓存命中率（近 15 分钟，analytics）'
    )
    expect(
      pgCacheHitRatioDescription({ database: 'analytics' }, zhT)
    ).toContain('数据库 analytics')

    // mariadb-metrics helpers
    expect(formatFlagValue(1)).toBe('Yes')
    expect(formatFlagValue(0)).toBe('No')
    expect(formatFlagValue(1, zhT)).toBe('是')
    expect(formatFlagValue(0, zhT)).toBe('否')
    expect(getMariadbMetricGroups(zhT)[0]?.title).toBe('连接')
    expect(getMariadbMetricLabel('mariadb.buffer_pool_hit_ratio', zhT)).toBe(
      '缓冲池命中率'
    )

    // mysql-metrics helpers
    expect(getMysqlMetricGroups(zhT)[0]?.title).toBe('连接')
    expect(getMysqlMetricLabel('mysql.buffer_pool_hit_ratio', zhT)).toBe(
      '缓冲池命中率'
    )

    // wodenbase-metrics helpers
    expect(getWodenbaseMetricGroups(zhT)[3]?.title).toBe('受控内存与缓冲池')
    expect(
      getWodenbaseMetricLabel('wodenbase.controlled_memory_usage_ratio', zhT)
    ).toBe('受控内存使用率')
    expect(
      getWodenbaseMetricLabel('wodenbase.buffer_pool_vector_bytes', zhT)
    ).toBe('缓冲池向量页')
    expect(
      getWodenbaseMetricLabel('wodenbase.buffer_pool_zone_map_bytes', zhT)
    ).toBe('缓冲池 Zone Map 页')

    // telemetry-freshness helper
    expect(
      telemetryFreshnessSummary('postgres', ['pg.connections'], '5秒前', zhT)
    ).toBe('最近接收于 5秒前')
    expect(
      telemetryFreshnessSummary(
        'rustfs',
        ['rustfs_cluster_buckets_total'],
        '5秒前',
        zhT
      )
    ).toBe('已收到 RustFS 应用指标 · 遥测数据接收于 5秒前')

    // service-alert-comparator helper keeps protocol symbols intact
    const zhComparators = getServiceAlertComparatorOptions(zhT)
    expect(zhComparators.map((c) => c.value)).toEqual(['>', '>=', '<', '<='])
    expect(zhComparators.map((c) => c.label)).toEqual([
      '> 大于',
      '≥ 大于或等于',
      '< 小于',
      '≤ 小于或等于',
    ])
  })

  test('renders independent mysql.* and wodenbase.* views with proper byte, ratio, and flag formatting', async () => {
    const recentIso = new Date(Date.now() - 8_000).toISOString()
    mockApi({
      'GET /external-services/7': () =>
        jsonResponse({
          service: {
            id: 7,
            name: 'wb-primary',
            service_type: 'wodenbase',
            topology: 'standalone',
          },
          current_parameters: {},
        }),
      'GET /external-services/7/metrics/latest': () =>
        jsonResponse({
          'wodenbase.connections': 9,
          'wodenbase.queries_total': 1234,
          'wodenbase.buffer_pool_hit_ratio': 0.964,
          'wodenbase.controlled_memory_bytes': 2 * 1024 * 1024 * 1024,
          'wodenbase.controlled_memory_usage_ratio': 0.625,
          'wodenbase.buffer_pool_vector_bytes': 128 * 1024 * 1024,
          'wodenbase.buffer_pool_zone_map_bytes': 16 * 1024 * 1024,
          'wodenbase.database_size_bytes': 512 * 1024 * 1024,
        }),
      'GET /external-services/7/metrics/status': () =>
        jsonResponse({ last_received_at: recentIso }),
      'GET /external-services/7/metrics': () =>
        jsonResponse([
          { time: '2026-09-17T15:00:00Z', value: 7 },
          { time: '2026-09-17T15:05:00Z', value: 9 },
        ]),
      'GET /external-services/7/metrics/by-database': () =>
        jsonResponse({
          databases: [
            {
              database: 'app_wb',
              metrics: {
                'wodenbase.database_size_bytes': 512 * 1024 * 1024,
                'wodenbase.tables': 12,
              },
            },
          ],
        }),
      'GET /external-services/7/metrics/alert-rules': () => jsonResponse([]),
    })

    const wbView = render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <BreadcrumbProvider>
            <MemoryRouter initialEntries={['/storage/7/monitoring']}>
              <Routes>
                <Route
                  path="/storage/:id/monitoring"
                  element={<ServiceMonitoring />}
                />
              </Routes>
            </MemoryRouter>
          </BreadcrumbProvider>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await screen.findByText('受控内存与缓冲池')).toBeTruthy()
    expect(screen.getByText('wodenbase.connections')).toBeTruthy()
    expect(screen.getByText('62.5%')).toBeTruthy()
    expect(screen.getAllByText('96.4%').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('缓冲池向量页')).toBeTruthy()
    expect(screen.getByText('缓冲池 Zone Map 页')).toBeTruthy()
    expect(wbView.container.textContent).toContain('2 GB')
    expect(wbView.container.textContent).toContain('128 MB')
    expect(wbView.container.textContent).toContain('16 MB')

    cleanup()

    mockApi({
      'GET /external-services/8': () =>
        jsonResponse({
          service: {
            id: 8,
            name: 'mysql-primary',
            service_type: 'mysql',
            topology: 'standalone',
          },
          current_parameters: {},
        }),
      'GET /external-services/8/metrics/latest': () =>
        jsonResponse({
          'mysql.connections': 11,
          'mysql.connections_used_ratio': 0.25,
          'mysql.buffer_pool_hit_ratio': 0.992,
          'mysql.queries_total': 450,
          'mysql.database_size_bytes': 64 * 1024 * 1024,
          'mysql.replica_io_running': 1,
          'mysql.replica_sql_running': 0,
        }),
      'GET /external-services/8/metrics/status': () =>
        jsonResponse({ last_received_at: recentIso }),
      'GET /external-services/8/metrics': () =>
        jsonResponse([
          { time: '2026-09-17T15:00:00Z', value: 4 },
          { time: '2026-09-17T15:05:00Z', value: 5 },
        ]),
      'GET /external-services/8/metrics/by-database': () =>
        jsonResponse({ databases: [] }),
      'GET /external-services/8/metrics/alert-rules': () => jsonResponse([]),
    })

    const mysqlCard = render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <MemoryRouter>
            <MonitoringCard serviceId={8} engine="mysql" metricsEnabled />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await screen.findByText('25.0%')).toBeTruthy()
    expect(screen.getByText('99.2%')).toBeTruthy()
    expect(screen.getByText('450')).toBeTruthy()
    expect(mysqlCard.container.textContent).toContain('64 MB')

    cleanup()

    render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <BreadcrumbProvider>
            <MemoryRouter initialEntries={['/storage/8/monitoring']}>
              <Routes>
                <Route
                  path="/storage/:id/monitoring"
                  element={<ServiceMonitoring />}
                />
              </Routes>
            </MemoryRouter>
          </BreadcrumbProvider>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await screen.findByText('mysql.connections')).toBeTruthy()
    expect(screen.getByText('副本 I/O 线程')).toBeTruthy()
    expect(screen.getByText('是')).toBeTruthy()
    expect(screen.getByText('副本 SQL 线程')).toBeTruthy()
    expect(screen.getByText('否')).toBeTruthy()
  })
})
