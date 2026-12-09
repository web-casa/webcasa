// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { I18nProvider, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { CreateEnvironmentDialog } from './CreateEnvironmentDialog'

installBrowserWindow()

afterEach(() => {
  cleanup()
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

describe('CreateEnvironmentDialog i18n', () => {
  test('refreshes validation messages across en -> zh-CN -> en without resetting typed values', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <CreateEnvironmentDialog
          open
          onOpenChange={() => {}}
          onSubmit={async () => {}}
        />
      </I18nProvider>
    )

    const branchInput = view.getByLabelText('Git branch') as HTMLInputElement
    fireEvent.change(branchInput, { target: { value: 'release/v2' } })
    expect(branchInput.value).toBe('release/v2')

    fireEvent.click(view.getByRole('button', { name: 'Create Environment' }))

    await waitFor(() => {
      expect(document.body.textContent).toContain(
        'Environment name is required'
      )
    })

    fireEvent.click(view.getByText('switch-zh'))

    await waitFor(() => {
      expect(document.body.textContent).toContain('创建环境')
      expect(document.body.textContent).toContain('请输入环境名称')
    })
    expect((view.getByLabelText('Git 分支') as HTMLInputElement).value).toBe(
      'release/v2'
    )

    fireEvent.click(view.getByText('switch-en'))

    await waitFor(() => {
      expect(document.body.textContent).toContain('Create environment')
      expect(document.body.textContent).toContain(
        'Environment name is required'
      )
    })
    expect((view.getByLabelText('Git branch') as HTMLInputElement).value).toBe(
      'release/v2'
    )
  })
})
