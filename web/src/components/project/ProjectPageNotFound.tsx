// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse } from '@/api/client'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useI18n } from '@/i18n'
import { commandPaletteShortcut } from '@/lib/platform-shortcut'
import { FileQuestion } from 'lucide-react'
import { Link } from 'react-router'

/**
 * A project URL that matches no page: an old bookmark, a mistyped path, or a
 * link to a page that has been removed. Says so and offers the way back,
 * instead of leaving the section navigation beside an empty content area.
 */
export function ProjectPageNotFound({ project }: { project: ProjectResponse }) {
  const { t } = useI18n()
  return (
    <EmptyState
      icon={FileQuestion}
      size="compact"
      title={t('projectSettings.notFound.title')}
      description={t('projectSettings.notFound.description', {
        name: project.name,
        shortcut: commandPaletteShortcut(),
      })}
      action={
        <Button asChild variant="outline">
          <Link to={`/projects/${project.slug}/project`}>
            {t('projectSettings.notFound.goToOverview')}
          </Link>
        </Button>
      }
    />
  )
}
