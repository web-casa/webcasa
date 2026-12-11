// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { WireguardMeshStatusResponse } from '@/api/client/types.gen'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { workerJoinScript } from '@/lib/worker-join-script'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import { AddWorkerNode } from './AddWorkerNode'
import { SshEnrollNode } from './SshEnrollNode'
import { MeshConnectionBadge, WorkerJoinGuide } from './WorkerJoinGuide'
import {
  ForceJoinOption,
  WorkerJoinScript,
  WorkerOsChoice,
} from './WorkerJoinScript'

installBrowserWindow()

afterEach(() => {
  cleanup()
  restoreAllMockApis()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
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

function renderWithProviders(
  children: ReactNode,
  initialPreference: 'en' | 'zh-CN' = 'en'
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <I18nProvider initialPreference={initialPreference}>
          <LocaleSwitcher />
          {children}
        </I18nProvider>
      </QueryClientProvider>
    </MemoryRouter>
  )
}

const READY_MESH: WireguardMeshStatusResponse = {
  state: 'ready',
  cidr: '10.201.0.0/16',
  pool_cidr: '10.201.0.0/16',
  listen_port: 51820,
  join_url: 'https://cp.example.com',
  can_enable: false,
  can_disable: false,
  ca_rotation_required: false,
  enable_command: 'temps mesh enable',
  control_plane: {
    address: '10.201.0.1',
    endpoint: '203.0.113.10:51820',
    endpoint_is_private: false,
  },
  hub: { target: { kind: 'control_plane' }, name: 'control plane' },
  nodes: [],
  links: [],
}

describe('WorkerJoinScript i18n', () => {
  test('switches OS choice, force option, and script copy live while keeping commands verbatim', () => {
    const linuxScript = workerJoinScript({
      url: 'https://cp.example.com',
      token: 'tk_verbatim_1',
      install: { kind: 'release', tag: 'v0.1.0-beta.62' },
      joinFlags: ' --ingress delegated',
      force: true,
      os: 'linux',
    })
    const macScript = workerJoinScript({
      url: 'https://cp.example.com',
      token: 'tk_verbatim_2',
      install: { kind: 'nightly', after: 'v0.1.0-beta.61' },
      joinFlags: ' --ingress delegated',
      os: 'macos',
    })

    const view = renderWithProviders(
      <div>
        <WorkerOsChoice value="linux" onChange={() => {}} />
        <ForceJoinOption checked onChange={() => {}} />
        <WorkerJoinScript {...linuxScript} os="linux" />
        <WorkerJoinScript {...macScript} os="macos" />
      </div>,
      'en'
    )

    expect(view.container.textContent).toContain(
      'What does the new machine run?'
    )
    expect(view.container.textContent).toContain(
      'The old cluster loses this worker'
    )
    expect(view.container.textContent).toContain(
      'Installs v0.1.0-beta.62, the version this server runs'
    )

    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(view.container.textContent).toContain('新机器运行什么系统？')
    expect(view.container.textContent).toContain('旧集群将失去该工作节点')
    expect(view.container.textContent).toContain(
      '将安装 v0.1.0-beta.62（与当前服务器运行的同一版本）'
    )
    expect(view.container.textContent).toContain(
      '请在 Mac 的终端中以当前用户身份粘贴运行'
    )
    expect(view.container.textContent).not.toContain(
      'What does the new machine run?'
    )

    const pres = Array.from(view.container.querySelectorAll('pre')).map(
      (el) => el.textContent
    )
    expect(pres[0]).toBe(linuxScript.command)
    expect(pres[1]).toBe(macScript.command)

    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })
    expect(view.container.textContent).toContain(
      'What does the new machine run?'
    )
    const presAfterEn = Array.from(view.container.querySelectorAll('pre')).map(
      (el) => el.textContent
    )
    expect(presAfterEn[0]).toBe(linuxScript.command)
    expect(presAfterEn[1]).toBe(macScript.command)
  })
})

describe('AddWorkerNode i18n', () => {
  test('preserves minted token and avoids duplicate mint calls across live locale switches, while keeping "Create another" reset semantics', async () => {
    let mintCalls = 0
    mockApi({
      'GET /nodes/wireguard': () => jsonResponse(READY_MESH),
      'GET /settings/cluster-network': () =>
        jsonResponse({
          can_change: false,
          change_blocked_by: [],
          compute_pool_cidr: '10.205.0.0/16',
          default_compute_pool_cidr: '10.205.0.0/16',
          mesh_enabled: true,
          mesh_pool_cidr: '10.201.0.0/16',
          nodes: [],
          overlay_network_name: 'temps',
          pool_confirmed: true,
          subnet_prefix_len: 24,
          control_plane: {},
        }),
      'GET /internal/nodes': () => jsonResponse({ nodes: [] }),
      'GET /settings/update': () =>
        jsonResponse({
          current_version: 'v0.1.0-beta.62',
          phase: 'idle',
        }),
      'POST /settings/enrollment-tokens': () => {
        mintCalls += 1
        return jsonResponse({
          id: mintCalls,
          token: `tk_enroll_${mintCalls}`,
          expires_at: '2099-01-01T00:00:00Z',
          max_uses: 1,
          message: 'minted',
        })
      },
    })

    const view = renderWithProviders(<AddWorkerNode otherWays={null} />, 'en')

    const forceCheckbox = await screen.findByRole('checkbox', {
      name: /already a worker of another Web.Casa cluster/,
    })
    fireEvent.click(forceCheckbox)
    fireEvent.click(screen.getByRole('button', { name: 'Create join command' }))

    await waitFor(() => {
      expect(view.container.querySelector('pre')?.textContent).toContain(
        'tk_enroll_1 --ingress delegated --force'
      )
    })
    expect(mintCalls).toBe(1)

    // Mid-flow switch to zh-CN: token & --force survive, no duplicate mint call.
    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(view.container.textContent).toContain('添加工作节点')
    expect(view.container.textContent).toContain('容器地址段')
    expect(view.container.textContent).toContain('正在等待机器连接…')
    expect(view.container.textContent).toContain(
      '通过此方式加入的工作节点将经由网格中继节点（当前服务器）互相通信。'
    )
    expect(view.container.querySelector('pre')?.textContent).toContain(
      'tk_enroll_1 --ingress delegated --force'
    )
    expect(mintCalls).toBe(1)

    // Selecting Mac shows localized unavailability from worker-ingress helper.
    fireEvent.click(screen.getByRole('radio', { name: /^Mac/ }))
    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '不支持 Mac：其代理以当前用户身份运行，无法监听 80 和 443 端口'
      )
    })

    // "重新生成一条" intentionally resets --force and mints a second token.
    fireEvent.click(screen.getByRole('button', { name: '重新生成一条' }))
    await waitFor(() => {
      expect(view.container.querySelector('pre')?.textContent).toContain(
        'tk_enroll_2 --ingress delegated'
      )
    })
    expect(view.container.querySelector('pre')?.textContent).not.toContain(
      '--force'
    )
    expect(mintCalls).toBe(2)
  })
})

describe('WorkerJoinGuide i18n', () => {
  test('preserves one-time pairing command across locale switches without re-requesting and localizes MeshConnectionBadge', async () => {
    let createCalls = 0
    const pairingCommand = [
      ' (set -o pipefail; curl -fsSL https://temps.sh/install.sh | sudo -H bash -s -- v0.1.0-beta.60) && \\',
      "printf '%s\\n' 'tpair1.keepme' | sudo -H /root/.temps/bin/temps join --pair - && \\",
      'sudo -H /root/.temps/bin/temps agent service install',
    ].join('\n')
    const pairing = {
      id: 9,
      name: 'edge-worker',
      node_endpoint: '203.0.113.20:51820',
      mesh_address: '10.201.0.2',
      status: 'waiting',
      last_error: null,
      last_rejection: null,
      last_attempt_at: null,
      expires_at: '2099-01-01T00:00:00Z',
      node_id: null,
      created_at: '2026-11-06T08:00:00Z',
    }

    mockApi({
      'GET /nodes/wireguard': () =>
        jsonResponse({
          ...READY_MESH,
          join_url: 'http://localhost:8080',
          control_plane: {
            address: '10.201.0.1',
            endpoint: null,
            endpoint_is_private: false,
          },
        }),
      'GET /nodes/pairings': () => jsonResponse({ pairings: [pairing] }),
      'POST /nodes/pairings': () => {
        createCalls += 1
        return jsonResponse({ pairing, join_command: pairingCommand }, 201)
      },
      'GET /settings/update': () =>
        jsonResponse({ current_version: 'v0.1.0-beta.60', phase: 'idle' }),
    })

    const view = renderWithProviders(
      <div>
        <WorkerJoinGuide token="tk_join" />
        <MeshConnectionBadge
          connection="stale"
          address="10.201.0.2"
          checks={[
            {
              label: 'UDP 51820',
              status: 'fail',
              detail: 'no handshake',
              fix: 'Open `UDP 51820`',
            },
            {
              label: 'Clock',
              status: 'warn',
              detail: 'skewed',
              fix: null,
            },
          ]}
        />
      </div>,
      'en'
    )

    fireEvent.change(await screen.findByLabelText('Worker public IP'), {
      target: { value: '203.0.113.20' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create pairing' }))

    await waitFor(() => {
      expect(view.container.querySelector('pre')?.textContent).toBe(
        pairingCommand
      )
    })
    expect(createCalls).toBe(1)
    expect(view.container.textContent).toContain('2 things to fix')

    // Switch to zh-CN mid-flow: pairing command stays verbatim, no new POST.
    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(view.container.textContent).toContain('如何添加工作节点')
    expect(view.container.textContent).toContain('在 edge-worker 上运行此命令')
    expect(view.container.textContent).toContain('等待节点响应')
    expect(view.container.textContent).toContain('进行中的配对')
    expect(view.container.textContent).toContain('连接已过期')
    expect(view.container.textContent).toContain('2 项需要修复')
    expect(view.container.querySelector('pre')?.textContent).toBe(
      pairingCommand
    )
    expect(createCalls).toBe(1)
  })
})

describe('SshEnrollNode i18n', () => {
  test('preserves draft inputs and dynamic port validation across locale switches, clears secrets on submit, and maps canonical SSH steps cleanly', async () => {
    const enrollmentState = {
      id: 42,
      name: 'prod-eu-1',
      ssh_user: 'root',
      ssh_address: '203.0.113.42:2222',
      status: 'running',
      step: 'installing temps',
      agent_mode: null,
      error: null,
      log: 'downloading binary...',
    }

    mockApi({
      'POST /nodes/ssh/host-key': () =>
        jsonResponse({
          address: '203.0.113.42:2222',
          algorithm: 'ssh-ed25519',
          fingerprint: 'SHA256:AbCdEf123456',
        }),
      'POST /nodes/ssh/enrollments': () =>
        jsonResponse({ id: 42, status: 'running' }, 201),
      'GET /nodes/ssh/enrollments/42': () => jsonResponse(enrollmentState),
      'GET /nodes/ssh/enrollments': () =>
        jsonResponse({
          enrollments: [
            {
              id: 7,
              name: 'old-worker',
              ssh_address: '203.0.113.7:22',
              status: 'succeeded',
              step: 'done',
              agent_mode: 'detached',
            },
          ],
        }),
    })

    const view = renderWithProviders(<SshEnrollNode mesh={READY_MESH} />, 'en')

    // Populate draft fields + invalid port to test non-frozen client validation.
    const hostInput = screen.getByLabelText('Server') as HTMLInputElement
    const portInput = screen.getByLabelText('Port') as HTMLInputElement
    const passwordInput = screen.getByPlaceholderText(
      'Password for root'
    ) as HTMLInputElement

    fireEvent.change(hostInput, { target: { value: '203.0.113.42' } })
    fireEvent.change(portInput, { target: { value: '99999' } })
    fireEvent.change(passwordInput, { target: { value: 'super-secret-pw' } })

    expect(view.container.textContent).toContain(
      'The port must be between 1 and 65535'
    )

    // Switch to zh-CN: draft values remain intact & port error re-derives in zh-CN.
    act(() => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect((screen.getByLabelText('服务器') as HTMLInputElement).value).toBe(
      '203.0.113.42'
    )
    expect((screen.getByLabelText('端口') as HTMLInputElement).value).toBe(
      '99999'
    )
    expect(
      (screen.getByPlaceholderText('root 的登录密码') as HTMLInputElement).value
    ).toBe('super-secret-pw')
    expect(view.container.textContent).toContain('端口必须在 1 到 65535 之间')
    await waitFor(() => {
      expect(view.container.textContent).toContain('最近通过 SSH 添加')
    })
    expect(view.container.textContent).toContain('已添加（无系统服务）')

    // Fix port, probe host key, and verify fingerprint & command stay verbatim.
    fireEvent.change(screen.getByLabelText('端口'), {
      target: { value: '2222' },
    })
    fireEvent.click(screen.getByRole('button', { name: '检查主机密钥' }))

    await waitFor(() => {
      expect(view.container.textContent).toContain('SHA256:AbCdEf123456')
    })
    expect(view.container.textContent).toContain(
      '203.0.113.42:2222 提供的 ssh-ed25519 主机密钥如下：'
    )
    expect(view.container.textContent).toContain(
      'ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub'
    )

    // Confirm and start enrollment -> secrets cleared, canonical step matched!
    fireEvent.click(
      screen.getByRole('button', { name: '确认匹配并添加服务器' })
    )

    await waitFor(() => {
      expect(view.container.textContent).toContain('正在安装 Web.Casa')
    })

    // Secrets must be cleared after enrollment creation succeeds.
    expect(
      (screen.getByPlaceholderText('root 的登录密码') as HTMLInputElement).value
    ).toBe('')

    // Verify canonical SSH_ENROLLMENT_STEPS matching works in zh-CN:
    // index 3 ('installing temps') is current (highlighted text-foreground),
    // earlier 3 steps (connecting, authenticating, checking the server) are done.
    const stepItems = Array.from(view.container.querySelectorAll('ol li'))
    expect(stepItems).toHaveLength(7)
    expect(stepItems[0].textContent).toBe('正在连接')
    expect(stepItems[1].textContent).toBe('正在认证')
    expect(stepItems[2].textContent).toBe('正在检查服务器')
    expect(stepItems[3].textContent).toBe('正在安装 Web.Casa')
    expect(stepItems[3].querySelector('span')?.className).toContain(
      'text-foreground'
    )
    expect(stepItems[4].textContent).toBe('正在配对')
    expect(stepItems[5].textContent).toBe('正在启动代理')
    expect(stepItems[6].textContent).toBe('正在等待首次心跳')

    // Switch back to en while enrollment is in progress: enrollment stays mounted & switches to English labels.
    act(() => {
      fireEvent.click(view.getByText('switch-en'))
    })
    const enSteps = Array.from(view.container.querySelectorAll('ol li'))
    expect(enSteps[3].textContent).toBe('installing Web.Casa')
    expect(enSteps[3].querySelector('span')?.className).toContain(
      'text-foreground'
    )
  })

  test('renders succeeded (systemd and detached) and failed states with localized titles and verbatim server error', async () => {
    const enrollments: Record<
      number,
      {
        id: number
        name: string
        ssh_user: string
        ssh_address: string
        status: string
        step: string
        agent_mode: string | null
        error: string | null
        log: string
      }
    > = {
      1: {
        id: 1,
        name: 'worker-ok',
        ssh_user: 'root',
        ssh_address: '203.0.113.1:22',
        status: 'succeeded',
        step: 'done',
        agent_mode: 'systemd',
        error: null,
        log: '',
      },
      2: {
        id: 2,
        name: 'worker-fail',
        ssh_user: 'root',
        ssh_address: '203.0.113.2:22',
        status: 'failed',
        step: 'authenticating',
        agent_mode: null,
        error: 'ssh: handshake failed: auth refused',
        log: '',
      },
      3: {
        id: 3,
        name: 'worker-detached',
        ssh_user: 'root',
        ssh_address: '203.0.113.3:22',
        status: 'succeeded',
        step: 'done',
        agent_mode: 'detached',
        error: null,
        log: '',
      },
    }

    mockApi({
      'GET /nodes/ssh/enrollments': () =>
        jsonResponse({
          enrollments: [
            {
              id: 1,
              name: 'worker-ok',
              ssh_address: '203.0.113.1:22',
              status: 'succeeded',
              step: 'done',
              agent_mode: 'systemd',
            },
            {
              id: 2,
              name: 'worker-fail',
              ssh_address: '203.0.113.2:22',
              status: 'failed',
              step: 'authenticating',
              agent_mode: null,
            },
            {
              id: 3,
              name: 'worker-detached',
              ssh_address: '203.0.113.3:22',
              status: 'succeeded',
              step: 'done',
              agent_mode: 'detached',
            },
          ],
        }),
      'GET /nodes/ssh/enrollments/1': () => jsonResponse(enrollments[1]),
      'GET /nodes/ssh/enrollments/2': () => jsonResponse(enrollments[2]),
      'GET /nodes/ssh/enrollments/3': () => jsonResponse(enrollments[3]),
    })

    const view = renderWithProviders(
      <SshEnrollNode mesh={READY_MESH} />,
      'zh-CN'
    )

    fireEvent.click(await screen.findByText('worker-ok'))
    await waitFor(() => {
      expect(view.container.textContent).toContain('已添加 worker-ok')
    })
    expect(view.container.textContent).toContain('webcasa-agent.service')

    fireEvent.click(screen.getByText('worker-detached'))
    await waitFor(() => {
      expect(view.container.textContent).toContain('已添加 worker-detached')
    })
    expect(view.container.textContent).toContain('该服务器未安装 systemd')
    expect(view.container.textContent).toContain('webcasa agent')

    fireEvent.click(screen.getByText('worker-fail'))
    await waitFor(() => {
      expect(view.container.textContent).toContain('添加 worker-fail 失败')
    })
    expect(view.container.textContent).toContain(
      'ssh: handshake failed: auth refused'
    )
  })
})
