// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { client } from '@/api/client/client.gen'
import type { DeploymentRestorePlanResponse } from '@/api/client'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { RollbackConfirmDialog } from './RollbackConfirmDialog'

installBrowserWindow()

const originalGet = client.get.bind(client)

afterEach(() => {
  cleanup()
  client.get = originalGet
})

function renderDialog(
  props: Partial<React.ComponentProps<typeof RollbackConfirmDialog>> = {}
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onConfirm = props.onConfirm ?? mock(() => {})
  const onOpenChange = props.onOpenChange ?? mock(() => {})
  const view = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialPreference="en">
        <RollbackConfirmDialog
          open={true}
          onOpenChange={onOpenChange}
          projectId={7}
          deployment={{ id: 42, environmentName: 'production', pinned: false }}
          onConfirm={onConfirm}
          {...props}
        />
      </I18nProvider>
    </QueryClientProvider>
  )
  return { view, onConfirm }
}

describe('RollbackConfirmDialog', () => {
  test('enables confirm and calls onConfirm for verified local reuse_image plan', async () => {
    const plan: DeploymentRestorePlanResponse = {
      project_id: 7,
      deployment_id: 42,
      can_rollback: true,
      strategy: 'reuse_image',
      availability: 'verified',
      target_kind: 'local',
      requires_rebuild: false,
      pinned: true,
      image_name: 'temps-app:42',
      commit_sha: 'abcdef1234567890',
      checked_at: '2026-12-09T00:00:00Z',
    }
    client.get = mock(async () => ({ data: plan })) as typeof client.get

    const { view, onConfirm } = renderDialog()

    await waitFor(() => {
      expect(view.getByText('Reuse built image')).toBeTruthy()
      expect(view.getByText('Verified locally')).toBeTruthy()
      expect(view.getByText('Pinned')).toBeTruthy()
    })

    const confirmBtn = view.getByRole('button', {
      name: 'Confirm rollback',
    }) as HTMLButtonElement
    expect(confirmBtn.disabled).toBe(false)
    fireEvent.click(confirmBtn)
    expect(onConfirm).toHaveBeenCalledWith(42)
  })

  test('shows honest remote metadata_only warning without promising instant restore', async () => {
    const plan: DeploymentRestorePlanResponse = {
      project_id: 7,
      deployment_id: 42,
      can_rollback: true,
      strategy: 'reuse_image',
      availability: 'metadata_only',
      target_kind: 'ssh',
      requires_rebuild: false,
      pinned: false,
      image_name: 'registry.example.test/app:42',
      reason:
        'Remote SSH target availability is based on recorded metadata and cannot be verified live.',
      checked_at: '2026-12-09T00:00:00Z',
    }
    client.get = mock(async () => ({ data: plan })) as typeof client.get

    const { view } = renderDialog()

    await waitFor(() => {
      expect(view.getByText('Metadata only (remote target)')).toBeTruthy()
      expect(view.getByText(/SSH server/)).toBeTruthy()
      expect(
        view.getByText(/cannot be verified live/i)
      ).toBeTruthy()
    })
    expect(view.queryByText(/instant/i)).toBeNull()
  })

  test('disables confirm when restore plan reports unavailable or request errors', async () => {
    const unavailablePlan: DeploymentRestorePlanResponse = {
      project_id: 7,
      deployment_id: 42,
      can_rollback: false,
      strategy: 'unavailable',
      availability: 'unavailable',
      target_kind: 'local',
      requires_rebuild: false,
      pinned: false,
      reason: 'Image pruned and no Git commit recorded.',
      checked_at: '2026-12-09T00:00:00Z',
    }
    client.get = mock(async () => ({
      data: unavailablePlan,
    })) as typeof client.get

    const { view } = renderDialog()

    await waitFor(() => {
      expect(view.getByText('Cannot restore')).toBeTruthy()
      expect(
        view.getByText('Image pruned and no Git commit recorded.')
      ).toBeTruthy()
    })

    const confirmBtn = view.getByRole('button', {
      name: 'Confirm rollback',
    }) as HTMLButtonElement
    expect(confirmBtn.disabled).toBe(true)

    cleanup()

    // Now test error path: Confirm must stay disabled and Retry must be visible
    client.get = mock(async () => {
      throw {
        title: 'Service Unavailable',
        detail: 'Database temporarily unavailable',
        status: 503,
      }
    }) as typeof client.get

    const { view: errView } = renderDialog()
    await waitFor(() => {
      expect(errView.getByText('Could not check restore plan')).toBeTruthy()
      expect(
        errView.getByText('Database temporarily unavailable')
      ).toBeTruthy()
      expect(errView.getByRole('button', { name: 'Retry' })).toBeTruthy()
    })
    const errConfirmBtn = errView.getByRole('button', {
      name: 'Confirm rollback',
    }) as HTMLButtonElement
    expect(errConfirmBtn.disabled).toBe(true)
  })

  test('renders localized Chinese branch-rebuild notice without leaking raw English reason', async () => {
    const plan: DeploymentRestorePlanResponse = {
      project_id: 7,
      deployment_id: 42,
      can_rollback: true,
      strategy: 'git_rebuild',
      availability: 'metadata_only',
      target_kind: 'worker',
      requires_rebuild: true,
      pinned: false,
      commit_sha: null,
      reason: 'English server reason that should not override zh-CN notice',
      checked_at: '2026-12-09T00:00:00Z',
    }
    client.get = mock(async () => ({ data: plan })) as typeof client.get

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider initialPreference="zh-CN">
          <RollbackConfirmDialog
            open={true}
            onOpenChange={mock(() => {})}
            projectId={7}
            deployment={{ id: 42, environmentName: 'production' }}
            onConfirm={mock(() => {})}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(
        view.getByText(/未记录固定提交 SHA，回滚将按当前分支最新提交重新构建/)
      ).toBeTruthy()
    })
    expect(
      view.queryByText(/English server reason/)
    ).toBeNull()
  })
})
