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
import type { ProjectGroupResponse } from '@/api/client'
import { PresetContext } from '@/contexts/PresetContext-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ConnectRepositoryPanel } from './ConnectRepositoryPanel'
import { DisconnectRepositoryDialog } from './DisconnectRepositoryDialog'
import { ImportServicesDialog } from './ImportServicesDialog'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const GROUP: ProjectGroupResponse = {
  id: 7,
  name: 'Shop',
  slug: 'shop',
  description: null,
  projects: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const GROUP_WITH_REPO: ProjectGroupResponse = {
  ...GROUP,
  repository: {
    git_provider_connection_id: 11,
    public_provider: null,
    repo_owner: 'acme',
    repo_name: 'shop',
    main_branch: 'main',
  },
}

const PRESETS = {
  presets: [],
  isLoading: false,
  error: null,
  getPresetBySlug: () => undefined,
}

const NO_CONNECTIONS = {
  'GET /git-connections': () =>
    jsonResponse({ connections: [], page: 1, per_page: 20, total_count: 0 }),
  'GET /git-providers': () => jsonResponse([]),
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

test('ConnectRepositoryPanel re-translates UI and client URL validation across en -> zh-CN -> en while preserving input and server errors', async () => {
  const api = mockApi({
    ...NO_CONNECTIONS,
    'GET /git/public/github/acme/shop': () =>
      jsonResponse({
        default_branch: 'main',
        forks: 0,
        full_name: 'acme/shop',
        name: 'shop',
        owner: 'acme',
      }),
    'PUT /project-groups/7/repository': () =>
      jsonResponse(
        { title: 'Bad Gateway', detail: 'Repository is unreachable' },
        502
      ),
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <PresetContext.Provider value={PRESETS}>
            <MemoryRouter>
              <LocaleControls />
              <ConnectRepositoryPanel
                group={GROUP}
                title="Connect a repository"
                description="Connect once."
                onCancel={() => {}}
                onConnected={() => {}}
              />
            </MemoryRouter>
          </PresetContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    await settle()

    const body = within(document.body)
    const input = body.getByLabelText('Repository URL') as HTMLInputElement

    // Trigger client validation error
    await act(async () => {
      fireEvent.change(input, { target: { value: 'not-a-valid-url' } })
    })
    await settle()

    expect(
      body.getAllByText(
        'Enter a repository URL like https://github.com/owner/repo'
      ).length
    ).toBe(2)

    // Switch en -> zh-CN: validation message and labels update live, input kept
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(
        body.getAllByText('请输入仓库 URL，例如 https://github.com/owner/repo')
          .length
      ).toBe(2)
    })
    expect(body.getByRole('tab', { name: 'Git 连接' })).toBeTruthy()
    expect(body.getByRole('tab', { name: '公开仓库' })).toBeTruthy()
    expect(body.getByRole('button', { name: '保存仓库' })).toBeTruthy()
    expect(input.value).toBe('not-a-valid-url')

    // Switch zh-CN -> en: reverts cleanly while keeping user input
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(
        body.getAllByText(
          'Enter a repository URL like https://github.com/owner/repo'
        ).length
      ).toBe(2)
    })
    expect(input.value).toBe('not-a-valid-url')

    // Enter a valid public repo URL and submit to trigger a server root error
    await act(async () => {
      fireEvent.change(input, {
        target: { value: 'https://github.com/acme/shop' },
      })
    })
    await settle()

    await act(async () => {
      fireEvent.click(body.getByRole('button', { name: 'Save repository' }))
    })
    await settle()

    await waitFor(() => {
      const alerts = body.getAllByRole('alert').map((a) => a.textContent ?? '')
      expect(alerts.some((t) => t.includes('Repository is unreachable'))).toBe(
        true
      )
    })

    // Switching language preserves the server root error and entered URL
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await settle()

    expect(body.getByRole('button', { name: '保存仓库' })).toBeTruthy()
    expect(input.value).toBe('https://github.com/acme/shop')
    const alertsZh = body.getAllByRole('alert').map((a) => a.textContent ?? '')
    expect(alertsZh.some((t) => t.includes('Repository is unreachable'))).toBe(
      true
    )
  } finally {
    api.restore()
  }
})

test('ImportServicesDialog re-translates rows.*.name validation and structured failure states across en -> zh-CN -> en without resetting user edits', async () => {
  const api = mockApi({
    'GET /project-groups/7/repository': () =>
      jsonResponse({
        repository: {
          repository_id: 42,
          git_provider_connection_id: 11,
          public_provider: null,
          repo_owner: 'acme',
          repo_name: 'shop',
          main_branch: 'main',
        },
      }),
    'GET /repositories/42/preset/live': () =>
      jsonResponse({
        presets: [
          {
            path: './apps/web',
            preset: 'nextjs',
            presetLabel: 'Next.js',
            projectType: 'frontend',
          },
          {
            path: './apps/api',
            preset: 'rust',
            presetLabel: 'Rust',
            projectType: 'server',
          },
        ],
      }),
    'POST /project-groups/7/import': () =>
      jsonResponse({
        id: 99,
        kind: 'import',
        name: 'Shop',
        status: 'running',
        error: null,
        services: [
          {
            template_service: 'custom-web',
            name: 'custom-web',
            slug: 'custom-web',
            project_id: null,
          },
        ],
        steps: [
          {
            key: 'service:custom-web',
            label: 'Create service',
            status: 'pending',
            error: null,
          },
        ],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      }),
    'GET /instantiations/99': () =>
      jsonResponse({
        id: 99,
        kind: 'import',
        name: 'Shop',
        status: 'failed',
        error: 'quota exceeded',
        services: [
          {
            template_service: 'custom-web',
            name: 'custom-web',
            slug: 'custom-web',
            project_id: null,
          },
        ],
        steps: [
          {
            key: 'service:custom-web',
            label: 'Create service',
            status: 'pending',
            error: null,
          },
        ],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      }),
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <MemoryRouter>
            <LocaleControls />
            <ImportServicesDialog
              group={GROUP_WITH_REPO}
              open
              onOpenChange={() => {}}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    const body = within(document.body)

    // Wait for scanned apps to populate
    const webInput = (await body.findByLabelText(
      'Service name for apps/web'
    )) as HTMLInputElement
    const apiInput = body.getByLabelText(
      'Service name for apps/api'
    ) as HTMLInputElement
    const apiCheckbox = body.getByRole('checkbox', { name: 'Add apps/api' })

    expect(body.getByText('Add services from the repository')).toBeTruthy()
    expect(body.getByText('2 apps found · 2 selected')).toBeTruthy()

    // Uncheck apps/api and clear apps/web name to trigger rows.0.name validation
    await act(async () => {
      fireEvent.click(apiCheckbox)
      fireEvent.change(webInput, { target: { value: '' } })
    })
    await settle()

    expect(apiCheckbox.getAttribute('data-state')).toBe('unchecked')
    expect(body.getByRole('button', { name: 'Add 1 service' })).toBeTruthy()

    await act(async () => {
      fireEvent.click(body.getByRole('button', { name: 'Add 1 service' }))
    })

    await waitFor(() => {
      expect(body.getByText('Give the service a name.')).toBeTruthy()
    })

    // Switch en -> zh-CN: rows.0.name error re-translates live; user edits and unchecked state stay intact
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    await waitFor(() => {
      expect(body.getByText('请填写服务名称。')).toBeTruthy()
    })
    expect(body.getByText('从仓库添加服务')).toBeTruthy()
    expect(body.getByText('发现 2 个应用 · 已选 1 个')).toBeTruthy()
    expect(body.getByRole('button', { name: '添加 1 个服务' })).toBeTruthy()
    expect(webInput.value).toBe('')
    expect(apiCheckbox.getAttribute('data-state')).toBe('unchecked')
    expect(apiInput.value).toBe('api')

    // Switch zh-CN -> en: validation message reverts cleanly, edits still intact
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    await waitFor(() => {
      expect(body.getByText('Give the service a name.')).toBeTruthy()
    })
    expect(webInput.value).toBe('')
    expect(apiCheckbox.getAttribute('data-state')).toBe('unchecked')

    // Give apps/web a custom name and trigger an import that fails with server detail
    await act(async () => {
      fireEvent.change(webInput, { target: { value: 'custom-web' } })
    })
    await act(async () => {
      fireEvent.click(body.getByRole('button', { name: 'Add 1 service' }))
    })

    await waitFor(() => {
      expect(body.getByText('Not added yet: quota exceeded')).toBeTruthy()
      expect(
        body.getByText(
          'The import stopped: quota exceeded. Retrying continues where it stopped; services already added are kept.'
        )
      ).toBeTruthy()
    })

    // Switch en -> zh-CN: structured import error & row failure re-translate live while preserving server detail
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    await waitFor(() => {
      expect(body.getByText('尚未添加：quota exceeded')).toBeTruthy()
      expect(
        body.getByText(
          '导入已停止：quota exceeded。重试将从中断处继续，已添加的服务会被保留。'
        )
      ).toBeTruthy()
    })
    expect(body.getByRole('button', { name: '重试' })).toBeTruthy()

    // Switch zh-CN -> en: reverts cleanly
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    await waitFor(() => {
      expect(body.getByText('Not added yet: quota exceeded')).toBeTruthy()
    })
  } finally {
    api.restore()
  }
})

test('DisconnectRepositoryDialog keeps actual owner/repo verbatim while re-translating labels across en -> zh-CN -> en', async () => {
  const view = render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={makeClient()}>
        <MemoryRouter>
          <LocaleControls />
          <DisconnectRepositoryDialog
            group={GROUP_WITH_REPO}
            open
            onOpenChange={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )

  const body = within(document.body)
  expect(body.getByRole('button', { name: 'Disconnect' })).toBeTruthy()
  expect(body.getAllByText(/acme\/shop/).length).toBeGreaterThan(0)

  await act(async () => {
    fireEvent.click(view.getByText('switch-zh'))
  })

  await waitFor(() => {
    expect(body.getByRole('button', { name: '断开连接' })).toBeTruthy()
  })
  expect(body.getAllByText(/acme\/shop/).length).toBeGreaterThan(0)
  expect(
    body.getByText(/各服务仍会继续从当前的仓库、分支和子目录部署/)
  ).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByText('switch-en'))
  })

  await waitFor(() => {
    expect(body.getByRole('button', { name: 'Disconnect' })).toBeTruthy()
  })
  expect(body.getAllByText(/acme\/shop/).length).toBeGreaterThan(0)
})

test('ConnectRepositoryPanel with a Git connection preserves picked repository and branch across en -> zh-CN -> en', async () => {
  const api = mockApi({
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
    'GET /git-providers': () =>
      jsonResponse([{ id: 3, name: 'GitHub', provider_type: 'github' }]),
    'GET /git-connections/11/repositories': () =>
      jsonResponse({
        repositories: [
          {
            id: 2,
            name: 'admin-console',
            owner: 'acme',
            full_name: 'acme/admin-console',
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
    'GET /repositories/acme/admin-console/branches': () =>
      jsonResponse({ branches: [{ name: 'main', is_default: true }] }),
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <PresetContext.Provider value={PRESETS}>
            <MemoryRouter>
              <LocaleControls />
              <ConnectRepositoryPanel
                group={GROUP}
                title="Connect a repository"
                description="Connect once."
                onCancel={() => {}}
                onConnected={() => {}}
              />
            </MemoryRouter>
          </PresetContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    const body = within(document.body)
    await waitFor(() => expect(body.getByText('admin-console')).toBeTruthy())
    expect(body.getByRole('combobox', { name: 'Git connection' })).toBeTruthy()
    expect(body.getByText('(organization)')).toBeTruthy()

    // Select repository
    await act(async () => {
      fireEvent.click(body.getByText('admin-console').closest('button')!)
    })
    await settle()

    expect(body.getByText('acme/admin-console')).toBeTruthy()
    expect(body.getAllByText('Private').length).toBeGreaterThan(0)
    expect(
      body
        .getByRole('button', { name: 'Save repository' })
        .getAttribute('aria-disabled')
    ).toBe('false')

    // Switch en -> zh-CN: picked repository & savable state stay intact, labels translate
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    await waitFor(() => {
      expect(body.getByRole('combobox', { name: 'Git 连接' })).toBeTruthy()
    })
    expect(body.getByText('(组织)')).toBeTruthy()
    expect(body.getByText('acme/admin-console')).toBeTruthy()
    expect(body.getAllByText('私有').length).toBeGreaterThan(0)
    expect(
      body
        .getByRole('button', { name: '保存仓库' })
        .getAttribute('aria-disabled')
    ).toBe('false')

    // Switch zh-CN -> en: reverts cleanly while keeping selection
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    await waitFor(() => {
      expect(
        body.getByRole('combobox', { name: 'Git connection' })
      ).toBeTruthy()
    })
    expect(body.getByText('(organization)')).toBeTruthy()
    expect(body.getByText('acme/admin-console')).toBeTruthy()
    expect(
      body
        .getByRole('button', { name: 'Save repository' })
        .getAttribute('aria-disabled')
    ).toBe('false')
  } finally {
    api.restore()
  }
})
