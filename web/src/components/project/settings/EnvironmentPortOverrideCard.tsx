// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { EnvironmentResponse, ProjectResponse } from '@/api/client'
import {
  getEnvironmentsOptions,
  updateEnvironmentSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

/**
 * Per-environment exposed-port override. Surfaced here (Build & Deploy →
 * Deploy) alongside the project-level default port in DeployDefaultsCard,
 * rather than only under each environment's own settings page, since both
 * describe the same deploy-time concern: which port the app listens on.
 * Priority: Image EXPOSE → this override → project default → 3000.
 */
export function EnvironmentPortOverrideCard({
  project,
}: {
  project: ProjectResponse
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: project.id } }),
  })
  const environments = environmentsQuery.data ?? []

  const [selectedEnvId, setSelectedEnvId] = useState<number | null>(null)
  const [portInput, setPortInput] = useState('')

  // Default to the first environment once the list loads.
  useEffect(() => {
    if (selectedEnvId != null) return
    // Picking a default selection once the async environments list resolves,
    // not reacting to a render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (environments.length > 0) setSelectedEnvId(environments[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [environments])

  const selectedEnvironment = environments.find(
    (env: EnvironmentResponse) => env.id === selectedEnvId
  )

  // Reset the input whenever the selected environment (or its data) changes.
  useEffect(() => {
    // Syncing local input state to match the newly selected environment's
    // saved override, mirrors the reset-on-change pattern used elsewhere
    // (e.g. RedeploymentModal).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPortInput(
      selectedEnvironment?.deployment_config?.exposedPort?.toString() ?? ''
    )
  }, [selectedEnvironment])

  const updateSettings = useMutation({
    ...updateEnvironmentSettingsMutation(),
    meta: { errorTitle: t('projectDeploy.portOverride.errorTitle') },
  })

  const savedPort =
    selectedEnvironment?.deployment_config?.exposedPort?.toString() ?? ''
  const changed = portInput.trim() !== savedPort

  // `toast.promise` returns a toast handle, not the request: await the
  // mutation itself so the refresh sees the saved port.
  const handleSave = async () => {
    if (!selectedEnvId) return
    try {
      await updateSettings.mutateAsync({
        path: { project_id: project.id, env_id: selectedEnvId },
        body: {
          exposed_port:
            portInput.trim() !== '' ? parseInt(portInput, 10) : null,
        },
      })
    } catch {
      // The mutation's errorTitle already explains the failure.
      return
    }
    toast.success(
      t('projectDeploy.portOverride.toastSaved', {
        name:
          selectedEnvironment?.name ??
          t('projectDeploy.portOverride.fallbackEnvName'),
      })
    )
    queryClient.invalidateQueries({ queryKey: ['environments'] })
    queryClient.invalidateQueries({ queryKey: ['environment'] })
  }

  return (
    <Card id="setting-port-overrides" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>{t('projectDeploy.portOverride.title')}</CardTitle>
        <CardDescription>
          {t('projectDeploy.portOverride.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t('projectDeploy.portOverride.environmentLabel')}</Label>
            <Select
              value={selectedEnvId?.toString() ?? ''}
              onValueChange={(value) => setSelectedEnvId(parseInt(value, 10))}
              disabled={environmentsQuery.isLoading}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    environmentsQuery.isLoading
                      ? t('projectDeploy.portOverride.loadingPlaceholder')
                      : t('projectDeploy.portOverride.selectPlaceholder')
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {environments.map((env: EnvironmentResponse) => (
                  <SelectItem key={env.id} value={env.id.toString()}>
                    {env.name || env.slug}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-port-override">
              {t('projectDeploy.portOverride.portLabel')}
            </Label>
            <Input
              id="env-port-override"
              type="number"
              min="1"
              max="65535"
              placeholder={t('projectDeploy.portOverride.portPlaceholder')}
              value={portInput}
              onChange={(e) => setPortInput(e.target.value)}
              disabled={!selectedEnvId}
            />
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <p>{t('projectDeploy.portOverride.footerHint')}</p>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={updateSettings.isPending || !selectedEnvId || !changed}
        >
          {updateSettings.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {t('common.save')}
        </Button>
      </CardFooter>
    </Card>
  )
}
