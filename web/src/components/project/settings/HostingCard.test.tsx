// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { Hosting, ProjectResponse } from '@/api/client'
import { installBrowserWindow } from '@/test/dom'
import { HostingCard } from './HostingCard'

installBrowserWindow()
afterEach(cleanup)

function card(hosting: Hosting) {
  const project = {
    id: 7,
    slug: 'shop',
    name: 'Shop',
    hosting,
  } as ProjectResponse
  return (
    <MemoryRouter>
      <HostingCard project={project} refetch={() => {}} />
    </MemoryRouter>
  )
}

test('hides external switcher for hosted services and never links to /analytics', () => {
  const view = render(card('hosted'))
  expect(view.container.innerHTML).toBe('')
})

test('offers one-click migration to Web.Casa hosted for legacy external services without dead analytics links', () => {
  const view = render(card('external'))
  expect(view.getByRole('button', { name: 'Web.Casa runs it' })).not.toBeNull()
  expect(view.container.querySelector('a[href*="/analytics"]')).toBeNull()
})
