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
import type { UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { EnvironmentVolumesCard } from './EnvironmentVolumesCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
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

function renderVolumesCard() {
  const createRequests: unknown[] = []
  const attachRequests: unknown[] = []
  mockApi({
    'GET /internal/environments/7/volumes': () =>
      jsonResponse({
        volumes: [
          {
            id: 11,
            environment_id: 7,
            name: 'uploads',
            backing: 'named',
            node_id: 0,
            size_mb: null,
            retain_on_delete: true,
            attachment: null,
            pin_reason: null,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ],
        total: 1,
        page: 1,
        page_size: 20,
      }),
    'GET /internal/environments/7/volumes/status': () =>
      jsonResponse({
        environment_id: 7,
        workload_mode: 'enforce',
        replicas: 1,
        attached: 0,
        active: false,
      }),
    'POST /internal/environments/7/volumes': async (request) => {
      createRequests.push(await request.json())
      return jsonResponse({}, 201)
    },
    'PUT /internal/environments/7/volumes/11/attachment': async (request) => {
      attachRequests.push(await request.json())
      return jsonResponse({})
    },
  })

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  const view = render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <AuthContext.Provider
          value={{
            user: { id: 1, role: 'admin' } as unknown as UserResponse,
            isLoading: false,
            error: null,
            logout: async () => {},
            refetch: () => {},
          }}
        >
          <LanguageControls />
          <EnvironmentVolumesCard environmentId={7} />
        </AuthContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
  return { view, createRequests, attachRequests }
}

test('Create volume form superRefine errors re-translate across en -> zh-CN -> en without clearing inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, createRequests } = renderVolumesCard()

  const openButton = await view.findByRole('button', { name: 'Create volume' })
  await act(async () => {
    fireEvent.click(openButton)
  })

  const nameInput = (await view.findByLabelText('Name')) as HTMLInputElement
  const sizeInput = view.getByLabelText(
    'Size in MB (optional)'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(nameInput, { target: { value: 'Bad_Name' } })
    fireEvent.change(sizeInput, { target: { value: '-5' } })
  })
  await act(async () => {
    fireEvent.submit(nameInput.form!)
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'Use lowercase letters, digits, "_", "." or "-", starting with a letter or digit.'
    )
    expect(document.body.textContent).toContain(
      'Size must be a whole number of megabytes, or empty for no limit'
    )
  })
  expect(createRequests).toHaveLength(0)

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      '请使用小写字母、数字、“_”、“.” 或 “-”，且必须以字母或数字开头。'
    )
    expect(document.body.textContent).toContain(
      '容量必须为正整数（MB），或留空表示不限制'
    )
  })
  expect(nameInput.value).toBe('Bad_Name')
  expect(sizeInput.value).toBe('-5')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-en', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'Use lowercase letters, digits, "_", "." or "-", starting with a letter or digit.'
    )
    expect(document.body.textContent).toContain(
      'Size must be a whole number of megabytes, or empty for no limit'
    )
  })
  expect(nameInput.value).toBe('Bad_Name')
  expect(sizeInput.value).toBe('-5')
  expect(createRequests).toHaveLength(0)
})

test('Attach volume form superRefine error re-translates across en -> zh-CN -> en without clearing input', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, attachRequests } = renderVolumesCard()

  const attachButton = await view.findByRole('button', { name: 'Attach' })
  await act(async () => {
    fireEvent.click(attachButton)
  })

  const mountInput = (await view.findByLabelText(
    'Mount path'
  )) as HTMLInputElement

  await act(async () => {
    fireEvent.change(mountInput, { target: { value: '/data/../etc' } })
  })
  await act(async () => {
    fireEvent.submit(mountInput.form!)
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'The mount path must not contain "." or ".." segments.'
    )
  })
  expect(attachRequests).toHaveLength(0)

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('挂载路径')
    expect(document.body.textContent).toContain(
      '挂载路径不能包含 “.” 或 “..” 路径段。'
    )
  })
  expect(mountInput.value).toBe('/data/../etc')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-en', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('Mount path')
    expect(document.body.textContent).toContain(
      'The mount path must not contain "." or ".." segments.'
    )
  })
  expect(mountInput.value).toBe('/data/../etc')
  expect(attachRequests).toHaveLength(0)
})
