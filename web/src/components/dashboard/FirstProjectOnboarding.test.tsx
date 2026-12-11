// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { FirstProjectOnboarding } from './FirstProjectOnboarding'

test('empty installs choose a real Web.Casa 2.0 feature before opening its setup flow', () => {
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <FirstProjectOnboarding />
    </MemoryRouter>
  )
  expect(markup).toContain('What would you like to try first?')
  expect(markup).toContain('href="/projects/new?source=templates"')
  expect(markup).toContain('href="/servers/ssh"')
  expect(markup).toContain('href="/settings/mcp-server"')
  expect(markup).toContain('href="/storage/create"')
  expect(markup).not.toContain('/sandboxes')
  expect(markup).not.toContain('/email')
  expect(markup).not.toContain('source=monitor')
})
