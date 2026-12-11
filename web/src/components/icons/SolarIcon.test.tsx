// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  createSolarNavIcon,
  SOLAR_BOLD_DUOTONE,
  SolarIcon,
  type SolarIconName,
} from './SolarIcon'

test('every Solar Bold Duotone icon contains valid SVG path markup', () => {
  const keys = Object.keys(SOLAR_BOLD_DUOTONE) as SolarIconName[]
  expect(keys.length).toBeGreaterThanOrEqual(35)
  for (const key of keys) {
    expect(SOLAR_BOLD_DUOTONE[key]).toContain('<path')
  }
})

test('SolarIcon renders accessible decorative SVG with requested dimensions', () => {
  const html = renderToStaticMarkup(
    <SolarIcon name="servers" size={22} className="text-primary" />
  )
  expect(html).toContain('width="22"')
  expect(html).toContain('height="22"')
  expect(html).toContain('aria-hidden="true"')
  expect(html).toContain('text-primary')
})

test('createSolarNavIcon produces a drop-in navigation icon component', () => {
  const NavProjectsIcon = createSolarNavIcon('projects')
  const html = renderToStaticMarkup(
    <NavProjectsIcon className="size-4 text-sidebar-primary" />
  )
  expect(html).toContain('viewBox="0 0 24 24"')
  expect(html).toContain('text-sidebar-primary')
})
