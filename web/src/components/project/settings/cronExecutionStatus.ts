// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { CronExecutionInfo } from '@/api/client'
import type { TranslateFn } from '@/i18n'
import type { StatusTone } from '@temps-sdk/ds'

/** How an execution ended: a `job` or `workflow` run by its `state`, an
 * `http` call by its status code. */
export function executionStatus(
  execution: CronExecutionInfo,
  t?: TranslateFn
): {
  tone: StatusTone
  label: string
} {
  switch (execution.state) {
    case 'running':
      return {
        tone: 'running',
        label: t ? t('projectCron.status.running') : 'Running',
      }
    case 'succeeded':
      return {
        tone: 'ok',
        label: t ? t('projectCron.status.success') : 'Success',
      }
    case 'skipped':
      return {
        tone: 'idle',
        label: t ? t('projectCron.status.skipped') : 'Skipped',
      }
    case 'failed':
      return {
        tone: 'error',
        label: t ? t('projectCron.status.failed') : 'Failed',
      }
    default: {
      const succeeded =
        execution.status_code >= 200 && execution.status_code < 300
      return succeeded
        ? {
            tone: 'ok',
            label: t ? t('projectCron.status.success') : 'Success',
          }
        : {
            tone: 'error',
            label: t ? t('projectCron.status.failed') : 'Failed',
          }
    }
  }
}
