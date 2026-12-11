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
import {
  ManualProjectConfigurator,
  type ManualProjectFormValues,
} from './ManualProjectConfigurator'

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

function renderManualConfigurator({
  onSubmit,
  defaultValues,
}: {
  onSubmit?: (data: ManualProjectFormValues) => Promise<void>
  defaultValues?: Partial<ManualProjectFormValues>
} = {}) {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <LanguageControls />
          <ManualProjectConfigurator
            onSubmit={onSubmit}
            defaultValues={defaultValues}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('ManualProjectConfigurator re-translates Zod name, port, and env var errors across en -> zh-CN -> en without losing inputs', async () => {
  const api = mockApi({
    'GET /deployments/managed-environment-variables': () => jsonResponse([]),
    'GET /external-services': () => jsonResponse([]),
  })

  try {
    const view = renderManualConfigurator()

    await waitFor(() => {
      expect(view.container.textContent).toContain('Deployment method')
    })

    // Add an environment variable row with an invalid key
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
    })

    const imageInput = view.container.querySelector<HTMLInputElement>(
      'input[name="imageUrl"]'
    )!
    const portInput =
      view.container.querySelector<HTMLInputElement>('input[name="port"]')!
    const envKeyInput = view.container.querySelector<HTMLInputElement>(
      'input[name="environmentVariables.0.key"]'
    )!
    const envValueInput = view.container.querySelector<HTMLInputElement>(
      'input[name="environmentVariables.0.value"]'
    )!

    await act(async () => {
      fireEvent.change(imageInput, { target: { value: 'nginx:alpine' } })
      fireEvent.change(portInput, { target: { value: '0' } })
      fireEvent.change(envKeyInput, { target: { value: '123INVALID' } })
      fireEvent.change(envValueInput, { target: { value: 'keep-me' } })
    })

    await act(async () => {
      fireEvent.submit(view.container.querySelector('form')!)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Service name is required')
      expect(view.container.textContent).toContain(
        'Port must be between 1 and 65535'
      )
      expect(view.container.textContent).toContain(
        'Use letters, numbers, and underscores; the name cannot start with a number'
      )
    })

    // Switch to zh-CN
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('部署方式')
      expect(view.container.textContent).toContain('服务名称不能为空')
      expect(view.container.textContent).toContain(
        '端口号必须在 1 到 65535 之间'
      )
      expect(view.container.textContent).toContain(
        '仅可使用字母、数字和下划线，且名称不能以数字开头'
      )
    })
    expect(imageInput.value).toBe('nginx:alpine')
    expect(portInput.value).toBe('0')
    expect(envKeyInput.value).toBe('123INVALID')
    expect(envValueInput.value).toBe('keep-me')

    // Switch back to en
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Deployment method')
      expect(view.container.textContent).toContain('Service name is required')
      expect(view.container.textContent).toContain(
        'Port must be between 1 and 65535'
      )
      expect(view.container.textContent).toContain(
        'Use letters, numbers, and underscores; the name cannot start with a number'
      )
    })
    expect(imageInput.value).toBe('nginx:alpine')
    expect(envKeyInput.value).toBe('123INVALID')
    expect(envValueInput.value).toBe('keep-me')
  } finally {
    api.restore()
  }
})

test('ManualProjectConfigurator re-translates client-side provided-variable blocked error across en -> zh-CN -> en without losing inputs', async () => {
  const submitted: ManualProjectFormValues[] = []
  const api = mockApi({
    'GET /deployments/managed-environment-variables': () =>
      jsonResponse([
        {
          name: 'TEMPS_API_URL',
          description: 'Internal Web.Casa API endpoint',
          source: 'temps',
          is_secret: false,
          is_user_overridable: false,
        },
      ]),
    'GET /external-services': () => jsonResponse([]),
  })

  try {
    const view = renderManualConfigurator({
      onSubmit: async (values) => {
        submitted.push(values)
      },
    })

    // Wait for managed environment variables to load so submission reaches L391 check
    await waitFor(() => {
      expect(view.container.textContent).toContain('1 variable')
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Add variable' }))
    })

    const nameInput =
      view.container.querySelector<HTMLInputElement>('input[name="name"]')!
    const envKeyInput = view.container.querySelector<HTMLInputElement>(
      'input[name="environmentVariables.0.key"]'
    )!
    const envValueInput = view.container.querySelector<HTMLInputElement>(
      'input[name="environmentVariables.0.value"]'
    )!

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'billing-api' } })
      fireEvent.change(envKeyInput, { target: { value: 'TEMPS_API_URL' } })
      fireEvent.change(envValueInput, {
        target: { value: 'https://override.example' },
      })
    })

    await act(async () => {
      fireEvent.submit(view.container.querySelector('form')!)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Web.Casa provides this variable automatically at deployment'
      )
    })
    expect(submitted).toHaveLength(0)

    // Switch to zh-CN — the L391 client error must immediately re-translate
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Web.Casa 会在部署时自动提供此变量'
      )
    })
    expect(view.container.textContent).not.toContain(
      'Web.Casa provides this variable automatically at deployment'
    )
    expect(nameInput.value).toBe('billing-api')
    expect(envKeyInput.value).toBe('TEMPS_API_URL')
    expect(envValueInput.value).toBe('https://override.example')

    // Switch back to en — re-translates back cleanly
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Web.Casa provides this variable automatically at deployment'
      )
    })
    expect(nameInput.value).toBe('billing-api')
    expect(envKeyInput.value).toBe('TEMPS_API_URL')
    expect(envValueInput.value).toBe('https://override.example')
  } finally {
    api.restore()
  }
})
