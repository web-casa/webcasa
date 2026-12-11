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
import { AuthContext } from '@/contexts/AuthContext-shared'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { I18nProvider, LOCALE_STORAGE_KEY } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { MonitoringSettingsPage } from './MonitoringSettingsPage'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const SETTINGS_RESPONSE = {
  preview_domain: 'localho.st',
  monitoring: {
    enabled: true,
    store: 'timescale_db',
    scrape_interval_secs: 30,
    retention_raw_days: 7,
    retention_hourly_days: 90,
    retention_daily_years: 2,
    clickhouse_url_set: false,
    clickhouse_url: null,
  },
  observability_retention: {
    proxy_logs_days: 30,
    otel_spans_days: 90,
    otel_logs_days: 90,
    otel_metrics_days: 90,
    container_logs_days: 30,
  },
  container_logs: {
    cache_mb: 2048,
    head_buffer_mb: 8,
    ingest_lines_per_sec: 250,
    ingest_kib_per_sec: 256,
  },
  geo: {
    source: 'bundled_github',
    effective_refresh_interval_hours: 24,
    effective_stale_lookup_days: 30,
    maxmind_license_key_saved: false,
    refresh_interval_hours: null,
    stale_lookup_days: null,
    last_check_at: null,
    last_refreshed_at: null,
    last_check_status: null,
    last_error: null,
  },
}

function renderPage(initialPreference: 'en' | 'zh-CN' = 'en') {
  const savedBodies: Record<string, unknown>[] = []
  mockApi({
    'GET /settings': () => jsonResponse(SETTINGS_RESPONSE),
    'PUT /settings': async (request) => {
      const body = (await request.json()) as Record<string, unknown>
      savedBodies.push(body)
      return jsonResponse({ ...SETTINGS_RESPONSE, ...body })
    },
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <AuthContext.Provider
      value={{
        user: {
          id: 1,
          email: 'admin@example.com',
          username: 'admin',
          name: 'Admin',
          avatar_url: '',
          role: 'admin',
          mfa_enabled: false,
        },
        isLoading: false,
        error: null,
        logout: async () => {},
        refetch: () => {},
      }}
    >
      <I18nProvider initialPreference={initialPreference}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/settings/metrics-monitoring']}>
            <BreadcrumbProvider>
              <MonitoringSettingsPage />
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    </AuthContext.Provider>
  )
  return { view, savedBodies }
}

describe('MonitoringSettingsPage Web.Casa 2.0 Turso architecture', () => {
  test('renders Embedded Turso (SQLite) storage card and omits retired TimescaleDB, ClickHouse, OTel, and Web Analytics panels', async () => {
    const { view } = renderPage('en')

    expect(await view.findByText('Embedded Turso (SQLite) engine')).toBeTruthy()
    expect(view.getByText('Active: Embedded Turso (SQLite)')).toBeTruthy()
    expect(view.getByLabelText('Interval')).toBeTruthy()
    expect(view.getByText('proxy_logs')).toBeTruthy()
    expect(view.getByText('log_chunks')).toBeTruthy()

    const text = view.container.textContent ?? ''
    for (const retired of [
      'TimescaleDB',
      'ClickHouse',
      'TEMPS_CLICKHOUSE_',
      'otel_spans',
      'otel_log_events',
      'otel_metrics',
      'error_events',
      'ip_geolocations',
    ]) {
      expect(text).not.toContain(retired)
    }
    expect(view.container.querySelector('#retention-otel-spans')).toBeNull()
    expect(view.container.querySelector('#retention-otel-logs')).toBeNull()
    expect(view.container.querySelector('#retention-otel-metrics')).toBeNull()
    expect(view.container.querySelector('#proxy-compression-delay')).toBeNull()
  })

  test('renders localized Chinese Turso card and saves updated proxy log retention cleanly', async () => {
    const { view, savedBodies } = renderPage('zh-CN')

    expect(
      await view.findByText('内置嵌入式 Turso（SQLite）存储引擎')
    ).toBeTruthy()
    expect(view.getByText('当前生效：嵌入式 Turso (SQLite)')).toBeTruthy()

    const proxyLogsInput = view.container.querySelector(
      '#retention-proxy-logs'
    ) as HTMLInputElement
    expect(proxyLogsInput.value).toBe('30')

    await act(async () => {
      fireEvent.change(proxyLogsInput, { target: { value: '14' } })
    })
    const saveBtn = view.getByRole('button', { name: /保存/ })
    await act(async () => {
      fireEvent.click(saveBtn)
    })

    await waitFor(() => expect(savedBodies.length).toBe(1))
    expect(
      (
        savedBodies[0].observability_retention as {
          proxy_logs_days: number
        }
      ).proxy_logs_days
    ).toBe(14)
  })
})
