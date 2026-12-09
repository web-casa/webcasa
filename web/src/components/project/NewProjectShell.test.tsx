// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi, restoreAllMockApis } from '@/test/fetch-mock'
import {
  NewProjectShell,
  defaultSourceForGroup,
  projectSourceGroup,
  type ProjectSource,
} from './NewProjectShell'

installBrowserWindow()
afterEach(() => {
  cleanup()
  restoreAllMockApis()
})

function renderShell(
  activeSource: ProjectSource | null,
  onSelectSource: (source: ProjectSource) => void
) {
  mockApi({
    'GET /git-providers/connections': () => jsonResponse({ connections: [] }),
    'GET /git-providers': () => jsonResponse([]),
  })
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/projects/new']}>
        <NewProjectShell
          activeSource={activeSource}
          onSelectSource={onSelectSource}
        >
          <div data-testid="shell-body">Active: {activeSource ?? 'none'}</div>
        </NewProjectShell>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('NewProjectShell 3+1 source convergence', () => {
  it('maps all 7 legacy ?source= values to converged groups and defaults cleanly', () => {
    expect(projectSourceGroup('browse')).toBe('code')
    expect(projectSourceGroup('git-url')).toBe('code')
    expect(projectSourceGroup('templates')).toBe('templates')
    expect(projectSourceGroup('services')).toBe('templates')
    expect(projectSourceGroup('manual')).toBe('artifact')
    expect(projectSourceGroup('drop')).toBe('artifact')
    expect(projectSourceGroup('monitor')).toBe('monitor')
    expect(projectSourceGroup(null)).toBe('')

    expect(defaultSourceForGroup('code')).toBe('browse')
    expect(defaultSourceForGroup('templates')).toBe('templates')
    expect(defaultSourceForGroup('artifact')).toBe('manual')
    expect(defaultSourceForGroup('monitor')).toBe('monitor')
  })

  it('renders 3 primary tabs plus 1 secondary monitor action and switches sub-sources', () => {
    const selected: ProjectSource[] = []
    const view = renderShell('browse', (s) => selected.push(s))

    const tabs = view.getAllByRole('tab')
    expect(tabs.map((el) => el.textContent?.trim())).toEqual([
      'Code repository',
      'Templates',
      'Image & static',
    ])

    // Sub-source switcher for `code` group exposes Connected repos & Public Git URL.
    const publicGitBtn = view.getByRole('button', { name: 'Public Git URL' })
    fireEvent.click(publicGitBtn)
    expect(selected).toEqual(['git-url'])

    // Header secondary button switches to `monitor`.
    const monitorBtn = view.getByRole('button', {
      name: 'Monitor external app',
    })
    fireEvent.click(monitorBtn)
    expect(selected).toEqual(['git-url', 'monitor'])
  })

  it('keeps sub-source active state accurate for templates/services and manual/drop', () => {
    const selected: ProjectSource[] = []
    const view = renderShell('services', (s) => selected.push(s))
    expect(
      view
        .getByRole('button', { name: 'Curated services' })
        .getAttribute('aria-pressed')
    ).toBe('true')
    fireEvent.click(view.getByRole('button', { name: 'App templates' }))
    expect(selected).toEqual(['templates'])
    cleanup()

    const artifactSelected: ProjectSource[] = []
    const view2 = renderShell('drop', (s) => artifactSelected.push(s))
    expect(
      view2
        .getByRole('button', { name: 'Static files' })
        .getAttribute('aria-pressed')
    ).toBe('true')
    fireEvent.click(view2.getByRole('button', { name: 'Docker image' }))
    expect(artifactSelected).toEqual(['manual'])
  })
})
