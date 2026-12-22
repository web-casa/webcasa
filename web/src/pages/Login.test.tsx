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
import { AuthContext } from '@/contexts/AuthContext-shared'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { installBrowserWindow } from '@/test/dom'
import { pureSha256Hex } from '@/lib/altcha-solver'
import { Login } from './Login'

installBrowserWindow()

const unhandled: unknown[] = []
process.on('unhandledRejection', (reason) => unhandled.push(reason))
afterEach(() => {
  cleanup()
  unhandled.length = 0
})

test('a failed sign-in does not raise an unhandled promise rejection', async () => {
  const api = mockApi({
    'GET /auth/email-status': () =>
      jsonResponse({ oidc_providers: [], password_reset_available: false }),
    'GET /auth/captcha/challenge': () => jsonResponse({ required: false }),
    'POST /auth/login': () =>
      jsonResponse(
        { title: 'Unauthorized', detail: 'Invalid credentials' },
        401
      ),
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const auth = {
    user: null,
    isLoading: false,
    error: null,
    logout: async () => {},
    refetch: () => {},
  }
  const view = render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  )

  await waitFor(() =>
    expect(
      (view.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
  )

  fireEvent.change(view.getByPlaceholderText('you@example.com'), {
    target: { value: 'person@example.test' },
  })
  fireEvent.change(view.getByPlaceholderText('Enter your password'), {
    target: { value: 'not-the-password' },
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
  })

  await waitFor(() => expect(api.called('POST', '/auth/login')).toBe(true))
  await waitFor(() => {
    const alert = view.getByRole('alert')
    expect(alert.textContent).toContain('Invalid credentials')
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  expect(unhandled).toHaveLength(0)
  // The form is usable again after the failure.
  await waitFor(() =>
    expect(
      (view.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
  )
  // Editing credentials clears the inline alert.
  fireEvent.change(view.getByPlaceholderText('Enter your password'), {
    target: { value: 'another-try' },
  })
  expect(view.queryByRole('alert')).toBeNull()
  api.restore()
})

test('solves required ALTCHA challenge silently and sends captcha_payload on login', async () => {
  const salt = '0123456789abcdef01234567?expires=1893456000'
  const answer = 123
  const challenge = pureSha256Hex(`${salt}${answer}`)
  const capturedBodies: Array<Record<string, unknown>> = []

  const api = mockApi({
    'GET /auth/email-status': () =>
      jsonResponse({ oidc_providers: [], password_reset_available: false }),
    'GET /auth/captcha/challenge': () =>
      jsonResponse({
        required: true,
        algorithm: 'SHA-256',
        challenge,
        maxnumber: 500,
        salt,
        signature: 'b'.repeat(64),
        expires_at: '2099-01-01T00:00:00Z',
      }),
    'POST /auth/login': async (req) => {
      capturedBodies.push((await req.json()) as Record<string, unknown>)
      return jsonResponse({ title: 'Unauthorized', detail: 'Invalid credentials' }, 401)
    },
  })

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const auth = {
    user: null,
    isLoading: false,
    error: null,
    logout: async () => {},
    refetch: () => {},
  }
  const view = render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  )

  // Wait for silent PoW verification to complete
  await waitFor(() =>
    expect(
      view.getByTestId('altcha-widget').getAttribute('data-status')
    ).toBe('verified')
  )

  await waitFor(() =>
    expect(
      (view.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
  )

  fireEvent.change(view.getByPlaceholderText('you@example.com'), {
    target: { value: 'person@example.test' },
  })
  fireEvent.change(view.getByPlaceholderText('Enter your password'), {
    target: { value: 'secret-pass' },
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
  })

  await waitFor(() => expect(api.called('POST', '/auth/login')).toBe(true))
  const submitted = capturedBodies[0]
  expect(typeof submitted?.captcha_payload).toBe('string')
  const decoded = JSON.parse(atob(String(submitted?.captcha_payload)))
  expect(decoded.number).toBe(answer)
  expect(decoded.challenge).toBe(challenge)

  api.restore()
})

test('shows a neutral connection fallback on 5xx responses without a Problem body', async () => {
  const api = mockApi({
    'GET /auth/email-status': () =>
      jsonResponse({ oidc_providers: [], password_reset_available: false }),
    'GET /auth/captcha/challenge': () => jsonResponse({ required: false }),
    'POST /auth/login': () =>
      new Response('Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain' },
      }),
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const auth = {
    user: null,
    isLoading: false,
    error: null,
    logout: async () => {},
    refetch: () => {},
  }
  const view = render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  )

  await waitFor(() =>
    expect(
      (view.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
  )

  fireEvent.change(view.getByPlaceholderText('you@example.com'), {
    target: { value: 'person@example.test' },
  })
  fireEvent.change(view.getByPlaceholderText('Enter your password'), {
    target: { value: 'some-password' },
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
  })

  await waitFor(() => {
    const alert = view.getByRole('alert')
    expect(alert.textContent).toContain(
      'Sign in failed. Please check your connection and try again.'
    )
    expect(alert.textContent).not.toContain('Invalid email or password')
  })

  api.restore()
})
