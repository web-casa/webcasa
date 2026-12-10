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
import type { ProviderResponse } from '@/api/client/types.gen'
import {
  credentialFieldErrors,
  fieldsForProvider,
} from '@/components/git-providers/CredentialsEditorDialog-shared'
import {
  deliveryError,
  requireDeliveryData,
} from '@/components/domains/delivery-errors'
import { authorizationRejectedMessage } from '@/components/git/reauthorization'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  authMethodDisplayName,
  providerDisplayName,
  repositorySortLabel,
} from '@/lib/git-connection'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import DeliveryProfiles from './DeliveryProfiles'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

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

function renderDeliveryProfiles() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={client}>
        <BreadcrumbProvider>
          <MemoryRouter initialEntries={['/delivery-profiles']}>
            <LocaleControls />
            <Routes>
              <Route path="/delivery-profiles" element={<DeliveryProfiles />} />
            </Routes>
          </MemoryRouter>
        </BreadcrumbProvider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('DeliveryProfiles i18n', () => {
  test('re-translates page copy and active Zod validation errors across en -> zh-CN -> en without clearing user input', async () => {
    const api = mockApi({
      'GET /delivery-profiles': () =>
        jsonResponse({ items: [], total: 0, page: 1, page_size: 20 }),
      'GET /delivery-capabilities': () =>
        jsonResponse([
          {
            provider_kind: 'direct',
            name: 'Direct',
            supported: true,
            configured: true,
            requirements: ['Points directly to your Temps origin.'],
          },
          {
            provider_kind: 'cloudflare',
            name: 'Cloudflare',
            supported: true,
            configured: false,
            setup_path: '/dns-providers',
            requirements: ['Requires a Cloudflare DNS provider.'],
          },
          {
            provider_kind: 'bunny',
            name: 'bunny.net CDN',
            supported: true,
            configured: false,
            requirements: ['Requires an active Pull Zone and API key.'],
          },
        ]),
    })

    const view = renderDeliveryProfiles()

    expect(await view.findByText('Delivery profiles')).toBeTruthy()
    expect(await view.findByText('No delivery profiles yet')).toBeTruthy()

    // Open the create profile dialog via the Bunny setup link so Bunny fields are shown.
    fireEvent.click(await view.findByText('Set up bunny.net CDN'))
    expect(await view.findByText('Create delivery profile')).toBeTruthy()

    const pullZoneInput = view.getByPlaceholderText('12345') as HTMLInputElement
    fireEvent.change(pullZoneInput, { target: { value: '0' } })
    expect(pullZoneInput.value).toBe('0')

    const submitButtons = view.getAllByRole('button', {
      name: 'Create profile',
    })
    const dialogSubmit = submitButtons.find(
      (btn) => (btn as HTMLButtonElement).type === 'submit'
    )
    expect(dialogSubmit).toBeTruthy()
    fireEvent.click(dialogSubmit!)

    expect(await view.findByText('Name this profile')).toBeTruthy()
    expect(
      await view.findByText('Enter a positive Bunny Pull Zone ID')
    ).toBeTruthy()
    expect(await view.findByText('Enter the Bunny API key')).toBeTruthy()
    expect(pullZoneInput.value).toBe('0')

    // Switch live to zh-CN: page copy and active client validation messages re-translate while preserving input.
    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    await waitFor(() => {
      expect(view.getByText('交付配置')).toBeTruthy()
      expect(view.getByText('创建交付配置')).toBeTruthy()
      expect(view.getByText('请输入配置名称')).toBeTruthy()
      expect(
        view.getByText('请输入正整数形式的 Bunny Pull Zone ID')
      ).toBeTruthy()
      expect(view.getByText('请输入 Bunny API 密钥')).toBeTruthy()
    })
    expect(pullZoneInput.value).toBe('0')

    // Switch live back to en: messages revert cleanly and input remains intact.
    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    await waitFor(() => {
      expect(view.getByText('Delivery profiles')).toBeTruthy()
      expect(view.getByText('Name this profile')).toBeTruthy()
      expect(view.getByText('Enter a positive Bunny Pull Zone ID')).toBeTruthy()
      expect(view.getByText('Enter the Bunny API key')).toBeTruthy()
    })
    expect(pullZoneInput.value).toBe('0')

    api.restore()
  })
})

describe('Git connection and credentials helper i18n', () => {
  const makeProvider = (
    provider_type: string,
    auth_method: string
  ): ProviderResponse =>
    ({
      id: 1,
      name: 'Test provider',
      provider_type,
      auth_method,
      is_active: true,
      is_default: false,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    }) as ProviderResponse

  test('git-connection helpers default to English and support zh-CN', () => {
    expect(providerDisplayName('generic')).toBe('Other Git Provider')
    expect(providerDisplayName('generic', zhT)).toBe('其他 Git 提供商')
    expect(providerDisplayName('github', zhT)).toBe('GitHub')

    expect(authMethodDisplayName('token')).toBe('Personal Access Token')
    expect(authMethodDisplayName('token', zhT)).toBe('个人访问令牌')
    expect(authMethodDisplayName('github_app', zhT)).toBe('GitHub App')

    expect(repositorySortLabel('pushed')).toBe('Recently pushed')
    expect(repositorySortLabel('pushed', zhT)).toBe('最近推送')
    expect(repositorySortLabel('name', zhT)).toBe('名称（A–Z）')
    expect(repositorySortLabel('created', zhT)).toBe('最新创建')
  })

  test('CredentialsEditorDialog-shared preserves technical scopes and localizes labels/errors', () => {
    const githubPatFieldsZh = fieldsForProvider(
      makeProvider('github', 'pat'),
      zhT
    )
    expect(githubPatFieldsZh[0]?.label).toBe('个人访问令牌')
    expect(githubPatFieldsZh[0]?.help).toContain('`repo`')

    const gitlabPatFieldsZh = fieldsForProvider(
      makeProvider('gitlab', 'token'),
      zhT
    )
    expect(gitlabPatFieldsZh[0]?.help).toContain('`api`')
    expect(gitlabPatFieldsZh[0]?.help).toContain('`read_repository`')
    expect(gitlabPatFieldsZh[0]?.help).toContain('`write_repository`')

    const sshFieldsEn = fieldsForProvider(makeProvider('generic', 'ssh'))
    expect(
      credentialFieldErrors(sshFieldsEn, {
        private_key: '-----BEGIN OPENSSH PRIVATE KEY-----',
      })
    ).toEqual({
      public_key:
        'Required: the private key is replaced together with the public key.',
    })

    const sshFieldsZh = fieldsForProvider(makeProvider('generic', 'ssh'), zhT)
    expect(
      credentialFieldErrors(
        sshFieldsZh,
        { private_key: '-----BEGIN OPENSSH PRIVATE KEY-----' },
        zhT
      )
    ).toEqual({
      public_key: '必填：替换私钥时必须同时提供公钥。',
    })
  })

  test('reauthorization helper supports zh-CN while keeping default English intact', () => {
    const gitlab = { auth_method: 'oauth', provider_type: 'gitlab' }
    expect(
      authorizationRejectedMessage(
        { is_expired: true, health_message: null },
        gitlab
      )
    ).toBe("GitLab no longer accepts this connection's authorization")
    expect(
      authorizationRejectedMessage(
        { is_expired: true, health_message: null },
        gitlab,
        zhT
      )
    ).toBe('GitLab 已不再接受此连接的授权')
  })

  test('requireDeliveryData tags client fallbacks so deliveryError re-translates across locales while preserving server details', () => {
    const enT: TranslateFn = (key, values) => translate('en', key, values)

    let emptyErr: unknown = null
    try {
      requireDeliveryData({ error: { status: 500 } }, enT)
    } catch (err) {
      emptyErr = err
    }
    expect(deliveryError(emptyErr, enT)).toBe(
      'The request could not be completed. Please try again.'
    )
    expect(deliveryError(emptyErr, zhT)).toBe('无法完成请求，请重试。')

    let noResultErr: unknown = null
    try {
      requireDeliveryData({ data: undefined }, enT)
    } catch (err) {
      noResultErr = err
    }
    expect(deliveryError(noResultErr, enT)).toBe(
      'The server returned no result. Please refresh and try again.'
    )
    expect(deliveryError(noResultErr, zhT)).toBe(
      '服务器未返回结果，请刷新后重试。'
    )

    let serverDetailErr: unknown = null
    try {
      requireDeliveryData(
        { error: { status: 409, detail: 'Pull zone already in use' } },
        enT
      )
    } catch (err) {
      serverDetailErr = err
    }
    expect(deliveryError(serverDetailErr, zhT)).toBe('Pull zone already in use')
  })
})
