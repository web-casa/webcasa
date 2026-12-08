// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppLoadingScreen, PageSkeleton } from './AppLoadingScreen'

test('the boot screen shows the shell outline with a single live region', () => {
  const html = renderToStaticMarkup(<AppLoadingScreen />)
  expect(html).toContain('aria-label="Loading Web.Casa"')
  expect(html).toContain('data-sidebar="sidebar"')
  expect(html).toContain('/svg/webcasa-icon.svg')
  // Only the outer loading screen owns role="status" (no nested live regions).
  expect(html.match(/role="status"/g)?.length ?? 0).toBe(1)
  // The sidebar rows and the page body are placeholders too.
  expect(html.match(/animate-pulse/g)?.length ?? 0).toBeGreaterThan(8)
})

test('the page skeleton announces itself as loading when standalone', () => {
  const html = renderToStaticMarkup(<PageSkeleton />)
  expect(html).toContain('role="status"')
  expect(html).toContain('aria-label="Loading…"')
})
