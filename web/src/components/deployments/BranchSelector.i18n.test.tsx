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
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { BranchSelector } from './BranchSelector'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const branch = (
  name: string,
  options?: { is_default?: boolean; protected?: boolean; commit_sha?: string }
) => ({
  name,
  commit_sha: options?.commit_sha ?? name.padEnd(40, '0'),
  protected: options?.protected ?? false,
  is_default: options?.is_default ?? false,
})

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

function StatefulBranchSelector({
  initialValue,
  repoOwner = 'temps',
  repoName = 'example',
  connectionId = 7,
  defaultBranch,
}: {
  initialValue: string
  repoOwner?: string
  repoName?: string
  connectionId?: number
  defaultBranch?: string
}) {
  const [selected, setSelected] = useState(initialValue)
  return (
    <div>
      <span data-testid="selected-branch">{selected}</span>
      <BranchSelector
        repoOwner={repoOwner}
        repoName={repoName}
        connectionId={connectionId}
        defaultBranch={defaultBranch}
        value={selected}
        onChange={setSelected}
      />
    </div>
  )
}

function renderWithProviders(ui: React.ReactNode) {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <LanguageControls />
          {ui}
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

test('BranchSelector updates search placeholder, empty state, and custom ref prompt across en -> zh-CN -> en without losing input or selection', async () => {
  mockApi({
    'GET /repositories/temps/example/branches': () =>
      jsonResponse({ branches: [], truncated: false }),
  })

  const view = renderWithProviders(<StatefulBranchSelector initialValue="" />)

  await waitFor(() => expect(view.getByRole('combobox')).toBeTruthy())
  expect(view.getByRole('combobox').textContent).toContain('Select a branch')

  // Open popover and verify English empty state + search placeholder
  await act(async () => {
    fireEvent.click(view.getByRole('combobox'))
  })

  const searchInput = (await waitFor(() =>
    view.getByPlaceholderText('Search or enter a branch...')
  )) as HTMLInputElement
  expect(document.body.textContent).toContain('No branches found.')

  // Switch to zh-CN while popover is open on empty state
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(searchInput.placeholder).toBe('搜索或输入分支名称…')
    expect(document.body.textContent).toContain('未找到匹配的分支。')
  })

  // Type a custom ref and verify zh-CN custom option prompt
  await act(async () => {
    fireEvent.change(searchInput, { target: { value: 'release/v2.0-rc1' } })
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('自定义')
    expect(document.body.textContent).toContain('使用')
    expect(document.body.textContent).toContain('release/v2.0-rc1')
  })
  expect(searchInput.value).toBe('release/v2.0-rc1')

  // Switch back to en while typing: custom ref input must stay intact
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(searchInput.placeholder).toBe('Search or enter a branch...')
    expect(document.body.textContent).toContain('Custom')
    expect(document.body.textContent).toContain('Use')
  })
  expect(searchInput.value).toBe('release/v2.0-rc1')

  // Select the custom ref row (verifying CUSTOM_PREFIX sentinel behavior)
  const customOption = document.body.querySelector(
    '[data-value="use-custom-ref release/v2.0-rc1"]'
  )
  expect(customOption).toBeTruthy()
  await act(async () => {
    fireEvent.click(customOption!)
  })

  await waitFor(() => {
    expect(view.getByTestId('selected-branch').textContent).toBe(
      'release/v2.0-rc1'
    )
    expect(view.getByRole('combobox').textContent).toContain('release/v2.0-rc1')
  })
})

test('BranchSelector updates async-verified out-of-list branch labels across en -> zh-CN -> en while preserving selected branch', async () => {
  mockApi({
    'GET /repositories/temps/example/branches': () =>
      jsonResponse({
        branches: [branch('topic-1')],
        truncated: true,
      }),
    'GET /repositories/temps/example/branch': () =>
      jsonResponse({
        name: 'release/hotfix-9',
        commit_sha: 'a'.repeat(40),
        protected: true,
        is_default: true,
      }),
  })

  const view = renderWithProviders(
    <StatefulBranchSelector initialValue="release/hotfix-9" />
  )

  // Wait for async verification to confirm the out-of-list branch as default
  const trigger = await waitFor(() => {
    const btn = view.getByRole('combobox')
    expect(btn.textContent).toContain('release/hotfix-9')
    expect(btn.textContent).toContain('default')
    return btn
  })
  expect(view.getByTitle('Refresh branches')).toBeTruthy()

  // Open combobox to inspect verified out-of-list row badges & aria labels
  await act(async () => {
    fireEvent.click(trigger)
  })

  await waitFor(() => {
    expect(document.body.textContent).toContain('current')
    expect(document.body.textContent).toContain('Branches (2)')
    expect(view.getByLabelText('Protected branch')).toBeTruthy()
    expect(view.getByLabelText('commit aaaaaaa')).toBeTruthy()
  })

  // Switch en -> zh-CN
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(trigger.textContent).toContain('release/hotfix-9')
    expect(trigger.textContent).toContain('默认')
    expect(view.getByTitle('刷新分支列表')).toBeTruthy()
    expect(document.body.textContent).toContain('当前')
    expect(document.body.textContent).toContain('分支（2）')
    expect(view.getByLabelText('受保护分支')).toBeTruthy()
    expect(view.getByLabelText('提交 aaaaaaa')).toBeTruthy()
  })
  expect(view.getByTestId('selected-branch').textContent).toBe(
    'release/hotfix-9'
  )

  // Switch zh-CN -> en
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(trigger.textContent).toContain('release/hotfix-9')
    expect(trigger.textContent).toContain('default')
    expect(view.getByTitle('Refresh branches')).toBeTruthy()
    expect(document.body.textContent).toContain('current')
    expect(document.body.textContent).toContain('Branches (2)')
    expect(view.getByLabelText('Protected branch')).toBeTruthy()
    expect(view.getByLabelText('commit aaaaaaa')).toBeTruthy()
  })
  expect(view.getByTestId('selected-branch').textContent).toBe(
    'release/hotfix-9'
  )
})

test('BranchSelector fallback free-text input updates placeholder across en -> zh-CN -> en while keeping typed ref', async () => {
  const view = renderWithProviders(
    <StatefulBranchSelector
      initialValue=""
      repoOwner=""
      repoName=""
      connectionId={undefined}
      defaultBranch="main"
    />
  )

  const input = view.getByPlaceholderText(
    'Enter branch name (default: main)'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(input, { target: { value: 'feat/i18n-git' } })
  })
  expect(input.value).toBe('feat/i18n-git')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(input.placeholder).toBe('输入分支名称（默认：main）')
  })
  expect(input.value).toBe('feat/i18n-git')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(input.placeholder).toBe('Enter branch name (default: main)')
  })
  expect(input.value).toBe('feat/i18n-git')
})
