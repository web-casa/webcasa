// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { ProviderForm } from './ProviderForm'
import { createProviderSchema, type ProviderFormData } from './schemas'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function TelegramProviderHarness() {
  const { t, locale, setPreference } = useI18n()
  const resolver = useMemo(() => zodResolver(createProviderSchema(t)), [t])
  const form = useForm<ProviderFormData>({
    resolver,
    defaultValues: {
      name: 'Ops Alerts',
      provider_type: 'telegram',
      config: {
        bot_token: 'bad-token',
        chat_id: 'not a chat',
      },
    },
  })

  useEffect(() => {
    if (Object.keys(form.formState.errors).length > 0) {
      void form.trigger()
    }
    // Re-validate only errored forms on locale switch.
  }, [locale, form])

  return (
    <div>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
      <ProviderForm form={form} onSubmit={async () => {}} />
    </div>
  )
}

test('ProviderForm re-translates Zod Telegram errors across en -> zh-CN -> en without clearing inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const view = render(
    <I18nProvider>
      <TelegramProviderHarness />
    </I18nProvider>
  )

  const submitButton = view.getByRole('button', { name: 'Add provider' })
  await act(async () => {
    fireEvent.click(submitButton)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Bot token must look like 123456789:AA… as issued by @BotFather.'
    )
    expect(view.container.textContent).toContain(
      'Use a numeric chat ID (e.g. -1001234567890) or a public @channelusername.'
    )
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      '机器人令牌格式必须类似 @BotFather 颁发的 123456789:AA…。'
    )
    expect(view.container.textContent).toContain(
      '请填写数字会话 ID（例如 -1001234567890）或公开的 @channelusername。'
    )
  })
  expect(view.getByDisplayValue('Ops Alerts')).toBeTruthy()
  expect(view.getByDisplayValue('bad-token')).toBeTruthy()
  expect(view.getByDisplayValue('not a chat')).toBeTruthy()

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Bot token must look like 123456789:AA… as issued by @BotFather.'
    )
  })
  expect(view.getByDisplayValue('Ops Alerts')).toBeTruthy()
})
