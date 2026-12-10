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
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { toast } from 'sonner'
import type {
  EnvironmentResponse,
  ProjectResponse,
  ReachabilityWarning,
} from '@/api/client'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  formatLocalizedNumber,
  translate,
  useI18n,
  type LocalePreference,
  type TranslateFn,
} from '@/i18n'
import type {
  EnvironmentReachability,
  PlanOption,
  ReachabilityPlan,
  RunState,
  RunView,
} from '@/lib/reachability'
import {
  getShieldWindows,
  shieldEventKindLabel,
  shieldVerdictBadgeLabel,
  shieldVerdictLabel,
  shieldWindowLabel,
} from '@/lib/shield'
import { EnvironmentReachabilityList } from '@/components/reachability/EnvironmentReachabilityList'
import { ReachabilityWarningBanner } from '@/components/reachability/ReachabilityWarningBanner'
import {
  deliveryStatus,
  formatAddressAccessLabel,
  publishDecision,
  runStateLabel,
} from '@/components/reachability/publish-domain'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { EnvironmentShieldView } from './EnvironmentShieldView'
import { ShieldEventsList } from './ShieldEventsList'
import { ShieldEventsPanel } from './ShieldEventsPanel'
import { ShieldLookupPanel } from './ShieldLookupPanel'
import {
  ShieldModeStatus,
  ShieldSources,
  ShieldVerdictStats,
  ShieldWindowSelect,
} from './ShieldSummary'
import { ShieldTokensPanel } from './ShieldTokensPanel'

installBrowserWindow()

const originalClipboard = navigator.clipboard

afterEach(() => {
  cleanup()
  toast.dismiss()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  window.localStorage.clear()
  document.documentElement.lang = 'en'
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: originalClipboard,
  })
})

const zhT: TranslateFn = (key, vars) => translate('zh-CN', key, vars)
const PATH = { project_id: 3, environment_id: 7 }
const SHIELD = '/projects/3/environments/7/shield'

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

function LocationProbe() {
  const location = useLocation()
  return <output aria-label="location">{location.search}</output>
}

function makeQueryClient() {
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
    locale = 'en',
    url = '/',
    client = makeQueryClient(),
  }: {
    locale?: LocalePreference
    url?: string
    client?: QueryClient
  } = {}
) {
  const view = render(
    <I18nProvider initialPreference={locale}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <LocaleSwitcher />
          {children}
          <LocationProbe />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
  const location = () =>
    view.getByRole('status', { name: 'location' }).textContent ?? ''
  return { view, client, location }
}

async function chooseSelectOption(
  view: ReturnType<typeof render>,
  selectName: string,
  optionName: string
) {
  const trigger = view.getByRole('combobox', { name: selectName })
  await act(async () => {
    fireEvent.pointerDown(trigger, {
      button: 0,
      ctrlKey: false,
      pointerType: 'mouse',
    })
  })
  const item = await view.findByRole('option', { name: optionName })
  await act(async () => {
    fireEvent.click(item)
  })
}

describe('shared shield & reachability i18n helpers', () => {
  test('shield helpers keep default English exports and localize with t', () => {
    expect(shieldWindowLabel('1h')).toBe('Last hour')
    expect(shieldWindowLabel('1h', zhT)).toBe('最近 1 小时')
    expect(shieldWindowLabel('custom', zhT)).toBe('custom')
    expect(getShieldWindows(zhT).map((w) => w.label)).toEqual([
      '最近 1 小时',
      '最近 24 小时',
      '最近 7 天',
    ])

    expect(shieldVerdictLabel('block')).toBe('Block')
    expect(shieldVerdictLabel('block', zhT)).toBe('拦截')
    expect(shieldVerdictLabel('challenge', zhT)).toBe('质询')
    expect(shieldVerdictLabel('log', zhT)).toBe('仅记录')
    expect(shieldVerdictLabel('allow', zhT)).toBe('放行')
    expect(shieldVerdictLabel('other', zhT)).toBe('other')

    expect(shieldVerdictBadgeLabel('allowed')).toBe('allowed')
    expect(shieldVerdictBadgeLabel('allowed', zhT)).toBe('已放行')
    expect(shieldVerdictBadgeLabel('pass', zhT)).toBe('放行')
    expect(shieldEventKindLabel('challenge_failed', zhT)).toBe('质询失败')
  })

  test('publishDecision and deliveryStatus default to English and localize with t while preserving server detail', () => {
    const emptyPlan: ReachabilityPlan = {
      audience: 'public',
      options: [],
    }
    expect(publishDecision(emptyPlan, 'app.example.com')).toEqual({
      kind: 'blocked',
      reason: 'No tunnel can publish app.example.com.',
    })
    expect(publishDecision(emptyPlan, 'app.example.com', zhT)).toEqual({
      kind: 'blocked',
      reason: '没有可用于发布 app.example.com 的隧道。',
    })

    // Server-supplied blocked reason stays verbatim.
    const serverBlocked: ReachabilityPlan = {
      audience: 'public',
      blocked: { reason: 'Tunnel quota exceeded' },
      options: [],
    }
    expect(publishDecision(serverBlocked, 'app.example.com', zhT)).toEqual({
      kind: 'blocked',
      reason: 'Tunnel quota exceeded',
    })

    const baseOption: PlanOption = {
      actions: 1,
      description: 'Use existing tunnel',
      fields: [],
      kind: 'existing_tunnel',
      recommended: true,
      required_permissions: [],
      steps: [{ kind: 'route_hostname', label: 'Route' }],
      title: 'Existing tunnel',
      warnings: [],
      way_in: 'tunnel:prod',
    }

    const missingFieldsPlan: ReachabilityPlan = {
      audience: 'public',
      plan_id: 'plan-1',
      options: [
        {
          ...baseOption,
          fields: [
            {
              key: 'token',
              label: 'API Token',
              required: true,
              kind: { type: 'secret' },
            },
            {
              key: 'zone',
              label: 'Zone ID',
              required: true,
              kind: { type: 'text' },
            },
          ],
        },
      ],
    }
    expect(publishDecision(missingFieldsPlan, 'app.example.com', zhT)).toEqual({
      kind: 'blocked',
      reason: '发布 app.example.com 还需要填写：API Token、Zone ID。',
    })

    const unsavedPlan: ReachabilityPlan = {
      audience: 'public',
      options: [baseOption],
    }
    expect(publishDecision(unsavedPlan, 'app.example.com', zhT)).toEqual({
      kind: 'blocked',
      reason: 'app.example.com 的计划尚未保存，请重试。',
    })

    const opensPlan: ReachabilityPlan = {
      audience: 'public',
      plan_id: 'plan-2',
      options: [
        {
          ...baseOption,
          steps: [{ kind: 'set_audience', label: 'Open' }],
        },
      ],
    }
    const opensResult = publishDecision(opensPlan, 'app.example.com', zhT)
    expect(opensResult.kind).toBe('confirm')
    if (opensResult.kind === 'confirm') {
      expect(opensResult.message).toBe(
        'app.example.com 当前并非公开地址，在此添加将使其对所有人开放访问。'
      )
    }

    expect(
      deliveryStatus(
        {
          steps: [
            { kind: 'issue_certificate', label: 'Cert', status: 'done' },
            { kind: 'set_dns_record', label: 'DNS', status: 'done' },
          ],
        },
        baseOption
      )
    ).toBe('Certificate issued · DNS published')
    expect(
      deliveryStatus(
        {
          steps: [
            {
              kind: 'issue_certificate',
              label: 'Cert',
              status: 'failed',
              detail: 'ACME timeout',
            },
            {
              kind: 'wait_for_publication',
              label: 'DNS',
              status: 'failed',
              detail: 'NXDOMAIN',
            },
          ],
        },
        baseOption,
        zhT
      )
    ).toBe('证书签发失败：ACME timeout · DNS 未发布：NXDOMAIN')
    expect(deliveryStatus({ steps: [] }, baseOption, zhT)).toBe(
      '由 Cloudflare 提供 HTTPS · 由隧道在 Cloudflare 中发布 DNS 记录'
    )
    expect(
      deliveryStatus(
        { steps: [] },
        {
          ...baseOption,
          fields: [
            {
              key: 'http_policy',
              label: 'HTTP',
              required: false,
              kind: {
                type: 'choice',
                choices: [{ label: 'Allow HTTP', value: 'allow_http' }],
              },
            },
          ],
        },
        zhT
      )
    ).toBe(
      '无 HTTPS：Cloudflare 免费证书未覆盖该主机名 · 由隧道在 Cloudflare 中发布 DNS 记录'
    )
  })

  test('runStateLabel and formatAddressAccessLabel localize every branch', () => {
    const states: RunState[] = [
      'running',
      'succeeded',
      'waiting',
      'failed',
      'interrupted',
      'recovering',
      'conflict',
      'undoing',
      'undo_paused',
      'undone',
    ]
    for (const state of states) {
      expect(runStateLabel(state, zhT)).not.toBe(runStateLabel(state))
    }
    expect(
      formatAddressAccessLabel(
        {
          audience: 'public',
          network: null,
          state: 'reachable',
          way_in: 'tunnel:prod',
        },
        zhT
      )
    ).toBe('所有人 · 隧道 prod')
    expect(
      formatAddressAccessLabel(
        {
          audience: 'private',
          network: 'Tailscale',
          state: 'reachable',
          way_in: 'direct:control-plane',
        },
        zhT
      )
    ).toBe('仅私有网络：Tailscale · 本服务器')
    expect(
      formatAddressAccessLabel(
        {
          audience: 'private',
          network: '10.0.0.0/8',
          state: 'unknown',
          way_in: null,
        },
        zhT
      )
    ).toBe('仅私有网络：10.0.0.0/8')
  })
})

describe('ShieldSummary live locale & number formatting', () => {
  const SUMMARY = {
    project_id: 3,
    environment_id: 7,
    mode: 'log',
    mode_source: 'environment',
    project_mode: 'log',
    window: '24h',
    start: '2026-10-29T10:00:00Z',
    end: '2026-10-30T10:00:00Z',
    storage: 'local',
    verdicts: { block: 1234, challenge: 56, log: 7890 },
    challenges: { issued: 56, solved: 42, failed: 14 },
    solve_times: { samples: 42, median_ms: 412, p90_ms: 1800 },
    sources: [{ source: 'synthetic-list', requests: 7890 }],
    would_have: { blocked: 1234, challenged: 1 },
  }

  test('updates headings, window options, solve times, and formatted counts live between en and zh-CN', async () => {
    mockApi({
      [`GET ${SHIELD}/summary`]: () => jsonResponse(SUMMARY),
    })

    const { view } = renderWithProviders(
      <>
        <ShieldWindowSelect value="24h" onChange={() => {}} />
        <ShieldModeStatus
          path={PATH}
          timeWindow="24h"
          onOpenSettings={() => {}}
        />
        <ShieldVerdictStats path={PATH} timeWindow="24h" />
        <ShieldSources path={PATH} timeWindow="24h" />
      </>
    )

    await view.findByRole('heading', { level: 2, name: /Mode: Log/ })
    expect(view.container.textContent).toContain('set on this environment')
    expect(view.container.textContent).toContain(
      `Selective mode would have blocked ${formatLocalizedNumber('en', 1234)} and challenged 1 request in the last 24 hours.`
    )
    expect(view.container.textContent).toContain(
      'Solved in 412 ms (median), 1.8 s (90th percentile).'
    )
    expect(view.container.textContent).toContain(
      formatLocalizedNumber('en', 7890)
    )
    expect(view.container.textContent).toContain('synthetic-list')

    fireEvent.click(view.getByText('switch-zh'))

    await waitFor(() => {
      expect(view.container.textContent).toContain('模式：仅记录')
      expect(view.container.textContent).toContain('此环境独立设置')
      expect(view.container.textContent).toContain(
        `若启用选择性拦截模式，将拦截 ${formatLocalizedNumber('zh-CN', 1234)} 个请求，并质询 1 个请求（最近 24 小时）。`
      )
      expect(view.container.textContent).toContain('判定统计')
      expect(view.container.textContent).toContain('质询统计')
      expect(view.container.textContent).toContain(
        '质询完成耗时：中位数 412 ms，第 90 百分位 1.8 s。'
      )
      expect(view.container.textContent).toContain('按来源统计请求')
      expect(view.container.textContent).toContain('更改模式')
      expect(view.container.textContent).toContain('synthetic-list')
    })
  })
})

describe('ShieldEventsPanel & ShieldEventsList operational timestamps and protocol-safe filters', () => {
  const TIMESTAMP = '2026-10-27T10:23:45Z'
  const EVENT = {
    timestamp: TIMESTAMP,
    kind: 'challenge_failed',
    verdict: 'challenge',
    mode: 'selective',
    ip: '2001:db8::1',
    host: 'app.example.com',
    path: '/wp-login.php',
    user_agent: 'curl/8.0',
    reasons: ['exploit probe'],
    signature: 'CVE-2026-0001',
    solve_ms: 650,
    difficulty: 4,
    request_id: 'req-1',
  }

  test('renders absolute second-precision timestamps in active locale and preserves raw client/request/reason values', async () => {
    mockApi({
      [`GET ${SHIELD}/events`]: () =>
        jsonResponse({ events: [EVENT], next_before: null }),
    })

    const { view } = renderWithProviders(
      <ShieldEventsPanel path={PATH} onShowAll={() => {}} />,
      { locale: 'en' }
    )

    const expectedEn = formatLocalizedDate('en', TIMESTAMP, 'dateTimeSeconds')
    const expectedZh = formatLocalizedDate(
      'zh-CN',
      TIMESTAMP,
      'dateTimeSeconds'
    )

    await view.findByText(expectedEn)
    expect(expectedEn).toContain(':45')
    expect(view.container.textContent).toContain('Challenge failed')
    expect(view.container.textContent).toContain('selective mode')
    expect(view.container.textContent).toContain('solved in 650 ms')
    expect(view.container.textContent).toContain('difficulty 4')

    fireEvent.click(view.getByText('switch-zh'))

    await waitFor(() => {
      expect(view.container.textContent).toContain(expectedZh)
      expect(expectedZh).toContain(':45')
      expect(view.container.textContent).toContain('最近事件')
      expect(view.container.textContent).toContain('全部事件')
      expect(view.container.textContent).toContain('质询失败')
      expect(view.container.textContent).toContain('模式：选择性拦截')
      expect(view.container.textContent).toContain('耗时 650 ms')
      expect(view.container.textContent).toContain('难度 4')
      // Protocol/technical identifiers remain intact.
      expect(
        view.getByRole('link', { name: '2001:db8::1' }).getAttribute('href')
      ).toBe('/ip/2001%3Adb8%3A%3A1')
      expect(view.container.textContent).toContain('app.example.com')
      expect(view.container.textContent).toContain('/wp-login.php')
      expect(view.container.textContent).toContain('curl/8.0')
      expect(view.container.textContent).toContain('exploit probe')
      expect(view.container.textContent).toContain('CVE-2026-0001')
    })
  })

  test('ShieldEventsList translates filter labels in zh-CN without mutating protocol values or URL params', async () => {
    const queries: Record<string, string>[] = []
    mockApi({
      [`GET ${SHIELD}/events`]: (request) => {
        queries.push(Object.fromEntries(new URL(request.url).searchParams))
        return jsonResponse({ events: [EVENT], next_before: null })
      },
    })

    const { view, location } = renderWithProviders(
      <ShieldEventsList path={PATH} onBack={() => {}} />,
      { locale: 'zh-CN', url: '/?view=shield&shield=events' }
    )

    await view.findByRole('heading', { level: 2, name: '全部事件' })

    await chooseSelectOption(view, '事件类型', '质询失败')
    await waitFor(() =>
      expect(queries[queries.length - 1]).toEqual({
        limit: '50',
        kind: 'challenge_failed',
      })
    )

    await chooseSelectOption(view, '判定动作', '质询')
    fireEvent.change(view.getByLabelText('客户端地址'), {
      target: { value: '2001:db8::1' },
    })

    await waitFor(() =>
      expect(queries[queries.length - 1]).toEqual({
        limit: '50',
        kind: 'challenge_failed',
        verdict: 'challenge',
        ip: '2001:db8::1',
      })
    )

    const params = new URLSearchParams(location())
    expect(params.get('kind')).toBe('challenge_failed')
    expect(params.get('verdict')).toBe('challenge')
    expect(params.get('ip')).toBe('2001:db8::1')

    // Switching back to English keeps URL params and active filters intact.
    fireEvent.click(view.getByText('switch-en'))
    await waitFor(() => {
      expect(
        view.getByRole('heading', { level: 2, name: 'All events' })
      ).toBeTruthy()
      const afterParams = new URLSearchParams(location())
      expect(afterParams.get('kind')).toBe('challenge_failed')
      expect(afterParams.get('verdict')).toBe('challenge')
      expect(afterParams.get('ip')).toBe('2001:db8::1')
    })
  })
})

describe('ShieldLookupPanel cross-field validation & draft preservation', () => {
  test('re-translates cross-field Zod error on locale switch and keeps draft input and results', async () => {
    mockApi({
      [`GET ${SHIELD}/lookup`]: () =>
        jsonResponse({
          ip: '203.0.113.7',
          ja4: 't13d1516h2_8daaf6152771_02713d6af862',
          allowed: false,
          action: 'block',
          mode: 'selective',
          enforced: true,
          reasons: ['asn-blocklist'],
          snapshot_revision: 42,
        }),
    })

    const { view } = renderWithProviders(<ShieldLookupPanel path={PATH} />, {
      locale: 'en',
    })

    // Trigger cross-field refine error when both fields are blank.
    fireEvent.click(view.getByRole('button', { name: 'Look up' }))
    await view.findByText('Enter an address, a JA4 fingerprint, or both.')

    // Switch locale -> error re-translates live without clearing form state.
    fireEvent.click(view.getByText('switch-zh'))
    await view.findByText('请输入 IP 地址、JA4 指纹，或同时输入两者。')

    // Type draft IP and switch locale back and forth -> draft is preserved.
    const ipInput = view.getByLabelText('IP 地址') as HTMLInputElement
    const ja4Input = view.getByLabelText('JA4 指纹（可选）') as HTMLInputElement
    fireEvent.change(ipInput, { target: { value: '203.0.113.7' } })
    fireEvent.change(ja4Input, {
      target: { value: 't13d1516h2_8daaf6152771_02713d6af862' },
    })

    fireEvent.click(view.getByText('switch-en'))
    await waitFor(() => {
      expect((view.getByLabelText('Address') as HTMLInputElement).value).toBe(
        '203.0.113.7'
      )
      expect(
        (view.getByLabelText('JA4 fingerprint (optional)') as HTMLInputElement)
          .value
      ).toBe('t13d1516h2_8daaf6152771_02713d6af862')
    })

    // Submit lookup, verify result localizes live on switch to zh-CN.
    fireEvent.click(view.getByRole('button', { name: 'Look up' }))
    await view.findByText('Snapshot revision 42.')
    expect(view.container.textContent).toContain(
      'This environment is in selective mode, so the verdict is acted on.'
    )

    fireEvent.click(view.getByText('switch-zh'))
    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '此环境当前为「选择性拦截」，因此该判定会被实际执行。'
      )
      expect(view.container.textContent).toContain('判定原因')
      expect(view.container.textContent).toContain('asn-blocklist')
      expect(view.container.textContent).toContain('快照版本 42。')
    })
  })
})

describe('ShieldTokensPanel one-time secret lifecycle & validation', () => {
  const SECRET = 'tst_99_one-time-secret-value'
  const TOKEN = {
    id: 99,
    name: 'Uptime monitor',
    scope: 'environment',
    environment_id: 7,
    created_by: 1,
    created_at: '2026-10-27T10:00:00Z',
    last_used_at: null,
  }

  test('preserves one-time plaintext token across locale switches, copy, and close without duplicate POST', async () => {
    let postCount = 0
    let created = false
    const copied: string[] = []
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          copied.push(text)
        },
      },
    })

    mockApi({
      [`GET ${SHIELD}/tokens`]: () => jsonResponse(created ? [TOKEN] : []),
      [`POST ${SHIELD}/tokens`]: () => {
        postCount += 1
        created = true
        return jsonResponse({ ...TOKEN, secret: SECRET }, 201)
      },
    })

    const { view } = renderWithProviders(
      <ShieldTokensPanel path={PATH} environmentName="production" />,
      { locale: 'en' }
    )

    await view.findByText('No bypass tokens yet')
    fireEvent.click(view.getByRole('button', { name: 'Create token' }))

    // First verify client validation error re-translates live without losing draft.
    const submitEn = () => {
      const buttons = view.getAllByRole('button', { name: 'Create token' })
      return buttons[buttons.length - 1]
    }
    fireEvent.click(submitEn())
    await view.findByText('Name the token after what will send it.')

    fireEvent.click(view.getByText('switch-zh'))
    await view.findByText('请按调用方用途为令牌命名。')

    // Fill name and submit in zh-CN.
    const nameInput = view.getByLabelText('名称') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'Uptime monitor' } })
    const submitZhButtons = view.getAllByRole('button', { name: '创建令牌' })
    fireEvent.click(submitZhButtons[submitZhButtons.length - 1])

    // One-time token plaintext is revealed.
    await view.findByText(SECRET)
    expect(postCount).toBe(1)
    expect(view.getByText('复制绕过令牌')).toBeTruthy()

    // Switch language back and forth while the one-time secret dialog is open.
    fireEvent.click(view.getByText('switch-en'))
    await view.findByText('Copy your bypass token')
    expect(view.getByText(SECRET)).toBeTruthy()
    expect(postCount).toBe(1)

    fireEvent.click(view.getByText('switch-zh'))
    await view.findByText('复制绕过令牌')
    expect(view.getByText(SECRET)).toBeTruthy()
    expect(postCount).toBe(1)

    // Copy token in zh-CN; plaintext remains visible until explicitly closed.
    fireEvent.click(view.getByRole('button', { name: '复制绕过令牌' }))
    await waitFor(() => expect(copied).toEqual([SECRET]))
    expect(view.getByText(SECRET)).toBeTruthy()

    // Close dialog -> plaintext is dropped and table shows localized row.
    fireEvent.click(view.getByRole('button', { name: '我已保存令牌' }))
    await waitFor(() => expect(view.queryByText(SECRET)).toBeNull())
    await view.findByText('Uptime monitor')
    expect(view.container.textContent).toContain('当前环境')
    expect(view.container.textContent).toContain('从未使用')
    expect(postCount).toBe(1)
  })
})

describe('EnvironmentShieldView localized overview', () => {
  test('renders all three Shield overview levels in zh-CN and switches to en', async () => {
    mockApi({
      [`GET ${SHIELD}/summary`]: () =>
        jsonResponse({
          project_id: 3,
          environment_id: 7,
          mode: 'selective',
          mode_source: 'project',
          project_mode: 'selective',
          window: '24h',
          start: '2026-10-29T10:00:00Z',
          end: '2026-10-30T10:00:00Z',
          storage: 'local',
          verdicts: { block: 0, challenge: 0, log: 0 },
          challenges: { issued: 0, solved: 0, failed: 0 },
          solve_times: { samples: 0, median_ms: null, p90_ms: null },
          sources: [],
          would_have: { blocked: 0, challenged: 0 },
        }),
      [`GET ${SHIELD}/events`]: () => jsonResponse({ events: [] }),
      [`GET ${SHIELD}/tokens`]: () => jsonResponse([]),
    })

    const { view } = renderWithProviders(
      <EnvironmentShieldView
        project={{ id: 3, slug: 'demo' } as ProjectResponse}
        environment={{ id: 7, name: 'staging' } as EnvironmentResponse}
        onOpenSettings={() => {}}
      />,
      { locale: 'zh-CN' }
    )

    await view.findByRole('heading', { level: 2, name: /模式：选择性拦截/ })
    expect(
      view.getByRole('heading', { level: 2, name: '防护活动' })
    ).toBeTruthy()
    expect(
      view.getByRole('heading', { level: 2, name: '诊断与工具' })
    ).toBeTruthy()
    expect(
      view.getByRole('heading', { level: 3, name: '防护条目' })
    ).toBeTruthy()
    expect(view.getByRole('link', { name: '服务条目' })).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    await waitFor(() => {
      expect(
        view.getByRole('heading', { level: 2, name: 'Activity' })
      ).toBeTruthy()
      expect(
        view.getByRole('heading', { level: 2, name: 'Tools' })
      ).toBeTruthy()
      expect(view.getByRole('link', { name: 'Service entries' })).toBeTruthy()
    })
  })
})

describe('EnvironmentReachabilityList & ReachabilityWarningBanner i18n', () => {
  test('EnvironmentReachabilityList localizes states, access labels, and setup run status live', async () => {
    mockApi({
      'GET /projects/3/environments': () =>
        jsonResponse([
          { id: 7, name: 'production' },
          { id: 8, name: 'preview' },
        ]),
    })

    const client = makeQueryClient()
    const prodReachability: EnvironmentReachability = {
      project_id: 3,
      environment_id: 7,
      environment_name: 'production',
      deployed: true,
      running_on: ['node-1'],
      state: 'not_reachable',
      summary: 'DNS points elsewhere',
      addresses: [
        {
          address: 'app.example.com',
          audience: 'public',
          source: 'custom_domain',
          state: 'not_reachable',
          way_in: 'tunnel:prod',
          reason: 'CNAME points to old-host.example.net',
          action: {
            kind: 'run_command',
            label: 'Update DNS',
            command: 'dig CNAME app.example.com',
          },
        },
        {
          address: 'internal.ts.net',
          audience: 'private',
          network: 'Tailscale',
          source: 'generated',
          state: 'reachable',
          way_in: 'direct:control-plane',
          reason: '',
        },
      ],
    }
    const prodRuns: RunView[] = [
      {
        id: 55,
        address: 'app.example.com',
        audience: 'public',
        created: [],
        created_at: '2026-10-27T10:00:00Z',
        updated_at: '2026-10-27T10:01:00Z',
        option: 'existing_tunnel',
        state: 'waiting',
        steps: [],
        journal: [],
        undo: [],
      },
    ]

    client.setQueryData(['environment-reachability', 3, 7], prodReachability)
    client.setQueryData(['reachability-runs', 3, 7], prodRuns)
    client.setQueryData(['environment-reachability', 3, 8], {
      project_id: 3,
      environment_id: 8,
      environment_name: 'preview',
      deployed: false,
      running_on: [],
      state: 'unknown',
      summary: '',
      addresses: [],
    } satisfies EnvironmentReachability)
    client.setQueryData(['reachability-runs', 3, 8], [])

    const { view } = renderWithProviders(
      <EnvironmentReachabilityList
        projectId={3}
        projectSlug="demo"
        domains={[]}
      />,
      { locale: 'zh-CN', client }
    )

    await view.findByText('app.example.com')
    expect(view.container.textContent).toContain('不可访问')
    expect(view.container.textContent).toContain('可访问')
    expect(view.container.textContent).toContain('所有人 · 隧道 prod')
    expect(view.container.textContent).toContain(
      '仅私有网络：Tailscale · 本服务器'
    )
    expect(view.container.textContent).toContain(
      'app.example.com 的配置进行中：正在等待地址响应'
    )
    expect(view.getByRole('link', { name: '查看详情' })).toBeTruthy()
    expect(view.container.textContent).toContain(
      '暂无可用地址。点击「配置可访问性」即可为其分配地址。'
    )
    // Server reason and CLI command stay verbatim.
    expect(view.container.textContent).toContain(
      'CNAME points to old-host.example.net'
    )
    expect(view.container.textContent).toContain('dig CNAME app.example.com')

    fireEvent.click(view.getByText('switch-en'))
    await waitFor(() => {
      expect(view.container.textContent).toContain('Not reachable')
      expect(view.container.textContent).toContain('Reachable')
      expect(view.container.textContent).toContain('Anyone · Tunnel prod')
      expect(view.container.textContent).toContain(
        'Setup in progress for app.example.com: Waiting for the address to answer'
      )
    })
  })

  test('ReachabilityWarningBanner localizes banner controls, details, and publish feedback live', async () => {
    const warning: ReachabilityWarning = {
      environment_id: 7,
      environment: 'production',
      reason: 'No public DNS record points to this node yet.',
      fixes: [
        {
          kind: 'tunnel_environment_hosts',
          hostname: 'prod.example.com',
          label: 'Use tunnel',
        },
      ],
    } as unknown as ReachabilityWarning

    const { view } = renderWithProviders(
      <ReachabilityWarningBanner
        warning={warning}
        projectSlug="demo"
        projectId={3}
      />,
      { locale: 'zh-CN' }
    )

    expect(view.container.textContent).toContain('开放 production 的访问入口：')
    expect(view.getByLabelText('子域名')).toBeTruthy()
    expect(view.getByRole('button', { name: '添加域名' })).toBeTruthy()
    expect(view.getByRole('button', { name: '暂不处理' })).toBeTruthy()
    expect(view.container.textContent).toContain('其他方式 · 为什么？')
    expect(view.container.textContent).toContain(
      'No public DNS record points to this node yet.'
    )

    // Clicking Add domain shows localized auto-setup disabled notice.
    fireEvent.click(view.getByRole('button', { name: '添加域名' }))
    await view.findByText(
      '当前版本未启用自动可达性配置，请在「域名设置」中配置 prod.example.com。'
    )
    expect(view.getByRole('button', { name: '重试' })).toBeTruthy()
    expect(
      view.getByRole('link', { name: '查看其他可访问配置方式' })
    ).toBeTruthy()

    // Retry and switch to English.
    fireEvent.click(view.getByRole('button', { name: '重试' }))
    fireEvent.click(view.getByText('switch-en'))
    await waitFor(() => {
      expect(view.container.textContent).toContain('Make production reachable:')
      expect(view.getByRole('button', { name: 'Add domain' })).toBeTruthy()
      expect(view.getByRole('button', { name: 'Not now' })).toBeTruthy()
    })
  })
})
