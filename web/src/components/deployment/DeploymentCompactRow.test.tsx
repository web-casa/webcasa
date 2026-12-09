// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import type { DeploymentResponse } from '@/api/client'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import DeploymentCompactRow from './DeploymentCompactRow'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

function makeDeployment(
  overrides: Partial<DeploymentResponse> = {}
): DeploymentResponse {
  return {
    id: 101,
    project_id: 7,
    environment_id: 3,
    status: 'completed',
    url: 'https://app.example.test',
    created_at: '2026-12-09T00:00:00Z',
    is_current: false,
    pinned: false,
    environment: {
      id: 3,
      name: 'production',
      slug: 'production',
      domains: [],
    },
    ...overrides,
  }
}

function renderRow(
  deployment: DeploymentResponse,
  extraProps: Partial<React.ComponentProps<typeof DeploymentCompactRow>> = {}
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialPreference="en">
        <DeploymentCompactRow
          deployment={deployment}
          onTogglePin={mock(() => {})}
          {...extraProps}
        />
      </I18nProvider>
    </QueryClientProvider>
  )
}

describe('DeploymentCompactRow pin indicator', () => {
  test('renders Pinned badge with retention title when deployment is pinned', () => {
    const view = renderRow(makeDeployment({ pinned: true }))
    const badge = view.getByText('Pinned')
    expect(badge).toBeTruthy()
    expect(badge.getAttribute('title')).toContain('control-plane image cleanup')
  })

  test('does not render Pinned badge when deployment is unpinned', () => {
    const view = renderRow(makeDeployment({ pinned: false }))
    expect(view.queryByText('Pinned')).toBeNull()
  })
})
