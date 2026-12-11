// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import {
  getClusterHealthQueryKey,
  getExternalServiceBackupCapabilityQueryKey,
  getNotificationDeliveryCoverageQueryKey,
  getRestoredDatabasesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ClusterHealthReportResponse,
  ExternalServiceBackupCapabilityResponse,
  NotificationDeliveryCoverageResponse,
  PostgresWalHealth,
  RestoredDatabasesReport,
  ServiceReadiness,
} from '@/api/client/types.gen'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  translate,
  useI18n,
} from '@/i18n'
import {
  serviceFailureSummary,
  type ServiceHealthResponse,
} from '@/lib/service-health'
import { serviceRestoreRunsQuery } from '@/pages/service-restore/restore-queries'
import { installBrowserWindow } from '@/test/dom'
import { ClusterHealthPanel } from './ClusterHealthPanel'
import {
  RestoredDatabasesPanel,
  RestoredDatabasesView,
} from './RestoredDatabasesPanel'
import { ServiceHealthCard } from './ServiceHealthCard'
import { ServiceReadinessPanel } from './ServiceReadinessPanel'
import { WalHealthPanel } from './WalHealthPanel'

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
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
    </div>
  )
}

describe('Phase 4C-2 Slice 4 i18n live switching', () => {
  test('WalHealthPanel switches en -> zh-CN -> en while preserving WAL segment, slot name, and SQL commands', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()

    const walSegment = '000000010000000A000000F4'
    const slotName = 'replica_slot_eu_01'
    const walSnapshot: PostgresWalHealth = {
      archive_mode: 'on',
      archive_command: 'wal-g wal-push %p',
      archive_backlog: 3,
      archive_oldest_ready_age_secs: 600,
      archive_status_unreadable: false,
      archiver_last_archived_at: '2026-10-12T11:50:15Z',
      archiver_last_failed_at: '2026-10-12T12:00:45Z',
      archiver_last_failed_wal: walSegment,
      pg_wal_bytes: 2_147_483_648,
      max_wal_size_bytes: 1_073_741_824,
      oldest_wal_age_secs: 7200,
      stale_slots: [],
      probed_at: '2026-10-12T12:01:00Z',
      warnings: [
        {
          kind: 'archive_failing',
          last_failed_wal: walSegment,
          last_archived_at: '2026-10-12T11:50:15Z',
        },
        {
          kind: 'stale_slot',
          slot_name: slotName,
          retained_bytes: 536_870_912,
          active: false,
        },
      ],
    }

    const capability: ExternalServiceBackupCapabilityResponse = {
      artifact: 'walg_repository',
      cloud_backup_compatible: true,
      engine: 'postgres',
      verified: true,
      wal_g_installed: true,
    }
    const coverage: NotificationDeliveryCoverageResponse = {
      cloud_delivery: false,
      configured: false,
      provider_ids: [],
      route_ids: [],
      severity: 'critical',
      setup_path: '/settings/notifications/new',
    }

    queryClient.setQueryData(['wal-health', 7], { wal_health: walSnapshot })
    queryClient.setQueryData(
      getExternalServiceBackupCapabilityQueryKey({ path: { id: 7 } }),
      capability
    )
    queryClient.setQueryData(
      getNotificationDeliveryCoverageQueryKey({
        query: { severity: 'critical' },
      }),
      coverage
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/storage/7']}>
          <I18nProvider>
            <LanguageControls />
            <WalHealthPanel serviceId={7} serviceType="postgres" />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toContain('WAL is filling disk')
    expect(view.container.textContent).toContain(
      `WAL archiving is failing at segment ${walSegment}`
    )
    expect(view.container.textContent).toContain('Test archive target')
    expect(view.container.textContent).toContain(
      `SELECT pg_drop_replication_slot('${slotName}');`
    )

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('WAL 正在占满磁盘')
    expect(view.container.textContent).toContain(
      `WAL 归档在分段 ${walSegment} 处失败`
    )
    expect(view.container.textContent).toContain('测试归档目标')
    expect(view.container.textContent).toContain('归档告警目前不会通知任何人')
    expect(view.container.textContent).toContain(walSegment)
    expect(view.container.textContent).toContain(slotName)
    expect(view.container.textContent).toContain(
      `SELECT pg_drop_replication_slot('${slotName}');`
    )

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('WAL is filling disk')
    expect(view.container.textContent).toContain('Test archive target')
    expect(view.container.textContent).toContain(walSegment)
  })

  test('ServiceReadinessPanel reuses Step 0 readiness helpers across en -> zh-CN -> en', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const failedReadiness: ServiceReadiness = {
      phase: 'failed',
      deadline_secs: 180,
      started_at: '2026-10-12T12:00:00Z',
      restart_count: 3,
      failure: {
        kind: 'store_init_failed',
        reason: 'S3 backend bucket bootstrap returned HTTP 500',
        log_excerpt: ['level=error msg="failed to format volume /data"'],
        next_actions: ['view_logs', 'retry', 'recreate_with_fresh_volumes'],
      },
    }

    const view = render(
      <MemoryRouter>
        <I18nProvider>
          <LanguageControls />
          <ServiceReadinessPanel
            serviceId={7}
            status="failed"
            readiness={failedReadiness}
            onRetry={() => {}}
            onTryAnotherImage={() => {}}
            onRecreate={() => {}}
          />
        </I18nProvider>
      </MemoryRouter>
    )

    expect(view.container.textContent).toContain(
      'Initialization failed: Storage initialization failed'
    )
    expect(view.container.textContent).toContain('From the container logs')
    expect(view.container.textContent).toContain('Read the logs')
    expect(view.container.textContent).toContain('Recreate with fresh volumes')
    expect(view.container.textContent).toContain(
      'level=error msg="failed to format volume /data"'
    )

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('初始化失败：存储初始化失败')
    expect(view.container.textContent).toContain('来自容器日志')
    expect(view.container.textContent).toContain('查看日志')
    expect(view.container.textContent).toContain('使用全新数据卷重建')
    expect(view.container.textContent).toContain(
      'Web.Casa 未修改或删除此服务的容器及数据卷。'
    )
    expect(view.container.textContent).toContain(
      'level=error msg="failed to format volume /data"'
    )

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'Initialization failed: Storage initialization failed'
    )
    expect(view.container.textContent).toContain('Start again')
  })

  test('ServiceHealthCard and serviceFailureSummary preserve second-level timestamps across en -> zh-CN -> en', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()
    const checkIso = '2026-10-12T12:04:45Z'
    const silencedIso = '2026-10-12T15:30:55Z'

    const health: ServiceHealthResponse = {
      service_id: 7,
      status: 'down',
      uptime_24h_percent: 98.5,
      response_time_ms: 420,
      last_checked_at: checkIso,
      consecutive_failures: 4,
      last_error: 'dial tcp 10.0.0.14:5432: connection refused',
      recent_checks: [
        {
          checked_at: checkIso,
          status: 'down',
          response_time_ms: 420,
        },
      ],
      down_alert: {
        alarm_id: 99,
        alarm_status: 'firing',
        alarm_fired_at: '2026-10-12T12:00:00Z',
        alert_severity: 'critical',
        notification_destinations: 1,
        notification_setup_path: '/settings/notifications/new',
        silenced_until: silencedIso,
      },
    }

    queryClient.setQueryData(['service-health', 7], health)

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <I18nProvider>
            <LanguageControls />
            <ServiceHealthCard serviceId={7} />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    const expectedCheckEn = formatLocalizedDate(
      'en',
      checkIso,
      'dateTimeSeconds'
    )
    const expectedSilencedEn = formatLocalizedDate(
      'en',
      silencedIso,
      'dateTimeSeconds'
    )
    expect(expectedCheckEn).toContain(':45')
    expect(expectedSilencedEn).toContain(':55')

    expect(view.container.textContent).toContain('Uptime 24h')
    expect(view.container.textContent).toContain('Check now')
    expect(view.container.textContent).toContain(
      `silenced until ${expectedSilencedEn}`
    )
    expect(
      view.container.querySelector(`[title*="${expectedCheckEn}"]`)
    ).not.toBeNull()

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    const expectedCheckZh = formatLocalizedDate(
      'zh-CN',
      checkIso,
      'dateTimeSeconds'
    )
    const expectedSilencedZh = formatLocalizedDate(
      'zh-CN',
      silencedIso,
      'dateTimeSeconds'
    )
    expect(expectedCheckZh).toContain(':45')
    expect(expectedSilencedZh).toContain(':55')

    expect(view.container.textContent).toContain('24 小时可用率')
    expect(view.container.textContent).toContain('立即检查')
    expect(view.container.textContent).toContain('查看告警')
    expect(view.container.textContent).toContain(
      `通知已静默至 ${expectedSilencedZh}`
    )
    expect(
      view.container.querySelector(`[title*="${expectedCheckZh}"]`)
    ).not.toBeNull()

    // Direct helper check without custom formatTime also uses locale + dateTimeSeconds
    const zhHelperSummary = serviceFailureSummary(
      health,
      7,
      undefined,
      (key, values) => translate('zh-CN', key, values),
      'zh-CN'
    )
    expect(zhHelperSummary.alertNote).toContain(expectedSilencedZh)

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Uptime 24h')
    expect(view.container.textContent).toContain('View alarms')
    expect(view.container.textContent).toContain(expectedSilencedEn)
  })

  test('RestoredDatabasesView and RestoredDatabasesPanel preserve second-level timestamps and database names across en -> zh-CN -> en', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()
    const restoredIso = '2026-10-12T12:00:37Z'

    const report: RestoredDatabasesReport = {
      restore_run_id: 42,
      restored_at: restoredIso,
      truncated: false,
      databases: [
        {
          name: 'shop_prod_2026',
          kind: 'unused',
          usable_by_link: true,
          used_by: [],
          used_by_other_projects: false,
        },
        {
          name: 'billing_ledger',
          kind: 'linked',
          usable_by_link: true,
          used_by: [
            {
              project_id: 2,
              project_name: 'Billing',
              environment_name: 'production',
            },
          ],
          used_by_other_projects: false,
        },
      ],
      roles: [{ name: 'pg_app_owner', superuser: true }],
      missing: [
        {
          project_id: 1,
          project_name: 'Shop',
          project_slug: 'shop',
          database_provisioning_mode: 'project_environment',
          environment_name: 'production',
          environment_names: ['production', 'staging'],
          expected_database: 'shop_production',
          suggested_database: 'shop_prod_2026',
        },
      ],
    }

    queryClient.setQueryData(
      getRestoredDatabasesQueryKey({ path: { id: 7 } }),
      { report }
    )
    queryClient.setQueryData(serviceRestoreRunsQuery(7).queryKey, [])

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <I18nProvider>
            <LanguageControls />
            <RestoredDatabasesPanel serviceId={7} serviceType="postgres" />
            <RestoredDatabasesView report={report} onUse={() => {}} />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    const expectedEn = formatLocalizedDate('en', restoredIso, 'dateTimeSeconds')
    const expectedZh = formatLocalizedDate(
      'zh-CN',
      restoredIso,
      'dateTimeSeconds'
    )
    expect(expectedEn).toContain(':37')
    expect(expectedZh).toContain(':37')

    expect(view.container.textContent).toContain(
      'Restored data no linked app reads'
    )
    expect(view.container.textContent).toContain(
      'Last restore brought back 2 databases and 1 user'
    )
    expect(view.container.textContent).toContain(expectedEn)
    expect(view.container.textContent).toContain('shop_prod_2026')
    expect(view.container.textContent).toContain('shop_production')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain(
      '存在未被已关联应用读取的已恢复数据'
    )
    expect(view.container.textContent).toContain(
      '最近一次恢复还原了 2 个数据库与 1 个用户'
    )
    expect(view.container.textContent).toContain(expectedZh)
    expect(view.container.textContent).toContain('shop_prod_2026')
    expect(view.container.textContent).toContain('shop_production')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'Restored data no linked app reads'
    )
    expect(view.container.textContent).toContain(expectedEn)
    expect(view.container.textContent).toContain('shop_prod_2026')
  })

  test('ClusterHealthPanel switches en -> zh-CN -> en while keeping node names and pg_auto_failover states raw', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createStaticQueryClient()
    const report: ClusterHealthReportResponse = {
      checked_at: '2026-10-12T12:00:00Z',
      monitor_response_ms: 14,
      protection: {
        state: 'not_protected',
        detail:
          'Not yet protected: standby pg-node-02 (catchingup) is still copying.',
      },
      members: [
        {
          nodename: 'pg-node-01',
          nodehost: '10.42.0.11',
          nodeport: 5432,
          reported_state: 'primary',
          goal_state: 'primary',
          health: 1,
          seconds_since_report: 2,
          sync_state: 'sync',
          replay_lag_ms: 0,
          replication_quorum: true,
          candidate_priority: 50,
        },
        {
          nodename: 'pg-node-02',
          nodehost: '10.42.0.12',
          nodeport: 5432,
          reported_state: 'catchingup',
          goal_state: 'secondary',
          health: 1,
          seconds_since_report: 3,
          sync_state: 'async',
          replay_lag_ms: 850,
          replication_quorum: true,
          candidate_priority: 50,
        },
      ],
    }

    queryClient.setQueryData(
      getClusterHealthQueryKey({ path: { id: 7 } }),
      report
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <LanguageControls />
          <ClusterHealthPanel serviceId={7} refetchInterval={false} />
        </I18nProvider>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toContain('Cluster health')
    expect(view.container.textContent).toContain('Not yet protected')
    expect(view.container.textContent).toContain('pg-node-01')
    expect(view.container.textContent).toContain('pg-node-02')
    expect(view.container.textContent).toContain('primary')
    expect(view.container.textContent).toContain('secondary')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('集群健康')
    expect(view.container.textContent).toContain('尚未受到保护')
    expect(view.container.textContent).toContain('来自 pg_auto_failover 监控器')
    expect(view.container.textContent).toContain('pg-node-01')
    expect(view.container.textContent).toContain('pg-node-02')
    expect(view.container.textContent).toContain('primary')
    expect(view.container.textContent).toContain('secondary')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain('Cluster health')
    expect(view.container.textContent).toContain('Not yet protected')
    expect(view.container.textContent).toContain('pg-node-01')
  })
})
