// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import {
  QueryClient,
  QueryClientProvider,
  type UseQueryResult,
} from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { NodeInfoResponse, UserResponse } from '@/api/client'
import type { SandboxInner } from '@/components/sandboxes/helpers'
import { AuthContext } from '@/contexts/AuthContext-shared'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedRelativeTime,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { EDGE_ROLE_COMMAND } from '@/lib/edge-cache'
import { networkPolicyKeys } from '@/lib/network-policy'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { BuilderLimitsPanel } from './BuilderLimitsPanel'
import { EdgeCacheCard } from './EdgeCacheCard'
import {
  EvictionReportAlert,
  NodeSandboxesPanel,
  NodeSandboxesSkeleton,
} from './NodeSandboxesPanel'
import {
  NodeNetworkPolicySettings,
  NodeSchedulingResources,
} from './NodeWorkloadSettings'
import {
  evictionReportFromProblem,
  withHttpStatus,
  type NodeSandboxesResponse,
  type PlacementNode,
} from './node-eviction'
import {
  formatNodeSandboxesFailure,
  nodeSandboxesFailure,
} from './node-sandboxes-state'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function LocaleSwitcher() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button
        type="button"
        data-testid="switch-zh"
        onClick={() => setPreference('zh-CN')}
      >
        switch-zh
      </button>
      <button
        type="button"
        data-testid="switch-en"
        onClick={() => setPreference('en')}
      >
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

const ADMIN_USER = { id: 7, role: 'admin' } as unknown as UserResponse
const VIEWER_USER = { id: 9, role: 'viewer' } as unknown as UserResponse

function renderWithProviders(
  ui: ReactNode,
  {
    initialPreference = 'en',
    user = ADMIN_USER,
    queryClient = createQueryClient(),
  }: {
    initialPreference?: 'en' | 'zh-CN'
    user?: UserResponse
    queryClient?: QueryClient
  } = {}
) {
  return render(
    <I18nProvider initialPreference={initialPreference}>
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user,
            isLoading: false,
            error: null,
            logout: async () => {},
            refetch: () => {},
          }}
        >
          <MemoryRouter>
            <LocaleSwitcher />
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

const samplePlacementNode: PlacementNode = {
  id: 3,
  name: 'worker-1',
  is_control_plane: false,
  status: 'active',
  allowed: true,
  eligible: true,
  reason: null,
  live_sandboxes: 2,
}

function makeSandbox(
  id: string,
  extra: Partial<SandboxInner> = {}
): SandboxInner {
  return {
    allow_docker: false,
    id,
    name: id,
    status: 'running',
    cwd: '/workspace',
    createdAt: Date.now() - 3 * 60 * 60 * 1000,
    requestedAt: Date.now() - 3 * 60 * 60 * 1000,
    updatedAt: Date.now() - 3 * 60 * 60 * 1000,
    timeout: 1_800_000,
    lifecycle: 'ephemeral',
    memory: 512,
    vcpus: 1,
    region: 'local',
    runtime: 'node',
    preview_url_template: '',
    node_id: 3,
    node_name: 'worker-1',
    image: 'node:22',
    egress_policy: { mode: 'internet', rules: [] },
    egress_recording: false,
    preview_access: 'temps_login',
    preview_allowed_cidrs: [],
    ...extra,
  }
}

function fakeSandboxesQuery(
  state: Partial<UseQueryResult<NodeSandboxesResponse, Error>>
): UseQueryResult<NodeSandboxesResponse, Error> {
  return {
    data: undefined,
    error: null,
    isLoading: false,
    isError: false,
    refetch: async () => ({}),
    ...state,
  } as unknown as UseQueryResult<NodeSandboxesResponse, Error>
}

function makeNodeInfo(
  overrides: Partial<NodeInfoResponse> = {}
): NodeInfoResponse {
  return {
    id: 3,
    name: 'worker-1',
    role: 'worker',
    status: 'active',
    labels: {},
    capacity: null,
    public_ingress_enabled: false,
    build_limits: {
      concurrency: 2,
      queue_wait_seconds: 300,
      build_timeout_seconds: 5400,
    },
    build_limits_revision: 'rev-1',
    ...overrides,
  } as unknown as NodeInfoResponse
}

describe('node-sandboxes-state i18n', () => {
  test('keeps single-arg nodeSandboxesFailure English and safe for Array.map', () => {
    const errors = [
      { status: 404 },
      { status: 401 },
      { status: 403 },
      { status: 503 },
      undefined,
    ]
    const mapped = errors.map(nodeSandboxesFailure)
    expect(mapped[0]).toEqual({
      kind: 'message',
      message:
        'This server does not list the sandboxes on a node. Update Web.Casa on the control plane, then reload this page.',
    })
    expect(mapped[1]).toEqual({
      kind: 'message',
      message:
        'Your session has ended. Sign in again to see the sandboxes on this node.',
    })
    expect(mapped[2]).toEqual({
      kind: 'message',
      message:
        'You are not allowed to see the sandboxes on this node. Ask an administrator.',
    })
    expect(mapped[3]).toEqual({
      kind: 'message',
      message:
        'The server failed while listing the sandboxes on this node. Try again in a moment; if it keeps failing, check the Web.Casa server logs.',
    })
    expect(mapped[4]).toEqual({
      kind: 'message',
      message:
        'The server could not be reached to list the sandboxes on this node. Check your connection and try again.',
    })
  })

  test('formatNodeSandboxesFailure localizes statuses in zh-CN while preserving server detail verbatim', () => {
    expect(formatNodeSandboxesFailure({ status: 404 }, zhT)).toEqual({
      kind: 'message',
      message:
        '当前服务器不支持列出节点上的沙箱。请更新控制平面上的 Web.Casa 后刷新此页面。',
    })
    expect(formatNodeSandboxesFailure({ status: 401 }, zhT)).toEqual({
      kind: 'message',
      message: '你的会话已过期，请重新登录后再查看此节点上的沙箱。',
    })
    expect(formatNodeSandboxesFailure({ status: 403 }, zhT)).toEqual({
      kind: 'message',
      message: '你无权查看此节点上的沙箱，请联系管理员。',
    })
    expect(formatNodeSandboxesFailure({ status: 502 }, zhT)).toEqual({
      kind: 'message',
      message:
        '服务器列出此节点上的沙箱时发生错误。请稍后重试；若持续失败，请检查 Web.Casa 服务端日志。',
    })
    expect(formatNodeSandboxesFailure(undefined, zhT)).toEqual({
      kind: 'message',
      message: '无法连接服务器以获取此节点上的沙箱列表。请检查网络连接后重试。',
    })
    expect(
      formatNodeSandboxesFailure({ error_code: 'WORKER_NODE_REQUIRED' }, zhT)
    ).toEqual({
      kind: 'worker-node-required',
      reason:
        '该控制平面不运行本地工作负载。请添加工作节点以运行构建、部署和托管服务。',
      setupPath: '/settings/nodes',
    })
    expect(
      formatNodeSandboxesFailure(
        { status: 422, detail: "Node 'worker-9' does not exist." },
        zhT
      )
    ).toEqual({
      kind: 'message',
      message: "Node 'worker-9' does not exist.",
    })
  })
})

describe('NodeSandboxesPanel i18n', () => {
  test('switches live across en -> zh-CN -> en, localizes relative time and updates on refresh', () => {
    const threeHoursAgo = Date.now() - 3 * 60 * 60 * 1000
    const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000
    const buildQuery = (createdAt: number) =>
      fakeSandboxesQuery({
        isError: true,
        error: {
          detail: 'upstream timeout 504',
          status: 504,
        } as unknown as Error,
        data: {
          node: samplePlacementNode,
          sandboxes: [
            {
              sandbox: makeSandbox('sbx_mine', {
                lifecycle: 'workspace',
                status: 'running',
                image: 'node:22',
                createdAt,
              }),
              owner_user_id: ADMIN_USER.id,
              owner_email: 'me@example.com',
            },
            {
              sandbox: makeSandbox('sbx_other', {
                lifecycle: 'ephemeral',
                status: 'stopped',
                image: null,
                createdAt,
              }),
              owner_user_id: 42,
              owner_email: null,
            },
            {
              sandbox: makeSandbox('sbx_sys', {
                lifecycle: 'ephemeral',
                status: 'paused',
                image: 'alpine:3.20',
                createdAt,
              }),
              owner_user_id: null,
              owner_email: null,
            },
          ],
          total: 25,
          page: 1,
          page_size: 20,
        },
      })

    const panel = (createdAt: number) => (
      <NodeSandboxesPanel
        nodeId={3}
        nodeName="worker-1"
        canSee
        query={buildQuery(createdAt)}
        page={1}
        onPageChange={() => {}}
      />
    )

    const view = renderWithProviders(panel(threeHoursAgo))

    const expectedEn3h = formatLocalizedRelativeTime('en', threeHoursAgo)
    const expectedZh3h = formatLocalizedRelativeTime('zh-CN', threeHoursAgo)
    const expectedZh2d = formatLocalizedRelativeTime('zh-CN', twoDaysAgo)

    expect(view.container.textContent).toContain(
      'This node accepts new sandboxes.'
    )
    expect(view.container.textContent).toContain('Destroy all')
    expect(view.container.textContent).toContain('Workspace')
    expect(view.container.textContent).toContain('platform default')
    expect(view.container.textContent).toContain('User 42')
    expect(view.container.textContent).toContain('System')
    expect(view.container.textContent).toContain(expectedEn3h)
    expect(view.container.textContent).toContain('upstream timeout 504')
    expect(view.container.textContent).toContain('sbx_mine')
    expect(view.container.textContent).toContain('node:22')
    expect(
      view.container.querySelector('[aria-label="Sandboxes on this node"]')
    ).not.toBeNull()

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain('此节点接受新的沙箱。')
    expect(view.container.textContent).toContain('全部销毁')
    expect(view.container.textContent).toContain('沙箱调度设置')
    expect(view.container.textContent).toContain('工作区')
    expect(view.container.textContent).toContain('临时')
    expect(view.container.textContent).toContain('运行中')
    expect(view.container.textContent).toContain('已停止')
    expect(view.container.textContent).toContain('已暂停')
    expect(view.container.textContent).toContain('平台默认镜像')
    expect(view.container.textContent).toContain('用户 42')
    expect(view.container.textContent).toContain('系统')
    expect(view.container.textContent).toContain(expectedZh3h)
    expect(view.container.textContent).not.toContain('hours ago')
    // Machine-readable fields & server detail preserved verbatim.
    expect(view.container.textContent).toContain('sbx_mine')
    expect(view.container.textContent).toContain('sbx_other')
    expect(view.container.textContent).toContain('node:22')
    expect(view.container.textContent).toContain('upstream timeout 504')
    expect(
      view.container.querySelector('[aria-label="此节点上的沙箱"]')
    ).not.toBeNull()

    // Simulate refreshed data with an older timestamp in zh-CN.
    view.rerender(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider client={createQueryClient()}>
          <AuthContext.Provider
            value={{
              user: ADMIN_USER,
              isLoading: false,
              error: null,
              logout: async () => {},
              refetch: () => {},
            }}
          >
            <MemoryRouter>
              <LocaleSwitcher />
              {panel(twoDaysAgo)}
            </MemoryRouter>
          </AuthContext.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(view.container.textContent).toContain(expectedZh2d)

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })
    expect(view.container.textContent).toContain(
      'This node accepts new sandboxes.'
    )
    expect(view.container.textContent).toContain('Destroy all')
  })

  test('localizes EvictionReportAlert live while preserving server detail, sandbox IDs, and cleanup commands', () => {
    const partialWithMembers = evictionReportFromProblem(
      withHttpStatus(
        {
          type: 'https://temps.sh/probs/sandbox-node-eviction-incomplete',
          detail:
            'Destroyed 1 sandbox(es) on node worker-1, but 1 could not be destroyed.',
          destroyed: ['sbx_a'],
          containers_unconfirmed: [
            {
              sandbox_id: 'sbx_b',
              reason: 'node did not answer',
              cleanup_command: 'docker rm -f temps-sandbox-sbx_b',
            },
          ],
          failed: [{ sandbox_id: 'sbx_c', reason: 'database busy' }],
        },
        503
      )
    )!

    const partialDetailOnly = evictionReportFromProblem({
      status: 503,
      type: 'https://temps.sh/probs/sandbox-node-eviction-incomplete',
      detail: 'Server raw detail: 2 sandboxes remained on worker-1.',
    })!

    const view = renderWithProviders(
      <>
        <EvictionReportAlert report={partialWithMembers} onDismiss={() => {}} />
        <EvictionReportAlert report={partialDetailOnly} onDismiss={() => {}} />
        <NodeSandboxesSkeleton />
      </>
    )

    expect(view.container.textContent).toContain(
      'Destroyed 1 sandbox(es), but not all of them.'
    )
    expect(view.container.textContent).toContain(
      'Could not destroy 1 sandbox(es):'
    )
    expect(
      view.container.querySelector(
        '[aria-label="Copy the command that removes sbx_b"]'
      )
    ).not.toBeNull()
    expect(
      view.container.querySelector(
        '[aria-label="Loading sandboxes on this node"]'
      )
    ).not.toBeNull()

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain(
      '已销毁 1 个沙箱，但未能全部销毁。请再次点击「全部销毁」以重试剩余项。'
    )
    expect(view.container.textContent).toContain('无法销毁以下 1 个沙箱：')
    expect(view.container.textContent).toContain('关闭')
    // Structured machine fields and server detail stay verbatim.
    expect(view.container.textContent).toContain('sbx_a')
    expect(view.container.textContent).toContain('sbx_b')
    expect(view.container.textContent).toContain('sbx_c')
    expect(view.container.textContent).toContain('database busy')
    expect(view.container.textContent).toContain('node did not answer')
    expect(view.container.textContent).toContain(
      'docker rm -f temps-sandbox-sbx_b'
    )
    expect(view.container.textContent).toContain(
      'Server raw detail: 2 sandboxes remained on worker-1.'
    )
    expect(
      view.container.querySelector('[aria-label="复制移除 sbx_b 的清理命令"]')
    ).not.toBeNull()
    expect(
      view.container.querySelector('[aria-label="正在加载此节点上的沙箱"]')
    ).not.toBeNull()
  })

  test('localizes non-admin, unavailable feature, and control-plane empty states while preserving CLI commands', () => {
    const controlPlaneNode: PlacementNode = {
      id: 0,
      name: 'control-plane',
      is_control_plane: true,
      status: 'active',
      allowed: false,
      eligible: false,
      reason: null,
      live_sandboxes: 0,
    }
    const view = renderWithProviders(
      <>
        <NodeSandboxesPanel
          nodeId={3}
          nodeName="worker-1"
          canSee={false}
          query={fakeSandboxesQuery({})}
          page={1}
          onPageChange={() => {}}
        />
        <NodeSandboxesPanel
          nodeId={3}
          nodeName="worker-1"
          canSee
          sandboxesAvailable={false}
          query={fakeSandboxesQuery({})}
          page={1}
          onPageChange={() => {}}
        />
        <NodeSandboxesPanel
          nodeId={0}
          nodeName="control-plane"
          canSee
          sandboxesLocal={false}
          query={fakeSandboxesQuery({
            data: {
              node: controlPlaneNode,
              sandboxes: [],
              total: 0,
              page: 1,
              page_size: 20,
            },
          })}
          page={1}
          onPageChange={() => {}}
        />
      </>
    )

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain(
      '只有管理员可以查看节点上的沙箱，因为其中包含所有用户的沙箱。'
    )
    expect(view.container.textContent).toContain('沙箱')
    expect(view.container.textContent).toContain(
      '该控制平面不运行工作负载，因此沙箱不会在此运行，而是运行在工作节点上。'
    )
    expect(view.container.textContent).toContain(
      '此控制平面上没有运行中的沙箱。'
    )
    expect(view.container.textContent).toContain(
      'bunx @webcasa/cli sandbox create'
    )
    expect(view.container.textContent).toContain('工作节点')
  })
})

describe('NodeWorkloadSettings i18n', () => {
  test('localizes NodeSchedulingResources, validation errors, and preserves CPU/memory units across live switch', async () => {
    const api = mockApi({
      'GET /internal/nodes/3/resources': () =>
        jsonResponse({
          node_id: 3,
          resource_policy: 'enforced',
          system_reserved: { cpu_millis: 250, memory_mb: 256 },
          system_reserved_is_default: true,
        }),
    })

    try {
      const view = renderWithProviders(<NodeSchedulingResources nodeId={3} />, {
        user: ADMIN_USER,
      })

      await waitFor(() =>
        expect(view.container.textContent).toContain('Best effort')
      )
      expect(view.container.textContent).toContain('Scheduling resources')
      expect(view.container.textContent).toContain('Enforced')
      expect(view.container.textContent).toContain('250m CPU, 256 MB memory')
      expect(view.container.textContent).toContain('Default')

      const cpuInput = view.getByLabelText('CPU (millicores)')
      fireEvent.change(cpuInput, { target: { value: '-5' } })
      expect(view.container.textContent).toContain(
        'Reserved CPU must be a whole number of millicores (0 or more).'
      )

      act(() => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      expect(view.container.textContent).toContain('调度资源')
      expect(view.container.textContent).toContain('尽力调度')
      expect(view.container.textContent).toContain('严格校验')
      expect(view.container.textContent).toContain('系统预留')
      expect(view.container.textContent).toContain('250m CPU，256 MB 内存')
      expect(view.container.textContent).toContain(
        '预留 CPU 必须为非负整数（单位：毫核）。'
      )
      expect(view.container.textContent).toContain('保存预留设置')

      // Draft input stays preserved after switching language.
      expect(
        (view.getByLabelText('CPU（毫核）') as HTMLInputElement).value
      ).toBe('-5')

      act(() => {
        fireEvent.click(view.getByTestId('switch-en'))
      })
      expect(view.container.textContent).toContain('Scheduling resources')
      expect(view.container.textContent).toContain(
        'Reserved CPU must be a whole number of millicores (0 or more).'
      )
    } finally {
      api.restore()
    }
  })

  test('localizes NodeNetworkPolicySettings modes, unavailable reason, and Enforce confirmation dialog', () => {
    const queryClient = createQueryClient()
    queryClient.setQueryData(networkPolicyKeys.nodes, {
      nodes: [
        {
          node_id: 3,
          name: 'worker-1',
          role: 'worker',
          status: 'active',
          mode: 'shadow',
          supports_enforcement: false,
          enforcement_unavailable_reason: 'kernel nftables missing',
        },
      ],
    })

    const view = renderWithProviders(
      <NodeNetworkPolicySettings nodeId={3} nodeName="worker-1" />,
      { user: VIEWER_USER, queryClient }
    )

    expect(view.container.textContent).toContain('Network policy')
    expect(view.container.textContent).toContain(
      'Shadow and Enforce are unavailable on this node.'
    )
    expect(view.container.textContent).toContain('kernel nftables missing')
    expect(view.container.textContent).toContain(
      'Read-only: only instance admins can change this setting.'
    )

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain('网络策略')
    expect(view.container.textContent).toContain('关闭')
    expect(view.container.textContent).toContain('影子模式')
    expect(view.container.textContent).toContain('强制执行')
    expect(view.container.textContent).toContain(
      '此节点不支持影子模式和强制执行模式。'
    )
    expect(view.container.textContent).toContain('kernel nftables missing')
    expect(view.container.textContent).toContain(
      '当前保存的模式“shadow”未生效；请选择“关闭”以清除。'
    )
    expect(view.container.textContent).toContain(
      '只读：只有实例管理员可以修改此设置。'
    )
    expect(view.container.textContent).toContain('设置 → 网络策略')
  })

  test('localizes Enforce confirmation dialog and not-in-list fallback across en -> zh-CN', () => {
    const queryClient = createQueryClient()
    queryClient.setQueryData(networkPolicyKeys.nodes, {
      nodes: [
        {
          node_id: 3,
          name: 'worker-1',
          role: 'worker',
          status: 'active',
          mode: 'off',
          supports_enforcement: true,
          enforcement_unavailable_reason: null,
        },
      ],
    })

    const view = renderWithProviders(
      <>
        <NodeNetworkPolicySettings nodeId={3} nodeName="worker-1" />
        <NodeNetworkPolicySettings nodeId={99} nodeName="worker-99" />
      </>,
      { user: ADMIN_USER, queryClient }
    )

    expect(view.container.textContent).toContain(
      'This node is not in the network policy node list, so its mode cannot be set here.'
    )

    fireEvent.click(view.getByRole('button', { name: /^Enforce/ }))
    const dialog = document.body.querySelector('[role="alertdialog"]')
    expect(dialog?.textContent).toContain('Enforce network policy on worker-1?')

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain(
      '此节点不在网络策略节点列表中，因此无法在此设置其模式。'
    )
    expect(dialog?.textContent).toContain(
      '确认在 worker-1 上强制执行网络策略？'
    )
  })
})

describe('BuilderLimitsPanel i18n', () => {
  test('re-translates Zod validation errors across en -> zh-CN -> en while preserving dirty draft and baseRevision', async () => {
    const receivedBodies: Array<Record<string, unknown>> = []
    const api = mockApi({
      'PUT /internal/nodes/3/build-limits': async (request) => {
        const body = (await request.json()) as Record<string, unknown>
        receivedBodies.push(body)
        return jsonResponse({
          concurrency: body.concurrency,
          queue_wait_seconds: body.queue_wait_seconds,
          build_timeout_seconds: body.build_timeout_seconds,
          revision: 'rev-2',
        })
      },
    })

    try {
      const initialNode = makeNodeInfo({ build_limits_revision: 'rev-1' })
      const view = renderWithProviders(
        <BuilderLimitsPanel node={initialNode} />
      )

      expect(view.container.textContent).toContain('Builds on this worker')
      expect(view.container.textContent).toContain(
        'Now: up to 2 builds at a time. A build waits up to 5 min for a slot and stops after 1 h 30 min.'
      )

      const concurrencyInput = view.getByLabelText(
        'Concurrent builds'
      ) as HTMLInputElement
      const queueWaitInput = view.getByLabelText(
        'Queue wait (seconds)'
      ) as HTMLInputElement

      fireEvent.change(concurrencyInput, { target: { value: '0' } })
      fireEvent.change(queueWaitInput, { target: { value: '450' } })

      const form = view.container.querySelector('form')!
      fireEvent.submit(form)

      await waitFor(() =>
        expect(view.container.textContent).toContain('Must be at least 1.')
      )
      expect(view.container.textContent).not.toContain('Too small')

      // Switch to zh-CN while error and dirty draft are active.
      act(() => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() =>
        expect(view.container.textContent).toContain('不能小于 1。')
      )
      expect(view.container.textContent).toContain('此工作节点的构建限制')
      expect(view.container.textContent).toContain('5 分钟')
      expect(view.container.textContent).toContain('1 小时 30 分钟')
      expect(concurrencyInput.value).toBe('0')
      expect(queueWaitInput.value).toBe('450')

      // Switch back to en; validation error re-translates back without resetting draft.
      act(() => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() =>
        expect(view.container.textContent).toContain('Must be at least 1.')
      )
      expect(concurrencyInput.value).toBe('0')
      expect(queueWaitInput.value).toBe('450')

      // Fix concurrency and submit; baseRevision must still be 'rev-1'.
      fireEvent.change(concurrencyInput, { target: { value: '4' } })
      fireEvent.submit(form)

      await waitFor(() => expect(receivedBodies.length).toBe(1))
      expect(receivedBodies[0]).toEqual({
        concurrency: 4,
        queue_wait_seconds: 450,
        build_timeout_seconds: 5400,
        expected_revision: 'rev-1',
      })
    } finally {
      api.restore()
    }
  })

  test('localizes stale revision conflict alert across en -> zh-CN', async () => {
    const api = mockApi({
      'PUT /internal/nodes/3/build-limits': () =>
        jsonResponse(
          {
            title: 'Conflict',
            detail: 'revision mismatch',
            current_revision: 'rev-9',
          },
          409
        ),
    })

    try {
      const view = renderWithProviders(
        <BuilderLimitsPanel
          node={makeNodeInfo({ build_limits_revision: 'rev-1' })}
        />
      )
      const concurrencyInput = view.getByLabelText('Concurrent builds')
      fireEvent.change(concurrencyInput, { target: { value: '5' } })
      fireEvent.submit(view.container.querySelector('form')!)

      await waitFor(() =>
        expect(view.container.textContent).toContain(
          'Someone else saved these settings after this page loaded'
        )
      )
      expect(view.container.textContent).toContain('Load latest')

      act(() => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      expect(view.container.textContent).toContain(
        '此页面加载后已有其他人保存了这些设置'
      )
      expect(view.container.textContent).toContain('加载最新配置')
    } finally {
      api.restore()
    }
  })
})

describe('EdgeCacheCard i18n', () => {
  test('localizes numbers, singular/plural sentences, and non-edge onboarding across en -> zh-CN -> en', () => {
    const edgeWithPluralStats = makeNodeInfo({
      role: 'edge',
      labels: { region: 'eu-central' },
      public_ingress_enabled: true,
      capacity: {
        edge_cache: {
          hits: 9_000,
          stale_hits: 500,
          stale_error_hits: 500,
          misses: 2_345,
          not_stored: 1_200,
          prewarmed: 42,
          prewarm_failed: 3,
          refresh_dropped: 7,
          entries: 1_024,
          bytes: 16 * 1024 * 1024,
          capacity_bytes: 256 * 1024 * 1024,
        },
      },
    })

    const edgeWithSingularStats = makeNodeInfo({
      id: 4,
      role: 'edge',
      labels: { region: 'us-west' },
      public_ingress_enabled: true,
      capacity: {
        edge_cache: {
          hits: 1,
          stale_hits: 0,
          stale_error_hits: 0,
          misses: 0,
          not_stored: 1,
          prewarmed: 1,
          prewarm_failed: 1,
          refresh_dropped: 1,
          entries: 1,
          bytes: 1024,
          capacity_bytes: 1024 * 1024,
        },
      },
    })

    const nonEdgeWorker = makeNodeInfo({
      id: 5,
      role: 'worker',
      labels: {},
      capacity: null,
    })

    const view = renderWithProviders(
      <>
        <EdgeCacheCard node={edgeWithPluralStats} />
        <EdgeCacheCard node={edgeWithSingularStats} />
        <EdgeCacheCard node={nonEdgeWorker} />
      </>
    )

    expect(view.container.textContent).toContain('Edge cache')
    expect(view.container.textContent).toContain(
      '81% of 12,345 requests the cache could answer'
    )
    expect(view.container.textContent).toContain(
      '1,200 responses were not marked cacheable by the app and went through untouched.'
    )
    expect(view.container.textContent).toContain('1,024 responses')
    expect(view.container.textContent).toContain(
      '100% of 1 request the cache could answer'
    )
    expect(view.container.textContent).toContain(
      '1 response was not marked cacheable by the app and went through untouched.'
    )
    expect(view.container.textContent).toContain('1 asset could not be stored')
    expect(view.container.textContent).toContain('1 refresh: the refresh queue')
    expect(view.container.textContent).toContain(EDGE_ROLE_COMMAND)
    expect(view.container.textContent).toContain('eu-central')

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain('边缘缓存')
    expect(view.container.textContent).toContain('缓存命中')
    expect(view.container.textContent).toContain(
      '81%（共 12,345 次可缓存请求）'
    )
    expect(view.container.textContent).toContain(
      '另有 1,200 个响应未被应用标记为可缓存，已原样透传。'
    )
    expect(view.container.textContent).toContain('1,024 个缓存响应')
    expect(view.container.textContent).toContain('部署预热')
    expect(view.container.textContent).toContain('过期缓存兜底')
    expect(view.container.textContent).toContain(
      '其中 500 次发生在应用无法响应期间。'
    )
    expect(view.container.textContent).toContain('跳过 7 次刷新')
    expect(view.container.textContent).toContain('此工作节点尚未设为边缘节点')
    // Commands, region labels, and byte units stay verbatim.
    expect(view.container.textContent).toContain(EDGE_ROLE_COMMAND)
    expect(view.container.textContent).toContain('eu-central')
    expect(view.container.textContent).toContain('us-west')
    expect(view.container.textContent).toContain('16.0 MiB')
    expect(view.container.textContent).toContain('256 MiB')

    act(() => {
      fireEvent.click(view.getByTestId('switch-en'))
    })
    expect(view.container.textContent).toContain(
      '81% of 12,345 requests the cache could answer'
    )
  })

  test('localizes unset region, cache off, and no-report-yet edge states while preserving region command', () => {
    const edgeOff = makeNodeInfo({
      id: 6,
      role: 'edge',
      labels: {},
      public_ingress_enabled: false,
      capacity: null,
    })
    const edgeWaiting = makeNodeInfo({
      id: 7,
      role: 'edge',
      labels: { region: 'ap-east' },
      public_ingress_enabled: true,
      capacity: null,
    })

    const view = renderWithProviders(
      <>
        <EdgeCacheCard node={edgeOff} />
        <EdgeCacheCard node={edgeWaiting} />
      </>
    )

    expect(view.container.textContent).toContain(
      'Off: this edge takes no traffic yet.'
    )
    expect(view.container.textContent).toContain('Open its ports')
    expect(view.container.textContent).toContain('No report yet.')
    expect(view.container.textContent).toContain(
      'webcasa agent labels set region=us-east'
    )

    act(() => {
      fireEvent.click(view.getByTestId('switch-zh'))
    })

    expect(view.container.textContent).toContain(
      '未设置。请为 DNS 指向此边缘节点的区域命名：'
    )
    expect(view.container.textContent).toContain(
      '已关闭：此边缘节点尚未承接流量。'
    )
    expect(view.container.textContent).toContain('开放端口')
    expect(view.container.textContent).toContain('尚无上报数据。')
    expect(view.container.textContent).toContain(
      'webcasa agent labels set region=us-east'
    )
    expect(view.container.textContent).toContain('ap-east')
  })
})
