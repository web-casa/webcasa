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
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster, toast } from 'sonner'
import type {
  NodeCreateAlertRuleRequest,
  NodeDiskHealthResponse,
  NotificationPreferencesResponse,
  ServiceAlertRuleResponse,
} from '@/api/client'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  ALERTABLE_NODE_METRICS,
  NODE_ALERT_COMPARATORS,
  NODE_ALERT_METRIC_LABELS,
  NODE_ALERT_SEVERITIES,
  RECOMMENDED_NODE_ALERTS,
  defaultRuleName,
  getNodeAlertMetricLabel,
  getNodeAlertSeverityLabel,
} from '@/lib/node-alert-rules'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { AddNodeAlertRuleDialog } from './AddNodeAlertRuleDialog'
import { AlertRulesManagement } from './AlertRulesManagement'
import { DiskHealthCard } from './DiskHealthCard'
import { MonitoringSettings } from './MonitoringSettings'
import { NoNodeSamplesState } from './NoNodeSamplesState'
import { NodeAlertRules } from './NodeAlertRules'
import { RecoveryActionDialog } from './RecoveryActionDialog'
import { describeDrive, summarize } from './disk-health'
import {
  MONITORING_SECTIONS,
  getMonitoringSections,
  monitoringSectionLabel,
} from './monitoring-sections'

installBrowserWindow()

afterEach(() => {
  cleanup()
  toast.dismiss()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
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
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

const zhT: TranslateFn = (key, vars) => translate('zh-CN', key, vars)
const enT: TranslateFn = (key, vars) => translate('en', key, vars)

const PREFERENCES = {
  backup_failures_enabled: true,
  backup_successes_enabled: false,
  batch_similar_notifications: false,
  build_errors_enabled: true,
  deployment_failures_enabled: true,
  digest_sections: {
    performance: true,
    deployments: true,
    errors: true,
    funnels: true,
    projects: true,
  },
  digest_send_day: 'monday',
  digest_send_time: '09:00',
  dns_changes_enabled: false,
  domain_expiration_enabled: true,
  email_enabled: true,
  error_threshold: 10,
  error_time_window: 5,
  load_balancer_issues_enabled: false,
  minimum_severity: 'warning',
  retention_policy_violations_enabled: false,
  route_downtime_enabled: false,
  runtime_errors_enabled: true,
  slack_enabled: false,
  ssl_days_before_expiration: 30,
  ssl_expiration_enabled: true,
  weekly_digest_enabled: true,
} as unknown as NotificationPreferencesResponse

describe('disk-health.ts i18n helpers', () => {
  const degradedHealth: NodeDiskHealthResponse = {
    reported: true,
    stale: false,
    raid_arrays: [
      { name: 'md0', degraded: true, devices_failed: 1, devices_active: 1 },
      { name: 'md1', degraded: false, devices_failed: 0, devices_active: 2 },
    ],
    drives_detected: 3,
    drives_read: 2,
    drives: [
      {
        device: '/dev/nvme0n1',
        wear_percent: 85.2,
        media_errors: 1200,
        bytes_written: 15_000_000_000,
      },
    ],
    reason: null,
  } as unknown as NodeDiskHealthResponse

  test('summarize and describeDrive default to explicit English and localize in zh-CN', () => {
    expect(summarize(degradedHealth)).toBe(
      '1 of 2 RAID arrays degraded · 2 of 3 drives read'
    )
    expect(summarize(degradedHealth, zhT, 'zh-CN')).toBe(
      '2 个 RAID 阵列中有 1 个降级 · 已读取 2 / 3 块磁盘'
    )

    expect(describeDrive(degradedHealth.drives[0])).toBe(
      '85% worn · 1,200 media errors · 15.0 GB written'
    )
    expect(describeDrive(degradedHealth.drives[0], zhT, 'zh-CN')).toBe(
      '损耗 85% · 1,200 个介质错误 · 已写入 15.0 GB'
    )

    expect(
      describeDrive({
        device: '/dev/sda',
        wear_percent: null,
        media_errors: 1,
        bytes_written: null,
      } as unknown as NodeDiskHealthResponse['drives'][number])
    ).toBe('1 media error')

    expect(
      describeDrive(
        {
          device: '/dev/sdb',
          wear_percent: null,
          media_errors: null,
          bytes_written: null,
        } as unknown as NodeDiskHealthResponse['drives'][number],
        zhT,
        'zh-CN'
      )
    ).toBe('无 SMART 数据')

    expect(
      summarize(
        {
          reported: false,
          stale: false,
          raid_arrays: [],
          drives_detected: 0,
          drives_read: 0,
          drives: [],
          reason: null,
        } as unknown as NodeDiskHealthResponse,
        zhT,
        'zh-CN'
      )
    ).toBe('未上报')
  })
})

describe('monitoring-sections.ts i18n helpers', () => {
  test('matches Monitoring.tsx zh-CN section terminology while keeping English defaults', () => {
    expect(MONITORING_SECTIONS.map((s) => s.label)).toEqual([
      'Alarms',
      'Rules',
      'Events',
      'Preferences',
    ])
    expect(getMonitoringSections(zhT).map((s) => s.label)).toEqual([
      '告警记录',
      '告警规则',
      '事件开关',
      '通知偏好',
    ])
    expect(monitoringSectionLabel('server')).toBe('Server')
    expect(monitoringSectionLabel('server', zhT)).toBe('服务器监控')
    expect(monitoringSectionLabel('notifications', enT)).toBe('Preferences')
    expect(monitoringSectionLabel('notifications', zhT)).toBe('通知偏好')
    expect(monitoringSectionLabel('unknown', zhT)).toBeUndefined()
  })
})

describe('DiskHealthCard live locale switching', () => {
  test('switches en -> zh-CN -> en while keeping device paths, RAID names, and backend reason intact', async () => {
    mockApi({
      'GET /nodes/1/metrics/disk-health': () =>
        jsonResponse({
          reported: true,
          stale: false,
          raid_arrays: [
            {
              name: 'md0',
              degraded: true,
              devices_failed: 1,
              devices_active: 1,
            },
          ],
          drives_detected: 1,
          drives_read: 1,
          drives: [
            {
              device: '/dev/nvme0n1',
              wear_percent: 84,
              media_errors: 1200,
              bytes_written: 15_000_000_000,
            },
          ],
          reason: 'smartctl reported warning',
        }),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <LocaleControls />
          <DiskHealthCard nodeId={1} />
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Disk health')
      expect(view.container.textContent).toContain(
        '1 of 1 RAID array degraded · 1 of 1 drive read'
      )
      expect(view.container.textContent).toContain('/dev/nvme0n1')
      expect(view.container.textContent).toContain('md0')
      expect(view.container.textContent).toContain('1,200 media errors')
      expect(view.container.textContent).toContain('smartctl reported warning')
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('磁盘健康')
    expect(view.container.textContent).toContain(
      '1 个 RAID 阵列中有 1 个降级 · 已读取 1 / 1 块磁盘'
    )
    expect(view.container.textContent).toContain(
      '已降级 · 1 个成员盘缺失或故障'
    )
    expect(view.container.textContent).toContain(
      '损耗 84% · 1,200 个介质错误 · 已写入 15.0 GB'
    )
    expect(view.container.textContent).toContain('/dev/nvme0n1')
    expect(view.container.textContent).toContain('md0')
    expect(view.container.textContent).toContain('smartctl reported warning')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Disk health')
    expect(view.container.textContent).toContain('1,200 media errors')
  })
})

describe('NoNodeSamplesState live locale switching', () => {
  test('switches en -> zh-CN -> en for control-plane and worker states', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LocaleControls />
          <NoNodeSamplesState
            range="6h"
            scrapeInterval={30}
            settingsPath="/settings/metrics-monitoring"
          />
          <NoNodeSamplesState
            range="1h"
            scrapeInterval={30}
            settingsPath="/settings/metrics-monitoring"
            nodeKind="worker"
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.container.textContent).toContain(
      'No server samples in this window'
    )
    expect(view.container.textContent).toContain(
      'No worker samples in this window'
    )
    expect(view.container.textContent).toContain('Metrics monitoring settings')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain(
      '当前时间窗口内暂无服务器采样数据'
    )
    expect(view.container.textContent).toContain(
      '当前时间窗口内暂无工作节点采样数据'
    )
    expect(view.container.textContent).toContain('指标监控设置')
    expect(view.container.textContent).toContain('webcasa serve')
    expect(view.container.textContent).toContain('webcasa agent')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'No server samples in this window'
    )
    expect(view.container.textContent).toContain('Metrics monitoring settings')
  })
})

describe('RecoveryActionDialog live locale switching', () => {
  test('switches en -> zh-CN -> en for redeploy, rollback, and restart_container', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <LocaleControls />
          <RecoveryActionDialog
            action={{
              kind: 'restart_container',
              projectId: 1,
              environmentId: 2,
              containerId: 'c-1',
              containerName: 'web-prod-1',
            }}
            onClose={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(document.body.textContent).toContain('Restart web-prod-1?')
    expect(document.body.textContent).toContain('Cancel')
    expect(document.body.textContent).toContain('Restart')

    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(document.body.textContent).toContain('确认重启容器 web-prod-1？')
    expect(document.body.textContent).toContain('取消')
    expect(document.body.textContent).toContain('重启')

    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    expect(document.body.textContent).toContain('Restart web-prod-1?')

    // Also verify redeploy and rollback copy in zh-CN
    view.rerender(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <LocaleControls />
          <RecoveryActionDialog
            action={{
              kind: 'redeploy',
              projectId: 1,
              sourceType: 'git',
              deploymentId: 42,
            }}
            onClose={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(document.body.textContent).toContain('Redeploy #42?')
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(document.body.textContent).toContain('确认重新部署 #42？')
    expect(document.body.textContent).toContain('重新部署')

    view.rerender(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <LocaleControls />
          <RecoveryActionDialog
            action={{
              kind: 'rollback',
              projectId: 1,
              targetDeploymentId: 37,
              targetIsLive: true,
            }}
            onClose={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )
    expect(document.body.textContent).toContain('确认回滚至 #37？')
    expect(document.body.textContent).toContain('#37 当前仍在承接流量')
  })
})

describe('AlertRulesManagement live locale switching', () => {
  test('switches en -> zh-CN -> en while keeping rule name and protocol filter tag intact', async () => {
    mockApi({
      'GET /projects/7/error-alert-rules': () =>
        jsonResponse([
          {
            id: 11,
            project_id: 7,
            name: 'Checkout spike',
            enabled: true,
            trigger_type: 'frequency',
            trigger_config: { count: 50, window_minutes: 5 },
            cooldown_minutes: 15,
            notification_priority: 'Critical',
            error_level_filter: 'error',
          },
        ]),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <LocaleControls />
            <AlertRulesManagement projectId={7} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Error alerts')
      expect(view.container.textContent).toContain('Checkout spike')
      expect(view.container.textContent).toContain('Frequency')
      expect(view.container.textContent).toContain('Critical')
      expect(view.container.textContent).toContain('Cooldown: 15 min')
      expect(view.container.textContent).toContain(
        'Threshold: 50 events / 5 min'
      )
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('错误告警')
    expect(view.container.textContent).toContain('Checkout spike')
    expect(view.container.textContent).toContain('发生频率')
    expect(view.container.textContent).toContain('严重')
    expect(view.container.textContent).toContain('error')
    expect(view.container.textContent).toContain('冷却时间：15 分钟')
    expect(view.container.textContent).toContain('阈值：50 次事件 / 5 分钟')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Error alerts')
    expect(view.container.textContent).toContain('Cooldown: 15 min')
  })
})

describe('NodeAlertRules & AddNodeAlertRuleDialog live locale switching and protocol isolation', () => {
  test('NodeAlertRules switches en -> zh-CN -> en without translating rule names or units', async () => {
    const rules: ServiceAlertRuleResponse[] = [
      {
        id: 1,
        name: 'Proxy 5xx spike',
        metric_name: 'proxy.error_rate_percent',
        comparator: '>',
        threshold: 5,
        for_duration_secs: 300,
        severity: 'critical',
        enabled: true,
      } as unknown as ServiceAlertRuleResponse,
      {
        id: 2,
        name: 'High system FDs',
        metric_name: 'node.fd_percent',
        comparator: '>=',
        threshold: 85,
        for_duration_secs: 600,
        severity: 'warning',
        enabled: false,
      } as unknown as ServiceAlertRuleResponse,
    ]

    mockApi({
      'GET /nodes/0/metrics/alert-rules': () => jsonResponse(rules),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <LocaleControls />
          <NodeAlertRules nodeId={0} />
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Platform alert rules')
      expect(view.container.textContent).toContain('Proxy 5xx rate')
      expect(view.container.textContent).toContain(
        'System file descriptors in use'
      )
      expect(view.container.textContent).toContain('Proxy 5xx spike')
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('平台告警规则')
    expect(view.container.textContent).toContain('代理 5xx 错误率')
    expect(view.container.textContent).toContain('系统文件描述符使用率')
    expect(view.container.textContent).toContain('严重')
    expect(view.container.textContent).toContain('警告')
    expect(view.container.textContent).toContain('Proxy 5xx spike')
    expect(view.container.textContent).toContain('%')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Platform alert rules')
    expect(view.container.textContent).toContain('Proxy 5xx rate')
  })

  test('AddNodeAlertRuleDialog preserves draft, re-translates client errors, and keeps protocol payload clean', async () => {
    // Verify protocol constants and default rule names remain unpolluted English values.
    expect(ALERTABLE_NODE_METRICS).toEqual([
      'node.cpu_percent',
      'node.memory_percent',
      'node.disk_percent',
    ])
    expect(NODE_ALERT_COMPARATORS).toEqual(['>', '>=', '<', '<='])
    expect(NODE_ALERT_SEVERITIES).toEqual(['warning', 'critical'])
    expect(NODE_ALERT_METRIC_LABELS['node.cpu_percent']).toBe('CPU usage')
    expect(defaultRuleName('node.cpu_percent')).toBe('High cpu usage')
    expect(RECOMMENDED_NODE_ALERTS.map((r) => r.name)).toEqual([
      'High CPU usage',
      'High memory usage',
      'Disk nearly full',
    ])
    expect(getNodeAlertMetricLabel('node.cpu_percent', zhT)).toBe('CPU 使用率')
    expect(getNodeAlertSeverityLabel('warning', zhT)).toBe('警告')
    expect(getNodeAlertSeverityLabel('critical', zhT)).toBe('严重')

    const submitted: NodeCreateAlertRuleRequest[] = []

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <AddNodeAlertRuleDialog
          open
          onOpenChange={() => {}}
          availableMetrics={['node.cpu_percent', 'node.memory_percent']}
          subject="this worker"
          isPending={false}
          onSubmit={(body) => submitted.push(body)}
        />
      </I18nProvider>
    )

    expect(document.body.textContent).toContain('Add an alert rule')

    // Enter an invalid threshold (> 100) and custom rule name draft.
    const nameInput = view.getByLabelText('Name') as HTMLInputElement
    const thresholdInput = view.getByLabelText(
      'Threshold (%)'
    ) as HTMLInputElement
    const formEl = nameInput.closest('form')!

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Custom CPU draft' } })
      fireEvent.change(thresholdInput, { target: { value: '150' } })
    })

    await act(async () => {
      fireEvent.submit(formEl)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('Must be between 0 and 100')
    })

    // Switch to zh-CN while open: draft stays intact and validation error re-translates.
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('添加告警规则')
      expect(document.body.textContent).toContain('必须介于 0 到 100 之间')
    })
    expect((view.getByLabelText('名称') as HTMLInputElement).value).toBe(
      'Custom CPU draft'
    )
    expect((view.getByLabelText('阈值 (%)') as HTMLInputElement).value).toBe(
      '150'
    )

    // Switch back to en: error re-translates back to English and draft stays intact.
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('Must be between 0 and 100')
    })
    expect((view.getByLabelText('Name') as HTMLInputElement).value).toBe(
      'Custom CPU draft'
    )

    // Switch to zh-CN, fix threshold to 88, and submit: payload must carry pure protocol values.
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    await act(async () => {
      fireEvent.change(view.getByLabelText('阈值 (%)'), {
        target: { value: '88' },
      })
    })
    await act(async () => {
      fireEvent.submit(formEl)
    })

    await waitFor(() => {
      expect(submitted).toHaveLength(1)
    })
    expect(submitted[0]).toEqual({
      name: 'Custom CPU draft',
      metric_name: 'node.cpu_percent',
      comparator: '>',
      threshold: 88,
      severity: 'warning',
      for_duration_secs: 300,
      enabled: true,
    })
  })
})

describe('MonitoringSettings live locale switching', () => {
  test('switches en -> zh-CN -> en, keeps form draft, and re-translates nested client validation errors', async () => {
    mockApi({
      'GET /notification-preferences': () => jsonResponse(PREFERENCES),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/monitoring/alerts']}>
            <LocaleControls />
            <Routes>
              <Route
                path="/monitoring/:section"
                element={<MonitoringSettings />}
              />
            </Routes>
            <Toaster />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Events')
      expect(view.container.textContent).toContain('Service health')
      expect(view.container.textContent).toContain('Domain monitoring')
    })

    // Enter invalid value (0 < min 1) in nested runtimeErrors.errorThreshold and submit.
    const thresholdInput = view.getByLabelText(
      'Error Threshold (per minute)'
    ) as HTMLInputElement
    await act(async () => {
      fireEvent.change(thresholdInput, { target: { value: '0' } })
    })
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Save service alerts' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Must be at least 1')
    })

    // Switch to zh-CN: nested error re-translates and draft value "0" is preserved.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('事件开关')
      expect(view.container.textContent).toContain('服务健康')
      expect(view.container.textContent).toContain('域名监控')
      expect(view.container.textContent).toContain('不能小于 1')
    })
    expect(
      (view.getByLabelText('错误阈值（每分钟）') as HTMLInputElement).value
    ).toBe('0')

    // Switch back to en: error re-translates back and draft stays preserved.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Events')
      expect(view.container.textContent).toContain('Must be at least 1')
    })
    expect(
      (view.getByLabelText('Error Threshold (per minute)') as HTMLInputElement)
        .value
    ).toBe('0')
  })

  test('switches notifications (delivery preferences + weekly digest) en -> zh-CN -> en', async () => {
    mockApi({
      'GET /notification-preferences': () => jsonResponse(PREFERENCES),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/monitoring/notifications']}>
            <LocaleControls />
            <Routes>
              <Route
                path="/monitoring/:section"
                element={<MonitoringSettings />}
              />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Preferences')
      expect(view.container.textContent).toContain('Delivery preferences')
      expect(view.container.textContent).toContain('Weekly digest')
      expect(view.container.textContent).toContain('Save preferences')
      expect(view.container.textContent).toContain('Save digest')
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('通知偏好')
    expect(view.container.textContent).toContain('通知投递偏好')
    expect(view.container.textContent).toContain('每周摘要')
    expect(view.container.textContent).toContain('保存偏好设置')
    expect(view.container.textContent).toContain('保存摘要设置')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Preferences')
    expect(view.container.textContent).toContain('Delivery preferences')
  })
})
