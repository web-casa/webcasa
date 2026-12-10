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
import type { DataImportSpec } from '@/api/client/types.gen'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { formatSearchedBackTo } from '@/lib/log-search-paging'
import { ServiceLogs } from '@/pages/ServiceLogs'
import { ServiceQueryPerformance } from '@/pages/ServiceQueryPerformance'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { DataImportForm } from './DataImportForm'
import {
  availabilityView,
  formatDuration,
  importFormSchema,
  objectNounPluralLabel,
  phaseLabel,
  phaseSteps,
  problemDetail,
  resultSummary,
  runHeadline,
  runningLabel,
  schemeProblem,
  sourcePathHint,
  statusLabel,
  targetDatabaseHint,
} from './import-state'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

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

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

const POSTGRES_SPEC: DataImportSpec = {
  engine_label: 'PostgreSQL',
  object_noun: 'table',
  atomic: true,
  max_target_length: 63,
  source_schemes: ['postgres', 'postgresql'],
  source_url_example: 'postgres://user:pass@db.example.com:5432/mydb',
  allowed_source_options: ['sslmode'],
}

describe('import-state bilingual helpers', () => {
  const enT: TranslateFn = (key, values) => translate('en', key, values)
  const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

  test('defaults to English without t and localizes labels, hints, durations, and schema messages with zh-CN t', () => {
    expect(
      availabilityView({ supported: false, available: false }, zhT)
    ).toEqual({
      kind: 'unsupported',
      reason: '此服务不支持接收导入数据。',
    })
    expect(
      availabilityView({ supported: true, available: false }, zhT)
    ).toEqual({
      kind: 'unavailable',
      reason: '此服务尚未就绪。',
    })

    expect(statusLabel('running')).toBe('Running')
    expect(statusLabel('running', zhT)).toBe('运行中')
    expect(statusLabel('succeeded', zhT)).toBe('已成功')
    expect(statusLabel('interrupted', zhT)).toBe('已中断')

    expect(phaseLabel('transferring', zhT)).toBe('正在复制数据')
    expect(
      runningLabel(
        {
          id: 1,
          status: 'running',
          phase: 'transferring',
          target_database: 'app_prod',
        },
        zhT
      )
    ).toBe('正在复制数据…')
    expect(
      runningLabel(
        {
          id: 1,
          status: 'running',
          phase: 'transferring',
          target_database: 'app_prod',
          cancel_requested: true,
        },
        zhT
      )
    ).toBe('正在取消…')

    expect(
      resultSummary(
        {
          id: 2,
          status: 'succeeded',
          phase: 'finished',
          target_database: 'app_prod',
          target_object_count: 12,
          target_size_bytes: 2048,
        },
        'table',
        zhT
      )
    ).toBe('12 张表 · 2.0 KB')
    expect(objectNounPluralLabel('collection', enT)).toBe('collections')
    expect(objectNounPluralLabel('collection', zhT)).toBe('集合')

    expect(
      schemeProblem('mysql://u:p@host/db', ['postgres', 'postgresql'], zhT)
    ).toBe(
      '此服务接受 postgres:// 或 postgresql:// 连接字符串，不支持 mysql://。'
    )

    expect(problemDetail(null, zhT)).toBe('未知错误')
    expect(targetDatabaseHint('redis', zhT)).toContain('逻辑数据库')
    expect(targetDatabaseHint('postgres', zhT)).toContain('自动创建')
    expect(sourcePathHint('redis', zhT)).toContain('/0')
    expect(sourcePathHint('postgres', zhT)).toBe(
      '路径用于指定要复制的数据库名称。'
    )

    const stepsZh = phaseSteps(
      { status: 'running', phase: 'transferring' },
      zhT
    )
    expect(stepsZh.map((s) => s.label)).toEqual([
      '准备目标数据库',
      '复制数据',
      '统计导入结果',
    ])

    const start = '2026-10-08T10:00:00Z'
    expect(formatDuration(start, '2026-10-08T10:00:45Z', 0, zhT)).toBe('45 秒')
    expect(formatDuration(start, '2026-10-08T10:03:07Z', 0, zhT)).toBe(
      '3 分 07 秒'
    )
    expect(formatDuration(start, '2026-10-08T11:04:00Z', 0, zhT)).toBe(
      '1 小时 04 分'
    )

    expect(
      runHeadline(
        {
          id: 3,
          status: 'succeeded',
          phase: 'finished',
          target_database: 'app_prod',
          target_object_count: 3,
        },
        'table',
        zhT
      )
    ).toBe('已导入 3 张表')
    expect(
      runHeadline(
        {
          id: 4,
          status: 'interrupted',
          phase: 'transferring',
          target_database: 'app_prod',
        },
        'table',
        zhT
      )
    ).toBe('导入因服务器重启而中断')

    const zhSchema = importFormSchema(120, 63, zhT)
    const parsed = zhSchema.safeParse({
      sourceUrl: '',
      targetDatabase: '',
      replace: true,
      confirmTargetDatabase: 'mismatch',
      timeoutMinutes: 200,
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => issue.message)
      expect(messages).toContain('请粘贴要复制的数据库连接字符串。')
      expect(messages).toContain('请输入接收数据的目标数据库名称。')
      expect(messages).toContain('最多 120 分钟。')
      expect(messages).toContain('请准确输入目标数据库名称以确认替换。')
    }
  })
})

describe('DataImportForm i18n live re-validation and server error preservation', () => {
  test('re-translates client Zod validation errors across en -> zh-CN -> en without clearing inputs', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/7/query/containers': () =>
        jsonResponse([{ name: 'app_production' }]),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <I18nProvider>
            <LanguageControls />
            <DataImportForm
              serviceId={7}
              serviceType="postgres"
              spec={POSTGRES_SPEC}
              available
              defaultTimeoutMinutes={60}
              maxTimeoutMinutes={120}
              onStarted={() => {}}
            />
          </I18nProvider>
        </QueryClientProvider>
      )

      const sourceInput = view.getByLabelText(
        'Source connection string'
      ) as HTMLInputElement
      const targetInput = view.getByLabelText(
        'Target database'
      ) as HTMLInputElement
      const timeoutInput = view.getByLabelText(
        'Time limit (minutes)'
      ) as HTMLInputElement

      await act(async () => {
        fireEvent.change(targetInput, { target: { value: 'a'.repeat(70) } })
        fireEvent.change(timeoutInput, { target: { value: '180' } })
        const form = view.container.querySelector('form')
        expect(form).not.toBeNull()
        fireEvent.submit(form!)
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Paste the connection string of the database to copy.'
        )
        expect(view.container.textContent).toContain(
          'Names are at most 63 characters for this service.'
        )
        expect(view.container.textContent).toContain('At most 120 minutes.')
      })

      // Switch to zh-CN: client Zod errors re-translate live and user input stays intact
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          '请粘贴要复制的数据库连接字符串。'
        )
        expect(view.container.textContent).toContain(
          '此服务的数据库名称最多 63 个字符。'
        )
        expect(view.container.textContent).toContain('最多 120 分钟。')
      })
      expect(sourceInput.value).toBe('')
      expect(targetInput.value).toBe('a'.repeat(70))
      expect(timeoutInput.value).toBe('180')

      // Switch back to en: errors return to English and user input stays intact
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Paste the connection string of the database to copy.'
        )
        expect(view.container.textContent).toContain(
          'Names are at most 63 characters for this service.'
        )
        expect(view.container.textContent).toContain('At most 120 minutes.')
      })
      expect(targetInput.value).toBe('a'.repeat(70))
      expect(timeoutInput.value).toBe('180')
    } finally {
      api.restore()
    }
  })

  test('preserves target-not-empty server error and re-translates its description across en -> zh-CN -> en without clearing inputs', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/7/query/containers': () => jsonResponse([]),
      'POST /external-services/7/data-imports': () =>
        jsonResponse(
          {
            error_code: 'target-not-empty',
            detail: 'Target database already contains tables',
          },
          409
        ),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <I18nProvider>
            <LanguageControls />
            <DataImportForm
              serviceId={7}
              serviceType="postgres"
              spec={POSTGRES_SPEC}
              available
              defaultTimeoutMinutes={60}
              maxTimeoutMinutes={120}
              onStarted={() => {}}
            />
          </I18nProvider>
        </QueryClientProvider>
      )

      const sourceInput = view.getByLabelText(
        'Source connection string'
      ) as HTMLInputElement
      const targetInput = view.getByLabelText(
        'Target database'
      ) as HTMLInputElement

      await act(async () => {
        fireEvent.change(sourceInput, {
          target: { value: 'postgres://u:p@src.example.com:5432/shop' },
        })
        fireEvent.change(targetInput, {
          target: { value: 'shop_production' },
        })
        fireEvent.click(view.getByRole('button', { name: 'Start import' }))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'This database already holds data. Turn on replace to drop it and import into a fresh one.'
        )
      })

      // Switch to zh-CN: server error stays visible and translates live; inputs are preserved
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          '此数据库已包含数据。请勾选“替换”选项以先删除原库并导入到新库中。'
        )
      })
      expect(sourceInput.value).toBe('postgres://u:p@src.example.com:5432/shop')
      expect(targetInput.value).toBe('shop_production')

      // Switch back to en: server error stays visible and returns to English
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'This database already holds data. Turn on replace to drop it and import into a fresh one.'
        )
      })
      expect(sourceInput.value).toBe('postgres://u:p@src.example.com:5432/shop')
      expect(targetInput.value).toBe('shop_production')
    } finally {
      api.restore()
    }
  })
})

describe('ServiceLogs bilingual rendering and protocol token preservation', () => {
  test('translates chrome and partial search timestamp while keeping level tokens and raw log lines intact', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const scannedBackTo = '2026-11-30T11:15:00Z'
    const api = mockApi({
      'GET /external-services/7': () =>
        jsonResponse({
          service: {
            id: 7,
            name: 'orders-pg',
            service_type: 'postgres',
            status: 'running',
            topology: 'standalone',
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        }),
      'GET /external-services/7/projects': () =>
        jsonResponse([{ id: 1, name: 'storefront' }]),
      'GET /external-services/7/health': () =>
        jsonResponse({ status: 'healthy' }),
      'GET /observability/log-ingest-budget': () => jsonResponse({}),
    })

    const queryClient = makeQueryClient()

    try {
      const view = render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/storage/7/logs']}>
            <I18nProvider>
              <LanguageControls />
              <Routes>
                <Route path="/storage/:id/logs" element={<ServiceLogs />} />
              </Routes>
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(view.container.textContent).toContain('Log settings')
        expect(view.container.textContent).toContain('orders-pg')
      })

      // Seed the infinite log query cache with a partial page so the viewer
      // renders raw lines, level tokens, and the locale-aware searched-back-to
      // timestamp.
      await act(async () => {
        queryClient.setQueriesData(
          { queryKey: ['log-history-infinite'] },
          {
            pages: [
              {
                lines: [
                  {
                    line_id: 1,
                    timestamp: '2026-11-30T11:20:00Z',
                    level: 'ERROR',
                    message:
                      'FATAL: password authentication failed for user "app"',
                    container_id: 'pg-1',
                  },
                ],
                next_cursor: 'cursor-older',
                partial: true,
                scanned_back_to: scannedBackTo,
                available_sources: [],
              },
            ],
            pageParams: [undefined],
          }
        )
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'FATAL: password authentication failed for user "app"'
        )
        expect(view.container.textContent).toContain(
          formatSearchedBackTo(scannedBackTo, 'en')
        )
      })

      for (const token of ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE']) {
        expect(view.container.textContent).toContain(token)
      }

      // Switch to zh-CN
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('日志设置')
        expect(view.container.textContent).toContain('浏览数据')
        expect(view.container.textContent).toContain('监控指标')
        expect(view.container.textContent).toContain('运行中')
        expect(view.container.textContent).toContain('加载更早日志')
        expect(view.container.textContent).toContain(
          `目前已回溯至 ${formatSearchedBackTo(scannedBackTo, 'zh-CN')}`
        )
      })

      // Protocol log level tokens and raw log output remain verbatim
      for (const token of ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE']) {
        expect(view.container.textContent).toContain(token)
      }
      expect(view.container.textContent).toContain(
        'FATAL: password authentication failed for user "app"'
      )
    } finally {
      api.restore()
    }
  })
})

describe('ServiceQueryPerformance bilingual rendering and SQL preservation', () => {
  test('translates headings, headers, and detail sheet while preserving SQL and pg_stat_statements identifiers', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const sampleSql = 'SELECT id, total FROM orders WHERE customer_id = $1'
    const api = mockApi({
      'GET /external-services/7': () =>
        jsonResponse({
          service: {
            id: 7,
            name: 'orders-pg',
            service_type: 'postgres',
            status: 'running',
            topology: 'standalone',
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        }),
      'GET /external-services/7/pg-stat-statements/slow-queries': () =>
        jsonResponse({
          queries: [
            {
              query: sampleSql,
              database: 'orders_prod',
              calls: 1250,
              total_exec_time_ms: 4200.5,
              mean_exec_time_ms: 3.36,
              rows: 5000,
              cache_hit_ratio: 0.982,
            },
          ],
          total_count: 1,
        }),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/storage/7/query-performance']}>
            <BreadcrumbProvider>
              <I18nProvider>
                <LanguageControls />
                <Routes>
                  <Route
                    path="/storage/:id/query-performance"
                    element={<ServiceQueryPerformance />}
                  />
                </Routes>
              </I18nProvider>
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(view.container.textContent).toContain('Slow queries')
        expect(view.container.textContent).toContain('Reset statistics')
        expect(view.container.textContent).toContain(sampleSql)
        expect(view.container.textContent).toContain('orders_prod')
      })

      // Switch to zh-CN
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('慢查询')
        expect(view.container.textContent).toContain('重置统计')
        expect(view.container.textContent).toContain('调用次数')
        expect(view.container.textContent).toContain('平均耗时 (ms)')
        expect(view.container.textContent).toContain('缓存命中率')
        expect(view.container.textContent).toContain(
          '显示第 1–1 条，共 1 条查询'
        )
      })

      // SQL query text and database name stay verbatim
      expect(view.container.textContent).toContain(sampleSql)
      expect(view.container.textContent).toContain('orders_prod')

      // Open detail sheet and verify localized labels + pg_stat_statements identifier
      await act(async () => {
        fireEvent.click(view.getByText(sampleSql))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain('查询详情')
        expect(document.body.textContent).toContain('pg_stat_statements')
        expect(document.body.textContent).toContain('统计指标')
        expect(document.body.textContent).toContain('良好')
        expect(document.body.textContent).toContain(sampleSql)
      })
    } finally {
      api.restore()
    }
  })
})
