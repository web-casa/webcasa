// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'

interface TimeAgoProps {
  date: string | Date | number
  className?: string
}

export function TimeAgo({ date, className }: TimeAgoProps) {
  const { formatRelativeTime, formatDate } = useI18n()
  const timeAgo = formatRelativeTime(date)
  const exact = formatDate(date, 'dateTime')
  const fallbackTitle =
    typeof date === 'string' || typeof date === 'number'
      ? String(date)
      : undefined

  // Relative text for quick scanning; the exact local date/time is always one
  // hover away (title) for when "time ago" is too coarse to be precise.
  return (
    <span className={className} title={exact || fallbackTitle}>
      {timeAgo || '—'}
    </span>
  )
}
