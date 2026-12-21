// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout'
import { LoginForm } from '@/components/auth/login-form'
import { I18nProvider, LOCALE_STORAGE_KEY } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

describe('AuthSplitLayout', () => {
  test('renders 2/3 hero showcase and 1/3 form panel with children and language toggle', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <AuthSplitLayout maxWidthClassName="max-w-[440px]">
          <h1>Sign in panel</h1>
        </AuthSplitLayout>
      </I18nProvider>
    )

    const outer = view.getByTestId('auth-split-layout')
    const hero = view.getByTestId('auth-hero-panel')
    const formPanel = view.getByTestId('auth-form-panel')

    expect(outer.className).toContain('lg:grid-cols-12')
    expect(hero.className).toContain('lg:col-span-8')
    expect(formPanel.className).toContain('lg:col-span-4')

    const img = hero.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBe('/auth-hero.webp')
    expect(img?.getAttribute('alt')).toBe('')
    expect(img?.getAttribute('aria-hidden')).toBe('true')

    expect(hero.textContent).toContain('Web.Casa')
    expect(hero.textContent).toContain('Control Panel')
    expect(hero.textContent).toContain('Self-hosted control panel')
    expect(hero.textContent).toContain(
      'Your infrastructure, one calm control panel.'
    )
    expect(hero.textContent).toContain('01')
    expect(hero.textContent).toContain('Single-binary core')
    expect(hero.textContent).toContain('02')
    expect(hero.textContent).toContain('Managed data & backups')
    expect(hero.textContent).toContain('03')
    expect(hero.textContent).toContain('Private cluster mesh')

    expect(formPanel.textContent).toContain('Sign in panel')
    expect(
      view.getByRole('button', { name: 'Switch language to 简体中文' })
    ).toBeDefined()
    expect(formPanel.querySelector('.max-w-\\[440px\\]')).not.toBeNull()
  })

  test('renders localized Chinese editorial showcase copy', () => {
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <AuthSplitLayout>
          <span>表单区域</span>
        </AuthSplitLayout>
      </I18nProvider>
    )

    const hero = view.getByTestId('auth-hero-panel')
    expect(hero.textContent).toContain('自托管控制面板')
    expect(hero.textContent).toContain('将所有服务器，收进同一个控制面板。')
    expect(hero.textContent).toContain('单二进制核心')
    expect(hero.textContent).toContain('托管数据与备份')
    expect(hero.textContent).toContain('多节点私密网格')
    expect(view.getByTestId('auth-form-panel').textContent).toContain(
      '表单区域'
    )
  })
})

describe('LoginForm variants', () => {
  test('default variant="card" preserves the bordered Card wrapper and title', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LoginForm onSubmit={() => {}} />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.container.textContent).toContain('Login')
    expect(view.container.textContent).toContain(
      'Enter your email and password to access your account'
    )
    expect(view.container.firstElementChild?.className).toContain('bg-card')
    expect(view.container.firstElementChild?.className).toContain('border')
    expect(view.container.firstElementChild?.className).toContain('max-w-sm')
    expect(view.getByPlaceholderText('you@example.com')).toBeDefined()
    expect(view.getByPlaceholderText('Enter your password')).toBeDefined()
    expect(view.getByRole('button', { name: 'Sign in' })).toBeDefined()
  })

  test('variant="plain" omits the Card wrapper and duplicate title', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <LoginForm variant="plain" onSubmit={() => {}} />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.container.firstElementChild?.className).not.toContain('bg-card')
    expect(view.container.firstElementChild?.className).not.toContain('border')
    expect(view.container.firstElementChild?.className).not.toContain(
      'max-w-sm'
    )
    expect(view.container.textContent).not.toContain(
      'Enter your email and password to access your account'
    )
    expect(view.getByPlaceholderText('you@example.com')).toBeDefined()
    expect(view.getByPlaceholderText('Enter your password')).toBeDefined()
    expect(view.getByRole('button', { name: 'Sign in' })).toBeDefined()
  })
})
