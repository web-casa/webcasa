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
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ExternalProjectConfigurator } from './ExternalProjectConfigurator'

installBrowserWindow()

afterEach(() => {
  cleanup()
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

function renderExternalConfigurator() {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <LanguageControls />
          <ExternalProjectConfigurator onCancel={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('ExternalProjectConfigurator re-translates validation error across en -> zh-CN -> en without losing user input', async () => {
  const view = renderExternalConfigurator()

  expect(view.container.textContent).toContain('Track an app hosted elsewhere')
  const nameInput = view.getByLabelText('Service name') as HTMLInputElement

  await act(async () => {
    fireEvent.change(nameInput, { target: { value: '   ' } })
  })
  await act(async () => {
    fireEvent.submit(nameInput.closest('form')!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('Give the service a name.')
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('追踪托管在其他平台的应用')
    expect(view.container.textContent).toContain('服务名称')
    expect(view.container.textContent).toContain('请填写服务名称。')
  })
  expect(nameInput.value).toBe('   ')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Track an app hosted elsewhere'
    )
    expect(view.container.textContent).toContain('Give the service a name.')
  })
  expect(nameInput.value).toBe('   ')
})

test('ExternalProjectConfigurator keeps valid input across language switches without exposing untouched errors and submits trimmed payload', async () => {
  const submitted: Record<string, unknown>[] = []
  const api = mockApi({
    'POST /projects': async (request) => {
      submitted.push((await request.json()) as Record<string, unknown>)
      return jsonResponse({ id: 9, slug: 'landing-site', name: 'landing-site' })
    },
  })

  try {
    const view = renderExternalConfigurator()
    const nameInput = view.getByLabelText('Service name') as HTMLInputElement

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: ' landing-site ' } })
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain('创建服务')
    })
    expect(view.container.textContent).not.toContain('请填写服务名称。')
    expect(nameInput.value).toBe(' landing-site ')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: '创建服务' }))
    })
    await waitFor(() => {
      expect(submitted).toHaveLength(1)
    })
    expect(submitted[0]).toMatchObject({
      name: 'landing-site',
      hosting: 'external',
    })
  } finally {
    api.restore()
  }
})
