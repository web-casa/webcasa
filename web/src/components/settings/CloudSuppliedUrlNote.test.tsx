// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { CloudSuppliedUrlNote } from './CloudSuppliedUrlNote'

afterEach(cleanup)

test('renders nothing in self-hosted Web.Casa 2.0', () => {
  const view = render(
    <CloudSuppliedUrlNote
      current="https://panel.example.org"
      supplied="https://plane.console.example.com"
    />
  )
  expect(view.container.textContent).toBe('')
})
