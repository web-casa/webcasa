// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Label } from '@/components/ui/label'
import { SettingsSection } from '@/components/ui/settings-section'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useI18n, type TranslationKey } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { cn } from '@/lib/utils'
import {
  getIngressSettings,
  ingressSettingsQueryKey,
  ingressStatusSummary,
  updateIngressSettings,
  type IngressMode,
  type IngressSettingsUpdate,
} from '@/lib/environment-ingress'

const MODES: {
  value: IngressMode
  titleKey: TranslationKey
  descriptionKey: TranslationKey
}[] = [
  {
    value: 'legacy',
    titleKey: 'projectEnvIngress.mode.legacy.title',
    descriptionKey: 'projectEnvIngress.mode.legacy.description',
  },
  {
    value: 'shadow',
    titleKey: 'projectEnvIngress.mode.shadow.title',
    descriptionKey: 'projectEnvIngress.mode.shadow.description',
  },
  {
    value: 'enforce',
    titleKey: 'projectEnvIngress.mode.enforce.title',
    descriptionKey: 'projectEnvIngress.mode.enforce.description',
  },
]

/**
 * An environment's ingress mode and Temps login requirement (ADR-055 §11).
 */
export function EnvironmentIngressCard({
  projectId,
  environmentId,
}: {
  projectId: number
  environmentId: number
}) {
  const { t } = useI18n()
  const title = t('projectEnvIngress.title')
  const description = t('projectEnvIngress.description')
  const queryClient = useQueryClient()
  const queryKey = ingressSettingsQueryKey(projectId, environmentId)
  const settingsQuery = useQuery({
    queryKey,
    queryFn: () => getIngressSettings(projectId, environmentId),
    meta: { errorTitle: t('projectEnvIngress.loadErrorTitle') },
  })
  const update = useMutation({
    mutationFn: (change: IngressSettingsUpdate) =>
      updateIngressSettings(projectId, environmentId, change),
    meta: { errorTitle: t('projectEnvIngress.updateErrorTitle') },
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKey, settings)
      toast.success(t('projectEnvIngress.updateSuccessToast'))
    },
    onError: (error) => {
      toast.error(problemDetail(error, t('projectEnvIngress.updateErrorTitle')))
    },
  })

  if (settingsQuery.isPending) {
    return (
      <SettingsSection
        id="setting-environment-access-control"
        title={title}
        description={description}
        icon={ShieldCheck}
      >
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-64" />
        </div>
      </SettingsSection>
    )
  }

  if (settingsQuery.isError) {
    return (
      <SettingsSection
        id="setting-environment-access-control"
        title={title}
        description={description}
        icon={ShieldCheck}
      >
        <ErrorAlert
          title={t('projectEnvIngress.loadErrorTitle')}
          description={problemDetail(
            settingsQuery.error,
            t('projectEnvIngress.loadErrorFallback')
          )}
          retry={() => settingsQuery.refetch()}
          retrying={settingsQuery.isFetching}
        />
      </SettingsSection>
    )
  }

  const settings = settingsQuery.data
  return (
    <SettingsSection
      id="setting-environment-access-control"
      title={title}
      description={description}
      icon={ShieldCheck}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              disabled={update.isPending}
              aria-pressed={settings.mode === mode.value}
              onClick={() => {
                if (settings.mode !== mode.value) {
                  update.mutate({ mode: mode.value })
                }
              }}
              className={cn(
                'rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 disabled:opacity-60',
                settings.mode === mode.value && 'border-primary bg-primary/5'
              )}
            >
              <div className="font-medium">{t(mode.titleKey)}</div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(mode.descriptionKey)}
              </p>
            </button>
          ))}
        </div>

        <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
          <div className="space-y-1">
            <Label htmlFor={`require-login-${environmentId}`}>
              {t('projectEnvIngress.requireLogin')}
            </Label>
            <p className="text-sm text-muted-foreground">
              {t('projectEnvIngress.requireLoginDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {update.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : null}
            <Switch
              id={`require-login-${environmentId}`}
              checked={settings.require_login}
              disabled={update.isPending}
              onCheckedChange={(checked) =>
                update.mutate({ require_login: checked })
              }
            />
          </div>
        </div>

        <p className="text-sm text-muted-foreground" role="status">
          {ingressStatusSummary(settings, t)}
        </p>
      </div>
    </SettingsSection>
  )
}
