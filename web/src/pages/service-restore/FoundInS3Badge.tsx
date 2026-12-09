// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { badgeVariants } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useI18n } from '@/i18n'

/**
 * Marks a backup found in S3 that this Temps server has no record of. The one
 * name for such a backup on every page: not "orphan", which implies the
 * server that made it is gone, when it may still be running.
 */
export function FoundInS3Badge() {
  const { t } = useI18n()
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className={badgeVariants({
              variant: 'outline',
              className: 'cursor-help text-xs',
            })}
          >
            {t('foundInS3.badge')}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">
          {t('foundInS3.tooltip')}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
