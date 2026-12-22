// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, it } from 'bun:test'
import type { HostFacts } from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'
import { busyPorts, hostRows } from './host'

const enT: TranslateFn = (key, vars) => translate('en', key, vars)
const zhT: TranslateFn = (key, vars) => translate('zh-CN', key, vars)

function baseFacts(overrides: Partial<HostFacts> = {}): HostFacts {
  return {
    cpu_cores: 2,
    memory: {
      total_bytes: 4 * 1024 ** 3,
      available_bytes: 2 * 1024 ** 3,
    },
    disk: {
      total_bytes: 50 * 1024 ** 3,
      available_bytes: 30 * 1024 ** 3,
      mount_point: '/',
    },
    docker: {
      running: true,
      version: '27.0.0',
      error: null,
    },
    ports: [
      { port: 80, holder: 'free' },
      { port: 443, holder: 'free' },
    ],
    public_ip: '203.0.113.10',
    inbound: {
      checked: false,
      note: 'Not checked from the internet.',
    },
    tailscale: {
      running: false,
      magic_dns: false,
      ip: null,
      machine: null,
      tailnet: null,
      note: null,
    },
    swap_total_bytes: 0,
    tls_listener_enabled: true,
    local_workloads_enabled: true,
    ...overrides,
  }
}

describe('hostRows TLS listener warning', () => {
  it('warns concisely when ports are free but tls_listener_enabled is false', () => {
    const facts = baseFacts({ tls_listener_enabled: false })
    expect(busyPorts(facts)).toEqual([])

    const enRows = hostRows(facts, enT)
    const portsEn = enRows.find((r) => r.label === 'Ports 80 and 443')
    expect(portsEn?.tone).toBe('warning')
    expect(portsEn?.value).toBe('free, but TLS listener is disabled (HTTP only)')
    expect(portsEn?.note).toBe(
      enT('welcome.host.portsRowTlsDisabledShort')
    )
    expect(portsEn?.note).not.toBe(
      enT('welcome.host.tlsListenerDisabledNote')
    )

    const zhRows = hostRows(facts, zhT)
    const portsZh = zhRows.find((r) => r.label === '80 和 443 端口')
    expect(portsZh?.tone).toBe('warning')
    expect(portsZh?.note).toBe(
      zhT('welcome.host.portsRowTlsDisabledShort')
    )
    expect(portsZh?.note).not.toBe(
      zhT('welcome.host.tlsListenerDisabledNote')
    )
  })

  it('keeps free ports non-warning when tls_listener_enabled is true', () => {
    const enabledRows = hostRows(baseFacts({ tls_listener_enabled: true }), enT)
    expect(
      enabledRows.find((r) => r.label === 'Ports 80 and 443')?.tone
    ).toBeUndefined()
  })

  it('warns about both busy ports and disabled TLS without duplicating the callout', () => {
    const facts = baseFacts({
      tls_listener_enabled: false,
      ports: [
        { port: 80, holder: 'other' },
        { port: 443, holder: 'free' },
      ],
    })
    expect(busyPorts(facts)).toEqual([80])

    const rows = hostRows(facts, enT)
    const ports = rows.find((r) => r.label === 'Ports 80 and 443')
    expect(ports?.tone).toBe('warning')
    expect(ports?.value).toBe('80 in use by another program')
    expect(ports?.note).toContain(enT('welcome.host.portsInUseNote'))
    expect(ports?.note).toContain(enT('welcome.host.portsRowTlsDisabledShort'))
    expect(ports?.note).not.toContain('Automatic HTTPS and HTTP-01')

    const callout = enT('welcome.host.tlsListenerDisabledWithBusyNote', {
      ports: '80',
    })
    expect(callout).toContain('Ports 80 are in use')
    expect(callout).toContain('--tls-address')
    expect(callout).not.toContain('Ports 80 and 443 are free')
  })
})

describe('hostRows pure control-plane mode', () => {
  it('renders Docker row with ok tone when local_workloads_enabled is false and docker is not running', () => {
    const facts = baseFacts({
      local_workloads_enabled: false,
      docker: {
        running: false,
        version: null,
        error: 'Docker socket unavailable',
      },
    })

    const enRows = hostRows(facts, enT)
    const dockerEn = enRows.find((r) => r.label === 'Docker')
    expect(dockerEn?.tone).toBe('ok')
    expect(dockerEn?.value).toBe('Not required (control-plane mode)')
    expect(dockerEn?.note).toContain('SSH servers')

    const zhRows = hostRows(facts, zhT)
    const dockerZh = zhRows.find((r) => r.label === 'Docker')
    expect(dockerZh?.tone).toBe('ok')
    expect(dockerZh?.value).toBe('无需本地 Docker（纯控制面模式）')
    expect(dockerZh?.note).toContain('SSH')
  })

  it('keeps Docker row as error when local_workloads_enabled is true and docker is not running', () => {
    const facts = baseFacts({
      local_workloads_enabled: true,
      docker: {
        running: false,
        version: null,
        error: 'Docker daemon is not running',
      },
    })

    const enRows = hostRows(facts, enT)
    const dockerEn = enRows.find((r) => r.label === 'Docker')
    expect(dockerEn?.tone).toBe('error')
    expect(dockerEn?.value).toBe('not reachable')
    expect(dockerEn?.note).toBe('Docker daemon is not running')
  })
})
