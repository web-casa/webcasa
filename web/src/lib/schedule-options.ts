// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Shared schedule preset options used by both CreateBackupSchedule and
 * EditBackupSchedule pages. Extracted here so the constant and its type are
 * defined exactly once.
 */

import type { TranslateFn } from '@/i18n'

export interface ScheduleOption {
  label: string
  value: string
  description: string
  customizable?: boolean
}

export const scheduleOptions: ScheduleOption[] = [
  {
    label: 'Every 12 hours',
    value: '0 0 */12 * * *',
    description: 'Runs at 00:00 and 12:00',
  },
  {
    label: 'Daily',
    value: '0 0 0 * * *',
    description: 'Runs every day at midnight',
  },
  {
    label: 'Weekly',
    // Named weekdays avoid the incompatible numeric conventions used by
    // common Unix cron (0 = Sunday) and the Rust cron parser (1 = Sunday).
    value: '0 0 0 * * SUN',
    description: 'Runs every Sunday at midnight',
  },
  {
    label: 'Monthly',
    value: '0 0 0 1 * *',
    description: 'Runs on the first day of every month at midnight',
  },
  {
    label: 'Custom',
    value: 'custom',
    description: 'Specify a custom cron expression',
    customizable: true,
  },
]

export function getScheduleOptions(t?: TranslateFn): ScheduleOption[] {
  if (!t) return scheduleOptions
  return [
    {
      label: t('scheduleOptions.every12Hours.label'),
      value: '0 0 */12 * * *',
      description: t('scheduleOptions.every12Hours.description'),
    },
    {
      label: t('scheduleOptions.daily.label'),
      value: '0 0 0 * * *',
      description: t('scheduleOptions.daily.description'),
    },
    {
      label: t('scheduleOptions.weekly.label'),
      value: '0 0 0 * * SUN',
      description: t('scheduleOptions.weekly.description'),
    },
    {
      label: t('scheduleOptions.monthly.label'),
      value: '0 0 0 1 * *',
      description: t('scheduleOptions.monthly.description'),
    },
    {
      label: t('scheduleOptions.custom.label'),
      value: 'custom',
      description: t('scheduleOptions.custom.description'),
      customizable: true,
    },
  ]
}
