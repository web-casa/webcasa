// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useI18n } from '@/i18n'
import { FileWarning } from 'lucide-react'

export function DropInvalidArchive({
  details,
  reason,
}: {
  details: string
  reason?: string
}) {
  const { t } = useI18n()
  return (
    <Alert variant="destructive" role="alert">
      <FileWarning className="size-4" />
      <AlertTitle>{t('drop.invalidArchiveTitle')}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{reason ?? t('drop.invalidArchiveDefaultReason')}</p>
        <p>{t('drop.invalidArchiveHelp')}</p>
        <details>
          <summary className="cursor-pointer">
            {t('drop.technicalDetails')}
          </summary>
          <p className="mt-2 break-words font-mono text-xs">{details}</p>
        </details>
      </AlertDescription>
    </Alert>
  )
}
