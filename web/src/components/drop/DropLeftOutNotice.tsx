// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Info } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useI18n, type TranslationKey } from '@/i18n'
import type { DropLeftOutPath, DropLeftOutReason } from '@/lib/drop-archive'

/** Lines shown before the list collapses into "and N more". */
const VISIBLE_PATHS = 6

const REASON_KEY: Record<DropLeftOutReason, TranslationKey> = {
  version_control: 'drop.leftOutReason.version_control',
  dependencies: 'drop.leftOutReason.dependencies',
  environment_file: 'drop.leftOutReason.environment_file',
  os_metadata: 'drop.leftOutReason.os_metadata',
  private_key: 'drop.leftOutReason.private_key',
}

/**
 * Says what a Drop upload left out, so a missing `.env` or `node_modules/`
 * is never a surprise, and where environment variables go instead.
 */
export function DropLeftOutNotice({
  leftOut,
  fileCount,
}: {
  leftOut: DropLeftOutPath[]
  fileCount: number
}) {
  const { t, tPlural } = useI18n()
  if (leftOut.length === 0) return null
  const visible = leftOut.slice(0, VISIBLE_PATHS)
  const listedFiles = visible.reduce((sum, entry) => sum + entry.files, 0)
  const remaining = Math.max(fileCount - listedFiles, 0)
  const hasEnvironmentFile = leftOut.some(
    (entry) => entry.reason === 'environment_file'
  )
  return (
    <Alert>
      <Info className="size-4" aria-hidden="true" />
      <AlertTitle>
        {tPlural(
          fileCount,
          'drop.leftOutTitle.one',
          'drop.leftOutTitle.other',
          {
            count: fileCount.toLocaleString(),
          }
        )}
      </AlertTitle>
      <AlertDescription className="space-y-2">
        <ul className="space-y-0.5">
          {visible.map((entry) => (
            <li key={entry.path} className="break-all">
              <span className="font-mono text-xs">{entry.path}</span>
              <span className="text-muted-foreground">
                {entry.files === 1
                  ? ''
                  : t('drop.leftOutFilesSuffix', {
                      count: entry.files.toLocaleString(),
                    })}{' '}
                — {t(REASON_KEY[entry.reason])}
              </span>
            </li>
          ))}
          {remaining > 0 && (
            <li className="text-muted-foreground">
              {tPlural(
                remaining,
                'drop.leftOutMore.one',
                'drop.leftOutMore.other',
                { count: remaining.toLocaleString() }
              )}
            </li>
          )}
        </ul>
        <p className="text-muted-foreground">
          {hasEnvironmentFile ? t('drop.leftOutEnvHint') : ''}
          {t('drop.leftOutTemplatesKept')}
        </p>
      </AlertDescription>
    </Alert>
  )
}
