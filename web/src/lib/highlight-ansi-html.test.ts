// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { highlightAnsiHtml } from './highlight-ansi-html'

describe('highlightAnsiHtml', () => {
  test('highlights text without corrupting ANSI span tags or attributes', () => {
    const html = '<span style="color:#A00">ERROR span style color</span>'
    const result = highlightAnsiHtml(html, 'span')

    expect(result).toBe(
      '<span style="color:#A00">ERROR <mark class="bg-yellow-200 dark:bg-yellow-800 rounded px-1">span</mark> style color</span>'
    )
  })

  test('preserves style attributes when searching for style or color', () => {
    const html = '<span style="color:#0A0">color ok</span>'
    const result = highlightAnsiHtml(html, 'style')

    expect(result).toBe('<span style="color:#0A0">color ok</span>')
  })

  test('does not split XML entities inside text segments', () => {
    const html = '<span>a &amp; b amp</span>'
    const result = highlightAnsiHtml(html, 'amp')

    expect(result).toBe(
      '<span>a &amp; b <mark class="bg-yellow-200 dark:bg-yellow-800 rounded px-1">amp</mark></span>'
    )
  })

  test('returns input unchanged when searchTerm is empty', () => {
    const html = '<span style="color:#FFF">hello</span>'
    expect(highlightAnsiHtml(html, '')).toBe(html)
    expect(highlightAnsiHtml(html)).toBe(html)
  })
})
