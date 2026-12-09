// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import { updateProjectSettingsMutation } from '@/api/client/@tanstack/react-query.gen'
import {
  LogIngestionBudgetCard,
  type LogIngestionBudget,
} from '@/components/logs/LogIngestionBudgetCard'
import { useI18n } from '@/i18n'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

/** This project's own container log ingestion budget. */
export function LogIngestionCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t } = useI18n()
  const updateProjectSettings = useMutation({
    ...updateProjectSettingsMutation(),
    meta: { errorTitle: t('projectLogBudget.toastFailed') },
  })

  // `toast.promise` returns a toast handle, not the request, so awaiting it
  // would refetch before the save landed and show the old budget. Await the
  // mutation itself, then refetch.
  const handleSave = async (budget: LogIngestionBudget) => {
    const saving = updateProjectSettings.mutateAsync({
      path: { project_id: project.id },
      body: {
        // Explicit null returns the field to the platform budget.
        log_ingest_lines_per_sec: budget.lines,
        log_ingest_kib_per_sec: budget.kib,
      },
    })
    toast.promise(saving, {
      loading: t('projectLogBudget.toastUpdating'),
      success: t('projectLogBudget.toastUpdated'),
      error: t('projectLogBudget.toastFailed'),
    })
    await saving
    refetch()
  }

  return (
    <div id="setting-log-ingestion" className="scroll-mt-4">
      <LogIngestionBudgetCard
        scope="project"
        value={{
          lines: project.log_ingest_lines_per_sec,
          kib: project.log_ingest_kib_per_sec,
        }}
        onSave={handleSave}
        isSaving={updateProjectSettings.isPending}
      />
    </div>
  )
}
