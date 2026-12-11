// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getEnvironmentsOptions,
  createEnvironmentMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Route, Routes, useSearchParams } from 'react-router'
import {
  EnvironmentDashboard,
  EnvironmentDashboardSkeleton,
} from './EnvironmentDashboard'
import { ContainerDetailPage } from './ContainerDetailPage'
import { ProjectResponse } from '@/api/client'
import { CreateEnvironmentDialog } from '@/components/project/settings/environments/CreateEnvironmentDialog'
import { Button } from '@/components/ui/button'
import { PageState } from '@webcasa/ds'
import { AlertTriangle, Layers, Plus, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import {
  resolveEnvironmentSelection,
  updateEnvironmentSearchParams,
} from '@/lib/environment-navigation'
import { problemDetail } from '@/lib/api-problem'
import { useI18n } from '@/i18n'

/**
 * Resolves the active environment ID, falling back to the URL selection or the
 * first available environment whenever `selectedEnvironmentId` is unset or no
 * longer present in `environments`.
 */
export function resolveActiveEnvironmentId(
  selectedEnvironmentId: number | undefined,
  searchParam: string | null,
  environments: Array<{ id: number; name: string }>
): number | undefined {
  if (
    selectedEnvironmentId !== undefined &&
    environments.some((env) => env.id === selectedEnvironmentId)
  ) {
    return selectedEnvironmentId
  }
  return resolveEnvironmentSelection(searchParam, environments)
}

export function EnvironmentsTabsView({
  project,
  selectedEnvironmentId,
}: {
  project: ProjectResponse
  /** The environment picked in the project bar. */
  selectedEnvironmentId?: number
}) {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)

  const {
    data: environments,
    isLoading: isEnvironmentsLoading,
    isError: isEnvironmentsError,
    error: environmentsError,
    refetch: refetchEnvironments,
  } = useQuery({
    ...getEnvironmentsOptions({
      path: {
        project_id: project?.id || 0,
      },
    }),
    enabled: !!project?.id,
  })

  const createEnv = useMutation({
    ...createEnvironmentMutation(),
    onSuccess: () => {
      toast.success(t('env.createdSuccess'))
      refetchEnvironments()
      setIsCreateDialogOpen(false)
    },
    onError: (error: Error) => {
      toast.error(error.message || t('env.createdError'))
    },
  })

  const activeEnvId = resolveActiveEnvironmentId(
    selectedEnvironmentId,
    searchParams.get('environment'),
    environments ?? []
  )

  if (isEnvironmentsLoading) {
    return <EnvironmentDashboardSkeleton />
  }

  if (isEnvironmentsError) {
    return (
      <div className="flex flex-col h-full">
        <PageState
          variant="failed"
          size="compact"
          icon={AlertTriangle}
          title={t('env.loadErrorTitle')}
          description={problemDetail(
            environmentsError,
            t('env.loadErrorFallback')
          )}
          action={
            <Button
              variant="outline"
              onClick={() => void refetchEnvironments()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          }
        />
      </div>
    )
  }

  if (!environments || environments.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <PageState
          variant="empty"
          size="compact"
          icon={Layers}
          title={t('env.emptyTitle')}
          description={t('env.emptyDescription')}
          action={
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {t('env.newEnvironment')}
            </Button>
          }
        />
        <CreateEnvironmentDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          project={project}
          onSubmit={async (values) => {
            await createEnv.mutateAsync({
              path: { project_id: project.id || 0 },
              body: values,
            })
          }}
        />
      </div>
    )
  }

  const effectiveEnvId = activeEnvId ?? environments[0].id

  const handleDelete = async (deletedId: number) => {
    const remaining = environments.filter((e) => e.id !== deletedId)
    await refetchEnvironments()
    const nextParams = updateEnvironmentSearchParams(searchParams, {
      environmentId: remaining[0]?.id ?? null,
    })
    setSearchParams(nextParams, { replace: true })
  }

  return (
    <div className="flex flex-col h-full">
      <Routes>
        <Route
          path="containers/:containerId"
          element={<ContainerDetailPage project={project} />}
        />
        <Route
          path="*"
          element={
            <EnvironmentDashboard
              key={effectiveEnvId}
              project={project}
              environmentId={effectiveEnvId}
              onCreateEnvironment={() => setIsCreateDialogOpen(true)}
              onDelete={() => handleDelete(effectiveEnvId)}
            />
          }
        />
      </Routes>
      <CreateEnvironmentDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        project={project}
        onSubmit={async (values) => {
          await createEnv.mutateAsync({
            path: { project_id: project.id || 0 },
            body: values,
          })
        }}
      />
    </div>
  )
}
