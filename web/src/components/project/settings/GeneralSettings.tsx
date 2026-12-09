// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SaveRow, SettingsGroup } from '@temps-sdk/ds'
import { SettingToggleRow } from '@/components/settings/SettingToggleRow'

import { ProjectDeletionPreviewResponse, ProjectResponse } from '@/api/client'
import {
  deleteProjectMutation,
  getProjectDeletionPreviewOptions,
  updateProjectSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AdminOnlyNote } from '@/components/ui/admin-only-note'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { MonitoringToggles } from './MonitoringCard'
import { useI18n, type TranslateFn } from '@/i18n'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { canDeleteProjects } from '@/lib/instance-admin'
import { invalidateListsAfterServiceDelete } from '@/lib/project-list-cache'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

interface GeneralSettingsProps {
  project: ProjectResponse
  refetch: () => void
}

function createProjectSchema(t: TranslateFn) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t('projectSettings.general.validation.nameRequired'))
      .max(100, t('projectSettings.general.validation.nameMax')),
    slug: z
      .string()
      .trim()
      .min(1, t('projectSettings.general.validation.slugRequired'))
      .max(63, t('projectSettings.general.validation.slugMax'))
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        t('projectSettings.general.validation.slugPattern')
      ),
  })
}

type ProjectFormValues = z.infer<ReturnType<typeof createProjectSchema>>

export function GeneralSettings({ project, refetch }: GeneralSettingsProps) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  // Renaming a project onto — or off — a slug this host grants the Docker
  // socket to is a sensitive action (ADR 045), so the save can come back 428
  // asking the admin to re-verify rather than failing. Every other save here
  // is unaffected and never reaches the dialog.
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  const updateProjectSettings = useMutation({
    ...updateProjectSettingsMutation(),
    meta: {
      errorTitle: t('projectSettings.general.toast.updateFailed'),
    },
  })

  const resolver = useMemo(() => zodResolver(createProjectSchema(t)), [t])

  const projectForm = useForm<ProjectFormValues>({
    resolver,
    defaultValues: {
      name: project?.name || '',
      slug: project?.slug || '',
    },
  })

  const projectErrors = projectForm.formState.errors
  const projectErrorsRef = useRef(projectErrors)
  useEffect(() => {
    projectErrorsRef.current = projectErrors
  })
  useEffect(() => {
    const clientFields: Array<keyof ProjectFormValues> = []
    for (const key of ['name', 'slug'] as const) {
      const err = projectErrorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void projectForm.trigger(clientFields)
    }
  }, [locale, projectForm])

  // `defaultValues` are only read on mount, but this component stays mounted
  // when the route switches between two projects' settings pages. Without this
  // reset the form would still hold the previous project's identity, and Save
  // would rename the newly-selected project to the old one's name and slug.
  //
  // Keyed on the project *identity*, not its values: a plain refetch of the
  // same project must not overwrite whatever the user is currently typing.
  const syncedProjectId = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (project?.id === undefined || syncedProjectId.current === project.id) {
      return
    }
    syncedProjectId.current = project.id
    projectForm.reset({
      name: project.name || '',
      slug: project.slug || '',
    })
  }, [project?.id, project?.name, project?.slug, projectForm])

  const handleSaveProject = async (values: ProjectFormValues) => {
    if (!project?.id) return

    const request = updateProjectSettings.mutateAsync({
      path: { project_id: project.id! },
      body: {
        name: values.name,
        slug: values.slug,
      },
    })
    // Hand-rolled rather than `toast.promise`, because one outcome is neither
    // success nor failure: a 428 means "prove it's you and this will go
    // through". Attaching a fixed error toast up front would flash a red
    // "Failed to update project" behind the verification dialog for a save
    // that is about to succeed.
    const toastId = toast.loading(t('projectSettings.general.toast.updating'))
    let updated
    try {
      updated = await request
    } catch (error) {
      toast.dismiss(toastId)
      // Opens the step-up dialog and re-runs this save once verified. The
      // global mutation handler already suppresses its own toast for
      // STEP_UP_REQUIRED, so nothing else fires in the meantime.
      if (
        handleSensitiveActionError(error, () => void handleSaveProject(values))
      ) {
        return
      }
      // Any other failure is toasted by the app-wide mutation handler.
      return
    }
    toast.success(t('projectSettings.general.toast.updated'), { id: toastId })
    // The saved identity is the new baseline, so Save disables again.
    projectForm.reset({
      name: updated?.name ?? values.name,
      slug: updated?.slug ?? values.slug,
    })
    refetch()
    // Navigate to the slug the server persisted, not the one submitted: the
    // server normalizes it, so routing on the raw input can land on a URL that
    // does not exist.
    navigate(`/projects/${updated?.slug ?? values.slug}/settings/general`)
  }

  const handleToggleCrossProjectTraceSharing = async (enabled: boolean) => {
    if (!project?.id) return

    await toast.promise(
      updateProjectSettings.mutateAsync({
        path: { project_id: project.id! },
        body: {
          cross_project_trace_sharing: enabled,
        },
      }),
      {
        loading: t('projectSettings.general.toast.traceSharingUpdating'),
        success: t('projectSettings.general.toast.traceSharingUpdated'),
      }
    )
    refetch()
  }

  const handleToggleErrorSourceContext = async (enabled: boolean) => {
    if (!project?.id) return

    await toast.promise(
      updateProjectSettings.mutateAsync({
        path: { project_id: project.id! },
        body: {
          error_source_context_enabled: enabled,
        },
      }),
      {
        loading: t('projectSettings.general.toast.sourceContextUpdating'),
        success: t('projectSettings.general.toast.sourceContextUpdated'),
      }
    )
    refetch()
  }

  const handleToggleServesOwnTempsApi = async (enabled: boolean) => {
    if (!project?.id) return

    await toast.promise(
      updateProjectSettings.mutateAsync({
        path: { project_id: project.id! },
        body: {
          serves_own_temps_api: enabled,
        },
      }),
      {
        loading: t('projectSettings.general.toast.tempsApiUpdating'),
        success: enabled
          ? t('projectSettings.general.toast.tempsApiEnabled')
          : t('projectSettings.general.toast.tempsApiDisabled'),
      }
    )
    refetch()
  }

  // `projects:delete` is held by the `admin` role alone: `platform_admin` is
  // read-only on deployable resources, so `useIsInstanceAdmin` would offer it
  // a button the server refuses. Gate on the exact role instead of letting the
  // user type the service name first and be refused on confirm.
  const role = useCurrentUserRole()
  const canDeleteProject = canDeleteProjects(role)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const deletionPreviewQuery = useQuery({
    ...getProjectDeletionPreviewOptions({
      path: { id: project?.id ?? 0 },
    }),
    enabled: isDeleteDialogOpen && !!project?.id,
    retry: false,
    staleTime: 0,
  })
  const deletionPreviewMatchesProject =
    deletionPreviewQuery.data?.project_id === project?.id
  const canConfirmProjectDeletion =
    !deletionPreviewQuery.isPending &&
    !deletionPreviewQuery.isFetching &&
    !deletionPreviewQuery.isError &&
    deletionPreviewMatchesProject &&
    deletionPreviewQuery.data?.can_delete === true
  const queryClient = useQueryClient()
  const deleteProjectMutationM = useMutation({
    ...deleteProjectMutation(),
    meta: {
      errorTitle: t('projectSettings.general.toast.deleteFailed'),
    },
    // The sidebar outlives this page: refresh the lists it shows, or the
    // deleted service stays listed there.
    onSuccess: () => invalidateListsAfterServiceDelete(queryClient),
  })

  const handleDeleteProject = async () => {
    setIsDeleteDialogOpen(false)
    try {
      await toast.promise(
        deleteProjectMutationM.mutateAsync({
          path: { id: project.id! },
        }),
        {
          loading: t('projectSettings.general.toast.deleting'),
          success: () => {
            navigate('/projects')
            return t('projectSettings.general.toast.deleted')
          },
        }
      )
    } catch (error) {
      console.error('Error deleting project:', error)
    }
  }

  return (
    <div className="divide-y [&>section]:py-8 [&>section:first-of-type]:pt-0">
      {verificationDialog}
      <SettingsGroup
        id="setting-identity"
        title={t('projectSettings.general.identity.title')}
        description={t('projectSettings.general.identity.description')}
      >
        <Form {...projectForm}>
          <form
            onSubmit={projectForm.handleSubmit(handleSaveProject)}
            className="space-y-5"
          >
            <FormField
              control={projectForm.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('projectSettings.general.nameLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} className="max-w-md" />
                  </FormControl>
                  <FormDescription>
                    {t('projectSettings.general.nameDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={projectForm.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('projectSettings.general.slugLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} className="max-w-md" />
                  </FormControl>
                  <FormDescription>
                    {t('projectSettings.general.slugDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SaveRow
              dirty={projectForm.formState.isDirty}
              saving={updateProjectSettings.isPending}
            />
          </form>
        </Form>
      </SettingsGroup>

      <SettingsGroup
        title={t('projectSettings.general.telemetry.title')}
        description={t('projectSettings.general.telemetry.description')}
      >
        <div className="divide-y">
          {project.source_type !== 'external' && (
            <MonitoringToggles project={project} refetch={refetch} />
          )}
          <SettingToggleRow
            id="cross-project-trace-sharing"
            label={t('projectSettings.general.traceSharingLabel')}
            description={t('projectSettings.general.traceSharingDescription')}
            checked={project?.cross_project_trace_sharing ?? true}
            onCheckedChange={handleToggleCrossProjectTraceSharing}
            disabled={updateProjectSettings.isPending}
          />
          <SettingToggleRow
            id="error-source-context"
            label={t('projectSettings.general.sourceContextLabel')}
            description={t('projectSettings.general.sourceContextDescription')}
            checked={project?.error_source_context_enabled ?? false}
            onCheckedChange={handleToggleErrorSourceContext}
            disabled={updateProjectSettings.isPending}
          />
          <SettingToggleRow
            id="serves-own-temps-api"
            label={t('projectSettings.general.servesOwnTempsApiLabel')}
            description={
              <>
                {t('projectSettings.general.servesOwnTempsApiDescStart')}{' '}
                <code>/api/_temps</code>{' '}
                {t('projectSettings.general.servesOwnTempsApiDescMid')}{' '}
                <code>/api/otel</code>{' '}
                {t('projectSettings.general.servesOwnTempsApiDescEnd')}
              </>
            }
            checked={project?.serves_own_temps_api ?? false}
            onCheckedChange={handleToggleServesOwnTempsApi}
            disabled={updateProjectSettings.isPending}
          />
        </div>
      </SettingsGroup>

      <SettingsGroup
        id="setting-danger-zone"
        title={t('projectSettings.general.dangerZone.title')}
        description={t('projectSettings.general.dangerZone.description')}
      >
        <div className="space-y-3">
          <Button
            variant="destructive"
            disabled={!canDeleteProject}
            onClick={() => setIsDeleteDialogOpen(true)}
          >
            {t('projectSettings.general.deleteButton')}
          </Button>
          {!canDeleteProject && (
            <AdminOnlyNote
              action={t('projectSettings.general.deleteAdminAction')}
              role={role}
            />
          )}
        </div>
        <ConfirmDeleteDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          resourceType={t('projectSettings.general.resourceTypeService')}
          resourceName={project?.name ?? ''}
          consequences={
            <ProjectDeletionImpactSummary
              preview={
                deletionPreviewMatchesProject
                  ? deletionPreviewQuery.data
                  : undefined
              }
              isLoading={
                deletionPreviewQuery.isPending ||
                (deletionPreviewQuery.isFetching &&
                  !deletionPreviewMatchesProject)
              }
              isError={deletionPreviewQuery.isError}
              isFetching={deletionPreviewQuery.isFetching}
              onRetry={() => void deletionPreviewQuery.refetch()}
            />
          }
          requireTypedName
          confirmDisabled={!canConfirmProjectDeletion}
          onConfirm={() => {
            if (!canConfirmProjectDeletion) return
            void handleDeleteProject()
          }}
        />
      </SettingsGroup>
    </div>
  )
}

function ProjectDeletionImpactSummary({
  preview,
  isLoading,
  isError,
  isFetching,
  onRetry,
}: {
  preview: ProjectDeletionPreviewResponse | undefined
  isLoading: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  const { t } = useI18n()

  if (isLoading) {
    return (
      <div className="space-y-2 py-1" role="status">
        <p className="text-xs text-muted-foreground">
          {t('projectDelete.previewLoading')}
        </p>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    )
  }

  if (isError || !preview) {
    return (
      <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
        <p className="text-foreground">{t('projectDelete.previewError')}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7"
          disabled={isFetching}
          onClick={onRetry}
        >
          <RefreshCw
            className={`mr-1.5 h-3 w-3 ${isFetching ? 'animate-spin' : ''}`}
          />
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3 text-xs">
      {!preview.can_delete && (
        <Alert variant="destructive" className="py-2.5">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="text-xs font-semibold">
            {t('projectDelete.blockedTitle')}
          </AlertTitle>
          <AlertDescription className="space-y-1.5 text-xs">
            <ul className="list-disc pl-4 space-y-0.5">
              {preview.blocking_reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            {preview.delivery_binding_hostnames.length > 0 && (
              <div className="font-mono text-[11px] break-all">
                {t('projectDelete.deliveryBindings')}:{' '}
                {preview.delivery_binding_hostnames.join(', ')}
                {preview.delivery_bindings_truncated
                  ? ` (${t('projectDelete.truncatedMore')})`
                  : ''}
              </div>
            )}
            <p>{t('projectDelete.blockedHint')}</p>
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border bg-muted/40 p-3 space-y-2">
        <div className="font-medium text-foreground">
          {t('projectDelete.willDelete')}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">
            {t('projectDelete.environments')}
          </dt>
          <dd className="text-right font-mono tabular-nums text-foreground">
            {preview.environment_count}
          </dd>
          <dt className="text-muted-foreground">
            {t('projectDelete.activeContainers')}
          </dt>
          <dd className="text-right font-mono tabular-nums text-foreground">
            {preview.active_container_count}
          </dd>
        </dl>

        <div className="border-t pt-2 font-medium text-foreground">
          {t('projectDelete.willUnlink')}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">
            {t('projectDelete.customDomains')}
          </dt>
          <dd className="text-right font-mono tabular-nums text-foreground">
            {preview.custom_domain_count}
          </dd>
          <dt className="text-muted-foreground">
            {t('projectDelete.linkedServices')}
          </dt>
          <dd className="text-right font-mono tabular-nums text-foreground">
            {preview.linked_service_count}
          </dd>
          {preview.linked_service_count > 0 && (
            <dd className="col-span-2 text-muted-foreground break-words">
              {preview.linked_services_redacted
                ? t('projectDelete.redactedNames', {
                    count: preview.linked_service_count,
                  })
                : `${preview.linked_service_names.join(', ')}${
                    preview.linked_services_truncated
                      ? ` (${t('projectDelete.truncatedMore')})`
                      : ''
                  }`}
            </dd>
          )}
          <dt className="text-muted-foreground">
            {t('projectDelete.targetSshServers')}
          </dt>
          <dd className="text-right font-mono tabular-nums text-foreground">
            {preview.target_ssh_server_count}
          </dd>
          {preview.target_ssh_server_count > 0 && (
            <dd className="col-span-2 text-muted-foreground break-words">
              {preview.target_ssh_servers_redacted
                ? t('projectDelete.redactedNames', {
                    count: preview.target_ssh_server_count,
                  })
                : preview.target_ssh_server_names.join(', ')}
            </dd>
          )}
        </dl>
      </div>

      <p className="text-[11px] text-muted-foreground">
        {t('projectDelete.snapshotNote')}
      </p>
    </div>
  )
}
