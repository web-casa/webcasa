// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ConnectAgentPanel } from './ConnectAgentPanel'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function LocaleToggle() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
    </div>
  )
}

function renderPanel(initialLocale: 'en' | 'zh-CN' = 'en') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider initialPreference={initialLocale}>
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user: { id: 1, role: 'admin' } as UserResponse,
            isLoading: false,
            error: null,
            logout: async () => {},
            refetch: () => {},
          }}
        >
          <MemoryRouter>
            <LocaleToggle />
            <ConnectAgentPanel />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('ConnectAgentPanel', () => {
  test('enabling MCP submits enabled: true and write_enabled: true', async () => {
    let putBody: Record<string, unknown> | null = null
    const api = mockApi({
      'GET /settings': () =>
        jsonResponse({
          external_url: 'https://panel.example.com',
          preview_domain: 'localho.st',
          mcp_server: { enabled: false, write_enabled: false },
        }),
      'PUT /settings': async (req) => {
        putBody = (await req.json()) as Record<string, unknown>
        return jsonResponse({
          external_url: 'https://panel.example.com',
          preview_domain: 'localho.st',
          mcp_server: { enabled: true, write_enabled: true },
        })
      },
    })

    try {
      const view = renderPanel('en')
      const turnOn = await view.findByRole('button', { name: 'Turn on' })
      await act(async () => {
        fireEvent.click(turnOn)
      })
      await waitFor(() => {
        expect(putBody).not.toBeNull()
      })
      expect(putBody).toMatchObject({
        mcp_server: { enabled: true, write_enabled: true },
      })
    } finally {
      api.restore()
    }
  })

  test('switching to Read and write when write_enabled is false offers Turn on with write_enabled: true', async () => {
    let putBody: Record<string, unknown> | null = null
    const api = mockApi({
      'GET /settings': () =>
        jsonResponse({
          external_url: 'https://panel.example.com',
          preview_domain: 'localho.st',
          mcp_server: { enabled: true, write_enabled: false },
        }),
      'PUT /settings': async (req) => {
        putBody = (await req.json()) as Record<string, unknown>
        return jsonResponse({
          external_url: 'https://panel.example.com',
          preview_domain: 'localho.st',
          mcp_server: { enabled: true, write_enabled: true },
        })
      },
    })

    try {
      const view = renderPanel('en')
      await view.findByTestId('connect-agent-prompt')
      expect(view.queryByRole('button', { name: 'Turn on' })).toBeNull()

      await act(async () => {
        fireEvent.click(view.getByText('Read and write'))
      })
      const turnOn = await view.findByRole('button', { name: 'Turn on' })
      await act(async () => {
        fireEvent.click(turnOn)
      })
      await waitFor(() => {
        expect(putBody).not.toBeNull()
      })
      expect(putBody).toMatchObject({
        mcp_server: { enabled: true, write_enabled: true },
      })
    } finally {
      api.restore()
    }
  })

  test('renders bilingual prompt when switching between en and zh-CN', async () => {
    const api = mockApi({
      'GET /settings': () =>
        jsonResponse({
          external_url: 'https://panel.example.com',
          mcp_server: { enabled: true, write_enabled: true },
        }),
    })

    try {
      const view = renderPanel('en')
      const promptEl = await view.findByTestId('connect-agent-prompt')
      expect(promptEl.textContent).toContain(
        'Connect yourself to my Web.Casa instance over MCP.'
      )

      await act(async () => {
        fireEvent.click(view.getByText('switch-zh'))
      })
      expect(view.getByTestId('connect-agent-prompt').textContent).toContain(
        '请通过 MCP 连接到我的 Web.Casa 实例。'
      )
    } finally {
      api.restore()
    }
  })
})
