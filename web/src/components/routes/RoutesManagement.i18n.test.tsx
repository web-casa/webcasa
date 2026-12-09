// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { RouteResponse } from '@/api/client'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { createAppQueryClient } from '@/test/app-query-client'
import { installBrowserWindow } from '@/test/dom'
import { RoutesManagement } from './RoutesManagement'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const ROUTE: RouteResponse = {
  id: 2,
  domain: 'app.example.com',
  host: '10.0.0.5',
  port: 8080,
  enabled: true,
  route_type: 'http',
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

test('RoutesManagement edit dialog translates port validation live across en -> zh-CN -> en without resetting inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = createAppQueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <MemoryRouter>
          <LanguageControls />
          <RoutesManagement
            routes={[ROUTE]}
            isLoading={false}
            reloadRoutes={() => {}}
          />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>
  )

  const trigger = view.getByRole('button', { name: 'Open menu' })
  await act(async () => {
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })
  })
  await act(async () => {
    fireEvent.click(await view.findByText('Edit'))
  })

  const hostInput = (await view.findByDisplayValue(
    '10.0.0.5'
  )) as HTMLInputElement
  const portInput = (await view.findByDisplayValue('8080')) as HTMLInputElement

  await act(async () => {
    fireEvent.change(hostInput, { target: { value: '10.0.0.99' } })
    fireEvent.change(portInput, { target: { value: '70000' } })
  })

  await act(async () => {
    fireEvent.submit(portInput.form!)
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('Port must be at most 65535')
  })

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-zh', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('端口号不能超过 65535')
  })
  expect(hostInput.value).toBe('10.0.0.99')
  expect(portInput.value).toBe('70000')

  await act(async () => {
    fireEvent.click(
      view.getByRole('button', { name: 'switch-en', hidden: true })
    )
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('Port must be at most 65535')
  })
  expect(hostInput.value).toBe('10.0.0.99')
  client.clear()
})
