// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { fmtDate, fmtDateTime, fmtRelativeTime, fmtTime } from './fmt'

describe('ds date/time formatters', () => {
  const sample = '2026-09-17T15:04:00Z'

  test('formats date, dateTime, and time per locale and returns empty string for invalid input', () => {
    expect(fmtDate(sample, 'en')).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(
        new Date(sample)
      )
    )
    expect(fmtDate(sample, 'zh-CN')).toBe(
      new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(
        new Date(sample)
      )
    )
    expect(fmtDateTime(sample, 'zh-CN')).toBe(
      new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(sample))
    )
    expect(fmtTime(sample, 'en')).toBe(
      new Intl.DateTimeFormat('en', { timeStyle: 'short' }).format(
        new Date(sample)
      )
    )

    expect(fmtDate('not-a-date', 'en')).toBe('')
    expect(fmtDateTime('not-a-date', 'zh-CN')).toBe('')
    expect(fmtTime('not-a-date', 'en')).toBe('')
  })

  test('formats relative time per locale and guards invalid dates and non-finite now', () => {
    const now = Date.UTC(2026, 8, 17, 12, 0, 0)
    const threeHoursAgo = now - 3 * 60 * 60 * 1000
    const tenDaysAgo = now - 10 * 24 * 60 * 60 * 1000

    expect(fmtRelativeTime(threeHoursAgo, now, 'en')).toBe(
      new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-3, 'hour')
    )
    expect(fmtRelativeTime(threeHoursAgo, now, 'zh-CN')).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        -3,
        'hour'
      )
    )
    expect(fmtRelativeTime(tenDaysAgo, now, 'en')).toBe(
      new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-1, 'week')
    )
    expect(fmtRelativeTime('invalid', now, 'zh-CN')).toBe('')
    expect(fmtRelativeTime(threeHoursAgo, Number.NaN, 'zh-CN')).toBe('')
    expect(
      fmtRelativeTime(threeHoursAgo, new Date('invalid-now'), 'en')
    ).toBe('')
  })
})
