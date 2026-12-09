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
import { MemoryRouter } from 'react-router'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { ProjectIpAccessCard } from './ProjectIpAccessCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const IP_ACCESS_PATH = '/projects/12/ip-access'

function makePolicy(overrides: Record<string, unknown> = {}) {
  return {
    configured: false,
    mode: 'disabled',
    cidrs: [],
    max_cidrs: 256,
    revision: 1,
    updated_at: '2026-10-27T10:00:00Z',
    your_ip: '198.51.100.7',
    uptime_monitor_block: null,
    ...overrides,
  }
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

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <I18nProvider>
          <LanguageControls />
          <ProjectIpAccessCard projectId={12} projectSlug="demo-app" />
        </I18nProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

test('ProjectIpAccessCard re-translates superRefine row errors and probe draft errors across en -> zh-CN -> en without clearing inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const api = mockApi({
    [`GET ${IP_ACCESS_PATH}`]: () => jsonResponse(makePolicy()),
  })

  const view = renderCard()

  // Wait for card to finish loading
  const allowRadio = await view.findByRole('radio', {
    name: /Only allow listed addresses/,
  })
  await act(async () => {
    fireEvent.click(allowRadio)
  })

  // First test list-level superRefine error (empty allow list)
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save IP access list' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'An allow list needs at least one entry, otherwise nobody could reach the project'
    )
  })

  // Switch to zh-CN and verify list-level superRefine error re-translates immediately
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('IP 访问控制')
    expect(view.container.textContent).toContain(
      '仅允许模式至少需要一条规则，否则任何人都无法访问该项目'
    )
  })

  // Switch back to en to set up row-level superRefine + probe draft errors
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'An allow list needs at least one entry, otherwise nobody could reach the project'
    )
  })

  // Add a range with an invalid CIDR and a user note
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Add range' }))
  })
  const cidrInput = view.getByLabelText(
    'Address or range 1'
  ) as HTMLInputElement
  const noteInput = view.getByLabelText('Note for range 1') as HTMLInputElement
  const probeInput = view.getByLabelText('Try an address') as HTMLInputElement

  await act(async () => {
    fireEvent.change(cidrInput, { target: { value: '10.0.0.0/33' } })
    fireEvent.change(noteInput, { target: { value: 'Office VPN' } })
    fireEvent.change(probeInput, { target: { value: '203.0.113.5' } })
  })

  // Trigger both RHF superRefine validation and manual draft probe error
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save IP access list' }))
    fireEvent.click(view.getByRole('button', { name: 'Check' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'The prefix cannot exceed 32 for IPv4'
    )
    expect(view.container.textContent).toContain(
      'Fix the list before trying an address: The prefix cannot exceed 32 for IPv4'
    )
  })

  // Switch en -> zh-CN: both superRefine and probe draft error re-translate, inputs preserved
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('IPv4 的前缀长度不能超过 32')
    expect(view.container.textContent).toContain(
      '测试地址前请先修正列表：IPv4 的前缀长度不能超过 32'
    )
  })
  expect(cidrInput.value).toBe('10.0.0.0/33')
  expect(noteInput.value).toBe('Office VPN')
  expect(probeInput.value).toBe('203.0.113.5')

  // Switch zh-CN -> en: both errors return to English, inputs still preserved
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'The prefix cannot exceed 32 for IPv4'
    )
    expect(view.container.textContent).toContain(
      'Fix the list before trying an address: The prefix cannot exceed 32 for IPv4'
    )
  })
  expect(cidrInput.value).toBe('10.0.0.0/33')
  expect(noteInput.value).toBe('Office VPN')
  expect(probeInput.value).toBe('203.0.113.5')

  api.restore()
})

test('ProjectIpAccessCard preserves protocol mode and CIDR values when submitting in zh-CN after switching locales', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  let savedBody: unknown = null
  const api = mockApi({
    [`GET ${IP_ACCESS_PATH}`]: () => jsonResponse(makePolicy()),
    [`PUT ${IP_ACCESS_PATH}`]: async (request) => {
      savedBody = await request.json()
      return jsonResponse(
        makePolicy({
          configured: true,
          mode: 'allow',
          cidrs: [{ cidr: '203.0.113.0/24', description: 'HQ' }],
          revision: 2,
          updated_at: '2026-10-27T10:05:00Z',
        })
      )
    },
  })

  const view = renderCard()

  const allowRadio = await view.findByRole('radio', {
    name: /Only allow listed addresses/,
  })
  await act(async () => {
    fireEvent.click(allowRadio)
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Add range' }))
  })

  const cidrInput = view.getByLabelText(
    'Address or range 1'
  ) as HTMLInputElement
  const noteInput = view.getByLabelText('Note for range 1') as HTMLInputElement
  await act(async () => {
    fireEvent.change(cidrInput, { target: { value: '203.0.113.0/24' } })
    fireEvent.change(noteInput, { target: { value: 'HQ' } })
  })

  // Switch to zh-CN before submitting
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.getByRole('button', { name: '保存 IP 访问列表' })).toBeTruthy()
  })

  // Inputs are preserved across locale change
  expect(cidrInput.value).toBe('203.0.113.0/24')
  expect(noteInput.value).toBe('HQ')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: '保存 IP 访问列表' }))
  })

  await waitFor(() => expect(savedBody).not.toBeNull())
  expect(savedBody).toEqual({
    mode: 'allow',
    cidrs: [{ cidr: '203.0.113.0/24', description: 'HQ' }],
    acknowledge_lockout: false,
  })

  api.restore()
})
