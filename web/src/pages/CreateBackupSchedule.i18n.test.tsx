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
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { CreateBackupSchedule } from './CreateBackupSchedule'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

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

function renderWithI18n(initialLocale: 'en' | 'zh-CN' = 'en') {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, initialLocale)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <BreadcrumbProvider>
          <LocaleControls />
          <MemoryRouter
            initialEntries={['/backups/s3-sources/4/schedules/new']}
          >
            <Routes>
              <Route
                path="/backups/s3-sources/:id/schedules/new"
                element={<CreateBackupSchedule />}
              />
              <Route
                path="/backups/s3-sources/:id"
                element={<div>s3-source-page</div>}
              />
            </Routes>
          </MemoryRouter>
        </BreadcrumbProvider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

function byId(view: ReturnType<typeof renderWithI18n>, id: string) {
  return view.container.querySelector<HTMLInputElement>(`#${id}`)!
}

test('page headings, form labels, coverage options, cron presets, and hand-written validation errors update live across en -> zh-CN -> en without resetting inputs', async () => {
  const api = mockApi({
    'GET /backups/s3-sources/4': () => jsonResponse({ id: 4, name: 'Archive' }),
  })
  try {
    const view = renderWithI18n('en')

    // 1. Verify English headings, labels, coverage options, and cron presets.
    expect(document.title).toContain('New backup schedule')
    expect(view.getByText('New backup schedule')).toBeTruthy()
    expect(view.getByLabelText('Schedule name')).toBeTruthy()
    expect(view.getByLabelText('Weekly')).toBeTruthy()
    expect(view.getByLabelText('All databases (recommended)')).toBeTruthy()
    expect(view.getByLabelText('Specific databases')).toBeTruthy()

    // Enter partial form state and trigger validation errors.
    fireEvent.change(byId(view, 'description'), {
      target: { value: 'Ops nightly snapshot' },
    })
    fireEvent.click(view.getByLabelText(/Custom/))
    fireEvent.click(view.getByLabelText('Specific databases'))
    fireEvent.click(view.getByLabelText('Also back up the Web.Casa control plane'))
    fireEvent.change(byId(view, 'max-runtime'), { target: { value: '0' } })
    fireEvent.click(view.getByRole('button', { name: 'Create schedule' }))

    expect(view.getByText('Schedule name is required')).toBeTruthy()
    expect(view.getByText('Enter a custom cron expression')).toBeTruthy()
    expect(
      view.getByText(
        'This schedule would back up nothing. Select at least one database, or turn on "Also back up the Web.Casa control plane."'
      )
    ).toBeTruthy()
    expect(
      view.getByText('Max runtime must be a positive number of hours')
    ).toBeTruthy()

    // 2. Switch to zh-CN: headings, labels, options, and validation errors re-translate immediately while preserving user inputs/selections.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(document.title).toContain('新建备份计划')
      expect(view.getByText('新建备份计划')).toBeTruthy()
      expect(view.getByLabelText('计划名称')).toBeTruthy()
      expect(view.getByLabelText('每周')).toBeTruthy()
      expect(view.getByLabelText('所有数据库（推荐）')).toBeTruthy()
      expect(view.getByText('请输入计划名称')).toBeTruthy()
      expect(view.getByText('请输入自定义 Cron 表达式')).toBeTruthy()
      expect(
        view.getByText(
          '此计划不会备份任何内容。请至少选择一个数据库，或开启“同时备份 Web.Casa 控制平面”。'
        )
      ).toBeTruthy()
      expect(view.getByText('最大运行时间必须为正小时数')).toBeTruthy()
    })

    // User inputs & selections must remain intact across language switch.
    expect(byId(view, 'description').value).toBe('Ops nightly snapshot')
    expect(byId(view, 'max-runtime').value).toBe('0')
    expect(view.getByLabelText('指定数据库').getAttribute('aria-checked')).toBe(
      'true'
    )
    expect(view.getByLabelText('自定义').getAttribute('aria-checked')).toBe(
      'true'
    )

    // 3. Switch back to en: errors & labels return to English, inputs still preserved.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(document.title).toContain('New backup schedule')
      expect(view.getByText('Schedule name is required')).toBeTruthy()
      expect(view.getByText('Enter a custom cron expression')).toBeTruthy()
      expect(
        view.getByText('Max runtime must be a positive number of hours')
      ).toBeTruthy()
    })
    expect(byId(view, 'description').value).toBe('Ops nightly snapshot')
    expect(byId(view, 'max-runtime').value).toBe('0')
    expect(
      view.getByLabelText('Specific databases').getAttribute('aria-checked')
    ).toBe('true')
  } finally {
    api.restore()
  }
})

test('English and Simplified Chinese submissions send identical payload enum and cron values', async () => {
  const bodies: Record<string, unknown>[] = []
  const api = mockApi({
    'GET /backups/s3-sources/4': () => jsonResponse({ id: 4, name: 'Archive' }),
    'POST /backups/schedules': async (request) => {
      bodies.push((await request.json()) as Record<string, unknown>)
      return jsonResponse({ id: 41, name: 'Weekly Archive' })
    },
  })

  try {
    // Submit in English
    const enView = renderWithI18n('en')
    fireEvent.change(byId(enView, 'name'), {
      target: { value: 'Weekly Archive' },
    })
    fireEvent.click(enView.getByLabelText('Weekly'))
    fireEvent.click(enView.getByLabelText('Control plane only'))
    fireEvent.click(enView.getByRole('button', { name: 'Create schedule' }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    cleanup()

    // Submit in Simplified Chinese with the same choices
    const zhView = renderWithI18n('zh-CN')
    fireEvent.change(byId(zhView, 'name'), {
      target: { value: 'Weekly Archive' },
    })
    fireEvent.click(zhView.getByLabelText('每周'))
    fireEvent.click(zhView.getByLabelText('仅控制平面'))
    fireEvent.click(zhView.getByRole('button', { name: '创建计划' }))

    await waitFor(() => expect(bodies).toHaveLength(2))

    expect(bodies[0]).toEqual(bodies[1])
    expect(bodies[1]).toMatchObject({
      name: 'Weekly Archive',
      backup_type: 'scheduled',
      schedule_expression: '0 0 0 * * SUN',
      target_all_services: false,
      include_control_plane: true,
      service_ids: [],
    })
  } finally {
    api.restore()
  }
})
