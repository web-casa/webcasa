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
import { Activity } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { ProjectResponse, UserResponse } from '@/api/client'
import {
  getFeatureMaturityOptions,
  getPublicIngressStatusOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { AuthContext } from '@/contexts/AuthContext-shared'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import type { McpAppId } from '@/lib/mcp-clients'
import {
  formatNodeOverlayStatus,
  networkIdChangedMessage,
  nodeOverlayStatus,
  poolInputIssue,
  type ClusterNetworkNode,
  type ClusterNetworkStatus,
} from '@/lib/cluster-network'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { signedOutMessage } from '@/components/account/SignOutOfAppsCard'
import { ConnectAgentPanel } from '@/components/agent-handoff/ConnectAgentPanel'
import {
  listBackupAlertsOptions,
  type BackupAlertResponse,
} from '@/lib/backup-alerts'
import { BackupAlertsButton } from '@/components/dashboard/BackupAlertsButton'
import { ProjectCard } from '@/components/dashboard/ProjectCard'
import { ProjectCardMedia } from '@/components/dashboard/ProjectCardMedia'
import { projectHealthIndicator } from '@/components/dashboard/project-card-health'
import {
  VisitorSparkline,
  formatSparklineHour,
} from '@/components/dashboard/VisitorSparkline'
import { FeatureMaturityBadge } from '@/components/feature-maturity/FeatureMaturityBadge'
import { UpdateTokenDialog } from '@/components/git/UpdateTokenDialog'
import { GitConnectionExpiredAlert } from '@/components/git-providers/GitConnectionExpiredAlert-components'
import {
  SandboxSelect,
  formatSandboxOptionLabel,
  pickableSandboxes,
  sandboxOptionLabel,
} from '@/components/sandboxes/SandboxSelect'
import type { SandboxInner } from '@/components/sandboxes/helpers'
import { ClusterNetworkForm } from '@/components/settings/ClusterNetworkCard'
import { PublicCallbackUrl } from '@/components/settings/PublicCallbackUrl'
import { TableColumnPicker } from '@/components/table/TableColumnPicker'
import { ClaudeAppSetup } from '@/components/welcome/ClaudeAppSetup'
import { OtherAppSetup } from '@/components/welcome/OtherAppSetup'
import { useMcpAccess } from '@/components/welcome/useMcpAccess'
import { InitialLoadScreen } from './InitialLoadScreen'
import { ListToolbar } from './ListToolbar'
import { ProtectedLayout } from './ProtectedLayout'
import { SectionNavLayout, type SectionNavLink } from './SectionNavLayout'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

function LocaleToggle() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
    </div>
  )
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

function renderWithProviders(
  ui: ReactNode,
  {
    queryClient = makeQueryClient(),
    role = 'admin',
    authError = null,
    initialEntries = ['/'],
  }: {
    queryClient?: QueryClient
    role?: string
    authError?: Error | null
    initialEntries?: string[]
  } = {}
) {
  return render(
    <I18nProvider initialPreference="en">
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user: authError ? null : ({ id: 1, role } as UserResponse),
            isLoading: false,
            error: authError,
            logout: async () => {},
            refetch: () => {},
          }}
        >
          <MemoryRouter initialEntries={initialEntries}>
            <LocaleToggle />
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </I18nProvider>
  )
}

describe('SharedShellWidgets live en -> zh-CN -> en localization', () => {
  test('InitialLoadScreen, ListToolbar, SectionNavLayout, and ProtectedLayout switch live', () => {
    const navLinks: SectionNavLink[] = Array.from({ length: 8 }, (_, idx) => ({
      key: `page-${idx}`,
      title: `Page ${idx}`,
      to: `/sec/page-${idx}`,
      icon: Activity,
      active: idx === 0,
    }))

    function ControlledToolbar() {
      const [val, setVal] = useState('abc')
      return (
        <ListToolbar
          value={val}
          onChange={setVal}
          searchLabel="Filter items"
          placeholder="Search…"
        />
      )
    }

    const view = renderWithProviders(
      <>
        <InitialLoadScreen />
        <ControlledToolbar />
        <SectionNavLayout title="Analytics" links={navLinks}>
          <p>section-body</p>
        </SectionNavLayout>
      </>,
      { initialEntries: ['/sec/page-0?find=nomatch'] }
    )

    expect(view.getByLabelText('Loading application')).toBeTruthy()
    expect(view.getByLabelText('Clear filter items')).toBeTruthy()
    expect(view.getAllByPlaceholderText('Find a page…').length).toBeGreaterThan(
      0
    )
    expect(view.getAllByText('No matching pages.').length).toBeGreaterThan(0)

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByLabelText('正在加载应用')).toBeTruthy()
    expect(view.getByLabelText('清除filter items')).toBeTruthy()
    expect(view.getAllByPlaceholderText('查找页面…').length).toBeGreaterThan(0)
    expect(view.getAllByText('没有匹配的页面。').length).toBeGreaterThan(0)

    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByLabelText('Loading application')).toBeTruthy()
    expect(view.getByLabelText('Clear filter items')).toBeTruthy()
    expect(view.getAllByText('No matching pages.').length).toBeGreaterThan(0)
    view.unmount()

    const errorView = renderWithProviders(
      <ProtectedLayout>
        <p>secret</p>
      </ProtectedLayout>,
      { authError: new TypeError('Failed to fetch') }
    )
    expect(errorView.getByText('Cannot reach the server')).toBeTruthy()
    expect(errorView.getByText('Troubleshooting steps')).toBeTruthy()

    fireEvent.click(errorView.getByText('switch-zh'))
    expect(errorView.getByText('无法连接到服务器')).toBeTruthy()
    expect(errorView.getByText('排查步骤')).toBeTruthy()

    fireEvent.click(errorView.getByText('switch-en'))
    expect(errorView.getByText('Cannot reach the server')).toBeTruthy()
  })

  test('VisitorSparkline keeps hour-only granularity and switches locale live', () => {
    const sampleIso = '2026-09-17T15:30:00Z'
    const enHour = formatSparklineHour(sampleIso, 'en')
    const zhHour = formatSparklineHour(sampleIso, 'zh-CN')

    expect(enHour).toBe(
      new Intl.DateTimeFormat('en', { hour: 'numeric' }).format(
        new Date(sampleIso)
      )
    )
    expect(zhHour).toBe(
      new Intl.DateTimeFormat('zh-CN', { hour: 'numeric' }).format(
        new Date(sampleIso)
      )
    )
    expect(enHour).not.toContain(':30')
    expect(zhHour).not.toContain(':30')
    expect(formatSparklineHour('invalid', 'zh-CN')).toBe('')

    const view = renderWithProviders(
      <VisitorSparkline
        data={[
          { hour: '2026-09-17T14:00:00Z', count: 4 },
          { hour: sampleIso, count: 12 },
        ]}
      />
    )
    expect(view.container.querySelector('[data-chart]')).toBeTruthy()
    fireEvent.click(view.getByText('switch-zh'))
    expect(view.container.querySelector('[data-chart]')).toBeTruthy()
    fireEvent.click(view.getByText('switch-en'))
    expect(view.container.querySelector('[data-chart]')).toBeTruthy()
  })

  test('ProjectCard, projectHealthIndicator, ProjectCardMedia, and BackupAlertsButton switch live', async () => {
    const zhIndicator = projectHealthIndicator({
      health: {
        status: 'healthy',
        total_requests: 1200,
        total_errors: 3,
        error_rate: 0.3,
        avg_response_time_ms: 42.4,
      },
      t: zhT,
      locale: 'zh-CN',
    })
    expect(zhIndicator.label).toBe('健康')
    expect(zhIndicator.detail).toContain('过去 24 小时')
    expect(zhIndicator.detail).toContain('1,200 次请求')

    const project = {
      id: 1,
      name: 'Billing API',
      slug: 'billing-api',
      preset: null,
      last_deployment: '2026-09-02T12:00:00Z',
    } as unknown as ProjectResponse

    const queryClient = makeQueryClient()
    queryClient.setQueryData(listBackupAlertsOptions().queryKey, {
      alerts: [
        {
          id: 7,
          kind: 'overdue_schedule',
          severity: 'warning',
          schedule_id: 12,
          schedule_name: null,
          schedule_s3_source_id: 3,
          job_id: null,
          backup_id: null,
          backup_s3_source_id: null,
          message: 'Schedule missed window',
          opened_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        } satisfies BackupAlertResponse,
      ],
    })

    const view = renderWithProviders(
      <>
        <ProjectCard
          project={project}
          layout="wide"
          health={{
            project_id: 1,
            status: 'healthy',
            total_requests: 1234,
            total_errors: 1,
            error_rate: 0.1,
            avg_response_time_ms: 55,
            hourly_requests: [],
          }}
          analytics={{ unique_visitors: 420 }}
        />
        <ProjectCardMedia name="Payments Worker" />
        <BackupAlertsButton />
      </>,
      { queryClient }
    )

    expect(view.getByText('1,234')).toBeTruthy()
    expect(view.getByText('Healthy')).toBeTruthy()
    expect(view.getByLabelText('Billing API service image')).toBeTruthy()
    expect(view.getByLabelText('Payments Worker service image')).toBeTruthy()
    expect(view.getByLabelText('Backup alerts (1 open)')).toBeTruthy()

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByText('健康')).toBeTruthy()
    expect(view.getByLabelText('Billing API 服务图标')).toBeTruthy()
    expect(view.getByLabelText('Payments Worker 服务图标')).toBeTruthy()
    expect(view.getByLabelText('备份告警（1 条未解决）')).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByText('Healthy')).toBeTruthy()
    expect(view.getByLabelText('Billing API service image')).toBeTruthy()
    expect(view.getByLabelText('Payments Worker service image')).toBeTruthy()
    expect(view.getByLabelText('Backup alerts (1 open)')).toBeTruthy()
  })

  test('ClusterNetworkForm re-validates cross-field errors on locale switch without resetting draft', async () => {
    const status: ClusterNetworkStatus = {
      can_change: true,
      can_change_network_id: false,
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
    }

    const view = renderWithProviders(<ClusterNetworkForm status={status} />)
    const poolInput = view.getByLabelText('Pool CIDR') as HTMLInputElement
    const prefixInput = view.getByLabelText(
      'Per-node prefix'
    ) as HTMLInputElement

    // Trigger cross-field error: pool /24 is not shorter than per-node /24
    fireEvent.change(poolInput, { target: { value: '10.202.0.0/24' } })
    await view.findByText(
      "The per-node prefix must be longer than the pool's /24, such as /24."
    )

    // Switch to zh-CN: error re-validates in Chinese, draft input stays untouched
    fireEvent.click(view.getByText('switch-zh'))
    await view.findByText('单节点前缀长度必须长于地址池的 /24，例如 /24。')
    expect(poolInput.value).toBe('10.202.0.0/24')
    expect(prefixInput.value).toBe('24')
    expect(view.getByText('更改地址池')).toBeTruthy()

    // Switch back to en: error re-validates in English, draft still intact
    fireEvent.click(view.getByText('switch-en'))
    await view.findByText(
      "The per-node prefix must be longer than the pool's /24, such as /24."
    )
    expect(poolInput.value).toBe('10.202.0.0/24')

    // Verify pure TS helpers in zh-CN and direct Array.map single-arg safety
    expect(poolInputIssue('8.8.0.0/16', '24', zhT)?.message).toContain(
      'RFC 1918'
    )
    const sampleOverlayNode: ClusterNetworkNode = {
      id: 1,
      name: 'worker-1',
      overlay_network_name: 'temps0',
      compute_cidr: '10.202.0.0/24',
      overlay_status: 'ready',
      overlay_last_error: null,
      overlay_remediation: null,
      in_use: false,
      in_use_reason: null,
      occupied_ranges: [],
      vxlan_id_in_use: false,
    }
    expect([sampleOverlayNode].map(nodeOverlayStatus)[0]?.label).toBe(
      'Connected'
    )
    expect(formatNodeOverlayStatus(sampleOverlayNode, zhT).label).toBe('已连接')
    expect(networkIdChangedMessage({ from: 42, to: 99 }, zhT)).toContain('99')
  })

  test('ClaudeAppSetup and OtherAppSetup keep one-shot MCP key and untranslated config across language switches without re-requesting', async () => {
    let postApiKeysCount = 0
    const api = mockApi({
      'GET /settings': () => jsonResponse({ mcp_server: { enabled: true } }),
      'POST /api-keys': async (request) => {
        postApiKeysCount += 1
        const sent = (await request.json()) as { name?: string }
        return jsonResponse({
          id: 9,
          name: sent.name,
          key_prefix: 'tk_abc12',
          api_key: 'tk_abc12_secret',
          role_type: 'user',
          created_at: '2026-11-25T10:00:00Z',
        })
      },
    })

    function OtherHarness() {
      const [app, setApp] = useState<McpAppId>('vscode')
      return <OtherAppSetup appId={app} onAppChange={setApp} />
    }

    const otherView = renderWithProviders(<OtherHarness />)
    await otherView.findByText('First create a key, then copy the settings.')
    fireEvent.click(otherView.getByRole('button', { name: 'Create key' }))

    const enSettings = await otherView.findByLabelText('VS Code settings')
    expect(postApiKeysCount).toBe(1)
    expect(otherView.getByText('tk_abc12_secret')).toBeTruthy()
    const expectedJson = {
      servers: {
        webcasa: {
          type: 'http',
          url: `${window.location.origin}/mcp?write=1`,
          headers: { Authorization: 'Bearer tk_abc12_secret' },
        },
      },
    }
    expect(JSON.parse(enSettings.textContent ?? '')).toEqual(expectedJson)

    // Switch en -> zh-CN -> en: key stays visible, JSON config stays untouched, no second POST
    fireEvent.click(otherView.getByText('switch-zh'))
    const zhSettings = await otherView.findByLabelText('VS Code 配置')
    expect(otherView.getByText('tk_abc12_secret')).toBeTruthy()
    expect(JSON.parse(zhSettings.textContent ?? '')).toEqual(expectedJson)
    expect(postApiKeysCount).toBe(1)

    fireEvent.click(otherView.getByText('switch-en'))
    await otherView.findByLabelText('VS Code settings')
    expect(otherView.getByText('tk_abc12_secret')).toBeTruthy()
    expect(postApiKeysCount).toBe(1)
    otherView.unmount()

    // ClaudeAppSetup preserves created key across language switches without re-requesting
    const claudeView = renderWithProviders(<ClaudeAppSetup />)
    await claudeView.findByText('The MCP server is on.')
    fireEvent.click(claudeView.getByRole('button', { name: 'Create key' }))
    await claudeView.findByText('tk_abc12_secret')
    expect(postApiKeysCount).toBe(2)

    fireEvent.click(claudeView.getByText('switch-zh'))
    expect(claudeView.getByText('tk_abc12_secret')).toBeTruthy()
    expect(
      claudeView.getByRole('button', { name: '下载 webcasa.mcpb' })
    ).toBeTruthy()
    expect(postApiKeysCount).toBe(2)

    fireEvent.click(claudeView.getByText('switch-en'))
    expect(claudeView.getByText('tk_abc12_secret')).toBeTruthy()
    expect(
      claudeView.getByRole('button', { name: 'Download webcasa.mcpb' })
    ).toBeTruthy()
    expect(postApiKeysCount).toBe(2)
    api.restore()
  })

  test('useMcpAccess re-translates fallback client error on locale switch while keeping server detail verbatim', async () => {
    const api = mockApi({
      'GET /settings': () => jsonResponse({ mcp_server: { enabled: true } }),
      'POST /api-keys': () => jsonResponse({}, 500),
    })

    function Probe() {
      const mcp = useMcpAccess('cursor')
      return (
        <div>
          <button type="button" onClick={mcp.create}>
            trigger-create
          </button>
          <p data-testid="mcp-error">{mcp.errorMessage ?? ''}</p>
        </div>
      )
    }

    const view = renderWithProviders(<Probe />)
    fireEvent.click(view.getByText('trigger-create'))
    await waitFor(() =>
      expect(view.getByTestId('mcp-error').textContent).toBe(
        'Something went wrong. Try again.'
      )
    )

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByTestId('mcp-error').textContent).toBe('操作出错，请重试。')

    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByTestId('mcp-error').textContent).toBe(
      'Something went wrong. Try again.'
    )
    view.unmount()
    api.restore()

    const serverDetailApi = mockApi({
      'GET /settings': () => jsonResponse({ mcp_server: { enabled: true } }),
      'POST /api-keys': () =>
        jsonResponse({ detail: 'API key quota exceeded' }, 429),
    })
    const serverView = renderWithProviders(<Probe />)
    fireEvent.click(serverView.getByText('trigger-create'))
    await waitFor(() =>
      expect(serverView.getByTestId('mcp-error').textContent).toBe(
        'API key quota exceeded'
      )
    )
    fireEvent.click(serverView.getByText('switch-zh'))
    expect(serverView.getByTestId('mcp-error').textContent).toBe(
      'API key quota exceeded'
    )
    serverDetailApi.restore()
  })

  test('UpdateTokenDialog re-translates labels and client validation errors on locale switch without losing draft', async () => {
    const view = renderWithProviders(
      <UpdateTokenDialog
        connectionId={1}
        connectionName="acme-gh"
        open
        onOpenChange={() => {}}
      />
    )

    expect(document.body.textContent).toContain('Update access token')
    const tokenInput = document.body.querySelector(
      '#access_token'
    ) as HTMLInputElement
    fireEvent.change(tokenInput, { target: { value: 'short' } })
    fireEvent.submit(tokenInput.closest('form') as HTMLFormElement)
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Access token must be at least 10 characters'
      )
    )

    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(document.body.textContent).toContain('更新访问令牌')
    await waitFor(() =>
      expect(document.body.textContent).toContain('访问令牌至少需要 10 个字符')
    )
    expect(tokenInput.value).toBe('short')

    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(document.body.textContent).toContain('Update access token')
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Access token must be at least 10 characters'
      )
    )
    expect(tokenInput.value).toBe('short')
  })

  test('ConnectAgentPanel, FeatureMaturityBadge, SandboxSelect, TableColumnPicker, GitConnectionExpiredAlert, PublicCallbackUrl, and SignOutOfAppsCard switch live', async () => {
    const api = mockApi({
      'GET /settings': () =>
        jsonResponse({
          external_url: 'https://console.example.test',
          mcp_server: { enabled: false },
        }),
    })
    const queryClient = makeQueryClient()
    queryClient.setQueryData(getFeatureMaturityOptions().queryKey, [
      {
        key: 'ai-chat',
        maturity: 'beta',
        reason: 'API surface may evolve',
        docs_path: 'https://docs.web.casa/feature-maturity',
      },
    ])
    queryClient.setQueryData(getPublicIngressStatusOptions().queryKey, {
      configured: false,
      effective_url: '',
      source: 'external_url_fallback',
    })

    const view = renderWithProviders(
      <>
        <ConnectAgentPanel />
        <FeatureMaturityBadge featureKey="ai-chat" />
        <SandboxSelect
          value={null}
          onValueChange={() => {}}
          ariaLabel="Sandbox"
        />
        <TableColumnPicker
          options={[{ key: 'name', label: 'Name', required: true }]}
          visibleKeys={['name']}
          onChange={() => {}}
          onReset={() => {}}
        />
        <GitConnectionExpiredAlert />
        <PublicCallbackUrl path="/api/webhook/test" />
      </>,
      { queryClient }
    )

    // ConnectAgentPanel: UI and generated prompt both translate with locale
    const promptBefore = (await view.findByTestId('connect-agent-prompt'))
      .textContent
    expect(view.getByText('Paste this prompt into your agent')).toBeTruthy()
    expect(view.getByText('The MCP server is off')).toBeTruthy()

    // FeatureMaturityBadge, TableColumnPicker, GitConnectionExpiredAlert, PublicCallbackUrl
    expect(view.getByLabelText('Beta feature. Show details')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Columns' })).toBeTruthy()
    expect(view.getByText('Reconnect provider')).toBeTruthy()
    expect(view.getByText('No public callback URL is available.')).toBeTruthy()

    // Switch to zh-CN
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })
    expect(view.getByText('将此提示词粘贴到你的智能体中')).toBeTruthy()
    expect(view.getByText('MCP 服务器未开启')).toBeTruthy()
    expect(view.getByTestId('connect-agent-prompt').textContent).not.toBe(
      promptBefore
    )
    expect(view.getByTestId('connect-agent-prompt').textContent).toContain(
      'Web.Casa'
    )
    expect(view.getByLabelText('测试版功能。查看详情')).toBeTruthy()
    expect(view.getByRole('button', { name: '列' })).toBeTruthy()
    expect(view.getByText('重新连接提供商')).toBeTruthy()
    expect(view.getByText('没有可用的公网回调 URL。')).toBeTruthy()

    // Switch back to en
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(view.getByText('Paste this prompt into your agent')).toBeTruthy()
    expect(view.getByTestId('connect-agent-prompt').textContent).toBe(
      promptBefore
    )
    expect(view.getByLabelText('Beta feature. Show details')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Columns' })).toBeTruthy()
    expect(view.getByText('Reconnect provider')).toBeTruthy()
    api.restore()

    // SandboxSelect helpers keep ID, name, and destroyed filter intact while translating status
    const running = {
      id: 'sbx_run123456',
      name: 'scratchpad',
      status: 'running',
    } as SandboxInner
    const stopped = {
      id: 'sbx_stp123456',
      name: 'scratchpad',
      status: 'stopped',
    } as SandboxInner
    const destroyed = {
      id: 'sbx_dst123456',
      name: 'old',
      status: 'destroyed',
    } as SandboxInner
    expect(
      pickableSandboxes([running, stopped, destroyed]).map((s) => s.id)
    ).toEqual(['sbx_run123456', 'sbx_stp123456'])
    // Direct Array.map callback compatibility (index must never be called as t)
    expect([running, stopped].map(sandboxOptionLabel)).toEqual([
      'scratchpad · sbx_run123456',
      'scratchpad · sbx_stp123456 · stopped',
    ])
    expect(formatSandboxOptionLabel(stopped, zhT)).toBe(
      'scratchpad · sbx_stp123456 · 已停止'
    )
    expect(formatSandboxOptionLabel(running, zhT)).toBe(
      'scratchpad · sbx_run123456'
    )

    // SignOutOfAppsCard helper in en and zh-CN
    expect(signedOutMessage(0, zhT, 'zh-CN')).toBe('你未在任何应用中登录。')
    expect(signedOutMessage(1, zhT, 'zh-CN')).toBe('已退出 1 个应用会话。')
    expect(signedOutMessage(3, zhT, 'zh-CN')).toBe('已退出 3 个应用会话。')
  })

  test('InitialLoadScreen honors stored zh-CN preference when mounted under entry I18nProvider', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN')
    const view = render(
      <I18nProvider>
        <InitialLoadScreen />
      </I18nProvider>
    )
    expect(view.getByRole('status').getAttribute('aria-label')).toBe(
      '正在加载应用'
    )
  })

  test('ProjectCard external, compact, and dense layouts switch live across en <-> zh-CN', () => {
    const externalProject = {
      id: 201,
      name: 'Docs Site',
      slug: 'docs-site',
      source_type: 'external',
      hosting: 'external',
      preset: null,
      last_deployment: null,
    } as unknown as ProjectResponse
    const compactProject = {
      id: 202,
      name: 'API Gateway',
      slug: 'api-gateway',
      source_type: 'git',
      preset: 'nextjs',
      last_deployment: null,
      project_type: 'service',
      template_slug: 'gateway',
      service_template_version: '1.2.0',
    } as unknown as ProjectResponse

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleToggle />
        <MemoryRouter>
          <ProjectCard project={externalProject} analyticsError />
          <ProjectCard
            project={compactProject}
            layout="compact"
            analytics={{ unique_visitors: 12 }}
            health={{
              project_id: 202,
              status: 'healthy',
              total_requests: 50,
              total_errors: 0,
              error_rate: 0,
              avg_response_time_ms: 15,
              hourly_requests: [],
            }}
          />
          <ProjectCard
            project={externalProject}
            layout="dense"
            analyticsError
            healthError
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByText('Analytics unavailable')).toBeTruthy()
    expect(view.getByText('Latest deployment')).toBeTruthy()
    expect(view.getByText('Monitored')).toBeTruthy()
    expect(view.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(2)
    expect(
      view.getByLabelText('API request traffic over the last 24 hours')
    ).toBeTruthy()

    fireEvent.click(view.getByText('switch-zh'))
    expect(view.getByText('分析数据不可用')).toBeTruthy()
    expect(view.getByText('最近部署')).toBeTruthy()
    expect(view.getByText('仅监控')).toBeTruthy()
    expect(view.getAllByText('不可用').length).toBeGreaterThanOrEqual(2)
    expect(view.getByText('服务模板')).toBeTruthy()
    expect(view.getByLabelText('过去 24 小时 API 请求流量')).toBeTruthy()
    expect(view.getByLabelText('过去 24 小时访客')).toBeTruthy()

    fireEvent.click(view.getByText('switch-en'))
    expect(view.getByText('Analytics unavailable')).toBeTruthy()
    expect(view.getByText('Monitored')).toBeTruthy()
  })
})
