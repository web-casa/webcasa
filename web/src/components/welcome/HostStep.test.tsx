// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { HostFacts } from '@/api/client/types.gen'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { HostStep } from './HostStep'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

function makeFacts(overrides: Partial<HostFacts> = {}): HostFacts {
  return {
    cpu_cores: 2,
    memory: { total_bytes: 4 * 1024 ** 3, available_bytes: 2 * 1024 ** 3 },
    disk: {
      total_bytes: 50 * 1024 ** 3,
      available_bytes: 30 * 1024 ** 3,
      mount_point: '/',
    },
    docker: { running: false, version: null, error: 'Docker unavailable' },
    ports: [
      { port: 80, holder: 'free' },
      { port: 443, holder: 'free' },
    ],
    public_ip: '203.0.113.10',
    inbound: { checked: false, note: 'Not checked.' },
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
    local_workloads_enabled: false,
    ...overrides,
  }
}

describe('HostStep', () => {
  it('enables Continue and shows control-plane Callout with /servers/ssh link when local_workloads_enabled is false', () => {
    const onContinue = mock(() => {})
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <HostStep
            facts={makeFacts({ local_workloads_enabled: false })}
            isPending={false}
            error={null}
            onRecheck={() => {}}
            rechecking={false}
            onContinue={onContinue}
            saving={false}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByText('Running in pure control-plane mode')).toBeTruthy()
    expect(view.getByText('Not required (control-plane mode)')).toBeTruthy()
    const sshLink = view.getByRole('link', { name: 'Add SSH server' })
    expect(sshLink.getAttribute('href')).toBe('/servers/ssh')

    const continueBtn = view.getByRole('button', { name: 'Continue' })
    expect(continueBtn.getAttribute('aria-disabled')).toBeNull()
    fireEvent.click(continueBtn)
    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('blocks Continue when local_workloads_enabled is true and Docker is not running', () => {
    const onContinue = mock(() => {})
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <HostStep
            facts={makeFacts({ local_workloads_enabled: true })}
            isPending={false}
            error={null}
            onRecheck={() => {}}
            rechecking={false}
            onContinue={onContinue}
            saving={false}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.queryByText('Running in pure control-plane mode')).toBeNull()
    expect(view.getByText('not reachable')).toBeTruthy()

    const continueBtn = view.getByRole('button', { name: 'Continue' })
    expect(continueBtn.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(continueBtn)
    expect(onContinue).toHaveBeenCalledTimes(0)
  })
})
