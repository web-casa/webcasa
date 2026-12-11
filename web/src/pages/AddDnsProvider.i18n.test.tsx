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
import { MemoryRouter, Route, Routes } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  conflictKey,
  describeRecordValue,
} from '@/components/domains/hostname-conflicts'
import {
  CLOUDFLARE_DNS_TOKEN_TEMPLATE_URL,
  CloudflareTokenGuide,
} from '@/components/domains/CloudflareTokenGuide'
import {
  renewalAttemptOutcomeLabel,
  renewalAttemptStageLabel,
} from '@/lib/renewal-attempts'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { AddDnsProvider } from './AddDnsProvider'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function LocaleControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        to-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        to-en
      </button>
    </div>
  )
}

function renderAddDnsProvider(initialEntry = '/dns-providers/new') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={client}>
        <BreadcrumbProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <LocaleControls />
            <Routes>
              <Route path="/dns-providers/new" element={<AddDnsProvider />} />
              <Route path="/dns-providers/:id" element={<div>detail</div>} />
            </Routes>
          </MemoryRouter>
        </BreadcrumbProvider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('AddDnsProvider i18n', () => {
  test('re-translates Zod validation errors live on en -> zh-CN -> en switch while preserving user input', async () => {
    const view = renderAddDnsProvider('/dns-providers/new?provider=powerdns')

    // Step 1 -> Step 2 (Basic info)
    fireEvent.click(view.getByRole('button', { name: /Next/ }))
    const nameInput = (await view.findByPlaceholderText(
      'My PowerDNS server'
    )) as HTMLInputElement
    const descInput = view.getByPlaceholderText(
      'Authoritative DNS for internal zones'
    ) as HTMLTextAreaElement

    fireEvent.change(descInput, { target: { value: 'Internal corp DNS' } })

    // Trigger Name required error on step 2
    fireEvent.click(view.getByRole('button', { name: /Next/ }))
    expect(await view.findByText('Name is required')).toBeTruthy()
    expect(descInput.value).toBe('Internal corp DNS')

    // Switch en -> zh-CN: validation message translates, description input preserved
    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(await view.findByText('请输入名称')).toBeTruthy()
    expect(descInput.value).toBe('Internal corp DNS')

    // Switch zh-CN -> en: validation message returns to English, description preserved
    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    expect(await view.findByText('Name is required')).toBeTruthy()
    expect(descInput.value).toBe('Internal corp DNS')

    // Fill name and advance to step 3 (Credentials)
    fireEvent.change(nameInput, { target: { value: 'Corp PowerDNS' } })
    fireEvent.click(view.getByRole('button', { name: /Next/ }))

    const apiUrlInput = (await view.findByPlaceholderText(
      'http://10.0.0.5:8081'
    )) as HTMLInputElement
    const serverIdInput = view.getByPlaceholderText(
      'localhost'
    ) as HTMLInputElement

    fireEvent.change(apiUrlInput, { target: { value: 'not-a-url' } })
    fireEvent.change(serverIdInput, { target: { value: 'pdns-01' } })

    fireEvent.click(view.getByRole('button', { name: 'Create provider' }))
    expect(await view.findByText('Use an http:// or https:// URL')).toBeTruthy()
    expect(await view.findByText('API key is required')).toBeTruthy()
    expect(apiUrlInput.value).toBe('not-a-url')
    expect(serverIdInput.value).toBe('pdns-01')

    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(
      await view.findByText('请使用 http:// 或 https:// 开头的 URL')
    ).toBeTruthy()
    expect(await view.findByText('请输入 API 密钥')).toBeTruthy()
    expect(apiUrlInput.value).toBe('not-a-url')
    expect(serverIdInput.value).toBe('pdns-01')

    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    expect(await view.findByText('Use an http:// or https:// URL')).toBeTruthy()
    expect(await view.findByText('API key is required')).toBeTruthy()
    expect(apiUrlInput.value).toBe('not-a-url')
    expect(serverIdInput.value).toBe('pdns-01')
  })

  test('recomputes provider descriptions and supports bilingual search across locale switches', async () => {
    const view = renderAddDnsProvider()
    expect(
      view.getByText('Self-hosted PowerDNS Authoritative Server')
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByText('自托管 PowerDNS 权威服务器')).toBeTruthy()

    const searchInput = view.getByPlaceholderText(
      '搜索服务商…'
    ) as HTMLInputElement
    fireEvent.change(searchInput, { target: { value: '自托管' } })
    expect(view.getByText('PowerDNS')).toBeTruthy()
    expect(view.queryByText('Cloudflare')).toBeNull()

    // Searching by stable provider ID also works in zh-CN
    fireEvent.change(searchInput, { target: { value: 'route53' } })
    expect(view.getByText('AWS Route 53')).toBeTruthy()
    expect(view.queryByText('PowerDNS')).toBeNull()
  })

  test('preserves server error detail verbatim while re-translating client fallback errors on locale switch', async () => {
    let returnOpaqueError = false
    const api = mockApi({
      'POST /dns-providers': () =>
        returnOpaqueError
          ? jsonResponse({}, 500)
          : jsonResponse({ detail: 'Invalid Cloudflare API token' }, 400),
    })

    try {
      const view = renderAddDnsProvider(
        '/dns-providers/new?provider=cloudflare'
      )
      fireEvent.click(view.getByRole('button', { name: /Next/ }))
      const nameInput = await view.findByPlaceholderText(
        'My Cloudflare Account'
      )
      fireEvent.change(nameInput, { target: { value: 'Prod CF' } })
      fireEvent.click(view.getByRole('button', { name: /Next/ }))

      const tokenInput = await view.findByPlaceholderText(
        'Enter your Cloudflare API token'
      )
      fireEvent.change(tokenInput, { target: { value: 'bad-token' } })
      fireEvent.click(view.getByRole('button', { name: 'Create provider' }))

      await waitFor(() =>
        expect(api.called('POST', '/dns-providers')).toBe(true)
      )
      expect(await view.findByText('Invalid Cloudflare API token')).toBeTruthy()

      await act(async () => {
        fireEvent.click(view.getByText('to-zh'))
      })
      // Server detail stays verbatim
      expect(view.getByText('Invalid Cloudflare API token')).toBeTruthy()

      // Now trigger an opaque error without detail -> client fallback key
      returnOpaqueError = true
      fireEvent.click(view.getByRole('button', { name: '创建服务商' }))
      expect(await view.findByText('无法完成请求，请重试。')).toBeTruthy()

      await act(async () => {
        fireEvent.click(view.getByText('to-en'))
      })
      expect(
        await view.findByText(
          'The request could not be completed. Please try again.'
        )
      ).toBeTruthy()
    } finally {
      api.restore()
    }
  })
})

describe('helper modules & protocol boundaries in zh-CN', () => {
  const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

  test('renewal-attempts defaults to English and maps stages & outcomes in zh-CN', () => {
    expect(renewalAttemptStageLabel('request_challenge')).toBe('Order creation')
    expect(renewalAttemptStageLabel('dns_automation')).toBe(
      'DNS provider records'
    )
    expect(renewalAttemptStageLabel('complete_challenge')).toBe(
      'Challenge completion'
    )
    expect(renewalAttemptOutcomeLabel('success')).toBe('Succeeded')
    expect(renewalAttemptOutcomeLabel('manual')).toBe('Manual action needed')
    expect(renewalAttemptOutcomeLabel('failed')).toBe('Failed')

    expect(renewalAttemptStageLabel('request_challenge', zhT)).toBe('创建订单')
    expect(renewalAttemptStageLabel('dns_automation', zhT)).toBe(
      'DNS 服务商记录'
    )
    expect(renewalAttemptStageLabel('complete_challenge', zhT)).toBe('完成验证')
    expect(renewalAttemptOutcomeLabel('success', zhT)).toBe('已成功')
    expect(renewalAttemptOutcomeLabel('manual', zhT)).toBe('需要手动处理')
    expect(renewalAttemptOutcomeLabel('failed', zhT)).toBe('已失败')
  })

  test('hostname-conflicts preserves conflictKey and translates record value mode in zh-CN', () => {
    expect(conflictKey({ record_type: 'A', name: 'PR-1.Example.com' })).toBe(
      'A pr-1.example.com'
    )
    expect(describeRecordValue('203.0.113.10', true)).toBe(
      '203.0.113.10 (proxied)'
    )
    expect(describeRecordValue('203.0.113.10', false)).toBe(
      '203.0.113.10 (DNS only)'
    )
    expect(describeRecordValue('203.0.113.10', true, zhT)).toBe(
      '203.0.113.10（已代理）'
    )
    expect(describeRecordValue('203.0.113.10', false, zhT)).toBe(
      '203.0.113.10（仅 DNS）'
    )
  })

  test('CloudflareTokenGuide keeps template URL and permission labels untranslated in zh-CN', () => {
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <CloudflareTokenGuide tunnel="optional" />
      </I18nProvider>
    )
    expect(view.container.textContent).toContain(
      '创建仅包含 Web.Casa 所需权限的令牌'
    )
    expect(view.container.textContent).toContain('Zone · Zone · Read')
    expect(view.container.textContent).toContain('Zone · DNS · Edit')
    expect(view.container.textContent).toContain(
      'Account · Cloudflare Tunnel · Edit'
    )
    const link = view.getByRole('link', { name: 'Cloudflare 令牌创建表单' })
    expect(link.getAttribute('href')).toBe(CLOUDFLARE_DNS_TOKEN_TEMPLATE_URL)
  })
})
