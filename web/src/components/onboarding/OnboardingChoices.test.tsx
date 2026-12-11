// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { OnboardingChoices } from './OnboardingChoices'

function markup(showHeading = true) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <OnboardingChoices showHeading={showHeading} />
    </MemoryRouter>
  )
}

test('each goal opens a real Web.Casa 2.0 core setup flow with zero dead routes', () => {
  const html = markup()
  const dom = new DOMParser().parseFromString(html, 'text/html')
  expect(
    Array.from(dom.querySelectorAll('nav a')).map((link) => [
      link.textContent?.trim(),
      link.getAttribute('href'),
    ])
  ).toEqual([
    ['Create project', '/projects/new?source=templates'],
    ['Add SSH server', '/servers/ssh'],
    ['Connect MCP', '/settings/mcp-server'],
    ['Create database', '/storage/create'],
  ])
  expect(html).not.toContain('/email')
  expect(html).not.toContain('/sandboxes')
  expect(html).not.toContain('source=monitor')
  expect(html).not.toContain('/resources')
})

test('unconfigured features remain visible with prerequisites and honest effort ranges', () => {
  const html = markup()
  expect(html).toContain('Deploy your first app')
  expect(html).toContain('Add an agentless SSH server')
  expect(html).toContain('Connect MCP AI assistant')
  expect(html).toContain('Provision managed database &amp; backups')
  expect(html).toContain('TOFU host-key fingerprint pinning')
  expect(html).toContain('Turso operations memory store')
  expect(html).toContain('5–10 min')
  expect(html).toContain('2–5 min')
  expect(html).toContain('3–5 min')
  expect(html).toContain('href="/projects"')
  expect(html).toContain('href="/projects/new"')
})

test('the standalone page supplies its own question without a duplicate heading', () => {
  expect(markup()).toContain('What would you like to try first?')
  expect(markup(false)).not.toContain('What would you like to try first?')
})

test('effort estimates include a readable explanation for assistive technology', () => {
  const dom = new DOMParser().parseFromString(markup(), 'text/html')
  const explanations = Array.from(dom.querySelectorAll('.sr-only')).filter(
    (element) => element.textContent === 'Estimated hands-on effort: '
  )

  expect(explanations).toHaveLength(4)
  expect(
    explanations.map((element) => element.parentElement?.textContent)
  ).toEqual([
    'Estimated hands-on effort: 5–10 min',
    'Estimated hands-on effort: 2–5 min',
    'Estimated hands-on effort: 2–5 min',
    'Estimated hands-on effort: 3–5 min',
  ])
})
