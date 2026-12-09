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
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { Toaster, toast } from 'sonner'
import type { EnvironmentResponse, ProjectResponse } from '@/api/client'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { EnvironmentConfigurationCard } from './EnvironmentConfigurationCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
  toast.dismiss()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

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

function renderCard(environmentOverrides: Partial<EnvironmentResponse> = {}) {
  const submissions: unknown[] = []
  const environment = {
    id: 7,
    project_id: 3,
    name: 'production',
    slug: 'production',
    placement_warning: null,
    deployment_config: {
      replicas: 1,
      stopTimeoutSeconds: null,
      loadBalancing: {
        strategy: 'round_robin',
        healthCheck: {
          enabled: true,
          intervalSeconds: 2,
          timeoutSeconds: 2,
          unhealthyThreshold: 3,
          healthyThreshold: 2,
        },
      },
    },
    ...environmentOverrides,
  } as unknown as EnvironmentResponse

  mockApi({
    'GET /internal/nodes': () => jsonResponse({ nodes: [] }),
    'GET /ssh-servers': () => jsonResponse({ items: [] }),
    'PUT /projects/3/environments/7/settings': async (request) => {
      submissions.push(await request.json())
      return jsonResponse(environment)
    },
  })

  const project = {
    id: 3,
    slug: 'app',
    source_type: 'manual',
    shield_mode: 'log',
  } as unknown as ProjectResponse

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  const view = render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <LanguageControls />
          <EnvironmentConfigurationCard
            project={project}
            environment={environment}
            onUpdate={() => {}}
          />
          <Toaster />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
  return { view, submissions }
}

test('Shield exempt paths manual validation error and page copy re-translate across en -> zh-CN -> en while preserving input', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, submissions } = renderCard()

  const textarea = view.getByLabelText(
    'Paths never challenged'
  ) as HTMLTextAreaElement

  await act(async () => {
    fireEvent.change(textarea, { target: { value: 'api/v1' } })
  })
  await act(async () => {
    fireEvent.submit(textarea.form!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      '"api/v1" must start with "/".'
    )
  })
  expect(submissions).toHaveLength(0)

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('永不质询的路径')
    expect(view.container.textContent).toContain('保存更改')
    expect(view.container.textContent).toContain('“api/v1” 必须以 “/” 开头。')
  })
  expect(textarea.value).toBe('api/v1')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('Paths never challenged')
    expect(view.container.textContent).toContain('Save changes')
    expect(view.container.textContent).toContain(
      '"api/v1" must start with "/".'
    )
  })
  expect(textarea.value).toBe('api/v1')
  expect(submissions).toHaveLength(0)
})

test('Stop timeout manual validation error re-translates across en -> zh-CN -> en while preserving input', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, submissions } = renderCard()

  const input = view.getByLabelText('Seconds') as HTMLInputElement

  await act(async () => {
    fireEvent.change(input, { target: { value: '7200' } })
  })
  await act(async () => {
    fireEvent.submit(input.form!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Enter a whole number of seconds between 1 and 3600'
    )
  })
  expect(submissions).toHaveLength(0)

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('停机超时')
    expect(view.container.textContent).toContain(
      '请输入 1 到 3600 之间的整数秒数'
    )
  })
  expect(input.value).toBe('7200')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('Stop timeout')
    expect(view.container.textContent).toContain(
      'Enter a whole number of seconds between 1 and 3600'
    )
  })
  expect(input.value).toBe('7200')
  expect(submissions).toHaveLength(0)
})

test('Health check Zod errors re-translate across en -> zh-CN -> en without resetting user inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, submissions } = renderCard()

  const pathInput = view.getByLabelText('Probe path') as HTMLInputElement
  const intervalInput = view.getByLabelText(
    'Interval (seconds)'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(pathInput, { target: { value: 'ready' } })
    fireEvent.change(intervalInput, { target: { value: '0' } })
  })
  await act(async () => {
    fireEvent.submit(pathInput.form!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Use a path starting with /, without fragments or backslashes (maximum 2048 bytes)'
    )
    expect(view.container.textContent).toContain(
      'Enter a whole number from 1 to 3600'
    )
  })
  expect(submissions).toHaveLength(0)

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      '请填写以 / 开头的路径，不能包含 # 片段或反斜杠（最长 2048 字节）'
    )
    expect(view.container.textContent).toContain('请输入 1 到 3600 之间的整数')
  })
  expect(pathInput.value).toBe('ready')
  expect(intervalInput.value).toBe('0')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Use a path starting with /, without fragments or backslashes (maximum 2048 bytes)'
    )
    expect(view.container.textContent).toContain(
      'Enter a whole number from 1 to 3600'
    )
  })
  expect(pathInput.value).toBe('ready')
  expect(intervalInput.value).toBe('0')
  expect(submissions).toHaveLength(0)
})
