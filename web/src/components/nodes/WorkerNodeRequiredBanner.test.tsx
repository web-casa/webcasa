// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import {
  WorkerNodeRequiredAlert,
  WorkerNodeRequiredBanner,
} from './WorkerNodeRequiredBanner'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

describe('WorkerNodeRequiredBanner', () => {
  it('renders calm informational alert on apps context when SSH servers exist', async () => {
    const api = mockApi({
      'GET /nodes/capability': () =>
        jsonResponse({
          schedulable: false,
          local_workloads: false,
          worker_count: 0,
          can_manage_nodes: true,
          ssh_servers_count: 2,
          can_manage_ssh_servers: true,
          reason: 'No worker nodes',
          setup_path: '/settings/nodes',
        }),
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={makeClient()}>
            <MemoryRouter>
              <WorkerNodeRequiredBanner context="apps" />
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      )

      await waitFor(() => {
        expect(view.getByText('Deploying via SSH servers')).toBeTruthy()
      })
      expect(
        view.getByText(
          'Deploying apps via 2 SSH server(s). Managed databases and Git source builds require a worker node.'
        )
      ).toBeTruthy()
      expect(
        view.getByRole('link', { name: 'Manage SSH servers' }).getAttribute('href')
      ).toBe('/servers/ssh')
      expect(
        view.getByRole('link', { name: 'Add worker node' }).getAttribute('href')
      ).toBe('/settings/nodes')
    } finally {
      api.restore()
    }
  })

  it('shows both Add SSH server and Add worker node actions on apps context when no SSH servers exist', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <WorkerNodeRequiredAlert
            context="apps"
            sshServersCount={0}
            canManageNodes={true}
            canManageSsh={true}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByText('No worker node connected')).toBeTruthy()
    expect(
      view.getByRole('link', { name: 'Add SSH server' }).getAttribute('href')
    ).toBe('/servers/ssh')
    expect(
      view.getByRole('link', { name: 'Add worker node' }).getAttribute('href')
    ).toBe('/settings/nodes')
  })

  it('keeps warning alert on databases context and notes existing SSH servers do not host managed databases', () => {
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <MemoryRouter>
          <WorkerNodeRequiredAlert
            context="databases"
            sshServersCount={3}
            canManageNodes={true}
            canManageSsh={true}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByText('托管数据库需要工作节点')).toBeTruthy()
    expect(
      view.getByText(
        '当前已连接的 3 台 SSH 服务器可用于应用部署，但托管数据库仍需本机 Docker 或工作节点。'
      )
    ).toBeTruthy()
    expect(
      view.getByRole('link', { name: '添加工作节点' }).getAttribute('href')
    ).toBe('/settings/nodes')
    expect(
      view.getByRole('link', { name: '管理 SSH 服务器' }).getAttribute('href')
    ).toBe('/servers/ssh')
  })

  it('hides management links and shows ask-admin copy when user lacks both permissions', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <WorkerNodeRequiredAlert
            context="apps"
            sshServersCount={0}
            canManageNodes={false}
            canManageSsh={false}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(
      view.getByText('Ask an administrator to add a worker node or SSH server.')
    ).toBeTruthy()
    expect(view.queryByRole('link', { name: 'Add SSH server' })).toBeNull()
    expect(view.queryByRole('link', { name: 'Add worker node' })).toBeNull()
  })

  it('shows ask-admin copy on apps context with SSH servers when user lacks both permissions', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <WorkerNodeRequiredAlert
            context="apps"
            sshServersCount={2}
            canManageNodes={false}
            canManageSsh={false}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(view.getByText('Deploying via SSH servers')).toBeTruthy()
    expect(
      view.getByText('Ask an administrator to add a worker node or SSH server.')
    ).toBeTruthy()
    expect(view.queryByRole('link', { name: 'Manage SSH servers' })).toBeNull()
    expect(view.queryByRole('link', { name: 'Add worker node' })).toBeNull()
    expect(view.getByRole('link', { name: 'Learn how' })).toBeTruthy()
  })

  it('shows ask-admin copy on databases context when user lacks worker node permission even with SSH permission', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <MemoryRouter>
          <WorkerNodeRequiredAlert
            context="databases"
            sshServersCount={1}
            canManageNodes={false}
            canManageSsh={true}
          />
        </MemoryRouter>
      </I18nProvider>
    )

    expect(
      view.getByText('Ask an administrator to add a worker node or SSH server.')
    ).toBeTruthy()
    expect(view.queryByRole('link', { name: 'Add worker node' })).toBeNull()
    expect(
      view.getByRole('link', { name: 'Manage SSH servers' }).getAttribute('href')
    ).toBe('/servers/ssh')
  })
})
