// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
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
import type {
  ExternalServiceInfo,
  TemplateResponse,
} from '@/api/client/types.gen'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  useI18n,
} from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { TemplateCard } from './TemplateCard'
import { TemplateCatalogEmptyState } from './TemplateCatalogEmptyState'
import { TemplateConfigurator } from './TemplateConfigurator'
import { TemplateList } from './TemplateList'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const VALID_DIGEST =
  'ghcr.io/example/demo-app@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

const STARTER_TEMPLATE: TemplateResponse = {
  slug: 'starter-next',
  name: 'Starter App',
  version: '1.0.0',
  description: 'A starter template with managed storage.',
  preset: 'nextjs',
  kind: 'starter',
  is_featured: true,
  tags: ['web', 'fullstack', 'ssr', 'react', 'edge'],
  features: ['Auth', 'API Routes', 'Analytics'],
  databases: ['postgres', 'minio'],
  services: ['postgres', 'minio'],
  env_vars: [],
  shared_env_vars: [],
  git: {
    url: 'https://github.com/example-org/starter-next',
    ref: 'main',
  },
  image: null,
  image_url: null,
  screenshot_url: 'https://example.com/preview.png',
  command: null,
  exposed_port: null,
  health_check_path: null,
  resources: null,
  routes: [],
  service_definitions: [],
  managed_service_bindings: {},
}

const IMAGE_TEMPLATE: TemplateResponse = {
  slug: 'image-demo',
  name: 'Demo Service',
  version: '1.0.0',
  description: 'Prebuilt container image template.',
  preset: 'docker',
  kind: 'app',
  is_featured: false,
  tags: ['self-hosted'],
  features: ['One-click'],
  databases: ['postgres'],
  services: ['postgres'],
  env_vars: [],
  shared_env_vars: [],
  git: {
    url: 'https://github.com/example-org/image-demo',
    ref: 'main',
  },
  image: VALID_DIGEST,
  image_url: null,
  screenshot_url: null,
  command: ['serve'],
  exposed_port: 8080,
  health_check_path: '/health',
  resources: {
    cpu_request: 500_000,
    cpu_limit: 1_000_000,
    memory_request: 512,
    memory_limit: 1024,
  },
  routes: [],
  service_definitions: [],
  managed_service_bindings: {},
}

const EXISTING_POSTGRES: ExternalServiceInfo = {
  id: 101,
  name: 'main-db',
  service_type: 'postgres',
  status: 'running',
  topology: 'standalone',
  version: '16',
  created_at: '2026-04-10T12:00:00Z',
  updated_at: '2026-04-10T12:00:00Z',
}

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

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
}

function baseConfiguratorRoutes() {
  return {
    'GET /external-services': () => jsonResponse([EXISTING_POSTGRES]),
    'GET /external-services/101/preview-environment-names': () =>
      jsonResponse(['POSTGRES_URL']),
    'GET /deployments/managed-environment-variables': () =>
      jsonResponse([
        {
          name: 'TEMPS_MANAGED_PORT',
          source: 'temps',
          is_user_overridable: false,
          description: 'Runtime listening port',
        },
      ]),
    'GET /projects/cloudflare-capability': () =>
      jsonResponse({
        configured: false,
        reason: null,
        setup_path: null,
        default_provider: 'none',
      }),
    'GET /git-connections': () =>
      jsonResponse({
        connections: [],
        page: 1,
        per_page: 20,
        total_count: 0,
      }),
    'GET /git-providers': () => jsonResponse([]),
  }
}

test('TemplateCatalogEmptyState switches live across en -> zh-CN -> en for starter and app kinds', async () => {
  const view = render(
    <I18nProvider initialPreference="en">
      <LocaleControls />
      <TemplateCatalogEmptyState
        kind="starter"
        onUseGitUrl={() => undefined}
        onBrowseRepositories={() => undefined}
      />
      <TemplateCatalogEmptyState kind="app" />
    </I18nProvider>
  )

  expect(view.container.textContent).toContain('No templates available')
  expect(view.container.textContent).toContain('No services available')
  expect(view.container.textContent).toContain(
    'Start from your own source while the catalog is empty.'
  )
  expect(view.getByRole('button', { name: 'Use a Git URL' })).toBeTruthy()
  expect(view.getByRole('button', { name: 'Browse repositories' })).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  expect(view.container.textContent).toContain('暂无可用模板')
  expect(view.container.textContent).toContain('暂无可用服务')
  expect(view.container.textContent).toContain(
    '目录为空时，可先从自己的代码源开始创建。'
  )
  expect(view.getByRole('button', { name: '使用 Git URL' })).toBeTruthy()
  expect(view.getByRole('button', { name: '浏览代码仓库' })).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  expect(view.container.textContent).toContain('No templates available')
  expect(view.container.textContent).toContain('No services available')
})

test('TemplateCard switches live across en -> zh-CN -> en while keeping template metadata verbatim', async () => {
  const view = render(
    <I18nProvider initialPreference="en">
      <LocaleControls />
      <TemplateCard template={STARTER_TEMPLATE} onClick={() => undefined} />
    </I18nProvider>
  )

  expect(view.getByAltText('Starter App preview')).toBeTruthy()
  expect(view.container.textContent).toContain('PostgreSQL, MinIO (Deprecated)')
  expect(view.container.textContent).toContain('Starter App')
  expect(view.container.textContent).toContain('nextjs')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  expect(view.getByAltText('Starter App 预览')).toBeTruthy()
  expect(view.container.textContent).toContain('PostgreSQL, MinIO（已弃用）')
  expect(view.container.textContent).toContain('Starter App')
  expect(view.container.textContent).toContain('nextjs')
  expect(view.container.textContent).toContain(
    'A starter template with managed storage.'
  )

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  expect(view.getByAltText('Starter App preview')).toBeTruthy()
  expect(view.container.textContent).toContain('PostgreSQL, MinIO (Deprecated)')
})

test('TemplateList switches live across en -> zh-CN -> en, preserving search draft and localizing error state', async () => {
  const api = mockApi({
    'GET /templates': () =>
      jsonResponse({
        templates: [STARTER_TEMPLATE],
        total: 1,
      }),
    'GET /templates/tags': () =>
      jsonResponse({
        tags: ['web', 'fullstack'],
      }),
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <LocaleControls />
          <TemplateList onTemplateSelect={() => undefined} />
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('1 of 1 templates')
    })
    const searchInput = view.getByPlaceholderText(
      'Search templates...'
    ) as HTMLInputElement
    expect(view.getByRole('button', { name: 'Featured' })).toBeTruthy()
    expect(
      view.getByRole('button', { name: 'Show templates as a grid' })
    ).toBeTruthy()
    expect(
      view.getByRole('button', { name: 'Show templates as a list' })
    ).toBeTruthy()
    expect(view.container.textContent).toContain('All')

    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'no-such-match' } })
    })
    expect(view.container.textContent).toContain('No templates found')
    expect(view.container.textContent).toContain(
      'Try adjusting your search or filters'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.getByPlaceholderText('搜索模板…')).toBeTruthy()
    expect(searchInput.value).toBe('no-such-match')
    expect(view.getByRole('button', { name: '精选' })).toBeTruthy()
    expect(
      view.getByRole('button', { name: '以网格视图显示模板' })
    ).toBeTruthy()
    expect(
      view.getByRole('button', { name: '以列表视图显示模板' })
    ).toBeTruthy()
    expect(view.container.textContent).toContain('全部')
    expect(view.container.textContent).toContain('未找到匹配的模板')
    expect(view.container.textContent).toContain('请尝试调整搜索词或筛选条件')
    expect(view.container.textContent).toContain('已显示 0 / 1 个模板')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.getByPlaceholderText('Search templates...')).toBeTruthy()
    expect(searchInput.value).toBe('no-such-match')
    expect(view.container.textContent).toContain('No templates found')
    view.unmount()
  } finally {
    api.restore()
  }

  const errorApi = mockApi({
    'GET /templates': () => jsonResponse({ detail: 'Catalog down' }, 500),
    'GET /templates/tags': () => jsonResponse({ tags: [] }),
  })

  try {
    const errorView = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <LocaleControls />
          <TemplateList onTemplateSelect={() => undefined} />
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(errorView.container.textContent).toContain(
        'Could not load the template catalog'
      )
    })
    expect(errorView.getByRole('button', { name: 'Retry' })).toBeTruthy()

    await act(async () => {
      fireEvent.click(errorView.getByRole('button', { name: 'switch-zh' }))
    })

    expect(errorView.container.textContent).toContain('无法加载模板目录')
    expect(errorView.getByRole('button', { name: '重试' })).toBeTruthy()
  } finally {
    errorApi.restore()
  }
})

test('TemplateConfigurator re-translates top-level, nested runtime, and env-var array Zod errors across en -> zh-CN -> en while preserving drafts', async () => {
  const api = mockApi(baseConfiguratorRoutes())

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <MemoryRouter>
            <LocaleControls />
            <TemplateConfigurator template={IMAGE_TEMPLATE} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await settle()

    const expectedEnDate = formatLocalizedDate(
      'en',
      EXISTING_POSTGRES.created_at,
      'date'
    )
    const expectedZhDate = formatLocalizedDate(
      'zh-CN',
      EXISTING_POSTGRES.created_at,
      'date'
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        `postgres · Created ${expectedEnDate}`
      )
    })

    // Expand runtime defaults section
    const configureTrigger = view.getByRole('button', {
      name: /Deploys instantly from a prebuilt image/,
    })
    await act(async () => {
      fireEvent.click(configureTrigger)
    })

    // Create top-level error (empty service name), nested runtime errors
    // (mutable image tag + CPU limit below request), and env var array errors
    // (invalid key + empty secret value).
    const serviceNameInput = view.getByLabelText(
      'Service name'
    ) as HTMLInputElement
    const imageInput = view.getByLabelText(
      'Container image'
    ) as HTMLInputElement
    const cpuRequestInput = view.getByLabelText(
      'CPU request'
    ) as HTMLInputElement
    const cpuLimitInput = view.getByLabelText('CPU limit') as HTMLInputElement

    await act(async () => {
      fireEvent.change(serviceNameInput, { target: { value: '' } })
      fireEvent.change(imageInput, {
        target: { value: 'ghcr.io/example/demo-app:latest' },
      })
      fireEvent.change(cpuRequestInput, { target: { value: '2' } })
      fireEvent.change(cpuLimitInput, { target: { value: '1' } })
    })

    // Add two custom environment variables
    const addVarButton = view.getByRole('button', { name: 'Add variable' })
    await act(async () => {
      fireEvent.click(addVarButton)
      fireEvent.click(addVarButton)
    })

    const keyInputs = view.getAllByPlaceholderText(
      'VARIABLE_NAME'
    ) as HTMLInputElement[]
    const valueInputs = view.getAllByPlaceholderText(
      'Enter value'
    ) as HTMLInputElement[]
    const secretCheckboxes = view.getAllByRole('checkbox', { name: 'Secret' })

    await act(async () => {
      fireEvent.change(keyInputs[0], { target: { value: '123-BAD' } })
      fireEvent.change(valueInputs[0], { target: { value: 'draft-value' } })
      fireEvent.change(keyInputs[1], { target: { value: 'MY_API_SECRET' } })
      fireEvent.click(secretCheckboxes[1])
    })

    // Submit to trigger all Zod client errors
    await act(async () => {
      fireEvent.submit(view.container.querySelector('form')!)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Service name is required')
      expect(view.container.textContent).toContain(
        'Image reference must use an immutable SHA-256 digest (name@sha256:…)'
      )
      expect(view.container.textContent).toContain(
        'CPU limit must be greater than or equal to the request'
      )
      expect(view.container.textContent).toContain(
        'Use letters, numbers, and underscores; the name cannot start with a number'
      )
      expect(view.container.textContent).toContain('A secret needs a value')
    })

    // Switch en -> zh-CN: all 5 client errors re-translate and all drafts stay intact
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('请输入服务名称')
      expect(view.container.textContent).toContain(
        '镜像引用必须使用不可变的 SHA-256 摘要（name@sha256:…）'
      )
      expect(view.container.textContent).toContain(
        'CPU 上限必须大于或等于请求值'
      )
      expect(view.container.textContent).toContain(
        '仅可使用字母、数字和下划线，且名称不能以数字开头'
      )
      expect(view.container.textContent).toContain('机密变量必须填写值')
    })

    expect(view.container.textContent).toContain(
      `postgres · 创建于 ${expectedZhDate}`
    )
    expect(view.container.textContent).toContain('服务配置')
    expect(view.container.textContent).toContain('默认运行时配置')
    expect(view.container.textContent).toContain('从模板创建服务')

    // Drafts & toggles preserved without form.reset()
    expect(imageInput.value).toBe('ghcr.io/example/demo-app:latest')
    expect(cpuRequestInput.value).toBe('2')
    expect(cpuLimitInput.value).toBe('1')
    expect(keyInputs[0].value).toBe('123-BAD')
    expect(valueInputs[0].value).toBe('draft-value')
    expect(keyInputs[1].value).toBe('MY_API_SECRET')
    expect(secretCheckboxes[1].getAttribute('data-state')).toBe('checked')
    const dbCard = within(view.container).getByRole('checkbox', {
      name: /main-db/,
    })
    expect(dbCard.getAttribute('aria-checked')).toBe('true')

    // Switch zh-CN -> en: all 5 client errors re-translate back to English
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Service name is required')
      expect(view.container.textContent).toContain(
        'Image reference must use an immutable SHA-256 digest (name@sha256:…)'
      )
      expect(view.container.textContent).toContain(
        'CPU limit must be greater than or equal to the request'
      )
      expect(view.container.textContent).toContain('A secret needs a value')
    })
    expect(imageInput.value).toBe('ghcr.io/example/demo-app:latest')
    expect(valueInputs[0].value).toBe('draft-value')
  } finally {
    api.restore()
  }
})

test('TemplateConfigurator keeps manual blocked-variable errors intact while re-translating nested client errors and preserving user drafts', async () => {
  const api = mockApi(baseConfiguratorRoutes())

  // Template whose default resources have cpu_request > cpu_limit so clicking
  // "Reset defaults" triggers a nested Zod client error on `runtime.cpuLimit`
  // without wiping the `type: 'manual'` error set on `environmentVariables.0.key`.
  const templateWithConflictingDefaults: TemplateResponse = {
    ...IMAGE_TEMPLATE,
    resources: {
      cpu_request: 2_000_000,
      cpu_limit: 1_000_000,
      memory_request: 512,
      memory_limit: 1024,
    },
  }

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <MemoryRouter>
            <LocaleControls />
            <TemplateConfigurator template={templateWithConflictingDefaults} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await settle()

    // Open runtime defaults and fix cpuLimit temporarily so submit reaches
    // handleSubmit and sets the `type: 'manual'` blocked-variable error.
    await act(async () => {
      fireEvent.click(
        view.getByRole('button', {
          name: /Deploys instantly from a prebuilt image/,
        })
      )
    })

    const serviceNameInput = view.getByLabelText(
      'Service name'
    ) as HTMLInputElement
    const cpuLimitInput = view.getByLabelText('CPU limit') as HTMLInputElement

    await act(async () => {
      fireEvent.change(serviceNameInput, {
        target: { value: 'My Draft Service' },
      })
      fireEvent.change(cpuLimitInput, { target: { value: '4' } })
    })

    // Add a variable that collides with Temps' non-overridable managed variable
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
    })

    const keyInput = view.getByPlaceholderText(
      'VARIABLE_NAME'
    ) as HTMLInputElement
    const valueInput = view.getByPlaceholderText(
      'Enter value'
    ) as HTMLInputElement
    await act(async () => {
      fireEvent.change(keyInput, { target: { value: 'TEMPS_MANAGED_PORT' } })
      fireEvent.change(valueInput, { target: { value: '9090' } })
    })

    // Submit -> Zod passes, handleSubmit calls form.setError(..., { type: 'manual' })
    await act(async () => {
      fireEvent.submit(view.container.querySelector('form')!)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Web.Casa provides this variable automatically at deployment'
      )
    })

    // Now click "Reset defaults" to trigger a nested Zod client error on
    // `runtime.cpuLimit` while `environmentVariables.0.key` still holds its manual error.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Reset defaults' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'CPU limit must be greater than or equal to the request'
      )
      expect(view.container.textContent).toContain(
        'Web.Casa provides this variable automatically at deployment'
      )
    })

    // Switch en -> zh-CN:
    // - nested client error (`runtime.cpuLimit`) re-translates to Chinese
    // - manual error (`environmentVariables.0.key`) is NOT cleared
    // - user drafts (`My Draft Service`, `TEMPS_MANAGED_PORT`, `9090`) stay intact
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'CPU 上限必须大于或等于请求值'
      )
    })
    expect(view.container.textContent).toContain(
      'Web.Casa provides this variable automatically at deployment'
    )
    expect(serviceNameInput.value).toBe('My Draft Service')
    expect(keyInput.value).toBe('TEMPS_MANAGED_PORT')
    expect(valueInput.value).toBe('9090')

    // Switch zh-CN -> en:
    // - nested client error re-translates back to English
    // - manual error still intact, user drafts still intact
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'CPU limit must be greater than or equal to the request'
      )
    })
    expect(view.container.textContent).toContain(
      'Web.Casa provides this variable automatically at deployment'
    )
    expect(serviceNameInput.value).toBe('My Draft Service')
    expect(keyInput.value).toBe('TEMPS_MANAGED_PORT')
    expect(valueInput.value).toBe('9090')
  } finally {
    api.restore()
  }
})

test('TemplateConfigurator localizes Git fork controls and RepositoryPreview across en -> zh-CN -> en without resetting toggles', async () => {
  const api = mockApi({
    ...baseConfiguratorRoutes(),
    'GET /git-connections': () =>
      jsonResponse({
        connections: [
          {
            id: 42,
            provider_id: 7,
            account_name: 'acme-dev',
            account_type: 'User',
            is_active: true,
          },
        ],
        page: 1,
        per_page: 20,
        total_count: 1,
      }),
    'GET /git-providers': () =>
      jsonResponse([
        {
          id: 7,
          name: 'GitHub',
          provider_type: 'github',
          is_active: true,
        },
      ]),
  })

  const gitTemplate: TemplateResponse = {
    ...STARTER_TEMPLATE,
    databases: [],
    services: [],
  }

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <MemoryRouter>
            <LocaleControls />
            <TemplateConfigurator template={gitTemplate} onCancel={() => {}} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Repository will be created at:'
      )
    })
    expect(view.container.textContent).toContain('github.com/acme-dev/')
    expect(view.container.textContent).toContain('Private repository')
    expect(view.container.textContent).toContain('Automatic deployments')
    expect(view.getByRole('button', { name: 'Cancel' })).toBeTruthy()

    // Toggle Private repository off and customize repo name
    const privateCheckbox = view.getByRole('checkbox', {
      name: 'Private repository',
    })
    const repoInput = view.getByLabelText('Repository name') as HTMLInputElement
    await act(async () => {
      fireEvent.click(privateCheckbox)
      fireEvent.change(repoInput, { target: { value: 'custom-fork-repo' } })
    })
    expect(privateCheckbox.getAttribute('data-state')).toBe('unchecked')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('代码仓库将创建于：')
    expect(view.container.textContent).toContain(
      'github.com/acme-dev/custom-fork-repo'
    )
    expect(view.container.textContent).toContain('私有仓库')
    expect(view.container.textContent).toContain('自动部署')
    expect(view.getByRole('button', { name: '取消' })).toBeTruthy()
    expect(repoInput.value).toBe('custom-fork-repo')
    expect(privateCheckbox.getAttribute('data-state')).toBe('unchecked')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(view.container.textContent).toContain(
      'Repository will be created at:'
    )
    expect(repoInput.value).toBe('custom-fork-repo')
    expect(privateCheckbox.getAttribute('data-state')).toBe('unchecked')
  } finally {
    api.restore()
  }
})
