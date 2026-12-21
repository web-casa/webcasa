// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import {
  BreadcrumbProvider,
  useBreadcrumbs,
} from '@/contexts/BreadcrumbContext'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { GetStarted } from './GetStarted'

let mountedRoot: Root | null = null
let mountedContainer: HTMLDivElement | null = null

afterEach(async () => {
  if (mountedRoot) {
    await act(async () => {
      mountedRoot?.unmount()
    })
    mountedRoot = null
  }
  mountedContainer?.remove()
  mountedContainer = null
  window.localStorage.clear()
})

function BreadcrumbProbe() {
  const { breadcrumbs } = useBreadcrumbs()
  return (
    <div data-testid="breadcrumbs">
      {breadcrumbs.map((b) => b.label).join(' / ')}
    </div>
  )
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

test('GetStarted switches heading, title, breadcrumbs, and choices live across en -> zh-CN -> en', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  mountedContainer = document.createElement('div')
  document.body.appendChild(mountedContainer)
  mountedRoot = createRoot(mountedContainer)

  await act(async () => {
    mountedRoot!.render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <MemoryRouter initialEntries={['/get-started']}>
            <BreadcrumbProvider>
              <LanguageControls />
              <BreadcrumbProbe />
              <GetStarted />
            </BreadcrumbProvider>
          </MemoryRouter>
        </I18nProvider>
      </QueryClientProvider>
    )
  })

  expect(mountedContainer.querySelector('h1')?.textContent).toBe(
    'What would you like to try first?'
  )
  expect(
    mountedContainer.querySelector('[data-testid="breadcrumbs"]')?.textContent
  ).toBe('Get started')
  expect(document.title).toContain('Get started')
  expect(mountedContainer.textContent).toContain('Deploy your first app')
  expect(mountedContainer.textContent).toContain('Add an agentless SSH server')

  const zhBtn = Array.from(mountedContainer.querySelectorAll('button')).find(
    (b) => b.textContent === 'switch-zh'
  )!
  await act(async () => {
    zhBtn.click()
  })

  expect(mountedContainer.querySelector('h1')?.textContent).toBe(
    '你想先体验什么功能？'
  )
  expect(
    mountedContainer.querySelector('[data-testid="breadcrumbs"]')?.textContent
  ).toBe('快速开始')
  expect(document.title).toContain('快速开始')
  expect(mountedContainer.textContent).toContain('部署首个应用')
  expect(mountedContainer.textContent).toContain('接入无 Agent SSH 服务器')

  const enBtn = Array.from(mountedContainer.querySelectorAll('button')).find(
    (b) => b.textContent === 'switch-en'
  )!
  await act(async () => {
    enBtn.click()
  })

  expect(mountedContainer.querySelector('h1')?.textContent).toBe(
    'What would you like to try first?'
  )
  expect(
    mountedContainer.querySelector('[data-testid="breadcrumbs"]')?.textContent
  ).toBe('Get started')
  expect(document.title).toContain('Get started')
  expect(mountedContainer.textContent).toContain('Deploy your first app')
  expect(mountedContainer.textContent).toContain('Add an agentless SSH server')

  client.clear()
})
