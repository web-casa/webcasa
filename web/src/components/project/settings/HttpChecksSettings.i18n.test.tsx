// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { HttpChecksSettings } from './HttpChecksSettings'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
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

function renderChecks(initialPreference: 'en' | 'zh-CN' = 'zh-CN') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <I18nProvider initialPreference={initialPreference}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/projects/demo/settings/checks']}>
          <LocaleControls />
          <HttpChecksSettings
            projectId={7}
            subject={{ kind: 'env_var', id: 12, key: 'TLS_CERT' }}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

function mockChecksApi() {
  return mockApi({
    'GET /projects/7/http-checks': () => jsonResponse({ items: [], total: 0 }),
    'GET /projects/7/http-checks/presets': () => jsonResponse([]),
    'GET /projects/7/http-checks/capabilities': () =>
      jsonResponse({
        alerts_configured: true,
        alerts_setup_path: '/settings/notifications',
      }),
  })
}

test('recognizes handwritten local expiry validation errors in zh-CN and re-translates on locale switch', async () => {
  const api = mockChecksApi()
  const toastError = spyOn(toast, 'error').mockImplementation(() => '')

  try {
    const view = renderChecks('zh-CN')

    // Switch check kind to local credential expiry
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: /凭据过期/ }))
    })

    const warningDaysInput = view.getByLabelText(
      '过期前告警（天）'
    ) as HTMLInputElement
    fireEvent.change(warningDaysInput, { target: { value: '0' } })

    const form = warningDaysInput.closest('form')!
    await act(async () => {
      fireEvent.submit(form)
    })

    const zhExpected =
      '请填写 1–8 个介于 1 到 365 天之间的告警阈值，例如 30, 7, 1。'
    const enExpected =
      'Use 1–8 warning thresholds between 1 and 365 days, e.g. 30, 7, 1.'

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(zhExpected)
    })
    expect(toastError).not.toHaveBeenCalledWith(
      '无法保存检查。请检查端点、阈值、凭据以及您的权限。'
    )
    expect(view.getByRole('alert').textContent).toBe(zhExpected)

    // Switch zh-CN -> en: displayed validation error re-translates in place
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.getByRole('alert').textContent).toBe(enExpected)
    })

    // Switch en -> zh-CN: re-translates back
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByRole('alert').textContent).toBe(zhExpected)
    })
  } finally {
    toastError.mockRestore()
    api.restore()
  }
})

test('recognizes handwritten HTTP metric threshold validation errors in zh-CN and re-translates on locale switch', async () => {
  const api = mockChecksApi()
  const toastError = spyOn(toast, 'error').mockImplementation(() => '')

  try {
    const view = renderChecks('zh-CN')

    const endpointInput = view.getByLabelText('端点') as HTMLInputElement
    const metricInput = view.getByLabelText(
      '余额或消费字段（可选）'
    ) as HTMLInputElement

    fireEvent.change(endpointInput, {
      target: { value: 'https://api.example.test/account' },
    })
    fireEvent.change(metricInput, {
      target: { value: 'balance-without-leading-slash' },
    })

    const form = endpointInput.closest('form')!
    await act(async () => {
      fireEvent.submit(form)
    })

    const zhExpected = '请填写有效的 JSON Pointer 及数值阈值。'
    const enExpected = 'Use a JSON pointer and valid numeric thresholds.'

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(zhExpected)
    })
    expect(toastError).not.toHaveBeenCalledWith(
      '无法保存检查。请检查端点、阈值、凭据以及您的权限。'
    )
    expect(view.getByRole('alert').textContent).toBe(zhExpected)

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.getByRole('alert').textContent).toBe(enExpected)
    })
  } finally {
    toastError.mockRestore()
    api.restore()
  }
})

test('updates untouched generated check names live on locale switch while preserving custom names', async () => {
  const api = mockChecksApi()
  try {
    const view = renderChecks('en')
    const nameInput = view.getByLabelText('Name') as HTMLInputElement
    expect(nameInput.value).toBe('TLS_CERT check')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    expect(nameInput.value).toBe('TLS_CERT 检查')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    expect(nameInput.value).toBe('TLS_CERT check')

    fireEvent.change(nameInput, { target: { value: 'My custom cert monitor' } })
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    expect(nameInput.value).toBe('My custom cert monitor')
  } finally {
    api.restore()
  }
})
