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
import type { ProjectResponse } from '@/api/client'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { CreateWebhookPage } from './CreateWebhookPage'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const testProject = {
  id: 42,
  name: 'Orders API',
  slug: 'orders-api',
} as unknown as ProjectResponse

const mockEventTypes = [
  {
    event_type: 'deployment.succeeded',
    category: 'Deployments',
    description: 'Triggered when a deployment finishes successfully.',
  },
  {
    event_type: 'deployment.failed',
    category: 'Deployments',
    description: 'Triggered when a deployment fails.',
  },
]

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

function renderPage(initialPreference: 'en' | 'zh-CN' = 'en') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <I18nProvider initialPreference={initialPreference}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={['/projects/orders-api/settings/webhooks/new']}
        >
          <LocaleControls />
          <CreateWebhookPage project={testProject} />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('re-translates Zod errors across en -> zh-CN -> en, preserves inputs, and submits canonical event types', async () => {
  const submittedBodies: Record<string, unknown>[] = []
  const api = mockApi({
    'GET /webhook-event-types': () => jsonResponse(mockEventTypes),
    'POST /projects/42/webhooks': async (request) => {
      const body = (await request.json()) as Record<string, unknown>
      submittedBodies.push(body)
      return jsonResponse({
        id: 1,
        project_id: 42,
        url: body.url,
        events: body.events,
        enabled: body.enabled,
        has_secret: Boolean(body.secret),
        created_at: '2026-10-03T00:00:00Z',
        updated_at: '2026-10-03T00:00:00Z',
      })
    },
  })

  try {
    const view = renderPage('en')

    // Wait for event types to load
    expect(await view.findByText('Deployment Succeeded')).toBeTruthy()

    const urlInput = view.getByPlaceholderText(
      'https://example.com/webhooks'
    ) as HTMLInputElement
    const secretInput = view.getByPlaceholderText(
      'Enter a secret for HMAC signature verification'
    ) as HTMLInputElement

    fireEvent.change(urlInput, { target: { value: 'not-a-url' } })
    fireEvent.change(secretInput, { target: { value: 'whsec_test_123' } })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Create webhook' }))
    })

    expect(await view.findByText('Must be a valid URL')).toBeTruthy()
    expect(await view.findByText('Select at least one event')).toBeTruthy()
    expect(urlInput.value).toBe('not-a-url')
    expect(secretInput.value).toBe('whsec_test_123')

    // Switch en -> zh-CN: Zod messages re-translate and inputs are preserved
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    expect(await view.findByText('请输入有效的 URL')).toBeTruthy()
    expect(await view.findByText('请至少选择一个事件')).toBeTruthy()
    expect(view.getByText('部署')).toBeTruthy()
    expect(view.getByText('部署成功')).toBeTruthy()
    expect(view.getByText('部署成功完成时触发')).toBeTruthy()
    expect(urlInput.value).toBe('not-a-url')
    expect(secretInput.value).toBe('whsec_test_123')

    // Switch zh-CN -> en: Zod messages re-translate back and inputs stay intact
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    expect(await view.findByText('Must be a valid URL')).toBeTruthy()
    expect(await view.findByText('Select at least one event')).toBeTruthy()
    expect(urlInput.value).toBe('not-a-url')
    expect(secretInput.value).toBe('whsec_test_123')

    // Switch back to zh-CN, fix URL, select an event, and submit
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    fireEvent.change(urlInput, {
      target: { value: 'https://hooks.example.test/events' },
    })

    const checkboxes = view.getAllByRole('checkbox')
    await act(async () => {
      fireEvent.click(checkboxes[0])
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: '创建 Webhook' }))
    })

    await waitFor(() => {
      expect(submittedBodies.length).toBe(1)
    })
    expect(submittedBodies[0]).toEqual({
      url: 'https://hooks.example.test/events',
      events: ['deployment.succeeded'],
      secret: 'whsec_test_123',
      enabled: true,
    })
  } finally {
    api.restore()
  }
})
