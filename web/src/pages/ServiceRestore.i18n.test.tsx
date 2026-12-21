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
import type {
  RestorePlan,
  RestoreRunView,
  SourceBackupEntry,
} from '@/api/client/types.gen'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ServiceRestore } from './ServiceRestore'
import { ActiveRestoreBanner } from './service-restore/ActiveRestoreBanner'
import { RunTrackingPanel } from './service-restore/RunTrackingPanel'
import { noBackupsMessage } from './service-restore/own-backups'
import { serviceRestoreRunsQuery } from './service-restore/restore-queries'
import {
  PHASES,
  completionToast,
  getRestorePhaseLabel,
  getRestorePhases,
  runTrackingProblemCopy,
} from './service-restore/restore-state'
import {
  RESTORE_NOT_CANCELLABLE_TYPE,
  cancelRefusal,
} from './service-restore/run-context'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
      mutations: {
        retry: false,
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

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

const sampleRun: RestoreRunView = {
  id: 88,
  source_service_id: 7,
  created_at: '2026-10-12T12:00:00Z',
  mode: 'in_place',
  phase: 'restore',
  status: 'running',
  cancellable: false,
  started_at: '2026-10-12T12:00:00Z',
  source_backup: {
    id: 41,
    backup_id: '5b7c2f0e-0000-4000-8000-000000000001',
    s3_source_id: 2,
    location: 'backups/orders-pg/base_00000001',
    taken_at: '2026-10-12T11:30:00Z',
  },
}

describe('Phase 4C-3 Slice 3 service restore i18n', () => {
  test('PHASES keeps English defaults while getRestorePhases/getRestorePhaseLabel and helpers localize cleanly', () => {
    expect(PHASES.map((p) => p.id)).toEqual([
      'prepare',
      'download',
      'provision',
      'waiting_for_node',
      'restore',
      'recover',
      'outcome_unknown',
      'verify',
      'completed',
    ])
    expect(PHASES.find((p) => p.id === 'restore')?.label).toBe('Restore data')
    expect(getRestorePhaseLabel('restore')).toBe('Restore data')
    expect(getRestorePhaseLabel('restore', zhT)).toBe('恢复数据')
    expect(getRestorePhaseLabel('recover', zhT)).toBe('重放 WAL')
    expect(getRestorePhaseLabel('unknown_custom_phase', zhT)).toBe(
      'unknown_custom_phase'
    )

    const zhPhases = getRestorePhases(zhT)
    expect(zhPhases.map((p) => p.id)).toEqual(PHASES.map((p) => p.id))
    expect(zhPhases.find((p) => p.id === 'download')?.label).toBe('下载备份')
    expect(zhPhases.find((p) => p.id === 'outcome_unknown')?.label).toBe(
      '向节点确认恢复结果'
    )

    const confirmedMs = Date.parse('2026-10-12T12:04:45Z')
    const zhProblem = runTrackingProblemCopy(
      { kind: 'stale', lastRun: sampleRun, confirmedAt: confirmedMs },
      undefined,
      zhT,
      'zh-CN'
    )
    const expectedZhTime = formatLocalizedDate(
      'zh-CN',
      confirmedMs,
      'dateTimeSeconds'
    )
    expect(expectedZhTime).toContain(':45')
    expect(zhProblem.title).toBe('无法刷新恢复状态')
    expect(zhProblem.description).toContain('恢复数据')
    expect(zhProblem.description).toContain(expectedZhTime)

    const zhToast = completionToast('completed', sampleRun, 'orders-pg', zhT)
    expect(zhToast.title).toBe('恢复已完成')
    expect(zhToast.description).toBe('已恢复至 orders-pg。')

    const zhRefusal = cancelRefusal({ type: RESTORE_NOT_CANCELLABLE_TYPE }, zhT)
    expect(zhRefusal.title).toBe('此恢复任务已无法取消')
    expect(RESTORE_NOT_CANCELLABLE_TYPE).toBe(
      'https://web.casa/probs/restore-not-cancellable'
    )
    expect(
      cancelRefusal(
        { type: 'https://temps.sh/probs/restore-not-cancellable' },
        zhT
      ).title
    ).toBe('此恢复任务已无法取消')
    expect(
      cancelRefusal(
        { type: 'https://temps.sh/probs/restore-not-active' },
        zhT
      ).level
    ).toBe('info')

    expect(
      noBackupsMessage({ fromOwnList: true, total: 0, filter: '' }, zhT)
    ).toBe('此数据库尚无备份。')
  })

  test('ActiveRestoreBanner switches en -> zh-CN -> en while keeping service name and backup ID intact', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createTestQueryClient()
    const newServiceRun: RestoreRunView = {
      ...sampleRun,
      mode: 'new_service',
      phase: 'download',
      target_service_name: 'orders-pg-restored',
    }
    queryClient.setQueryData(serviceRestoreRunsQuery(7).queryKey, [
      newServiceRun,
    ])

    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <I18nProvider>
            <LanguageControls />
            <ActiveRestoreBanner serviceId={7} />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(view.container.textContent).toContain(
      'Restoring a backup into a new database, orders-pg-restored'
    )
    expect(view.container.textContent).toContain(
      'Current step: Download backup.'
    )
    expect(view.container.textContent).toContain('Backup #5b7c2f0e')
    expect(view.container.textContent).toContain('Follow restore')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain(
      '正在将备份恢复到新数据库 orders-pg-restored'
    )
    expect(view.container.textContent).toContain('当前步骤：下载备份。')
    expect(view.container.textContent).toContain('备份 #5b7c2f0e')
    expect(view.container.textContent).toContain('查看恢复进度')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'Restoring a backup into a new database, orders-pg-restored'
    )
    expect(view.container.textContent).toContain('Follow restore')
  })

  test('RunTrackingPanel translates PHASES, dateTimeSeconds last-confirmed time, and actions across en -> zh-CN -> en', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const confirmedMs = Date.parse('2026-10-12T12:04:45Z')
    const expectedEn = formatLocalizedDate('en', confirmedMs, 'dateTimeSeconds')
    const expectedZh = formatLocalizedDate(
      'zh-CN',
      confirmedMs,
      'dateTimeSeconds'
    )
    expect(expectedEn).toContain(':45')
    expect(expectedZh).toContain(':45')

    const view = render(
      <MemoryRouter>
        <I18nProvider>
          <LanguageControls />
          <RunTrackingPanel
            serviceId={7}
            runId={88}
            attachReason="already_active"
            view={{
              kind: 'stale',
              lastRun: sampleRun,
              confirmedAt: confirmedMs,
            }}
            onRetryStatus={() => {}}
            retrying={false}
            onBack={() => {}}
            onStartNew={() => {}}
            onOpenRestored={() => {}}
            onCancel={() => {}}
            cancelling={false}
          />
        </I18nProvider>
      </MemoryRouter>
    )

    expect(view.container.textContent).toContain(
      'Restore status could not be refreshed'
    )
    expect(view.container.textContent).toContain(
      `Last confirmed phase: Restore data, ${expectedEn}.`
    )
    expect(view.container.textContent).toContain('Recover WAL')
    expect(view.container.textContent).toContain('(last confirmed)')
    expect(view.container.textContent).toContain('in_place')
    expect(view.container.textContent).toContain('Back to service')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('无法刷新恢复状态')
    expect(view.container.textContent).toContain(
      `上次确认阶段：恢复数据，${expectedZh}。`
    )
    expect(view.container.textContent).toContain('重放 WAL')
    expect(view.container.textContent).toContain('（上次确认）')
    expect(view.container.textContent).toContain('in_place')
    expect(view.container.textContent).toContain('返回服务')

    act(() => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'Restore status could not be refreshed'
    )
    expect(view.container.textContent).toContain(expectedEn)
    expect(view.container.textContent).toContain('Back to service')
  })

  test('ServiceRestore localizes dateTimeSeconds, re-translates structured startFailure live, and keeps real service name confirmation & PITR second-level input', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const backupCreatedIso = '2026-10-12T12:04:45Z'
    const backupEntry: SourceBackupEntry = {
      id: 41,
      backup_id: '5b7c2f0e-0000-4000-8000-000000000001',
      backup_type: 'full',
      created_at: backupCreatedIso,
      engine: 'postgres',
      expires_at: null,
      format: 'walg',
      location: 's3://primary-bucket/backups/orders-pg/base_00000001',
      metadata_location: '',
      name: 'orders-pg-nightly',
      origin_service_name: 'orders-pg',
      size_bytes: 2048,
      source: 'db',
      state: 'completed',
    }

    const planResponse: RestorePlan = {
      engine: 'postgres',
      mode: 'in_place',
      strategy: 'walg_in_place',
      destructive: true,
      cross_service: false,
      errors: [],
      warnings: [],
      steps: ['Stop orders-pg', 'Download base_00000001', 'Start orders-pg'],
      source_backup: {
        id: 41,
        format: 'walg',
        location: backupEntry.location,
        location_was_resolved: false,
      },
      target_service: {
        id: 7,
        name: 'orders-pg',
        container: 'temps-orders-pg-7',
      },
    }

    const planBodies: Array<Record<string, unknown>> = []
    let startErrorDetail = 'The restore operation could not be completed'

    const api = mockApi({
      'GET /external-services/7': () =>
        jsonResponse({
          service: {
            id: 7,
            name: 'orders-pg',
            service_type: 'postgres',
            status: 'running',
            version: '16',
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
          projects: [],
        }),
      'GET /external-services/7/restore-capabilities': () =>
        jsonResponse({
          restore_in_place: true,
          restore_to_new_service: true,
          pitr: true,
          suggested_new_service_name: 'orders-pg-restored',
        }),
      'GET /backups/s3-sources': () =>
        jsonResponse([
          {
            id: 2,
            name: 'primary-s3',
            bucket_name: 'primary-bucket',
            is_default: true,
          },
        ]),
      'GET /external-services/7/restore-runs': () => jsonResponse([]),
      'GET /backups/s3-sources/2/backups': () =>
        jsonResponse({
          backups: [backupEntry],
          last_updated: '2026-10-12T12:05:00Z',
          scan_errors: [],
        }),
      'POST /external-services/7/restore-plan': async (request) => {
        const body = (await request.json()) as Record<string, unknown>
        planBodies.push(body)
        return jsonResponse(planResponse)
      },
      'POST /external-services/7/restore': () =>
        jsonResponse(
          {
            title: 'Internal Server Error',
            status: 500,
            detail: startErrorDetail,
          },
          500
        ),
    })

    try {
      const queryClient = createTestQueryClient()
      const view = render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter
            initialEntries={['/storage/7/restore?source=2&backup=41']}
          >
            <I18nProvider>
              <BreadcrumbProvider>
                <LanguageControls />
                <Routes>
                  <Route
                    path="/storage/:id/restore"
                    element={<ServiceRestore />}
                  />
                </Routes>
              </BreadcrumbProvider>
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      const expectedEnTime = formatLocalizedDate(
        'en',
        backupCreatedIso,
        'dateTimeSeconds'
      )
      const expectedZhTime = formatLocalizedDate(
        'zh-CN',
        backupCreatedIso,
        'dateTimeSeconds'
      )
      expect(expectedEnTime).toContain(':45')
      expect(expectedZhTime).toContain(':45')

      await waitFor(() => {
        expect(view.container.textContent).toContain('Preview what will happen')
        expect(view.container.textContent).toContain(expectedEnTime)
        expect(view.container.textContent).toContain('walg_in_place')
      })

      // Typed confirmation requires the exact service name "orders-pg"
      const startBtn = view.getByRole('button', {
        name: 'Start restore',
      }) as HTMLButtonElement
      const confirmInput = view.container.querySelector(
        '#confirm-name'
      ) as HTMLInputElement
      expect(startBtn.disabled).toBe(true)
      expect(confirmInput.placeholder).toBe('orders-pg')

      fireEvent.change(confirmInput, { target: { value: 'wrong-name' } })
      expect(startBtn.disabled).toBe(true)

      fireEvent.change(confirmInput, { target: { value: 'orders-pg' } })
      expect(startBtn.disabled).toBe(false)

      // Trigger start restore -> confirm dialog -> fails with generic server detail
      fireEvent.click(startBtn)
      await waitFor(() => {
        expect(document.body.textContent).toContain('Overwrite live database?')
      })
      fireEvent.click(
        view.getByRole('button', { name: 'Yes, overwrite database' })
      )

      await waitFor(() => {
        expect(view.container.textContent).toContain('Could not start restore')
        expect(view.container.textContent).toContain(
          'Check the restore history for this database before starting another restore.'
        )
      })

      // Live switch en -> zh-CN: structured startFailure & dateTimeSeconds re-translate immediately
      act(() => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })

      expect(view.container.textContent).toContain('恢复服务')
      expect(view.container.textContent).toContain('无法启动恢复')
      expect(view.container.textContent).toContain(
        '请先查看此数据库的恢复历史，再发起新的恢复任务。'
      )
      expect(view.container.textContent).toContain(expectedZhTime)
      expect(confirmInput.placeholder).toBe('orders-pg')
      expect(confirmInput.value).toBe('orders-pg')

      // Switch back to en -> structured startFailure & dateTimeSeconds switch back cleanly
      act(() => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      expect(view.container.textContent).toContain(
        'Check the restore history for this database before starting another restore.'
      )
      expect(view.container.textContent).toContain(expectedEnTime)

      // Server-specific detail stays verbatim across locale switches
      startErrorDetail = 'PGDATA mount /var/lib/postgresql/data is read-only'
      fireEvent.click(view.getByRole('button', { name: 'Start restore' }))
      await waitFor(() => {
        expect(document.body.textContent).toContain('Overwrite live database?')
      })
      fireEvent.click(
        view.getByRole('button', { name: 'Yes, overwrite database' })
      )
      await waitFor(() => {
        expect(view.container.textContent).toContain(startErrorDetail)
      })
      act(() => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })
      expect(view.container.textContent).toContain('无法启动恢复')
      expect(view.container.textContent).toContain(startErrorDetail)

      // PITR mode: datetime-local accepts second-level precision and preserves UTC ISO semantics
      const pitrRadio = view.container.querySelector(
        '#mode-pitr'
      ) as HTMLElement
      fireEvent.click(pitrRadio)

      await waitFor(() => {
        expect(view.container.querySelector('#pitr-time')).not.toBeNull()
      })
      const pitrInput = view.container.querySelector(
        '#pitr-time'
      ) as HTMLInputElement
      expect(pitrInput.getAttribute('step')).toBe('1')

      const pitrValue = '2026-10-12T12:04:45'
      const expectedUtcIso = new Date(pitrValue).toISOString()
      fireEvent.change(pitrInput, { target: { value: pitrValue } })

      await waitFor(() => {
        const lastPlan = planBodies[planBodies.length - 1]
        expect(lastPlan?.mode).toBe('pitr')
        expect(lastPlan?.target).toEqual({
          kind: 'time',
          time: expectedUtcIso,
        })
      })

      // Language switch does not mutate PITR value
      act(() => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      expect(
        (view.container.querySelector('#pitr-time') as HTMLInputElement).value
      ).toBe(pitrValue)
    } finally {
      api.restore()
    }
  })
})
