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
import { MemoryRouter } from 'react-router'
import type { ApiKeyResponse, CreateApiKeyRequest } from '@/api/client'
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
import { ApiKeyCreateModal } from './ApiKeyCreateModal'
import { ApiKeyEditModal } from './ApiKeyEditModal'
import { ApiKeyTable } from './ApiKeyTable'
import { AuditLogItemRow } from '@/components/audit/AuditLogItem-components'
import {
  formatDeploymentTokenLabel,
  getCategoryLabel,
  getVaultAuditLabel,
} from '@/components/audit/AuditLogItem-shared'
import { RolePermissionDetails } from '@/components/users/RolePermissionDetails'
import { TeamFieldHint } from '@/components/users/TeamFieldHint'
import { UserEditDialog } from '@/components/users/UserEditDialog'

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

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

describe('ApiKeyCreateModal i18n', () => {
  test('re-translates Zod client validation errors across en -> zh-CN -> en while preserving drafts and role selection', async () => {
    const api = mockApi({
      'GET /projects': () =>
        jsonResponse({ projects: [], total: 0, page: 1, per_page: 100 }),
      'GET /api-keys/permissions': () =>
        jsonResponse({
          roles: [
            {
              name: 'reader',
              description: 'Read-only access',
              permissions: ['projects:read'],
            },
          ],
          permissions: [],
        }),
    })

    let submitCount = 0
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={createQueryClient()}>
          <LocaleSwitcher />
          <ApiKeyCreateModal
            open
            onOpenChange={() => {}}
            onSubmit={(_data: CreateApiKeyRequest) => {
              submitCount += 1
            }}
            isPending={false}
            newKeySecret={null}
            onKeySecretDismiss={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    try {
      await waitFor(() => expect(view.getAllByRole('combobox').length).toBe(2))
      const selects = view.getAllByRole('combobox')
      fireEvent.click(selects[selects.length - 1]!)
      fireEvent.click(await view.findByRole('option', { name: /reader/ }))

      // Set an expired date while leaving name empty to trigger both Zod errors.
      const dateInput = document.body.querySelector(
        'input[type="date"]'
      ) as HTMLInputElement
      expect(dateInput).toBeTruthy()
      fireEvent.change(dateInput, { target: { value: '2020-01-01' } })

      await act(async () => {
        fireEvent.submit(
          view.getByRole('button', { name: 'Create' }).closest('form')!
        )
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain('Name is required')
        expect(document.body.textContent).toContain(
          'Expiration date must be greater than today'
        )
      })
      expect(submitCount).toBe(0)

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain('创建 API 密钥')
        expect(document.body.textContent).toContain('名称不能为空')
        expect(document.body.textContent).toContain('过期日期必须晚于今天')
      })
      // Draft date and selected role/permissions stay intact (no reset on locale switch).
      expect(dateInput.value).toBe('2020-01-01')
      expect(document.body.textContent).toContain('projects:read')
      expect(submitCount).toBe(0)

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain('Create API key')
        expect(document.body.textContent).toContain('Name is required')
        expect(document.body.textContent).toContain(
          'Expiration date must be greater than today'
        )
      })
      expect(dateInput.value).toBe('2020-01-01')
      expect(document.body.textContent).toContain('projects:read')
    } finally {
      api.restore()
    }
  })

  test('keeps one-time newKeySecret intact across locale switch, copy, and close without re-submitting', async () => {
    const api = mockApi({
      'GET /projects': () =>
        jsonResponse({ projects: [], total: 0, page: 1, per_page: 100 }),
      'GET /api-keys/permissions': () =>
        jsonResponse({ roles: [], permissions: [] }),
    })

    const copiedValues: string[] = []
    const originalClipboard = navigator.clipboard
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          copiedValues.push(text)
        },
      },
    })

    let submitCount = 0
    let dismissCount = 0
    const openStates: boolean[] = []
    const secret = 'tk_live_example_secret_once'

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={createQueryClient()}>
          <LocaleSwitcher />
          <ApiKeyCreateModal
            open
            onOpenChange={(nextOpen) => openStates.push(nextOpen)}
            onSubmit={() => {
              submitCount += 1
            }}
            isPending={false}
            newKeySecret={secret}
            onKeySecretDismiss={() => {
              dismissCount += 1
            }}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    try {
      expect(document.body.textContent).toContain('API key created')
      expect(
        (view.getByLabelText('Your API key') as HTMLInputElement).value
      ).toBe(secret)

      // Switch to zh-CN while secret is displayed.
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })
      expect(document.body.textContent).toContain('API 密钥已创建')
      expect(
        (view.getByLabelText('你的 API 密钥') as HTMLInputElement).value
      ).toBe(secret)
      expect(submitCount).toBe(0)
      expect(dismissCount).toBe(0)

      // Copy secret in zh-CN.
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: '复制 API 密钥' }))
      })
      expect(copiedValues).toEqual([secret])

      // Switch back to en; secret still intact.
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })
      expect(document.body.textContent).toContain('API key created')
      expect(
        (view.getByLabelText('Your API key') as HTMLInputElement).value
      ).toBe(secret)

      // Close modal via Done button.
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'Done' }))
      })
      expect(dismissCount).toBe(1)
      expect(openStates).toEqual([false])
      expect(submitCount).toBe(0)
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      })
      api.restore()
    }
  })
})

describe('ApiKeyEditModal and ApiKeyTable i18n', () => {
  const sampleKey: ApiKeyResponse = {
    id: 10,
    name: 'CI Deploy Key',
    key_prefix: 'tk_demo12',
    role_type: 'custom',
    permissions: ['projects:read', 'deployments:write'],
    project_id: 7,
    environment_id: 9,
    is_active: true,
    created_at: '2026-03-15T14:35:00Z',
    last_used_at: '2026-04-20T09:12:00Z',
    expires_at: '2027-06-01T00:00:00Z',
  }

  test('ApiKeyEditModal switches en -> zh-CN -> en with strict date-only formatting and raw protocol data', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <ApiKeyEditModal
          open
          onOpenChange={() => {}}
          apiKey={sampleKey}
          onSubmit={() => {}}
          isPending={false}
        />
      </I18nProvider>
    )

    const enCreated = formatLocalizedDate('en', sampleKey.created_at, 'date')
    const zhCreated = formatLocalizedDate('zh-CN', sampleKey.created_at, 'date')
    const enLastUsed = formatLocalizedDate('en', sampleKey.last_used_at, 'date')
    const zhLastUsed = formatLocalizedDate(
      'zh-CN',
      sampleKey.last_used_at,
      'date'
    )

    expect(document.body.textContent).toContain('Edit API key')
    expect(document.body.textContent).toContain('Project #7 · Environment #9')
    expect(document.body.textContent).toContain('2 permissions assigned')
    expect(document.body.textContent).toContain(`Created: ${enCreated}`)
    expect(document.body.textContent).toContain(`Last used: ${enLastUsed}`)
    expect(document.body.textContent).not.toContain(':35')
    expect(document.body.textContent).not.toContain(':12')
    expect(document.body.textContent).toContain('tk_demo12...')
    expect(document.body.textContent).toContain('projects:read')
    expect(document.body.textContent).toContain('deployments:write')

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })
    expect(document.body.textContent).toContain('编辑 API 密钥')
    expect(document.body.textContent).toContain('项目 #7 · 环境 #9')
    expect(document.body.textContent).toContain('已分配 2 项权限')
    expect(document.body.textContent).toContain(`创建时间： ${zhCreated}`)
    expect(document.body.textContent).toContain(`最后使用： ${zhLastUsed}`)
    expect(document.body.textContent).not.toContain(':35')
    expect(document.body.textContent).not.toContain(':12')
    expect(document.body.textContent).toContain('tk_demo12...')
    expect(document.body.textContent).toContain('projects:read')
    expect(document.body.textContent).toContain('deployments:write')

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-en'))
    })
    expect(document.body.textContent).toContain('Edit API key')
    expect(document.body.textContent).toContain(`Created: ${enCreated}`)
  })

  test('ApiKeyTable localizes columns, statuses, scopes, and dates across en -> zh-CN -> en', async () => {
    const api = mockApi({
      'GET /api-keys/permissions': () =>
        jsonResponse({ roles: [], permissions: [] }),
    })

    const inactiveKey: ApiKeyResponse = {
      ...sampleKey,
      id: 11,
      name: 'Account Key',
      key_prefix: 'tk_acct99',
      role_type: 'reader',
      permissions: [],
      project_id: null,
      environment_id: null,
      is_active: false,
      last_used_at: null,
      expires_at: null,
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={createQueryClient()}>
          <LocaleSwitcher />
          <ApiKeyTable
            apiKeys={[sampleKey, inactiveKey]}
            isLoading={false}
            onRetry={() => {}}
            retrying={false}
            onView={() => {}}
            onEdit={() => {}}
            onDelete={() => {}}
            onActivate={() => {}}
            onDeactivate={() => {}}
            onCreateClick={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    try {
      expect(view.container.textContent).toContain('Access Level')
      expect(view.container.textContent).toContain('Active')
      expect(view.container.textContent).toContain('Inactive')
      expect(view.container.textContent).toContain('Account-wide')
      expect(view.container.textContent).toContain('Never')
      expect(view.container.textContent).toContain('tk_demo12...')

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })
      expect(view.container.textContent).toContain('访问级别')
      expect(view.container.textContent).toContain('作用范围')
      expect(view.container.textContent).toContain('启用')
      expect(view.container.textContent).toContain('停用')
      expect(view.container.textContent).toContain('全账户')
      expect(view.container.textContent).toContain('项目 #7 · 环境 #9')
      expect(view.container.textContent).toContain('从未')
      expect(view.container.textContent).toContain('永不过期')
      expect(view.container.textContent).toContain('tk_demo12...')

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })
      expect(view.container.textContent).toContain('Access Level')
      expect(view.container.textContent).toContain('Account-wide')
    } finally {
      api.restore()
    }
  })
})

describe('AuditLogItem i18n and shared helpers', () => {
  test('AuditLogItem-shared helpers keep exact English when t is omitted and translate when t is provided', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

    expect(getCategoryLabel('auth')).toBe('Auth')
    expect(getCategoryLabel('auth', zhT)).toBe('认证')
    expect(getCategoryLabel('group')).toBe('Project')
    expect(getCategoryLabel('group', zhT)).toBe('项目')

    expect(formatDeploymentTokenLabel({ id: 42, name: 'checkout-app' })).toBe(
      'Deployment token · checkout-app'
    )
    expect(
      formatDeploymentTokenLabel({ id: 42, name: 'checkout-app' }, zhT)
    ).toBe('部署令牌 · checkout-app')

    expect(getVaultAuditLabel('CREATE_ACCESS_VAULT')).toBe('Vault created')
    expect(getVaultAuditLabel('CREATE_ACCESS_VAULT', zhT)).toBe('已创建保险库')
    expect(getVaultAuditLabel('NOT_A_VAULT_OP', zhT)).toBeUndefined()
  })

  test('AuditLogItemRow switches en -> zh-CN -> en, handles invalid date safely, and preserves raw op code & JSON', async () => {
    const validDate = '2026-05-01T10:30:00Z'
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LocaleSwitcher />
          <table>
            <tbody>
              <AuditLogItemRow
                id={1}
                operation_type="PERMISSION_DENIED"
                audit_date={validDate}
                data={{
                  method: 'DELETE',
                  route: '/projects/{project_id}',
                  auth_source: 'api_key',
                  attempt_count: 3,
                }}
              />
              <AuditLogItemRow
                id={2}
                operation_type="PROJECT_GROUP_PROJECT_ADDED"
                audit_date="not-a-valid-date"
                data={{
                  group_slug: 'demo-group',
                  project_id: 12,
                }}
              />
            </tbody>
          </table>
        </MemoryRouter>
      </I18nProvider>
    )

    const expectedEnDate = formatLocalizedDate('en', validDate, 'dateTime')
    const expectedZhDate = formatLocalizedDate('zh-CN', validDate, 'dateTime')

    expect(view.container.textContent).toContain('Auth')
    expect(view.container.textContent).toContain(
      'Denied DELETE /projects/{project_id} for api key (3 attempts)'
    )
    expect(view.container.textContent).toContain('PERMISSION_DENIED')
    expect(view.container.textContent).toContain(expectedEnDate)
    expect(view.container.textContent).toContain(
      'Added service (ID: 12) to project demo-group'
    )
    expect(view.container.textContent).toContain('PROJECT_GROUP_PROJECT_ADDED')
    expect(view.container.textContent).toContain('—')

    // Expand the first row to inspect raw JSON payload keys and values.
    const toggleButtons = view.getAllByRole('button', {
      name: 'Toggle details',
    })
    fireEvent.click(toggleButtons[0]!)
    expect(view.container.textContent).toContain('auth_source')
    expect(view.container.textContent).toContain('/projects/{project_id}')

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })
    expect(view.container.textContent).toContain('认证')
    expect(view.container.textContent).toContain(
      '已拒绝 api key 的 DELETE /projects/{project_id} 请求（3 次尝试）'
    )
    expect(view.container.textContent).toContain('PERMISSION_DENIED')
    expect(view.container.textContent).toContain(expectedZhDate)
    expect(view.container.textContent).toContain(
      '已将 服务（ID：12） 添加到 项目 demo-group'
    )
    expect(view.container.textContent).toContain('PROJECT_GROUP_PROJECT_ADDED')
    // Expanded raw JSON payload stays unchanged.
    expect(view.container.textContent).toContain('auth_source')
    expect(view.container.textContent).toContain('DELETE')

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-en'))
    })
    expect(view.container.textContent).toContain('Auth')
    expect(view.container.textContent).toContain(
      'Denied DELETE /projects/{project_id} for api key (3 attempts)'
    )
    expect(view.container.textContent).toContain(expectedEnDate)
  })
})

describe('Users & Team components i18n', () => {
  test('RolePermissionDetails switches en -> zh-CN -> en while keeping permission enum strings intact', async () => {
    const api = mockApi({
      'GET /api-keys/permissions': () =>
        jsonResponse({
          roles: [
            {
              name: 'admin',
              description: 'Administrator',
              permissions: ['projects:read', 'deployments:write'],
            },
          ],
          permissions: [
            {
              name: 'projects:read',
              category: 'projects',
              description: 'Read projects',
            },
            {
              name: 'deployments:write',
              category: 'deployments',
              description: 'Write deployments',
            },
          ],
        }),
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={createQueryClient()}>
          <LocaleSwitcher />
          <RolePermissionDetails roleNames={['admin']} />
        </QueryClientProvider>
      </I18nProvider>
    )

    try {
      await waitFor(() => {
        expect(view.container.textContent).toContain('2 permissions')
      })
      expect(view.container.textContent).toContain('Full platform control')
      expect(view.container.textContent).toContain('Exact permissions')
      expect(view.container.textContent).toContain('projects:read')
      expect(view.container.textContent).toContain('deployments:write')

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })
      expect(view.container.textContent).toContain('完整平台控制权限')
      expect(view.container.textContent).toContain('具体权限')
      expect(view.container.textContent).toContain('2 项权限')
      expect(view.container.textContent).toContain('projects:read')
      expect(view.container.textContent).toContain('deployments:write')

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })
      expect(view.container.textContent).toContain('Full platform control')
      expect(view.container.textContent).toContain('2 permissions')
    } finally {
      api.restore()
    }
  })

  test('TeamFieldHint switches en -> zh-CN -> en across statuses and preserves Teams link', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LocaleSwitcher />
          <div data-testid="empty">
            <TeamFieldHint status="empty" />
          </div>
          <div data-testid="error">
            <TeamFieldHint status="error" />
          </div>
          <div data-testid="available">
            <TeamFieldHint status="available" />
          </div>
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByTestId('empty').textContent).toContain(
      'No teams exist yet'
    )
    expect(
      view.getByTestId('empty').querySelector('a')?.getAttribute('href')
    ).toBe('/settings/teams')
    expect(view.getByTestId('error').textContent).toContain(
      'Teams could not be loaded'
    )
    expect(view.getByTestId('available').textContent).toContain(
      'Adds the user to the selected team'
    )

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })
    expect(view.getByTestId('empty').textContent).toContain(
      '当前尚未创建任何团队'
    )
    expect(
      view.getByTestId('empty').querySelector('a')?.getAttribute('href')
    ).toBe('/settings/teams')
    expect(view.getByTestId('error').textContent).toContain('无法加载团队列表')
    expect(view.getByTestId('available').textContent).toContain(
      '创建账号后将用户添加到所选团队'
    )

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-en'))
    })
    expect(view.getByTestId('empty').textContent).toContain(
      'No teams exist yet'
    )
  })

  test('UserEditDialog re-translates Zod validation errors across en -> zh-CN -> en without losing inputs', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={createQueryClient()}>
          <LocaleSwitcher />
          <UserEditDialog
            user={{ id: 1, name: 'Alice', email: 'alice@example.com' }}
            open
            onOpenChange={() => {}}
            onEdit={() => {}}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    const nameInput = view.getByLabelText('Name') as HTMLInputElement
    const emailInput = view.getByLabelText('Email') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'A' } })
    fireEvent.change(emailInput, { target: { value: 'not-an-email' } })

    await act(async () => {
      fireEvent.submit(
        view.getByRole('button', { name: 'Save' }).closest('form')!
      )
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain(
        'Name must be at least 2 characters'
      )
      expect(document.body.textContent).toContain('Invalid email address')
    })

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('编辑用户')
      expect(document.body.textContent).toContain('姓名至少需要 2 个字符')
      expect(document.body.textContent).toContain('请输入有效的邮箱地址')
    })
    expect(nameInput.value).toBe('A')
    expect(emailInput.value).toBe('not-an-email')

    await act(async () => {
      fireEvent.click(view.getByTestId('switch-en'))
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('Edit user')
      expect(document.body.textContent).toContain(
        'Name must be at least 2 characters'
      )
      expect(document.body.textContent).toContain('Invalid email address')
    })
    expect(nameInput.value).toBe('A')
    expect(emailInput.value).toBe('not-an-email')
  })
})
