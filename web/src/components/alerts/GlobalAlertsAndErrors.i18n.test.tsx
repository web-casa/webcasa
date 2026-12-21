// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type {
  EnvVarTemplateResponse,
  TemplateResponse,
  TemplateServiceResponse,
} from '@/api/client'
import {
  getAiHarnessStatusQueryKey,
  getComposeStatusQueryKey,
  getControlPlaneReachQueryKey,
  getDiskStatusQueryKey,
  getUpdateCapabilityQueryKey,
  getUpdateStatusQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { PresetContext } from '@/contexts/PresetContext-shared'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  createExternalUrlSchema,
  externalUrlSchema,
} from '@/lib/control-plane-reach'
import {
  contactEmailSchema,
  createContactEmailSchema,
} from '@/lib/on-demand-tls'
import { markReadFailureRetained } from '@/lib/route-query-failures'
import { GITHUB_ISSUES_URL } from '@/lib/support'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { AcmeContactEmailBanner } from './AcmeContactEmailBanner'
import { AiHarnessPendingBanner } from './AiHarnessPendingBanner'
import { ComposeVersionAlert } from './ComposeVersionAlert'
import { ControlPlaneReachBanner } from './ControlPlaneReachBanner'
import { DiskSpaceAlert } from './DiskSpaceAlert'
import { UpdateAvailableBanner } from './UpdateAvailableBanner'
import { CompactErrorFallback } from '@/components/error/CompactErrorFallback'
import { ErrorBoundary } from '@/components/error/ErrorBoundary'
import { ErrorFallback } from '@/components/error/ErrorFallback'
import { RouteQueryFailureBanner } from '@/components/error/RouteQueryFailureBanner'
import { ElapsedTime } from '@/components/global/ElapsedTime'
import NotFound from '@/components/global/NotFound'
import { SupportHelpLink } from '@/components/support/SupportHelpLink'
import {
  defaultServiceNames,
  initialVariables,
  serviceSourceLabel,
  slugifyProjectName,
  validateMultiServiceForm,
  type MultiServiceFormState,
} from '@/components/templates/multi-service-template'
import { MultiServiceTemplateConfigurator } from '@/components/templates/MultiServiceTemplateConfigurator'

installBrowserWindow()

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  window.localStorage.removeItem('temps-update-banner-dismissed')
  window.localStorage.removeItem('temps-security-update-banner-dismissed')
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
      queries: {
        retry: false,
        retryOnMount: false,
        staleTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  })
}

const ADMIN_AUTH = {
  user: {
    id: 1,
    username: 'admin',
    email: 'admin@example.com',
    role: 'admin',
    mfa_enabled: false,
    email_verified: true,
  },
  isAuthenticated: true,
  isLoading: false,
  login: async () => {},
  logout: async () => {},
  checkAuth: async () => {},
} as unknown as React.ContextType<typeof AuthContext>

const EMPTY_PRESETS = {
  presets: [],
  isLoading: false,
  error: null,
  getPresetBySlug: () => undefined,
}

function envVar(
  name: string,
  extra: Partial<EnvVarTemplateResponse> = {}
): EnvVarTemplateResponse {
  return { name, required: false, secret: false, ...extra }
}

function service(
  name: string,
  extra: Partial<TemplateServiceResponse> = {}
): TemplateServiceResponse {
  return {
    name,
    preset: 'nodejs',
    databases: [],
    database_bindings: {},
    env_vars: [],
    ...extra,
  }
}

function sampleTemplate(
  extra: Partial<TemplateResponse> = {}
): TemplateResponse {
  return {
    slug: 'shop',
    name: 'Shop',
    kind: 'starter',
    preset: 'nextjs',
    databases: ['postgres'],
    services: ['postgres'],
    env_vars: [],
    features: ['SSR', 'API'],
    tags: ['fullstack'],
    is_featured: false,
    git: { url: 'https://github.com/example/shop', ref: 'main' },
    managed_service_bindings: {},
    routes: [{ prefix: '/api', source: 'web', target: 'api' }],
    service_definitions: [
      service('web', {
        exposed_port: 3000,
        env_vars: [envVar('STRIPE_KEY', { required: true })],
      }),
      service('api', {
        directory: './api',
        databases: ['postgres'],
        database_bindings: { postgres: { DATABASE_URL: 'url' } },
        env_vars: [envVar('DATABASE_URL', { required: true })],
      }),
    ],
    shared_env_vars: [envVar('SUPPORT_EMAIL', { required: true })],
    version: '1',
    ...extra,
  }
}

describe('ErrorBoundary and error fallbacks i18n', () => {
  test('default fallback switches en <-> zh-CN live after catching an error and resets cleanly on retry', () => {
    let shouldThrow = true
    function FlakyChild() {
      if (shouldThrow) throw new Error('boom-render')
      return <p>Recovered child</p>
    }

    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(
        <I18nProvider initialPreference="en">
          <LocaleControls />
          <ErrorBoundary>
            <FlakyChild />
          </ErrorBoundary>
        </I18nProvider>
      )

      expect(screen.getByText('Something went wrong')).toBeTruthy()
      expect(
        screen.getByText('An error occurred while rendering this component.')
      ).toBeTruthy()
      const supportEn = screen.getByRole('link', {
        name: 'Report an issue on GitHub (opens in a new tab)',
      })
      expect(supportEn.getAttribute('href')).toBe(GITHUB_ISSUES_URL)

      fireEvent.click(screen.getByText('switch-zh'))

      expect(screen.getByText('出了点问题')).toBeTruthy()
      expect(screen.getByText('渲染此组件时发生错误。')).toBeTruthy()
      expect(screen.getByText('需要 Web.Casa 相关的帮助？')).toBeTruthy()
      const supportZh = screen.getByRole('link', {
        name: '在 GitHub Issues 反馈（在新标签页打开）',
      })
      expect(supportZh.getAttribute('href')).toBe(GITHUB_ISSUES_URL)

      shouldThrow = false
      fireEvent.click(screen.getByRole('button', { name: '重试' }))
      expect(screen.getByText('Recovered child')).toBeTruthy()
    } finally {
      consoleSpy.mockRestore()
    }
  })

  test('custom fallback receives error, errorInfo, and resetError unchanged', () => {
    let shouldThrow = true
    const receivedArgs: Array<{ message: string; hasStack: boolean }> = []
    function Broken() {
      if (shouldThrow) throw new Error('custom-boom')
      return <p>Healthy again</p>
    }

    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(
        <I18nProvider initialPreference="zh-CN">
          <ErrorBoundary
            fallback={(error, errorInfo, reset) => {
              receivedArgs.push({
                message: error.message,
                hasStack: typeof errorInfo.componentStack === 'string',
              })
              return (
                <div>
                  <span>Custom: {error.message}</span>
                  <button type="button" onClick={reset}>
                    reset-custom
                  </button>
                </div>
              )
            }}
          >
            <Broken />
          </ErrorBoundary>
        </I18nProvider>
      )

      expect(screen.getByText('Custom: custom-boom')).toBeTruthy()
      expect(receivedArgs[receivedArgs.length - 1]).toEqual({
        message: 'custom-boom',
        hasStack: true,
      })

      shouldThrow = false
      fireEvent.click(screen.getByText('reset-custom'))
      expect(screen.getByText('Healthy again')).toBeTruthy()
    } finally {
      consoleSpy.mockRestore()
    }
  })

  test('ErrorFallback and CompactErrorFallback localize UI in zh-CN while preserving diagnostics', () => {
    const error = new Error('E_CONN_RESET_502')
    error.stack = 'Error: E_CONN_RESET_502\n    at Widget (widget.tsx:12:3)'

    render(
      <I18nProvider initialPreference="zh-CN">
        <MemoryRouter>
          <ErrorFallback
            error={error}
            errorInfo={{ componentStack: '\n    at Widget' }}
            resetError={() => {}}
            showDetails
          />
          <CompactErrorFallback error={error} resetError={() => {}} />
          <CompactErrorFallback
            error={error}
            resetError={() => {}}
            componentName="Header"
            minimal
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(screen.getByText('渲染此页面时发生意外错误')).toBeTruthy()
    expect(screen.getByText('错误详情')).toBeTruthy()
    expect(screen.getByText('技术详情（仅开发环境）')).toBeTruthy()
    expect(screen.getByText('错误堆栈：')).toBeTruthy()
    expect(screen.getByText('组件堆栈：')).toBeTruthy()
    expect(screen.getByText('返回仪表盘')).toBeTruthy()
    expect(screen.getByText('组件 错误')).toBeTruthy()
    expect(screen.getByText('Header 错误')).toBeTruthy()
    expect(screen.getAllByText('E_CONN_RESET_502').length).toBeGreaterThan(0)
  })
})

describe('ACME and ControlPlane banners and schema factories i18n', () => {
  test('createContactEmailSchema and createExternalUrlSchema localize errors while defaults remain English', () => {
    const enEmail = contactEmailSchema.safeParse({ email: '' })
    expect(enEmail.success).toBe(false)
    if (!enEmail.success) {
      expect(enEmail.error.issues[0].message).toBe('Enter an email address')
    }

    const zhEmailEmpty = createContactEmailSchema(zhT).safeParse({ email: '' })
    expect(zhEmailEmpty.success).toBe(false)
    if (!zhEmailEmpty.success) {
      expect(zhEmailEmpty.error.issues[0].message).toBe('请输入邮箱地址')
    }

    const zhEmailBad = createContactEmailSchema(zhT).safeParse({
      email: 'not-an-email',
    })
    expect(zhEmailBad.success).toBe(false)
    if (!zhEmailBad.success) {
      expect(zhEmailBad.error.issues[0].message).toContain(
        'ops@your-domain.com'
      )
    }

    const enUrl = externalUrlSchema.safeParse({ external_url: '' })
    expect(enUrl.success).toBe(false)
    if (!enUrl.success) {
      expect(enUrl.error.issues[0].message).toBe(
        'Enter the address of this Web.Casa instance'
      )
    }

    const zhUrlSchema = createExternalUrlSchema(zhT)
    const msg = (external_url: string) => {
      const r = zhUrlSchema.safeParse({ external_url })
      return r.success ? null : r.error.issues[0]?.message
    }
    expect(msg('')).toBe('请输入此 Web.Casa 实例的地址')
    expect(msg('temps.example.com')).toBe('必须以 http:// 或 https:// 开头')
    expect(msg('https://temps.example.com/?x=1')).toBe('不能包含 # 或 ? 字符')
    expect(msg('http://localhost:8080')).toContain('在容器内部')
  })

  test('AcmeContactEmailBanner switches en <-> zh-CN, keeps user draft, and re-translates client validation', async () => {
    const client = makeQueryClient()
    client.setQueryData(['platform-settings'], {
      on_demand_tls: { enabled: true, zone: null },
      external_url: 'https://203-0-113-7.sslip.io',
      preview_domain: '203-0-113-7.sslip.io',
      letsencrypt: { email: null, environment: 'production' },
    })

    render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/projects']}>
            <AcmeContactEmailBanner />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(screen.getByRole('alert')).toBeTruthy()
    const input = screen.getByLabelText(
      "Let's Encrypt contact email"
    ) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'broken-email' } })
    fireEvent.submit(screen.getByRole('alert'))

    await screen.findByText(
      'Enter a valid email address, such as ops@your-domain.com'
    )

    fireEvent.click(screen.getByText('switch-zh'))

    await screen.findByText('请输入有效的邮箱地址，例如 ops@your-domain.com')
    expect(
      (screen.getByLabelText("Let's Encrypt 联系邮箱") as HTMLInputElement)
        .value
    ).toBe('broken-email')
    expect(screen.getByRole('button', { name: '保存邮箱' })).toBeTruthy()
    expect(
      screen.getByRole('link', { name: '打开设置' }).getAttribute('href')
    ).toBe('/settings')
  })

  test('ControlPlaneReachBanner switches en <-> zh-CN, keeps server reason/fix, and re-translates URL validation without resetting draft', async () => {
    const client = makeQueryClient()
    client.setQueryData(getControlPlaneReachQueryKey(), {
      state: 'not_reachable',
      cause: 'address',
      alarm_id: 42,
      reason: 'Container resolved localhost to 127.0.0.1',
      fix: 'Set external_url to your LAN IP',
    })
    client.setQueryData(['platform-settings'], {
      external_url: 'http://localhost:3000',
    })

    render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <AuthContext.Provider value={ADMIN_AUTH}>
          <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/projects']}>
              <ControlPlaneReachBanner />
            </MemoryRouter>
          </QueryClientProvider>
        </AuthContext.Provider>
      </I18nProvider>
    )

    const input = screen.getByLabelText('External URL') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'http://localhost:8080' } })
    fireEvent.submit(screen.getByRole('alert'))

    await screen.findByText(
      /Inside a container this name is the container itself/
    )

    fireEvent.click(screen.getByText('switch-zh'))

    await screen.findByText(/在容器内部，该名称指向容器自身/)
    expect((screen.getByLabelText('外部 URL') as HTMLInputElement).value).toBe(
      'http://localhost:8080'
    )
    expect(screen.getByText('已部署的应用无法连接到 Web.Casa')).toBeTruthy()
    expect(
      screen.getByText('Container resolved localhost to 127.0.0.1')
    ).toBeTruthy()
    expect(screen.getByText('Set external_url to your LAN IP')).toBeTruthy()
    expect(screen.getByRole('button', { name: '保存地址' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '暂不处理' })).toBeTruthy()
  })
})

describe('Global banners, RouteQueryFailureBanner, NotFound, ElapsedTime, SupportHelpLink i18n', () => {
  test('RouteQueryFailureBanner localizes single and retained failures across en <-> zh-CN', async () => {
    const client = new QueryClient()
    const error = { status: 500, title: 'Internal Server Error' }
    const observer = new QueryObserver(client, {
      queryKey: ['metrics', 'overview'],
      queryFn: () => Promise.reject(error),
      retry: false,
    })
    const stop = observer.subscribe(() => {})
    await observer.refetch().catch(() => {})

    render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <QueryClientProvider client={client}>
          <RouteQueryFailureBanner />
        </QueryClientProvider>
      </I18nProvider>
    )

    await screen.findByText('Data on this page unavailable')

    fireEvent.click(screen.getByText('switch-zh'))
    await screen.findByText('此页面的数据 暂时不可用')

    act(() => markReadFailureRetained(error))
    await screen.findByText('此页面的最新数据 暂时不可用')
    expect(screen.getByRole('button', { name: '重试' })).toBeTruthy()
    stop()
  })

  test('NotFound, SupportHelpLink, and ElapsedTime localize cleanly without restarting ElapsedTime interval', () => {
    const intervalSpy = spyOn(globalThis, 'setInterval')
    const now = Date.now()
    const startedAt = now - 42_000
    const fixedEnd = startedAt + 15_000

    try {
      render(
        <I18nProvider initialPreference="en">
          <LocaleControls />
          <MemoryRouter>
            <NotFound />
            <SupportHelpLink />
            <div data-testid="live-elapsed">
              <ElapsedTime startedAt={startedAt} />
            </div>
            <div data-testid="ended-elapsed">
              <ElapsedTime startedAt={startedAt} endedAt={fixedEnd} />
            </div>
          </MemoryRouter>
        </I18nProvider>
      )

      expect(screen.getByText('404 - Page Not Found')).toBeTruthy()
      expect(screen.getByTestId('ended-elapsed').textContent).toBe('15s')
      expect(intervalSpy.mock.calls.length).toBe(1)

      fireEvent.click(screen.getByText('switch-zh'))

      expect(screen.getByText('404 - 页面未找到')).toBeTruthy()
      expect(screen.getByText('你访问的页面不存在或已被移动。')).toBeTruthy()
      expect(screen.getByText('返回仪表盘')).toBeTruthy()
      expect(screen.getByTestId('ended-elapsed').textContent).toBe('15 秒')
      expect(screen.getByTestId('live-elapsed').textContent).toMatch(/^\d+ 秒$/)
      expect(intervalSpy.mock.calls.length).toBe(1)

      const link = screen.getByRole('link', {
        name: '在 GitHub Issues 反馈（在新标签页打开）',
      })
      expect(link.getAttribute('href')).toBe(GITHUB_ISSUES_URL)
    } finally {
      intervalSpy.mockRestore()
    }
  })

  test('DiskSpaceAlert, UpdateAvailableBanner, AiHarnessPendingBanner, and ComposeVersionAlert render in zh-CN preserving technical values', () => {
    const client = makeQueryClient()
    client.setQueryData(getDiskStatusQueryKey(), {
      enabled: true,
      alerts: [
        {
          mount_point: '/var/lib/docker',
          usage_percent: 93.4,
          available_human: '1.8 GB',
        },
        {
          mount_point: '/data',
          usage_percent: 82.0,
          available_human: '5.0 GB',
        },
      ],
    })
    client.setQueryData(getUpdateStatusQueryKey(), {
      update_available: true,
      security_update: true,
      current_version: '0.1.0',
      latest_version: '0.2.0',
      channel: 'stable',
      release_url: 'https://example.com/releases/0.2.0',
      docs_url: 'https://example.com/docs/upgrade',
    })
    client.setQueryData(getUpdateCapabilityQueryKey(), { allowed: true })
    client.setQueryData(getAiHarnessStatusQueryKey(), {
      status: 'waiting',
      pending_key_id: 9,
      created_at: '2026-01-01T00:00:00Z',
    })
    client.setQueryData(getComposeStatusQueryKey(), {
      applicable: true,
      probed: true,
      available: true,
      supported: false,
      version: '2.18.0',
      minimum_version: '2.24.0',
      problem: null,
    })

    render(
      <I18nProvider initialPreference="zh-CN">
        <AuthContext.Provider value={ADMIN_AUTH}>
          <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/projects']}>
              <DiskSpaceAlert />
              <UpdateAvailableBanner />
              <AiHarnessPendingBanner />
              <ComposeVersionAlert />
            </MemoryRouter>
          </QueryClientProvider>
        </AuthContext.Provider>
      </I18nProvider>
    )

    // DiskSpaceAlert
    expect(screen.getByText('磁盘空间严重不足')).toBeTruthy()
    expect(screen.getByText('/var/lib/docker')).toBeTruthy()
    expect(screen.getByText('已使用 93.4%')).toBeTruthy()
    expect(screen.getByText('磁盘设置')).toBeTruthy()
    expect(screen.getByLabelText('关闭磁盘空间警告')).toBeTruthy()

    // UpdateAvailableBanner
    expect(screen.getByText('有安全更新可用 — 建议立即升级')).toBeTruthy()
    expect(screen.getByText('0.1.0')).toBeTruthy()
    expect(screen.getAllByText('0.2.0').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: '立即更新' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '发布说明' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '升级指南' })).toBeTruthy()
    expect(screen.getByLabelText('关闭更新通知')).toBeTruthy()

    // AiHarnessPendingBanner
    expect(screen.getByText('完成 AI 工具链连接')).toBeTruthy()
    expect(screen.getByRole('link', { name: '立即验证' })).toBeTruthy()

    // ComposeVersionAlert
    expect(screen.getByText('Docker Compose 需要升级')).toBeTruthy()
    expect(screen.getByLabelText('关闭 Docker Compose 警告')).toBeTruthy()
  })
})

describe('MultiServiceTemplate helpers and configurator i18n', () => {
  test('validateMultiServiceForm and serviceSourceLabel localize with t while preserving default English', () => {
    const tpl = sampleTemplate()
    const base = { scheme: 'https' as const, host: 'example.com' }
    const names = defaultServiceNames(tpl, slugifyProjectName('Shop'))
    const invalidState: MultiServiceFormState = {
      target: 'existing_project',
      projectName: '',
      groupId: null,
      serviceNames: [
        { templateService: 'web', name: 'dup' },
        { templateService: 'api', name: 'DUP' },
      ],
      variables: initialVariables(tpl, names, base),
      databases: [{ type: 'postgres', mode: 'existing', serviceId: null }],
    }

    const enIssues = validateMultiServiceForm(tpl, invalidState)
    expect(enIssues.map((i) => i.message)).toContain('Choose a project')
    expect(enIssues.map((i) => i.message)).toContain(
      'Each service needs its own name'
    )
    expect(enIssues.map((i) => i.message)).toContain('A value is required')
    expect(enIssues.map((i) => i.message)).toContain(
      'Choose a database to link'
    )

    const zhIssues = validateMultiServiceForm(tpl, invalidState, zhT)
    expect(zhIssues.map((i) => i.message)).toContain('请选择一个项目')
    expect(zhIssues.map((i) => i.message)).toContain(
      '每个服务需要使用唯一的名称'
    )
    expect(zhIssues.map((i) => i.message)).toContain('此项为必填')
    expect(zhIssues.map((i) => i.message)).toContain('请选择要关联的数据库')

    expect(serviceSourceLabel({ image: 'nginx:1.27' }, zhT)).toBe(
      '镜像 nginx:1.27'
    )
    expect(serviceSourceLabel({ directory: './api' }, zhT)).toBe(
      '从源码的 api 目录构建'
    )
    expect(
      serviceSourceLabel(
        {
          git: { url: 'https://github.com/example/shop', ref: 'main' },
          directory: './api',
        },
        zhT
      )
    ).toBe('从 https://github.com/example/shop 的 api 目录构建')
  })

  test('MultiServiceTemplateConfigurator preserves drafts, re-translates structured submit errors, and keeps idempotency_key across locale switches', async () => {
    const submittedKeys: string[] = []
    let attempt = 0

    mockApi({
      'GET /project-groups': () => jsonResponse([]),
      'GET /external-services': () => jsonResponse([]),
      'GET /settings': () => jsonResponse({}),
      'POST /templates/shop/instantiate': async (req) => {
        const body = (await req.json()) as { idempotency_key: string }
        submittedKeys.push(body.idempotency_key)
        attempt += 1
        if (attempt === 1) {
          // Opaque 500 with no detail/title so fallback copy is used
          return new Response('', { status: 500 })
        }
        // 409 conflict with server detail (keeps idempotencyKey)
        return jsonResponse(
          {
            title: 'Conflict',
            detail: 'Slug "custom-shop" is already taken',
            status: 409,
          },
          409
        )
      },
    })

    const tpl = sampleTemplate()
    const client = makeQueryClient()

    render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <PresetContext.Provider value={EMPTY_PRESETS}>
          <QueryClientProvider client={client}>
            <MemoryRouter>
              <MultiServiceTemplateConfigurator template={tpl} />
            </MemoryRouter>
          </QueryClientProvider>
        </PresetContext.Provider>
      </I18nProvider>
    )

    // Edit project name and required env vars
    const projectNameInput = screen.getByLabelText(
      'Project name'
    ) as HTMLInputElement
    fireEvent.change(projectNameInput, { target: { value: 'Custom Shop' } })

    const stripeInput = screen.getByLabelText(
      'Value of STRIPE_KEY'
    ) as HTMLInputElement
    fireEvent.change(stripeInput, { target: { value: 'sk_live_demo' } })

    const emailInput = screen.getByLabelText(
      'Value of SUPPORT_EMAIL'
    ) as HTMLInputElement
    fireEvent.change(emailInput, { target: { value: 'ops@example.com' } })

    // First submit -> opaque 500 -> structured submitFailed fallback
    fireEvent.click(screen.getByRole('button', { name: 'Create 2 services' }))
    await screen.findByText('The services were not created')
    await screen.findByText('The template could not be created.')

    // Switch to zh-CN: fallback message updates live and drafts are preserved!
    fireEvent.click(screen.getByText('switch-zh'))
    await screen.findByText('未能创建服务')
    await screen.findByText('无法创建此模板。')
    expect((screen.getByLabelText('项目名称') as HTMLInputElement).value).toBe(
      'Custom Shop'
    )
    expect(
      (screen.getByLabelText('STRIPE_KEY 的值') as HTMLInputElement).value
    ).toBe('sk_live_demo')
    expect(
      (screen.getByLabelText('SUPPORT_EMAIL 的值') as HTMLInputElement).value
    ).toBe('ops@example.com')

    // Second submit -> 409 with server detail, keeping exact same idempotency_key
    fireEvent.click(screen.getByRole('button', { name: '创建 2 个服务' }))
    await screen.findByText('Slug "custom-shop" is already taken')

    // Switch back to en: server detail stays verbatim while alert title updates
    fireEvent.click(screen.getByText('switch-en'))
    await screen.findByText('The services were not created')
    expect(screen.getByText('Slug "custom-shop" is already taken')).toBeTruthy()

    await waitFor(() => expect(submittedKeys.length).toBe(2))
    expect(submittedKeys[0]).toBe(submittedKeys[1])
  })

  test('MultiServiceTemplateConfigurator re-translates client validation errors on locale change without losing drafts', async () => {
    mockApi({
      'GET /project-groups': () => jsonResponse([]),
      'GET /external-services': () => jsonResponse([]),
      'GET /settings': () => jsonResponse({}),
    })

    const tpl = sampleTemplate({
      service_definitions: [
        service('web', { exposed_port: 3000, env_vars: [] }),
        service('api', { directory: './api', env_vars: [] }),
      ],
      shared_env_vars: [],
    })
    const client = makeQueryClient()

    render(
      <I18nProvider initialPreference="en">
        <LocaleControls />
        <PresetContext.Provider value={EMPTY_PRESETS}>
          <QueryClientProvider client={client}>
            <MemoryRouter>
              <MultiServiceTemplateConfigurator template={tpl} />
            </MemoryRouter>
          </QueryClientProvider>
        </PresetContext.Provider>
      </I18nProvider>
    )

    const projectNameInput = screen.getByLabelText(
      'Project name'
    ) as HTMLInputElement
    fireEvent.change(projectNameInput, { target: { value: '!!!' } })

    fireEvent.click(screen.getByRole('button', { name: 'Create 2 services' }))
    await screen.findByText('Use at least one letter or number')

    fireEvent.click(screen.getByText('switch-zh'))
    await screen.findByText('至少包含一个英文字母或数字')
    expect((screen.getByLabelText('项目名称') as HTMLInputElement).value).toBe(
      '!!!'
    )

    // The localized placeholder example itself must pass project name validation
    const zhPlaceholder = (
      screen.getByLabelText('项目名称') as HTMLInputElement
    ).placeholder
    expect(zhPlaceholder).toBe('my-project')
    fireEvent.change(screen.getByLabelText('项目名称'), {
      target: { value: zhPlaceholder },
    })
    expect(
      validateMultiServiceForm(
        tpl,
        {
          target: 'new_project',
          projectName: zhPlaceholder,
          groupId: null,
          serviceNames: [
            { templateService: 'web', name: `${zhPlaceholder}-web` },
            { templateService: 'api', name: `${zhPlaceholder}-api` },
          ],
          variables: [],
          databases: [],
        },
        (key, values) => translate('zh-CN', key, values)
      )
    ).toEqual([])
  })
})
