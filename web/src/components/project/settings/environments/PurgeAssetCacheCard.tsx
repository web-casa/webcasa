// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { purgeEnvironmentAssetCache } from '@/api/client'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { SettingsSection } from '@/components/ui/settings-section'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useMutation } from '@tanstack/react-query'
import { HardDrive, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

export function PurgeAssetCacheCard({
  projectId,
  environmentId,
  environmentName,
}: {
  projectId: number
  environmentId: number
  environmentName: string
}) {
  const { t } = useI18n()
  const [showConfirm, setShowConfirm] = useState(false)

  // A refused purge (missing permission, an unknown environment, a storage
  // failure) used to report "Purged 0 cached assets" as a success, because a
  // raw fetch does not reject on an error status.
  const purgeMutation = useMutation({
    mutationFn: async () =>
      (
        await purgeEnvironmentAssetCache({
          path: { project_id: projectId, environment_id: environmentId },
          throwOnError: true,
        })
      ).data,
    onSuccess: ({ deleted }) => {
      toast.success(
        deleted === 1
          ? t('projectAssetCache.toast.purgedOne')
          : t('projectAssetCache.toast.purgedOther', { count: deleted })
      )
      setShowConfirm(false)
    },
    onError: (error) => {
      toast.error(t('projectAssetCache.toast.errorTitle'), {
        description: getErrorMessage(
          error,
          t('projectAssetCache.toast.errorFallback')
        ),
      })
    },
  })

  return (
    <SettingsSection
      id="setting-environment-asset-cache"
      title={t('projectAssetCache.title')}
      icon={HardDrive}
      description={t('projectAssetCache.description')}
    >
      <Button variant="outline" size="sm" onClick={() => setShowConfirm(true)}>
        <RefreshCw className="h-4 w-4 mr-2" />
        {t('projectAssetCache.button')}
      </Button>
      <ConfirmDeleteDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        verb={t('projectAssetCache.confirm.verb')}
        confirmLabel={t('projectAssetCache.confirm.label')}
        resourceType={t('projectAssetCache.confirm.resourceType')}
        resourceName={environmentName}
        consequences={t('projectAssetCache.confirm.consequences')}
        isPending={purgeMutation.isPending}
        onConfirm={() => purgeMutation.mutate()}
      />
    </SettingsSection>
  )
}
