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
  within,
} from '@testing-library/react'
import { I18nProvider, LOCALE_STORAGE_KEY, translate, useI18n } from '@/i18n'
import { formatCpuUsage, formatMicrocores } from '@/lib/cpu-format'
import { quickTimeRange, type DateTimeRangeValue } from '@/lib/date-time-range'
import { formatUpdatedAgo } from '@/lib/refresh'
import { installBrowserWindow } from '@/test/dom'
import { DateTimeRange } from './date-time-range'
import { RefreshButton } from './refresh-button'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function LocaleSwitcher() {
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

describe('DateTimeRange, RefreshButton, and cpu-format i18n', () => {
  test('DateTimeRange re-translates labels and active validation errors across en -> zh-CN -> en without clearing inputs or changing selected range', async () => {
    const initial = quickTimeRange('1h', Date.UTC(2026, 6, 15, 12, 0, 0))
    const changes: DateTimeRangeValue[] = []

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <DateTimeRange
          value={initial}
          onChange={(next) => changes.push(next)}
          maxRangeDays={7}
        />
      </I18nProvider>
    )

    expect(view.getByRole('button', { name: 'Custom time range' })).toBeTruthy()
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'Custom time range' }))
    })

    const body = within(document.body)
    const startInput = body.getByLabelText(
      'Start date and time'
    ) as HTMLInputElement
    const endInput = body.getByLabelText(
      'End date and time'
    ) as HTMLInputElement

    await act(async () => {
      fireEvent.change(startInput, { target: { value: '2026-07-15T14:00' } })
      fireEvent.change(endInput, { target: { value: '2026-07-15T12:00' } })
    })
    await act(async () => {
      fireEvent.click(body.getByRole('button', { name: 'Apply range' }))
    })

    await waitFor(() => {
      expect(body.getByText('End time must be after start time.')).toBeTruthy()
    })

    // Switch live to zh-CN
    await act(async () => {
      fireEvent.click(
        view.getByRole('button', { name: 'switch-zh', hidden: true })
      )
    })

    await waitFor(() => {
      expect(body.getByText('结束时间必须晚于开始时间。')).toBeTruthy()
      expect(body.getByText('应用范围')).toBeTruthy()
    })
    expect(startInput.value).toBe('2026-07-15T14:00')
    expect(endInput.value).toBe('2026-07-15T12:00')
    expect(changes).toHaveLength(0)

    // Switch back to en
    await act(async () => {
      fireEvent.click(
        view.getByRole('button', { name: 'switch-en', hidden: true })
      )
    })

    await waitFor(() => {
      expect(body.getByText('End time must be after start time.')).toBeTruthy()
    })
    expect(startInput.value).toBe('2026-07-15T14:00')
    expect(endInput.value).toBe('2026-07-15T12:00')
  })

  test('RefreshButton and shared helpers support zh-CN while keeping English defaults', async () => {
    const zhT = (
      key: Parameters<typeof translate>[1],
      values?: Parameters<typeof translate>[2]
    ) => translate('zh-CN', key, values)

    expect(formatUpdatedAgo(1_000, 1_000)).toBe('Updated just now')
    expect(formatUpdatedAgo(1_000, 1_000, zhT)).toBe('刚刚更新')
    expect(formatUpdatedAgo(0, 5 * 60_000, zhT)).toBe('5 分钟前更新')
    expect(formatUpdatedAgo(0, 2 * 3_600_000, zhT)).toBe('2 小时前更新')
    expect(formatUpdatedAgo(0, 3 * 86_400_000, zhT)).toBe('3 天前更新')

    expect(formatCpuUsage(200, 2)).toBe('2.00 / 2 cores')
    expect(formatCpuUsage(200, 2, zhT)).toBe('2.00 / 2 核')
    expect(formatCpuUsage(85, null, zhT)).toBe('0.85 核')
    expect(formatMicrocores(1_000_000)).toBe('1 core')
    expect(formatMicrocores(1_000_000, zhT)).toBe('1 核')

    const client = new QueryClient()
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <LocaleSwitcher />
          <RefreshButton queryKeys={[['demo']]} />
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(view.getByRole('button', { name: 'Refresh' })).toBeTruthy()
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByRole('button', { name: '刷新' })).toBeTruthy()
    })
    client.clear()
  })
})
