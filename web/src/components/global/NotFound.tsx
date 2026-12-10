// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { HomeIcon } from 'lucide-react'
import { Link } from 'react-router'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 text-center">
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tighter sm:text-5xl">
            {t('globalUi.notFound.title')}
          </h1>
          <p className="mx-auto max-w-[600px] text-gray-600 dark:text-gray-400 md:text-lg">
            {t('globalUi.notFound.description')}
          </p>
        </div>
        <div className="flex justify-center gap-4">
          <Button asChild>
            <Link to="/" className="flex items-center gap-2">
              <HomeIcon className="h-4 w-4" />
              {t('globalUi.notFound.backToDashboard')}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
