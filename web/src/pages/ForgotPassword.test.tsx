// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { installBrowserWindow } from '@/test/dom'
import { ForgotPassword } from './ForgotPassword'

installBrowserWindow()

const unhandled: unknown[] = []
process.on('unhandledRejection', (reason) => unhandled.push(reason))
afterEach(() => {
  cleanup()
  unhandled.length = 0
})

test('displays an inline error alert when password reset request fails', async () => {
  const api = mockApi({
    'GET /auth/email-status': () =>
      jsonResponse({ oidc_providers: [], password_reset_available: true }),
    'GET /auth/captcha/challenge': () => jsonResponse({ required: false }),
    'POST /auth/password-reset/request': () =>
      jsonResponse(
        {
          title: 'Service Unavailable',
          detail: 'Email provider is not configured',
        },
        503
      ),
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ForgotPassword />
      </MemoryRouter>
    </QueryClientProvider>
  )

  await waitFor(() =>
    expect(
      (
        view.getByRole('button', {
          name: 'Send reset link',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false)
  )

  fireEvent.change(view.getByPlaceholderText('you@example.com'), {
    target: { value: 'person@example.test' },
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Send reset link' }))
  })

  await waitFor(() =>
    expect(api.called('POST', '/auth/password-reset/request')).toBe(true)
  )
  await waitFor(() => {
    const alert = view.getByRole('alert')
    expect(alert.textContent).toContain('Email provider is not configured')
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  expect(unhandled).toHaveLength(0)

  // Button recovers after failure and editing clears the inline alert.
  await waitFor(() =>
    expect(
      (
        view.getByRole('button', {
          name: 'Send reset link',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false)
  )
  fireEvent.change(view.getByPlaceholderText('you@example.com'), {
    target: { value: 'other@example.test' },
  })
  expect(view.queryByRole('alert')).toBeNull()
  api.restore()
})
