// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import type { ReactNode } from 'react'
import type {
  NodeInfoResponse,
  NodePlacementReference,
  WireguardMeshStatusResponse,
} from '@/api/client/types.gen'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type LocalePreference,
  type TranslateFn,
} from '@/i18n'
import type { ClusterNetworkStatus } from '@/lib/cluster-network'
import {
  describeUpdatedPlacements,
  formatUpdatedPlacements,
} from '@/lib/node-placements'
import {
  formatLag,
  formatNodeStateLag,
  formatNodeStateStreamSummary,
  nodeStateStreamSummary,
  type NodeStateStatus,
} from '@/lib/node-workload'
import {
  formatNodeRemovalBlocker,
  nodeRemovalBlocker,
  type NodeRemoval,
} from '@/lib/worker-nodes'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { MeshHubCard } from './MeshHubCard'
import { MeshTurnOffCard } from './MeshTurnOffCard'
import { ClusterNetworkIdSection, NetworkIdAction } from './NetworkIdAction'
import { NodeAddressRanges } from './NodeAddressRanges'
import { NodeLabelsCard } from './NodeLabelsCard'
import { NodeNetworkStatusCard } from './NodeNetworkStatusCard'
import { NodeOverviewAlerts } from './NodeOverviewAlerts'
import { NodeRoleBadge } from './NodeRoleBadge'
import { NodeRowActions } from './NodeRowActions'
import { NodeStateStreamStatus } from './NodeStateStreamStatus'
import {
  MeshCaRotationRequired,
  RotateClusterCaDialog,
} from './RotateClusterCaDialog'
import { removeNodeConsequences, useNodeRemoval } from './useNodeRemoval'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

function LocaleToggle() {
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

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

function renderWithProviders(
  ui: ReactNode,
  initialPreference: LocalePreference = 'zh-CN'
) {
  const client = makeQueryClient()
  return render(
    <I18nProvider initialPreference={initialPreference}>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <LocaleToggle />
          {ui}
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}

function makeMesh(
  overrides: Partial<WireguardMeshStatusResponse> = {}
): WireguardMeshStatusResponse {
  return {
    state: 'ready',
    pool_cidr: '10.201.0.0/16',
    listen_port: 51820,
    can_disable: true,
    disable_blocker: null,
    join_url: 'https://panel.example.com',
    control_plane: {
      mesh_address: '10.201.0.1',
      endpoint: '203.0.113.10:51820',
      endpoint_is_private: false,
      public_key: 'cp-pubkey',
      checks: [],
    },
    hub: null,
    links: [],
    nodes: [
      {
        node_id: 2,
        name: 'worker-eu-1',
        mesh_address: '10.201.0.2',
        endpoint: '198.51.100.2:51820',
        connection: 'connected',
        registered_on_private_network: true,
        checks: [],
      },
    ],
    ...overrides,
  } as WireguardMeshStatusResponse
}

function makeNode(overrides: Partial<NodeInfoResponse> = {}): NodeInfoResponse {
  return {
    id: 7,
    name: 'worker-alpha',
    role: 'worker',
    status: 'active',
    address: 'https://10.0.1.5:8443',
    private_address: '10.0.1.5',
    public_endpoint: null,
    compute_cidr: '10.202.1.0/24',
    overlay_status: 'ready',
    overlay_last_error: null,
    public_ingress_enabled: false,
    public_ingress_running: null,
    public_ingress_last_error: null,
    last_heartbeat: new Date().toISOString(),
    labels: {},
    serving_containers: 0,
    live_sandboxes: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  } as NodeInfoResponse
}

function makeClusterNetworkStatus(
  overrides: Partial<ClusterNetworkStatus> = {}
): ClusterNetworkStatus {
  return {
    can_change: true,
    can_change_network_id: true,
    change_blocked_by: [],
    compute_pool_cidr: '10.202.0.0/16',
    control_plane: { overlay_ready: true },
    default_compute_pool_cidr: '10.202.0.0/16',
    mesh_enabled: false,
    mesh_pool_cidr: '10.201.0.0/16',
    network_id_change_blocked_by: [],
    nodes: [],
    overlay_network_name: 'temps0',
    pool_confirmed: true,
    subnet_prefix_len: 24,
    vxlan_network_id: 42,
    vxlan_port: 4789,
    ...overrides,
  }
}

describe('lib helpers: single-arg .map safety & zh-CN wrappers', () => {
  test('node-workload: single-arg .map safety and zh-CN localized formatting', () => {
    const statuses: NodeStateStatus[] = [
      {
        configured: true,
        reason: null,
        watermark_lag_ms: 40,
        reads: 10,
        full_snapshots: 2,
        markers_swept: 0,
      },
      {
        configured: true,
        reason: null,
        watermark_lag_ms: 12_000,
        reads: 0,
        full_snapshots: 0,
        markers_swept: 0,
      },
    ]

    const enSummaries = statuses.map(nodeStateStreamSummary)
    expect(enSummaries[0].label).toBe('Streaming')
    expect(enSummaries[1].label).toBe('Lagging 12 s')

    const enLags = [12, 1500, 180_000].map(formatLag)
    expect(enLags).toEqual(['12 ms', '1.5 s', '3 min'])

    expect(formatNodeStateLag(12, zhT, 'zh-CN')).toBe('12 毫秒')
    expect(formatNodeStateLag(1500, zhT, 'zh-CN')).toBe('1.5 秒')
    expect(formatNodeStateLag(180_000, zhT, 'zh-CN')).toBe('3 分钟')

    const zhStreaming = formatNodeStateStreamSummary(statuses[0], zhT, 'zh-CN')
    expect(zhStreaming.label).toBe('正在同步')
    expect(zhStreaming.detail).toContain('实时获取变更')

    const zhLagging = formatNodeStateStreamSummary(statuses[1], zhT, 'zh-CN')
    expect(zhLagging.label).toBe('延迟 12 秒')
    expect(zhLagging.detail).toContain('可见性水位落后 12 秒')

    const zhOff = formatNodeStateStreamSummary(
      { ...statuses[0], configured: false, reason: 'server custom reason' },
      zhT,
      'zh-CN'
    )
    expect(zhOff.label).toBe('未运行')
    expect(zhOff.detail).toBe('server custom reason')
  })

  test('node-placements: single-arg .map safety and zh-CN wrapper', () => {
    const sets: NodePlacementReference[][] = [
      [
        {
          project_id: 1,
          project_name: 'shop',
          environment_id: 4,
          environment_name: 'production',
          target_nodes: [0, 2],
        },
      ],
      [
        {
          project_id: 2,
          project_name: 'api',
          environment_id: null,
          environment_name: null,
          target_nodes: [3],
        },
      ],
    ]

    const enMapped = sets.map(describeUpdatedPlacements)
    expect(enMapped[0]).toContain(
      'shop / production now targets control plane, node 2'
    )
    expect(enMapped[1]).toContain('api (project default) now targets node 3')

    const zhText = formatUpdatedPlacements(
      [
        ...sets[0],
        ...sets[1],
        {
          project_id: 3,
          project_name: 'p3',
          environment_id: 1,
          environment_name: 'staging',
          target_nodes: [0],
        },
        {
          project_id: 4,
          project_name: 'p4',
          environment_id: 1,
          environment_name: 'staging',
          target_nodes: [0],
        },
        {
          project_id: 5,
          project_name: 'p5',
          environment_id: 1,
          environment_name: 'staging',
          target_nodes: [0],
        },
        {
          project_id: 6,
          project_name: 'p6',
          environment_id: 1,
          environment_name: 'staging',
          target_nodes: [0],
        },
      ],
      zhT
    )
    expect(zhText).toContain('已从 6 个环境的目标节点中移除')
    expect(zhText).toContain('shop / production 现指向 控制平面, 节点 2')
    expect(zhText).toContain('api（项目默认） 现指向 节点 3')
    expect(zhText).toContain('另有 1 个')
  })

  test('worker-nodes: single-arg .map safety and zh-CN wrapper', () => {
    const removals: NodeRemoval[] = [
      { kind: 'drain-first', containers: 1, draining: false },
      { kind: 'drain-first', containers: 3, draining: true },
      { kind: 'sandboxes', sandboxes: 2 },
      { kind: 'remove' },
    ]

    const enMapped = removals.map(nodeRemovalBlocker)
    expect(enMapped).toEqual([
      'Drain first — it has 1 container',
      'Draining — 3 containers left',
      'Hosts 2 sandboxes — destroy them first (draining does not move sandboxes)',
      null,
    ])

    expect(formatNodeRemovalBlocker(removals[0], zhT)).toBe(
      '请先排空 — 当前仍有 1 个容器'
    )
    expect(formatNodeRemovalBlocker(removals[1], zhT)).toBe(
      '正在排空 — 剩余 3 个容器'
    )
    expect(formatNodeRemovalBlocker(removals[2], zhT)).toBe(
      '托管了 2 个沙箱 — 请先销毁（排空不会迁移沙箱）'
    )
    expect(formatNodeRemovalBlocker(removals[3], zhT)).toBeNull()
  })
})

describe('RotateClusterCaDialog & MeshCaRotationRequired i18n', () => {
  test('keeps ROTATE CLUSTER CA untranslated, preserves draft across language switch without firing request, and handles step-up retry', async () => {
    const fingerprint = 'SHA256:abcdef0123456789'
    let rotateCalls = 0
    let lastBody: unknown = null

    mockApi({
      'GET /settings': () =>
        jsonResponse({
          multi_node: { cluster_ca_fingerprint: fingerprint },
        }),
      'POST /settings/cluster-ca/rotate': async (req) => {
        rotateCalls += 1
        lastBody = await req.json()
        if (rotateCalls === 1) {
          return jsonResponse(
            {
              status: 403,
              error_code: 'STEP_UP_REQUIRED',
              title: 'Verification required',
              detail: 'Re-authenticate to continue',
            },
            403
          )
        }
        return jsonResponse({ revoked_enrollment_tokens: 2 })
      },
    })

    function Harness() {
      return (
        <RotateClusterCaDialog
          open
          onOpenChange={() => {}}
          description="Verify the fingerprint before continuing."
        />
      )
    }

    const view = renderWithProviders(<Harness />, 'en')
    await waitFor(() => {
      expect(document.body.textContent).toContain(fingerprint)
    })

    const input = document.body.querySelector(
      'input[placeholder="ROTATE CLUSTER CA"]'
    ) as HTMLInputElement
    expect(input).toBeTruthy()

    fireEvent.change(input, { target: { value: 'ROTATE CLUSTER' } })
    expect(input.value).toBe('ROTATE CLUSTER')
    expect(rotateCalls).toBe(0)

    // Switch to zh-CN while typing: confirmation draft preserved, no request sent, token stays ROTATE CLUSTER CA
    fireEvent.click(view.getByText('switch-zh'))
    expect(document.body.textContent).toContain('确认轮换集群 CA？')
    expect(document.body.textContent).toContain('轮换并断开工作节点')
    expect(document.body.textContent).toContain('ROTATE CLUSTER CA')
    expect(input.placeholder).toBe('ROTATE CLUSTER CA')
    expect(input.value).toBe('ROTATE CLUSTER')
    expect(rotateCalls).toBe(0)

    // Complete exact confirmation phrase and submit -> hits STEP_UP_REQUIRED
    fireEvent.change(input, { target: { value: 'ROTATE CLUSTER CA' } })
    const confirmBtn = Array.from(
      document.body.querySelectorAll('button')
    ).find((btn) => btn.textContent?.includes('轮换并断开工作节点'))
    expect(confirmBtn).toBeTruthy()
    expect(confirmBtn?.disabled).toBe(false)

    await act(async () => {
      fireEvent.click(confirmBtn!)
    })

    await waitFor(() => {
      expect(rotateCalls).toBe(1)
    })
    expect(lastBody).toEqual({
      expected_fingerprint: fingerprint,
      confirmation: 'ROTATE CLUSTER CA',
    })

    // Switch language while step-up dialog is mounted: does not re-fire request
    fireEvent.click(view.getByText('switch-en'))
    expect(rotateCalls).toBe(1)
  })

  test('MeshCaRotationRequired localizes copy in zh-CN while preserving pool_cidr', async () => {
    mockApi({
      'GET /settings': () =>
        jsonResponse({
          multi_node: { cluster_ca_fingerprint: 'SHA256:112233' },
        }),
    })

    const view = renderWithProviders(
      <MeshCaRotationRequired
        mesh={makeMesh({ pool_cidr: '10.201.0.0/16' })}
      />,
      'zh-CN'
    )

    expect(view.container.textContent).toContain('请先轮换集群 CA')
    expect(view.container.textContent).toContain('10.201.0.0/16')
    expect(view.container.textContent).toContain('1 个已注册工作节点')
    expect(view.container.textContent).toContain('轮换集群 CA')
  })
})

describe('useNodeRemoval i18n', () => {
  test('keeps nodeName untranslated, preserves dialog & refusal state across language switches, and handles step-up', async () => {
    let deleteCalls = 0
    mockApi({
      'DELETE /internal/nodes/7': () => {
        deleteCalls += 1
        if (deleteCalls === 1) {
          return jsonResponse(
            {
              status: 409,
              unremoved_count: 1,
              unremoved_containers: ['ctr-abc123'],
            },
            409
          )
        }
        return jsonResponse(
          {
            status: 403,
            error_code: 'STEP_UP_REQUIRED',
            title: 'Verification required',
          },
          403
        )
      },
    })

    function Harness() {
      const { requestRemoval, dialog } = useNodeRemoval({
        nodeId: 7,
        nodeName: 'worker-alpha',
      })
      return (
        <div>
          <button type="button" onClick={requestRemoval}>
            open-remove
          </button>
          {dialog}
        </div>
      )
    }

    const view = renderWithProviders(<Harness />, 'zh-CN')
    fireEvent.click(view.getByText('open-remove'))

    const dialog = document.body.querySelector('[role="alertdialog"]')
    expect(dialog?.textContent).toContain('worker-alpha')
    expect(dialog?.textContent).toContain('移除节点')
    expect(dialog?.textContent).toContain('Web.Casa 会清理其留在该节点上的容器')

    // Click confirm -> 409 unremoved containers refusal keeps dialog open
    const confirmBtn = Array.from(
      document.body.querySelectorAll('[role="alertdialog"] button')
    ).find((b) => b.textContent?.includes('移除节点'))
    expect(confirmBtn).toBeTruthy()
    await act(async () => {
      fireEvent.click(confirmBtn!)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain('ctr-abc123')
      expect(document.body.textContent).toContain('强制移除')
      expect(document.body.textContent).toContain('docker rm -f')
    })

    // Switch language mid-refusal: dialog stays open, refusal & container ID preserved, text switches cleanly
    fireEvent.click(view.getByText('switch-en'))
    expect(document.body.textContent).toContain('ctr-abc123')
    expect(document.body.textContent).toContain('Remove anyway')
    expect(document.body.textContent).toContain('worker-alpha')

    // Trigger force removal -> hits STEP_UP_REQUIRED
    const forceBtn = Array.from(
      document.body.querySelectorAll('[role="alertdialog"] button')
    ).find((b) => b.textContent?.includes('Remove anyway'))
    await act(async () => {
      fireEvent.click(forceBtn!)
    })
    await waitFor(() => {
      expect(deleteCalls).toBe(2)
    })

    // Switch language while step-up dialog is active -> no extra request fired
    fireEvent.click(view.getByText('switch-zh'))
    expect(deleteCalls).toBe(2)
  })

  test('removeNodeConsequences formats pinned and serving states in zh-CN', () => {
    const pinned = removeNodeConsequences(
      [
        {
          project_id: 1,
          project_name: 'shop',
          environment_id: null,
          environment_name: null,
          target_nodes: [7],
        },
      ],
      null,
      null,
      zhT
    )
    expect(String(pinned)).toContain('shop（项目默认）')
    expect(String(pinned)).toContain('唯一的目标节点')

    const servingView = render(
      <p>
        {removeNodeConsequences(
          null,
          null,
          { count: 2, environments: ['shop / prod'] },
          zhT
        )}
      </p>
    )
    expect(servingView.container.textContent).toContain('2 个容器')
    expect(servingView.container.textContent).toContain('shop / prod')
  })
})

describe('Mesh & lifecycle components i18n', () => {
  test('MeshHubCard renders localized candidates, link badges, and QueryErrorAlert in zh-CN', () => {
    const mesh = makeMesh({
      links: [
        {
          a: 'worker-eu-1',
          b: 'worker-us-1',
          state: 'unreachable',
          detail: 'Run `wg show` to inspect peers',
        },
      ],
    })
    const view = renderWithProviders(
      <MeshHubCard
        mesh={mesh}
        isLoading={false}
        error={null}
        onRetry={() => {}}
      />,
      'zh-CN'
    )
    expect(view.container.textContent).toContain('网格中继节点')
    expect(view.container.textContent).toContain('有 1 对节点无法直连')
    expect(view.container.textContent).toContain('worker-eu-1 ↔ worker-us-1')
    expect(view.container.textContent).toContain('无法连接')
    expect(view.container.textContent).toContain('wg show')

    // Error state renders localized QueryErrorAlert fallback and Retry button
    const errView = renderWithProviders(
      <MeshHubCard
        mesh={undefined}
        isLoading={false}
        error={{}}
        onRetry={() => {}}
      />,
      'zh-CN'
    )
    expect(errView.container.textContent).toContain(
      '无法读取 WireGuard 网格状态'
    )
    expect(errView.container.textContent).toContain('服务器未响应。')
    expect(errView.container.textContent).toContain('重试')
  })

  test('MeshTurnOffCard renders off, blocked (with fallback & server reason), and available states in zh-CN', () => {
    const offView = renderWithProviders(
      <MeshTurnOffCard mesh={makeMesh({ state: 'disabled' })} />,
      'zh-CN'
    )
    expect(offView.container.textContent).toContain('关闭网格')
    expect(offView.container.textContent).toContain('WireGuard 网格已关闭。')

    const blockedFallbackView = renderWithProviders(
      <MeshTurnOffCard
        mesh={makeMesh({ can_disable: false, disable_blocker: null })}
      />,
      'zh-CN'
    )
    expect(blockedFallbackView.container.textContent).toContain(
      '服务器未说明无法关闭网格的原因。'
    )

    const blockedServerView = renderWithProviders(
      <MeshTurnOffCard
        mesh={makeMesh({
          can_disable: false,
          disable_blocker: '2 nodes are still on the mesh',
        })}
      />,
      'zh-CN'
    )
    expect(blockedServerView.container.textContent).toContain(
      '2 nodes are still on the mesh'
    )
  })

  test('NetworkIdAction & ClusterNetworkIdSection localize copy while preserving IDs and server reasons', () => {
    const status = makeClusterNetworkStatus({
      can_change_network_id: false,
      network_id_change_blocked_by: [
        "node 'worker-1' has not reported a network ID",
      ],
      nodes: [
        {
          id: 2,
          name: 'worker-1',
          compute_cidr: '10.202.1.0/24',
          in_use: false,
          occupied_ranges: [],
          overlay_network_name: 'temps0',
          overlay_status: 'unavailable',
          vxlan_id_in_use: true,
        },
      ],
    })

    const view = renderWithProviders(
      <>
        <NetworkIdAction status={status} />
        <ClusterNetworkIdSection status={status} />
      </>,
      'zh-CN'
    )
    expect(view.container.textContent).toContain('网络 ID 42')
    expect(view.container.textContent).toContain('UDP 端口 4789')
    expect(view.container.textContent).toContain(
      '当前集群暂无法分配独立网络 ID'
    )
    expect(view.container.textContent).toContain(
      "node 'worker-1' has not reported a network ID"
    )
  })

  test('NodeStateStreamStatus formats counts & lag via i18n and updates live on language switch', async () => {
    let calls = 0
    mockApi({
      'GET /node-state/status': () => {
        calls += 1
        return jsonResponse({
          configured: true,
          watermark_lag_ms: 12_000,
          reads: 1_204,
          full_snapshots: 3,
          markers_swept: 0,
        })
      },
    })

    const view = renderWithProviders(<NodeStateStreamStatus />, 'zh-CN')
    expect(await view.findByText('延迟 12 秒')).toBeTruthy()
    expect(view.container.textContent).toContain('节点状态更新')

    fireEvent.click(view.getByRole('button', { name: '关于节点状态更新' }))
    expect(await view.findByText('1,204')).toBeTruthy()
    expect(view.getByText('12 秒')).toBeTruthy()
    expect(view.getByText('请求次数')).toBeTruthy()
    expect(view.getByText('全量刷新')).toBeTruthy()

    // Switch to English live without re-fetching
    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByText('Lagging 12 s')).toBeTruthy()
    expect(view.getByText('Updates to nodes')).toBeTruthy()
    expect(calls).toBe(1)
  })

  test('NodeOverviewAlerts localizes alerts in zh-CN while preserving server errors and links', async () => {
    mockApi({
      'GET /cluster/dns/status': () =>
        jsonResponse({
          cluster_dns_enabled: true,
          nodes: [
            {
              node_id: 7,
              dns_resolver_running: false,
              dns_resolver_last_error: 'bind udp 10.202.1.1:53: address in use',
            },
          ],
          deployments_without_resolver: [
            {
              hosts: [{ node_id: 7 }],
            },
          ],
        }),
      'GET /nodes/7/metrics/alert-rules': () => jsonResponse([]),
      'GET /system/alarms': () => jsonResponse({ items: [] }),
    })

    const node = makeNode({
      status: 'offline',
      last_heartbeat: null,
      overlay_status: 'unavailable',
      overlay_last_error: 'vxlan device busy',
    })

    const view = renderWithProviders(
      <NodeOverviewAlerts node={node} />,
      'zh-CN'
    )
    expect(await view.findByText('worker-alpha 未上报心跳')).toBeTruthy()
    expect(
      await view.findByText('此节点上的集群 DNS 解析器已停止')
    ).toBeTruthy()
    expect(view.container.textContent).toContain(
      'bind udp 10.202.1.1:53: address in use'
    )
    expect(view.container.textContent).toContain('跨节点网络不可用')
    expect(view.container.textContent).toContain('vxlan device busy')
    expect(view.container.textContent).toContain(
      '此节点上有 1 个应用无法解析服务名称'
    )
  })

  test('NodeLabelsCard preserves raw key=value labels and CLI commands in zh-CN', () => {
    const view = renderWithProviders(
      <NodeLabelsCard
        labels={{ 'temps.sh/role': 'dedicated', gpu: 'a100' }}
        showChangeHint
      />,
      'zh-CN'
    )
    expect(view.container.textContent).toContain('节点标签')
    expect(view.container.textContent).toContain('temps.sh/role=dedicated')
    expect(view.container.textContent).toContain('gpu=a100')
    expect(view.container.textContent).toContain('webcasa agent labels list')
    expect(view.container.textContent).toContain('--labels')
    expect(view.container.textContent).toContain('WEBCASA_NODE_LABELS')
    expect(view.container.textContent).toContain(
      'webcasa agent labels unset temps.sh/role'
    )
  })

  test('NodeNetworkStatusCard localizes rows in zh-CN and keeps private IP as monospace text', async () => {
    mockApi({
      'GET /cluster/dns/status': () =>
        jsonResponse({
          cluster_dns_enabled: true,
          nodes: [
            {
              node_id: 7,
              dns_resolver_running: true,
              dns_resolver_record_count: 1200,
            },
          ],
        }),
    })

    const view = renderWithProviders(
      <NodeNetworkStatusCard node={makeNode()} />,
      'zh-CN'
    )
    expect(view.container.textContent).toContain('集群网络')
    expect(view.container.textContent).toContain('集群级设置')
    expect(view.container.textContent).toContain('私网地址')
    expect(view.container.textContent).toContain('已连接（10.202.1.0/24）')
    expect(await view.findByText('运行中，1,200 条记录')).toBeTruthy()

    const ipEl = view.getByText('10.0.1.5')
    expect(ipEl.tagName).toBe('SPAN')
    expect(ipEl.className).toContain('font-mono')
  })

  test('NodeRowActions localizes blocker text and remove action in zh-CN', () => {
    const blockedNode = makeNode({ serving_containers: 2 })
    const blockedView = renderWithProviders(
      <NodeRowActions node={blockedNode} now={Date.now()} />,
      'zh-CN'
    )
    expect(blockedView.container.textContent).toContain(
      '请先排空 — 当前仍有 2 个容器'
    )

    const removableNode = makeNode({ serving_containers: 0, live_sandboxes: 0 })
    const removableView = renderWithProviders(
      <NodeRowActions node={removableNode} now={Date.now()} />,
      'zh-CN'
    )
    expect(
      removableView.getByRole('button', { name: '移除节点 worker-alpha' })
    ).toBeTruthy()
  })

  test('NodeAddressRanges and NodeRoleBadge localize copy in zh-CN while preserving CIDRs and flags', () => {
    const view = renderWithProviders(
      <>
        <NodeAddressRanges
          meshCidr="10.201.0.0/16"
          computeCidr="10.202.0.0/16"
          subnetPrefixLen={24}
        />
        <NodeRoleBadge labels={{ 'temps.sh/role': 'dedicated' }} />
        <NodeRoleBadge labels={{ 'temps.sh/role': 'builder' }} />
        <NodeRoleBadge labels={{ 'temps.sh/role': 'edge' }} />
      </>,
      'zh-CN'
    )
    expect(view.container.textContent).toContain('10.201.0.0/16')
    expect(view.container.textContent).toContain('私有网络中的机器地址段')
    expect(view.container.textContent).toContain('--private-address')
    expect(view.container.textContent).toContain(
      '10.202.0.0/16：容器地址段，每个节点分配一个 /24 子网。'
    )
    expect(view.container.textContent).toContain('这两个地址段绝不会重叠')
    expect(view.container.textContent).toContain('专用节点')
    expect(view.container.textContent).toContain('构建节点')
    expect(view.container.textContent).toContain('边缘节点')
  })
})
