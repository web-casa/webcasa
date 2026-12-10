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
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { GroupVariablesPanel } from './GroupVariablesPanel'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const GROUP: ProjectGroupResponse = {
  id: 7,
  name: 'Shop',
  slug: 'shop',
  description: 'The storefront',
  projects: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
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

function renderPanel() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LanguageControls />
          <GroupVariablesPanel group={GROUP} />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>
  )
  return { client, view }
}

test('GroupVariablesPanel re-translates page copy and Zod validation errors live across en -> zh-CN -> en while preserving inputs', async () => {
  const api = mockApi({
    'GET /project-groups/7/env-vars': () => jsonResponse([]),
  })
  const { client, view } = renderPanel()

  expect(await view.findByText('No shared variables yet')).toBeTruthy()
  expect(view.getByText('Shared variables')).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
  })

  const keyInput =
    document.body.querySelector<HTMLInputElement>('#group-var-key')
  const valueInput =
    document.body.querySelector<HTMLTextAreaElement>('#group-var-value')
  expect(keyInput).not.toBeNull()
  expect(valueInput).not.toBeNull()

  await act(async () => {
    fireEvent.change(keyInput!, { target: { value: '   ' } })
    fireEvent.change(valueInput!, {
      target: { value: 'https://api.example.test' },
    })
  })

  await act(async () => {
    fireEvent.submit(keyInput!.form!)
  })

  const body = within(document.body)
  await waitFor(() => {
    expect(body.getByText('Give the variable a name.')).toBeTruthy()
  })
  expect(keyInput!.value).toBe('   ')
  expect(valueInput!.value).toBe('https://api.example.test')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(body.getByText('请输入变量名称。')).toBeTruthy()
  })
  expect(body.getByText('添加共享变量')).toBeTruthy()
  expect(document.body.textContent).toContain('共享变量')
  expect(keyInput!.value).toBe('   ')
  expect(valueInput!.value).toBe('https://api.example.test')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-en', hidden: true })
    )
  })

  await waitFor(() => {
    expect(body.getByText('Give the variable a name.')).toBeTruthy()
  })
  expect(body.getByText('Add shared variable')).toBeTruthy()
  expect(keyInput!.value).toBe('   ')
  expect(valueInput!.value).toBe('https://api.example.test')

  client.clear()
  api.restore()
})

test('GroupVariablesPanel preserves server root error and user inputs across live locale switch', async () => {
  const api = mockApi({
    'GET /project-groups/7/env-vars': () => jsonResponse([]),
    'POST /project-groups/7/env-vars': () =>
      jsonResponse(
        { title: 'Conflict', detail: 'API_URL already exists' },
        409
      ),
  })
  const { client, view } = renderPanel()

  expect(await view.findByText('No shared variables yet')).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
  })

  const keyInput =
    document.body.querySelector<HTMLInputElement>('#group-var-key')
  const valueInput =
    document.body.querySelector<HTMLTextAreaElement>('#group-var-value')
  await act(async () => {
    fireEvent.change(keyInput!, { target: { value: 'API_URL' } })
    fireEvent.change(valueInput!, {
      target: { value: 'https://api.example.test' },
    })
  })

  const body = within(document.body)
  await act(async () => {
    fireEvent.click(body.getByRole('button', { name: 'Add variable' }))
  })

  await waitFor(() => {
    expect(body.getByText('API_URL already exists')).toBeTruthy()
  })

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(body.getByText('添加共享变量')).toBeTruthy()
  })
  expect(body.getByText('API_URL already exists')).toBeTruthy()
  expect(keyInput!.value).toBe('API_URL')
  expect(valueInput!.value).toBe('https://api.example.test')

  client.clear()
  api.restore()
})

test('GroupVariablesPanel re-translates fallback submit errors across en -> zh-CN -> en when server omits detail', async () => {
  const api = mockApi({
    'GET /project-groups/7/env-vars': () => jsonResponse([]),
    'POST /project-groups/7/env-vars': () => jsonResponse({}, 500),
  })
  const { client, view } = renderPanel()

  expect(await view.findByText('No shared variables yet')).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
  })

  const keyInput =
    document.body.querySelector<HTMLInputElement>('#group-var-key')
  const valueInput =
    document.body.querySelector<HTMLTextAreaElement>('#group-var-value')
  expect(keyInput).toBeTruthy()
  expect(valueInput).toBeTruthy()

  await act(async () => {
    fireEvent.change(keyInput!, { target: { value: 'FALLBACK_KEY' } })
    fireEvent.change(valueInput!, { target: { value: 'fallback-val' } })
  })

  const body = within(document.body)
  await act(async () => {
    fireEvent.click(body.getByRole('button', { name: 'Add variable' }))
  })

  await waitFor(() => {
    expect(body.getByText('The variable could not be saved.')).toBeTruthy()
  })

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(body.getByText('无法保存该变量。')).toBeTruthy()
  })
  expect(keyInput!.value).toBe('FALLBACK_KEY')
  expect(valueInput!.value).toBe('fallback-val')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-en', hidden: true })
    )
  })

  await waitFor(() => {
    expect(body.getByText('The variable could not be saved.')).toBeTruthy()
  })

  client.clear()
  api.restore()
})
