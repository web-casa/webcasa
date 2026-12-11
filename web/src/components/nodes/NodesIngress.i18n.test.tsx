// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import type {
  NodeInfoResponse,
  PublicIngressSettings,
} from '@/api/client/types.gen'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  formatLease,
  formatLeaseDuration,
  formatLeasePresetLabel,
  formatLeaseSummary,
  getLocalizedLeaseChoices,
  getLocalizedLeasePresets,
  ingressLeaseSummary,
  LEASE_PRESETS,
} from '@/lib/ingress-lease'
import { allTunnelsOptions, type ConnectorView } from '@/lib/tunnel-domains'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import {
  availabilityLabel,
  CONTROL_PLANE_NODE_ID,
  formatAvailabilityLabel,
  formatOfflineWorkerReason,
  formatPickedNodeName,
  formatSchemeLabelError,
  formatSubdomainLabelError,
  formatUnavailableWorker,
  formatWorkerEligibility,
  offlineWorkerReason,
  pickedNodeName,
  runLocalizedTunnelSetup,
  runUndoSetup,
  schemeLabelError,
  START_AGENT_COMMAND,
  subdomainLabelError,
  type IngressSetupApi,
  type SetupPlan,
  type SetupStep,
} from './ingress-setup'
import { WorkerIngressBadge } from './WorkerIngressBadge'
import { collectClientErrorPaths, WorkerIngressCard } from './WorkerIngressCard'
import { WorkerIngressLease } from './WorkerIngressLease'
import { WorkerIngressSummary } from './WorkerIngressSummary'
import { formatReplicaState, replicaState } from './WorkerTunnels'

installBrowserWindow()

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)
const enT: TranslateFn = (key, values) => translate('en', key, values)
const WEEK = 7 * 24 * 60 * 60

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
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

function makeNode(overrides: Partial<NodeInfoResponse> = {}): NodeInfoResponse {
  return {
    id: 7,
    name: 'worker-eu-1',
    role: 'worker',
    status: 'active',
    address: '10.0.0.10',
    last_heartbeat: new Date().toISOString(),
    public_ingress_enabled: true,
    public_ingress_running: true,
    public_ingress_certificate_count: 2,
    public_ingress_route_count: 3,
    public_ingress_unsupported_route_count: 0,
    public_ingress_unsupported_reasons: [],
    public_ingress_last_error: null,
    public_ingress_effective_lease_secs: WEEK,
    ...overrides,
  } as NodeInfoResponse
}

function makeSettings(
  overrides: Partial<PublicIngressSettings> = {}
): PublicIngressSettings {
  return {
    enabled: true,
    mode: 'delegated',
    agent_reports: true,
    listen_address: null,
    public_address: '93.184.216.34',
    effective_public_address: '93.184.216.34',
    http_port: 80,
    https_port: 443,
    listening_http: '10.0.0.10:80',
    listening_https: '10.0.0.10:443',
    listener_error: null,
    private_listener: null,
    private_on_tailscale: false,
    lease_secs: null,
    default_lease_secs: WEEK,
    effective_lease_secs: WEEK,
    revision: 'rev-1',
    interfaces: [
      {
        name: 'eth0',
        address: '10.0.0.10',
        scope: 'private',
        default_route: true,
      },
      {
        name: 'eth1',
        address: '93.184.216.34',
        scope: 'public',
        default_route: false,
      },
    ],
    last_check: null,
    ...overrides,
  } as PublicIngressSettings
}

function makeConnector(overrides: Partial<ConnectorView> = {}): ConnectorView {
  return {
    id: 11,
    name: 'cf-eu',
    provider: 'cloudflare',
    domain: 'example.com',
    edge_port: 443,
    auto_publish: true,
    environment_hosts: true,
    created_at: '2026-09-01T00:00:00Z',
    status: 'ready',
    last_error: null,
    publications: [],
    nodes: [
      {
        node_id: 7,
        node_name: 'worker-eu-1',
        state: 'ready',
        ready_connections: 4,
        last_error: null,
      },
    ],
    ...overrides,
  }
}

function makeQueryClient(tunnels?: ConnectorView[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  if (tunnels !== undefined) {
    client.setQueryData(allTunnelsOptions().queryKey, tunnels)
  }
  return client
}

describe('ingress-lease.ts i18n and single-arg .map safety', () => {
  test('preserves protocol values/seconds while localizing labels and summaries in en and zh-CN', () => {
    const enPresets = getLocalizedLeasePresets(enT, 'en')
    const zhPresets = getLocalizedLeasePresets(zhT, 'zh-CN')

    expect(zhPresets.map((p) => [p.value, p.secs])).toEqual(
      LEASE_PRESETS.map((p) => [p.value, p.secs])
    )
    expect(enPresets.map((p) => p.label)).toEqual([
      '5 minutes',
      '1 day',
      '7 days (default)',
      '30 days',
    ])
    expect(zhPresets.map((p) => p.label)).toEqual([
      '5 分钟',
      '1 天',
      '7 天（默认）',
      '30 天',
    ])

    expect(formatLeasePresetLabel('default', zhT, 'zh-CN')).toBe('7 天（默认）')
    expect(formatLeasePresetLabel('300', zhT, 'zh-CN')).toBe('5 分钟')
    expect(formatLeaseDuration(1201, enT, 'en')).toBe('1,201 seconds')
    expect(formatLeaseDuration(1201, zhT, 'zh-CN')).toBe('1,201 秒')

    const customZh = getLocalizedLeaseChoices(36 * 3600, WEEK, zhT, 'zh-CN')
    expect(customZh).toHaveLength(5)
    expect(customZh[4]).toMatchObject({
      value: '129600',
      secs: 129_600,
      label: '36 小时',
      description: '通过 API 设置。选择预设即可替换。',
    })

    expect(
      formatLeaseSummary(
        { lease_secs: null, effective_lease_secs: WEEK },
        zhT,
        'zh-CN'
      )
    ).toBe('7 天（默认）')
    expect(
      formatLeaseSummary(
        { lease_secs: 300, effective_lease_secs: 300 },
        zhT,
        'zh-CN'
      )
    ).toBe('5 分钟')
  })

  test('keeps single-arg helpers safe under Array.prototype.map', () => {
    expect([300, 3600, 86_400, 301].map(formatLease)).toEqual([
      '5 minutes',
      '1 hour',
      '1 day',
      '301 seconds',
    ])
    expect(
      [
        { lease_secs: null, effective_lease_secs: WEEK },
        { lease_secs: 300, effective_lease_secs: 300 },
      ].map(ingressLeaseSummary)
    ).toEqual(['7 days (default)', '5 minutes'])
  })
})

describe('ingress-setup.ts & WorkerTunnels i18n and single-arg .map safety', () => {
  test('localizes replica states and keeps replicaState .map-safe', () => {
    const replicas = [
      { node_id: 1, node_name: 'a', state: 'ready' },
      { node_id: 2, node_name: 'b', state: 'starting' },
      { node_id: 3, node_name: 'c', state: 'pending' },
      { node_id: 4, node_name: 'd', state: 'refused' },
      { node_id: 5, node_name: 'e', state: 'degraded' },
      { node_id: 6, node_name: 'f', state: 'stopped' },
    ]
    expect(replicas.map(replicaState)).toEqual([
      { label: 'Connected', ok: true },
      { label: 'Starting', ok: false },
      { label: 'Waiting for the worker to pick it up', ok: false },
      { label: 'Refused by the worker', ok: false },
      { label: 'Degraded', ok: false },
      { label: 'Not running', ok: false },
    ])
    expect(replicas.map((r) => formatReplicaState(r, zhT))).toEqual([
      { label: '已连接', ok: true },
      { label: '正在启动', ok: false },
      { label: '等待工作节点接管', ok: false },
      { label: '被工作节点拒绝', ok: false },
      { label: '已降级', ok: false },
      { label: '未运行', ok: false },
    ])
  })

  test('keeps single-arg ingress-setup helpers safe under Array.prototype.map', () => {
    expect(['', 'bad!'].map(subdomainLabelError)).toEqual([
      'Enter the subdomain, for example lab.',
      'Use letters, digits, hyphens and dots only.',
    ])
    expect(
      [
        { kind: 'suffix' as const, label: '' },
        { kind: 'suffix' as const, label: 'a.b' },
        { kind: 'subdomain' as const, label: 'bad!' },
        { kind: 'zone' as const },
      ].map(schemeLabelError)
    ).toEqual([
      'Enter the label, for example lab.',
      'Use 1-20 letters, digits or single hyphens, with no dots.',
      'Use letters, digits, hyphens and dots only.',
      undefined,
    ])
    expect(
      [
        { id: CONTROL_PLANE_NODE_ID, name: 'cp' },
        { id: 2, name: 'worker-a' },
      ].map(pickedNodeName)
    ).toEqual(['Control plane', 'worker-a'])
    expect(['offline', 'drained'].map(offlineWorkerReason)).toEqual([
      'It is offline, so it cannot run a tunnel. Start its agent on that machine: with the systemd service run the command below, otherwise start `webcasa agent` under its supervisor again. It shows as active here within a minute.',
      'It is drained, so it cannot run a tunnel. Bring it back from its page under Worker nodes.',
    ])
    expect(
      [
        [{ id: CONTROL_PLANE_NODE_ID, name: 'cp' }],
        [{ id: 2, name: 'worker-a' }],
      ].map(availabilityLabel)
    ).toEqual(['Control plane ready', 'Workers worker-a online'])
  })

  test('localizes setup validation, eligibility, availability, undo, and run steps in zh-CN', async () => {
    expect(formatSubdomainLabelError('', zhT)).toBe('请输入子域名，例如 lab。')
    expect(formatSubdomainLabelError('bad!', zhT)).toBe(
      '请仅使用字母、数字、连字符和点号。'
    )
    expect(formatSchemeLabelError({ kind: 'suffix', label: '' }, zhT)).toBe(
      '请输入标签，例如 lab。'
    )
    expect(formatSchemeLabelError({ kind: 'suffix', label: 'a.b' }, zhT)).toBe(
      '请仅使用 1–20 个字母、数字或单个连字符，且不能包含点号。'
    )
    expect(
      formatPickedNodeName({ id: CONTROL_PLANE_NODE_ID, name: 'cp' }, zhT)
    ).toBe('控制平面')
    expect(formatOfflineWorkerReason('offline', zhT)).toContain(
      '`webcasa agent`'
    )
    expect(formatOfflineWorkerReason('drained', zhT)).toContain('drained')

    const nonWorker = formatWorkerEligibility(
      makeNode({ role: 'control-plane' }),
      'delegated',
      [],
      zhT
    )
    expect(nonWorker.reason).toBe('只有工作节点可以运行隧道。')
    const offWorker = formatWorkerEligibility(makeNode(), 'off', [], zhT)
    expect(offWorker.reason).toBe(
      '该节点不承接公网流量，且只能在该节点本地更改。'
    )
    const fixedWorker = formatWorkerEligibility(makeNode(), 'fixed', [], zhT)
    expect(fixedWorker.reason).toBe(
      '该节点自行管理入口，因此 Web.Casa 无法为其添加隧道。'
    )

    expect(
      formatAvailabilityLabel(
        [
          { id: CONTROL_PLANE_NODE_ID, name: 'cp' },
          { id: 7, name: 'worker-eu-1' },
        ],
        zhT
      )
    ).toBe('控制平面 已就绪，工作节点 worker-eu-1 在线')

    expect(
      formatUnavailableWorker(
        [{ id: 7, name: 'worker-eu-1' }],
        [makeNode({ status: 'offline' })],
        zhT
      )
    ).toContain(START_AGENT_COMMAND)

    const noopApi: IngressSetupApi = {
      addManagedDomain: async () =>
        ({ domain: 'example.com', auto_manage: true, verified: true }) as never,
      enableAutoManage: async () => {},
      verifyManagedDomain: async () =>
        ({ domain: 'example.com', auto_manage: true, verified: true }) as never,
      removeManagedDomain: async () => {},
      createConnector: async () => makeConnector(),
      listNodes: async () => [makeNode()],
      findConnectorByName: async () => undefined,
      getConnector: async () => makeConnector(),
      deleteConnector: async () => {},
      deleteDnsProvider: async () => {},
      sleep: async () => {},
    }

    const undo = await runUndoSetup(
      {
        connectorId: 11,
        autoManageEnabled: { providerId: 1, domain: 'example.com' },
        managedDomain: { providerId: 1, domain: 'example.com' },
        providerId: 1,
      },
      noopApi,
      zhT
    )
    expect(undo.map((u) => u.label)).toEqual([
      '已删除隧道及其 DNS 记录',
      '已将 example.com 的自动 DNS 恢复为关闭',
      '已从 Web.Casa 中移除 example.com',
      '已移除在此页面添加的 Cloudflare 账号',
    ])

    const snapshots: SetupStep[][] = []
    const plan: SetupPlan = {
      provider: { id: 1, name: 'cf-main', createdThisRun: true },
      zone: 'example.com',
      managed: undefined,
      tunnelDomain: 'example.com',
      tunnelName: 'cf-eu',
      nodes: [{ id: 7, name: 'worker-eu-1' }],
    }
    const outcome = await runLocalizedTunnelSetup(
      plan,
      noopApi,
      (steps) => snapshots.push(steps),
      { t: zhT, locale: 'zh-CN' }
    )
    expect(outcome.kind).toBe('done')
    const finalSteps = snapshots[snapshots.length - 1]
    expect(finalSteps.find((s) => s.key === 'account')?.label).toBe(
      'Cloudflare 账号 cf-main'
    )
    expect(finalSteps.find((s) => s.key === 'domain')?.detail).toBe(
      '已添加并验证。'
    )
    expect(finalSteps.find((s) => s.key === 'tunnel')?.detail).toBe(
      '已创建，其 DNS 记录由 Web.Casa 管理。'
    )
    expect(finalSteps.find((s) => s.key === 'node-7')?.detail).toBe(
      '已建立 4 条到 Cloudflare 的连接'
    )
  })
})

describe('WorkerIngressBadge i18n', () => {
  test('switches badge copy live between en and zh-CN for tunnel, direct, and none states', async () => {
    const connector = makeConnector()
    const client = makeQueryClient([connector])
    const tunnelNode = makeNode({ id: 7 })
    const directNotRunningNode = makeNode({
      id: 8,
      name: 'worker-direct',
      public_ingress_enabled: true,
      public_ingress_running: false,
    })
    const noIngressNode = makeNode({
      id: 9,
      name: 'worker-none',
      public_ingress_enabled: false,
      public_ingress_running: false,
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleControls />
            <WorkerIngressBadge node={tunnelNode} />
            <WorkerIngressBadge node={directNotRunningNode} />
            <WorkerIngressBadge node={noIngressNode} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(view.getByText('cloudflare tunnel')).toBeTruthy()
    expect(view.getByText('Open ports: not running')).toBeTruthy()
    expect(view.getByText('No ingress')).toBeTruthy()
    expect(
      view.getByLabelText('No ingress on worker-none: set it up')
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByText('cloudflare 隧道')).toBeTruthy()
    expect(view.getByText('开放端口：未运行')).toBeTruthy()
    expect(view.getByText('未配置入口')).toBeTruthy()
    expect(view.getByLabelText('worker-none 未配置入口：立即配置')).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    expect(view.getByText('cloudflare tunnel')).toBeTruthy()
    expect(view.getByText('No ingress')).toBeTruthy()
  })
})

describe('WorkerIngressSummary i18n', () => {
  test('localizes tunnel, open ports, running status check, and lease summary in en and zh-CN', async () => {
    const connector = makeConnector({
      nodes: [
        {
          node_id: 7,
          node_name: 'worker-eu-1',
          state: 'ready',
          ready_connections: 2,
          last_error: null,
        },
        {
          node_id: 8,
          node_name: 'worker-eu-2',
          state: 'ready',
          ready_connections: 2,
          last_error: null,
        },
      ],
    })
    const client = makeQueryClient([connector])
    const node = makeNode()
    const settings = makeSettings()

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleControls />
            <WorkerIngressSummary
              node={node}
              settings={settings}
              onChange={() => {}}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(view.getByText('Tunnel')).toBeTruthy()
    expect(view.getByText('Connected')).toBeTruthy()
    expect(view.getByText('Open ports')).toBeTruthy()
    expect(view.getByText('Listeners running')).toBeTruthy()
    expect(view.getByText(/Keeps serving for 7 days \(default\)/)).toBeTruthy()
    // Green status check icon should be rendered when listeners are running
    expect(view.container.querySelectorAll('.text-green-600').length).toBe(2)

    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByText('隧道')).toBeTruthy()
    expect(view.getByText('已连接')).toBeTruthy()
    expect(view.getByText('开放端口')).toBeTruthy()
    expect(view.getByText('监听器运行中')).toBeTruthy()
    expect(view.getByText(/继续提供服务 7 天（默认）/)).toBeTruthy()
    expect(view.getByText(/同时运行在另外 1 个工作节点上/)).toBeTruthy()
    // Green check icon must stay green in zh-CN too (no hardcoded English comparison)
    expect(view.container.querySelectorAll('.text-green-600').length).toBe(2)
    expect(view.container.querySelectorAll('.text-destructive').length).toBe(0)
  })
})

describe('WorkerIngressLease i18n', () => {
  test('renders localized presets, preserves unsaved choice on locale switch, sends exact seconds, and re-translates validation errors', async () => {
    const sentBodies: unknown[] = []
    mockApi({
      'PUT /internal/nodes/7/public-ingress/lease': async (request) => {
        const body = await request.json()
        sentBodies.push(body)
        return jsonResponse(
          makeSettings({
            lease_secs: 300,
            effective_lease_secs: 300,
          })
        )
      },
      'GET /internal/nodes/7': () => jsonResponse(makeNode()),
      'GET /internal/nodes': () => jsonResponse({ nodes: [makeNode()] }),
    })

    const toastSpy = spyOn(toast, 'success')
    const client = makeQueryClient([])
    const settings = makeSettings({
      lease_secs: 36 * 3600,
      effective_lease_secs: 36 * 3600,
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleControls />
            <WorkerIngressLease nodeId={7} settings={settings} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(view.getByText('If the control plane is unreachable')).toBeTruthy()
    expect(view.getByText('36 hours')).toBeTruthy()
    expect(view.getByText('7 days (default)')).toBeTruthy()

    // Select 5 minutes preset before switching language
    const fiveMinRadio = view.getByRole('radio', { name: /5 minutes/ })
    fireEvent.click(fiveMinRadio)
    expect(fiveMinRadio.getAttribute('aria-checked')).toBe('true')

    // Switch live to zh-CN: unsaved selection stays selected, copy translates
    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByText('控制平面不可达时')).toBeTruthy()
    expect(view.getByText('36 小时')).toBeTruthy()
    expect(view.getByText('7 天（默认）')).toBeTruthy()
    expect(
      view.getByRole('radio', { name: /5 分钟/ }).getAttribute('aria-checked')
    ).toBe('true')

    // Submit and verify protocol payload stays exact integer seconds (300)
    fireEvent.click(view.getByRole('button', { name: '保存' }))
    await waitFor(() => {
      expect(sentBodies).toEqual([{ lease_secs: 300 }])
    })
    expect(toastSpy).toHaveBeenCalledWith(
      '已保存。自下次同步起，工作节点在控制平面不可达时将继续服务 5 分钟。'
    )
    toastSpy.mockRestore()
  })

  test('re-translates Zod validation error live across en -> zh-CN -> en', async () => {
    const client = makeQueryClient([])
    // NaN produces an invalid lease choice string ('NaN') to exercise Zod validation
    const invalidSettings = makeSettings({
      lease_secs: Number.NaN,
      effective_lease_secs: WEEK,
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleControls />
            <WorkerIngressLease nodeId={7} settings={invalidSettings} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    const form = view.container.querySelector('form')!
    fireEvent.submit(form)
    expect(
      await view.findByText('Pick how long the worker keeps serving.')
    ).toBeTruthy()

    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    await waitFor(() => {
      expect(view.getByText('请选择工作节点继续提供服务的时长。')).toBeTruthy()
    })

    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    await waitFor(() => {
      expect(
        view.getByText('Pick how long the worker keeps serving.')
      ).toBeTruthy()
    })
  })
})

describe('WorkerIngressCard i18n, validation, draft & revision safety', () => {
  test('collectClientErrorPaths skips server and manual errors while collecting nested client errors', () => {
    const paths = collectClientErrorPaths({
      httpPort: { type: 'invalid_string', message: 'Enter a port number.' },
      httpsPort: { type: 'server', message: 'Port 443 already in use' },
      publicAddress: { type: 'manual', message: 'Custom manual error' },
      nested: {
        field: { type: 'custom', message: 'Invalid' },
      },
    })
    expect(paths).toEqual(['httpPort', 'nested.field'])
  })

  test('re-translates port & public-IP Zod errors across en -> zh-CN -> en without losing dirty draft', async () => {
    mockApi({
      'GET /internal/nodes/7/public-ingress/settings': () =>
        jsonResponse(makeSettings()),
    })

    const client = makeQueryClient([])
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LocaleControls />
            <WorkerIngressCard node={makeNode()} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Switch from summary to editor
    fireEvent.click(await view.findByRole('button', { name: 'Change' }))
    expect(await view.findByText('Directly, on open ports')).toBeTruthy()

    // Open local ports section
    fireEvent.click(view.getByText('Local ports'))

    const publicInput = view.getByLabelText(
      'Public address'
    ) as HTMLInputElement
    const httpInput = view.getByLabelText('HTTP port') as HTMLInputElement
    const httpsInput = view.getByLabelText('HTTPS port') as HTMLInputElement

    fireEvent.change(publicInput, { target: { value: '192.168.1.5' } })
    fireEvent.change(httpInput, { target: { value: '99999' } })
    fireEvent.change(httpsInput, { target: { value: '99999' } })

    expect(
      await view.findByText(
        'Visitors on the internet cannot reach this address. Use a public IP.'
      )
    ).toBeTruthy()
    expect(
      await view.findAllByText('Use a port from 1 to 65535.')
    ).toHaveLength(2)

    // Switch to zh-CN: errors re-translate and dirty inputs remain untouched
    await act(async () => {
      fireEvent.click(view.getByText('to-zh'))
    })
    await waitFor(() => {
      expect(
        view.getByText('互联网访客无法访问该地址，请使用公网 IP。')
      ).toBeTruthy()
      expect(view.getAllByText('请使用 1 到 65535 之间的端口。')).toHaveLength(
        2
      )
      expect(view.getByText('访客如何访问此工作节点')).toBeTruthy()
      expect(view.getByText('直接通过开放端口')).toBeTruthy()
    })
    expect(publicInput.value).toBe('192.168.1.5')
    expect(httpInput.value).toBe('99999')
    expect(httpsInput.value).toBe('99999')

    // Fix HTTP/HTTPS ports to the same valid port to verify cross-field error re-translation
    fireEvent.change(httpInput, { target: { value: '8080' } })
    fireEvent.change(httpsInput, { target: { value: '8080' } })
    expect(
      await view.findByText('HTTP 和 HTTPS 必须使用不同的端口。')
    ).toBeTruthy()

    // Switch back to en: cross-field error re-translates and values stay intact
    await act(async () => {
      fireEvent.click(view.getByText('to-en'))
    })
    await waitFor(() => {
      expect(
        view.getByText('HTTP and HTTPS need two different ports.')
      ).toBeTruthy()
    })
    expect(httpInput.value).toBe('8080')
    expect(httpsInput.value).toBe('8080')
    expect(publicInput.value).toBe('192.168.1.5')
  })

  test('preserves stale-revision conflict flow, dirty field merge, and localized toast', async () => {
    let serverSettings = makeSettings({
      revision: 'rev-1',
      public_address: '93.184.216.34',
      http_port: 80,
    })
    const putRevisions: Array<string | null | undefined> = []

    mockApi({
      'GET /internal/nodes/7/public-ingress/settings': () =>
        jsonResponse(serverSettings),
      'GET /internal/nodes/7': () => jsonResponse(makeNode()),
      'GET /internal/nodes': () => jsonResponse({ nodes: [makeNode()] }),
      'PUT /internal/nodes/7/public-ingress/settings': async (request) => {
        const body = (await request.json()) as {
          expected_revision?: string | null
          public_address?: string | null
          http_port: number
          https_port: number
          enabled: boolean
        }
        putRevisions.push(body.expected_revision)
        if (body.expected_revision === 'rev-1') {
          serverSettings = makeSettings({
            revision: 'rev-2',
            public_address: '93.184.216.34',
            http_port: 8080,
          })
          return jsonResponse(
            {
              title: 'Conflict',
              detail: 'Settings changed',
              current_revision: 'rev-2',
            },
            409
          )
        }
        serverSettings = makeSettings({
          revision: 'rev-3',
          public_address: body.public_address ?? null,
          http_port: body.http_port,
          https_port: body.https_port,
          enabled: body.enabled,
        })
        return jsonResponse(serverSettings)
      },
    })

    const errorSpy = spyOn(toast, 'error')
    const successSpy = spyOn(toast, 'success')
    const client = makeQueryClient([])

    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <WorkerIngressCard node={makeNode()} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    fireEvent.click(await view.findByRole('button', { name: '更改' }))
    const publicInput = (await view.findByLabelText(
      '公网地址'
    )) as HTMLInputElement
    fireEvent.click(view.getByText('本地端口'))
    const httpInput = view.getByLabelText('HTTP 端口') as HTMLInputElement
    expect(httpInput.value).toBe('80')

    const directSaveButton = () =>
      view.getAllByRole('button', { name: '保存' })[0]

    fireEvent.change(publicInput, { target: { value: '1.1.1.1' } })
    fireEvent.click(directSaveButton())

    await waitFor(() => {
      expect(putRevisions).toEqual(['rev-1'])
      expect(errorSpy).toHaveBeenCalledWith('公网入口已被其他人修改', {
        description:
          '此页面加载后已有其他人保存了这些设置，因此未保存你的修改。请加载最新值后重新应用你的更改。',
      })
    })
    // Operator's dirty edit stays intact while untouched fields merge from the server
    await waitFor(() => {
      expect(httpInput.value).toBe('8080')
    })
    expect(publicInput.value).toBe('1.1.1.1')

    // Re-saving adopts rev-2 and succeeds, then resets dirty state
    fireEvent.click(directSaveButton())
    await waitFor(() => {
      expect(putRevisions).toEqual(['rev-1', 'rev-2'])
      expect(successSpy).toHaveBeenCalledWith(
        '已保存。工作节点将在几秒内应用更改。'
      )
    })
    expect(directSaveButton().hasAttribute('disabled')).toBe(true)

    errorSpy.mockRestore()
    successSpy.mockRestore()
  })

  test('renders private-only mode using formatPrivateIngressSummary in zh-CN', async () => {
    mockApi({
      'GET /internal/nodes/7/public-ingress/settings': () =>
        jsonResponse(
          makeSettings({
            mode: 'private',
            private_listener: '100.101.102.103',
            private_on_tailscale: true,
          })
        ),
    })

    const client = makeQueryClient([])
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <WorkerIngressCard node={makeNode()} />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await view.findByText('仅限私网')).toBeTruthy()
    expect(view.getByText('已检测到 Tailscale')).toBeTruthy()
    expect(
      view.getByText(
        '仅限私网：监听于 100.101.102.103 (Tailscale) 的 443 端口；80 端口自动重定向至 HTTPS。'
      )
    ).toBeTruthy()
  })
})
