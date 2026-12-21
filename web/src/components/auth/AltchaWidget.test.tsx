// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { client } from '@/api/client/client.gen'
import { AltchaWidget, type AltchaWidgetStatus } from '@/components/auth/AltchaWidget'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import {
  pureSha256Hex,
  type AltchaChallengeResponse,
} from '@/lib/altcha-solver'
import { installBrowserWindow } from '@/test/dom'

installBrowserWindow()

const activeSpies: Array<{ mockRestore: () => void }> = []

afterEach(() => {
  cleanup()
  for (const spy of activeSpies.splice(0)) {
    spy.mockRestore()
  }
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function makeChallenge(salt: string, answer: number): AltchaChallengeResponse {
  return {
    required: true,
    algorithm: 'SHA-256',
    challenge: pureSha256Hex(`${salt}${answer}`),
    maxnumber: Math.max(5, answer),
    salt,
    signature: `sig-${salt}`,
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

type ClientGetResult = {
  data?: AltchaChallengeResponse
  error?: unknown
}

function mockClientGet(
  impl: () => Promise<ClientGetResult>
) {
  const spy = spyOn(client, 'get').mockImplementation(
    impl as unknown as typeof client.get
  )
  activeSpies.push(spy)
  return spy
}

function LocaleToggleButton() {
  const { setPreference } = useI18n()
  return (
    <button type="button" onClick={() => setPreference('zh-CN')}>
      Switch to Chinese
    </button>
  )
}

describe('AltchaWidget', () => {
  test('aborted stale challenge resolving or rejecting after retry never overwrites newer verified payload', async () => {
    const first = deferred<ClientGetResult>()
    const second = makeChallenge('fresh-salt-', 2)
    let callCount = 0

    const spy = mockClientGet(async () => {
      callCount += 1
      if (callCount === 1) {
        return await first.promise
      }
      return { data: second, error: undefined }
    })

    const payloads: Array<string | null> = []
    const statuses: AltchaWidgetStatus[] = []

    const view = render(
      <I18nProvider initialPreference="en">
        <AltchaWidget
          onPayloadChange={(p) => payloads.push(p)}
          onStateChange={(s) => statuses.push(s.status)}
        />
      </I18nProvider>
    )

    expect(callCount).toBe(1)

    // Rerender with a new refreshKey to abort the first in-flight challenge and start a fresh run.
    view.rerender(
      <I18nProvider initialPreference="en">
        <AltchaWidget
          refreshKey={1}
          onPayloadChange={(p) => payloads.push(p)}
          onStateChange={(s) => statuses.push(s.status)}
        />
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
        'verified'
      )
    })

    const verifiedPayload = payloads[payloads.length - 1]
    expect(verifiedPayload).toBeTruthy()
    const payloadCountAfterVerify = payloads.length
    const statusCountAfterVerify = statuses.length

    // Late resolution of the aborted first challenge must be ignored completely.
    await act(async () => {
      first.resolve({ data: makeChallenge('stale-salt-', 1), error: undefined })
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
      'verified'
    )
    expect(payloads.length).toBe(payloadCountAfterVerify)
    expect(payloads[payloads.length - 1]).toBe(verifiedPayload)
    expect(statuses.length).toBe(statusCountAfterVerify)
    expect(statuses[statuses.length - 1]).toBe('verified')

    // Also confirm a late rejection on an aborted challenge cannot clobber the verified state.
    const third = deferred<ClientGetResult>()
    const fourth = makeChallenge('fresh-salt-2-', 3)
    spy.mockImplementation((async () => {
      callCount += 1
      if (callCount === 3) {
        return await third.promise
      }
      return { data: fourth, error: undefined }
    }) as unknown as typeof client.get)

    view.rerender(
      <I18nProvider initialPreference="en">
        <AltchaWidget
          refreshKey={2}
          onPayloadChange={(p) => payloads.push(p)}
          onStateChange={(s) => statuses.push(s.status)}
        />
      </I18nProvider>
    )
    view.rerender(
      <I18nProvider initialPreference="en">
        <AltchaWidget
          refreshKey={3}
          onPayloadChange={(p) => payloads.push(p)}
          onStateChange={(s) => statuses.push(s.status)}
        />
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
        'verified'
      )
    })

    const secondVerifiedPayload = payloads[payloads.length - 1]
    const payloadCountAfterSecondVerify = payloads.length

    await act(async () => {
      third.reject(new Error('late stale failure'))
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
      'verified'
    )
    expect(payloads.length).toBe(payloadCountAfterSecondVerify)
    expect(payloads[payloads.length - 1]).toBe(secondVerifiedPayload)
  })

  test('switching locale does not refetch challenge or clear an already-verified payload', async () => {
    const challenge = makeChallenge('locale-salt-', 1)
    let callCount = 0

    mockClientGet(async () => {
      callCount += 1
      return { data: challenge, error: undefined }
    })

    const payloads: Array<string | null> = []

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleToggleButton />
        <AltchaWidget onPayloadChange={(p) => payloads.push(p)} />
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
        'verified'
      )
    })

    expect(callCount).toBe(1)
    expect(view.container.textContent).toContain('Security check passed')
    const verifiedPayload = payloads[payloads.length - 1]
    expect(verifiedPayload).toBeTruthy()
    const payloadCountBeforeToggle = payloads.length

    fireEvent.click(view.getByRole('button', { name: 'Switch to Chinese' }))

    await waitFor(() => {
      expect(view.container.textContent).toContain('已通过安全验证')
    })

    expect(callCount).toBe(1)
    expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
      'verified'
    )
    expect(payloads.length).toBe(payloadCountBeforeToggle)
    expect(payloads[payloads.length - 1]).toBe(verifiedPayload)
  })

  test('switching locale updates error text without refetching challenge', async () => {
    let callCount = 0
    mockClientGet(async () => {
      callCount += 1
      return { data: undefined, error: new Error('network down') }
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleToggleButton />
        <AltchaWidget onPayloadChange={() => {}} />
      </I18nProvider>
    )

    await waitFor(() => {
      expect(view.getByTestId('altcha-widget').getAttribute('data-status')).toBe(
        'error'
      )
    })

    expect(callCount).toBe(1)
    expect(view.container.textContent).toContain(
      'Security verification failed. Click to retry.'
    )

    fireEvent.click(view.getByRole('button', { name: 'Switch to Chinese' }))

    await waitFor(() => {
      expect(view.container.textContent).toContain('安全验证加载失败，请点击重试')
    })
    expect(callCount).toBe(1)
  })
})
