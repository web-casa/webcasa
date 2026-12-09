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
import { I18nProvider, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { NotificationRouteForm } from './NotificationRouteForm'

installBrowserWindow()
afterEach(cleanup)

const PROVIDERS = [
  { id: 1, name: 'Ops channel', provider_type: 'slack', config: {} },
]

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
        <BreadcrumbProvider>
          <MemoryRouter initialEntries={['/settings/notifications/routes/new']}>
            <LocaleControls />
            <Routes>
              <Route
                path="/settings/notifications/routes/new"
                element={<NotificationRouteForm />}
              />
              <Route
                path="/settings/notifications"
                element={<p>Routes list</p>}
              />
            </Routes>
          </MemoryRouter>
        </BreadcrumbProvider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('re-translates manual validation errors live on en -> zh-CN -> en and submits canonical severity values', async () => {
  const submitted: Array<Record<string, unknown>> = []
  const api = mockApi({
    'GET /notification-providers': () => jsonResponse(PROVIDERS),
    'POST /notification-routes': async (request) => {
      const body = (await request.json()) as Record<string, unknown>
      submitted.push(body)
      return jsonResponse({ id: 10, ...body })
    },
  })

  const view = renderPage()
  await view.findByText('Ops channel')

  fireEvent.click(view.getByRole('button', { name: 'Create route' }))
  expect(view.getByText('Route name is required')).toBeTruthy()
  expect(view.getByText('Select at least one provider')).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByText('to-zh'))
  })
  expect(view.getByText('请输入路由名称')).toBeTruthy()
  expect(view.getByText('请至少选择一个通知提供商')).toBeTruthy()
  expect(view.getByText('全部级别')).toBeTruthy()

  const nameInput =
    view.container.querySelector<HTMLInputElement>('#route-name')!
  fireEvent.change(nameInput, { target: { value: 'Prod Alerts' } })
  fireEvent.click(view.getAllByRole('checkbox')[0])

  await act(async () => {
    fireEvent.click(view.getByText('to-en'))
  })
  expect(nameInput.value).toBe('Prod Alerts')

  await act(async () => {
    fireEvent.click(view.getByText('to-zh'))
  })
  fireEvent.click(view.getByRole('button', { name: '创建路由' }))

  await waitFor(() =>
    expect(api.called('POST', '/notification-routes')).toBe(true)
  )
  expect(submitted[0]).toEqual({
    name: 'Prod Alerts',
    enabled: true,
    min_severity: 'debug',
    max_severity: 'emergency',
    provider_ids: [1],
  })

  api.restore()
})
