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
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { OnDemandTlsPage } from './OnDemandTlsPage'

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

function renderPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, retryOnMount: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  client.setQueryData(['platform-settings'], {
    on_demand_tls: {
      enabled: true,
      zone: null,
      max_concurrent: 3,
      hourly_cap: 10,
      deployment_url_mode: 'http',
    },
    external_url: 'https://203-0-113-7.sslip.io',
    letsencrypt: { email: 'ops@example.com' },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <BreadcrumbProvider>
          <MemoryRouter initialEntries={['/settings/on-demand-tls']}>
            <LanguageControls />
            <OnDemandTlsPage />
          </MemoryRouter>
        </BreadcrumbProvider>
      </I18nProvider>
    </QueryClientProvider>
  )
  return { view, client }
}

test('OnDemandTlsPage translates header, labels and Zod validation errors live across en -> zh-CN -> en without resetting inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const { view, client } = renderPage()

  expect(view.getByRole('heading', { name: 'On-demand TLS' })).toBeTruthy()
  const zoneInput = view.getByLabelText('Zone') as HTMLInputElement
  const maxConcurrentInput = view.getByLabelText(
    'Concurrent issuances'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(zoneInput, {
      target: { value: 'https://bad.example.com' },
    })
    fireEvent.change(maxConcurrentInput, { target: { value: '99' } })
  })

  await act(async () => {
    fireEvent.submit(zoneInput.form!)
  })

  await waitFor(() => {
    expect(zoneInput.getAttribute('aria-invalid')).toBe('true')
    expect(zoneInput.getAttribute('aria-describedby')).toBe(
      'on-demand-tls-zone-error'
    )
    expect(
      document.getElementById('on-demand-tls-zone-error')?.textContent
    ).toBe(
      'Enter a bare domain such as apps.example.com, without a scheme, port, path or wildcard'
    )
    expect(
      document.getElementById('on-demand-tls-max-concurrent-error')?.textContent
    ).toBe('Must be a whole number from 1 to 20')
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.getByRole('heading', { name: '按需 TLS' })).toBeTruthy()
    expect(view.getByLabelText('区域域名（Zone）')).toBeTruthy()
    expect(view.getByLabelText('最大并发签发数')).toBeTruthy()
    expect(
      document.getElementById('on-demand-tls-zone-error')?.textContent
    ).toBe('请输入不含协议、端口、路径和通配符的纯域名，例如 apps.example.com')
    expect(
      document.getElementById('on-demand-tls-max-concurrent-error')?.textContent
    ).toBe('必须为 1 到 20 之间的整数')
  })
  expect(zoneInput.value).toBe('https://bad.example.com')
  expect(maxConcurrentInput.value).toBe('99')
  expect(zoneInput.getAttribute('aria-describedby')).toBe(
    'on-demand-tls-zone-error'
  )

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.getByRole('heading', { name: 'On-demand TLS' })).toBeTruthy()
    expect(
      document.getElementById('on-demand-tls-zone-error')?.textContent
    ).toBe(
      'Enter a bare domain such as apps.example.com, without a scheme, port, path or wildcard'
    )
    expect(
      document.getElementById('on-demand-tls-max-concurrent-error')?.textContent
    ).toBe('Must be a whole number from 1 to 20')
  })
  expect(zoneInput.value).toBe('https://bad.example.com')
  expect(maxConcurrentInput.value).toBe('99')
  client.clear()
})
