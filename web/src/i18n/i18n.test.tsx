// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { installBrowserWindow } from '@/test/dom'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  en,
  formatMessage,
  loadLocalePreference,
  resolveLocale,
  saveLocalePreference,
  translate,
  translateDisplayLabel,
  useI18n,
  zhCN,
} from './index'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function extractPlaceholders(text: string): string[] {
  return Array.from(text.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1]).sort()
}

describe('i18n dictionaries', () => {
  test('en and zh-CN have identical keys and non-empty translations', () => {
    const enKeys = Object.keys(en).sort()
    const zhKeys = Object.keys(zhCN).sort()
    expect(zhKeys).toEqual(enKeys)

    for (const key of enKeys as Array<keyof typeof en>) {
      expect(en[key].trim().length).toBeGreaterThan(0)
      expect(zhCN[key].trim().length).toBeGreaterThan(0)
    }
  })

  test('every zh-CN translation preserves the exact {{var}} placeholders from en', () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(extractPlaceholders(zhCN[key])).toEqual(
        extractPlaceholders(en[key])
      )
    }
  })
})

describe('resolveLocale', () => {
  test('honors explicit locale overrides regardless of browser languages', () => {
    expect(resolveLocale('en', ['zh-CN'])).toBe('en')
    expect(resolveLocale('zh-CN', ['en-US'])).toBe('zh-CN')
  })

  test('auto detects Chinese language variants and defaults others to English', () => {
    expect(resolveLocale('auto', ['zh-CN', 'en-US'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh-Hans'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh-TW'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['en-US', 'en'])).toBe('en')
    expect(resolveLocale('auto', ['fr-FR'])).toBe('en')
    expect(resolveLocale('auto', [])).toBe('en')
  })
})

describe('locale persistence and interpolation', () => {
  test('persists explicit preferences and clears storage for auto', () => {
    expect(loadLocalePreference()).toBe('auto')
    saveLocalePreference('zh-CN')
    expect(loadLocalePreference()).toBe('zh-CN')
    saveLocalePreference('en')
    expect(loadLocalePreference()).toBe('en')
    saveLocalePreference('auto')
    expect(loadLocalePreference()).toBe('auto')
  })

  test('ignores corrupted localStorage values', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'ja-JP')
    expect(loadLocalePreference()).toBe('auto')
  })

  test('formats interpolation variables cleanly', () => {
    expect(
      formatMessage('Pending ({{count}}) on {{host}}', {
        count: 3,
        host: 'edge-01',
      })
    ).toBe('Pending (3) on edge-01')
    expect(translate('zh-CN', 'ssh.pendingApprovals', { count: 2 })).toBe(
      '待审批远端操作（2）'
    )
    expect(translateDisplayLabel('zh-CN', 'SSH Servers')).toBe('SSH 服务器')
    expect(translateDisplayLabel('en', 'SSH Servers')).toBe('SSH Servers')
  })
})

describe('I18nProvider', () => {
  function Probe() {
    const { locale, preference, setPreference, t } = useI18n()
    return (
      <div>
        <span data-testid="locale">{locale}</span>
        <span data-testid="pref">{preference}</span>
        <span data-testid="title">{t('ssh.title')}</span>
        <button type="button" onClick={() => setPreference('zh-CN')}>
          to-zh
        </button>
        <button type="button" onClick={() => setPreference('en')}>
          to-en
        </button>
      </div>
    )
  }

  test('switches language live, syncs <html lang>, and persists to localStorage', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <Probe />
      </I18nProvider>
    )
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(document.documentElement.lang).toBe('en')

    act(() => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByTestId('locale').textContent).toBe('zh-CN')
    expect(view.getByTestId('title').textContent).toBe('SSH 服务器')
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN')

    act(() => {
      fireEvent.click(view.getByText('to-en'))
    })
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })
})
