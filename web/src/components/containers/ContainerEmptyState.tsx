// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Boxes } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

export function ContainerEmptyState({ projectSlug }: { projectSlug: string }) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center">
      <Boxes className="mb-3 size-8 text-muted-foreground" />
      <p className="font-medium">{t('containers.empty.title')}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {t('containers.empty.description')}
      </p>
      <Button asChild size="sm" className="mt-4">
        <Link to={`/projects/${projectSlug}/deployments`}>
          {t('containers.empty.viewDeployments')}
        </Link>
      </Button>
    </div>
  )
}
