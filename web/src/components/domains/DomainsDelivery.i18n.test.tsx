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
import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type {
  DomainDeliveryBindingResponse,
  DomainDeliveryPreviewResponse,
} from '@/api/client'
import { PlatformAccessContext } from '@/contexts/PlatformAccessContext-shared'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  useI18n,
} from '@/i18n'
import type { ConnectorView, HostnameView } from '@/lib/tunnel-domains'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import {
  CloudflareAccessTokens,
  SavedAccessToken,
  type AccessProviderResponse,
} from './CloudflareAccessTokens'
import { DNSConfigurationHelper } from './DNSConfigurationHelper'
import {
  DeliveryProfileLimitNote,
  DeliveryProfileSelect,
} from './DeliveryProfileSelect'
import { DomainDeliveryBindings } from './DomainDeliveryBindings'
import { DomainDeliverySetup } from './DomainDeliverySetup'
import { ProjectDeliverySettings } from './ProjectDeliverySettings'
import {
  TunnelEnvironmentHosts,
  TunnelEnvironmentHostsView,
  WithdrawnEnvironmentHosts,
} from './TunnelEnvironmentHosts'
import {
  HostnameChoice,
  HostnameTunnelMenu,
  HostnameTunnelProblem,
  RetryHostnameDns,
  StateBadge,
  TunnelHostnames,
} from './TunnelHostnames'
import {
  NO_ZONE_TUNNEL,
  ZoneTunnelChoice,
  tunnelKindFor,
  tunnelNameFor,
} from './ZoneTunnelChoice'
import { useDeliveryProjectCapability } from './delivery-capability'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
  document.body.style.pointerEvents = ''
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

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

function renderWithProviders(
  children: ReactNode,
  {
    initialPreference = 'en',
    queryClient = createQueryClient(),
  }: {
    initialPreference?: 'en' | 'zh-CN'
    queryClient?: QueryClient
  } = {}
) {
  return {
    queryClient,
    ...render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <I18nProvider initialPreference={initialPreference}>
            <LocaleSwitcher />
            {children}
          </I18nProvider>
        </QueryClientProvider>
      </MemoryRouter>
    ),
  }
}

const SAMPLE_PROFILES = {
  items: [
    {
      id: 10,
      name: 'Origin Direct',
      provider_kind: 'direct' as const,
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z',
    },
    {
      id: 11,
      name: 'Cloudflare Edge',
      provider_kind: 'cloudflare' as const,
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z',
    },
    {
      id: 12,
      name: 'Bunny Global',
      provider_kind: 'bunny' as const,
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z',
    },
  ],
  total: 3,
  page: 1,
  page_size: 100,
}

const SAMPLE_ENVIRONMENTS = [
  { id: 1, name: 'Production', slug: 'production' },
  { id: 2, name: 'Staging', slug: 'staging' },
]

const SAMPLE_BINDING: DomainDeliveryBindingResponse = {
  id: 77,
  project_id: 42,
  environment_id: 1,
  custom_domain_id: 501,
  delivery_profile_id: 12,
  delivery_profile_name: 'Bunny Global',
  dns_provider_id: 5,
  hostname: 'shop.example.com',
  zone: 'example.com',
  origin_target: '203.0.113.10',
  provider_kind: 'bunny',
  profile_source: 'project',
  record_type: 'CNAME',
  proxied: false,
  status: 'dns_configured',
  bunny_hostname_owned: true,
  last_error: 'Origin refused handshake on port 443',
  applied_at: '2026-09-17T15:04:00Z',
  created_at: '2026-09-17T15:00:00Z',
  updated_at: '2026-09-17T15:04:00Z',
}

const SAMPLE_PREVIEW: DomainDeliveryPreviewResponse = {
  preview_id: 'prev_123',
  profile_id: 11,
  profile_source: 'binding',
  provider_kind: 'cloudflare',
  expires_at: '2026-09-17T16:30:00Z',
  origin_tls: 'existing_certificate',
  routing: {
    will_create_custom_domain: true,
    custom_domain_id: null,
  },
  record: {
    name: 'shop.example.com',
    record_type: 'A',
    value: '203.0.113.10',
    proxied: true,
    ownership_status: 'unmanaged',
    requires_adoption: true,
  },
  warnings: ['Existing TTL differs from provider default'],
}

describe('DNSConfigurationHelper i18n', () => {
  test('switches live en -> zh-CN -> en across direct, cloudflare, and local modes while preserving DNS record syntax', () => {
    mockApi({})
    const queryClient = createQueryClient()
    queryClient.setQueryData(['platform-settings'], {
      external_url: 'https://console.example.com',
      preview_domain: 'apps.example.com',
    })

    const view = renderWithProviders(
      <PlatformAccessContext.Provider
        value={{
          accessInfo: {
            access_mode: 'nat',
            public_ip: '203.0.113.10',
            can_create_domains: true,
          },
          isLoading: false,
          error: null,
          refetch: () => {},
          isLocal: false,
          isNat: true,
          isCloudflare: false,
          isDirect: false,
        }}
      >
        <DNSConfigurationHelper />
      </PlatformAccessContext.Provider>,
      { queryClient }
    )

    expect(view.container.textContent).toContain('DNS Target IP Address')
    expect(view.container.textContent).toContain('NAT Mode')
    expect(view.container.textContent).toContain('Port Forwarding Required:')
    expect(view.container.textContent).toContain(
      'A *.yourdomain.com 203.0.113.10'
    )

    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    expect(view.container.textContent).toContain('DNS 目标 IP 地址')
    expect(view.container.textContent).toContain('NAT 模式')
    expect(view.container.textContent).toContain('需要配置端口转发：')
    expect(view.container.textContent).toContain(
      'A *.yourdomain.com 203.0.113.10'
    )
    expect(view.container.textContent).not.toContain('DNS Target IP Address')

    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    expect(view.container.textContent).toContain('DNS Target IP Address')
    expect(view.container.textContent).toContain('NAT Mode')
  })

  test('switches live en -> zh-CN -> en in Cloudflare tunnel and local modes', () => {
    mockApi({})
    const queryClient = createQueryClient()
    queryClient.setQueryData(['platform-settings'], {})

    const view = renderWithProviders(
      <>
        <PlatformAccessContext.Provider
          value={{
            accessInfo: {
              access_mode: 'cloudflare_tunnel',
              public_ip: '203.0.113.10',
              can_create_domains: true,
            },
            isLoading: false,
            error: null,
            refetch: () => {},
            isLocal: false,
            isNat: false,
            isCloudflare: true,
            isDirect: false,
          }}
        >
          <DNSConfigurationHelper />
        </PlatformAccessContext.Provider>
        <PlatformAccessContext.Provider
          value={{
            accessInfo: {
              access_mode: 'local',
              public_ip: null,
              can_create_domains: false,
            },
            isLoading: false,
            error: null,
            refetch: () => {},
            isLocal: true,
            isNat: false,
            isCloudflare: false,
            isDirect: false,
          }}
        >
          <DNSConfigurationHelper />
        </PlatformAccessContext.Provider>
      </>,
      { queryClient }
    )

    expect(view.container.textContent).toContain(
      'Point domains served with a Web.Casa certificate at this server'
    )
    expect(view.container.textContent).toContain('Local Development Mode')

    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    expect(view.container.textContent).toContain(
      '将使用 Web.Casa 证书提供服务的域名指向此服务器'
    )
    expect(view.container.textContent).toContain('本地开发模式')
    expect(view.container.textContent).toContain('203.0.113.10')

    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    expect(view.container.textContent).toContain('Local Development Mode')
  })
})

describe('DomainDeliverySetup i18n', () => {
  test('re-translates Zod errors and preserves user drafts across en -> zh-CN -> en, and localizes preview date and apply fallback/server errors', async () => {
    let failApplyWithServerDetail = true
    mockApi({
      'GET /delivery-profiles': () => jsonResponse(SAMPLE_PROFILES),
      'GET /projects/42/environments': () => jsonResponse(SAMPLE_ENVIRONMENTS),
      'GET /dns-providers': () =>
        jsonResponse([{ id: 5, name: 'Cloudflare Main', is_active: true }]),
      'GET /dns-providers/5/domains': () =>
        jsonResponse([{ id: 100, domain: 'example.com' }]),
      'POST /projects/42/domain-delivery-bindings/preview': () =>
        jsonResponse(SAMPLE_PREVIEW),
      'POST /projects/42/domain-delivery-bindings/apply': () =>
        failApplyWithServerDetail
          ? jsonResponse(
              { detail: 'Zone record ownership changed since preview' },
              409
            )
          : jsonResponse({}, 500),
    })

    const view = renderWithProviders(
      <DomainDeliverySetup
        projectId={42}
        open
        onOpenChange={() => {}}
        initialHostname=""
        initialEnvironmentId={1}
      />
    )

    await waitFor(() => {
      expect(document.body.textContent).toContain('Configure domain delivery')
      expect(document.body.querySelector('input[name="origin"]')).toBeTruthy()
    })

    // Enter a draft origin value, leave hostname/provider/zone blank to trigger Zod errors.
    const originInput = document.body.querySelector(
      'input[name="origin"]'
    ) as HTMLInputElement
    fireEvent.change(originInput, { target: { value: '198.51.100.7' } })

    const previewBtn = Array.from(
      document.body.querySelectorAll('button')
    ).find((btn) => btn.textContent?.includes('Preview setup'))
    expect(previewBtn).toBeTruthy()
    await act(async () => {
      fireEvent.click(previewBtn!)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('Enter a hostname')
      expect(document.body.textContent).toContain('Choose a DNS provider')
      expect(document.body.textContent).toContain('Choose a managed zone')
    })

    // Switch en -> zh-CN: Zod messages re-translate without resetting draft origin.
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain('配置域名交付')
      expect(document.body.textContent).toContain('请输入主机名')
      expect(document.body.textContent).toContain('请选择 DNS 服务商')
      expect(document.body.textContent).toContain('请选择托管区域')
    })
    expect(
      (document.body.querySelector('input[name="origin"]') as HTMLInputElement)
        .value
    ).toBe('198.51.100.7')

    // Switch zh-CN -> en: Zod messages return to English and draft stays intact.
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain('Enter a hostname')
    })
    expect(
      (document.body.querySelector('input[name="origin"]') as HTMLInputElement)
        .value
    ).toBe('198.51.100.7')

    // Now test preview & apply step with initialBinding so all fields are populated.
    cleanup()
    const viewPreview = renderWithProviders(
      <DomainDeliverySetup
        projectId={42}
        open
        onOpenChange={() => {}}
        initialHostname="shop.example.com"
        initialEnvironmentId={1}
        initialBinding={SAMPLE_BINDING}
      />
    )

    await waitFor(() => {
      expect(document.body.textContent).toContain('Preview setup')
    })

    const submitPreview = Array.from(
      document.body.querySelectorAll('button')
    ).find((btn) => btn.textContent?.includes('Preview setup'))
    await act(async () => {
      fireEvent.click(submitPreview!)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('Review domain setup')
      expect(document.body.textContent).toContain(
        formatLocalizedDate('en', SAMPLE_PREVIEW.expires_at, 'dateTime')
      )
      expect(document.body.textContent).toContain('unmanaged')
    })

    // Switch to zh-CN on preview screen: date, ownership status, adoption label update; protocol A/IP preserved.
    await act(async () => {
      fireEvent.click(viewPreview.getByText('switch-zh'))
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain('确认域名配置')
      expect(document.body.textContent).toContain('未纳管')
      expect(document.body.textContent).toContain('此记录当前不由 Web.Casa 托管')
      expect(document.body.textContent).toContain(
        formatLocalizedDate('zh-CN', SAMPLE_PREVIEW.expires_at, 'dateTime')
      )
      expect(document.body.textContent).toContain('shop.example.com')
      expect(document.body.textContent).toContain('203.0.113.10')
    })

    // Check adoption checkbox and apply -> server detail error stays verbatim in zh-CN.
    const checkbox = document.body.querySelector(
      '[role="checkbox"]'
    ) as HTMLElement
    await act(async () => {
      fireEvent.click(checkbox)
    })
    const confirmBtn = Array.from(
      document.body.querySelectorAll('button')
    ).find((btn) => btn.textContent?.includes('确认并应用'))
    await act(async () => {
      fireEvent.click(confirmBtn!)
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain('配置未能完成')
      expect(document.body.textContent).toContain(
        'Zone record ownership changed since preview'
      )
    })

    // Trigger client fallback error (empty 500 body) -> localized fallback switches live.
    failApplyWithServerDetail = false
    await act(async () => {
      fireEvent.click(confirmBtn!)
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain('无法完成请求，请重试。')
    })
    await act(async () => {
      fireEvent.click(viewPreview.getByText('switch-en'))
    })
    await waitFor(() => {
      expect(document.body.textContent).toContain(
        'The request could not be completed. Please try again.'
      )
    })
  })
})

describe('ProjectDeliverySettings i18n', () => {
  test('switches live en -> zh-CN -> en while preserving dirty draft selection and keeping server-sync reset semantics', async () => {
    let defaultProfileId: number | null = 10
    mockApi({
      'GET /delivery-profiles': () => jsonResponse(SAMPLE_PROFILES),
      'GET /projects/42/environments': () => jsonResponse(SAMPLE_ENVIRONMENTS),
      'GET /projects/42/delivery-settings': () =>
        jsonResponse({
          default_profile_id: defaultProfileId,
          effective_default_profile:
            defaultProfileId === 10
              ? SAMPLE_PROFILES.items[0]
              : SAMPLE_PROFILES.items[1],
          environment_overrides: [{ environment_id: 2, profile_id: 11 }],
        }),
    })

    const view = renderWithProviders(<ProjectDeliverySettings projectId={42} />)

    await waitFor(() => {
      expect(view.container.textContent).toContain('Delivery defaults')
      expect(view.container.textContent).toContain('Origin Direct (Direct)')
      expect(view.container.textContent).toContain('1 configured.')
    })

    // User changes Project default draft to Cloudflare Edge (form becomes dirty).
    const projectCombobox = view.getByRole('combobox')
    fireEvent.click(projectCombobox)
    await waitFor(() => {
      expect(document.body.textContent).toContain(
        'Cloudflare Edge (Cloudflare)'
      )
    })
    const cfItem = Array.from(
      document.body.querySelectorAll('[cmdk-item]')
    ).find((el) => el.textContent?.includes('Cloudflare Edge'))
    expect(cfItem).toBeTruthy()
    fireEvent.click(cfItem!)

    await waitFor(() => {
      expect(projectCombobox.textContent).toContain(
        'Cloudflare Edge (Cloudflare)'
      )
      const saveBtn = view.getByRole('button', {
        name: 'Save defaults',
      }) as HTMLButtonElement
      expect(saveBtn.disabled).toBe(false)
    })

    // Switch en -> zh-CN: labels translate, draft stays Cloudflare Edge (NOT reset to Origin Direct!).
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    expect(view.container.textContent).toContain('交付默认配置')
    expect(view.container.textContent).toContain('已配置 1 项。')
    expect(projectCombobox.textContent).toContain(
      'Cloudflare Edge（Cloudflare）'
    )
    expect(
      (
        view.getByRole('button', {
          name: '保存默认配置',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false)

    // Switch zh-CN -> en: still dirty with Cloudflare Edge.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    expect(projectCombobox.textContent).toContain(
      'Cloudflare Edge (Cloudflare)'
    )
    expect(
      (
        view.getByRole('button', {
          name: 'Save defaults',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false)

    // Server data changes -> existing reset effect still syncs form to server state!
    defaultProfileId = 11
    await act(async () => {
      await view.queryClient.invalidateQueries({
        queryKey: ['delivery-settings', 42],
      })
    })
    await waitFor(() => {
      expect(
        (
          view.getByRole('button', {
            name: 'Save defaults',
          }) as HTMLButtonElement
        ).disabled
      ).toBe(true)
    })
  })
})

describe('DomainDeliveryBindings i18n', () => {
  test('switches live en -> zh-CN -> en for binding metadata, localized dateTime, server error preservation, and ConfirmDeleteDialog', async () => {
    mockApi({
      'GET /projects/42/domain-delivery-bindings': () =>
        jsonResponse({
          items: [SAMPLE_BINDING],
          total: 1,
          page: 1,
          page_size: 20,
        }),
    })

    const view = renderWithProviders(
      <DomainDeliveryBindings projectId={42} onConfigure={() => {}} />
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('Managed delivery')
      expect(view.container.textContent).toContain('Applied from project.')
      expect(view.container.textContent).toContain('dns configured')
      expect(view.container.textContent).toContain(
        formatLocalizedDate('en', SAMPLE_BINDING.updated_at, 'dateTime')
      )
      expect(view.container.textContent).toContain(
        'Origin refused handshake on port 443'
      )
    })

    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    expect(view.container.textContent).toContain('托管交付')
    expect(view.container.textContent).toContain('来源：项目默认。')
    expect(view.container.textContent).toContain('DNS 已配置')
    expect(view.container.textContent).toContain(
      formatLocalizedDate('zh-CN', SAMPLE_BINDING.updated_at, 'dateTime')
    )
    expect(view.container.textContent).toContain(
      'Origin refused handshake on port 443'
    )

    // Open ConfirmDeleteDialog in zh-CN and switch back to en while open.
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: '移除托管 DNS' }))
    })
    await waitFor(() => {
      const dialog = document.body.querySelector('[role="alertdialog"]')
      expect(dialog?.textContent).toContain('shop.example.com')
      expect(dialog?.textContent).toContain('Bunny Pull Zone')
      expect(dialog?.textContent).toContain('解绑')
    })

    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })
    await waitFor(() => {
      const dialog = document.body.querySelector('[role="alertdialog"]')
      expect(dialog?.textContent).toContain('Remove managed DNS')
      expect(dialog?.textContent).toContain('detached from the Pull Zone')
    })

    // Close the modal cleanly before unmount so Radix restores body pointer-events.
    const cancelBtn = Array.from(
      document.body.querySelectorAll('[role="alertdialog"] button')
    ).find((btn) => btn.textContent?.trim() === 'Cancel')
    if (cancelBtn) {
      await act(async () => {
        fireEvent.click(cancelBtn)
      })
      await waitFor(() => {
        expect(document.body.querySelector('[role="alertdialog"]')).toBeNull()
      })
    }
  })
})

describe('DeliveryProfileSelect & DeliveryProfileLimitNote i18n', () => {
  test('switches live en -> zh-CN -> en for Direct label, fallback profile ID, and truncation note', async () => {
    mockApi({})
    function Harness() {
      const [val, setVal] = useState('99')
      return (
        <>
          <DeliveryProfileSelect
            profiles={SAMPLE_PROFILES.items}
            value={val}
            onChange={setVal}
            inheritLabel="Inherit"
          />
          <DeliveryProfileLimitNote
            listing={{ items: SAMPLE_PROFILES.items, total: 120 }}
          />
        </>
      )
    }

    const view = renderWithProviders(<Harness />)
    expect(view.container.textContent).toContain('Profile #99')
    expect(view.container.textContent).toContain(
      'The picker lists the first 3 of 120 delivery profiles by name'
    )
    expect(view.container.textContent).toContain('View all profiles')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    expect(view.container.textContent).toContain('配置 #99')
    expect(view.container.textContent).toContain(
      '下拉选择器按名称仅列出前 3 个交付配置（共 120 个）'
    )
    expect(view.container.textContent).toContain('查看全部配置')

    fireEvent.click(view.getByRole('combobox'))
    await waitFor(() => {
      expect(document.body.textContent).toContain('Origin Direct（直连）')
      expect(document.body.textContent).toContain(
        'Cloudflare Edge（Cloudflare）'
      )
      expect(
        document.body.querySelector('input[placeholder="搜索交付配置…"]')
      ).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })
    await waitFor(() => {
      expect(view.container.textContent).toContain('Profile #99')
      expect(document.body.textContent).toContain('Origin Direct (Direct)')
      expect(
        document.body.querySelector(
          'input[placeholder="Search delivery profiles..."]'
        )
      ).toBeTruthy()
    })
  })
})

describe('CloudflareAccessTokens, TunnelHostnames, TunnelEnvironmentHosts, ZoneTunnelChoice & delivery-capability i18n', () => {
  test('SavedAccessToken switches live en -> zh-CN -> en with pluralization and blocked delete tooltip', () => {
    const provider: AccessProviderResponse = {
      id: 1,
      name: 'Corp Access',
      account_id: '0123456789abcdef0123456789abcdef',
      api_token: '***',
      team_domain: 'corp.cloudflareaccess.com',
      addresses: 2,
      key_count: 3,
      keys_fetched_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      created_at: '2026-09-01T00:00:00Z',
    }
    const unfetchedProvider: AccessProviderResponse = {
      ...provider,
      id: 2,
      name: 'Fresh Access',
      addresses: 0,
      key_count: 0,
      keys_fetched_at: null,
    }

    const view = renderWithProviders(
      <>
        <SavedAccessToken provider={provider} canManage onDelete={() => {}} />
        <SavedAccessToken
          provider={unfetchedProvider}
          canManage
          onDelete={() => {}}
        />
        <CloudflareAccessTokens canManage />
      </>
    )

    expect(view.container.textContent).toContain('Protects 2 addresses')
    expect(view.container.textContent).toContain('3 signing keys')
    expect(view.container.textContent).toContain('Protects no address yet')
    expect(view.container.textContent).toContain(
      'Signing keys not fetched yet: Web.Casa retries every hour.'
    )

    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    expect(view.container.textContent).toContain('保护 2 个地址')
    expect(view.container.textContent).toContain('3 个签名密钥')
    expect(view.container.textContent).toContain('更新于')
    expect(view.container.textContent).toContain('尚未保护任何地址')
    expect(view.container.textContent).toContain(
      '尚未拉取签名密钥：Web.Casa 每小时会自动重试。'
    )
    const buttonsZh = view.container.querySelectorAll('button[title]')
    expect(buttonsZh[0]?.getAttribute('title')).toContain('删除此令牌前')
    expect(buttonsZh[1]?.getAttribute('title')).toBe('移除令牌')

    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    expect(view.container.textContent).toContain('Protects 2 addresses')
    const buttonsEn = view.container.querySelectorAll('button[title]')
    expect(buttonsEn[1]?.getAttribute('title')).toBe('Remove token')
  })

  test('TunnelHostnames StateBadge, TunnelEnvironmentHosts, and ZoneTunnelChoice switch live en -> zh-CN -> en', () => {
    const connector = {
      id: 1,
      name: 'edge-tunnel',
    } as unknown as ConnectorView
    const views: HostnameView[] = [
      { hostname: 'a.example.com', state: 'published' } as HostnameView,
      { hostname: 'b.example.com', state: 'error' } as HostnameView,
      { hostname: 'c.example.com', state: 'pending' } as HostnameView,
      { hostname: 'd.example.com', state: 'unconfigured' } as HostnameView,
    ]

    const view = renderWithProviders(
      <>
        {views.map((item) => (
          <StateBadge key={item.hostname} view={item} />
        ))}
        <RetryHostnameDns hostname="a.example.com" />
        <HostnameChoice view={views[0]} />
        <TunnelHostnames connector={connector} />
        <HostnameTunnelMenu hostname="a.example.com" />
        <HostnameTunnelProblem hostname="a.example.com" />
        <TunnelEnvironmentHosts connector={connector} />
        <TunnelEnvironmentHostsView
          connector={connector}
          data={{ confirm_token: 'tok', enabled: true, hosts: [] }}
        />
        <WithdrawnEnvironmentHosts connector={connector} />
        <ZoneTunnelChoice
          providerType="cloudflare"
          value={NO_ZONE_TUNNEL}
          onChange={() => {}}
        />
      </>
    )

    expect(view.container.textContent).toContain('Published')
    expect(view.container.textContent).toContain('Failed')
    expect(view.container.textContent).toContain('Pending')
    expect(view.container.textContent).toContain('Not published')
    expect(tunnelKindFor('Cloudflare')).toBe('cloudflare_tunnel')
    expect(tunnelNameFor('Example.COM')).toBe('example-com')

    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    expect(view.container.textContent).toContain('已发布')
    expect(view.container.textContent).toContain('已失败')
    expect(view.container.textContent).toContain('等待中')
    expect(view.container.textContent).toContain('未发布')

    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    expect(view.container.textContent).toContain('Published')
    expect(view.container.textContent).toContain('Not published')
  })

  test('useDeliveryProjectCapability localizes its fallback load error', async () => {
    mockApi({
      'GET /projects/cloudflare-capability': () =>
        jsonResponse({ detail: 'boom' }, 500),
    })

    function Probe() {
      const capability = useDeliveryProjectCapability()
      return (
        <span data-testid="cap-err">
          {capability.error instanceof Error ? capability.error.message : ''}
        </span>
      )
    }

    const viewZh = renderWithProviders(<Probe />, {
      initialPreference: 'zh-CN',
    })
    await waitFor(() => {
      expect(viewZh.getByTestId('cap-err').textContent).toBe(
        '无法加载 Cloudflare 可用性'
      )
    })
  })
})
