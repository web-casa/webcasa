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
import type {
  EnvironmentResponse,
  EnvironmentVariableResponse,
} from '@/api/client'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { RawEnvironmentVariablesEditor } from './RawEnvironmentVariablesEditor'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

const production = {
  id: 1,
  name: 'production',
  slug: 'production',
  is_preview: false,
} as EnvironmentResponse

const apiUrlVar = {
  id: 7,
  key: 'API_URL',
  environments: [{ id: 1, name: 'production', main_url: '' }],
  include_in_preview: false,
  is_secret: false,
  created_at: 0,
  updated_at: 0,
} as unknown as EnvironmentVariableResponse

const sharedWithPreviewVar = {
  id: 8,
  key: 'PUBLIC_HOST',
  environments: [{ id: 1, name: 'production', main_url: '' }],
  include_in_preview: true,
  is_secret: false,
  created_at: 0,
  updated_at: 0,
} as unknown as EnvironmentVariableResponse

const secretVar = {
  id: 9,
  key: 'API_SECRET',
  environments: [{ id: 1, name: 'production', main_url: '' }],
  include_in_preview: false,
  is_secret: true,
  created_at: 0,
  updated_at: 0,
} as unknown as EnvironmentVariableResponse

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

function renderEditor(variables: EnvironmentVariableResponse[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={client}>
        <LocaleControls />
        <RawEnvironmentVariablesEditor
          open
          onOpenChange={() => {}}
          projectId={4}
          variables={variables}
          environments={[production]}
          initialEnvironmentId={1}
          onApplied={() => {}}
        />
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('RawEnvironmentVariablesEditor i18n live switching', () => {
  test('re-translates UI copy and parse errors on en -> zh-CN -> en without losing draft text', async () => {
    const api = mockApi({
      'GET /projects/4/env-vars/API_URL/value': () =>
        jsonResponse({ value: 'https://old.example.test' }),
    })

    try {
      const view = renderEditor([apiUrlVar, secretVar])

      const editor = (await view.findByLabelText(
        'Environment variables for production'
      )) as HTMLTextAreaElement
      await waitFor(() => expect(editor.value).toContain('old.example.test'))

      const brokenDraft =
        'API_URL=https://new.example.test\nnot_a_valid_line\nAPI_URL=duplicate\n'
      fireEvent.change(editor, { target: { value: brokenDraft } })

      // Verify English UI + parse errors
      expect(document.body.textContent).toContain('Edit as .env')
      expect(document.body.textContent).toContain('Line 2: Expected KEY=value')
      expect(document.body.textContent).toContain(
        'Line 3: API_URL is already set on line 1'
      )
      expect(document.body.textContent).toContain(
        '1 write-only secret is not shown and stays unchanged:'
      )

      // Switch en -> zh-CN
      act(() => {
        fireEvent.click(view.getByText('switch-zh'))
      })

      expect(document.body.textContent).toContain('以 .env 格式编辑')
      expect(document.body.textContent).toContain('第 2 行：格式应为 KEY=value')
      expect(document.body.textContent).toContain(
        '第 3 行：API_URL 已在第 1 行定义'
      )
      expect(document.body.textContent).toContain(
        '1 个只写机密未显示且保持不变：'
      )
      const zhEditor = view.getByLabelText(
        'production 的环境变量'
      ) as HTMLTextAreaElement
      expect(zhEditor.value).toBe(brokenDraft)

      // Switch zh-CN -> en
      act(() => {
        fireEvent.click(view.getByText('switch-en'))
      })

      expect(document.body.textContent).toContain('Edit as .env')
      expect(document.body.textContent).toContain('Line 2: Expected KEY=value')
      expect(document.body.textContent).toContain(
        'Line 3: API_URL is already set on line 1'
      )
      const enEditor = view.getByLabelText(
        'Environment variables for production'
      ) as HTMLTextAreaElement
      expect(enEditor.value).toBe(brokenDraft)
    } finally {
      api.restore()
    }
  })

  test('re-translates blocked reasons, review notes, and removal confirmation dialog on en -> zh-CN -> en', async () => {
    const api = mockApi({
      'GET /projects/4/env-vars/API_URL/value': () =>
        jsonResponse({ value: 'https://old.example.test' }),
      'GET /projects/4/env-vars/PUBLIC_HOST/value': () =>
        jsonResponse({ value: 'old.example.test' }),
    })

    try {
      const view = renderEditor([apiUrlVar, sharedWithPreviewVar, secretVar])

      const editor = (await view.findByLabelText(
        'Environment variables for production'
      )) as HTMLTextAreaElement
      await waitFor(() => expect(editor.value).toContain('old.example.test'))

      // Delete API_URL (only in production), update PUBLIC_HOST (also affects preview environments),
      // and attempt empty secret rotation for API_SECRET (blocked).
      const editedDraft = 'PUBLIC_HOST=new.example.test\nAPI_SECRET=\n'
      fireEvent.change(editor, { target: { value: editedDraft } })

      // Enter review step
      fireEvent.click(view.getByRole('button', { name: 'Review 3 changes' }))

      expect(document.body.textContent).toContain('Not applied')
      expect(document.body.textContent).toContain(
        'API_SECRET is a secret and cannot be set to an empty value. Remove the line to keep its current value.'
      )
      expect(document.body.textContent).toContain(
        'Also changes preview environments.'
      )
      expect(document.body.textContent).toContain(
        'Only bound to this environment, so it is deleted.'
      )

      // Switch en -> zh-CN while reviewing
      act(() => {
        fireEvent.click(view.getByText('switch-zh'))
      })

      expect(document.body.textContent).toContain('未应用')
      expect(document.body.textContent).toContain(
        'API_SECRET 是机密变量，不能设置为空值。请删除该行以保留其当前值。'
      )
      expect(document.body.textContent).toContain('同时也会更改 预览环境。')
      expect(document.body.textContent).toContain(
        '仅绑定在此环境，因此将被删除。'
      )

      // Open removal confirmation dialog in zh-CN
      fireEvent.click(view.getByRole('button', { name: '应用 2 项更改' }))
      const dialog = document.body.querySelector('[role="alertdialog"]')
      expect(dialog?.textContent).toContain('确认移除「API_URL」（环境变量）？')
      expect(dialog?.textContent).toContain(
        '将被永久删除（production 是其唯一绑定的环境）：API_URL。'
      )
      expect(dialog?.textContent).toContain(
        '运行中的部署会保留原有值，直到重新部署。'
      )

      // Switch zh-CN -> en while confirmation dialog is open
      act(() => {
        fireEvent.click(view.getByText('switch-en'))
      })

      expect(dialog?.textContent).toContain(
        'Remove environment variable API_URL?'
      )
      expect(dialog?.textContent).toContain(
        'Deleted, as production is their only environment: API_URL.'
      )
      expect(dialog?.textContent).toContain(
        'Running deployments keep their values until they are redeployed.'
      )

      // Close confirmation dialog and go back to editor; draft is still intact
      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
      fireEvent.click(view.getByRole('button', { name: 'Back to editor' }))
      const backEditor = (await view.findByLabelText(
        'Environment variables for production'
      )) as HTMLTextAreaElement
      expect(backEditor.value).toBe(editedDraft)
    } finally {
      api.restore()
    }
  })
})
