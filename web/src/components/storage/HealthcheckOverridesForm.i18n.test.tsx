// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { HealthcheckOverridesForm } from './HealthcheckOverridesForm'
import type { InheritedHealthcheck } from '@/lib/service-healthcheck'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const INHERITED_POSTGRES: InheritedHealthcheck[] = [
  {
    timings: {
      interval_secs: 10,
      start_interval_secs: 2,
      start_period_secs: 30,
      timeout_secs: 5,
      retries: 3,
    },
    readinessWaitSecs: 60,
  },
]

const EMPTY_OVERRIDES = {
  interval_secs: null,
  start_interval_secs: null,
  start_period_secs: null,
  timeout_secs: null,
  retries: null,
}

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

test('HealthcheckOverridesForm re-translates inherited superRefine timeout>=interval error across en -> zh-CN -> en without clearing inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  let savedCount = 0
  const view = render(
    <I18nProvider>
      <LanguageControls />
      <HealthcheckOverridesForm
        overrides={EMPTY_OVERRIDES}
        inherited={INHERITED_POSTGRES}
        inheritedFrom="each engine's built-in value"
        saving={false}
        onSave={() => {
          savedCount += 1
        }}
      />
    </I18nProvider>
  )

  const timeoutInput = view.getByLabelText('Timeout (s)') as HTMLInputElement
  const retriesInput = view.getByLabelText('Retries') as HTMLInputElement

  await act(async () => {
    fireEvent.change(timeoutInput, { target: { value: '15' } })
    fireEvent.change(retriesInput, { target: { value: '4' } })
  })

  await act(async () => {
    fireEvent.submit(timeoutInput.form!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Timeout (15s) must be shorter than the interval (10s)'
    )
  })
  expect(savedCount).toBe(0)

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('超时时间（秒）')
    expect(view.container.textContent).toContain(
      '超时时间（15 秒）必须小于检查间隔（10 秒）'
    )
  })
  expect(timeoutInput.value).toBe('15')
  expect(retriesInput.value).toBe('4')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('Timeout (s)')
    expect(view.container.textContent).toContain(
      'Timeout (15s) must be shorter than the interval (10s)'
    )
  })
  expect(timeoutInput.value).toBe('15')
  expect(retriesInput.value).toBe('4')
  expect(savedCount).toBe(0)
})

test('HealthcheckOverridesForm re-translates inherited readiness-wait cross-field error across en -> zh-CN -> en', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const tightWait: InheritedHealthcheck[] = [
    {
      timings: {
        interval_secs: 10,
        start_interval_secs: 2,
        start_period_secs: 0,
        timeout_secs: 5,
        retries: 3,
      },
      readinessWaitSecs: 20,
    },
  ]

  const view = render(
    <I18nProvider>
      <LanguageControls />
      <HealthcheckOverridesForm
        overrides={EMPTY_OVERRIDES}
        inherited={tightWait}
        inheritedFrom="the instance default"
        saving={false}
        onSave={() => {}}
      />
    </I18nProvider>
  )

  const intervalInput = view.getByLabelText('Interval (s)') as HTMLInputElement

  await act(async () => {
    fireEvent.change(intervalInput, { target: { value: '25' } })
  })

  await act(async () => {
    fireEvent.submit(intervalInput.form!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'The first check comes 25s in and may take 5s, so it would end after the 20s Web.Casa waits for a new container to become healthy; it has to start by 13s'
    )
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      '首次检查将在第 25 秒开始，且可能耗时 5 秒，这会超出 Web.Casa 等待新容器就绪的 20 秒时限；首次检查最晚必须在第 13 秒前启动'
    )
  })
  expect(intervalInput.value).toBe('25')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'The first check comes 25s in and may take 5s, so it would end after the 20s Web.Casa waits for a new container to become healthy; it has to start by 13s'
    )
  })
  expect(intervalInput.value).toBe('25')
})
