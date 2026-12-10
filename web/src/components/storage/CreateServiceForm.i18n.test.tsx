// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import {
  adminListNodesOptions,
  getServiceTypeParametersOptions,
  nodeCapabilityGetOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { client } from '@/api/client/client.gen'
import { JsonSchemaForm } from '@/components/forms/JsonSchemaForm'
import {
  POSTGRES_MANAGED_IMAGE,
  useServiceTypePreset,
} from '@/components/forms/ServiceTypePresets-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { DEFAULT_RUSTFS_IMAGE } from '@/lib/service-images'
import { installBrowserWindow } from '@/test/dom'
import {
  ContainerNameField,
  type ContainerNameSettings,
} from './ContainerNameField'
import { CreateServiceForm } from './CreateServiceForm'

installBrowserWindow()

const spies: Array<{ mockRestore: () => void }> = []

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  while (spies.length > 0) {
    spies.pop()?.mockRestore()
  }
})

function LocaleSwitcher() {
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

function createSeededQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  })

  queryClient.setQueryData(
    getServiceTypeParametersOptions({
      path: { service_type: 'postgres' },
    }).queryKey,
    {
      type: 'object',
      required: ['docker_image'],
      properties: {
        docker_image: {
          type: 'string',
          default: 'gotempsh/postgres-walg:18-bookworm',
          description: 'Raw backend docker image description',
        },
        database: {
          type: 'string',
          default: 'postgres',
        },
      },
    }
  )

  queryClient.setQueryData(adminListNodesOptions().queryKey, {
    nodes: [],
    total: 0,
  })

  queryClient.setQueryData(nodeCapabilityGetOptions().queryKey, {
    active_worker_nodes: 0,
    can_manage_nodes: true,
    local_workloads: true,
    schedulable: true,
    setup_path: '/settings/nodes',
  })

  return queryClient
}

describe('CreateServiceForm i18n', () => {
  test('re-translates Zod validation errors across en -> zh-CN -> en while keeping inputs', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createSeededQueryClient()

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <LocaleSwitcher />
          <CreateServiceForm
            serviceType="postgres"
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const nameInput = (await view.findByPlaceholderText(
      'my-postgres'
    )) as HTMLInputElement

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'BAD_NAME' } })
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Name must contain only lowercase letters, numbers, and hyphens'
      )
    })
    expect(view.container.textContent).toContain('Advanced configuration')
    expect(view.container.textContent).toContain(
      'Raw backend docker image description'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '名称只能包含小写字母、数字和连字符（-）'
      )
    })
    expect(view.container.textContent).toContain('高级配置')
    expect(view.container.textContent).toContain(
      'Raw backend docker image description'
    )
    expect(nameInput.value).toBe('BAD_NAME')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Name must contain only lowercase letters, numbers, and hyphens'
      )
    })
    expect(nameInput.value).toBe('BAD_NAME')
  })

  test('preserves server error on name field and user input across locale switch', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createSeededQueryClient()
    const serverDetail = "A service named 'taken-pg' already exists"

    spies.push(
      spyOn(client, 'post').mockRejectedValueOnce({
        title: 'Conflict',
        detail: serverDetail,
        error_code: 'SERVICE_NAME_CONFLICT',
      })
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <LocaleSwitcher />
          <CreateServiceForm
            serviceType="postgres"
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const nameInput = (await view.findByPlaceholderText(
      'my-postgres'
    )) as HTMLInputElement

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'taken-pg' } })
    })

    const submitButton = view.getByRole('button', { name: 'Create database' })
    await waitFor(() => {
      expect(submitButton.hasAttribute('disabled')).toBe(false)
    })

    await act(async () => {
      fireEvent.click(submitButton)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(serverDetail)
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.getByRole('button', { name: '创建数据库' })).toBeTruthy()
    })
    expect(view.container.textContent).toContain(serverDetail)
    expect(nameInput.value).toBe('taken-pg')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.getByRole('button', { name: 'Create database' })).toBeTruthy()
    })
    expect(view.container.textContent).toContain(serverDetail)
    expect(nameInput.value).toBe('taken-pg')
  })

  test('re-translates name-conflict fallback across en -> zh-CN -> en when server omits detail and title', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = createSeededQueryClient()

    spies.push(
      spyOn(client, 'post').mockRejectedValueOnce({
        error_code: 'SERVICE_NAME_CONFLICT',
      })
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <LocaleSwitcher />
          <CreateServiceForm
            serviceType="postgres"
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const nameInput = (await view.findByPlaceholderText(
      'my-postgres'
    )) as HTMLInputElement

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'taken-fallback-pg' } })
    })

    const submitButton = view.getByRole('button', { name: 'Create database' })
    await waitFor(() => {
      expect(submitButton.hasAttribute('disabled')).toBe(false)
    })

    await act(async () => {
      fireEvent.click(submitButton)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Choose a unique service name'
      )
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('请使用唯一的服务名称')
    })
    expect(view.container.textContent).not.toContain(
      'Choose a unique service name'
    )
    expect(nameInput.value).toBe('taken-fallback-pg')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Choose a unique service name'
      )
    })
    expect(nameInput.value).toBe('taken-fallback-pg')
  })
})

describe('JsonSchemaForm i18n', () => {
  test('re-translates collapsed advanced validation errors across en -> zh-CN -> en while keeping inputs and raw backend descriptions', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const schema = {
      type: 'object',
      required: ['database'],
      properties: {
        database: {
          type: 'string',
          description: 'Backend-supplied schema description',
        },
        username: {
          type: 'string',
          default: 'postgres',
        },
      },
    }

    const view = render(
      <I18nProvider>
        <LocaleSwitcher />
        <JsonSchemaForm
          schema={schema}
          onSubmit={() => {}}
          serviceType="postgres"
          managedByTemps
          allFieldsAdvanced
          submitText="Create"
        />
      </I18nProvider>
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Create' }))
    })

    await waitFor(() => {
      expect(view.getByText('Database is required')).toBeTruthy()
    })
    expect(view.getByText('Backend-supplied schema description')).toBeTruthy()

    const usernameInput = view.getByLabelText(/Username/) as HTMLInputElement
    await act(async () => {
      fireEvent.change(usernameInput, { target: { value: 'custom_admin' } })
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.getByText('Database 为必填项')).toBeTruthy()
    })
    expect(view.getByText('Backend-supplied schema description')).toBeTruthy()
    expect(usernameInput.value).toBe('custom_admin')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.getByText('Database is required')).toBeTruthy()
    })
    expect(usernameInput.value).toBe('custom_admin')
  })
})

describe('ContainerNameField i18n', () => {
  test('re-translates Zod container name errors across en -> zh-CN -> en without clearing input', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const settings: ContainerNameSettings = {
      container_name: 'redis-temps-kv-3fa91c07',
      default_container_name: 'redis-temps-kv-3fa91c07',
      custom: false,
      in_use: false,
      required_prefix: 'redis-',
    }

    const view = render(
      <I18nProvider>
        <LocaleSwitcher />
        <ContainerNameField
          serviceName="KV store"
          settings={settings}
          isLoading={false}
          canManage
          isSaving={false}
          onSave={() => {}}
          onRetry={() => {}}
        />
      </I18nProvider>
    )

    fireEvent.click(view.getByRole('button', { name: 'Change name' }))
    const input = view.getByLabelText('Container name') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { value: 'wrong-name' } })
      fireEvent.click(view.getByRole('button', { name: 'Save name' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'The name must start with “redis-” followed by at least one character.'
      )
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '名称必须以“redis-”开头，且后接至少一个字符。'
      )
    })
    expect(input.value).toBe('wrong-name')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'The name must start with “redis-” followed by at least one character.'
      )
    })
    expect(input.value).toBe('wrong-name')
  })
})

describe('ServiceTypePresets i18n', () => {
  function PresetHarness({ serviceType }: { serviceType: string }) {
    const preset = useServiceTypePreset(serviceType)
    return (
      <div>
        <LocaleSwitcher />
        <div data-testid="overrides">{JSON.stringify(preset.overrides)}</div>
        <div data-testid="backend">{preset.backend ?? ''}</div>
        {preset.ui}
      </div>
    )
  }

  test('translates PostgreSQL preset and PITR warning while preserving managed image values', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const view = render(
      <I18nProvider>
        <PresetHarness serviceType="postgres" />
      </I18nProvider>
    )

    expect(view.getByTestId('overrides').textContent).toContain(
      POSTGRES_MANAGED_IMAGE
    )
    expect(view.container.textContent).toContain('PostgreSQL version')

    fireEvent.click(view.getByRole('button', { name: /Custom image/ }))
    expect(view.container.textContent).toContain(
      'Point-in-time recovery not available'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('PostgreSQL 版本')
    expect(view.container.textContent).toContain('不支持时间点恢复（PITR）')
    expect(view.container.textContent).toContain(POSTGRES_MANAGED_IMAGE)

    fireEvent.click(view.getByRole('button', { name: /PostgreSQL 18/ }))
    expect(view.getByTestId('overrides').textContent).toContain(
      POSTGRES_MANAGED_IMAGE
    )
  })

  test('translates S3 preset and bucket validation errors while keeping env var names and backend ids intact', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')

    const view = render(
      <I18nProvider>
        <PresetHarness serviceType="s3" />
      </I18nProvider>
    )

    expect(view.getByTestId('backend').textContent).toBe('rustfs')
    expect(view.getByTestId('overrides').textContent).toContain(
      DEFAULT_RUSTFS_IMAGE
    )

    const bucketInput = view.getByLabelText('Buckets') as HTMLInputElement
    fireEvent.change(bucketInput, { target: { value: 'ab' } })
    expect(view.container.textContent).toContain(
      'Bucket "ab" must be 3-32 characters long.'
    )

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(view.container.textContent).toContain('存储引擎')
    expect(view.container.textContent).toContain(
      '存储桶 "ab" 的长度必须在 3-32 个字符之间。'
    )
    expect(view.getByTestId('backend').textContent).toBe('rustfs')

    fireEvent.change(bucketInput, { target: { value: 'uploads' } })
    expect(view.container.textContent).toContain('S3_BUCKET_UPLOADS')
    expect(view.getByTestId('overrides').textContent).toContain(
      '"buckets":"uploads"'
    )
  })
})
