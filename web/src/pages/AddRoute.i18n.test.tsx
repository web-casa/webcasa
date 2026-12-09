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
import { MemoryRouter, Route, Routes } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { PlatformAccessContext } from '@/contexts/PlatformAccessContext-shared'
import { I18nProvider, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { AddRoute } from './AddRoute'

installBrowserWindow()
afterEach(cleanup)

function LocaleControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        to-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        to-en
      </button>
    </div>
  )
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={client}>
        <PlatformAccessContext.Provider
          value={{
            accessInfo: { access_mode: 'direct' } as never,
            isLoading: false,
            error: null,
            refetch: () => {},
            isLocal: false,
            isNat: false,
            isCloudflare: false,
            isDirect: true,
          }}
        >
          <BreadcrumbProvider>
            <MemoryRouter initialEntries={['/settings/load-balancer/new']}>
              <LocaleControls />
              <Routes>
                <Route
                  path="/settings/load-balancer/new"
                  element={<AddRoute />}
                />
              </Routes>
            </MemoryRouter>
          </BreadcrumbProvider>
        </PlatformAccessContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('re-translates active client validation messages on live locale switch without clearing user input', async () => {
  const api = mockApi({
    'GET /domains': () => jsonResponse({ domains: [], total: 0 }),
    'GET /platform/info': () => jsonResponse({ access_mode: 'direct' }),
  })
  const view = renderPage()

  const hostInput = view.getByPlaceholderText(
    'localhost or 192.168.1.100'
  ) as HTMLInputElement
  fireEvent.change(hostInput, { target: { value: '10.0.0.5' } })

  fireEvent.click(view.getByRole('button', { name: 'Create route' }))
  expect(await view.findByText('Domain is required')).toBeTruthy()
  expect(hostInput.value).toBe('10.0.0.5')

  await act(async () => {
    fireEvent.click(view.getByText('to-zh'))
  })
  expect(await view.findByText('请输入域名')).toBeTruthy()
  expect(hostInput.value).toBe('10.0.0.5')

  await act(async () => {
    fireEvent.click(view.getByText('to-en'))
  })
  expect(await view.findByText('Domain is required')).toBeTruthy()
  expect(hostInput.value).toBe('10.0.0.5')

  api.restore()
})

test('preserves server field errors injected via setError across live locale switches', async () => {
  const api = mockApi({
    'GET /domains': () => jsonResponse({ domains: [], total: 0 }),
    'GET /platform/info': () => jsonResponse({ access_mode: 'direct' }),
    'POST /lb/routes': () =>
      jsonResponse(
        {
          title: 'Domain In Use',
          status: 409,
          detail: 'app.example.com is already assigned to another service',
        },
        409
      ),
  })
  const view = renderPage()

  const domainInput = view.getByPlaceholderText(
    'example.com or app.example.com'
  ) as HTMLInputElement
  const hostInput = view.getByPlaceholderText(
    'localhost or 192.168.1.100'
  ) as HTMLInputElement

  fireEvent.change(domainInput, { target: { value: 'app.example.com' } })
  fireEvent.change(hostInput, { target: { value: '203.0.113.10' } })
  fireEvent.click(view.getByRole('button', { name: 'Create route' }))

  await waitFor(() => expect(api.called('POST', '/lb/routes')).toBe(true))
  expect(
    await view.findByText(
      'app.example.com is already assigned to another service'
    )
  ).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByText('to-zh'))
  })

  expect(view.getByRole('button', { name: '创建路由' })).toBeTruthy()
  expect(
    view.getByText('app.example.com is already assigned to another service')
  ).toBeTruthy()
  expect(domainInput.value).toBe('app.example.com')
  expect(hostInput.value).toBe('203.0.113.10')

  api.restore()
})
