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
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { PresetContext } from '@/contexts/PresetContext-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, translate, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { PlatformFeatureNotice } from '@/components/platform/PlatformFeatureNotice'
import { RepositorySelector } from '@/components/repository/RepositorySelector'
import { LeftOut, StartChoice } from './ImportPlanScope'
import { ImportResult } from './ImportResult'
import { ImportWizard } from './ImportWizard'
import {
  OUTCOME_TITLES,
  STEP_LABELS,
  getOutcomeTitle,
  getStepLabel,
} from './import-outcome'
import { TOP_MIGRATION_SOURCES, importHref } from './migration-sources'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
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

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

const PRESET_LIST = [
  {
    slug: 'nextjs',
    label: 'Next.js',
    description: 'Next.js app',
    project_type: 'frontend',
    icon_url: '',
  },
  {
    slug: 'rust',
    label: 'Rust',
    description: 'Rust service',
    project_type: 'server',
    icon_url: '',
  },
  {
    slug: 'custom',
    label: 'Custom',
    description: 'Custom configuration',
    project_type: 'server',
    icon_url: '',
  },
]

const PRESETS_CONTEXT = {
  presets: PRESET_LIST,
  isLoading: false,
  error: null,
  getPresetBySlug: (slug: string) => PRESET_LIST.find((p) => p.slug === slug),
}

async function settle(ms = 40) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

describe('import-outcome and migration-sources helpers', () => {
  test('keep exact English defaults when t is omitted and localize when t is provided', () => {
    expect(OUTCOME_TITLES.running).toBe('Import completed')
    expect(OUTCOME_TITLES['not-started']).toBe('Imported, not started')
    expect(OUTCOME_TITLES.failed).toBe('Import failed')
    expect(getOutcomeTitle('running')).toBe('Import completed')
    expect(getOutcomeTitle('not-started')).toBe('Imported, not started')
    expect(getOutcomeTitle('failed')).toBe('Import failed')

    expect(STEP_LABELS.succeeded).toBe('Succeeded')
    expect(STEP_LABELS.skipped).toBe('Skipped')
    expect(STEP_LABELS.failed).toBe('Failed')
    expect(getStepLabel('succeeded')).toBe('Succeeded')
    expect(getStepLabel('skipped')).toBe('Skipped')
    expect(getStepLabel('failed')).toBe('Failed')

    const zhT = (
      key: Parameters<typeof translate>[1],
      values?: Parameters<typeof translate>[2]
    ) => translate('zh-CN', key, values)

    expect(getOutcomeTitle('running', zhT)).toBe('导入完成')
    expect(getOutcomeTitle('not-started', zhT)).toBe('已导入，未启动')
    expect(getOutcomeTitle('failed', zhT)).toBe('导入失败')
    expect(getStepLabel('succeeded', zhT)).toBe('成功')
    expect(getStepLabel('skipped', zhT)).toBe('已跳过')
    expect(getStepLabel('failed', zhT)).toBe('失败')

    // Platform brand names and deep links stay verbatim
    expect(TOP_MIGRATION_SOURCES.map((s) => s.label)).toEqual([
      'Coolify',
      'Dokploy',
      'CapRover',
      'Kubernetes',
      'Docker',
    ])
    expect(importHref('coolify')).toBe('/projects/import-wizard?source=coolify')
  })
})

describe('ImportPlanScope, ImportResult, PlatformFeatureNotice, and RepositorySelector i18n', () => {
  test('StartChoice and LeftOut re-translate across en -> zh-CN -> en while keeping server notice and identifiers verbatim', async () => {
    const notice =
      "Executing this import starts 'shop' in temps with 12 variable(s) copied from coolify."
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <StartChoice notice={notice} start onStartChange={() => {}} />
        <LeftOut
          plan={{
            not_imported: [
              {
                name: 'worker',
                workload_id: 'app-2',
                reason: 'An import creates one temps project',
                how_to_move: "Run the import again, pick 'worker'.",
              },
            ],
            excluded_domains: [
              {
                domain: 'worker.example.com',
                reason: "It routes to 'worker'",
                what_to_do: 'Keep the current path routing',
              },
            ],
          }}
        />
      </I18nProvider>
    )

    expect(view.getByText('The application will start')).toBeTruthy()
    expect(view.getByText('Import without starting')).toBeTruthy()
    expect(view.getByText('Not imported (1)')).toBeTruthy()
    expect(view.getByText('Domains left out (1)')).toBeTruthy()
    expect(view.getByText(notice)).toBeTruthy()
    expect(view.getByText('worker.example.com')).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.getByText('应用将会启动')).toBeTruthy()
    expect(view.getByText('仅导入，不启动')).toBeTruthy()
    expect(view.getByText('未导入（1）')).toBeTruthy()
    expect(view.getByText('已排除的域名（1）')).toBeTruthy()
    expect(view.getByText(notice)).toBeTruthy()
    expect(view.getByText('worker.example.com')).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.getByText('The application will start')).toBeTruthy()
    expect(view.getByText('Not imported (1)')).toBeTruthy()
    expect(view.getByText('Domains left out (1)')).toBeTruthy()
  })

  test('ImportResult re-translates outcome titles, step statuses, and action button across en -> zh-CN -> en', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <ImportResult
          result={{
            status: 'imported-not-started',
            project_id: 42,
            step_results: [
              {
                step_id: 'create-project',
                step_title: 'Create project',
                success: true,
                message: 'Created service shop',
              },
              {
                step_id: 'deploy',
                step_title: 'Start container',
                success: true,
                skipped: true,
                message: 'Skipped because start=false',
              },
              {
                step_id: 'dns',
                step_title: 'Verify DNS',
                success: false,
                message: 'NXDOMAIN for shop.example.com',
              },
            ],
          }}
          onOpenProject={() => {}}
        />
      </I18nProvider>
    )

    expect(view.getByText('Imported, not started')).toBeTruthy()
    expect(view.getByText('What happened and what is next')).toBeTruthy()
    expect(view.getByText('(Succeeded)')).toBeTruthy()
    expect(view.getByText('(Skipped)')).toBeTruthy()
    expect(view.getByText('(Failed)')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Open project' })).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.getByText('已导入，未启动')).toBeTruthy()
    expect(view.getByText('执行结果与后续步骤')).toBeTruthy()
    expect(view.getByText('（成功）')).toBeTruthy()
    expect(view.getByText('（已跳过）')).toBeTruthy()
    expect(view.getByText('（失败）')).toBeTruthy()
    expect(view.getByRole('button', { name: '打开项目' })).toBeTruthy()
    // Backend step message stays verbatim
    expect(view.getByText('NXDOMAIN for shop.example.com')).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.getByText('Imported, not started')).toBeTruthy()
    expect(view.getByText('(Succeeded)')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Open project' })).toBeTruthy()
  })

  test('PlatformFeatureNotice re-translates across en -> zh-CN -> en while keeping webcasa join verbatim', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <PlatformFeatureNotice available={false} label="Workload importers" />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain(
      'is not available in this control-plane profile'
    )
    expect(view.container.textContent).toContain('webcasa join')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('在当前控制平面模式下不可用')
    expect(view.container.textContent).toContain('webcasa join')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'is not available in this control-plane profile'
    )
  })

  test('RepositorySelector re-translates search placeholder and empty copy while keeping owner/name verbatim', async () => {
    const api = mockApi({
      'GET /git-connections': () =>
        jsonResponse({
          connections: [],
          page: 1,
          per_page: 20,
          total_count: 0,
        }),
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={makeClient()}>
            <LocaleControls />
            <RepositorySelector
              value={null}
              onChange={() => {}}
              owner="acme"
              name="web-app"
            />
          </QueryClientProvider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('No repositories found')).toBeTruthy()
      })
      expect(view.getByPlaceholderText('Search repositories...')).toBeTruthy()
      expect(
        view.getByText('Unable to find repository "acme/web-app"')
      ).toBeTruthy()

      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })

      expect(view.getByText('未找到仓库')).toBeTruthy()
      expect(view.getByPlaceholderText('搜索仓库…')).toBeTruthy()
      expect(view.getByText('无法找到仓库「acme/web-app」')).toBeTruthy()

      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })

      expect(view.getByText('No repositories found')).toBeTruthy()
      expect(
        view.getByText('Unable to find repository "acme/web-app"')
      ).toBeTruthy()
    } finally {
      api.restore()
    }
  })
})

describe('ImportWizard live i18n switching and state preservation', () => {
  test('re-translates step headers, credential help, and preserves user credentials, preset, root directory, and start choice across en -> zh-CN -> en', async () => {
    let executedPayload: Record<string, unknown> | null = null
    const api = mockApi({
      'GET /imports/sources': () =>
        jsonResponse([
          {
            source: 'coolify',
            name: 'Coolify',
            version: '4.0.0',
            available: true,
          },
          {
            source: 'portainer',
            name: 'Portainer',
            version: '2.21.0',
            available: false,
          },
        ]),
      'POST /imports/discover': () =>
        jsonResponse({
          workloads: [
            {
              id: 'wl-1',
              name: 'shop-api',
              image: 'ghcr.io/acme/shop-api:latest',
              status: 'running',
              workload_type: 'application',
            },
          ],
        }),
      'GET /git-connections': () =>
        jsonResponse({
          connections: [
            {
              id: 11,
              provider_id: 3,
              account_name: 'acme',
              account_type: 'organization',
              is_active: true,
              is_expired: false,
              syncing: false,
              synced_repository_count: 1,
              has_authenticated_credentials: true,
              health_status: 'healthy',
              consecutive_health_failures: 0,
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
            },
          ],
          page: 1,
          per_page: 20,
          total_count: 1,
        }),
      'GET /git-connections/11/repositories': () =>
        jsonResponse({
          repositories: [
            {
              id: 101,
              name: 'shop-api',
              owner: 'acme',
              full_name: 'acme/shop-api',
              private: true,
              default_branch: 'main',
              git_provider_connection_id: 11,
              created_at: '2026-01-01T00:00:00Z',
              pushed_at: '2026-01-02T00:00:00Z',
              updated_at: '2026-01-02T00:00:00Z',
            },
          ],
          total_count: 1,
        }),
      'GET /repositories/acme/shop-api/branches': () =>
        jsonResponse({
          branches: [{ name: 'main', is_default: true }],
        }),
      'GET /repositories/101/preset/live': () =>
        jsonResponse({
          presets: [
            {
              path: 'apps/web',
              preset: 'nextjs',
              presetLabel: 'Next.js',
              projectType: 'frontend',
            },
            {
              path: 'apps/api',
              preset: 'rust',
              presetLabel: 'Rust',
              projectType: 'server',
            },
          ],
        }),
      'POST /imports/plan': () =>
        jsonResponse({
          session_id: 'sess-99',
          can_execute: true,
          plan: {
            source: 'coolify',
            start_notice:
              "Executing this import starts 'shop-api' in temps with 2 variable(s) copied from coolify.",
            summary: { headline: 'Import shop-api from coolify' },
            project: { name: 'shop-api-gen', project_type: 'server' },
            deployment: {
              env_vars: {
                DATABASE_URL: 'postgres://db.internal/shop',
                APP_ENV: 'production',
              },
            },
          },
        }),
      'POST /imports/execute': async (request) => {
        executedPayload = (await request.json()) as Record<string, unknown>
        return jsonResponse({
          status: 'imported-not-started',
          project_id: 77,
          step_results: [
            {
              step_id: 'create',
              step_title: 'Create service',
              success: true,
              message: 'Created service custom-shop-api',
            },
          ],
        })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={makeClient()}>
            <PresetContext.Provider value={PRESETS_CONTEXT}>
              <MemoryRouter>
                <LocaleControls />
                <ImportWizard onCancel={() => {}} />
              </MemoryRouter>
            </PresetContext.Provider>
          </QueryClientProvider>
        </I18nProvider>
      )

      const body = within(document.body)

      // Step 1: Select source & enter credentials
      await waitFor(() => {
        expect(body.getByText('Connect to Coolify')).toBeTruthy()
      })
      expect(body.getByText('Select import source')).toBeTruthy()
      expect(body.getByText('Available')).toBeTruthy()
      expect(body.getByText('Unavailable')).toBeTruthy()
      expect(
        body.getByText(
          'Coolify → Keys & Tokens → API tokens (the instance API toggle must be enabled)'
        )
      ).toBeTruthy()

      const urlInput = body.getByLabelText('Instance URL') as HTMLInputElement
      const tokenInput = body.getByLabelText('API token') as HTMLInputElement
      await act(async () => {
        fireEvent.change(urlInput, {
          target: { value: 'https://coolify.example.test' },
        })
        fireEvent.change(tokenInput, {
          target: { value: 'tok_live_secret_123' },
        })
      })

      // Switch en -> zh-CN on Step 1: UI + credential help re-translate, inputs preserved, brand kept
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })
      expect(body.getByText('选择导入来源')).toBeTruthy()
      expect(body.getByText('连接到 Coolify')).toBeTruthy()
      expect(body.getByText('可用')).toBeTruthy()
      expect(body.getByText('不可用')).toBeTruthy()
      expect(
        body.getByText(
          '前往 Coolify → Keys & Tokens → API tokens 获取（须先开启实例的 API 开关）'
        )
      ).toBeTruthy()
      expect(urlInput.value).toBe('https://coolify.example.test')
      expect(tokenInput.value).toBe('tok_live_secret_123')

      // Switch zh-CN -> en on Step 1
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      expect(body.getByText('Select import source')).toBeTruthy()
      expect(urlInput.value).toBe('https://coolify.example.test')
      expect(tokenInput.value).toBe('tok_live_secret_123')

      // Proceed to Step 2: Discover workloads
      await act(async () => {
        fireEvent.click(
          body.getByRole('button', { name: /Discover workloads/i })
        )
      })
      await waitFor(() => {
        expect(body.getByText('Found 1 workload')).toBeTruthy()
      })
      expect(body.getByText('ghcr.io/acme/shop-api:latest')).toBeTruthy()

      // Select workload
      await act(async () => {
        fireEvent.click(body.getByText('shop-api'))
      })

      // Switch to zh-CN on Step 2: verify count & controls translate while selection stays
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })
      expect(body.getByText('发现 1 个工作负载')).toBeTruthy()
      expect(body.getByRole('button', { name: /显示筛选/ })).toBeTruthy()
      expect(body.getByText('ghcr.io/acme/shop-api:latest')).toBeTruthy()

      // Proceed to Step 3: Select repository (skip linking to test manual configure flow,
      // or link repository so presetData auto-loads and tests the preset re-seed guard!)
      await act(async () => {
        fireEvent.click(body.getByRole('button', { name: /继续/ }))
      })
      await waitFor(() => {
        expect(body.getByText('选择仓库')).toBeTruthy()
      })
      // Wait for debounced RepositorySelector fetch (300ms)
      await waitFor(
        () => {
          expect(body.getByText('acme/shop-api')).toBeTruthy()
        },
        { timeout: 2000 }
      )
      await act(async () => {
        fireEvent.click(body.getByText('acme/shop-api'))
      })

      // Proceed to Step 4: Configure service
      await act(async () => {
        fireEvent.click(body.getByRole('button', { name: /配置服务/ }))
      })

      // Wait for auto-populated projectName, branch, and presetData default seeding (first preset: nextjs @ apps/web)
      await waitFor(() => {
        const rootInput = body.getByLabelText('根目录') as HTMLInputElement
        expect(rootInput.value).toBe('apps/web')
      })

      // Now user picks the second detected preset (Rust @ apps/api) and customizes the service name
      await act(async () => {
        fireEvent.click(body.getByText('Rust'))
      })
      await settle()

      const nameInput = body.getByLabelText('服务名称') as HTMLInputElement
      const rootDirInput = body.getByLabelText('根目录') as HTMLInputElement
      await act(async () => {
        fireEvent.change(nameInput, { target: { value: 'custom-shop-api' } })
      })
      await settle()

      expect(nameInput.value).toBe('custom-shop-api')
      expect(rootDirInput.value).toBe('./apps/api')

      // CRITICAL: Switch zh-CN -> en -> zh-CN on configure-project step
      // Must NOT re-seed preset back to nextjs::apps/web or reset rootDirectory / projectName!
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      await settle()

      expect(body.getByText('Configure service')).toBeTruthy()
      expect(
        body.getByText('Directory is set based on the selected preset')
      ).toBeTruthy()
      expect(
        (body.getByLabelText('Service name') as HTMLInputElement).value
      ).toBe('custom-shop-api')
      expect(
        (body.getByLabelText('Root directory') as HTMLInputElement).value
      ).toBe('./apps/api')

      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })
      await settle()

      expect(body.getByText('配置服务')).toBeTruthy()
      expect(body.getByText('目录已根据所选预设自动设置')).toBeTruthy()
      expect((body.getByLabelText('服务名称') as HTMLInputElement).value).toBe(
        'custom-shop-api'
      )
      expect((body.getByLabelText('根目录') as HTMLInputElement).value).toBe(
        './apps/api'
      )

      // Proceed to Step 5: Review plan
      await act(async () => {
        fireEvent.click(body.getByRole('button', { name: /生成计划/ }))
      })
      await waitFor(() => {
        expect(body.getByText('确认导入计划')).toBeTruthy()
      })
      expect(body.getByText('检测到 2 个环境变量')).toBeTruthy()
      expect(body.getByText('DATABASE_URL')).toBeTruthy()
      expect(body.getByText('APP_ENV')).toBeTruthy()

      // Toggle "Import without starting"
      const withoutStartCheckbox = body.getByRole('checkbox', {
        name: '仅导入，不启动',
      })
      await act(async () => {
        fireEvent.click(withoutStartCheckbox)
      })
      expect(body.getByText('应用不会启动')).toBeTruthy()
      expect(body.getByRole('button', { name: /仅导入/ })).toBeTruthy()

      // Switch zh-CN -> en on Review step: startApplication=false preserved!
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
      })
      expect(body.getByText('Review import plan')).toBeTruthy()
      expect(body.getByText('The application will not start')).toBeTruthy()
      expect(body.getByText('2 environment variables detected')).toBeTruthy()
      expect(body.getByRole('button', { name: /Import only/ })).toBeTruthy()

      // Execute import -> Step 6: ImportResult
      await act(async () => {
        fireEvent.click(body.getByRole('button', { name: /Import only/ }))
      })
      await waitFor(() => {
        expect(body.getByText('Imported, not started')).toBeTruthy()
      })
      expect(body.getByText('Import result')).toBeTruthy()
      expect(executedPayload).toMatchObject({
        session_id: 'sess-99',
        preset: 'rust',
        directory: './apps/api',
        main_branch: 'main',
        project_name: 'custom-shop-api',
        start: false,
      })

      // Switch en -> zh-CN on Step 6
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
      })
      expect(body.getByText('导入结果')).toBeTruthy()
      expect(body.getByText('已导入，未启动')).toBeTruthy()
      expect(body.getByRole('button', { name: '打开项目' })).toBeTruthy()
    } finally {
      api.restore()
    }
  })
})
