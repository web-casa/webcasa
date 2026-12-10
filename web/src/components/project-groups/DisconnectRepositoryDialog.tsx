// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { clearGroupRepositoryMutation } from '@/api/client/@tanstack/react-query.gen'
import type { ProjectGroupResponse } from '@/api/client'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { useI18n } from '@/i18n'
import { useInvalidateGroups } from './useProjectGroups'

interface DisconnectRepositoryDialogProps {
  group: ProjectGroupResponse
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Confirms removing the project's repository; services keep theirs. */
export function DisconnectRepositoryDialog({
  group,
  open,
  onOpenChange,
}: DisconnectRepositoryDialogProps) {
  const { t } = useI18n()
  const invalidate = useInvalidateGroups()
  const clear = useMutation({
    ...clearGroupRepositoryMutation(),
    meta: { errorTitle: t('groupRepo.toast.disconnectFailedTitle') },
  })
  const repo = group.repository
  const repoLabel = repo
    ? `${repo.repo_owner}/${repo.repo_name}`
    : t('groupRepo.disconnect.fallbackRepoName')

  const disconnect = async () => {
    try {
      await clear.mutateAsync({ path: { group_id: group.id } })
      await invalidate()
      toast.success(
        t('groupRepo.toast.disconnected', { projectName: group.name })
      )
    } catch {
      // The app-wide mutation handler already toasts this failure.
    } finally {
      onOpenChange(false)
    }
  }

  return (
    <ConfirmDeleteDialog
      open={open}
      onOpenChange={onOpenChange}
      verb={t('groupRepo.disconnect.verb')}
      resourceType={t('groupRepo.disconnect.resourceType')}
      resourceName={repoLabel}
      irreversible={false}
      consequences={t('groupRepo.disconnect.consequences')}
      isPending={clear.isPending}
      onConfirm={() => void disconnect()}
    />
  )
}
